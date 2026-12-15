import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { HighlightLayer } from "@babylonjs/core/Layers/highlightLayer";
import { Ray } from "@babylonjs/core/Culling/ray";
import { colorById, type CardOffer, type ClassId, type ColorId } from "./content";
import { Sim, type HudSnap, type InputFrame } from "./sim";
import { Atmosphere } from "./atmosphere";
import { Nave, lowGpu } from "./nave";
import { Roster, type CreditLine } from "./cast";
import { Soundscape, type AudioProgress, type Mix } from "./audio";

export interface DeathReport {
  score: number;
  wave: number;
  kills: number;
  level: number;
  dogmas: string[];
  time: number;
  damageTaken: number;
  bestCombo: number;
}

export interface HostCallbacks {
  onHud: (snap: HudSnap) => void;
  onOffer: (cards: CardOffer[]) => void;
  onDeath: (report: DeathReport) => void;
  onCredits?: (lines: CreditLine[]) => void;
  onAudio?: (p: AudioProgress) => void;
}

export interface TouchState {
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  aiming: boolean;
  fire: boolean;
  block: boolean;
}

const MOVE_KEYS = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
]);

function hexColor(hex: string): Color3 {
  const n = Number.parseInt(hex.slice(1), 16);
  return new Color3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function makeMat(name: string, scene: Scene, hex: string, emit = 0): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  const c = hexColor(hex);
  m.diffuseColor = c;
  m.specularColor = new Color3(0.12, 0.1, 0.08);
  m.emissiveColor = c.scale(emit);
  m.specularPower = 32;
  return m;
}

interface Boom {
  mesh: Mesh;
  life: number;
  r: number;
}

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      getPos: () => { x: number; z: number };
      getCam?: () => { x: number; y: number; z: number };
      setYaw?: (y: number) => void;
      setKeys: (codes: string[]) => void;
      setSteer?: (v: number) => void;
      enemyClips?: () => { clip: string; playing: number; actors: number; pools: string };
    };
    __aurelian?: {
      deploy: () => void;
      choose: (i: number) => void;
      ready: () => boolean;
      credits: () => CreditLine[];
      audio: () => { ready: boolean; loaded: number; total: number; failed: string[]; ctx: string; slots: number; layer: string; peak: number };
      setPaused: (v: boolean) => void;
      setMix: (partial: Partial<Mix>) => void;
    };
  }
}

export class AurelianHost {
  readonly sim = new Sim();
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly camera: ArcRotateCamera;
  private readonly canvas: HTMLCanvasElement;
  private readonly cb: HostCallbacks;
  private readonly atmo: Atmosphere;
  private readonly roster: Roster;
  private readonly nave: Nave;
  private readonly sound: Soundscape;
  private readonly highlight: HighlightLayer;
  private highlighted: Mesh[] = [];

  private keys = new Set<string>();
  private forced: Set<string> | null = null;
  private pointerX = -1;
  private pointerY = -1;
  private fireBtn = false;
  private blockBtn = false;
  private bashLatch = false;
  private bannerLatch = false;
  private ultLatch = false;
  private oathLatch = false;
  private touch: TouchState = {
    moveX: 0,
    moveZ: 0,
    aimX: 0,
    aimZ: 0,
    aiming: false,
    fire: false,
    block: false,
  };

  private zoom = 19;
  private zoomNow = 19;
  private focusX = 0;
  private focusZ = 0;
  private shakeAmp = 0;
  private acc = 0;
  private hudClock = 0;
  private paused = false;
  private offerSent = false;
  private deathSent = false;
  private lastSpeed = 0;
  private walk = 0;
  private walkAmt = 0;
  private disposed = false;
  private hymn: HTMLAudioElement | null = null;

  private plate!: StandardMaterial;
  private trim!: StandardMaterial;
  private cloth!: StandardMaterial;
  private glow!: StandardMaterial;
  private gemMat!: StandardMaterial;
  private shield!: Mesh;
  private shieldEnergyMat!: StandardMaterial;
  private shieldInner!: Mesh;
  private gloryRings: Mesh[] = [];
  private tellRings: Mesh[] = [];
  private floatRoot: HTMLDivElement | null = null;
  private floaters: { el: HTMLDivElement; x: number; z: number; y: number; life: number }[] = [];
  private floaterPool: HTMLDivElement[] = [];
  private gloryHl!: HighlightLayer;
  private gloryOn: Mesh[] = [];
  private swingArc!: Mesh;
  private ring!: Mesh;
  private bannerRoot!: TransformNode;
  private bannerRing!: Mesh;
  private pBullets: Mesh[] = [];
  private eBullets: Mesh[] = [];
  private gemMeshes: Mesh[] = [];
  private shockMeshes: Mesh[] = [];
  private booms: Boom[] = [];

