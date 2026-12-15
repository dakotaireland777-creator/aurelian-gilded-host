import "@babylonjs/loaders/glTF";
import { Scene } from "@babylonjs/core/scene";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import { AssetContainer } from "@babylonjs/core/assetContainer";
import { Vector3, Quaternion, Matrix } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Skeleton } from "@babylonjs/core/Bones/skeleton";
import { Bone } from "@babylonjs/core/Bones/bone";
import { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { MultiMaterial } from "@babylonjs/core/Materials/multiMaterial";
import { Material } from "@babylonjs/core/Materials/material";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { ClassId, EnemyKind } from "./content";
import type { DeathEvt, Sim } from "./sim";

export interface CreditLine {
  name: string;
  author: string;
  license: string;
  url: string;
  failed: boolean;
}

const HF = "https://huggingface.co/datasets/codepawl/quaternius-glb/resolve/main/engine/";
const GH = "https://raw.githubusercontent.com/trebeljahr/quaternius-showcase/main/public/glb/";

interface ClipSet {
  idle: string[];
  walk?: string[];
  run: string[];
  shoot: string[];
  attack: string[];
  hit: string[];
  death: string[];
}

const MECH: ClipSet = {
  idle: ["Idle"],
  run: ["Run_Holding", "Run", "Walk_Holding", "Walk"],
  shoot: ["Shoot"],
  attack: ["SwordSlash", "Punch"],
  hit: ["HitRecieve_1", "HitRecieve_2"],
  death: ["Death"],
};

const CYBER: ClipSet = {
  idle: ["Idle_Gun_Pointing", "Idle_Neutral", "Idle"],
  run: ["Run", "Run_Shoot", "Walk"],
  shoot: ["Gun_Shoot", "Run_Shoot", "Idle_Gun_Shoot"],
  attack: ["Sword_Slash", "Punch_Right", "Punch_Left"],
  hit: ["HitRecieve", "HitRecieve_2"],
  death: ["Death"],
};

const LEELA: ClipSet = {
  idle: ["Idle"],
  run: ["Run_Tall", "Run", "Walk_Tall", "Walk"],
  shoot: ["Shoot"],
  attack: ["SwordSlash", "Punch"],
  hit: ["HitRecieve_1", "HitRecieve_2"],
  death: ["Death"],
};

interface PlayerSpec {
  id: ClassId;
  file: string;
  label: string;
  url: string;
  height: number;
  clips: ClipSet;
  weapon: "rifle" | "sniper";
  hand: string[];
}

interface ModelSpec {
  file: string;
  label: string;
  url: string;
  author: string;
  height: number;
  tint: string;
  eyes: string[];
  clips: ClipSet;
  prewarm: number;
}

const PLAYERS: PlayerSpec[] = [
  { id: "bulwark", file: "stan.glb", label: "Bulwark — Stan", url: HF + "animatedmech__Stan/animatedmech__Stan.glb", height: 2.2, clips: MECH, weapon: "rifle", hand: ["PalmI.R", "Hand.R", "LowerArm.R"] },
  { id: "assault", file: "character.glb", label: "Assault — Cyberpunk Character", url: GH + "cyberpunk_pack/Character.glb", height: 2.0, clips: CYBER, weapon: "rifle", hand: ["Hand.R", "Weapon", "LowerArm.R"] },
  { id: "heavy", file: "george.glb", label: "Heavy — George", url: HF + "animatedmech__George/animatedmech__George.glb", height: 2.5, clips: MECH, weapon: "rifle", hand: ["PalmI.R", "Hand.R", "LowerArm.R"] },
  { id: "sniper", file: "leela.glb", label: "Sniper — Leela", url: HF + "animatedmech__Leela/animatedmech__Leela.glb", height: 2.1, clips: LEELA, weapon: "sniper", hand: ["Chest", "LowerArm.R", "Hand.R"] },
];

const MODELS: Record<string, ModelSpec> = {
  spider: {
    file: "spider.glb",
    label: "Swarmer — Spider",
    url: HF + "easyenemy__Spider/easyenemy__Spider.glb",
    author: "Quaternius",
    height: 0.7,
    tint: "#2b1d1d",
    eyes: ["eye"],
    prewarm: 24,
    clips: { idle: ["Spider_Idle"], walk: ["Spider_Walk"], run: ["Spider_Walk"], shoot: [], attack: ["Spider_Attack"], hit: [], death: ["Spider_Death"] },
  },
  raptor: {
    file: "raptor.glb",
    label: "Runner — Velociraptor",
    url: HF + "animateddinosaurs__Velociraptor/animateddinosaurs__Velociraptor.glb",
    author: "Quaternius",
    height: 1.2,
    tint: "#2b1d1d",
    eyes: ["eye", "red", "lightyellow"],
    prewarm: 10,
    clips: { idle: ["Velociraptor_Idle"], walk: ["Velociraptor_Walk"], run: ["Velociraptor_Run"], shoot: [], attack: ["Velociraptor_Attack"], hit: [], death: ["Velociraptor_Death"] },
  },
  wasp: {
    file: "wasp.glb",
    label: "Spitter — Wasp",
    url: HF + "easyenemy__Wasp/easyenemy__Wasp.glb",
    author: "Quaternius",
    height: 1,
    tint: "#2b1d1d",
    eyes: ["eye", "orange"],
    prewarm: 3,
    clips: { idle: ["Wasp_Flying"], walk: ["Wasp_Flying"], run: ["Wasp_Flying"], shoot: [], attack: ["Wasp_Attack"], hit: [], death: ["Wasp_Death"] },
  },
  trex: {
    file: "trex.glb",
    label: "Brute — T-Rex",
    url: HF + "animateddinosaurs__Trex/animateddinosaurs__Trex.glb",
    author: "Quaternius",
    height: 3.2,
    tint: "#3a1010",
    eyes: ["eye", "red", "lightyellow"],
    prewarm: 3,
    clips: { idle: ["TRex_Idle"], walk: ["TRex_Walk"], run: ["TRex_Run"], shoot: [], attack: ["TRex_Attack"], hit: [], death: ["TRex_Death"] },
  },
  elite: {
    file: "elite.glb",
    label: "Elite — Enemy Large Gun",
    url: GH + "cyberpunk_pack/Enemy_Large_Gun.glb",
    author: "Quaternius",
    height: 2.6,
    tint: "#2b1d1d",
    eyes: ["eye"],
    prewarm: 2,
    clips: { idle: ["Idle"], walk: ["Walk"], run: ["Run"], shoot: ["Shoot"], attack: ["Shoot", "Attack"], hit: [], death: ["Death"] },
  },
  alien: {
    file: "alien.glb",
    label: "Priest — Alien",
    url: HF + "animatedalien__Alien_Helmet/animatedalien__Alien_Helmet.glb",
    author: "Quaternius",
    height: 2.8,
    tint: "#2b1d1d",
    eyes: ["eye", "eyes"],
    prewarm: 2,
    clips: { idle: ["Alien_Idle"], walk: ["Alien_Walk"], run: ["Alien_Run"], shoot: [], attack: ["Alien_Punch", "Alien_SwordSlash"], hit: [], death: ["Alien_Death"] },
  },
};

const KIND_MODEL: Record<EnemyKind, { model: string; hover: number; mul: number }> = {
  broodling: { model: "spider", hover: 0, mul: 1 },
  skitter: { model: "raptor", hover: 0, mul: 1 },
  burster: { model: "raptor", hover: 0, mul: 1.05 },
  spitter: { model: "wasp", hover: 0, mul: 1 },
  carapace: { model: "trex", hover: 0, mul: 1 },
  reaver: { model: "elite", hover: 0, mul: 1 },
  priest: { model: "alien", hover: 0, mul: 1 },
  maw: { model: "trex", hover: 0, mul: 4 },
};

const GUNS = [
  { file: "rifle.glb", label: "Rifle", url: HF + "animatedguns__Rifle/animatedguns__Rifle.glb" },
  { file: "sniper.glb", label: "Sniper Rifle", url: HF + "animatedguns__SniperRifle/animatedguns__SniperRifle.glb" },
];

const FX_CREDITS = [
  "spark_01.png",
  "flame_03.png",
  "smoke_05.png",
  "muzzle_01.png",
  "muzzle_03.png",
  "dirt_01.png",
  "dirt_02.png",
  "smoke_01.png",
  "scorch_01.png",
  "scorch_02.png",
];

type ClipKey = "idle" | "walk" | "run" | "shoot" | "attack" | "hit" | "death";

/** World speed at which the authored clip plays at rate 1. Split picks walk vs run. */
const GAIT: Record<string, { walk: number; run: number; split: number }> = {
  spider: { walk: 3.3, run: 3.3, split: 99 },
  raptor: { walk: 2.15, run: 4.6, split: 3.25 },
  wasp: { walk: 3.1, run: 3.1, split: 99 },
  trex: { walk: 1.85, run: 3.5, split: 2.7 },
  elite: { walk: 2.15, run: 4.3, split: 3.05 },
  alien: { walk: 2.05, run: 4.1, split: 3.05 },
};

function feetY(kind: EnemyKind, time: number, salt: number): number {
  if (kind === "spitter") return 1.05 + Math.sin(time * 3.4 + salt) * 0.2;
  return 0;
}

interface BakedPart {
  mesh: Mesh;
  p: Vector3;
  q: Quaternion;
  s: Vector3;
}

interface Actor {
  holder: TransformNode;
  groups: Partial<Record<ClipKey, AnimationGroup>>;
  clip: ClipKey | "";
  current: AnimationGroup | null;
  index: number;
  corpse: boolean;
  corpseT: number;
  model: string;
  eyed: boolean;
  lit: boolean;
  lastX: number;
  lastZ: number;
  lastT: number;
}

interface InstSlot {
  holder: TransformNode;
  parts: InstancedMesh[];
  alt: InstancedMesh[];
}

interface Pool {
  spec: ModelSpec;
  actors: Actor[];
  free: Actor[];
  baked: BakedPart[];
  bakedAlt: BakedPart[];
  instances: InstSlot[];
  instUsed: number;
  scaling: Vector3;
  position: Vector3;
  rotation: Quaternion;
  failed: boolean;
}

interface Marine {
  spec: PlayerSpec;
  root: TransformNode | null;
  groups: Partial<Record<ClipKey, AnimationGroup>>;
  skeletons: Skeleton[];
  meshes: Mesh[];
  failed: boolean;
}

function normKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function matchGroup(groups: AnimationGroup[], names: string[]): AnimationGroup | null {
  const keys = names.map(normKey);
  for (const key of keys) {
    const hit = groups.find((g) => {
      const raw = normKey(g.name).replace(/(spider|raptor|wasp|trex|elite|alien)[a-z0-9]{4}$/, "");
      return raw === key || raw.endsWith(key);
    });
    if (hit) return hit;
  }
  return null;
}

function solidMeshes(meshes: AbstractMesh[]): Mesh[] {
  const out: Mesh[] = [];
  for (const m of meshes) {
    if (m instanceof Mesh && m.getTotalVertices() > 0) out.push(m);
  }
  return out;
}

function isGrey(c: Color3): boolean {
  const max = Math.max(c.r, c.g, c.b);
  const min = Math.min(c.r, c.g, c.b);
  if (max < 0.09) return true;
  return max - min < 0.07;
}

function keepName(name: string): boolean {
  const n = name.toLowerCase();
  return n.includes("black") || n.includes("grey") || n.includes("gray") || n.includes("dark") || n.includes("lightwood") || n === "metal";
}

function eachPbr(meshes: AbstractMesh[], fn: (mat: PBRMaterial, verts: number) => void): void {
  const seen = new Set<PBRMaterial>();
  const visit = (mat: Material | null | undefined, verts: number) => {
    if (!mat || seen.has(mat as PBRMaterial)) return;
    if (mat instanceof MultiMaterial) return;
    if (!(mat instanceof PBRMaterial)) return;
    seen.add(mat);
    fn(mat, verts);
  };
  for (const mesh of meshes) {
    const mat = mesh.material;
    if (mat instanceof MultiMaterial && mesh.subMeshes?.length) {
      for (const sub of mesh.subMeshes) {
        visit(mat.subMaterials[sub.materialIndex], sub.verticesCount);
      }
      continue;
    }
    visit(mat, mesh.getTotalVertices());
  }
}

function paintAlbedo(mat: PBRMaterial, base: Color3, tint: Color3): void {
  if (mat.albedoTexture) base.multiplyToRef(tint, mat.albedoColor);
  else mat.albedoColor.copyFrom(tint);
}

const baseAlbedo = new WeakMap<PBRMaterial, Color3>();

function remember(mat: PBRMaterial): Color3 {
  let c = baseAlbedo.get(mat);
  if (!c) {
    c = mat.albedoColor.clone();
    baseAlbedo.set(mat, c);
  }
  return c;
}

function tintEnemy(meshes: AbstractMesh[], hex: string, eyes: string[]): void {
  const tint = Color3.FromHexString(hex);
  const eye = Color3.FromHexString("#ff1a1a");
  eachPbr(meshes, (mat, verts) => {
    const n = mat.name.toLowerCase();
    const base = remember(mat);
    const eyeLike = eyes.some((e) => n.includes(e));
    if (eyeLike && verts < 700) {
      paintAlbedo(mat, base, tint);
      mat.albedoColor.scaleToRef(0.45, mat.albedoColor);
      mat.emissiveColor = eye;
      mat.emissiveIntensity = 0.35;
      mat.roughness = 0.4;
      return;
    }
    if (keepName(n) || isGrey(base)) {
      mat.roughness = Math.max(mat.roughness ?? 0, 0.5);
      return;
    }
    paintAlbedo(mat, base, tint);
    mat.roughness = 0.55;
    mat.metallic = Math.min(mat.metallic ?? 0, 0.12);
  });
}

function tintPlayerMats(meshes: AbstractMesh[], plateHex: string, trimHex: string, goldEmissive: boolean): void {
  const plate = Color3.FromHexString(plateHex);
  const trim = Color3.FromHexString(trimHex);
  const weights = new Map<PBRMaterial, number>();
  eachPbr(meshes, (mat, verts) => {
    weights.set(mat, (weights.get(mat) ?? 0) + verts);
  });
  let main: PBRMaterial | null = null;
  let mainW = -1;
  const roles = new Map<PBRMaterial, "main" | "accent" | "eye" | "keep" | "open">();
  for (const mat of weights.keys()) {
    const n = mat.name.toLowerCase();
    const base = remember(mat);
    let role: "main" | "accent" | "eye" | "keep" | "open" = "open";
    if (n.includes("eye")) role = "eye";
    else if (n.includes("black") || n === "metal" || n.includes("lightwood")) role = "keep";
    else if (n.includes("grey") || n.includes("gray")) role = "main";
    else if (n.includes("accent") || n.includes("stripe") || n.includes("edge") || n.includes("blade")) role = "accent";
    else if (n.includes("main") || n.includes("base") || n.includes("scifi")) role = "main";
    else if (isGrey(base)) role = "keep";
    roles.set(mat, role);
    if (role === "main" && (weights.get(mat) ?? 0) > mainW) {
      main = mat;
      mainW = weights.get(mat) ?? 0;
    }
  }
  if (!main) {
    for (const [mat, w] of weights) {
      if (roles.get(mat) === "open" && w > mainW) {
        main = mat;
        mainW = w;
      }
    }
    if (main) roles.set(main, "main");
  }
  for (const [mat, role] of roles) {
    const base = remember(mat);
    if (role === "keep") continue;
    if (role === "eye") {
      mat.emissiveColor = Color3.FromHexString("#ffd36a");
      mat.emissiveIntensity = 0.45;
      continue;
    }
    if (role === "accent") {
      paintAlbedo(mat, base, trim);
      mat.metallic = 0.95;
      mat.roughness = 0.28;
      mat.emissiveColor = goldEmissive ? Color3.FromHexString("#3a2a00") : trim.scale(0.22);
      mat.emissiveIntensity = 1;
      continue;
    }
    if (role === "main" || role === "open") {
      paintAlbedo(mat, base, plate);
      mat.metallic = 0.35;
      mat.roughness = 0.48;
      mat.emissiveColor = plate.scale(0.18);
      mat.emissiveIntensity = 1;
    }
  }
}

function normalize(root: TransformNode, meshes: AbstractMesh[], height: number): void {
  const measure = () => {
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;
    root.computeWorldMatrix(true);
    for (const m of meshes) {
      if (m.getTotalVertices() <= 0) continue;
      m.refreshBoundingInfo(true, false);
      m.computeWorldMatrix(true);
      const bb = m.getBoundingInfo().boundingBox;
      minX = Math.min(minX, bb.minimumWorld.x);
      minY = Math.min(minY, bb.minimumWorld.y);
      minZ = Math.min(minZ, bb.minimumWorld.z);
      maxX = Math.max(maxX, bb.maximumWorld.x);
      maxY = Math.max(maxY, bb.maximumWorld.y);
      maxZ = Math.max(maxZ, bb.maximumWorld.z);
    }
    return { minX, minY, minZ, maxX, maxY, maxZ };
  };
  let box = measure();
  const h = Math.max(0.001, box.maxY - box.minY);
  const s = height / h;
  root.scaling.x *= s;
  root.scaling.y *= s;
  root.scaling.z *= s;
  box = measure();
  root.position.x -= (box.minX + box.maxX) * 0.5;
  root.position.y -= box.minY;
  root.position.z -= (box.minZ + box.maxZ) * 0.5;
  box = measure();
  if (Math.abs(box.minY) > 0.02) root.position.y -= box.minY;
}

function relTo(mesh: AbstractMesh, ancestor: TransformNode): { p: Vector3; q: Quaternion; s: Vector3 } {
  mesh.computeWorldMatrix(true);
  ancestor.computeWorldMatrix(true);
  const inv = ancestor.getWorldMatrix().clone();
  inv.invert();
  const rel = mesh.getWorldMatrix().multiply(inv);
  const s = new Vector3();
  const q = new Quaternion();
  const p = new Vector3();
  rel.decompose(s, q, p);
  return { p, q, s };
}

function poseAt(group: AnimationGroup | null, fraction: number): void {
  if (!group) return;
  // start() ignores a group that is already started, so a second pose would sample the first frame.
  group.stop();
  group.start(false, 1, group.from, group.to, false);
  const frame = group.from + (group.to - group.from) * fraction;
  group.goToFrame(frame);
  group.pause();
}

function bakeParts(scene: Scene, root: TransformNode, meshes: Mesh[]): BakedPart[] {
  const seen = new Set<Skeleton>();
  for (const mesh of meshes) {
    const sk = mesh.skeleton;
    if (!sk || seen.has(sk)) continue;
    seen.add(sk);
    // glTF clips write the linked nodes. prepare() copies those onto the bones.
    // Without a forced prepare, both impostor frames stay on the cached bind pose.
    sk._markAsDirty();
    sk.prepare(true);
  }
  const parts: BakedPart[] = [];
  for (const mesh of meshes) {
    const raw = mesh.getPositionData(true, true);
    if (!raw || raw.length < 3) continue;
    const positions = new Float32Array(raw);
    const baked = new Mesh(mesh.name + "_pose", scene);
    const vd = new VertexData();
    vd.positions = positions;
    const normals = mesh.getNormalsData(true, true);
    if (normals) vd.normals = new Float32Array(normals);
    const uvs = mesh.getVerticesData(VertexBuffer.UVKind);
    if (uvs) vd.uvs = new Float32Array(uvs);
    const indices = mesh.getIndices();
    if (indices) vd.indices = new Uint32Array(indices);
    vd.applyToMesh(baked);
    baked.material = mesh.material;
    baked.isPickable = false;
    baked.setEnabled(false);
    const xform = relTo(mesh, root);
    parts.push({ mesh: baked, ...xform });
  }
  return parts;
}

function packContainer(scene: Scene, result: Awaited<ReturnType<typeof SceneLoader.ImportMeshAsync>>): AssetContainer {
  const c = new AssetContainer(scene);
  for (const m of result.meshes) c.meshes.push(m);
  for (const t of result.transformNodes) c.transformNodes.push(t);
  for (const s of result.skeletons) c.skeletons.push(s);
  for (const g of result.animationGroups) c.animationGroups.push(g);
  for (const geo of result.geometries ?? []) c.geometries.push(geo);
  return c;
}

function findBone(skeletons: Skeleton[], names: string[]): Bone | null {
  const bones = skeletons.flatMap((sk) => sk.bones);
  for (const want of names) {
    const w = want.toLowerCase();
    const hit = bones.find((bone) => {
      const n = bone.name.toLowerCase();
      return n === w || n.endsWith(`.${w}`) || n.endsWith(`:${w}`);
    });
    if (hit) return hit;
  }
  return null;
}

function hideNode(node: TransformNode): void {
  node.setEnabled(false);
}

function showNode(node: TransformNode): void {
  node.setEnabled(true);
}

function fadeNode(node: TransformNode, v: number): void {
  for (const m of node.getChildMeshes(false)) m.visibility = v;
}

function buildFallback(scene: Scene, parent: TransformNode, tall: boolean): { root: TransformNode; hipL: TransformNode; hipR: TransformNode } {
  const root = new TransformNode("fallback", scene);
  root.parent = parent;
  const plate = new StandardMaterial("fbPlate", scene);
  plate.diffuseColor = Color3.FromHexString("#1b3f9a");
  plate.specularColor = new Color3(0.4, 0.35, 0.2);
  const trim = new StandardMaterial("fbTrim", scene);
  trim.diffuseColor = Color3.FromHexString("#d4a017");
  trim.emissiveColor = Color3.FromHexString("#3a2a00");
  const dark = new StandardMaterial("fbDark", scene);
  dark.diffuseColor = new Color3(0.08, 0.08, 0.1);
  const h = tall ? 1 : 1;
  const box = (name: string, w: number, hy: number, d: number, mat: StandardMaterial, x: number, y: number, z: number, p: TransformNode = root) => {
    const m = MeshBuilder.CreateBox(name, { width: w, height: hy, depth: d }, scene);
    m.parent = p;
    m.position.set(x, y, z);
    m.material = mat;
    m.isPickable = false;
    return m;
  };
  box("bootL", 0.22, 0.16, 0.36, dark, -0.16, 0.08, 0.04);
  box("bootR", 0.22, 0.16, 0.36, dark, 0.16, 0.08, 0.04);
  const hipL = new TransformNode("hipL", scene);
  const hipR = new TransformNode("hipR", scene);
  hipL.parent = root;
  hipR.parent = root;
  hipL.position.set(-0.16, 0.72 * h, 0);
  hipR.position.set(0.16, 0.72 * h, 0);
  box("legL", 0.22, 0.5, 0.26, plate, 0, -0.26, 0, hipL);
  box("legR", 0.22, 0.5, 0.26, plate, 0, -0.26, 0, hipR);
  box("torso", 0.62, 0.5, 0.36, plate, 0, 1.05, 0);
  box("chest", 0.36, 0.22, 0.08, trim, 0, 1.08, 0.2);
  box("pauldronL", 0.28, 0.16, 0.28, trim, -0.4, 1.28, 0);
  box("pauldronR", 0.28, 0.16, 0.28, trim, 0.4, 1.28, 0);
  box("head", 0.32, 0.3, 0.32, plate, 0, 1.52, 0.02);
  box("visor", 0.22, 0.06, 0.06, trim, 0, 1.5, 0.18);
  box("crest", 0.06, 0.22, 0.22, trim, 0, 1.74, -0.02);
  box("armL", 0.14, 0.42, 0.14, dark, -0.42, 1.0, 0.05);
  box("armR", 0.14, 0.42, 0.14, dark, 0.42, 1.0, 0.12);
  return { root, hipL, hipR };
}

function buildBugFallback(scene: Scene, parent: TransformNode): TransformNode {
  const root = new TransformNode("bugfb", scene);
  root.parent = parent;
  const chitin = new StandardMaterial("fbChitin", scene);
  chitin.diffuseColor = Color3.FromHexString("#2b1d1d");
  chitin.specularColor = new Color3(0.08, 0.05, 0.05);
  const eye = new StandardMaterial("fbEye", scene);
  eye.diffuseColor = Color3.FromHexString("#ff1a1a");
  eye.emissiveColor = Color3.FromHexString("#ff1a1a").scale(0.35);
  const body = MeshBuilder.CreateBox("thorax", { width: 0.7, height: 0.38, depth: 0.9 }, scene);
  body.parent = root;
  body.position.y = 0.42;
  body.material = chitin;
  body.isPickable = false;
  const head = MeshBuilder.CreateBox("head", { width: 0.36, height: 0.28, depth: 0.32 }, scene);
  head.parent = root;
  head.position.set(0, 0.5, 0.55);
  head.material = chitin;
  head.isPickable = false;
  const plate = MeshBuilder.CreateBox("plate", { width: 0.78, height: 0.1, depth: 0.7 }, scene);
  plate.parent = root;
  plate.position.y = 0.66;
  plate.material = chitin;
  plate.isPickable = false;
  for (const x of [-0.12, 0.12]) {
    const e = MeshBuilder.CreateSphere("eye", { diameter: 0.1, segments: 4 }, scene);
    e.parent = root;
    e.position.set(x, 0.56, 0.7);
    e.material = eye;
    e.isPickable = false;
  }
  for (let i = 0; i < 4; i++) {
    const leg = MeshBuilder.CreateBox("leg", { width: 0.08, height: 0.08, depth: 0.42 }, scene);
    leg.parent = root;
    leg.position.set(i < 2 ? -0.42 : 0.42, 0.28, -0.25 + (i % 2) * 0.35);
    leg.rotation.y = i < 2 ? 0.5 : -0.5;
    leg.material = chitin;
    leg.isPickable = false;
  }
  return root;
}

export class Roster {
  readonly pivot: TransformNode;
  private readonly scene: Scene;
  private readonly notify: () => void;
  private readonly credits: CreditLine[] = [];
  private disposed = false;
  private classId: ClassId = "bulwark";
  private plate = "#1b3f9a";
  private trim = "#d4a017";
  private marines = new Map<ClassId, Marine>();
  private pools = new Map<string, Pool>();
  private assigned = new Map<number, Actor>();
  private corpses: Actor[] = [];
  private fallback;
  private bugFallback: TransformNode | null = null;
  private readonly failedSlots: TransformNode[] = [];
  private failedUsed = 0;
  private guns = new Map<string, { root: TransformNode; groups: AnimationGroup[] }>();
  private activeGun: TransformNode | null = null;
  private bone: Bone | null = null;
  private marineClip: ClipKey | "" = "";
  private marineGroup: AnimationGroup | null = null;
  private hitLatch = false;
  private deadLatch = false;
  private shootHold = 0;
  private walk = 0;
  private timeScale = 1;
  private readonly muzzle = new Vector3(0, 1.3, 0.8);
  private ready = false;

  constructor(scene: Scene, notify: () => void) {
    this.scene = scene;
    this.notify = notify;
    this.pivot = new TransformNode("marine", scene);
    this.fallback = buildFallback(scene, this.pivot, false);
    for (const p of PLAYERS) {
      this.credits.push({ name: p.label, author: "Quaternius", license: "CC0", url: p.url, failed: false });
    }
    for (const g of GUNS) {
      this.credits.push({ name: g.label, author: "Quaternius", license: "CC0", url: g.url, failed: false });
    }
    for (const spec of Object.values(MODELS)) {
      this.credits.push({ name: spec.label, author: spec.author, license: "CC0", url: spec.url, failed: false });
    }
    const kp = "https://raw.githubusercontent.com/Calinou/kenney-particle-pack/master/addons/kenney_particle_pack/";
    for (const file of FX_CREDITS) {
      this.credits.push({ name: `Particle ${file}`, author: "Kenney", license: "CC0", url: kp + file, failed: false });
    }
    void this.boot();
  }

  creditLines(): CreditLine[] {
    return this.credits.map((c) => ({ ...c }));
  }

  isReady(): boolean {
    return this.ready;
  }

  markTextureFailures(urls: string[]): void {
    for (const url of urls) {
      const line = this.credits.find((c) => url.endsWith(c.url.slice(c.url.lastIndexOf("/") + 1)) || c.url.endsWith(url.slice(url.lastIndexOf("/") + 1)));
      if (line) line.failed = true;
      else this.credits.push({ name: url, author: "Kenney", license: "CC0", url, failed: true });
    }
  }

  marineMeshes(): Mesh[] {
    const marine = this.marines.get(this.classId);
    if (marine?.root?.isEnabled() && marine.meshes.length) return marine.meshes;
    return this.fallback.root.getChildMeshes(false).filter((m): m is Mesh => m instanceof Mesh);
  }

  setClass(id: ClassId): void {
    this.classId = id;
    this.marineClip = "";
    this.deadLatch = false;
    this.applyMarine();
  }

  setTint(plate: string, trim: string): void {
    this.plate = plate;
    this.trim = trim;
    const marine = this.marines.get(this.classId);
    if (marine) tintPlayerMats(marine.meshes, plate, trim, trim.toLowerCase() === "#d4a017");
  }

  muzzleWorld(): Vector3 {
    return this.muzzle;
  }

  noteDeath(d: DeathEvt): void {
    if (this.corpses.length >= 8) return;
    const model = KIND_MODEL[d.kind].model;
    let actor: Actor | null = null;
    for (const [idx, a] of this.assigned) {
      if (a.model !== model) continue;
      const dx = a.holder.position.x - d.x;
      const dz = a.holder.position.z - d.z;
      if (dx * dx + dz * dz < 1.2) {
        this.assigned.delete(idx);
        actor = a;
        break;
      }
    }
    if (!actor) {
      const pool = this.pools.get(model);
      actor = pool?.free.pop() ?? null;
    }
    if (!actor) return;
    const mul = KIND_MODEL[d.kind].mul;
    actor.holder.position.set(d.x, KIND_MODEL[d.kind].hover, d.z);
    actor.holder.rotation.y = d.yaw;
    actor.holder.scaling.setAll(mul);
    actor.corpse = true;
    actor.corpseT = 0;
    actor.index = -1;
    fadeNode(actor.holder, 1);
    showNode(actor.holder);
    this.play(actor, "death", false, 1);
    this.boostEyes(actor, KIND_MODEL[d.kind].mul >= 4);
    this.corpses.push(actor);
  }

  setTimeScale(scale: number): void {
    this.timeScale = scale;
    if (this.marineGroup) {
      const run = this.marineClip === "run" ? 1.05 : 1;
      this.marineGroup.speedRatio = run * scale;
    }
  }

  meshesNear(index: number): AbstractMesh[] {
    const actor = this.assigned.get(index);
    if (!actor) return [];
    return actor.holder.getChildMeshes(false);
  }

  clipSample(): { clip: string; playing: number; actors: number; pools: string } {
    let playing = 0;
    const clips: string[] = [];
    for (const actor of this.assigned.values()) {
      if (actor.current?.isPlaying) playing++;
      if (clips.length < 6 && actor.clip) clips.push(actor.clip);
    }
    const pools: string[] = [];
    for (const [k, p] of this.pools) pools.push(`${k}:${p.actors.length}/${p.free.length}${p.failed ? "!" : ""}`);
    return { clip: clips.join(","), playing, actors: this.assigned.size, pools: pools.join(" ") };
  }

  update(dt: number, sim: Sim, moving: boolean): void {
    this.pivot.position.set(sim.x, 0, sim.z);
    this.pivot.rotation.y = sim.yaw;
    this.shootHold = Math.max(0, this.shootHold - dt);
    if (sim.muzzleT > 0.02) this.shootHold = 0.28;
    this.animateMarine(sim, moving);
    this.followWeapon();
    if (this.fallback.root.isEnabled()) {
      this.walk += dt * (moving ? 8 : 0);
      const amt = moving ? 1 : 0;
      this.fallback.hipL.rotation.x = Math.sin(this.walk) * 0.7 * amt;
      this.fallback.hipR.rotation.x = Math.sin(this.walk + Math.PI) * 0.7 * amt;
    }
    if (!this.ready) {
      this.showBugFallback(sim);
      return;
    }
    if (this.bugFallback) this.bugFallback.setEnabled(false);
    this.syncEnemies(sim);
    this.tickCorpses(dt);
  }

  dispose(): void {
    this.disposed = true;
  }

  private async boot(): Promise<void> {
    await this.loadPlayers();
    await this.loadGuns();
    this.applyMarine();
    this.notify();
    for (const key of Object.keys(MODELS)) {
      if (this.disposed) return;
      await this.loadPool(key);
    }
    this.ready = true;
    this.notify();
  }

  private async loadPlayers(): Promise<void> {
    for (const spec of PLAYERS) {
      if (this.disposed) return;
      const marine: Marine = { spec, root: null, groups: {}, skeletons: [], meshes: [], failed: false };
      try {
        const result = await SceneLoader.ImportMeshAsync("", "/assets/models/", spec.file, this.scene);
        const root = (result.meshes.find((m) => m.name === "__root__") ?? result.transformNodes.find((t) => t.name === "__root__") ?? result.meshes[0]) as TransformNode;
        const meshes = solidMeshes(result.meshes);
        normalize(root, meshes, spec.height);
        root.parent = this.pivot;
        tintPlayerMats(meshes, this.plate, this.trim, true);
        for (const g of result.animationGroups) g.stop();
        marine.root = root;
        marine.skeletons = result.skeletons;
        marine.meshes = meshes;
        marine.groups = {
          idle: matchGroup(result.animationGroups, spec.clips.idle) ?? undefined,
          run: matchGroup(result.animationGroups, spec.clips.run) ?? undefined,
          shoot: matchGroup(result.animationGroups, spec.clips.shoot) ?? undefined,
          attack: matchGroup(result.animationGroups, spec.clips.attack) ?? undefined,
          hit: matchGroup(result.animationGroups, spec.clips.hit) ?? undefined,
          death: matchGroup(result.animationGroups, spec.clips.death) ?? undefined,
        };
        hideNode(root);
      } catch (err) {
        console.error("model failed", spec.url, err);
        marine.failed = true;
        const line = this.credits.find((c) => c.url === spec.url);
        if (line) line.failed = true;
      }
      this.marines.set(spec.id, marine);
    }
  }

  private async loadGuns(): Promise<void> {
    for (const spec of GUNS) {
      try {
        const result = await SceneLoader.ImportMeshAsync("", "/assets/models/", spec.file, this.scene);
        const root = (result.meshes.find((m) => m.name === "__root__") ?? result.meshes[0]) as TransformNode;
        const meshes = solidMeshes(result.meshes);
        normalize(root, meshes, spec.file.startsWith("sniper") ? 0.95 : 0.78);
        root.setEnabled(false);
        for (const g of result.animationGroups) g.stop();
        this.guns.set(spec.file, { root, groups: result.animationGroups });
      } catch (err) {
        console.error("model failed", spec.url, err);
        const line = this.credits.find((c) => c.url === spec.url);
        if (line) line.failed = true;
      }
    }
  }

  private async loadPool(key: string): Promise<void> {
    const spec = MODELS[key];
    if (!spec) return;
    const pool: Pool = {
      spec,
      actors: [],
      free: [],
      baked: [],
      bakedAlt: [],
      instances: [],
      instUsed: 0,
      scaling: new Vector3(1, 1, 1),
      position: Vector3.Zero(),
      rotation: Quaternion.Identity(),
      failed: false,
    };
    this.pools.set(key, pool);
    try {
      const result = await SceneLoader.ImportMeshAsync("", "/assets/models/", spec.file, this.scene);
      const root = (result.meshes.find((m) => m.name === "__root__") ?? result.transformNodes.find((t) => t.name === "__root__") ?? result.meshes[0]) as TransformNode;
      const meshes = solidMeshes(result.meshes);
      for (const g of result.animationGroups) g.stop();
      normalize(root, meshes, spec.height);
      tintEnemy(meshes, spec.tint, spec.eyes);
      const container = packContainer(this.scene, result);
      for (let i = 0; i < spec.prewarm; i++) {
        const actor = this.spawnActor(container, spec, key);
        if (actor) {
          pool.actors.push(actor);
          pool.free.push(actor);
        }
      }
      const idle = matchGroup(result.animationGroups, spec.clips.idle);
      poseAt(idle, 0.5);
      normalize(root, meshes, spec.height);
      const walk = matchGroup(result.animationGroups, spec.clips.walk ?? spec.clips.run);
      poseAt(walk, 0.18);
      pool.scaling.copyFrom(root.scaling);
      pool.position.copyFrom(root.position);
      pool.rotation = root.rotationQuaternion ? root.rotationQuaternion.clone() : Quaternion.FromEulerAngles(root.rotation.x, root.rotation.y, root.rotation.z);
      pool.baked = bakeParts(this.scene, root, meshes);
      poseAt(walk, 0.62);
      pool.bakedAlt = bakeParts(this.scene, root, meshes);
      for (const g of result.animationGroups) g.stop();
      hideNode(root);
    } catch (err) {
      console.error("model failed", spec.url, err);
      pool.failed = true;
      const line = this.credits.find((c) => c.url === spec.url);
      if (line) line.failed = true;
    }
  }

  private spawnActor(container: AssetContainer, spec: ModelSpec, model: string): Actor | null {
    let entries;
    try {
      entries = container.instantiateModelsToScene((name) => `${name}_${model}_${Math.random().toString(36).slice(2, 6)}`, false);
    } catch (err) {
      console.error("clone failed", spec.file, err);
      return null;
    }
    const holder = new TransformNode("actor", this.scene);
    for (const n of entries.rootNodes) {
      if (!n.parent) n.parent = holder;
    }
    for (const g of entries.animationGroups) g.stop();
    const groups: Actor["groups"] = {
      idle: matchGroup(entries.animationGroups, spec.clips.idle) ?? undefined,
      walk: matchGroup(entries.animationGroups, spec.clips.walk ?? spec.clips.run) ?? undefined,
      run: matchGroup(entries.animationGroups, spec.clips.run) ?? undefined,
      shoot: matchGroup(entries.animationGroups, spec.clips.shoot) ?? undefined,
      attack: matchGroup(entries.animationGroups, spec.clips.attack) ?? undefined,
      hit: matchGroup(entries.animationGroups, spec.clips.hit) ?? undefined,
      death: matchGroup(entries.animationGroups, spec.clips.death) ?? undefined,
    };
    holder.setEnabled(false);
    for (const m of holder.getChildMeshes(false)) m.isPickable = false;
    return { holder, groups, clip: "", current: null, index: -1, corpse: false, corpseT: 0, model, eyed: false, lit: false, lastX: 0, lastZ: 0, lastT: 0 };
  }

  private applyMarine(): void {
    for (const marine of this.marines.values()) {
      if (marine.root) hideNode(marine.root);
    }
    const marine = this.marines.get(this.classId);
    const gunFile = marine?.spec.weapon === "sniper" ? "sniper.glb" : "rifle.glb";
    for (const [file, gun] of this.guns) gun.root.setEnabled(file === gunFile && !!marine?.root);
    this.activeGun = this.guns.get(gunFile)?.root ?? null;
    if (!marine?.root || marine.failed) {
      showNode(this.fallback.root);
      this.bone = null;
      return;
    }
    hideNode(this.fallback.root);
    showNode(marine.root);
    tintPlayerMats(marine.meshes, this.plate, this.trim, this.trim.toLowerCase() === "#d4a017");
    this.bone = findBone(marine.skeletons, marine.spec.hand);
    this.marineClip = "";
  }

  private playMarine(key: ClipKey, loop: boolean): void {
    const marine = this.marines.get(this.classId);
    const group = marine?.groups[key] ?? marine?.groups.idle ?? null;
    if (!group) return;
    const rate = (key === "run" ? 1.05 : 1) * this.timeScale;
    if (this.marineClip === key && group.isPlaying) {
      group.speedRatio = rate;
      return;
    }
    this.marineGroup?.stop();
    group.start(loop, rate);
    this.marineGroup = group;
    this.marineClip = key;
  }

  private animateMarine(sim: Sim, moving: boolean): void {
    const marine = this.marines.get(this.classId);
    if (!marine?.root?.isEnabled()) return;
    if (sim.dead) {
      if (!this.deadLatch) {
        this.deadLatch = true;
        this.playMarine("death", false);
      }
      return;
    }
    this.deadLatch = false;
    if (sim.iframe > 0.1 && !this.hitLatch) {
      this.hitLatch = true;
      this.playMarine("hit", false);
      return;
    }
    if (sim.iframe <= 0.02) this.hitLatch = false;
    if (this.hitLatch && this.marineGroup?.isPlaying && this.marineClip === "hit") return;
    if (sim.swingT > 0.02) {
      this.playMarine("attack", false);
      return;
    }
    if (this.shootHold > 0) {
      this.playMarine("shoot", false);
      const gun = this.guns.get(marine.spec.weapon === "sniper" ? "sniper.glb" : "rifle.glb");
      const fire = gun ? matchGroup(gun.groups, ["FireWBullet", "Fire", "FireWOBullet"]) : null;
      if (fire && !fire.isPlaying) fire.start(false, 1.4);
      return;
    }
    this.playMarine(moving ? "run" : "idle", true);
  }

  private followWeapon(): void {
    const gun = this.activeGun;
    if (!gun || !gun.isEnabled()) {
      this.muzzle.set(this.pivot.position.x, 1.35, this.pivot.position.z);
      const forward = this.pivot.forward;
      this.muzzle.addInPlace(forward.scale(0.9));
      this.muzzle.y = 1.35;
      return;
    }
    if (this.bone) {
      gun.parent = null;
      const forward = this.pivot.getDirection(new Vector3(0, 0, 1));
      const origin = Vector3.TransformCoordinates(Vector3.Zero(), this.bone.getWorldMatrix());
      const pos = origin.add(forward.scale(0.15));
      pos.y = Math.max(0.85, origin.y);
      gun.position.copyFrom(pos);
      gun.rotationQuaternion = null;
      gun.lookAt(pos.add(forward.scale(4)));
    } else {
      gun.parent = this.pivot;
      gun.position.set(0.28, 1.25, 0.35);
      gun.rotationQuaternion = Quaternion.FromEulerAngles(0, 0, 0);
    }
    const tip = Vector3.TransformCoordinates(new Vector3(0, 0, 0.55), gun.getWorldMatrix());
    this.muzzle.copyFrom(tip);
  }

  private showBugFallback(sim: Sim): void {
    if (!this.bugFallback) {
      const holder = new TransformNode("bughold", this.scene);
      this.bugFallback = buildBugFallback(this.scene, holder);
      holder.setEnabled(false);
    }
    const holder = this.bugFallback.parent as TransformNode;
    let shown = false;
    for (const e of sim.enemies) {
      if (!e.alive) continue;
      holder.setEnabled(true);
      holder.position.set(e.x, feetY(e.kind, sim.time, 0), e.z);
      holder.rotation.y = e.yaw;
      holder.scaling.setAll(Math.max(0.6, e.r * 1.4) * KIND_MODEL[e.kind].mul);
      shown = true;
      break;
    }
    if (!shown) holder.setEnabled(false);
  }

  private syncEnemies(sim: Sim): void {
    this.failedUsed = 0;
    const ranked: { i: number; d: number }[] = [];
    const px = sim.x;
    const pz = sim.z;
    for (let i = 0; i < sim.enemies.length; i++) {
      const e = sim.enemies[i]!;
      if (!e.alive) continue;
      const dx = e.x - px;
      const dz = e.z - pz;
      ranked.push({ i, d: dx * dx + dz * dz });
    }
    ranked.sort((a, b) => a.d - b.d);
    const want = new Set<number>();
    for (let n = 0; n < ranked.length && want.size < 40; n++) want.add(ranked[n]!.i);

    for (const [idx, actor] of [...this.assigned]) {
      const e = sim.enemies[idx];
      if (!e?.alive || !want.has(idx)) {
        this.assigned.delete(idx);
        if (!actor.corpse) this.releaseActor(actor);
      }
    }
    for (const idx of want) {
      if (this.assigned.has(idx)) continue;
      const e = sim.enemies[idx]!;
      const model = KIND_MODEL[e.kind].model;
      const pool = this.pools.get(model);
      if (!pool || pool.failed) continue;
      const actor = pool.free.pop();
      if (!actor) continue;
      actor.index = idx;
      actor.corpse = false;
      actor.lastT = 0;
      this.assigned.set(idx, actor);
    }

    for (const pool of this.pools.values()) pool.instUsed = 0;
    for (const { i } of ranked) {
      if (want.has(i) && this.assigned.has(i)) continue;
      const e = sim.enemies[i]!;
      const info = KIND_MODEL[e.kind];
      const pool = this.pools.get(info.model);
      if (!pool || pool.failed || pool.baked.length === 0) {
        if (pool?.failed) this.showFailed(e, info);
        continue;
      }
      const slot = this.takeInstance(pool);
      slot.holder.position.set(e.x, feetY(e.kind, sim.time, i), e.z);
      slot.holder.rotation.y = e.yaw;
      slot.holder.scaling.setAll(info.mul * (1 + e.flash * 0.08));
      const stepping = e.stagger <= 0 && !e.glory && e.slamT <= 0 && slot.alt.length > 0;
      const pass = stepping && Math.sin(sim.time * Math.max(1.4, e.speed) * 2.4 + i) > 0;
      for (const m of slot.parts) m.setEnabled(!pass);
      for (const m of slot.alt) m.setEnabled(pass);
      showNode(slot.holder);
    }
    for (const pool of this.pools.values()) {
      for (let i = pool.instUsed; i < pool.instances.length; i++) hideNode(pool.instances[i]!.holder);
    }

    for (const [idx, actor] of this.assigned) {
      const e = sim.enemies[idx];
      if (!e?.alive) continue;
      const info = KIND_MODEL[e.kind];
      actor.holder.position.set(e.x, feetY(e.kind, sim.time, idx), e.z);
      actor.holder.rotation.y = e.yaw;
      actor.holder.scaling.setAll(info.mul * (1 + e.flash * 0.06));
      showNode(actor.holder);
      this.boostEyes(actor, info.mul >= 4);
      this.driveActor(actor, e, sim);
    }
    for (let i = this.failedUsed; i < this.failedSlots.length; i++) this.failedSlots[i]!.setEnabled(false);
  }

  private showFailed(e: Sim["enemies"][number], info: { hover: number; mul: number }): void {
    let holder = this.failedSlots[this.failedUsed];
    if (!holder) {
      holder = new TransformNode("failbug", this.scene);
      buildBugFallback(this.scene, holder);
      this.failedSlots.push(holder);
    }
    holder.setEnabled(true);
    holder.position.set(e.x, info.hover, e.z);
    holder.rotation.y = e.yaw;
    holder.scaling.setAll(Math.max(0.65, e.r) * info.mul);
    this.failedUsed++;
  }

  private boostEyes(actor: Actor, boss: boolean): void {
    if (!boss || actor.eyed) return;
    actor.eyed = true;
    for (const mesh of actor.holder.getChildMeshes(false)) {
      const mat = mesh.material;
      if (!(mat instanceof PBRMaterial)) continue;
      const n = mat.name.toLowerCase();
      if (!n.includes("eye") && !n.includes("red") && !n.includes("lightyellow")) continue;
      const clone = mat.clone(mat.name + "_maw");
      clone.emissiveColor = Color3.FromHexString("#ff1a1a");
      clone.emissiveIntensity = 1.6;
      mesh.material = clone;
    }
  }

  private paintFlash(actor: Actor, on: boolean): void {
    if (actor.lit === on) return;
    actor.lit = on;
    for (const mesh of actor.holder.getChildMeshes(false)) {
      const name = mesh.name.toLowerCase();
      if (name.includes("eye")) continue;
      const mat = mesh.material;
      if (!(mat instanceof PBRMaterial)) continue;
      const meta = (mesh.metadata ?? {}) as { flash?: PBRMaterial };
      let flash = meta.flash;
      if (!flash) {
        flash = mat.clone(mat.name + "@hit") ?? mat;
        mesh.metadata = { ...meta, flash };
        mesh.material = flash;
      }
      flash.emissiveColor = on ? Color3.White() : Color3.Black();
      flash.emissiveIntensity = on ? 1.35 : 0;
    }
  }

  private driveActor(actor: Actor, e: Sim["enemies"][number], sim: Sim): void {
    if (actor.corpse) return;
    this.paintFlash(actor, e.flash > 0.02);
    const d = Math.hypot(sim.x - e.x, sim.z - e.z);
    const span = Math.max(1 / 120, sim.time - actor.lastT);
    const vel = actor.lastT > 0 ? Math.hypot(e.x - actor.lastX, e.z - actor.lastZ) / span : e.speed;
    actor.lastX = e.x;
    actor.lastZ = e.z;
    actor.lastT = sim.time;
    if (e.glory || e.stagger > 0) {
      this.play(actor, "idle", true, 1);
      return;
    }
    if ((e.kind === "carapace" || e.kind === "maw") && e.slamT > 0.05) {
      this.play(actor, "attack", false, 1);
      return;
    }
    const striking =
      e.kind === "spitter"
        ? e.atkCd > 2.75 && d < 16
        : e.kind === "reaver"
          ? e.chargeT > 0
          : e.kind === "maw"
            ? e.atkCd > 2.15 && e.chargeT <= 0
            : false;
    if (striking) {
      this.play(actor, e.kind === "reaver" ? "shoot" : "attack", false, 1);
      return;
    }
    // A moving body keeps its gait. The bite only plays once they have planted.
    if (vel < 0.85 && d < e.r + 0.85 && e.kind !== "spitter") {
      this.play(actor, "attack", true, 1);
      return;
    }
    const spd = e.speed * (e.slow > 0 ? 0.62 : 1) * (e.kind === "maw" && e.chargeT > 0 ? 1.35 : 1);
    if (spd < 0.2 || vel < 0.2) {
      this.play(actor, "idle", true, 1);
      return;
    }
    const gait = GAIT[actor.model] ?? { walk: 2.4, run: 4, split: 3 };
    const useRun = (e.kind === "maw" && e.chargeT > 0) || spd >= gait.split;
    const ref = Math.max(0.4, useRun ? gait.run : gait.walk);
    const rate = Math.max(0.55, Math.min(1.8, spd / ref));
    this.play(actor, useRun ? "run" : "walk", true, rate);
  }

  private play(actor: Actor, key: ClipKey, loop: boolean, rate: number): void {
    const group = actor.groups[key] ?? actor.groups.run ?? actor.groups.walk ?? actor.groups.idle ?? null;
    if (!group) return;
    const resolved: ClipKey = actor.groups[key]
      ? key
      : actor.groups.run
        ? "run"
        : actor.groups.walk
          ? "walk"
          : "idle";
    const scaled = Math.max(0.05, rate) * this.timeScale;
    if (actor.clip === resolved && group.isPlaying) {
      group.speedRatio = scaled;
      return;
    }
    actor.current?.stop();
    group.start(loop, scaled);
    actor.current = group;
    actor.clip = resolved;
  }

  private releaseActor(actor: Actor): void {
    actor.current?.stop();
    actor.clip = "";
    actor.current = null;
    actor.index = -1;
    actor.corpse = false;
    actor.lastT = 0;
    fadeNode(actor.holder, 1);
    hideNode(actor.holder);
    this.pools.get(actor.model)?.free.push(actor);
  }

  private takeInstance(pool: Pool): InstSlot {
    let slot = pool.instances[pool.instUsed];
    if (!slot) {
      const holder = new TransformNode("inst", this.scene);
      const inner = new TransformNode("instIn", this.scene);
      inner.parent = holder;
      inner.scaling.copyFrom(pool.scaling);
      inner.position.copyFrom(pool.position);
      inner.rotationQuaternion = pool.rotation.clone();
      const parts: InstancedMesh[] = [];
      const alt: InstancedMesh[] = [];
      const make = (part: BakedPart, bucket: InstancedMesh[]) => {
        const inst = part.mesh.createInstance(part.mesh.name + "_i");
        inst.parent = inner;
        inst.position.copyFrom(part.p);
        inst.rotationQuaternion = part.q.clone();
        inst.scaling.copyFrom(part.s);
        inst.isPickable = false;
        bucket.push(inst);
      };
      for (const part of pool.baked) make(part, parts);
      for (const part of pool.bakedAlt) make(part, alt);
      slot = { holder, parts, alt };
      pool.instances.push(slot);
    }
    pool.instUsed++;
    return slot;
  }

  private tickCorpses(dt: number): void {
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const actor = this.corpses[i]!;
      actor.corpseT += dt;
      if (actor.corpseT > 6) {
        const k = Math.min(1, (actor.corpseT - 6) / 0.8);
        fadeNode(actor.holder, 1 - k);
      }
      if (actor.corpseT > 6.8) {
        this.corpses.splice(i, 1);
        this.releaseActor(actor);
      }
    }
  }
}
