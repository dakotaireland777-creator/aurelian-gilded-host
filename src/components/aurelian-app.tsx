import { useEffect, useRef, useState, type ReactNode } from "react";
import { Flag, Flame, ScrollText, Shield, Swords } from "lucide-react";
import {
  CLASSES,
  COLORS,
  classById,
  lockText,
  dogmaById,
  type CardOffer,
  type ClassId,
  type ColorId,
} from "@/game/content";
import type { AurelianHost, DeathReport, TouchState } from "@/game/host";
import type { CreditLine } from "@/game/cast";
import type { HudSnap } from "@/game/sim";
import { buyUpgrade, loadSave, grantRun, noteBest, setColor, setLastClass, type SaveData, defaultSave } from "@/game/save";
import { loadMix, type AudioProgress, type Mix } from "@/game/audio";

type Phase = "select" | "play" | "level" | "dead" | "pause";

const EMPTY_HUD: HudSnap = {
  hp: 1,
  maxHp: 1,
  barrier: 0,
  score: 0,
  combo: 0,
  wave: 1,
  level: 1,
  xp: 0,
  xpNeed: 1,
  weapons: [],
  dogmas: [],
  cds: { bash: 0, bashMax: 1, banner: 0, bannerMax: 1, ult: 0, ultMax: 1, oath: 0, oathMax: 1 },
  blocking: false,
  bannerActive: false,
  ultActive: false,
  oathActive: false,
  oathName: "Oath",
  announce: "",
  toast: "",
  lowHp: false,
  bossName: "",
  bossHp: 0,
  bossMax: 1,
  hint: false,
  running: false,
  shield: 100,
  shieldLock: false,
  glory: false,
  countdown: 0,
  summary: null,
  time: 0,
  damageTaken: 0,
  bestCombo: 0,
};

