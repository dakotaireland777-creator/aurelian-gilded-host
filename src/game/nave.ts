import "@babylonjs/loaders/glTF";
import { Scene } from "@babylonjs/core/scene";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import { Vector3, Quaternion, Matrix } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Material } from "@babylonjs/core/Materials/material";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { PILLARS } from "./content";
import type { CreditLine } from "./cast";

const HF = "https://huggingface.co/datasets/codepawl/quaternius-glb/resolve/main/engine/";
const GH = "https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/";
const PHT = "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/";
const PHG = "https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/";

export interface BarrelSpot {
  x: number;
  z: number;
  r: number;
}

interface Part {
  mesh: Mesh;
  p: Vector3;
  q: Quaternion;
  s: Vector3;
}

interface Drop {
  prop: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  barrel: boolean;
  light: boolean;
  heavy: boolean;
  caster: boolean;
}

interface Layout {
  seed: number;
  barrels: BarrelSpot[];
  drops: Drop[];
}

interface PropSpec {
  key: string;
  file: string;
  url: string;
  author: string;
  stone?: boolean;
  banner?: boolean;
  scifi?: boolean;
  photo?: string;
  target: number;
}

const PROPS: PropSpec[] = [
  { key: "column", file: "column.glb", url: `${HF}modulardungeon__Column/modulardungeon__Column.glb`, author: "Quaternius", stone: true, target: 4.2 },
  { key: "column2", file: "column2.glb", url: `${HF}modulardungeon__Column2/modulardungeon__Column2.glb`, author: "Quaternius", stone: true, target: 4.2 },
  { key: "column_broken", file: "column_broken.glb", url: `${HF}medievaldungeon__Column_Broken/medievaldungeon__Column_Broken.glb`, author: "Quaternius", stone: true, target: 2.4 },
  { key: "column_broken2", file: "column_broken2.glb", url: `${HF}medievaldungeon__Column_Broken2/medievaldungeon__Column_Broken2.glb`, author: "Quaternius", stone: true, target: 2.2 },
  { key: "arch", file: "arch.glb", url: `${HF}modulardungeon__Arch/modulardungeon__Arch.glb`, author: "Quaternius", stone: true, target: 3.2 },
  { key: "arch_bars", file: "arch_bars.glb", url: `${HF}modulardungeon__Arch_bars/modulardungeon__Arch_bars.glb`, author: "Quaternius", stone: true, target: 3.2 },
  { key: "skull", file: "skull.glb", url: `${HF}modulardungeon__Skull/modulardungeon__Skull.glb`, author: "Quaternius", stone: true, target: 1.6 },
  { key: "pedestal", file: "pedestal.glb", url: `${HF}modulardungeon__Pedestal/modulardungeon__Pedestal.glb`, author: "Quaternius", stone: true, target: 1.2 },
  { key: "horse", file: "statue_horse.glb", url: `${HF}modulardungeon__Statue_Horse/modulardungeon__Statue_Horse.glb`, author: "Quaternius", stone: true, target: 2.4 },
  { key: "banner", file: "banner.glb", url: `${HF}modulardungeon__Banner/modulardungeon__Banner.glb`, author: "Quaternius", banner: true, target: 2.6 },
  { key: "banner_wall", file: "banner_wall.glb", url: `${HF}modulardungeon__Banner_wall/modulardungeon__Banner_wall.glb`, author: "Quaternius", banner: true, target: 2.2 },
  { key: "torch", file: "torch.glb", url: `${HF}modulardungeon__Torch/modulardungeon__Torch.glb`, author: "Quaternius", stone: true, target: 1.5 },
  { key: "torch_wall", file: "torch_wall.glb", url: `${HF}medievaldungeon__Torch_wall/medievaldungeon__Torch_wall.glb`, author: "Quaternius", stone: true, target: 1.1 },
  { key: "candelabrum", file: "candelabrum.glb", url: `${HF}medievaldungeon__Candelabrum_tall/medievaldungeon__Candelabrum_tall.glb`, author: "Quaternius", stone: true, target: 2.4 },
  { key: "bones", file: "bones.glb", url: `${HF}medievaldungeon__Bones/medievaldungeon__Bones.glb`, author: "Quaternius", stone: true, target: 0.45 },
  { key: "bones2", file: "bones2.glb", url: `${HF}medievaldungeon__Bones2/medievaldungeon__Bones2.glb`, author: "Quaternius", stone: true, target: 0.4 },
  { key: "cobweb", file: "cobweb.glb", url: `${HF}modulardungeon__Cobweb/modulardungeon__Cobweb.glb`, author: "Quaternius", target: 1.4 },
  { key: "wallrocks", file: "wallrocks.glb", url: `${HF}medievaldungeon__WallRocks/medievaldungeon__WallRocks.glb`, author: "Quaternius", stone: true, target: 1.6 },
  { key: "window", file: "window.glb", url: `${HF}medievaldungeon__Window/medievaldungeon__Window.glb`, author: "Quaternius", stone: true, target: 2.2 },
  { key: "window_gothic", file: "window_gothic.glb", url: `${HF}modularmedievalbuildings__WindowGothic/modularmedievalbuildings__WindowGothic.glb`, author: "Quaternius", stone: true, target: 2.8 },
  { key: "wall", file: "wall_modular.glb", url: `${HF}modulardungeon__Wall_Modular/modulardungeon__Wall_Modular.glb`, author: "Quaternius", stone: true, target: 3.4 },
  { key: "deco", file: "decorative_wall.glb", url: `${HF}modulardungeon__Decorative_Wall/modulardungeon__Decorative_Wall.glb`, author: "Quaternius", stone: true, target: 2.8 },
  { key: "tower", file: "tower.glb", url: `${HF}modularmedievalbuildings__LargeTower/modularmedievalbuildings__LargeTower.glb`, author: "Quaternius", stone: true, target: 8 },
  { key: "tall_wall", file: "tall_wall.glb", url: `${HF}modularmedievalbuildings__TallWallBricks/modularmedievalbuildings__TallWallBricks.glb`, author: "Quaternius", stone: true, target: 6 },
  { key: "sf_statue", file: "sf_statue.glb", url: `${GH}modular_sci_fi/Props_Statue.glb`, author: "Quaternius", scifi: true, target: 2.4 },
  { key: "sf_column", file: "sf_column.glb", url: `${GH}modular_sci_fi/Column_3.glb`, author: "Quaternius", scifi: true, target: 3.2 },
  { key: "sf_crate", file: "sf_crate.glb", url: `${GH}modular_sci_fi/Props_Crate.glb`, author: "Quaternius", scifi: true, target: 1.2 },
  { key: "turret", file: "turret.glb", url: `${GH}cyberpunk_pack/Turret_GunDouble.glb`, author: "Quaternius", scifi: true, target: 1.6 },
  { key: "gothic", file: "", url: `${PHG}gothic_statue/gothic_statue_1k.gltf`, author: "Poly Haven", photo: "gothic_statue", target: 2.6 },
  { key: "barrel", file: "", url: `${PHG}Barrel_01/Barrel_01_1k.gltf`, author: "Poly Haven", photo: "Barrel_01", target: 1.05 },
  { key: "crate", file: "", url: `${PHG}old_military_crate/old_military_crate_1k.gltf`, author: "Poly Haven", photo: "old_military_crate", target: 1.15 },
  { key: "rock", file: "", url: `${PHG}rock_07/rock_07_1k.gltf`, author: "Poly Haven", photo: "rock_07", target: 1.8 },
  { key: "chandelier", file: "", url: `${PHG}lantern_chandelier_01/lantern_chandelier_01_1k.gltf`, author: "Poly Haven", photo: "lantern_chandelier_01", target: 2.4 },
];

