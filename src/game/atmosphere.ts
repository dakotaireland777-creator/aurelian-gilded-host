import { Constants } from "@babylonjs/core/Engines/constants";
import { Scene } from "@babylonjs/core/scene";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { Vector3, Matrix, Quaternion } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { SpotLight } from "@babylonjs/core/Lights/spotLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Material } from "@babylonjs/core/Materials/material";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { RawCubeTexture } from "@babylonjs/core/Materials/Textures/rawCubeTexture";
import { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture";
import { CubeTexture } from "@babylonjs/core/Materials/Textures/cubeTexture";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import type { CreditLine } from "./cast";

const FX = "/assets/fx/";

function tex(scene: Scene, file: string, onFail: (url: string) => void): Texture {
  const url = FX + file;
  return new Texture(
    url,
    scene,
    false,
    true,
    Texture.TRILINEAR_SAMPLINGMODE,
    null,
    () => onFail(url),
  );
}

function face(size: number, rgb: [number, number, number], gain = 1): Uint8Array {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = 0.55 + (y / (size - 1)) * 0.45;
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      data[i] = Math.min(255, rgb[0] * v * gain);
      data[i + 1] = Math.min(255, rgb[1] * v * gain);
      data[i + 2] = Math.min(255, rgb[2] * v * gain);
      data[i + 3] = 255;
    }
  }
  return data;
}

function installEnv(scene: Scene): void {
  const size = 8;
  const data = [
    face(size, [40, 70, 130]),
    face(size, [18, 22, 36]),
    face(size, [90, 96, 110], 1.15),
    face(size, [12, 10, 14]),
    face(size, [120, 110, 80], 1.05),
    face(size, [30, 48, 90]),
  ];
  const cube = new RawCubeTexture(
    scene,
    data,
    size,
    Constants.TEXTUREFORMAT_RGBA,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
    false,
    false,
    Texture.LINEAR_LINEAR,
  );
  cube.coordinatesMode = Texture.CUBIC_MODE;
  scene.environmentTexture = cube;
  scene.environmentIntensity = 0.42;
}

interface Stamp {
  tex: 0 | 1;
  kind: "blood" | "pool" | "foot";
  x: number;
  z: number;
  rot: number;
  sx: number;
  sz: number;
  a: number;
  dying: boolean;
  grow: number;
  target: number;
}

interface Gib {
  mesh: Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  spin: number;
  settled: boolean;
  age: number;
}

export class Atmosphere {
  readonly failures: string[] = [];
  private readonly scene: Scene;
  private readonly pipeline: DefaultRenderingPipeline;
  private readonly rim: SpotLight;
  private readonly flashLight: PointLight;
  private readonly flashMesh: Mesh;
  private readonly embers: ParticleSystem;
  private readonly flames: ParticleSystem;
  private readonly ash: ParticleSystem;
  private readonly mist: ParticleSystem;
  private readonly upEmbers: ParticleSystem;
  private readonly bloodA: ParticleSystem;
  private readonly bloodB: ParticleSystem;
  private readonly bloodSmoke: ParticleSystem;
  private readonly gibs: Gib[] = [];
  private readonly stamps: Stamp[] = [];
  private readonly decalA: Mesh;
  private readonly decalB: Mesh;
  private decalDirty = false;
  private flashT = 0;
  private flashFlip = false;
  private readonly muzzleA: Texture;
  private readonly muzzleB: Texture;
  private readonly tmp = new Vector3();
  private readonly skyLines: CreditLine[] = [];
  private readonly footMem: { x: number; z: number }[] = [];