  private readonly onKeyDown: (e: KeyboardEvent) => void;
  private readonly onKeyUp: (e: KeyboardEvent) => void;
  private readonly onBlur: () => void;
  private readonly onPointerDown: (e: PointerEvent) => void;
  private readonly onPointerUp: (e: PointerEvent) => void;
  private readonly onPointerMove: (e: PointerEvent) => void;
  private readonly onContext: (e: Event) => void;
  private readonly onWheel: (e: WheelEvent) => void;
  private readonly onResize: () => void;

  constructor(canvas: HTMLCanvasElement, cb: HostCallbacks) {
    this.canvas = canvas;
    this.cb = cb;
    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: false,
      stencil: true,
      powerPreference: "high-performance",
      adaptToDeviceRatio: true,
    });
    if (window.innerWidth < 760 && window.devicePixelRatio > 1.5) this.engine.setHardwareScalingLevel(1.25);
    this.scene = new Scene(this.engine);
    if (lowGpu(this.scene)) this.engine.disableUniformBuffers = true;
    this.scene.clearColor = new Color4(0.043, 0.039, 0.063, 1);
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogDensity = 0.012;
    this.scene.fogColor = Color3.FromHexString("#0b0a10");
    this.scene.skipPointerMovePicking = true;
    this.camera = new ArcRotateCamera("cam", Math.PI / 2, (35 * Math.PI) / 180, 19, Vector3.Zero(), this.scene);
    this.camera.fov = 0.8;
    this.camera.minZ = 0.15;
    this.camera.maxZ = 640;
    this.camera.lowerBetaLimit = (35 * Math.PI) / 180;
    this.camera.upperBetaLimit = (35 * Math.PI) / 180;
    this.camera.lowerAlphaLimit = Math.PI / 2;
    this.camera.upperAlphaLimit = Math.PI / 2;
    this.camera.lowerRadiusLimit = 13;
    this.camera.upperRadiusLimit = 34;
    this.camera.inertia = 0;
    this.camera.inputs.clear();
    this.scene.activeCamera = this.camera;
    void Ray;

    const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0.15), this.scene);
    hemi.intensity = 0.38;
    hemi.diffuse = new Color3(0.55, 0.64, 0.82);
    hemi.groundColor = new Color3(0.04, 0.035, 0.05);
    const moon = new DirectionalLight("moon", new Vector3(-0.35, -1, 0.15), this.scene);
    moon.intensity = 0.72;
    moon.diffuse = new Color3(0.62, 0.74, 1);

    this.atmo = new Atmosphere(this.scene, this.camera);
    this.roster = new Roster(this.scene, () => this.publishCredits());
    this.nave = new Nave(this.scene, () => this.publishCredits());
    this.sound = new Soundscape(() => this.publishCredits());
    void this.sound.preload((p) => this.cb.onAudio?.(p));
    this.highlight = new HighlightLayer("playerglow", this.scene);
    this.highlight.blurHorizontalSize = 0.6;
    this.highlight.blurVerticalSize = 0.6;
    this.highlight.outerGlow = true;
    this.highlight.innerGlow = true;
    this.gloryHl = new HighlightLayer("glory", this.scene);
    this.gloryHl.innerGlow = false;
    this.gloryHl.outerGlow = true;
    this.floatRoot = document.createElement("div");
    this.floatRoot.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:16";
    canvas.parentElement?.appendChild(this.floatRoot);

    this.buildProps();
    this.buildPools();
    this.refreshHighlight();
    this.placeCamera(0);

    this.onKeyDown = (e) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (MOVE_KEYS.has(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === "Space") this.bashLatch = true;
      if (e.code === "KeyE") this.bannerLatch = true;
      if (e.code === "KeyQ") this.ultLatch = true;
      if (e.code === "KeyF") this.oathLatch = true;
    };
    this.onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this.onBlur = () => {
      this.keys.clear();
      this.fireBtn = false;
      this.blockBtn = false;
    };
    this.onPointerDown = (e) => {
      this.sound.resume();
      if (e.button === 0) this.fireBtn = true;
      if (e.button === 2) {
        this.blockBtn = true;
        e.preventDefault();
      }
    };
    this.onPointerUp = (e) => {
      if (e.button === 0) this.fireBtn = false;
      if (e.button === 2) this.blockBtn = false;
    };
    this.onPointerMove = (e) => {
      this.pointerX = e.clientX;
      this.pointerY = e.clientY;
    };
    this.onContext = (e) => e.preventDefault();
    this.onWheel = (e) => {
      e.preventDefault();
      this.zoom = Math.max(13, Math.min(34, this.zoom + Math.sign(e.deltaY) * 1.2));
    };
    this.onResize = () => this.engine.resize();

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    window.addEventListener("resize", this.onResize);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("contextmenu", this.onContext);
    canvas.addEventListener("wheel", this.onWheel, { passive: false });

    window.__controlsTest = {
      getYaw: () => this.sim.yaw,
      getSpeed: () => this.lastSpeed,
      getPos: () => ({ x: this.sim.x, z: this.sim.z }),
      getCam: () => ({ x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z }),
      setYaw: (y: number) => {
        this.sim.yaw = y;
      },
      setKeys: (codes) => {
        this.forced = codes.length ? new Set(codes) : null;
      },
      setSteer: () => {},
      enemyClips: () => this.roster.clipSample(),
    };
    window.__aurelian = {
      deploy: () => this.deploy("bulwark", "aureate", []),
      choose: (i) => this.choose(i),
      ready: () => this.roster.isReady(),
      credits: () => this.credits(),
      audio: () => this.sound.status(),
      setPaused: (v: boolean) => this.setPaused(v),
      setMix: (partial: Partial<Mix>) => this.setMix(partial),
    };

    this.engine.runRenderLoop(() => {
      if (this.disposed) return;
      this.tick();
      this.scene.render();
    });
  }

  setTouch(state: TouchState): void {
    this.touch = state;
  }

  setPaused(v: boolean): void {
    this.paused = v;
    this.sound.setPaused(v);
    if (!v) this.bashLatch = false;
  }

  latch(action: "bash" | "banner" | "ult" | "oath"): void {
    if (action === "bash") this.bashLatch = true;
    if (action === "banner") this.bannerLatch = true;
    if (action === "ult") this.ultLatch = true;
    if (action === "oath") this.oathLatch = true;
  }

  preview(color: ColorId): void {
    this.applyColor(color);
  }

  showClass(id: ClassId): void {
    this.roster.setClass(id);
    this.refreshHighlight();
  }

  deploy(classId: ClassId, color: ColorId, purchased: string[], hymnUrl = ""): void {
    this.deathSent = false;
    this.offerSent = false;
    this.paused = false;
    this.zoom = 19;
    this.showClass(classId);
    this.applyColor(color);
    const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    this.nave.reshuffle(seed || 1);
    this.sim.start(classId, purchased);
    this.sim.setBarrels(this.nave.barrels());
    this.focusX = 0;
    this.focusZ = 0;
    this.playHymn(hymnUrl);
    this.sound.resume();
    this.cb.onHud(this.sim.snap());
  }

  continueWave(): void {
    this.sim.continueWave();
  }

  choose(index: number): boolean {
    this.sim.choose(index);
    this.offerSent = false;
    if (this.sim.offer) {
      this.offerSent = true;
      this.cb.onOffer(this.sim.offer);
      return true;
    }
    return false;
  }

  setHymn(url: string): void {
    this.playHymn(url);
  }

  dispose(): void {
    this.disposed = true;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("contextmenu", this.onContext);
    this.canvas.removeEventListener("wheel", this.onWheel);
    if (window.__controlsTest) delete window.__controlsTest;
    if (window.__aurelian) delete window.__aurelian;
    this.hymn?.pause();
    this.floatRoot?.remove();
    this.sound.dispose();
    this.nave.dispose();
    this.atmo.dispose();
    this.roster.dispose();
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
  }

  fps(): number {
    return this.engine.getFps();
  }

  credits(): CreditLine[] {
    this.roster.markTextureFailures(this.atmo.failures);
    return [...this.roster.creditLines(), ...this.nave.lines(), ...this.atmo.lines(), ...this.sound.lines()];
  }

  mix(): Mix {
    return this.sound.getMix();
  }

  setMix(partial: Partial<Mix>): void {
    this.sound.setMix(partial);
  }

  private publishCredits(): void {
    this.refreshHighlight();
    this.cb.onCredits?.(this.credits());
  }

  private refreshHighlight(): void {
    for (const mesh of this.highlighted) this.highlight.removeMesh(mesh);
    const color = Color3.FromHexString("#ffcc44");
    this.highlighted = this.roster.marineMeshes();
    for (const mesh of this.highlighted) this.highlight.addMesh(mesh, color);
  }

  private playHymn(url: string): void {
    if (!url) return;
    if (!this.hymn) {
      this.hymn = new Audio(url);
      this.hymn.loop = true;
      this.hymn.volume = 0.55;
    } else if (this.hymn.src !== url) {
      this.hymn.src = url;
    }
    void this.hymn.play().catch(() => {});
  }

  private held(): Set<string> {
    return this.forced ?? this.keys;
  }

  private sample(): InputFrame {
    const keys = this.held();
    let mx = 0;
    let mz = 0;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
    if (keys.has("KeyW") || keys.has("ArrowUp")) mz -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) mz += 1;
    if (!this.forced && (Math.abs(this.touch.moveX) > 0.08 || Math.abs(this.touch.moveZ) > 0.08)) {
      mx = this.touch.moveX;
      mz = this.touch.moveZ;
    }
    const l = Math.hypot(mx, mz);
    if (l > 1) {
      mx /= l;
      mz /= l;
    }
    // Camera sits on +Z, so Babylon's view +X is world −X. Negate strafe only.
    mx = -mx;
    this.lastSpeed = l * this.sim.speed;

    let aimX = this.sim.x;
    let aimZ = this.sim.z - 1;
    let aimValid = false;
    if (!this.forced && this.touch.aiming) {
      aimX = this.sim.x + this.touch.aimX * 14;
      aimZ = this.sim.z + this.touch.aimZ * 14;
      aimValid = true;
    } else if (this.pointerX >= 0) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = ((this.pointerX - rect.left) / Math.max(1, rect.width)) * this.engine.getRenderWidth();
      const sy = ((this.pointerY - rect.top) / Math.max(1, rect.height)) * this.engine.getRenderHeight();
      const ray = this.scene.createPickingRay(sx, sy, Matrix.Identity(), this.camera);
      if (Math.abs(ray.direction.y) > 1e-4) {
        const t = -ray.origin.y / ray.direction.y;
        if (t > 0) {
          aimX = ray.origin.x + ray.direction.x * t;
          aimZ = ray.origin.z + ray.direction.z * t;
          aimValid = true;
        }
      }
    }

    const bash = this.bashLatch;
    const banner = this.bannerLatch;
    const ult = this.ultLatch;
    const oath = this.oathLatch;
    this.bashLatch = false;
    this.bannerLatch = false;
    this.ultLatch = false;
    this.oathLatch = false;
    const fire = this.fireBtn || this.touch.fire || (this.touch.aiming && Math.hypot(this.touch.aimX, this.touch.aimZ) > 0.35);
    const block = this.blockBtn || this.touch.block;
    return { moveX: mx, moveZ: mz, aimX, aimZ, aimValid, fire, block, bash, banner, ult, oath };
  }

  private tick(): void {
    const dt = Math.min(0.05, this.engine.getDeltaTime() / 1000);
    this.placeCamera(dt);
    const input = this.sample();
    if (this.sim.running && !this.sim.dead && !this.paused && !this.sim.offer && !this.sim.summary) {
      this.acc += dt;
      let guard = 0;
      let first = true;
      while (this.acc >= 1 / 60 && guard < 5) {
        const use = first
          ? input
          : { ...input, bash: false, banner: false, ult: false, oath: false };
        this.sim.step(1 / 60, use);
        this.consumeJuice();
        first = false;
        this.acc -= 1 / 60;
        guard++;
      }
    }
    const scene = this.scene as Scene & { animationTimeScale?: number };
    scene.animationTimeScale = this.sim.timeScale;
    this.roster.setTimeScale(this.sim.timeScale);
    this.syncWorld(dt);
    this.placeCamera(dt);
    this.hudClock += dt;
    const urgent = this.sim.countdown > 0 || this.sim.summary != null;
    if (urgent || this.hudClock > 0.12) {
      this.hudClock = 0;
      this.cb.onHud(this.sim.snap());
    }
    if (this.sim.offer && !this.offerSent) {
      this.offerSent = true;
      this.cb.onOffer(this.sim.offer);
    }
    if (this.sim.dead && !this.deathSent) {
      this.deathSent = true;
      this.cb.onDeath({
        score: this.sim.score,
        wave: this.sim.wave,
        kills: this.sim.kills,
        level: this.sim.level,
        dogmas: this.sim.dogmas.slice(),
        time: this.sim.time,
        damageTaken: Math.round(this.sim.damageTaken),
        bestCombo: this.sim.bestCombo,
      });
    }
  }

  private consumeJuice(): void {
    for (const h of this.sim.hits) this.atmo.splatter(h.x, h.z, h.big, h.nx, h.nz);
    for (const d of this.sim.deaths) {
      this.atmo.splatter(d.x, d.z, true);
      this.atmo.pool(d.x, d.z);
      this.roster.noteDeath(d);
    }
    for (const n of this.sim.nums) this.spawnFloater(n.x, n.z, n.text, n.kind);
    if (this.sim.muzzleT > 0.02) {
      const m = this.roster.muzzleWorld();
      this.atmo.flash(m.x, m.y, m.z);
    }
    for (const b of this.sim.booms) {
      const puff = this.booms.find((p) => p.life <= 0);
      if (!puff) continue;
      puff.life = 0.28;
      puff.r = b.r;
      puff.mesh.position.set(b.x, 0.35, b.z);
      puff.mesh.scaling.set(0.2, 0.2, 0.2);
      puff.mesh.setEnabled(true);
      puff.mesh.material = b.friendly ? this.glow : this.booms[0]!.mesh.material;
    }
    for (const c of this.sim.ear) {
      this.sound.hear(c.k, c.tag, c.n ?? 1);
      if (c.k === "parry") this.atmo.flash(this.sim.x, 1.3, this.sim.z);
    }
    if (this.sim.shake > this.shakeAmp) this.shakeAmp = this.sim.shake;
  }

  private syncWorld(dt: number): void {
    const moving =
      this.lastSpeed > 0.4 && this.sim.running && !this.paused && !this.sim.offer && !this.sim.dead;
    this.roster.update(dt, this.sim, moving);
    this.sound.follow(this.sim, dt, moving);
    const blocking = this.sim.blocking;
    const raised = blocking ? 1 : 0.82;
    if (blocking) {
      this.shield.position.set(0.05, 1.15, 0.72);
      this.shield.rotation.set(0.08, 0, 0);
      this.shield.scaling.set(1.12, 1.12, 1);
    } else {
      this.shield.position.set(-0.48, 1.15, 0.05);
      this.shield.rotation.set(0.4, 1.15, 0.2);
      this.shield.scaling.set(0.78, 0.78, 0.78);
    }
    const pulse = 0.55 + Math.sin(performance.now() / 180) * 0.12;
    this.shieldEnergyMat.alpha = blocking ? 0.42 + pulse * 0.25 : 0.18;
    this.shieldEnergyMat.emissiveColor = this.sim.shieldLock > 0 ? new Color3(0.55, 0.12, 0.08) : new Color3(0.35 + pulse * 0.2, 0.62, 1);
    this.shieldInner.scaling.set(raised, raised, 1);
    this.syncGlory();
    this.syncRings();
    this.syncFloaters(dt);
    this.swingArc.setEnabled(this.sim.swingT > 0);
    const haloPulse = 1 + Math.sin(performance.now() / 420) * 0.08;
    this.ring.position.set(this.sim.x, 0.04, this.sim.z);
    this.ring.scaling.set(haloPulse, haloPulse, 1);

    this.syncPool(this.pBullets, this.sim.bullets, 0.55, true);
    this.syncPool(this.eBullets, this.sim.ebullets, this.sim.running ? 1.15 : 0.4, false);
    for (let i = 0; i < this.gemMeshes.length; i++) {
      const g = this.sim.gems[i];
      const m = this.gemMeshes[i]!;
      if (!g?.alive) {
        m.setEnabled(false);
        continue;
      }
      m.setEnabled(true);
      m.position.set(g.x, 0.35 + Math.sin(performance.now() / 200 + i) * 0.08, g.z);
      m.rotation.y += dt * 3;
      m.scaling.setAll(g.rare ? 1.7 : 1);
      m.material = g.rare ? this.glow : this.gemMat;
    }
    for (let i = 0; i < this.shockMeshes.length; i++) {
      const s = this.sim.shocks[i];
      const m = this.shockMeshes[i]!;
      if (!s?.alive) {
        m.setEnabled(false);
        continue;
      }
      m.setEnabled(true);
      m.position.set(s.x, 0.08, s.z);
      m.scaling.set(s.r, s.r, s.r);
    }
    if (this.sim.banner) {
      this.bannerRoot.setEnabled(true);
      this.bannerRoot.position.set(this.sim.banner.x, 0, this.sim.banner.z);
      const wave = 1 + Math.sin(performance.now() / 180) * 0.04;
      this.bannerRing.scaling.set(this.sim.banner.r * wave, this.sim.banner.r * wave, this.sim.banner.r * wave);
    } else this.bannerRoot.setEnabled(false);

    for (const b of this.booms) {
      if (b.life <= 0) continue;
      b.life -= dt;
      const k = 1 - b.life / 0.28;
      b.mesh.scaling.setAll(b.r * (0.3 + k));
      b.mesh.visibility = b.life / 0.28;
      if (b.life <= 0) b.mesh.setEnabled(false);
    }
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 1.8);
    this.nave.syncBarrels(this.sim.barrelHp);
    this.nave.update(dt);
    if (this.sim.running) {
      this.atmo.feet(this.sim.x, this.sim.z);
      let near = 0;
      for (const e of this.sim.enemies) {
        if (!e.alive) continue;
        const dx = e.x - this.sim.x;
        const dz = e.z - this.sim.z;
        if (dx * dx + dz * dz > 16 * 16) continue;
        this.atmo.feet(e.x, e.z);
        if (++near > 8) break;
      }
    }
    this.atmo.update(dt);
  }

  private syncPool(
    meshes: Mesh[],
    pool: { alive: boolean; x: number; z: number; vx: number; vz: number; r: number; big: boolean; weapon: string }[],
    y: number,
    gold: boolean,
  ): void {
    for (let i = 0; i < meshes.length; i++) {
      const b = pool[i];
      const m = meshes[i]!;
      if (!b?.alive || b.weapon === "ghostflail") {
        if (b?.alive && b.weapon === "ghostflail") {
          m.setEnabled(true);
          m.position.set(b.x, 0.7, b.z);
          m.scaling.set(b.r, 0.15, b.r);
          m.rotation.y += 0.4;
        } else m.setEnabled(false);
        continue;
      }
      m.setEnabled(true);
      m.position.set(b.x, y, b.z);
      m.rotation.y = Math.atan2(b.vx, b.vz);
      const s = b.big ? 1.7 : 1;
      m.scaling.set(0.7 * s, 0.7 * s, gold ? 1.6 * s : 1.1 * s);
    }
  }

  private placeCamera(dt: number): void {
    const k = dt > 0 ? 1 - Math.exp(-dt / 0.1) : 1;
    this.focusX += (this.sim.x - this.focusX) * k;
    this.focusZ += (this.sim.z - this.focusZ) * k;
    this.zoomNow += (this.zoom - this.zoomNow) * (dt > 0 ? 1 - Math.exp(-dt / 0.12) : 1);
    const jx = (Math.random() - 0.5) * this.shakeAmp;
    const jz = (Math.random() - 0.5) * this.shakeAmp;
    this.camera.target.set(this.focusX + jx, 0.9, this.focusZ + jz);
    this.camera.alpha = Math.PI / 2;
    this.camera.beta = (35 * Math.PI) / 180;
    const gloryZoom = this.sim.gloryT > 0 ? 0.8 : 1;
    this.camera.radius = this.zoomNow * gloryZoom;
    this.camera.fov = 0.8 * (1 + Math.max(0, this.sim.fovPunch));
    this.atmo.follow(this.focusX, this.focusZ);
  }

  private applyColor(id: ColorId): void {
    const c = colorById(id);
    const plate = hexColor(c.plate);
    const trim = hexColor(c.trim);
    const cloth = hexColor(c.cloth);
    const glow = hexColor(c.glow);
    this.plate.diffuseColor = plate;
    this.plate.emissiveColor = plate.scale(0.28);
    this.trim.diffuseColor = trim;
    this.trim.emissiveColor = trim.scale(0.12);
    this.cloth.diffuseColor = cloth;
    this.glow.diffuseColor = glow;
    this.glow.emissiveColor = glow.scale(0.85);
    this.roster.setTint(c.plate, c.trim);
  }

  private buildProps(): void {
    this.plate = makeMat("plate", this.scene, "#1b3f9a", 0.08);
    this.cloth = makeMat("cloth", this.scene, "#101820", 0);
    this.glow = makeMat("glow", this.scene, "#ffd36a", 0.9);
    if (!this.trim) this.trim = makeMat("trim", this.scene, "#d4a017", 0.15);
    const dark = makeMat("darkmetal", this.scene, "#1a1c22", 0.02);
    const pivot = this.roster.pivot;

    this.shield = MeshBuilder.CreateBox("shield", { width: 0.7, height: 0.92, depth: 0.04 }, this.scene);
    this.shield.parent = pivot;
    const rimMat = makeMat("shieldRim", this.scene, "#f0c14a", 1);
    this.shieldEnergyMat = makeMat("shieldEnergy", this.scene, "#7eb6ff", 1);
    this.shieldEnergyMat.alpha = 0.55;
    this.shieldEnergyMat.backFaceCulling = false;
    this.shield.material = this.shieldEnergyMat;
    this.shield.isPickable = false;
    const rim = MeshBuilder.CreateTorus("shieldRim", { diameter: 1.22, thickness: 0.075, tessellation: 28 }, this.scene);
    rim.parent = this.shield;
    rim.rotation.x = Math.PI / 2;
    rim.material = rimMat;
    rim.isPickable = false;
    const rim2 = MeshBuilder.CreateTorus("shieldRimInner", { diameter: 0.72, thickness: 0.035, tessellation: 22 }, this.scene);
    rim2.parent = this.shield;
    rim2.rotation.x = Math.PI / 2;
    rim2.position.z = 0.03;
    rim2.material = rimMat;
    rim2.isPickable = false;
    this.shieldInner = MeshBuilder.CreatePlane("shieldInner", { width: 0.48, height: 0.62 }, this.scene);
    this.shieldInner.parent = this.shield;
    this.shieldInner.position.z = 0.045;
    this.shieldInner.material = this.shieldEnergyMat;
    this.shieldInner.isPickable = false;
    const barV = MeshBuilder.CreateBox("shieldBarV", { width: 0.05, height: 0.7, depth: 0.03 }, this.scene);
    barV.parent = this.shield;
    barV.position.z = 0.05;
    barV.material = rimMat;
    barV.isPickable = false;
    const barH = MeshBuilder.CreateBox("shieldBarH", { width: 0.5, height: 0.045, depth: 0.03 }, this.scene);
    barH.parent = this.shield;
    barH.position.z = 0.05;
    barH.material = rimMat;
    barH.isPickable = false;
    const boss = MeshBuilder.CreateCylinder("boss", { height: 0.08, diameter: 0.22, tessellation: 10 }, this.scene);
    boss.parent = this.shield;
    boss.rotation.x = Math.PI / 2;
    boss.position.z = 0.08;
    boss.material = this.plate;
    boss.isPickable = false;
    this.shield.position.set(-0.48, 1.15, 0.05);
    const ringMat = makeMat("gloryRing", this.scene, "#ff2a2a", 1);
    ringMat.alpha = 0.85;
    ringMat.disableLighting = true;
    for (let i = 0; i < 8; i++) {
      const ring = MeshBuilder.CreateTorus(`glory${i}`, { diameter: 1.6, thickness: 0.06, tessellation: 20 }, this.scene);
      ring.rotation.x = Math.PI / 2;
      ring.material = ringMat;
      ring.isPickable = false;
      ring.setEnabled(false);
      this.gloryRings.push(ring);
    }
    const tellMat = makeMat("tell", this.scene, "#ffb020", 0.8);
    tellMat.alpha = 0.55;
    tellMat.disableLighting = true;
    for (let i = 0; i < 4; i++) {
      const ring = MeshBuilder.CreateTorus(`tell${i}`, { diameter: 2, thickness: 0.12, tessellation: 24 }, this.scene);
      ring.rotation.x = Math.PI / 2;
      ring.material = tellMat;
      ring.isPickable = false;
      ring.setEnabled(false);
      this.tellRings.push(ring);
    }

    this.swingArc = MeshBuilder.CreateBox("arc", { width: 1.5, height: 0.06, depth: 0.28 }, this.scene);
    this.swingArc.parent = pivot;
    this.swingArc.position.set(0, 1.05, 1.15);
    this.swingArc.material = this.glow;
    this.swingArc.setEnabled(false);
    this.swingArc.isPickable = false;

    const halo = makeMat("halo", this.scene, "#ffd36a", 1);
    halo.disableLighting = true;
    this.ring = MeshBuilder.CreateTorus("halo", { diameter: 2.8, thickness: 0.045, tessellation: 42 }, this.scene);
    this.ring.rotation.x = Math.PI / 2;
    this.ring.material = halo;
    this.ring.isPickable = false;

    this.bannerRoot = new TransformNode("standard", this.scene);
    const pole = MeshBuilder.CreateCylinder("pole", { height: 2.4, diameter: 0.08, tessellation: 6 }, this.scene);
    pole.parent = this.bannerRoot;
    pole.position.y = 1.2;
    pole.material = this.plate;
    pole.isPickable = false;
    const flag = MeshBuilder.CreateBox("flag", { width: 0.7, height: 0.48, depth: 0.04 }, this.scene);
    flag.parent = this.bannerRoot;
    flag.position.set(0.4, 2.05, 0);
    flag.material = this.trim;
    flag.isPickable = false;
    this.bannerRing = MeshBuilder.CreateTorus("bring", { diameter: 2, thickness: 0.08, tessellation: 32 }, this.scene);
    this.bannerRing.parent = this.bannerRoot;
    this.bannerRing.rotation.x = Math.PI / 2;
    this.bannerRing.position.y = 0.06;
    this.bannerRing.material = this.glow;
    this.bannerRing.isPickable = false;
    this.bannerRoot.setEnabled(false);
    void dark;
  }

  private buildPools(): void {
    const bolt = makeMat("bolt", this.scene, "#f0d48a", 0.95);
    const spit = makeMat("spit", this.scene, "#8fbf45", 0.8);
    for (let i = 0; i < this.sim.bullets.length; i++) {
      const m = MeshBuilder.CreateBox(`pb${i}`, { width: 0.12, height: 0.12, depth: 0.28 }, this.scene);
      m.material = bolt;
      m.isPickable = false;
      m.setEnabled(false);
      this.pBullets.push(m);
    }
    for (let i = 0; i < this.sim.ebullets.length; i++) {
      const m = MeshBuilder.CreateSphere(`eb${i}`, { diameter: 0.28, segments: 4 }, this.scene);
      m.material = spit;
      m.isPickable = false;
      m.setEnabled(false);
      this.eBullets.push(m);
    }
    const gemMat = makeMat("gem", this.scene, "#e7c56a", 0.8);
    this.gemMat = gemMat;
    for (let i = 0; i < this.sim.gems.length; i++) {
      const m = MeshBuilder.CreateCylinder(`gem${i}`, { height: 0.28, diameterTop: 0, diameterBottom: 0.16, tessellation: 4 }, this.scene);
      m.material = gemMat;
      m.isPickable = false;
      m.setEnabled(false);
      this.gemMeshes.push(m);
    }
    const shockMat = makeMat("shock", this.scene, "#e7d7a2", 0.7);
    shockMat.alpha = 0.45;
    for (let i = 0; i < this.sim.shocks.length; i++) {
      const m = MeshBuilder.CreateTorus(`sh${i}`, { diameter: 2, thickness: 0.08, tessellation: 20 }, this.scene);
      m.rotation.x = Math.PI / 2;
      m.material = shockMat;
      m.isPickable = false;
      m.setEnabled(false);
      this.shockMeshes.push(m);
    }
    const puffMat = makeMat("puff", this.scene, "#e6c98a", 0.6);
    puffMat.alpha = 0.5;
    for (let i = 0; i < 10; i++) {
      const mesh = MeshBuilder.CreateSphere(`puff${i}`, { diameter: 1, segments: 5 }, this.scene);
      mesh.material = puffMat;
      mesh.isPickable = false;
      mesh.setEnabled(false);
      this.booms.push({ mesh, life: 0, r: 1 });
    }
  }

  private syncGlory(): void {
    for (const mesh of this.gloryOn) this.gloryHl.removeMesh(mesh);
    this.gloryOn = [];
    let ring = 0;
    for (const torus of this.gloryRings) torus.setEnabled(false);
    for (let i = 0; i < this.sim.enemies.length && ring < this.gloryRings.length; i++) {
      const e = this.sim.enemies[i]!;
      if (!e.alive || !e.glory) continue;
      const torus = this.gloryRings[ring++]!;
      torus.setEnabled(true);
      torus.position.set(e.x, 0.08, e.z);
      const s = Math.max(0.7, e.r);
      torus.scaling.set(s, s, s);
      if (this.gloryOn.length > 48) continue;
      for (const mesh of this.roster.meshesNear(i)) {
        if (!(mesh instanceof Mesh)) continue;
        this.gloryHl.addMesh(mesh, new Color3(1, 0.05, 0.04));
        this.gloryOn.push(mesh);
        if (this.gloryOn.length > 48) break;
      }
    }
  }

  private syncRings(): void {
    for (const ring of this.tellRings) ring.setEnabled(false);
    let n = 0;
    for (const e of this.sim.enemies) {
      if (!e.alive || e.slamT <= 0 || n >= this.tellRings.length) continue;
      if (e.kind !== "carapace" && e.kind !== "maw") continue;
      const ring = this.tellRings[n++]!;
      ring.setEnabled(true);
      const reach = e.kind === "maw" ? 4.6 : 2.2;
      const k = reach * (1.15 - Math.min(0.85, e.slamT));
      ring.position.set(e.x, 0.06, e.z);
      ring.scaling.set(k, k, k);
    }
  }

  private spawnFloater(x: number, z: number, text: string, kind: "hit" | "crit" | "hurt"): void {
    if (!this.floatRoot) return;
    let el = this.floaterPool.pop();
    if (!el) {
      el = document.createElement("div");
      el.style.cssText = "position:absolute;font:700 15px Barlow,sans-serif;text-shadow:0 1px 2px #000;white-space:nowrap;will-change:transform";
      this.floatRoot.appendChild(el);
    }
    el.textContent = text;
    el.style.color = kind === "crit" ? "#ffd36a" : kind === "hurt" ? "#ff4d3a" : "#f4efe4";
    el.style.display = "block";
    this.floaters.push({ el, x, z, y: 1.6, life: 0.7 });
    if (this.floaters.length > 36) {
      const old = this.floaters.shift();
      if (old) {
        old.el.style.display = "none";
        this.floaterPool.push(old.el);
      }
    }
  }

  private syncFloaters(dt: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const vw = this.engine.getRenderWidth();
    const vh = this.engine.getRenderHeight();
    const view = this.scene.getTransformMatrix();
    const viewport = this.camera.viewport.toGlobal(vw, vh);
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i]!;
      f.life -= dt;
      f.y += dt * 1.4;
      if (f.life <= 0) {
        f.el.style.display = "none";
        this.floaterPool.push(f.el);
        this.floaters.splice(i, 1);
        continue;
      }
      const p = Vector3.Project(new Vector3(f.x, f.y, f.z), Matrix.Identity(), view, viewport);
      if (p.z < 0 || p.z > 1) {
        f.el.style.display = "none";
        continue;
      }
      f.el.style.display = "block";
      f.el.style.opacity = String(Math.min(1, f.life / 0.25));
      f.el.style.transform = `translate(${(p.x / vw) * rect.width}px, ${(p.y / vh) * rect.height}px) translate(-50%, -100%)`;
    }
  }
}