const TEX = ["slate_floor_02", "cobblestone_floor_04", "castle_brick_07", "rusty_metal_02", "rock_wall_08", "stone_tiles_02"] as const;

const HEAVY = new Set(["gothic", "rock", "chandelier", "crate", "barrel", "sf_statue", "sf_column", "sf_crate", "turret"]);

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inwardYaw(x: number, z: number): number {
  return Math.atan2(-x, -z);
}

/** Software GL (headless preview) cannot upload a full 2k PBR set. */
export function lowGpu(scene: Scene): boolean {
  const gl = (scene.getEngine() as { _gl?: WebGLRenderingContext })._gl;
  if (!gl) return false;
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  if (!ext) return false;
  const name = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? "");
  return /swiftshader|llvmpipe|softpipe|software/i.test(name);
}

function mapTex(scene: Scene, url: string, u: number, v: number, onFail: () => void): Texture {
  const dress = (tex: Texture) => {
    tex.wrapU = Texture.WRAP_ADDRESSMODE;
    tex.wrapV = Texture.WRAP_ADDRESSMODE;
    tex.uScale = u;
    tex.vScale = v;
    return tex;
  };
  if (!lowGpu(scene)) {
    return dress(new Texture(url, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE, null, onFail));
  }
  const dyn = new DynamicTexture(`lo-${url}`, { width: 512, height: 512 }, scene, false);
  const img = new Image();
  img.onload = () => {
    const ctx = dyn.getContext();
    ctx.drawImage(img, 0, 0, 512, 512);
    dyn.update(false);
  };
  img.onerror = () => onFail();
  img.src = url;
  return dress(dyn);
}

function tooClose(pts: { x: number; z: number }[], x: number, z: number, min: number): boolean {
  if (Math.hypot(x, z) < 3.2) return true;
  for (const p of pts) {
    if (Math.hypot(p.x - x, p.z - z) < min) return true;
  }
  return false;
}

