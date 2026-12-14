import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector";
import { Ray } from "@babylonjs/core/Culling/ray";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { ARENA_R, PILLARS, colorById, type CardOffer, type ClassId, type ColorId, type EnemyKind } from "./content";
import { Sim, type HudSnap, type InputFrame } from "./sim";

export interface DeathReport {
  score: number;
  wave: number;
  kills: number;
  level: number;
  dogmas: string[];
}

export interface HostCallbacks {
  onHud: (snap: HudSnap) => void;
  onOffer: (cards: CardOffer[]) => void;
  onDeath: (report: DeathReport) => void;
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

const PITCH = (55 * Math.PI) / 180;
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

function freeze(mesh: Mesh): void {
  mesh.computeWorldMatrix(true);
  mesh.freezeWorldMatrix();
  mesh.isPickable = false;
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

interface BugView {
  root: TransformNode;
  body: Mesh;
  plate: Mesh;
  nozzle: Mesh;
  horn: Mesh;
}

interface Gib {
  mesh: Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  spin: number;
}

interface Decal {
  mesh: Mesh;
  life: number;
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
    };
    __aurelian?: {
      deploy: () => void;
      choose: (i: number) => void;
    };
  }
}

export class AurelianHost {
  readonly sim = new Sim();
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly camera: FreeCamera;
  private readonly canvas: HTMLCanvasElement;
  private readonly cb: HostCallbacks;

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

  private zoom = 22;
  private zoomNow = 22;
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
  private root!: TransformNode;
  private hipL!: TransformNode;
  private hipR!: TransformNode;
  private armR!: TransformNode;
  private shield!: Mesh;
  private swingArc!: Mesh;
  private muzzle!: Mesh;
  private bannerRoot!: TransformNode;
  private bannerRing!: Mesh;
  private bugs: BugView[] = [];
  private pBullets: Mesh[] = [];
  private eBullets: Mesh[] = [];
  private gemMeshes: Mesh[] = [];
  private shockMeshes: Mesh[] = [];
  private gibs: Gib[] = [];
  private decals: Decal[] = [];
  private booms: { mesh: Mesh; life: number; r: number }[] = [];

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
    this.scene.clearColor = new Color4(0.027, 0.03, 0.047, 1);
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogDensity = 0.007;
    this.scene.fogColor = new Color3(0.027, 0.03, 0.047);
    this.scene.skipPointerMovePicking = true;
    this.camera = new FreeCamera("cam", new Vector3(0, 16, 12), this.scene);
    this.camera.fov = 0.7;
    this.camera.minZ = 0.2;
    this.camera.maxZ = 140;
    this.scene.activeCamera = this.camera;