  constructor(scene: Scene, camera: Camera) {
    this.scene = scene;
    installEnv(scene);
    const fail = (url: string) => {
      if (!this.failures.includes(url)) this.failures.push(url);
    };

    this.pipeline = new DefaultRenderingPipeline("grade", true, scene, [camera]);
    this.pipeline.bloomEnabled = true;
    this.pipeline.bloomThreshold = 0.6;
    this.pipeline.bloomWeight = 0.5;
    this.pipeline.bloomKernel = 64;
    this.pipeline.fxaaEnabled = true;
    this.pipeline.imageProcessingEnabled = true;
    const ip = this.pipeline.imageProcessing;
    ip.toneMappingEnabled = true;
    ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.vignetteEnabled = true;
    ip.vignetteWeight = 1.7;
    ip.vignetteStretch = 0.55;
    ip.vignetteColor = new Color4(0, 0, 0, 1);
    ip.exposure = 1.05;
    ip.contrast = 1.08;
    this.pipeline.grainEnabled = true;
    this.pipeline.grain.intensity = 12;
    this.pipeline.grain.animated = true;
    this.pipeline.chromaticAberrationEnabled = true;
    this.pipeline.chromaticAberration.aberrationAmount = 8;

    this.rim = new SpotLight("goldrim", new Vector3(0, 6, 4), new Vector3(0, -0.75, -1), Math.PI / 2.4, 8, scene);
    this.rim.diffuse = Color3.FromHexString("#ffd36a");
    this.rim.specular = Color3.FromHexString("#ffd36a");
    this.rim.intensity = 1.2;
    this.rim.range = 28;

    this.flashLight = new PointLight("muzzle", new Vector3(0, 1.4, 0), scene);
    this.flashLight.diffuse = new Color3(1, 0.82, 0.45);
    this.flashLight.specular = new Color3(1, 0.8, 0.4);
    this.flashLight.intensity = 0;
    this.flashLight.range = 7;

    this.muzzleA = tex(scene, "muzzle_01.png", fail);
    this.muzzleB = tex(scene, "muzzle_03.png", fail);
    const flashMat = new StandardMaterial("muzzle", scene);
    flashMat.diffuseTexture = this.muzzleA;
    flashMat.opacityTexture = this.muzzleA;
    flashMat.emissiveColor = Color3.White();
    flashMat.diffuseColor = Color3.White();
    flashMat.disableLighting = true;
    flashMat.useAlphaFromDiffuseTexture = true;
    flashMat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    flashMat.backFaceCulling = false;
    this.flashMesh = MeshBuilder.CreatePlane("muzzleFlash", { size: 0.85 }, scene);
    this.flashMesh.material = flashMat;
    this.flashMesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.flashMesh.isPickable = false;
    this.flashMesh.setEnabled(false);

    const spark = tex(scene, "spark_01.png", fail);
    const flame = tex(scene, "flame_03.png", fail);
    const smoke = tex(scene, "smoke_05.png", fail);
    this.embers = this.drift(scene, "embers", spark, 280, 46, true, new Color4(1, 0.55, 0.12, 0.9), new Color4(1, 0.28, 0.05, 0.7), 0.04, 0.18, 0.6, 2.4);
    this.flames = this.drift(scene, "flames", flame, 90, 14, true, new Color4(1, 0.42, 0.08, 0.55), new Color4(0.8, 0.15, 0.02, 0.25), 0.2, 0.55, 0.3, 1.4);
    this.ash = this.drift(scene, "ash", smoke, 140, 16, false, new Color4(0.35, 0.28, 0.24, 0.28), new Color4(0.15, 0.12, 0.1, 0.05), 0.45, 1.3, 0.15, 0.7);
    this.ash.gravity = new Vector3(0, 0.15, 0);

    const smoke8 = tex(scene, "smoke_08.png", (url) => this.markSky(url, "smoke_08"));
    const spark5 = tex(scene, "spark_05.png", (url) => this.markSky(url, "spark_05"));
    this.mist = this.drift(scene, "mist", smoke8, 80, 10, false, new Color4(0.45, 0.42, 0.4, 0.22), new Color4(0.2, 0.18, 0.18, 0.05), 1.4, 3.2, 3.5, 6.5);
    this.mist.minEmitBox = new Vector3(-32, 0.05, -32);
    this.mist.maxEmitBox = new Vector3(32, 0.45, 32);
    this.mist.gravity = new Vector3(0, 0.02, 0);
    this.mist.direction1 = new Vector3(-0.35, 0.02, -0.35);
    this.mist.direction2 = new Vector3(0.35, 0.12, 0.35);
    this.upEmbers = this.drift(scene, "upEmbers", spark5, 160, 22, true, new Color4(1, 0.48, 0.1, 0.85), new Color4(1, 0.22, 0.04, 0.55), 0.05, 0.16, 1.2, 2.8);
    this.upEmbers.gravity = new Vector3(0, 0.85, 0);
    this.upEmbers.minEmitBox = new Vector3(-28, 0.2, -28);
    this.upEmbers.maxEmitBox = new Vector3(28, 2.2, 28);

    const kp = "https://raw.githubusercontent.com/Calinou/kenney-particle-pack/master/addons/kenney_particle_pack/";
    this.skyLines.push(
      { name: "smoke_08", author: "Kenney", license: "CC0", url: kp + "smoke_08.png", failed: false },
      { name: "spark_05", author: "Kenney", license: "CC0", url: kp + "spark_05.png", failed: false },
    );

    const dirtA = tex(scene, "dirt_01.png", fail);
    const dirtB = tex(scene, "dirt_02.png", fail);
    const bloodSmoke = tex(scene, "smoke_01.png", fail);
    const gore = new Color4(0.54, 0.06, 0.08, 0.95);
    const gore2 = new Color4(0.35, 0.02, 0.04, 0.8);
    this.bloodA = this.burstSys(scene, "goreA", dirtA, gore, gore2);
    this.bloodB = this.burstSys(scene, "goreB", dirtB, gore, gore2);
    this.bloodSmoke = this.burstSys(scene, "goreSmoke", bloodSmoke, new Color4(0.45, 0.05, 0.07, 0.45), new Color4(0.2, 0.02, 0.03, 0.1));
    this.bloodSmoke.minSize = 0.35;
    this.bloodSmoke.maxSize = 0.9;
    this.bloodSmoke.minLifeTime = 0.35;
    this.bloodSmoke.maxLifeTime = 0.7;

    const gibMat = new StandardMaterial("gib", scene);
    gibMat.diffuseColor = Color3.FromHexString("#6a1018");
    gibMat.emissiveColor = Color3.FromHexString("#3a080c");
    gibMat.specularColor = Color3.Black();
    for (let i = 0; i < 72; i++) {
      const mesh = MeshBuilder.CreateBox(`gib${i}`, { size: 0.16 }, scene);
      mesh.material = gibMat;
      mesh.isPickable = false;
      mesh.setEnabled(false);
      this.gibs.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, spin: 0, settled: false, age: 0 });
    }

    const scorchA = tex(scene, "scorch_01.png", fail);
    const scorchB = tex(scene, "scorch_02.png", fail);
    this.decalA = this.decalMesh(scene, "decalA", scorchA);
    this.decalB = this.decalMesh(scene, "decalB", scorchB);
    void this.loadSky();
  }

  follow(x: number, z: number): void {
    this.rim.position.set(x, 5.4, z + 3.6);
    this.rim.direction.set(0, -0.78, -1);
  }

  flash(x: number, y: number, z: number): void {
    this.flashT = 0.06;
    this.flashFlip = !this.flashFlip;
    const mat = this.flashMesh.material as StandardMaterial;
    const map = this.flashFlip ? this.muzzleA : this.muzzleB;
    mat.diffuseTexture = map;
    mat.opacityTexture = map;
    this.flashMesh.position.set(x, y, z);
    this.flashMesh.setEnabled(true);
    this.flashLight.position.set(x, y, z);
    this.flashLight.intensity = 18;
  }

  splatter(x: number, z: number, big: boolean, ox = 0, oz = 0): void {
    const y = 0.7 + Math.random() * 0.4;
    this.tmp.set(x, y, z);
    const n = big ? 26 : 9;
    const mag = Math.hypot(ox, oz);
    const nx = mag > 0.05 ? ox / mag : 0;
    const nz = mag > 0.05 ? oz / mag : 0;
    if (mag > 0.05) {
      this.bloodA.direction1.set(nx * 3.2 - 0.4, 1.1, nz * 3.2 - 0.4);
      this.bloodA.direction2.set(nx * 6.2 + 0.4, 2.6, nz * 6.2 + 0.4);
      this.bloodB.direction1.set(nx * 2.4, 0.6, nz * 2.4);
      this.bloodB.direction2.set(nx * 5, 2.1, nz * 5);
    }
    this.bloodA.emitter = this.tmp.clone();
    this.bloodB.emitter = this.tmp.clone();
    this.bloodSmoke.emitter = this.tmp.clone();
    this.bloodA.manualEmitCount = n;
    this.bloodB.manualEmitCount = Math.floor(n * 0.7);
    this.bloodSmoke.manualEmitCount = big ? 8 : 2;
    const gibs = big ? 8 : 3;
    const base = mag > 0.05 ? Math.atan2(nx, nz) : 0;
    for (let i = 0; i < gibs; i++) {
      const g = this.takeGib();
      if (!g) break;
      const ang = mag > 0.05 ? base + (Math.random() - 0.5) * 1.1 : Math.random() * Math.PI * 2;
      const sp = 2.2 + Math.random() * (big ? 6.5 : 3.5);
      g.life = 1;
      g.settled = false;
      g.age = 0;
      g.vx = Math.sin(ang) * sp;
      g.vz = Math.cos(ang) * sp;
      g.vy = 2.8 + Math.random() * (big ? 5.5 : 3.2);
      g.spin = Math.random() * 10;
      g.mesh.position.set(x, 0.45 + Math.random() * 0.4, z);
      g.mesh.scaling.setAll(big ? 0.22 + Math.random() * 0.2 : 0.1 + Math.random() * 0.12);
      g.mesh.setEnabled(true);
    }
    this.addStamp(x, z, big);
  }

  pool(x: number, z: number): void {
    this.evict();
    const target = 1.15 + Math.random() * 0.7;
    this.stamps.push({
      tex: Math.random() > 0.45 ? 1 : 0,
      kind: "pool",
      x,
      z,
      rot: Math.random() * Math.PI * 2,
      sx: target * 0.2,
      sz: target * 0.2,
      a: 0.9,
      dying: false,
      grow: 0,
      target,
    });
    this.decalDirty = true;
  }

  feet(x: number, z: number): void {
    if (!this.onBlood(x, z)) return;
    for (const p of this.footMem) {
      if ((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < 0.28) return;
    }
    this.footMem.push({ x, z });
    if (this.footMem.length > 28) this.footMem.shift();
    this.evict();
    this.stamps.push({
      tex: 0,
      kind: "foot",
      x: x + (Math.random() - 0.5) * 0.12,
      z: z + (Math.random() - 0.5) * 0.12,
      rot: Math.random() * Math.PI * 2,
      sx: 0.28,
      sz: 0.16,
      a: 0.62,
      dying: true,
      grow: 0,
      target: 0.28,
    });
    this.decalDirty = true;
  }

  lines(): CreditLine[] {
    return this.skyLines.map((c) => ({ ...c }));
  }

  update(dt: number): void {
    if (this.flashT > 0) {
      this.flashT -= dt;
      this.flashLight.intensity = Math.max(0, this.flashT / 0.06) * 18;
      if (this.flashT <= 0) {
        this.flashMesh.setEnabled(false);
        this.flashLight.intensity = 0;
      }
    }
    for (const g of this.gibs) {
      if (!g.mesh.isEnabled()) continue;
      if (g.settled) {
        g.age += dt;
        continue;
      }
      g.vy -= 16 * dt;
      g.mesh.position.x += g.vx * dt;
      g.mesh.position.y += g.vy * dt;
      g.mesh.position.z += g.vz * dt;
      g.mesh.rotation.x += g.spin * dt;
      g.mesh.rotation.y += g.spin * 0.6 * dt;
      if (g.mesh.position.y <= 0.07) {
        g.mesh.position.y = 0.07;
        g.vx = 0;
        g.vy = 0;
        g.vz = 0;
        g.settled = true;
        g.age = 0;
      }
    }
    let fading = false;
    for (let i = this.stamps.length - 1; i >= 0; i--) {
      const s = this.stamps[i]!;
      if (s.kind === "pool" && s.grow < 2) {
        s.grow += dt;
        const k = Math.min(1, s.grow / 2);
        s.sx = s.target * (0.22 + 0.78 * k);
        s.sz = s.sx * 0.92;
        fading = true;
      }
      if (!s.dying) continue;
      fading = true;
      s.a -= dt * (s.kind === "foot" ? 0.062 : 0.2);
      if (s.a <= 0) this.stamps.splice(i, 1);
    }
    if (fading) this.decalDirty = true;
    if (this.decalDirty) {
      this.decalDirty = false;
      this.flushDecals();
    }
  }

  dispose(): void {
    this.pipeline.dispose();
    this.embers.dispose();
    this.flames.dispose();
    this.ash.dispose();
    this.bloodA.dispose();
    this.bloodB.dispose();
    this.bloodSmoke.dispose();
    this.mist.dispose();
    this.upEmbers.dispose();
  }

  private addStamp(x: number, z: number, big: boolean): void {
    this.evict();
    const target = (big ? 1.7 : 0.85) * (0.75 + Math.random() * 0.7);
    this.stamps.push({
      tex: Math.random() > 0.5 ? 1 : 0,
      kind: "blood",
      x,
      z,
      rot: Math.random() * Math.PI * 2,
      sx: target,
      sz: target * (0.75 + Math.random() * 0.4),
      a: 0.82,
      dying: false,
      grow: 2,
      target,
    });
    this.decalDirty = true;
  }

  private evict(): void {
    if (this.stamps.length < 400) return;
    const oldest = this.stamps.find((s) => !s.dying) ?? this.stamps[0];
    if (oldest) oldest.dying = true;
    if (this.stamps.length > 430) {
      const dead = this.stamps.findIndex((s) => s.dying && s.a < 0.15);
      if (dead >= 0) this.stamps.splice(dead, 1);
    }
  }

  private onBlood(x: number, z: number): boolean {
    for (const s of this.stamps) {
      if (s.kind === "foot" || s.a < 0.15) continue;
      const rad = Math.max(0.55, s.sx * 0.55);
      const dx = s.x - x;
      const dz = s.z - z;
      if (dx * dx + dz * dz < rad * rad) return true;
    }
    return false;
  }

  private takeGib(): Gib | undefined {
    const free = this.gibs.find((g) => !g.mesh.isEnabled() || (!g.settled && g.life <= 0));
    if (free && !free.settled) return free;
    let oldest: Gib | undefined;
    let age = -1;
    for (const g of this.gibs) {
      if (!g.settled) continue;
      if (g.age >= age) {
        age = g.age;
        oldest = g;
      }
    }
    return oldest ?? free;
  }

  private markSky(url: string, file: string): void {
    const line = this.skyLines.find((c) => c.url.endsWith(file));
    if (line) line.failed = true;
    else if (!this.failures.includes(url)) this.failures.push(url);
  }

  private async loadSky(): Promise<void> {
    const tries: { url: string; credit: string; hdr: boolean; name: string; author: string; license: string }[] = [
      {
        url: "/assets/hdri/courtyard_night_1k.hdr",
        credit: "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/courtyard_night_1k.hdr",
        hdr: true,
        name: "Courtyard Night",
        author: "Poly Haven",
        license: "CC0",
      },
      {
        url: "/assets/hdri/blaubeuren_night_1k.hdr",
        credit: "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/blaubeuren_night_1k.hdr",
        hdr: true,
        name: "Blaubeuren Night",
        author: "Poly Haven",
        license: "CC0",
      },
      {
        url: "/assets/hdri/environmentSpecular.env",
        credit: "https://assets.babylonjs.com/environments/environmentSpecular.env",
        hdr: false,
        name: "Specular environment",
        author: "Babylon.js",
        license: "Apache-2.0",
      },
    ];
    for (const t of tries) {
      const ok = await this.trySky(t.url, t.hdr);
      this.skyLines.push({ name: t.name, author: t.author, license: t.license, url: t.credit, failed: !ok });
      if (ok) return;
    }
  }

  private trySky(url: string, hdr: boolean): Promise<boolean> {
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      try {
        if (!hdr) {
          const tex = CubeTexture.CreateFromPrefilteredData(url, this.scene);
          tex.onLoadObservable.addOnce(() => {
            this.scene.environmentTexture = tex;
            this.scene.environmentIntensity = 0.42;
            done(true);
          });
          window.setTimeout(() => done(false), 6000);
          return;
        }
        const tex = new HDRCubeTexture(url, this.scene, 256, false, false, false, true);
        tex.onLoadObservable.addOnce(() => {
          if (settled) {
            tex.dispose();
            return;
          }
          this.scene.environmentTexture = tex;
          this.scene.environmentIntensity = 0.42;
          done(true);
        });
        window.setTimeout(() => {
          if (!settled) {
            tex.dispose();
            done(false);
          }
        }, 8000);
      } catch (err) {
        console.error("sky", url, err);
        done(false);
      }
    });
  }

  private flushDecals(): void {
    this.writeDecal(this.decalA, 0);
    this.writeDecal(this.decalB, 1);
  }

  private writeDecal(mesh: Mesh, tex: 0 | 1): void {
    const list = this.stamps.filter((s) => s.tex === tex && s.a > 0.02);
    if (list.length === 0) {
      mesh.thinInstanceCount = 0;
      return;
    }
    const matrices = new Float32Array(list.length * 16);
    const colors = new Float32Array(list.length * 4);
    const m = new Matrix();
    const q = new Quaternion();
    for (let i = 0; i < list.length; i++) {
      const s = list[i]!;
      Quaternion.RotationYawPitchRollToRef(s.rot, Math.PI / 2, 0, q);
      Matrix.ComposeToRef(new Vector3(s.sx, s.sz, 1), q, new Vector3(s.x, 0.035, s.z), m);
      m.copyToArray(matrices, i * 16);
      colors[i * 4] = 1;
      colors[i * 4 + 1] = 1;
      colors[i * 4 + 2] = 1;
      colors[i * 4 + 3] = s.a;
    }
    mesh.thinInstanceSetBuffer("matrix", matrices, 16, false);
    mesh.thinInstanceSetBuffer("color", colors, 4, false);
    mesh.thinInstanceCount = list.length;
  }

  private decalMesh(scene: Scene, name: string, map: Texture): Mesh {
    const mat = new StandardMaterial(name + "mat", scene);
    mat.diffuseTexture = map;
    mat.opacityTexture = map;
    mat.diffuseColor = Color3.FromHexString("#5a0a0e");
    mat.emissiveColor = Color3.FromHexString("#5a0a0e").scale(0.35);
    mat.specularColor = Color3.Black();
    mat.useAlphaFromDiffuseTexture = true;
    mat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    mat.backFaceCulling = false;
    mat.zOffset = -2;
    mat.disableLighting = true;
    const mesh = MeshBuilder.CreatePlane(name, { size: 1 }, scene);
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.thinInstanceCount = 0;
    return mesh;
  }

  private drift(
    scene: Scene,
    name: string,
    map: Texture,
    cap: number,
    rate: number,
    add: boolean,
    c1: Color4,
    c2: Color4,
    minSize: number,
    maxSize: number,
    minLife: number,
    maxLife: number,
  ): ParticleSystem {
    const ps = new ParticleSystem(name, cap, scene);
    ps.particleTexture = map;
    ps.emitter = new Vector3(0, 1, 0);
    ps.minEmitBox = new Vector3(-38, 0.2, -38);
    ps.maxEmitBox = new Vector3(38, 5.5, 38);
    ps.color1 = c1;
    ps.color2 = c2;
    ps.colorDead = new Color4(c2.r, c2.g, c2.b, 0);
    ps.minSize = minSize;
    ps.maxSize = maxSize;
    ps.minLifeTime = minLife;
    ps.maxLifeTime = maxLife;
    ps.emitRate = rate;
    ps.blendMode = add ? ParticleSystem.BLENDMODE_ADD : ParticleSystem.BLENDMODE_STANDARD;
    ps.gravity = new Vector3(0, 0.45, 0);
    ps.direction1 = new Vector3(-0.4, 0.2, -0.4);
    ps.direction2 = new Vector3(0.4, 1.1, 0.4);
    ps.minEmitPower = 0.25;
    ps.maxEmitPower = 1.15;
    ps.updateSpeed = 0.016;
    ps.start();
    return ps;
  }

  private burstSys(scene: Scene, name: string, map: Texture, c1: Color4, c2: Color4): ParticleSystem {
    const ps = new ParticleSystem(name, 240, scene);
    ps.particleTexture = map;
    ps.emitter = new Vector3(0, 0.8, 0);
    ps.minEmitBox = new Vector3(-0.15, 0, -0.15);
    ps.maxEmitBox = new Vector3(0.15, 0.4, 0.15);
    ps.color1 = c1;
    ps.color2 = c2;
    ps.colorDead = new Color4(c1.r, c1.g, c1.b, 0);
    ps.minSize = 0.12;
    ps.maxSize = 0.38;
    ps.minLifeTime = 0.25;
    ps.maxLifeTime = 0.55;
    ps.emitRate = 0;
    ps.manualEmitCount = 0;
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.gravity = new Vector3(0, -9.5, 0);
    ps.direction1 = new Vector3(-3.5, 1.2, -3.5);
    ps.direction2 = new Vector3(3.5, 6.5, 3.5);
    ps.minEmitPower = 1.4;
    ps.maxEmitPower = 4.2;
    ps.updateSpeed = 0.016;
    ps.start();
    return ps;
  }
}