export function rollNave(seed: number): Layout {
  const rnd = mulberry32(seed || 1);
  const taken: { x: number; z: number }[] = [];
  const drops: Drop[] = [];
  const push = (d: Drop) => {
    drops.push(d);
    taken.push(d);
  };
  const ringKeys = ["column", "column2"];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.32;
    const rad = 13.4 + rnd() * 1.4;
    const x = Math.sin(a) * rad;
    const z = Math.cos(a) * rad;
    push({
      prop: ringKeys[i % 2]!,
      x,
      y: 0,
      z,
      yaw: a + rnd() * 0.2,
      scale: 1,
      barrel: false,
      light: false,
      heavy: false,
      caster: i < 4,
    });
  }
  const brokenKeys = ["column_broken", "column_broken2"];
  for (let i = 0; i < 5; i++) {
    let x = 0;
    let z = 0;
    for (let n = 0; n < 8; n++) {
      const a = rnd() * Math.PI * 2;
      const rad = 5.2 + rnd() * 5.5;
      x = Math.sin(a) * rad;
      z = Math.cos(a) * rad;
      if (!tooClose(taken, x, z, 2.4)) break;
    }
    push({
      prop: brokenKeys[i % 2]!,
      x,
      y: 0,
      z,
      yaw: rnd() * Math.PI * 2,
      scale: 1,
      barrel: false,
      light: false,
      heavy: false,
      caster: false,
    });
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const x = Math.sin(a) * 36;
    const z = Math.cos(a) * 36;
    push({
      prop: i % 2 === 0 ? "arch" : "arch_bars",
      x,
      y: 0,
      z,
      yaw: inwardYaw(x, z),
      scale: 1.15,
      barrel: false,
      light: false,
      heavy: false,
      caster: false,
    });
  }
  const barrels: BarrelSpot[] = [];
  for (let i = 0; i < 4; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 7 + rnd() * 12;
    const x = Math.sin(a) * rad;
    const z = Math.cos(a) * rad;
    const pair = [
      { x, z },
      { x: x + 1.35, z: z + 0.35 },
    ];
    for (const p of pair) {
      barrels.push({ x: p.x, z: p.z, r: 0.48 });
      push({
        prop: "barrel",
        x: p.x,
        y: 0,
        z: p.z,
        yaw: rnd() * 6,
        scale: 1,
        barrel: true,
        light: false,
        heavy: true,
        caster: false,
      });
    }
  }
  for (let i = 0; i < 6; i++) {
    let x = 0;
    let z = 0;
    for (let n = 0; n < 8; n++) {
      const a = rnd() * Math.PI * 2;
      const rad = 6 + rnd() * 14;
      x = Math.sin(a) * rad;
      z = Math.cos(a) * rad;
      if (!tooClose(taken, x, z, 2.6)) break;
    }
    push({
      prop: "crate",
      x,
      y: 0,
      z,
      yaw: rnd() * 3,
      scale: 1.05 + rnd() * 0.25,
      barrel: false,
      light: false,
      heavy: true,
      caster: false,
    });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rnd() * 0.2;
    const rad = 20 + rnd() * 6;
    const s = 0.75 + rnd() * 1.55;
    push({
      prop: "rock",
      x: Math.sin(a) * rad,
      y: 0,
      z: Math.cos(a) * rad,
      yaw: rnd() * 6,
      scale: s,
      barrel: false,
      light: false,
      heavy: true,
      caster: false,
    });
  }
  push({
    prop: "pedestal",
    x: 0,
    y: 0,
    z: -16,
    yaw: 0,
    scale: 1.15,
    barrel: false,
    light: false,
    heavy: false,
    caster: false,
  });
  push({
    prop: "gothic",
    x: 0,
    y: 1.05,
    z: -16,
    yaw: 0,
    scale: 1.7,
    barrel: false,
    light: false,
    heavy: true,
    caster: false,
  });
  push({ prop: "skull", x: 1.8, y: 0, z: -15.1, yaw: 0.4, scale: 2.2, barrel: false, light: false, heavy: false, caster: false });
  push({ prop: "skull", x: -1.9, y: 0, z: -14.4, yaw: -0.6, scale: 2.2, barrel: false, light: false, heavy: false, caster: false });
  push({ prop: "horse", x: 8.5, y: 0, z: -6.5, yaw: 0.8, scale: 1.6, barrel: false, light: false, heavy: false, caster: false });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    const x = Math.sin(a) * 24.5;
    const z = Math.cos(a) * 24.5;
    push({
      prop: "banner",
      x,
      y: 0,
      z,
      yaw: inwardYaw(x, z),
      scale: 1.3,
      barrel: false,
      light: false,
      heavy: false,
      caster: false,
    });
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.15;
    push({
      prop: "banner_wall",
      x: Math.sin(a) * 28.4,
      y: 3.2,
      z: Math.cos(a) * 28.4,
      yaw: a,
      scale: 1.5,
      barrel: false,
      light: false,
      heavy: false,
      caster: false,
    });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    const x = Math.sin(a) * 16.5;
    const z = Math.cos(a) * 16.5;
    push({ prop: "torch", x, y: 0, z, yaw: inwardYaw(x, z), scale: 1.15, barrel: false, light: false, heavy: false, caster: false });
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 5;
    push({
      prop: "torch_wall",
      x: Math.sin(a) * 28.2,
      y: 2.4,
      z: Math.cos(a) * 28.2,
      yaw: a + Math.PI,
      scale: 1.2,
      barrel: false,
      light: false,
      heavy: false,
      caster: false,
    });
  }
  push({ prop: "candelabrum", x: -3.2, y: 0, z: -2.4, yaw: 0.4, scale: 1, barrel: false, light: true, heavy: false, caster: false });
  push({ prop: "candelabrum", x: 3.4, y: 0, z: -1.6, yaw: -0.2, scale: 1, barrel: false, light: true, heavy: false, caster: false });
  push({
    prop: "chandelier",
    x: 0,
    y: 7.4,
    z: -8,
    yaw: 0,
    scale: 1.8,
    barrel: false,
    light: true,
    heavy: true,
    caster: false,
  });
  const forge = rnd() * Math.PI * 2;
  const fx = Math.sin(forge) * 18;
  const fz = Math.cos(forge) * 18;
  push({ prop: "sf_column", x: fx, y: 0, z: fz, yaw: forge, scale: 1.2, barrel: false, light: false, heavy: true, caster: false });
  push({ prop: "sf_statue", x: fx + 1.8, y: 0, z: fz - 0.6, yaw: forge + 1, scale: 1.3, barrel: false, light: false, heavy: true, caster: false });
  push({ prop: "sf_crate", x: fx - 1.6, y: 0, z: fz + 1.1, yaw: forge, scale: 1.2, barrel: false, light: false, heavy: true, caster: false });
  push({ prop: "turret", x: fx + 0.4, y: 0, z: fz + 1.8, yaw: inwardYaw(fx, fz), scale: 1.15, barrel: false, light: false, heavy: true, caster: false });
  const clutter: { prop: string; n: number; rad: number; y: number; scale: number }[] = [
    { prop: "bones", n: 4, rad: 12, y: 0, scale: 1.2 },
    { prop: "bones2", n: 3, rad: 18, y: 0, scale: 1.15 },
    { prop: "cobweb", n: 4, rad: 36, y: 3.2, scale: 1.5 },
    { prop: "wallrocks", n: 5, rad: 37.2, y: 0, scale: 1.3 },
    { prop: "window", n: 4, rad: 38.4, y: 3.1, scale: 1.5 },
    { prop: "window_gothic", n: 4, rad: 38.6, y: 3.6, scale: 1.4 },
    { prop: "wall", n: 10, rad: 39.2, y: 0, scale: 1.35 },
    { prop: "deco", n: 4, rad: 39.4, y: 0, scale: 1.2 },
    { prop: "tower", n: 4, rad: 41, y: 0, scale: 1 },
    { prop: "tall_wall", n: 6, rad: 39.6, y: 0, scale: 1.1 },
  ];
  for (const c of clutter) {
    for (let i = 0; i < c.n; i++) {
      const a = (i / c.n) * Math.PI * 2 + rnd() * 0.15;
      push({
        prop: c.prop,
        x: Math.sin(a) * c.rad,
        y: c.y,
        z: Math.cos(a) * c.rad,
        yaw: a,
        scale: c.scale,
        barrel: false,
        light: false,
        heavy: false,
        caster: false,
      });
    }
  }
  return { seed, barrels, drops };
}