export function AurelianApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<AurelianHost | null>(null);
  const saveRef = useRef<SaveData>(defaultSave());
  const phaseRef = useRef<Phase>("select");
  const touchRef = useRef<TouchState>({
    moveX: 0,
    moveZ: 0,
    aimX: 0,
    aimZ: 0,
    aiming: false,
    fire: false,
    block: false,
  });

  const [save, setSave] = useState<SaveData>(defaultSave);
  const [phase, setPhase] = useState<Phase>("select");
  const [classId, setClassId] = useState<ClassId>("bulwark");
  const [hud, setHud] = useState<HudSnap>(EMPTY_HUD);
  const [cards, setCards] = useState<CardOffer[]>([]);
  const [report, setReport] = useState<DeathReport | null>(null);
  const [earned, setEarned] = useState(0);
  const [error, setError] = useState("");
  const [coarse, setCoarse] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [credits, setCredits] = useState<CreditLine[]>([]);
  const [audio, setAudio] = useState<AudioProgress>({ loaded: 0, total: 1, ready: false });
  const [mix, setMix] = useState<Mix>(() => loadMix());
  const [showFps, setShowFps] = useState(false);
  const [fps, setFps] = useState(0);
  const showFpsRef = useRef(false);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    const loaded = loadSave();
    saveRef.current = loaded;
    setSave(loaded);
    const startClass = loaded.unlocked[loaded.lastClass] ? loaded.lastClass : "bulwark";
    setClassId(startClass);
    setCoarse(window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 820);
    const canvas = canvasRef.current;
    if (!canvas) return;
    let dead = false;
    let host: AurelianHost | null = null;
    void import("@/game/host").then(({ AurelianHost: Host }) => {
      if (dead || !canvasRef.current) return;
      try {
        host = new Host(canvasRef.current, {
          onHud: (snap) => {
            setHud(snap);
            if (showFpsRef.current) setFps(Math.round(host?.fps() ?? 0));
            if (snap.score > saveRef.current.bestScore) {
              const next = noteBest(saveRef.current, snap.score);
              saveRef.current = next;
              setSave(next);
            }
          },
          onOffer: (offer) => {
            setCards(offer);
            setPhase("level");
          },
          onDeath: (rep) => {
            const { save: next, earned: marks } = grantRun(saveRef.current, rep.score, rep.wave);
            saveRef.current = next;
            setSave(next);
            setEarned(marks);
            setReport(rep);
            setCredits(host?.credits() ?? []);
            setPhase("dead");
          },
          onCredits: (lines) => setCredits(lines),
          onAudio: (p) => setAudio(p),
        });
        host.preview(loaded.colors[startClass]);
        host.showClass(startClass);
        hostRef.current = host;
      } catch (err) {
        setError(err instanceof Error ? err.message : "The plaza could not be raised.");
      }
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "F3") {
        e.preventDefault();
        showFpsRef.current = !showFpsRef.current;
        setShowFps(showFpsRef.current);
        if (showFpsRef.current) setFps(Math.round(hostRef.current?.fps() ?? 0));
      } else if (phaseRef.current === "level" && /^Digit[123]$|^Numpad[123]$/.test(e.code)) {
        e.preventDefault();
        const n = e.code.startsWith("Numpad") ? Number(e.code.slice(6)) : Number(e.code.slice(5));
        pick(n - 1);
      } else if (e.code === "Enter" && phaseRef.current === "play" && hostRef.current?.sim.summary) {
        e.preventDefault();
        hostRef.current.continueWave();
      } else if (e.code === "Escape" && phaseRef.current === "play") {
        hostRef.current?.setPaused(true);
        setPhase("pause");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      dead = true;
      window.removeEventListener("keydown", onKey);
      host?.dispose();
      hostRef.current = null;
    };
    // mount only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pick(index: number) {
    const more = hostRef.current?.choose(index) ?? false;
    if (!more) setPhase("play");
  }

  function deploy() {
    const current = saveRef.current;
    if (!current.unlocked[classId]) return;
    const next = setLastClass(current, classId);
    saveRef.current = next;
    setSave(next);
    hostRef.current?.deploy(classId, next.colors[classId], next.purchased[classId], next.hymnUrl);
    setPhase("play");
  }

  function selectClass(id: ClassId) {
    setClassId(id);
    hostRef.current?.showClass(id);
    if (save.unlocked[id]) hostRef.current?.preview(save.colors[id]);
  }

  function paint(id: ColorId) {
    if (!save.unlocked[classId]) return;
    const next = setColor(save, classId, id);
    saveRef.current = next;
    setSave(next);
    hostRef.current?.preview(id);
  }

  function buy(id: string) {
    const next = buyUpgrade(save, classId, id);
    saveRef.current = next;
    setSave(next);
  }

  function pushTouch(partial: Partial<TouchState>) {
    touchRef.current = { ...touchRef.current, ...partial };
    hostRef.current?.setTouch(touchRef.current);
  }

  const def = classById(classId);
  const locked = !save.unlocked[classId];

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-bg text-fg">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label="Cathedral nave" />
      <div className={`pointer-events-none absolute inset-0 ${hud.lowHp && phase === "play" ? "vignette-hurt" : "vignette"}`} />

      {error ? (
        <p className="absolute inset-x-0 top-16 z-20 px-6 text-center text-ichor">{error}</p>
      ) : null}

      {phase === "select" ? (
        <SelectChrome
          save={save}
          classId={classId}
          locked={locked}
          onSelect={selectClass}
          onPaint={paint}
          onBuy={buy}
          onDeploy={deploy}
          onCredits={() => {
            setCredits(hostRef.current?.credits() ?? credits);
            setCreditsOpen(true);
          }}
        />
      ) : null}

      {phase === "play" || phase === "level" || phase === "pause" ? (
        <Hud snap={hud} oath={def.oathName} coarse={coarse} onLatch={(a) => hostRef.current?.latch(a)} onTouch={pushTouch} />
      ) : null}

      {phase === "level" ? <LevelUp cards={cards} onPick={pick} /> : null}

      {phase === "play" && hud.countdown > 0 ? (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <p className="font-display text-7xl text-gold">{Math.ceil(hud.countdown)}</p>
        </div>
      ) : null}

      {phase === "play" && hud.summary ? (
        <WaveSummary
          card={hud.summary}
          onContinue={() => hostRef.current?.continueWave()}
        />
      ) : null}

      {phase === "pause" ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/70 p-4">
          <div className="panel w-full max-w-md p-6 text-center">
            <p className="font-display text-2xl text-gold">Hold the line</p>
            <p className="mt-2 text-muted">The brood waits. So does the oath.</p>
            <MixSliders
              mix={mix}
              onChange={(partial) => {
                const next = { ...mix, ...partial };
                setMix(next);
                hostRef.current?.setMix(next);
              }}
            />
            <button
              className="mt-6 min-h-11 w-full bg-gold px-4 py-3 font-display text-bg"
              onClick={() => {
                hostRef.current?.setPaused(false);
                setPhase("play");
              }}
            >
              Resume the march
            </button>
          </div>
        </div>
      ) : null}

      {phase === "dead" && report ? (
        <DeathScreen
          report={report}
          earned={earned}
          best={save.bestScore}
          marks={save.marks}
          credits={credits}
          onRise={() => {
            setPhase("select");
            hostRef.current?.showClass(classId);
            hostRef.current?.preview(saveRef.current.colors[classId]);
          }}
        />
      ) : null}

      {showFps ? (
        <p className="pointer-events-none absolute top-2 right-2 z-40 bg-bg/80 px-2 py-1 font-mono text-xs text-gold">
          {fps} fps
        </p>
      ) : null}

      {creditsOpen ? (
        <CreditsPanel
          lines={credits}
          onClose={() => setCreditsOpen(false)}
        />
      ) : null}

      {!audio.ready ? (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-bg/85 p-6">
          <div className="w-full max-w-md">
            <p className="text-xs tracking-widest text-cobalt uppercase">CC0</p>
            <h2 className="font-display text-2xl text-gold">Raising the hymn</h2>
            <p className="mt-2 text-sm text-muted">Loading the recorded bank. Nothing is synthesized.</p>
            <div className="mt-4 h-2 w-full bg-border">
              <div
                className="h-full bg-gold"
                style={{ width: `${Math.round((audio.loaded / Math.max(1, audio.total)) * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted">
              {audio.loaded} / {audio.total}
            </p>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function SelectChrome({
  save,
  classId,
  locked,
  onSelect,
  onPaint,
  onBuy,
  onDeploy,
  onCredits,
}: {
  save: SaveData;
  classId: ClassId;
  locked: boolean;
  onSelect: (id: ClassId) => void;
  onPaint: (id: ColorId) => void;
  onBuy: (id: string) => void;
  onDeploy: () => void;
  onCredits: () => void;
}) {
  const def = classById(classId);
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col">
      <header className="pointer-events-auto flex items-end justify-between gap-3 px-4 pt-4 md:px-6">
        <div>
          <p className="text-xs tracking-widest text-cobalt uppercase">Aureate Throne</p>
          <h1 className="font-display text-2xl text-gold md:text-4xl">Aurelian — Gilded Host</h1>
        </div>
        <div className="text-right text-sm">
          <p className="text-gold">{save.marks} marks</p>
          <p className="text-muted">Best {save.bestScore}</p>
        </div>
      </header>

      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-3 md:flex-row md:overflow-hidden md:px-6">
        <div className="h-28 shrink-0 md:hidden" />
        <section className="panel pointer-events-auto w-full shrink-0 p-3 md:w-80 md:overflow-y-auto">
          <h2 className="font-display text-lg text-gold">Choose an oath</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CLASSES.map((c) => {
              const open = save.unlocked[c.id];
              const active = c.id === classId;
              return (
                <li key={c.id}>
                  <button
                    className={`w-full border px-3 py-3 text-left ${active ? "border-gold bg-bg" : "border-border bg-bg/40"}`}
                    onClick={() => onSelect(c.id)}
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-lg">{c.name}</span>
                      <span className="text-xs text-muted">{open ? "Sworn" : lockText(c.id)}</span>
                    </span>
                    <span className="mt-1 block text-sm text-muted">{c.epithet}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="pointer-events-none hidden flex-1 md:block" />

        <section className="panel pointer-events-auto w-full shrink-0 p-3 md:w-96 md:overflow-y-auto">
          <h2 className="font-display text-lg text-gold">{def.name}</h2>
          <p className="mt-1 text-sm text-muted">{def.blurb}</p>
          <p className="mt-3 text-sm">
            <span className="text-cobalt">{def.oathName}.</span> {def.oathDesc}
          </p>
          <h3 className="mt-4 text-xs tracking-widest text-muted uppercase">Plate</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c.id}
                disabled={locked}
                aria-label={c.name}
                title={c.name}
                onClick={() => onPaint(c.id)}
                className={`min-h-11 min-w-11 border px-2 py-2 text-xs ${save.colors[classId] === c.id ? "border-gold" : "border-border"}`}
              >
                <span className="flex items-center gap-2">
                  <span className="inline-block h-4 w-4 border border-border" style={{ background: c.plate }} />
                  <span className="inline-block h-4 w-4 border border-border" style={{ background: c.trim }} />
                </span>
              </button>
            ))}
          </div>
          <h3 className="mt-4 text-xs tracking-widest text-muted uppercase">Reliquary — six rites</h3>
          <ul className="mt-2 flex flex-col gap-2">
            {def.upgrades.map((u) => {
              const owned = save.purchased[classId].includes(u.id);
              const afford = save.marks >= u.cost && !locked && !owned;
              return (
                <li key={u.id} className="flex items-center justify-between gap-3 border border-border px-3 py-2">
                  <span>
                    <span className="block text-sm">{u.name}</span>
                    <span className="block text-xs text-muted">{u.desc}</span>
                  </span>
                  <button
                    disabled={!afford}
                    onClick={() => onBuy(u.id)}
                    className="min-h-11 shrink-0 border border-gold px-3 text-sm text-gold disabled:border-border disabled:text-muted"
                  >
                    {owned ? "Kept" : `${u.cost}`}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <footer className="pointer-events-auto flex flex-col items-center gap-2 px-4 pb-4">
        <button
          disabled={locked}
          onClick={onDeploy}
          className="min-h-12 w-full max-w-md bg-gold px-6 py-3 font-display text-lg text-bg disabled:bg-surface disabled:text-muted"
        >
          {locked ? `Locked — ${lockText(classId)}` : "Deploy"}
        </button>
        <button onClick={onCredits} className="min-h-11 text-sm text-cobalt underline-offset-2 hover:underline">
          Credits
        </button>
        <p className="text-center text-xs text-muted">
          WASD moves on the screen. Mouse aims. Hold left click to fire. Right click raises the shield. Left click while shielding bashes. Space bash. E banner. Q Last Stand. F glory kill or oath. F3 fps.
        </p>
      </footer>
    </div>
  );
}

function Hud({
  snap,
  oath,
  coarse,
  onLatch,
  onTouch,
}: {
  snap: HudSnap;
  oath: string;
  coarse: boolean;
  onLatch: (a: "bash" | "banner" | "ult" | "oath") => void;
  onTouch: (partial: Partial<TouchState>) => void;
}) {
  const hpPct = Math.max(0, Math.min(1, snap.hp / snap.maxHp));
  const xpPct = Math.max(0, Math.min(1, snap.xp / snap.xpNeed));
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 md:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-sm text-gold">Wave {snap.wave}</p>
          <p className="text-xs text-muted">Verse {snap.level}</p>
        </div>
        <div className="text-center">
          <p className="font-display text-3xl text-fg">{snap.score}</p>
          {snap.combo >= 2 ? <p className="text-sm text-gold">x{snap.combo} litany</p> : null}
        </div>
        <div className="text-right text-xs text-muted">
          {snap.dogmas.length ? <p className="text-cobalt">{snap.dogmas.length} dogmas</p> : <p>No dogma yet</p>}
        </div>
      </div>

      {snap.announce ? (
        <p className="pointer-events-none absolute top-16 left-1/2 w-full -translate-x-1/2 text-center font-display text-xl text-gold md:text-2xl">
          {snap.announce}
        </p>
      ) : null}
      {snap.toast ? (
        <p className="absolute top-28 left-1/2 -translate-x-1/2 text-center text-sm text-cobalt">{snap.toast}</p>
      ) : null}

      {snap.bossName ? (
        <div className="absolute top-24 right-3 left-3 md:top-20 md:right-auto md:left-1/2 md:w-80 md:-translate-x-1/2">
          <p className="text-center text-xs tracking-widest text-ichor uppercase">{snap.bossName}</p>
          <div className="mt-1 h-2 bg-surface">
            <div className="h-full bg-ichor" style={{ width: `${(snap.bossHp / snap.bossMax) * 100}%` }} />
          </div>
        </div>
      ) : null}

      <div>
        {snap.hint ? (
          <p className="mb-2 text-center text-xs text-muted">
            Screen-relative march. Aim with the mouse. Shield faces the cursor. The standard heals inside its ring.
          </p>
        ) : null}
        <div className="mb-2 h-1.5 bg-surface">
          <div className="h-full bg-cobalt" style={{ width: `${xpPct * 100}%` }} />
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="h-3 bg-surface">
              <div className="h-full bg-ichor" style={{ width: `${hpPct * 100}%` }} />
              {snap.barrier > 0 ? (
                <div
                  className="h-full bg-gold"
                  style={{ width: `${Math.min(100, (snap.barrier / snap.maxHp) * 100)}%`, marginTop: "-0.75rem" }}
                />
              ) : null}
            </div>
            <div className="mt-1 h-1.5 bg-surface">
              <div
                className="h-full"
                style={{
                  width: `${Math.max(0, Math.min(100, snap.shield))}%`,
                  background: snap.shieldLock ? "#c4493a" : "#7eb6ff",
                }}
              />
            </div>
            <p className="mt-1 text-xs text-muted">
              Vigor {Math.ceil(snap.hp)}/{Math.ceil(snap.maxHp)}
              {snap.blocking ? " · shield raised" : ""}
              {snap.shieldLock ? " · shield broken" : ""}
              {snap.glory ? " · F to execute" : ""}
              {snap.ultActive ? " · Last Stand" : ""}
              {snap.oathActive ? ` · ${snap.oathName}` : ""}
            </p>
            <p className="mt-1 truncate text-xs text-fg">
              {snap.weapons.map((w) => `${w.name} ${w.level}`).join(" · ")}
            </p>
          </div>
          <div className="flex gap-1">
            <Ability icon={<Swords className="size-4" />} k="Spc" cd={snap.cds.bash} max={snap.cds.bashMax} />
            <Ability icon={<Flag className="size-4" />} k="E" cd={snap.cds.banner} max={snap.cds.bannerMax} hot={snap.bannerActive} />
            <Ability icon={<Flame className="size-4" />} k="Q" cd={snap.cds.ult} max={snap.cds.ultMax} hot={snap.ultActive} />
            <Ability icon={<ScrollText className="size-4" />} k="F" cd={snap.cds.oath} max={snap.cds.oathMax} hot={snap.oathActive} title={oath} />
            <Ability icon={<Shield className="size-4" />} k="RMB" cd={0} max={1} hot={snap.blocking} />
          </div>
        </div>
        {snap.dogmas.length ? (
          <p className="mt-1 truncate text-xs text-gold">{snap.dogmas.map((d) => d.name).join(" · ")}</p>
        ) : null}
        {coarse ? <TouchBar onLatch={onLatch} onTouch={onTouch} /> : null}
      </div>
    </div>
  );
}

function Ability({
  icon,
  k,
  cd,
  max,
  hot,
  title,
}: {
  icon: ReactNode;
  k: string;
  cd: number;
  max: number;
  hot?: boolean;
  title?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(1, cd / max)) : 0;
  return (
    <div
      title={title}
      className={`relative flex h-12 w-11 flex-col items-center justify-center border ${hot ? "border-gold text-gold" : "border-border text-fg"} bg-surface/80`}
    >
      {icon}
      <span className="text-xs leading-none text-muted">{k}</span>
      {pct > 0.02 ? <span className="absolute inset-x-0 bottom-0 bg-bg/80" style={{ height: `${pct * 100}%` }} /> : null}
    </div>
  );
}

function LevelUp({ cards, onPick }: { cards: CardOffer[]; onPick: (i: number) => void }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/75 p-3">
      <div className="w-full max-w-5xl">
        <p className="text-center font-display text-2xl text-gold md:text-3xl">The verse rises</p>
        <p className="mb-4 text-center text-sm text-muted">Choose one. Keys 1, 2, or 3.</p>
        <div className="grid gap-3 md:grid-cols-3">
          {cards.map((card, i) => (
            <button
              key={`${card.ref}-${i}`}
              onClick={() => onPick(i)}
              className="panel min-h-44 border-2 p-4 text-left"
              style={{ borderColor: rarityHex(card.rarity), borderWidth: 2 }}
            >
              <span className="flex items-center justify-between text-xs tracking-widest uppercase">
                <span className="flex items-center gap-2">
                  {card.kind === "weapon" ? <Swords className="size-4" /> : <Shield className="size-4" />}
                  {card.rarity}
                </span>
                <span className="font-display text-lg">{i + 1}</span>
              </span>
              <span className="mt-3 block font-display text-xl text-fg">{card.title}</span>
              <span className="mt-2 block text-sm text-muted">{card.detail}</span>
              <span className="mt-3 block text-xs text-cobalt">{card.tag}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function MixSliders({ mix, onChange }: { mix: Mix; onChange: (partial: Partial<Mix>) => void }) {
  return (
    <div className="mt-5 flex flex-col gap-3 text-left text-xs tracking-widest text-muted uppercase">
      <label>
        Music
        <input
          className="mt-1 block w-full accent-[#d4a017]"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={mix.music}
          onChange={(e) => onChange({ music: Number(e.target.value) })}
        />
      </label>
      <label>
        SFX
        <input
          className="mt-1 block w-full accent-[#d4a017]"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={mix.sfx}
          onChange={(e) => onChange({ sfx: Number(e.target.value) })}
        />
      </label>
      <label>
        Voice
        <input
          className="mt-1 block w-full accent-[#d4a017]"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={mix.voice}
          onChange={(e) => onChange({ voice: Number(e.target.value) })}
        />
      </label>
    </div>
  );
}

function rarityHex(rarity: CardOffer["rarity"]): string {
  if (rarity === "relic") return "#d4b06a";
  if (rarity === "sacred") return "#b07cff";
  if (rarity === "rare") return "#7eadd8";
  return "#8a8478";
}

function clock(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function WaveSummary({ card, onContinue }: { card: NonNullable<HudSnap["summary"]>; onContinue: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/75 p-4">
      <div className="panel w-full max-w-lg p-6 text-center">
        <p className="text-xs tracking-widest text-cobalt uppercase">Wave {card.wave} holds</p>
        <h2 className="mt-1 font-display text-3xl text-gold">The nave is quiet</h2>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-left text-sm">
          <div className="border border-border p-3">
            <dt className="text-muted">Kills</dt>
            <dd className="font-display text-2xl">{card.kills}</dd>
          </div>
          <div className="border border-border p-3">
            <dt className="text-muted">Damage taken</dt>
            <dd className="font-display text-2xl">{card.damage}</dd>
          </div>
          <div className="border border-border p-3">
            <dt className="text-muted">Score</dt>
            <dd className="font-display text-2xl">{card.score}</dd>
          </div>
          <div className="border border-border p-3">
            <dt className="text-muted">Time</dt>
            <dd className="font-display text-2xl">{clock(card.time)}</dd>
          </div>
          <div className="col-span-2 border border-border p-3">
            <dt className="text-muted">Best combo</dt>
            <dd className="font-display text-2xl text-gold">x{card.bestCombo}</dd>
          </div>
        </dl>
        <button onClick={onContinue} className="mt-5 min-h-12 w-full bg-gold px-4 py-3 font-display text-lg text-bg">
          Continue
        </button>
      </div>
    </div>
  );
}

function DeathScreen({
  report,
  earned,
  best,
  marks,
  credits,
  onRise,
}: {
  report: DeathReport;
  earned: number;
  best: number;
  marks: number;
  credits: CreditLine[];
  onRise: () => void;
}) {
  const failed = credits.filter((c) => c.failed);
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/80 p-4">
      <div className="panel max-h-[92dvh] w-full max-w-lg overflow-y-auto p-6 text-center">
        <p className="text-xs tracking-widest text-ichor uppercase">The host falls</p>
        <h2 className="mt-2 font-display text-4xl text-gold">Rise again</h2>
        <dl className="mt-5 grid grid-cols-2 gap-3 text-left text-sm">
          <div className="border border-border p-3">
            <dt className="text-muted">Score</dt>
            <dd className="font-display text-2xl">{report.score}</dd>
          </div>
          <div className="border border-border p-3">
            <dt className="text-muted">Best</dt>
            <dd className="font-display text-2xl">{best}</dd>
          </div>
          <div className="border border-border p-3">
            <dt className="text-muted">Wave</dt>
            <dd className="font-display text-2xl">{report.wave}</dd>
          </div>
          <div className="border border-border p-3">
            <dt className="text-muted">Marks earned</dt>
            <dd className="font-display text-2xl text-gold">+{earned}</dd>
          </div>
          <div className="border border-border p-3">
            <dt className="text-muted">Time</dt>
            <dd className="font-display text-2xl">{clock(report.time)}</dd>
          </div>
          <div className="border border-border p-3">
            <dt className="text-muted">Damage taken</dt>
            <dd className="font-display text-2xl">{report.damageTaken}</dd>
          </div>
          <div className="col-span-2 border border-border p-3">
            <dt className="text-muted">Best combo</dt>
            <dd className="font-display text-2xl">x{report.bestCombo}</dd>
          </div>
        </dl>
        <p className="mt-3 text-sm text-muted">
          {report.kills} torn. Verse {report.level}. Purse {marks}.
          {report.dogmas.length ? ` Dogmas: ${report.dogmas.map((id) => dogmaById(id).name).join(", ")}.` : ""}
        </p>
        <p className="mt-3 text-left text-xs text-muted">
          Sounds: Warfork CC0 weapon/player/announcer sounds, Kenney impact and sci-fi audio, rubberduck 80 CC0 creature SFX, plinkfx, Red Eclipse ambience; music: Kistol, nene, Centurion_of_war and others via OpenGameArt, CC0.
        </p>
        <div className="mt-2 max-h-40 overflow-y-auto">
          <CreditsList lines={credits} />
        </div>
        {failed.length ? (
          <p className="mt-2 text-left text-xs text-ichor">Failed to load: {failed.map((c) => c.url).join(" · ")}</p>
        ) : null}
        <button onClick={onRise} className="mt-6 min-h-12 w-full bg-gold px-4 py-3 font-display text-lg text-bg">
          Rise again
        </button>
      </div>
    </div>
  );
}

function CreditsPanel({ lines, onClose }: { lines: CreditLine[]; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-bg/80 p-4">
      <div className="panel max-h-[88dvh] w-full max-w-2xl overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs tracking-widest text-cobalt uppercase">CC0</p>
            <h2 className="font-display text-2xl text-gold">Credits</h2>
          </div>
          <button onClick={onClose} className="min-h-11 border border-gold px-3 text-sm text-gold">
            Close
          </button>
        </div>
        <p className="mt-2 text-sm text-muted">
          Marines and props by Quaternius. Stone, night sky, and the powder casks by Poly Haven. Particles by Kenney. Sounds: Warfork CC0 weapon/player/announcer sounds, Kenney impact and sci-fi audio, rubberduck 80 CC0 creature SFX, plinkfx, Red Eclipse ambience; music: Kistol, nene, Centurion_of_war and others via OpenGameArt, CC0. Loaded from the project if the original host blocks the browser.
        </p>
        <CreditsList lines={lines} />
      </div>
    </div>
  );
}

function CreditsList({ lines, compact }: { lines: CreditLine[]; compact?: boolean }) {
  const shown = compact ? lines.slice(0, 8) : lines;
  return (
    <ul className={`mt-3 flex flex-col gap-1 text-left text-xs ${compact ? "max-h-28 overflow-y-auto" : ""}`}>
      {shown.map((line) => (
        <li key={line.url} className={`border border-border px-2 py-1.5 ${line.failed ? "text-ichor" : "text-muted"}`}>
          <span className="text-fg">{line.name}</span>
          {" · "}
          {line.author}
          {" · "}
          {line.license}
          {line.failed ? " · failed" : ""}
          <span className="mt-0.5 block truncate text-cobalt">{line.url}</span>
        </li>
      ))}
      {compact && lines.length > shown.length ? (
        <li className="text-muted">+{lines.length - shown.length} more on the menu credits.</li>
      ) : null}
      {lines.length === 0 ? <li className="text-muted">The ledger is still being written.</li> : null}
    </ul>
  );
}

function TouchBar({
  onLatch,
  onTouch,
}: {
  onLatch: (a: "bash" | "banner" | "ult" | "oath") => void;
  onTouch: (partial: Partial<TouchState>) => void;
}) {
  return (
    <div className="pointer-events-auto mt-3 flex items-end justify-between gap-2">
      <Stick
        label="March"
        onChange={(x, z, active) => onTouch({ moveX: active ? x : 0, moveZ: active ? z : 0 })}
      />
      <div className="grid grid-cols-3 gap-2">
        <TouchBtn label="Bash" onPress={() => onLatch("bash")} />
        <TouchBtn label="Banner" onPress={() => onLatch("banner")} />
        <TouchBtn label="Stand" onPress={() => onLatch("ult")} />
        <TouchBtn label="Oath" onPress={() => onLatch("oath")} />
        <TouchBtn label="Fire" hold onHold={(down) => onTouch({ fire: down })} />
        <TouchBtn label="Shield" hold onHold={(down) => onTouch({ block: down })} />
      </div>
      <Stick
        label="Aim"
        onChange={(x, z, active) => onTouch({ aimX: x, aimZ: z, aiming: active, fire: active })}
      />
    </div>
  );
}

function TouchBtn({
  label,
  onPress,
  hold,
  onHold,
}: {
  label: string;
  onPress?: () => void;
  hold?: boolean;
  onHold?: (down: boolean) => void;
}) {
  return (
    <button
      className="min-h-11 min-w-11 border border-gold bg-surface/90 px-2 text-xs text-gold"
      onPointerDown={(e) => {
        e.stopPropagation();
        e.preventDefault();
        if (hold) onHold?.(true);
        else onPress?.();
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        if (hold) onHold?.(false);
      }}
      onPointerLeave={() => {
        if (hold) onHold?.(false);
      }}
    >
      {label}
    </button>
  );
}

function Stick({
  label,
  onChange,
}: {
  label: string;
  onChange: (x: number, z: number, active: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  function read(clientX: number, clientY: number) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const z = (clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const l = Math.hypot(x, z) || 1;
    const k = l > 1 ? 1 / l : 1;
    onChange(x * k, z * k, true);
  }
  return (
    <div
      ref={ref}
      className="relative h-28 w-28 shrink-0 touch-none border border-border bg-surface/70"
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        read(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) read(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        onChange(0, 0, false);
      }}
    >
      <span className="absolute inset-0 flex items-center justify-center text-xs text-muted">{label}</span>
    </div>
  );
}