    const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0.2), this.scene);
    hemi.intensity = 0.72;
    hemi.diffuse = new Color3(0.72, 0.76, 0.88);
    hemi.groundColor = new Color3(0.12, 0.1, 0.08);
    const sun = new DirectionalLight("sun", new Vector3(0.35, -1, 0.25), this.scene);
    sun.intensity = 1.25;
    sun.diffuse = new Color3(1, 0.9, 0.7);
    const rim = new PointLight("rim", new Vector3(0, 4, 6), this.scene);
    rim.intensity = 1.4;
    rim.diffuse = new Color3(0.55, 0.72, 1);
    rim.range = 28;

    this.buildPlaza();
    this.buildMarine();
    this.buildPools();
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
      this.zoom = Math.max(14, Math.min(36, this.zoom + Math.sign(e.deltaY) * 1.35));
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
    };
    window.__aurelian = {
      deploy: () => this.deploy("bulwark", "aureate", []),
      choose: (i) => this.choose(i),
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

  deploy(classId: ClassId, color: ColorId, purchased: string[], hymnUrl = ""): void {
    this.deathSent = false;
    this.offerSent = false;
    this.paused = false;
    this.zoom = 22;
    this.applyColor(color);
    this.sim.start(classId, purchased);
    this.focusX = 0;
    this.focusZ = 0;
    this.playHymn(hymnUrl);
    this.cb.onHud(this.sim.snap());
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
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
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
      void Ray;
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
    if (this.sim.running && !this.sim.dead && !this.sim.offer && !this.paused) {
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
    this.syncWorld(dt);
    this.placeCamera(dt);
    this.hudClock += dt;
    if (this.hudClock > 0.12) {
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
      });
    }
  }

  private consumeJuice(): void {
    for (const d of this.sim.deaths) {
      this.burst(d.x, d.z, d.big, d.kind);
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
    if (this.sim.shake > this.shakeAmp) this.shakeAmp = this.sim.shake;
  }

  private burst(x: number, z: number, big: boolean, kind: EnemyKind): void {
    const n = big ? 8 : 5;
    for (let i = 0; i < n; i++) {
      const g = this.gibs.find((gib) => gib.life <= 0) ?? this.gibs[i % this.gibs.length]!;
      const ang = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * (big ? 7 : 4.5);
      g.life = 0.8 + Math.random() * 0.6;
      g.vx = Math.cos(ang) * sp;
      g.vz = Math.sin(ang) * sp;
      g.vy = 3 + Math.random() * (big ? 6 : 4);
      g.spin = Math.random() * 8;
      g.mesh.position.set(x, 0.4 + Math.random() * 0.5, z);
      g.mesh.scaling.setAll(big ? 0.28 + Math.random() * 0.25 : 0.14 + Math.random() * 0.16);
      g.mesh.setEnabled(true);
      g.mesh.material = kind === "burster" || Math.random() > 0.55 ? this.ichor : this.flesh;
    }
    const decal = this.decals.find((d) => d.life <= 0) ?? this.decals[0]!;
    decal.life = 9;
    decal.mesh.position.set(x, 0.04, z);
    decal.mesh.rotation.y = Math.random() * Math.PI * 2;
    const s = big ? 2.4 : 1.15 + Math.random() * 0.6;
    decal.mesh.scaling.set(s, 1, s * (0.7 + Math.random() * 0.5));
    decal.mesh.visibility = 0.85;
    decal.mesh.setEnabled(true);
  }

  private ichor!: StandardMaterial;
  private flesh!: StandardMaterial;

  private syncWorld(dt: number): void {
    const moving = this.lastSpeed > 0.4 && this.sim.running;
    this.walkAmt += ((moving ? 1 : 0) - this.walkAmt) * Math.min(1, dt * 8);
    this.walk += dt * (6 + this.lastSpeed * 0.35);
    this.root.position.set(this.sim.x, this.sim.running ? 0 : Math.sin(performance.now() / 600) * 0.03, this.sim.z);
    this.root.rotation.y = this.sim.yaw + Math.PI;
    this.hipL.rotation.x = Math.sin(this.walk) * 0.7 * this.walkAmt;
    this.hipR.rotation.x = Math.sin(this.walk + Math.PI) * 0.7 * this.walkAmt;
    this.armR.rotation.x = this.sim.swingT > 0 ? -1.1 : Math.sin(this.walk) * 0.25 * this.walkAmt;
    const blocking = this.sim.blocking;
    if (blocking) {
      this.shield.position.set(-0.05, 1.2, 0.62);
      this.shield.rotation.set(0.1, -0.25, 0);
      this.shield.scaling.set(1.15, 1.15, 1);
    } else {
      this.shield.position.set(-0.42, 1.28, -0.28);
      this.shield.rotation.set(0.4, 1.15, 0.2);
      this.shield.scaling.set(0.85, 0.85, 0.85);
    }
    this.swingArc.setEnabled(this.sim.swingT > 0);
    this.muzzle.setEnabled(this.sim.muzzleT > 0);

    for (let i = 0; i < this.bugs.length; i++) {
      const e = this.sim.enemies[i];
      const v = this.bugs[i]!;
      if (!e?.alive) {
        v.root.setEnabled(false);
        continue;
      }
      v.root.setEnabled(true);
      const punch = 1 + e.flash * 3;
      v.root.position.set(e.x, 0, e.z);
      v.root.rotation.y = e.yaw;
      v.root.scaling.setAll(e.r * 2.05 * punch);
      v.plate.setEnabled(e.kind === "carapace" || e.kind === "maw" || e.kind === "priest" || e.kind === "reaver");
      v.nozzle.setEnabled(e.kind === "spitter" || e.kind === "burster");
      v.horn.setEnabled(e.kind === "reaver" || e.kind === "maw" || e.kind === "priest");
      v.body.material =
        e.kind === "burster" ? this.burstMat : e.kind === "priest" || e.kind === "maw" ? this.priestMat : this.chitin;
    }

    this.syncPool(this.pBullets, this.sim.bullets, 0.55, true);
    this.syncPool(this.eBullets, this.sim.ebullets, 0.4, false);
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
      const pulse = 1 + Math.sin(performance.now() / 180) * 0.04;
      this.bannerRing.scaling.set(this.sim.banner.r * pulse, this.sim.banner.r * pulse, this.sim.banner.r * pulse);
    } else this.bannerRoot.setEnabled(false);

    for (const g of this.gibs) {
      if (g.life <= 0) continue;
      g.life -= dt;
      g.vy -= 16 * dt;
      g.mesh.position.x += g.vx * dt;
      g.mesh.position.y = Math.max(0.08, g.mesh.position.y + g.vy * dt);
      g.mesh.position.z += g.vz * dt;
      if (g.mesh.position.y <= 0.08) g.vy *= -0.25;
      g.mesh.rotation.x += g.spin * dt;
      g.mesh.visibility = Math.max(0, g.life);
      if (g.life <= 0) g.mesh.setEnabled(false);
    }
    for (const d of this.decals) {
      if (d.life <= 0) continue;
      d.life -= dt;
      d.mesh.visibility = Math.min(0.8, d.life / 3);
      if (d.life <= 0) d.mesh.setEnabled(false);
    }
    for (const b of this.booms) {
      if (b.life <= 0) continue;
      b.life -= dt;
      const k = 1 - b.life / 0.28;
      b.mesh.scaling.setAll(b.r * (0.3 + k));
      b.mesh.visibility = b.life / 0.28;
      if (b.life <= 0) b.mesh.setEnabled(false);
    }
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 1.8);
  }

  private chitin!: StandardMaterial;
  private burstMat!: StandardMaterial;
  private priestMat!: StandardMaterial;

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
    const follow = this.sim.running ? 1 - Math.exp(-7 * Math.max(dt, 0.001)) : 1;
    let lookX = 0;
    let lookZ = 0;
    if (this.sim.running && this.pointerX >= 0) {
      const dx = Math.max(-3, Math.min(3, (this.sim.x - this.focusX) * 0));
      void dx;
    }
    this.focusX += (this.sim.x + lookX - this.focusX) * follow;
    this.focusZ += (this.sim.z + lookZ - this.focusZ) * follow;
    this.zoomNow += (this.zoom - this.zoomNow) * (dt > 0 ? 1 - Math.exp(-6 * dt) : 1);
    const dist = this.zoomNow;
    const jx = (Math.random() - 0.5) * this.shakeAmp;
    const jz = (Math.random() - 0.5) * this.shakeAmp;
    const eye = 1.15;
    this.camera.position.set(
      this.focusX + jx,
      eye + Math.sin(PITCH) * dist,
      this.focusZ + Math.cos(PITCH) * dist + jz,
    );
    this.camera.setTarget(new Vector3(this.focusX, eye, this.focusZ));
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
  }

  private buildPlaza(): void {
    const tex = new DynamicTexture("plaza", { width: 1024, height: 1024 }, this.scene, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    ctx.fillStyle = "#6a6052";
    ctx.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 1024; y += 64) {
      for (let x = 0; x < 1024; x += 64) {
        ctx.fillStyle = ((x + y) / 64) % 2 === 0 ? "#7d7262" : "#564e43";
        ctx.fillRect(x + 1, y + 1, 62, 62);
      }
    }
    ctx.strokeStyle = "#f2d48a";
    ctx.lineWidth = 10;
    for (const rad of [70, 150, 250, 360, 470]) {
      ctx.beginPath();
      ctx.arc(512, 512, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "#c4a15a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(512, 20);
    ctx.lineTo(512, 1004);
    ctx.moveTo(20, 512);
    ctx.lineTo(1004, 512);
    ctx.stroke();
    tex.update(false);
    const groundMat = new StandardMaterial("ground", this.scene);
    groundMat.diffuseTexture = tex;
    groundMat.specularColor = Color3.Black();
    groundMat.emissiveColor = new Color3(0.22, 0.2, 0.16);
    const ground = MeshBuilder.CreateGround("ground", { width: 96, height: 96 }, this.scene);
    ground.material = groundMat;
    freeze(ground);
    groundMat.freeze();

    const stone = makeMat("stone", this.scene, "#8a8174", 0.04);
    stone.freeze();
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const wall = MeshBuilder.CreateBox(`wall${i}`, { width: 8.5, height: 3.6, depth: 1.35 }, this.scene);
      wall.position.set(Math.sin(a) * (ARENA_R + 0.9), 1.8, Math.cos(a) * (ARENA_R + 0.9));
      wall.rotation.y = a;
      wall.material = stone;
      freeze(wall);
      if (i % 4 === 0) {
        const pier = MeshBuilder.CreateBox(`pier${i}`, { width: 1.4, height: 6.2, depth: 1.4 }, this.scene);
        pier.position.set(Math.sin(a) * (ARENA_R + 0.2), 3.1, Math.cos(a) * (ARENA_R + 0.2));
        pier.material = stone;
        freeze(pier);
        const cap = MeshBuilder.CreateBox(`cap${i}`, { width: 2.2, height: 0.4, depth: 2.2 }, this.scene);
        cap.position.set(pier.position.x, 6.2, pier.position.z);
        cap.material = this.goldTrim();
        freeze(cap);
      }
    }
    const pillarMat = makeMat("pillar", this.scene, "#9a8f80", 0.05);
    pillarMat.freeze();
    for (const p of PILLARS) {
      const col = MeshBuilder.CreateCylinder("col", { height: 4.2, diameter: p.r * 2, tessellation: 8 }, this.scene);
      col.position.set(p.x, 2.1, p.z);
      col.material = pillarMat;
      freeze(col);
      const cap = MeshBuilder.CreateBox("ccap", { width: p.r * 2.4, height: 0.35, depth: p.r * 2.4 }, this.scene);
      cap.position.set(p.x, 4.3, p.z);
      cap.material = this.goldTrim();
      freeze(cap);
    }
    const ringMat = makeMat("ring", this.scene, "#f0d48a", 0.85);
    for (const diameter of [14, 26]) {
      const ring = MeshBuilder.CreateTorus("ring", { diameter, thickness: 0.08, tessellation: 48 }, this.scene);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.05;
      ring.material = ringMat;
      freeze(ring);
    }
    const brazierMat = makeMat("flame", this.scene, "#e7a04a", 1);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const bowl = MeshBuilder.CreateCylinder("bowl", { height: 0.5, diameterTop: 0.9, diameterBottom: 0.45, tessellation: 6 }, this.scene);
      bowl.position.set(Math.sin(a) * 11, 0.4, Math.cos(a) * 11);
      bowl.material = pillarMat;
      freeze(bowl);
      const flame = MeshBuilder.CreateSphere("flame", { diameter: 0.45, segments: 6 }, this.scene);
      flame.position.set(bowl.position.x, 0.9, bowl.position.z);
      flame.material = brazierMat;
      flame.isPickable = false;
    }
  }

  private goldTrim(): StandardMaterial {
    if (!this.trim) this.trim = makeMat("trim", this.scene, "#1e4f86", 0.15);
    return this.trim;
  }

  private buildMarine(): void {
    this.plate = makeMat("plate", this.scene, "#c6a15b", 0.08);
    this.cloth = makeMat("cloth", this.scene, "#101820", 0);
    this.glow = makeMat("glow", this.scene, "#e8c97a", 0.9);
    if (!this.trim) this.trim = makeMat("trim", this.scene, "#1e4f86", 0.15);
    const dark = makeMat("darkmetal", this.scene, "#1a1c22", 0.02);
    this.root = new TransformNode("marine", this.scene);
    this.root.scaling.setAll(1.42);

    const boot = (x: number) => {
      const m = MeshBuilder.CreateBox("boot", { width: 0.28, height: 0.22, depth: 0.46 }, this.scene);
      m.parent = this.root;
      m.position.set(x, 0.11, 0.04);
      m.material = dark;
      m.isPickable = false;
    };
    boot(-0.18);
    boot(0.18);

    this.hipL = new TransformNode("hipL", this.scene);
    this.hipR = new TransformNode("hipR", this.scene);
    this.hipL.parent = this.root;
    this.hipR.parent = this.root;
    this.hipL.position.set(-0.18, 0.82, 0);
    this.hipR.position.set(0.18, 0.82, 0);
    const leg = (hip: TransformNode) => {
      const m = MeshBuilder.CreateBox("leg", { width: 0.26, height: 0.62, depth: 0.3 }, this.scene);
      m.parent = hip;
      m.position.y = -0.32;
      m.material = this.plate;
      m.isPickable = false;
    };
    leg(this.hipL);
    leg(this.hipR);

    const skirt = MeshBuilder.CreateBox("skirt", { width: 0.78, height: 0.22, depth: 0.48 }, this.scene);
    skirt.parent = this.root;
    skirt.position.y = 0.92;
    skirt.material = this.cloth;
    skirt.isPickable = false;

    const torso = MeshBuilder.CreateBox("torso", { width: 0.78, height: 0.58, depth: 0.46 }, this.scene);
    torso.parent = this.root;
    torso.position.y = 1.28;
    torso.material = this.plate;
    torso.isPickable = false;

    const chest = MeshBuilder.CreateBox("chest", { width: 0.4, height: 0.28, depth: 0.08 }, this.scene);
    chest.parent = this.root;
    chest.position.set(0, 1.32, 0.26);
    chest.material = this.trim;
    chest.isPickable = false;

    const pauldron = (x: number) => {
      const m = MeshBuilder.CreateBox("paul", { width: 0.4, height: 0.22, depth: 0.4 }, this.scene);
      m.parent = this.root;
      m.position.set(x, 1.58, 0);
      m.material = this.plate;
      m.isPickable = false;
    };
    pauldron(-0.48);
    pauldron(0.48);

    const helm = MeshBuilder.CreateBox("helm", { width: 0.4, height: 0.38, depth: 0.42 }, this.scene);
    helm.parent = this.root;
    helm.position.y = 1.86;
    helm.material = this.plate;
    helm.isPickable = false;
    const visor = MeshBuilder.CreateBox("visor", { width: 0.28, height: 0.06, depth: 0.06 }, this.scene);
    visor.parent = this.root;
    visor.position.set(0, 1.84, 0.22);
    visor.material = this.glow;
    visor.isPickable = false;
    const crest = MeshBuilder.CreateBox("crest", { width: 0.08, height: 0.28, depth: 0.28 }, this.scene);
    crest.parent = this.root;
    crest.position.set(0, 2.12, -0.02);
    crest.material = this.trim;
    crest.isPickable = false;

    const pack = MeshBuilder.CreateBox("pack", { width: 0.42, height: 0.48, depth: 0.22 }, this.scene);
    pack.parent = this.root;
    pack.position.set(0, 1.3, -0.32);
    pack.material = dark;
    pack.isPickable = false;

    this.armR = new TransformNode("armR", this.scene);
    this.armR.parent = this.root;
    this.armR.position.set(0.52, 1.35, 0.1);
    const gun = MeshBuilder.CreateBox("gun", { width: 0.12, height: 0.12, depth: 0.7 }, this.scene);
    gun.parent = this.armR;
    gun.position.set(0, -0.05, 0.4);
    gun.material = dark;
    gun.isPickable = false;
    const barrel = MeshBuilder.CreateCylinder("barrel", { height: 0.45, diameter: 0.07, tessellation: 6 }, this.scene);
    barrel.parent = this.armR;
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.05, 0.85);
    barrel.material = this.trim;
    barrel.isPickable = false;
    this.muzzle = MeshBuilder.CreateSphere("muzzle", { diameter: 0.22, segments: 6 }, this.scene);
    this.muzzle.parent = this.armR;
    this.muzzle.position.set(0, -0.05, 1.1);
    this.muzzle.material = this.glow;
    this.muzzle.setEnabled(false);
    this.muzzle.isPickable = false;

    const blade = MeshBuilder.CreateBox("blade", { width: 0.08, height: 0.12, depth: 0.85 }, this.scene);
    blade.parent = this.root;
    blade.position.set(-0.42, 1.05, 0.45);
    blade.material = this.glow;
    blade.isPickable = false;

    this.shield = MeshBuilder.CreateBox("shield", { width: 0.72, height: 1.05, depth: 0.1 }, this.scene);
    this.shield.parent = this.root;
    this.shield.material = this.trim;
    this.shield.isPickable = false;
    const boss = MeshBuilder.CreateCylinder("boss", { height: 0.12, diameter: 0.22, tessellation: 8 }, this.scene);
    boss.parent = this.shield;
    boss.rotation.x = Math.PI / 2;
    boss.position.z = 0.08;
    boss.material = this.plate;
    boss.isPickable = false;
    this.shield.position.set(-0.42, 1.28, -0.28);

    this.swingArc = MeshBuilder.CreateBox("arc", { width: 1.6, height: 0.08, depth: 0.35 }, this.scene);
    this.swingArc.parent = this.root;
    this.swingArc.position.set(0, 1.05, 1.35);
    this.swingArc.material = this.glow;
    this.swingArc.setEnabled(false);
    this.swingArc.isPickable = false;

    const cape = MeshBuilder.CreateBox("cape", { width: 0.55, height: 0.9, depth: 0.05 }, this.scene);
    cape.parent = this.root;
    cape.position.set(0, 1.15, -0.42);
    cape.material = this.cloth;
    cape.isPickable = false;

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
  }

  private buildPools(): void {
    this.chitin = makeMat("chitin", this.scene, "#1c2418", 0.05);
    this.flesh = makeMat("flesh", this.scene, "#6a2430", 0.15);
    this.ichor = makeMat("ichor", this.scene, "#3d4a22", 0.2);
    this.burstMat = makeMat("burst", this.scene, "#6d7a32", 0.45);
    this.priestMat = makeMat("priest", this.scene, "#243028", 0.2);
    const eye = makeMat("eye", this.scene, "#b6e36a", 0.9);
    for (let i = 0; i < this.sim.enemies.length; i++) {
      const root = new TransformNode(`bug${i}`, this.scene);
      const body = MeshBuilder.CreateSphere("bbody", { diameter: 1, segments: 6 }, this.scene);
      body.parent = root;
      body.position.y = 0.45;
      body.scaling.set(1, 0.72, 1.25);
      body.material = this.chitin;
      body.isPickable = false;
      const plate = MeshBuilder.CreateBox("bplate", { width: 0.85, height: 0.16, depth: 0.7 }, this.scene);
      plate.parent = root;
      plate.position.y = 0.78;
      plate.material = this.priestMat;
      plate.isPickable = false;
      const nozzle = MeshBuilder.CreateCylinder("nozzle", { height: 0.45, diameter: 0.18, tessellation: 5 }, this.scene);
      nozzle.parent = root;
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(0, 0.4, 0.55);
      nozzle.material = this.ichor;
      nozzle.isPickable = false;
      const horn = MeshBuilder.CreateCylinder("horn", { height: 0.55, diameterTop: 0.02, diameterBottom: 0.12, tessellation: 4 }, this.scene);
      horn.parent = root;
      horn.position.set(0, 0.95, 0.1);
      horn.material = this.flesh;
      horn.isPickable = false;
      const e1 = MeshBuilder.CreateSphere("eye", { diameter: 0.14, segments: 4 }, this.scene);
      e1.parent = root;
      e1.position.set(0.16, 0.55, 0.42);
      e1.material = eye;
      e1.isPickable = false;
      root.setEnabled(false);
      this.bugs.push({ root, body, plate, nozzle, horn });
    }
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
    for (let i = 0; i < 48; i++) {
      const mesh = MeshBuilder.CreateBox(`gib${i}`, { size: 0.22 }, this.scene);
      mesh.material = this.ichor;
      mesh.isPickable = false;
      mesh.setEnabled(false);
      this.gibs.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, spin: 0 });
    }
    const blood = makeMat("blood", this.scene, "#2a1a14", 0);
    blood.alpha = 0.72;
    for (let i = 0; i < 32; i++) {
      const mesh = MeshBuilder.CreateDisc(`decal${i}`, { radius: 0.55, tessellation: 6 }, this.scene);
      mesh.rotation.x = Math.PI / 2;
      mesh.material = blood;
      mesh.isPickable = false;
      mesh.setEnabled(false);
      this.decals.push({ mesh, life: 0 });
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
}