export function applyCover(layout: Layout): void {
  PILLARS.length = 0;
  for (const d of layout.drops) {
    if (d.prop === "column" || d.prop === "column2") PILLARS.push({ x: d.x, z: d.z, r: 0.9 });
    else if (d.prop === "column_broken" || d.prop === "column_broken2") PILLARS.push({ x: d.x, z: d.z, r: 0.62 });
    else if (d.prop === "crate" || d.prop === "sf_crate") PILLARS.push({ x: d.x, z: d.z, r: 0.72 * d.scale });
    else if (d.prop === "rock" && d.scale > 1.35) PILLARS.push({ x: d.x, z: d.z, r: 0.42 * d.scale });
    else if (d.prop === "sf_column") PILLARS.push({ x: d.x, z: d.z, r: 0.7 });
  }
}

function matsOf(meshes: AbstractMesh[]): Material[] {
  const out: Material[] = [];
  const seen = new Set<Material>();
  for (const mesh of meshes) {
    const list: Material[] = [];
    if (mesh.material) list.push(mesh.material);
    for (const mat of list) {
      if (seen.has(mat)) continue;
      seen.add(mat);
      out.push(mat);
    }
  }
  return out;
}

function tintStone(meshes: AbstractMesh[]): void {
  const tint = Color3.FromHexString("#6e6a64");
  for (const mat of matsOf(meshes)) {
    if (mat instanceof PBRMaterial) {
      mat.albedoColor = tint;
      const rough = mat.roughness ?? 0.8;
      mat.roughness = Math.max(rough, 0.8);
      mat.metallic = Math.min(mat.metallic ?? 0, 0.08);
    } else if (mat instanceof StandardMaterial) {
      mat.diffuseColor = tint;
      mat.specularColor = new Color3(0.05, 0.05, 0.05);
    }
  }
}

function tintBanner(meshes: AbstractMesh[]): void {
  const crimson = Color3.FromHexString("#7a0f12");
  const gold = Color3.FromHexString("#c9a227");
  for (const mat of matsOf(meshes)) {
    const n = mat.name.toLowerCase();
    const metal = n.includes("metal") || n.includes("gold") || n.includes("pole") || n.includes("trim") || n.includes("wood");
    const c = metal ? gold : crimson;
    if (mat instanceof PBRMaterial) {
      mat.albedoColor = c;
      mat.emissiveColor = c.scale(metal ? 0.12 : 0.06);
      mat.roughness = metal ? 0.42 : 0.74;
      mat.metallic = metal ? 0.55 : 0.04;
    } else if (mat instanceof StandardMaterial) {
      mat.diffuseColor = c;
      mat.emissiveColor = c.scale(metal ? 0.18 : 0.05);
    }
  }
}

function tintSci(meshes: AbstractMesh[]): void {
  const c = Color3.FromHexString("#8e99a6");
  for (const mat of matsOf(meshes)) {
    if (mat instanceof PBRMaterial) {
      mat.albedoColor = c;
      mat.roughness = 0.45;
      mat.metallic = 0.62;
    } else if (mat instanceof StandardMaterial) {
      mat.diffuseColor = c;
      mat.specularColor = new Color3(0.3, 0.32, 0.35);
    }
  }
}

function partOf(mesh: Mesh): Part {
  mesh.computeWorldMatrix(true);
  const s = new Vector3();
  const q = new Quaternion();
  const p = new Vector3();
  mesh.getWorldMatrix().decompose(s, q, p);
  mesh.isVisible = false;
  mesh.isPickable = false;
  mesh.position.y = -80;
  return { mesh, p, q, s };
}

