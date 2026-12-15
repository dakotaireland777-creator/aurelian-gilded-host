import type { CreditLine } from "./cast";
import type { Sim } from "./sim";
import { AUDIO_BANK, type AudioFile } from "./audio-bank";
import {
  MUSIC_CROSSFADE,
  canRetire,
  combatIntensity,
  desiredLayer,
  freshHold,
  nearPhrase,
  pushIntensity,
  trackThresholds,
  type IntensitySample,
  type MusicLayer,
  type ThresholdHold,
} from "./music-bed";

export interface Mix {
  music: number;
  sfx: number;
  voice: number;
}

export interface AudioProgress {
  loaded: number;
  total: number;
  ready: boolean;
}

const MIX_KEY = "aurelian-gilded-host-mix";

export function loadMix(): Mix {
  const base: Mix = { music: 0.55, sfx: 0.9, voice: 0.9 };
  if (typeof window === "undefined") return base;
  try {
    const raw = JSON.parse(window.localStorage.getItem(MIX_KEY) || "") as Partial<Mix>;
    return {
      music: clamp01(raw.music ?? base.music),
      sfx: clamp01(raw.sfx ?? base.sfx),
      voice: clamp01(raw.voice ?? base.voice),
    };
  } catch {
    return base;
  }
}

export function saveMix(mix: Mix): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    MIX_KEY,
    JSON.stringify({ music: clamp01(mix.music), sfx: clamp01(mix.sfx), voice: clamp01(mix.voice) }),
  );
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function rand(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

type Bus = "sfx" | "voice" | "music";
type Layer = MusicLayer;

interface Stem {
  src: AudioBufferSourceNode;
  gain: GainNode;
  started: number;
  dur: number;
}

/**
 * Recorded CC0 bank. SFX and voice share a compressor and a short noise-impulse
 * reverb (wet 0.15). Music is a separate bus so the metal can duck under hits.
 * No oscillators and no synthesized one-shots — the impulse is only the cathedral tail.
 */
export class Soundscape {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private meter: AnalyserNode | null = null;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly slots = new Map<string, AudioBuffer[]>();
  private readonly credits: CreditLine[];
  private mix: Mix = loadMix();
  private loaded = 0;
  private readonly total = AUDIO_BANK.length;
  ready = false;
  private paused = false;
  private layer: Layer = "drone";
  private stem: Stem | null = null;
  private wind: Stem | null = null;
  private opening: Stem | null = null;
  private grooveIdx = 0;
  private peakVisits = 0;
  private waveSeen = 1;
  private grooveDirty = false;
  private bar = 2;
  private duckUntil = 0;
  private nextDread = 12;
  private nextChain = 28;
  private foot = 0;
  private painCd = 0;
  private hurtCd = 0;
  private voiceCd = 0;
  private shotCd = 0;
  private ricCd = 0;
  private runOn = false;
  private deadPlayed = false;
  private layerAge = 0;
  private musicClock = 0;
  private smooth = 0;
  private readonly samples: IntensitySample[] = [];
  private hold: ThresholdHold = freshHold();

  constructor(private readonly notify: () => void) {
    const seen = new Set<string>();
    this.credits = [];
    for (const f of AUDIO_BANK) {
      if (seen.has(f.url)) continue;
      seen.add(f.url);
      this.credits.push({
        name: fileName(f),
        author: f.author,
        license: f.license,
        url: f.url,
        failed: false,
      });
    }
  }

  lines(): CreditLine[] {
    return this.credits.map((c) => ({ ...c }));
  }

  status(): { ready: boolean; loaded: number; total: number; failed: string[]; ctx: string; slots: number; layer: string; peak: number } {
    const failed = this.credits.filter((c) => c.failed).map((c) => c.url);
    return {
      ready: this.ready,
      loaded: this.loaded,
      total: this.total,
      failed,
      ctx: this.ctx?.state ?? "none",
      slots: this.slots.size,
      layer: this.layer,
      peak: this.outputPeak(),
    };
  }

  private outputPeak(): number {
    const meter = this.meter;
    if (!meter) return 0;
    const data = new Uint8Array(meter.fftSize);
    meter.getByteTimeDomainData(data);
    let peak = 0;
    for (let i = 0; i < data.length; i++) {
      const d = Math.abs(data[i]! - 128);
      if (d > peak) peak = d;
    }
    return peak;
  }

  progress(): AudioProgress {
    return { loaded: this.loaded, total: this.total, ready: this.ready };
  }

  getMix(): Mix {
    return { ...this.mix };
  }

  setMix(partial: Partial<Mix>): void {
    this.mix = {
      music: clamp01(partial.music ?? this.mix.music),
      sfx: clamp01(partial.sfx ?? this.mix.sfx),
      voice: clamp01(partial.voice ?? this.mix.voice),
    };
    saveMix(this.mix);
    this.applyGains();
  }

  setPaused(v: boolean): void {
    this.paused = v;
    this.applyGains();
  }

  private onProgress: ((p: AudioProgress) => void) | null = null;

  async preload(onProgress: (p: AudioProgress) => void): Promise<void> {
    this.onProgress = onProgress;
    this.ensure();
    const queue = AUDIO_BANK.slice();
    const workers = Array.from({ length: 6 }, () => this.worker(queue));
    await Promise.all(workers);
    this.ready = true;
    onProgress(this.progress());
    this.notify();
  }

  startRun(): void {
    this.resume();
    this.runOn = true;
    this.deadPlayed = false;
    this.waveSeen = 1;
    this.grooveIdx = Math.floor(Math.random() * Math.max(1, this.slotCount("groove")));
    this.peakVisits = 0;
    this.grooveDirty = false;
    this.layer = "drone";
    this.layerAge = 0;
    this.musicClock = 0;
    this.smooth = 0;
    this.samples.length = 0;
    this.hold = freshHold();
    this.nextDread = rand(8, 15);
    this.nextChain = rand(20, 40);
    this.fadeStem(this.opening);
    this.playLayer("drone");
    this.play("announce", { pitch: 0.75, bus: "voice", gain: 0.95 });
  }

  resume(): void {
    const ctx = this.ensure();
    if (ctx && ctx.state === "suspended") void ctx.resume();
  }

  /** Drain one simulation step of combat cues. */
  hear(k: string, tag?: string, hpRatio = 1): void {
    if (!this.ready) return;
    this.resume();
    switch (k) {
      case "shot":
        this.gun(tag || "");
        break;
      case "swing":
        this.play("swing", { bus: "sfx", gain: 0.85 });
        break;
      case "flesh":
        this.play("flesh", { bus: "sfx", gain: 0.9 });
        this.play("gore", { bus: "sfx", gain: 0.8, pitch: 0.85 });
        this.enemyVoice(tag);
        break;
      case "hit":
        this.enemyVoice(tag);
        break;
      case "ricochet":
        if (this.shotCd > 0 && this.ricCd > 0) break;
        this.ricCd = 0.07;
        this.play("ric", { bus: "sfx", gain: 0.7 });
        break;
      case "block":
        this.play("metal", { bus: "sfx", gain: 0.85 });
        break;
      case "parry":
        this.playId(idOfSlot("plate0"), { bus: "sfx", gain: 0.95 });
        this.playId(idOfSlot("ric1"), { bus: "sfx", gain: 0.8 });
        break;
      case "boomBig":
        this.play("boom", { bus: "sfx", gain: 1 });
        this.duck();
        break;
      case "boomLow":
        this.play("boomLow", { bus: "sfx", gain: 0.9 });
        break;
      case "banner":
        this.play("bannerWhoosh", { bus: "sfx", gain: 0.8, pitch: 0.5 });
        this.play("bannerMagic", { bus: "sfx", gain: 0.75 });
        break;
      case "level":
        this.play("levelZap", { bus: "sfx", gain: 0.85 });
        this.play("levelMagic", { bus: "sfx", gain: 0.8 });
        this.duck();
        break;
      case "wave":
        this.play("announce", { pitch: 0.75, bus: "voice", gain: 0.95 });
        break;
      case "boss":
        this.play("roar", { bus: "voice", gain: 1, pitch: 0.6 });
        this.play("sting", { bus: "sfx", gain: 0.85 });
        this.play("boomLow", { bus: "sfx", gain: 0.95 });
        break;
      case "bossDead":
        this.play("boom", { bus: "sfx", gain: 1 });
        this.duck();
        break;
      case "pain":
        if (this.painCd > 0) break;
        this.painCd = 0.38;
        this.play(painSlot(hpRatio), { bus: "voice", gain: 0.9 });
        break;
      case "death":
        if (this.deadPlayed) break;
        this.deadPlayed = true;
        this.play("death", { bus: "voice", gain: 1 });
        break;
      case "spawn":
        if (this.voiceCd > 0) break;
        this.voiceCd = 0.42;
        this.spawnVoice(tag);
        break;
      default:
        break;
    }
  }

  follow(sim: Sim, dt: number, moving: boolean): void {
    if (!this.ready || !this.ctx) return;
    this.painCd = Math.max(0, this.painCd - dt);
    this.hurtCd = Math.max(0, this.hurtCd - dt);
    this.voiceCd = Math.max(0, this.voiceCd - dt);
    this.shotCd = Math.max(0, this.shotCd - dt);
    this.ricCd = Math.max(0, this.ricCd - dt);
    if (!sim.running && !sim.dead) {
      this.runOn = false;
      return;
    }
    if (!this.runOn && sim.running) this.startRun();
    if (!this.runOn) return;
    this.layerAge += dt;
    if (sim.wave !== this.waveSeen) {
      this.waveSeen = sim.wave;
      const n = this.slotCount("groove");
      if (n > 0) this.grooveIdx = (this.grooveIdx + 1) % n;
      if (this.layer === "groove") this.grooveDirty = true;
    }
    if (!sim.dead) this.trackIntensity(sim, dt);
    // Boss waves and the death screen skip the hold. Everything else waits
    // on the smoothed intensity, the hysteresis timers, and a phrase boundary.
    if (sim.dead) {
      if (this.layer !== "drone") this.playLayer("drone");
    } else if (this.bossPressure(sim)) {
      if (this.layer !== "peak") this.playLayer("peak");
    } else {
      const next = desiredLayer(this.layer, this.hold, this.smooth);
      const swapGroove = this.grooveDirty && this.layer === "groove" && next === "groove";
      if ((next !== this.layer || swapGroove) && canRetire(this.layerAge, this.atPhrase(), !!this.stem)) {
        this.playLayer(next);
      }
    }
    this.applyGains();
    if (sim.running && !sim.dead && !this.paused) {
      if (moving) {
        this.foot -= dt;
        if (this.foot <= 0) {
          this.foot = 0.32;
          this.play("step", { bus: "sfx", gain: 0.55, pitch: rand(0.6, 0.75), vary: false });
        }
      } else this.foot = 0.08;
      this.nextChain -= dt;
      if (this.nextChain <= 0) {
        this.nextChain = rand(20, 40);
        this.play("chain", { bus: "sfx", gain: 0.35 });
      }
      if (this.layer === "drone") {
        this.nextDread -= dt;
        if (this.nextDread <= 0) {
          this.nextDread = rand(8, 15);
          this.play("dread", { bus: "music", gain: 0.45 });
        }
      }
    }
  }

  dispose(): void {
    this.stopStem(this.stem);
    this.stopStem(this.wind);
    this.stopStem(this.opening);
    void this.ctx?.close();
    this.ctx = null;
  }

  private async worker(queue: AudioFile[]): Promise<void> {
    for (;;) {
      const file = queue.pop();
      if (!file) return;
      await this.loadOne(file);
    }
  }

  private async loadOne(file: AudioFile): Promise<void> {
    const ctx = this.ensure();
    const line = this.credits.find((c) => c.url === file.url);
    try {
      if (!ctx) throw new Error("no audio context");
      const res = await fetch(file.local, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(String(res.status));
      const raw = await res.arrayBuffer();
      const buf = await ctx.decodeAudioData(raw.slice(0));
      this.buffers.set(file.id, buf);
      const list = this.slots.get(file.slot) ?? [];
      list.push(buf);
      this.slots.set(file.slot, list);
    } catch (err) {
      console.error("audio failed", file.url, err);
      if (line) line.failed = true;
    } finally {
      this.loaded++;
      this.onProgress?.(this.progress());
    }
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === "undefined") return null;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
    const meter = ctx.createAnalyser();
    meter.fftSize = 256;
    master.connect(meter);
    this.meter = meter;
    const music = ctx.createGain();
    music.gain.value = this.mix.music;
    music.connect(master);
    const sfx = ctx.createGain();
    const voice = ctx.createGain();
    sfx.gain.value = this.mix.sfx;
    voice.gain.value = this.mix.voice;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    comp.knee.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.25;
    sfx.connect(comp);
    voice.connect(comp);
    const dry = ctx.createGain();
    dry.gain.value = 1;
    const wet = ctx.createGain();
    wet.gain.value = 0.15;
    const conv = ctx.createConvolver();
    conv.buffer = this.impulse(ctx);
    comp.connect(dry);
    comp.connect(wet);
    wet.connect(conv);
    dry.connect(master);
    conv.connect(master);
    this.master = master;
    this.musicGain = music;
    this.sfxGain = sfx;
    this.voiceGain = voice;
    return ctx;
  }

  /** Short decaying noise, used only as a reverb impulse. */
  private impulse(ctx: AudioContext): AudioBuffer {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * 1.15);
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const data = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2);
      }
    }
    return buf;
  }

  private bus(name: Bus): GainNode | null {
    if (name === "music") return this.musicGain;
    if (name === "voice") return this.voiceGain;
    return this.sfxGain;
  }

  private play(
    slot: string,
    opts: { bus: Bus; gain?: number; pitch?: number; vary?: boolean },
  ): void {
    const list = this.slots.get(slot);
    if (!list?.length) return;
    const buf = list[Math.floor(Math.random() * list.length)]!;
    let pitch = rand(0.92, 1.08);
    if (opts.pitch != null && opts.vary === false) pitch = opts.pitch;
    else if (opts.pitch != null) pitch = opts.pitch * rand(0.97, 1.03);
    this.spawn(buf, opts.bus, opts.gain ?? 1, pitch, false);
  }

  private playId(id: string | undefined, opts: { bus: Bus; gain?: number; pitch?: number }): void {
    if (!id) return;
    const buf = this.buffers.get(id);
    if (!buf) return;
    this.spawn(buf, opts.bus, opts.gain ?? 1, opts.pitch ?? rand(0.92, 1.08), false);
  }

  private spawn(buf: AudioBuffer, bus: Bus, gain: number, pitch: number, loop: boolean): Stem | null {
    const ctx = this.ctx;
    const dest = this.bus(bus);
    if (!ctx || !dest) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    src.playbackRate.value = Math.max(0.25, pitch);
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(dest);
    src.start();
    const stem: Stem = { src, gain: g, started: ctx.currentTime, dur: buf.duration };
    if (!loop) {
      src.onended = () => {
        try {
          src.disconnect();
          g.disconnect();
        } catch {
          /* already gone */
        }
      };
    }
    return stem;
  }

  private gun(weapon: string): void {
    if (this.shotCd > 0.04) return;
    this.shotCd = 0.05;
    const heavy = weapon === "carbine" || weapon === "ashcannon" || weapon === "mortar" || weapon === "scatter";
    const plasma = weapon === "lance" || weapon === "darts" || weapon === "headman";
    if (plasma) this.play("shotPlasma", { bus: "sfx", gain: 0.8 });
    else if (heavy) this.play("shotHeavy", { bus: "sfx", gain: 0.88, pitch: 0.8 });
    else this.play("shotRifle", { bus: "sfx", gain: 0.8 });
  }

  private enemyVoice(kind?: string): void {
    if (this.hurtCd > 0) return;
    this.hurtCd = 0.11;
    if (kind === "maw") {
      this.play("roar", { bus: "voice", gain: 0.7, pitch: 0.6 });
      return;
    }
    this.play("hurt", { bus: "voice", gain: 0.65 });
  }

  private spawnVoice(kind?: string): void {
    if (!kind) return;
    if (kind === "broodling" || kind === "skitter" || kind === "burster") this.play("bug", { bus: "voice", gain: 0.55 });
    else if (kind === "spitter" || kind === "priest") this.play("alien", { bus: "voice", gain: 0.6 });
    else if (kind === "carapace") this.play("brute", { bus: "voice", gain: 0.7 });
    else if (kind === "reaver") this.play("scream", { bus: "voice", gain: 0.65 });
  }

  private trackIntensity(sim: Sim, dt: number): void {
    let alive = 0;
    let near = 0;
    for (const e of sim.enemies) {
      if (!e.alive) continue;
      alive++;
      if (Math.hypot(e.x - sim.x, e.z - sim.z) < 8) near++;
    }
    const raw = combatIntensity(alive, near, sim.hp, sim.maxHp);
    this.musicClock += dt;
    this.smooth = pushIntensity(this.samples, this.musicClock, raw, dt);
    trackThresholds(this.hold, this.smooth, dt);
  }

  /** A boss wave, or a tyrant still on the field, takes the peak bed immediately. */
  private bossPressure(sim: Sim): boolean {
    if (sim.wave > 0 && sim.wave % 5 === 0) return true;
    for (const e of sim.enemies) if (e.alive && e.boss) return true;
    return false;
  }

  /** 8-bar phrase or the looping stem's own end, so a switch never lands mid-phrase. */
  private atPhrase(): boolean {
    const stem = this.stem;
    const ctx = this.ctx;
    if (!stem || !ctx) return true;
    return nearPhrase(ctx.currentTime - stem.started, this.bar, stem.dur);
  }

  private playLayer(layer: Layer): void {
    this.layer = layer;
    this.layerAge = 0;
    this.grooveDirty = false;
    const ctx = this.ctx;
    if (!ctx) return;
    let buf: AudioBuffer | undefined;
    let open: AudioBuffer | undefined;
    if (layer === "drone") buf = this.pickBuf("drone", 0);
    else if (layer === "groove") buf = this.pickBuf("groove", this.grooveIdx);
    else {
      this.peakVisits++;
      if (this.peakVisits === 1) {
        open = this.pickBuf("peakOpen", 0);
        buf = this.pickBuf("peakLoop", 0);
      } else {
        const alts = this.slots.get("peakAlt") ?? [];
        const loop = this.slots.get("peakLoop") ?? [];
        const pool = alts.length ? alts : loop;
        buf = pool[(this.peakVisits - 2) % Math.max(1, pool.length)];
      }
    }
    if (open && buf) {
      this.fadeCurrent();
      const stem = this.spawn(open, "music", 0.001, 1, false);
      this.opening = stem;
      if (stem) {
        const now = ctx.currentTime;
        stem.gain.gain.cancelScheduledValues(now);
        stem.gain.gain.setValueAtTime(0.001, now);
        stem.gain.gain.linearRampToValueAtTime(1, now + MUSIC_CROSSFADE);
        const loopBuf = buf;
        stem.src.onended = () => {
          try {
            stem.src.disconnect();
            stem.gain.disconnect();
          } catch {
            /* already gone */
          }
          if (this.layer !== "peak" || this.opening !== stem) return;
          this.opening = null;
          this.crossTo(loopBuf);
        };
      } else {
        this.crossTo(buf);
      }
    } else {
      this.fadeStem(this.opening);
      this.crossTo(buf);
    }
    if (layer === "drone") this.ensureWind();
    else this.fadeStem(this.wind);
  }

  private fadeCurrent(): void {
    const ctx = this.ctx;
    const stem = this.stem;
    if (!ctx || !stem) return;
    const now = ctx.currentTime;
    stem.gain.gain.cancelScheduledValues(now);
    stem.gain.gain.setValueAtTime(Math.max(0.001, stem.gain.gain.value), now);
    stem.gain.gain.linearRampToValueAtTime(0.001, now + MUSIC_CROSSFADE);
    try {
      stem.src.stop(now + MUSIC_CROSSFADE + 0.05);
    } catch {
      /* already stopped */
    }
    this.stem = null;
  }

  private crossTo(buf: AudioBuffer | undefined): void {
    const ctx = this.ctx;
    if (!ctx || !buf) return;
    const next = this.spawn(buf, "music", 0.001, 1, true);
    if (!next) return;
    const now = ctx.currentTime;
    next.gain.gain.cancelScheduledValues(now);
    next.gain.gain.setValueAtTime(0.001, now);
    next.gain.gain.linearRampToValueAtTime(1, now + MUSIC_CROSSFADE);
    if (this.stem) {
      const old = this.stem;
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(old.gain.gain.value, now);
      old.gain.gain.linearRampToValueAtTime(0.001, now + MUSIC_CROSSFADE);
      const stopAt = now + MUSIC_CROSSFADE + 0.05;
      try {
        old.src.stop(stopAt);
      } catch {
        /* already stopped */
      }
    }
    this.stem = next;
  }

  private ensureWind(): void {
    if (this.wind) return;
    const buf = this.pickBuf("wind", 0);
    if (!buf) return;
    const stem = this.spawn(buf, "music", 0.28, 1, true);
    this.wind = stem;
  }

  private fadeStem(stem: Stem | null): void {
    if (!stem || !this.ctx) return;
    const now = this.ctx.currentTime;
    stem.gain.gain.cancelScheduledValues(now);
    stem.gain.gain.setValueAtTime(Math.max(0.001, stem.gain.gain.value), now);
    stem.gain.gain.linearRampToValueAtTime(0.001, now + MUSIC_CROSSFADE);
    try {
      stem.src.stop(now + MUSIC_CROSSFADE + 0.05);
    } catch {
      /* already stopped */
    }
    if (stem === this.wind) this.wind = null;
    if (stem === this.opening) this.opening = null;
  }

  private stopStem(stem: Stem | null): void {
    if (!stem) return;
    try {
      stem.src.stop();
    } catch {
      /* already stopped */
    }
  }

  private pickBuf(slot: string, index: number): AudioBuffer | undefined {
    const list = this.slots.get(slot);
    if (!list?.length) return undefined;
    return list[index % list.length];
  }

  private slotCount(slot: string): number {
    return this.slots.get(slot)?.length ?? 0;
  }

  private duck(): void {
    this.duckUntil = performance.now() + 400;
  }

  private applyGains(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || !this.sfxGain || !this.voiceGain || !this.master) return;
    const now = ctx.currentTime;
    const duck = performance.now() < this.duckUntil ? Math.pow(10, -6 / 20) : 1;
    const pause = this.paused ? 0.35 : 1;
    const m = this.mix.music * duck * pause;
    this.musicGain.gain.setTargetAtTime(Math.max(0.0001, m), now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.mix.sfx * pause, now, 0.03);
    this.voiceGain.gain.setTargetAtTime(this.mix.voice * pause, now, 0.03);
  }
}

function fileName(f: AudioFile): string {
  const tail = f.url.split("/").pop() || f.id;
  return decodeURIComponent(tail);
}

function idOfSlot(slot: string): string | undefined {
  return AUDIO_BANK.find((f) => f.slot === slot)?.id;
}

function painSlot(ratio: number): string {
  if (ratio > 0.75) return "pain100";
  if (ratio > 0.5) return "pain75";
  if (ratio > 0.25) return "pain50";
  return "pain25";
}