function harvest(meshes: AbstractMesh[], target: number): Part[] {
  const top = meshes[0];
  if (!top) return [];
  const measure = () => {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const m of meshes) {
      if (m.getTotalVertices() === 0) continue;
      m.computeWorldMatrix(true);
      const bb = m.getBoundingInfo().boundingBox;
      minY = Math.min(minY, bb.minimumWorld.y);
      maxY = Math.max(maxY, bb.maximumWorld.y);
    }
    return { minY, maxY };
  };
  let { minY, maxY } = measure();
  const h = maxY - minY;
  if (h > 0.001 && (h < 0.25 || h > 14)) {
    const s = target / h;
    top.scaling.x *= s;
    top.scaling.y *= s;
    top.scaling.z *= s;
    ({ minY } = measure());
  }
  if (Number.isFinite(minY)) top.position.y -= minY;
  const parts: Part[] = [];
  for (const m of meshes) {
    if (!(m instanceof Mesh) || m.getTotalVertices() === 0) continue;
    parts.push(partOf(m));
  }
  return parts;
}

function stoneMat(scene: Scene, name: string): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString("#6e6a64");
  m.specularColor = new Color3(0.04, 0.04, 0.04);
  m.emissiveColor = Color3.FromHexString("#6e6a64").scale(0.04);
  return m;
}

function fallbackParts(scene: Scene, key: string): Part[] {
  const stone = stoneMat(scene, `fb-${key}`);
  const dark = stoneMat(scene, `fb-${key}-d`);
  dark.diffuseColor = Color3.FromHexString("#3a3834");
  const gold = stoneMat(scene, `fb-${key}-g`);
  gold.diffuseColor = Color3.FromHexString("#c9a227");
  gold.emissiveColor = Color3.FromHexString("#c9a227").scale(0.2);
  const crimson = stoneMat(scene, `fb-${key}-c`);
  crimson.diffuseColor = Color3.FromHexString("#7a0f12");
  const box = (n: string, w: number, h: number, d: number, mat: StandardMaterial, x: number, y: number, z: number) => {
    const mesh = MeshBuilder.CreateBox(n, { width: w, height: h, depth: d }, scene);
    mesh.position.set(x, y, z);
    mesh.material = mat;
    return mesh;
  };
  const cyl = (n: string, h: number, dia: number, mat: StandardMaterial, y: number) => {
    const mesh = MeshBuilder.CreateCylinder(n, { height: h, diameter: dia, tessellation: 8 }, scene);
    mesh.position.y = y;
    mesh.material = mat;
    return mesh;
  };
  let meshes: Mesh[] = [];
  if (key.includes("arch")) {
    meshes = [
      box("legL", 0.45, 3.2, 0.55, stone, -1.15, 1.6, 0),
      box("legR", 0.45, 3.2, 0.55, stone, 1.15, 1.6, 0),
      box("lintel", 2.8, 0.42, 0.6, stone, 0, 3.3, 0),
      box("key", 0.7, 0.36, 0.5, dark, 0, 2.85, 0.05),
    ];
  } else if (key === "gothic" || key === "horse" || key === "sf_statue") {
    meshes = [
      box("plinth", 0.7, 0.25, 0.5, dark, 0, 0.12, 0),
      box("legs", 0.38, 0.7, 0.28, stone, 0, 0.55, 0),
      box("torso", 0.46, 0.62, 0.3, stone, 0, 1.15, 0),
      box("head", 0.22, 0.26, 0.22, stone, 0, 1.58, 0),
      box("armL", 0.12, 0.5, 0.12, stone, -0.32, 1.15, 0),
      box("armR", 0.12, 0.5, 0.12, stone, 0.32, 1.15, 0),
    ];
  } else if (key === "barrel") {
    const drum = cyl("drum", 0.95, 0.7, dark, 0.5);
    const hoop = MeshBuilder.CreateTorus("hoop", { diameter: 0.74, thickness: 0.05, tessellation: 10 }, scene);
    hoop.position.y = 0.62;
    hoop.material = gold;
    meshes = [drum, hoop];
  } else if (key.includes("crate")) {
    meshes = [
      box("body", 1.15, 0.72, 0.78, dark, 0, 0.36, 0),
      box("rim", 1.22, 0.08, 0.84, stone, 0, 0.74, 0),
      box("slat", 0.12, 0.72, 0.82, stone, 0, 0.36, 0),
    ];
  } else if (key.includes("banner")) {
    meshes = [
      cyl("pole", 2.4, 0.08, gold, 1.2),
      box("cloth", 0.85, 1.15, 0.05, crimson, 0.5, 1.7, 0),
      box("trim", 0.9, 0.08, 0.06, gold, 0.5, 1.15, 0),
    ];
  } else if (key === "chandelier") {
    meshes = [
      cyl("chain", 1.2, 0.06, gold, 2.2),
      box("ring", 1.4, 0.12, 1.4, gold, 0, 1.5, 0),
      box("cup", 0.28, 0.35, 0.28, dark, 0.45, 1.2, 0),
      box("cup2", 0.28, 0.35, 0.28, dark, -0.45, 1.2, 0),
    ];
  } else if (key === "skull") {
    const head = MeshBuilder.CreateSphere("skull", { diameter: 0.8, segments: 6 }, scene);
    head.position.y = 0.55;
    head.material = stone;
    meshes = [head, box("jaw", 0.55, 0.16, 0.35, dark, 0, 0.22, 0.12)];
  } else {
    meshes = [
      cyl("shaft", 3.6, 0.72, stone, 1.8),
      box("base", 1.15, 0.32, 1.15, dark, 0, 0.16, 0),
      box("cap", 1.05, 0.28, 1.05, stone, 0, 3.7, 0),
    ];
  }
  return meshes.map(partOf);
}

async function loadPH(id: string, scene: Scene) {
  const base = `https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/${id}/`;
  const res = await fetch(base + id + "_1k.gltf");
  if (!res.ok) throw new Error(String(res.status));
  const j = (await res.json()) as { buffers?: { uri?: string }[]; images?: { uri?: string }[] };
  j.buffers?.forEach((b) => {
    if (b.uri && !b.uri.startsWith("data:")) b.uri = base + b.uri;
  });
  j.images?.forEach((i) => {
    if (!i.uri || i.uri.startsWith("data:")) return;
    const name = i.uri.split("/").pop() ?? i.uri;
    i.uri = `https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/${id}/${name}`;
  });
  const url = URL.createObjectURL(new Blob([JSON.stringify(j)], { type: "model/gltf+json" }));
  return SceneLoader.ImportMeshAsync("", "", url, scene, null, ".gltf");
}

export class Nave {
  ready = false;
  private layout: Layout;
  private readonly credits: CreditLine[] = [];
  private readonly templates = new Map<string, Part[]>();
  private readonly holders: TransformNode[] = [];
  private readonly barrelHolders: TransformNode[] = [];
  private readonly lights: PointLight[] = [];
  private readonly clock = { t: 0 };

  constructor(
    private readonly scene: Scene,
    private readonly notify: () => void,
  ) {
    for (const spec of PROPS) {
      this.credits.push({ name: spec.key.replaceAll("_", " "), author: spec.author, license: "CC0", url: spec.url, failed: false });
    }
    for (const id of TEX) {
      for (const kind of ["diff", "nor_gl", "arm"] as const) {
        this.credits.push({
          name: `${id} ${kind}`,
          author: "Poly Haven",
          license: "CC0",
          url: `${PHT}${id}/${id}_${kind}_2k.jpg`,
          failed: false,
        });
      }
    }
    this.credits.push(
      { name: "scratch_01", author: "Kenney", license: "CC0", url: "https://raw.githubusercontent.com/Calinou/kenney-particle-pack/master/addons/kenney_particle_pack/scratch_01.png", failed: false },
      { name: "dirt_03", author: "Kenney", license: "CC0", url: "https://raw.githubusercontent.com/Calinou/kenney-particle-pack/master/addons/kenney_particle_pack/dirt_03.png", failed: false },
    );
    this.layout = rollNave(1);
    applyCover(this.layout);
    this.buildShell();
    void this.boot();
  }

  lines(): CreditLine[] {
    return this.credits.map((c) => ({ ...c }));
  }

  barrels(): BarrelSpot[] {
    return this.layout.barrels.map((b) => ({ ...b }));
  }

  reshuffle(seed: number): void {
    this.layout = rollNave(seed || 1);
    applyCover(this.layout);
    if (this.holders.length) this.syncHolders();
  }

  syncBarrels(hp: number[]): void {
    for (let i = 0; i < this.barrelHolders.length; i++) {
      this.barrelHolders[i]!.setEnabled((hp[i] ?? 0) > 0);
    }
  }

  update(dt: number): void {
    this.clock.t += dt;
    const t = this.clock.t;
    for (let i = 0; i < this.lights.length; i++) {
      const n = Math.sin(t * 17 + i * 1.7) * 0.55 + Math.sin(t * 9.1 + i) * 0.45;
      this.lights[i]!.intensity = 1.5 * (0.78 + 0.22 * n);
    }
  }

  dispose(): void {}

  private fail(url: string): void {
    const line = this.credits.find((c) => c.url === url);
    if (line) line.failed = true;
    else this.credits.push({ name: url, author: "unknown", license: "", url, failed: true });
  }

  private pbr(id: string, u: number, v: number): PBRMaterial {
    const mat = new PBRMaterial(id, this.scene);
    const kinds = ["diff", "nor_gl", "arm"] as const;
    const maps = kinds.map((kind) => {
      const remote = `${PHT}${id}/${id}_${kind}_2k.jpg`;
      return mapTex(this.scene, `/assets/tex/${id}_${kind}_2k.jpg`, u, v, () => this.fail(remote));
    });
    mat.albedoTexture = maps[0]!;
    mat.bumpTexture = maps[1]!;
    mat.invertNormalMapY = true;
    mat.metallicTexture = maps[2]!;
    mat.useAmbientOcclusionFromMetallicTextureRed = true;
    mat.useRoughnessFromMetallicTextureGreen = true;
    mat.useMetallnessFromMetallicTextureBlue = true;
    mat.metallic = 1;
    mat.roughness = 1;
    mat.emissiveColor = new Color3(0.012, 0.011, 0.014);
    return mat;
  }

  private buildShell(): void {
    const slate = this.pbr("slate_floor_02", 10, 10);
    const cobble = this.pbr("cobblestone_floor_04", 4, 4);
    const brick = this.pbr("castle_brick_07", 2.2, 1.4);
    const rust = this.pbr("rusty_metal_02", 1.5, 1.5);
    const rock = this.pbr("rock_wall_08", 1.2, 1.6);
    const tiles = this.pbr("stone_tiles_02", 3, 3);
    const ground = MeshBuilder.CreateGround("nave-floor", { width: 100, height: 100 }, this.scene);
    ground.material = slate;
    ground.receiveShadows = true;
    ground.isPickable = false;
    this.goldAisle();
    const patches: [number, number, number][] = [
      [12, 8, 0.4],
      [-14, -6, 1.2],
      [6, -16, 0.2],
      [-8, 14, 2.1],
    ];
    for (const [x, z, yaw] of patches) {
      const patch = MeshBuilder.CreateGround("cobble", { width: 14, height: 8 }, this.scene);
      patch.material = cobble;
      patch.position.set(x, 0.02, z);
      patch.rotation.y = yaw;
      patch.receiveShadows = true;
      patch.isPickable = false;
    }
    const dais = MeshBuilder.CreateCylinder("dais", { diameter: 7.5, height: 0.18, tessellation: 6 }, this.scene);
    dais.material = tiles;
    dais.position.set(0, 0.09, 2.2);
    dais.receiveShadows = true;
    dais.isPickable = false;

    const R = 30.6;
    const count = 22;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      let gate = false;
      for (const g of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        let d = Math.abs(a - g);
        if (d > Math.PI) d = Math.PI * 2 - d;
        if (d < 0.28) gate = true;
      }
      if (gate) continue;
      const h = 6.4 + (i % 3) * 0.8;
      const w = ((Math.PI * 2 * R) / count) * 0.9;
      const wall = MeshBuilder.CreateBox(`buttress${i}`, { width: w, height: h, depth: 1.45 }, this.scene);
      wall.position.set(Math.sin(a) * R, h * 0.5, Math.cos(a) * R);
      wall.rotation.y = a;
      wall.material = brick;
      wall.receiveShadows = true;
      wall.isPickable = false;
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const grate = MeshBuilder.CreateBox(`grate${i}`, { width: 3.2, height: 3.4, depth: 0.12 }, this.scene);
      grate.position.set(Math.sin(a) * 29.7, 1.7, Math.cos(a) * 29.7);
      grate.rotation.y = a;
      grate.material = rust;
      grate.isPickable = false;
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const h = 5 + (i % 3) * 2.2;
      const cliff = MeshBuilder.CreateBox(`cliff${i}`, { width: 12, height: h, depth: 5 }, this.scene);
      cliff.position.set(Math.sin(a) * 42, h * 0.35, Math.cos(a) * 42);
      cliff.rotation.y = a + 0.2;
      cliff.material = rock;
      cliff.isPickable = false;
    }

    const glassZ = -29.4;
    const panes: [string, number][] = [
      ["#7a1d1d", -1.55],
      ["#c9a227", 0],
      ["#2a4a9a", 1.55],
    ];
    for (const [hex, x] of panes) {
      const pane = MeshBuilder.CreatePlane(`glass${hex}`, { width: 1.45, height: 3.2 }, this.scene);
      pane.position.set(x, 7.6, glassZ);
      const mat = new StandardMaterial(`glass${hex}`, this.scene);
      const c = Color3.FromHexString(hex);
      mat.diffuseColor = c;
      mat.emissiveColor = c.scale(0.85);
      mat.specularColor = Color3.Black();
      mat.backFaceCulling = false;
      mat.disableLighting = true;
      pane.material = mat;
      pane.isPickable = false;
    }
    const shaftMat = new StandardMaterial("shaft", this.scene);
    shaftMat.emissiveColor = new Color3(0.62, 0.74, 0.95);
    shaftMat.diffuseColor = Color3.Black();
    shaftMat.specularColor = Color3.Black();
    shaftMat.alpha = 0.1;
    shaftMat.disableLighting = true;
    shaftMat.backFaceCulling = false;
    for (const z of [-10, 0, 8]) {
      for (const side of [-1, 1]) {
        const shaft = MeshBuilder.CreatePlane("shaft", { size: 1 }, this.scene);
        shaft.material = shaftMat;
        shaft.scaling.set(3.6, 14, 1);
        shaft.position.set(side * 12, 6.4, z);
        shaft.rotation.z = side * -0.55;
        shaft.isPickable = false;
      }
    }
    this.cracks();
  }

  private goldAisle(): void {
    const tex = new DynamicTexture("aisle-cross", { width: 512, height: 512 }, this.scene, false);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, 512, 512);
    ctx.strokeStyle = "rgba(184, 146, 62, 0.9)";
    ctx.lineWidth = 14;
    ctx.strokeRect(228, 6, 56, 500);
    ctx.strokeRect(6, 228, 500, 56);
    ctx.strokeStyle = "rgba(110, 90, 50, 0.8)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 48, 0, Math.PI * 2);
    ctx.stroke();
    tex.update(false);
    tex.hasAlpha = true;
    const mat = new StandardMaterial("aisle", this.scene);
    mat.diffuseTexture = tex;
    mat.opacityTexture = tex;
    mat.emissiveColor = new Color3(0.42, 0.3, 0.08);
    mat.diffuseColor = new Color3(0.72, 0.54, 0.16);
    mat.specularColor = Color3.Black();
    mat.useAlphaFromDiffuseTexture = true;
    mat.transparencyMode = Material.MATERIAL_ALPHABLEND;
    mat.backFaceCulling = false;
    mat.disableLighting = true;
    const aisle = MeshBuilder.CreateGround("aisle", { width: 22, height: 48 }, this.scene);
    aisle.material = mat;
    aisle.position.y = 0.035;
    aisle.isPickable = false;
  }

  private cracks(): void {
    const fail = (file: string) => {
      this.fail(`https://raw.githubusercontent.com/Calinou/kenney-particle-pack/master/addons/kenney_particle_pack/${file}`);
    };
    const make = (file: string, name: string, count: number) => {
      const map = new Texture(`/assets/fx/${file}`, this.scene, false, true, Texture.TRILINEAR_SAMPLINGMODE, null, () => fail(file));
      const mat = new StandardMaterial(name, this.scene);
      mat.diffuseTexture = map;
      mat.opacityTexture = map;
      mat.diffuseColor = new Color3(0.15, 0.14, 0.13);
      mat.emissiveColor = new Color3(0.02, 0.02, 0.02);
      mat.specularColor = Color3.Black();
      mat.useAlphaFromDiffuseTexture = true;
      mat.transparencyMode = Material.MATERIAL_ALPHABLEND;
      mat.backFaceCulling = false;
      mat.disableLighting = true;
      mat.zOffset = -1;
      const mesh = MeshBuilder.CreatePlane(name, { size: 1 }, this.scene);
      mesh.material = mat;
      mesh.isPickable = false;
      const rnd = mulberry32(name.length * 97);
      const matrices = new Float32Array(count * 16);
      const m = new Matrix();
      const q = new Quaternion();
      for (let i = 0; i < count; i++) {
        const a = rnd() * Math.PI * 2;
        const rad = Math.sqrt(rnd()) * 26;
        const sx = 1.4 + rnd() * 3.2;
        const sz = 0.8 + rnd() * 2.4;
        Quaternion.RotationYawPitchRollToRef(rnd() * 6, Math.PI / 2, 0, q);
        Matrix.ComposeToRef(new Vector3(sx, sz, 1), q, new Vector3(Math.sin(a) * rad, 0.04, Math.cos(a) * rad), m);
        m.copyToArray(matrices, i * 16);
      }
      mesh.thinInstanceSetBuffer("matrix", matrices, 16, false);
      mesh.thinInstanceCount = count;
    };
    make("scratch_01.png", "scratches", 28);
    make("dirt_03.png", "grime", 22);
  }

  private async boot(): Promise<void> {
    const specs = PROPS.slice();
    for (let i = 0; i < specs.length; i += 4) {
      await Promise.all(specs.slice(i, i + 4).map((spec) => this.loadOne(spec)));
    }
    this.placeAll();
    this.ready = true;
    this.notify();
  }

  private async loadOne(spec: PropSpec): Promise<void> {
    try {
      let result;
      if (spec.photo) {
        try {
          result = await SceneLoader.ImportMeshAsync("", `/assets/ph/${spec.photo}/`, `${spec.photo}_1k.gltf`, this.scene);
        } catch {
          result = await loadPH(spec.photo, this.scene);
        }
      } else {
        result = await SceneLoader.ImportMeshAsync("", "/assets/props/", spec.file, this.scene);
      }
      for (const g of result.animationGroups) g.stop();
      const verts = result.meshes.reduce((n, m) => n + m.getTotalVertices(), 0);
      if (verts < 8) throw new Error("empty");
      if (spec.stone) tintStone(result.meshes);
      if (spec.banner) tintBanner(result.meshes);
      if (spec.scifi) tintSci(result.meshes);
      const parts = harvest(result.meshes, spec.target);
      if (!parts.length) throw new Error("no parts");
      this.templates.set(spec.key, parts);
    } catch (err) {
      console.error("nave prop failed", spec.url, err);
      this.fail(spec.url);
      this.templates.set(spec.key, fallbackParts(this.scene, spec.key));
    }
  }

  private placeAll(): void {
    if (this.holders.length) {
      this.syncHolders();
      return;
    }
    let lights = 0;
    for (const d of this.layout.drops) {
      const parts = this.templates.get(d.prop) ?? fallbackParts(this.scene, d.prop);
      const holder = new TransformNode(d.prop, this.scene);
      holder.position.set(d.x, d.y, d.z);
      holder.rotation.y = d.yaw;
      holder.scaling.setAll(d.scale);
      const instances: InstancedMesh[] = [];
      for (const part of parts) {
        const inst = part.mesh.createInstance(`${d.prop}_i`);
        inst.parent = holder;
        inst.position.copyFrom(part.p);
        inst.rotationQuaternion = part.q.clone();
        inst.scaling.copyFrom(part.s);
        inst.isPickable = false;
        instances.push(inst);
      }
      if (d.light && lights < 4) {
        const light = new PointLight(`flame${this.lights.length}`, new Vector3(0, d.prop === "chandelier" ? -0.2 : 1.55, 0), this.scene);
        light.parent = holder;
        light.diffuse = Color3.FromHexString("#ff8a3a");
        light.specular = light.diffuse.scale(0.4);
        light.intensity = 1.5;
        light.range = d.prop === "chandelier" ? 16 : 11;
        this.lights.push(light);
        lights++;
      }
      this.holders.push(holder);
      if (d.barrel) this.barrelHolders.push(holder);
      void instances;
    }
  }

  private syncHolders(): void {
    const drops = this.layout.drops;
    for (let i = 0; i < this.holders.length && i < drops.length; i++) {
      const d = drops[i]!;
      const h = this.holders[i]!;
      h.position.set(d.x, d.y, d.z);
      h.rotation.y = d.yaw;
      h.scaling.setAll(d.scale);
      h.setEnabled(true);
    }
    this.barrelHolders.length = 0;
    for (let i = 0; i < drops.length && i < this.holders.length; i++) {
      if (drops[i]!.barrel) this.barrelHolders.push(this.holders[i]!);
    }
  }
}
