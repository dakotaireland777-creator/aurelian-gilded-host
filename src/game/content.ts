export type ClassId = "bulwark" | "assault" | "heavy" | "sniper";
export type ColorId = "aureate" | "ash" | "voidvigil" | "blood" | "reliquary" | "martyr";
export type WeaponKind = "ranged" | "melee";
export type EnemyKind =
  | "broodling"
  | "skitter"
  | "carapace"
  | "spitter"
  | "burster"
  | "reaver"
  | "priest"
  | "maw";

export interface ArmorColor {
  id: ColorId;
  name: string;
  plate: string;
  trim: string;
  cloth: string;
  glow: string;
}

export const COLORS: ArmorColor[] = [
  { id: "aureate", name: "Aureate", plate: "#1b3f9a", trim: "#d4a017", cloth: "#101820", glow: "#ffd36a" },
  { id: "ash", name: "Ash Penitent", plate: "#b7b1a4", trim: "#1a1a1a", cloth: "#2a2420", glow: "#d9d2c5" },
  { id: "voidvigil", name: "Void Vigil", plate: "#8d93a0", trim: "#3a2158", cloth: "#120c18", glow: "#c4b0ea" },
  { id: "blood", name: "Blood Tithe", plate: "#8a3a32", trim: "#c6a15b", cloth: "#1a0c0a", glow: "#e07060" },
  { id: "reliquary", name: "Night Reliquary", plate: "#1c2228", trim: "#1f6e66", cloth: "#0a1010", glow: "#5ee0d0" },
  { id: "martyr", name: "Martyr Ivory", plate: "#e6dcc4", trim: "#8a6230", cloth: "#3a2a18", glow: "#fff4d4" },
];

export function colorById(id: ColorId): ArmorColor {
  return COLORS.find((c) => c.id === id) ?? COLORS[0]!;
}

export interface MetaUpgrade {
  id: string;
  name: string;
  desc: string;
  cost: number;
  hp?: number;
  armor?: number;
  speed?: number;
  dmg?: number;
  aspd?: number;
  shield?: number;
  banner?: number;
  reflect?: boolean;
  lifesteal?: number;
  dashCd?: number;
  bashRadius?: number;
  regen?: number;
  projSpeed?: number;
  crit?: number;
  oathCd?: number;
  expRadius?: number;
  drStill?: number;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  epithet: string;
  blurb: string;
  unlock: number;
  hp: number;
  speed: number;
  armor: number;
  shield: number;
  dmg: number;
  aspd: number;
  melee: string;
  ranged: string;
  oathName: string;
  oathDesc: string;
  upgrades: MetaUpgrade[];
}

export const CLASSES: ClassDef[] = [
  {
    id: "bulwark",
    name: "Bulwark",
    epithet: "The wall that prays",
    blurb: "Shield forward, standard planted. The line does not break.",
    unlock: 0,
    hp: 160,
    speed: 6.35,
    armor: 8,
    shield: 0.72,
    dmg: 1,
    aspd: 1,
    melee: "halberd",
    ranged: "carbine",
    oathName: "Bastion Vow",
    oathDesc: "Damage taken is halved, thorns wake, and the shield pulse never sleeps.",
    upgrades: [
      { id: "plating", name: "Aegis Plating", desc: "+24 maximum vigor", cost: 18, hp: 24 },
      { id: "resolve", name: "Gilded Resolve", desc: "+8 armor", cost: 28, armor: 8 },
      { id: "canticle", name: "Banner Canticle", desc: "The standard heals harder", cost: 36, banner: 6 },
      { id: "doctrine", name: "Shield Doctrine", desc: "Block harder and hurl shots back", cost: 48, shield: 0.1, reflect: true },
      { id: "march", name: "Host March", desc: "+8% stride", cost: 32, speed: 0.08 },
      { id: "reliquary", name: "Reliquary Bolts", desc: "+12% ranged wrath", cost: 44, dmg: 0.12 },
    ],
  },
  {
    id: "assault",
    name: "Assault",
    epithet: "A hymn with teeth",
    blurb: "Close the distance. Unmake whatever still moves.",
    unlock: 40,
    hp: 104,
    speed: 8.15,
    armor: 2,
    shield: 0.42,
    dmg: 1.06,
    aspd: 1.14,
    melee: "hourflail",
    ranged: "repeater",
    oathName: "Blade Litany",
    oathDesc: "Melee drinks life, swings blur, and the bash is born again.",
    upgrades: [
      { id: "coils", name: "Jump Coils", desc: "Bash cools faster", cost: 22, dashCd: 0.18 },
      { id: "razor", name: "Razor Litany", desc: "+15% wrath", cost: 34, dmg: 0.15 },
      { id: "tithe", name: "Blood Tithe", desc: "Wounds return as vigor", cost: 40, lifesteal: 0.04 },
      { id: "creed", name: "Swift Creed", desc: "+10% attack tempo", cost: 36, aspd: 0.1 },
      { id: "shock", name: "Shock Drop", desc: "Bash reaches farther", cost: 30, bashRadius: 0.25 },
      { id: "heart", name: "Second Heart", desc: "+18 vigor", cost: 26, hp: 18 },
    ],
  },
  {
    id: "heavy",
    name: "Heavy",
    epithet: "The anvil walks",
    blurb: "What the cannon does not end, the maul explains.",
    unlock: 90,
    hp: 210,
    speed: 5.05,
    armor: 12,
    shield: 0.55,
    dmg: 1.16,
    aspd: 0.86,
    melee: "maul",
    ranged: "ashcannon",
    oathName: "Anvil Hymn",
    oathDesc: "Planted feet. Every hit erupts. You become the siege.",
    upgrades: [
      { id: "slab", name: "Slab Plate", desc: "+36 vigor", cost: 24, hp: 36 },
      { id: "over", name: "Overpressure", desc: "Blasts bloom wider", cost: 42, expRadius: 0.16 },
      { id: "ammo", name: "Ammo Hymns", desc: "+12% attack tempo", cost: 38, aspd: 0.12 },
      { id: "unmoving", name: "Unmoving", desc: "Stillness is armor", cost: 34, drStill: 0.12 },
      { id: "siege", name: "Siege Rounds", desc: "+12% wrath", cost: 40, dmg: 0.12 },
      { id: "lung", name: "Iron Lung", desc: "Slow vigor returns", cost: 28, regen: 0.45 },
    ],
  },
  {
    id: "sniper",
    name: "Sniper",
    epithet: "Silence is a sacrament",
    blurb: "One shot, then the choir of the dead.",
    unlock: 160,
    hp: 86,
    speed: 7.35,
    armor: 1,
    shield: 0.34,
    dmg: 1.22,
    aspd: 0.96,
    melee: "throneblade",
    ranged: "lance",
    oathName: "Stillness",
    oathDesc: "Shots pierce the plaza. Crits become certain. The world holds its breath.",
    upgrades: [
      { id: "glass", name: "Long Glass", desc: "Bolts fly truer and farther", cost: 30, projSpeed: 0.22 },
      { id: "killing", name: "Killing Hymn", desc: "+8% crit verse", cost: 46, crit: 0.08 },
      { id: "ghost", name: "Ghost Step", desc: "+12% stride", cost: 28, speed: 0.12 },
      { id: "hollow", name: "Hollow Points", desc: "+14% wrath", cost: 42, dmg: 0.14 },
      { id: "quiet", name: "Quiet Oath", desc: "The oath returns sooner", cost: 36, oathCd: 0.18 },
      { id: "thin", name: "Thin Plate", desc: "+14 vigor", cost: 22, hp: 14 },
    ],
  },
];

export function classById(id: ClassId): ClassDef {
  return CLASSES.find((c) => c.id === id) ?? CLASSES[0]!;
}

export interface WeaponDef {
  id: string;
  name: string;
  kind: WeaponKind;
  blurb: string;
  damage: number;
  cooldown: number;
  range: number;
  speed: number;
  pellets: number;
  spread: number;
  pierce: number;
  explode: number;
  homing: number;
  arc: number;
  knock: number;
  healOnKill: number;
}

export const WEAPONS: WeaponDef[] = [
  { id: "carbine", name: "Aureate Carbine", kind: "ranged", blurb: "Steady gilded bolts.", damage: 10, cooldown: 0.28, range: 26, speed: 34, pellets: 1, spread: 0.02, pierce: 0, explode: 0, homing: 0, arc: 0, knock: 0.4, healOnKill: 0 },
  { id: "scatter", name: "Scatter Reliquary", kind: "ranged", blurb: "A prayer of pellets.", damage: 6, cooldown: 0.55, range: 12, speed: 28, pellets: 5, spread: 0.16, pierce: 0, explode: 0, homing: 0, arc: 0, knock: 0.8, healOnKill: 0 },
  { id: "lance", name: "Lance of the Quiet", kind: "ranged", blurb: "One line through the brood.", damage: 28, cooldown: 0.86, range: 42, speed: 52, pellets: 1, spread: 0, pierce: 4, explode: 0, homing: 0, arc: 0, knock: 1.2, healOnKill: 0 },
  { id: "censer", name: "Censer Volley", kind: "ranged", blurb: "Incense that hunts.", damage: 8, cooldown: 0.42, range: 22, speed: 16, pellets: 1, spread: 0.08, pierce: 0, explode: 0, homing: 6, arc: 0, knock: 0.2, healOnKill: 0 },
  { id: "ashcannon", name: "Ashcannon", kind: "ranged", blurb: "A mouth full of cinders.", damage: 16, cooldown: 0.72, range: 16, speed: 18, pellets: 1, spread: 0, pierce: 0, explode: 2.3, homing: 0, arc: 0, knock: 2.4, healOnKill: 0 },
  { id: "repeater", name: "Hymn Repeater", kind: "ranged", blurb: "The litany, spoken too fast.", damage: 5, cooldown: 0.09, range: 20, speed: 32, pellets: 1, spread: 0.05, pierce: 0, explode: 0, homing: 0, arc: 0, knock: 0.15, healOnKill: 0 },
  { id: "mortar", name: "Throne Mortar", kind: "ranged", blurb: "Heaven, delivered late.", damage: 22, cooldown: 1.02, range: 20, speed: 13, pellets: 1, spread: 0.04, pierce: 0, explode: 3.3, homing: 0, arc: 0, knock: 3, healOnKill: 0 },
  { id: "darts", name: "Seraph Darts", kind: "ranged", blurb: "Needles from a higher choir.", damage: 7, cooldown: 0.16, range: 24, speed: 42, pellets: 2, spread: 0.06, pierce: 1, explode: 0, homing: 0, arc: 0, knock: 0.2, healOnKill: 0 },
  { id: "halberd", name: "Gilded Halberd", kind: "melee", blurb: "A wide, consecrated arc.", damage: 18, cooldown: 0.48, range: 2.7, speed: 0, pellets: 1, spread: 0, pierce: 0, explode: 0, homing: 0, arc: 1.7, knock: 2.2, healOnKill: 0 },
  { id: "hourflail", name: "Hourflail", kind: "melee", blurb: "The hours spin. Everything near is late.", damage: 14, cooldown: 0.62, range: 2.45, speed: 0, pellets: 1, spread: 0, pierce: 0, explode: 0, homing: 0, arc: Math.PI * 2, knock: 1.4, healOnKill: 0 },
  { id: "throneblade", name: "Throneblade", kind: "melee", blurb: "Narrow. Certain. Unkind.", damage: 22, cooldown: 0.32, range: 2.25, speed: 0, pellets: 1, spread: 0, pierce: 0, explode: 0, homing: 0, arc: 0.65, knock: 0.8, healOnKill: 0 },
  { id: "maul", name: "Maul of Ash", kind: "melee", blurb: "The plaza learns your weight.", damage: 30, cooldown: 0.92, range: 2.9, speed: 0, pellets: 1, spread: 0, pierce: 0, explode: 0, homing: 0, arc: 1.25, knock: 4.5, healOnKill: 0 },
  { id: "claws", name: "Penitent Claws", kind: "melee", blurb: "Too close. Too many times.", damage: 8, cooldown: 0.2, range: 1.75, speed: 0, pellets: 1, spread: 0, pierce: 0, explode: 0, homing: 0, arc: 1.15, knock: 0.4, healOnKill: 0 },
  { id: "pike", name: "Banner-Pike", kind: "melee", blurb: "A thrust that keeps the standard fed.", damage: 16, cooldown: 0.42, range: 3.35, speed: 0, pellets: 1, spread: 0, pierce: 0, explode: 0, homing: 0, arc: 0.42, knock: 1.6, healOnKill: 4 },
  { id: "crescent", name: "Crescent Vow", kind: "melee", blurb: "A slash that leaves the hand.", damage: 15, cooldown: 0.52, range: 2.5, speed: 22, pellets: 1, spread: 0, pierce: 2, explode: 0, homing: 0, arc: 2.1, knock: 1.2, healOnKill: 0 },
  { id: "headman", name: "Headman's Mercy", kind: "melee", blurb: "The wounded are not spared.", damage: 40, cooldown: 1.05, range: 2.65, speed: 0, pellets: 1, spread: 0, pierce: 0, explode: 0, homing: 0, arc: 1.05, knock: 2, healOnKill: 0 },
];

export function weaponById(id: string): WeaponDef {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0]!;
}

export interface BoonDef {
  id: string;
  name: string;
  desc: string;
  max: number;
}

export const BOONS: BoonDef[] = [
  { id: "vigor", name: "Martyr's Lung", desc: "+18 maximum vigor", max: 8 },
  { id: "hymn", name: "War Hymn", desc: "+12% wrath", max: 10 },
  { id: "tempo", name: "Processional Tempo", desc: "+9% attack speed", max: 8 },
  { id: "stride", name: "Host Stride", desc: "+8% move speed", max: 6 },
  { id: "carapace", name: "Gilded Carapace", desc: "+6 armor", max: 8 },
  { id: "leech", name: "Ichor Tithe", desc: "+4% of harm returned as vigor", max: 6 },
  { id: "crit", name: "Killing Verse", desc: "+6% crit. Crits cut deeper.", max: 8 },
  { id: "volley", name: "Extra Relic", desc: "+1 projectile on ranged arms", max: 5 },
  { id: "pierce", name: "Sanctified Bore", desc: "+1 pierce", max: 5 },
  { id: "expanse", name: "Widened Creed", desc: "+14% area, arcs, and blasts", max: 6 },
  { id: "haste", name: "Shortened Rite", desc: "−8% ability cooldowns", max: 5 },
  { id: "magnet", name: "Reliquary Pull", desc: "+22% pickup reach", max: 5 },
  { id: "scripture", name: "Double Scripture", desc: "+12% experience", max: 5 },
  { id: "thorns", name: "Crown of Thorns", desc: "Attackers bleed for touching you", max: 5 },
  { id: "regen", name: "Canticle of Flesh", desc: "+0.55 vigor each second", max: 6 },
  { id: "aegis", name: "Deeper Aegis", desc: "The shield drinks more of each blow", max: 4 },
  { id: "standard", name: "Longer Standard", desc: "Banner heals harder and lingers", max: 5 },
  { id: "breach", name: "Shock Breach", desc: "Bash hits harder", max: 5 },
  { id: "last", name: "Unyielding", desc: "Last Stand lasts longer and returns sooner", max: 4 },
  { id: "oath", name: "Sworn Again", desc: "The class oath is stronger and cooler", max: 4 },
  { id: "execute", name: "Mercy Denied", desc: "Wounded brood die uglier", max: 5 },
  { id: "chain", name: "Echo Strike", desc: "Hits sometimes leap to another bug", max: 4 },
  { id: "burn", name: "Cleansing Ash", desc: "Hits leave burning ichor", max: 5 },
  { id: "guard", name: "Shield Gospel", desc: "Blocking pulses a ring of force", max: 3 },
];

export function boonById(id: string): BoonDef {
  return BOONS.find((b) => b.id === id) ?? BOONS[0]!;
}

export interface DogmaDef {
  id: string;
  name: string;
  desc: string;
  weapons?: string[];
  boons?: Record<string, number>;
  classId?: ClassId;
  anyWeapon?: string[];
}

export const DOGMAS: DogmaDef[] = [
  { id: "procession", name: "Gilded Procession", desc: "Carbine rounds burst. The halberd throws relic shards.", weapons: ["carbine", "halberd"] },
  { id: "censer-storm", name: "Censer Storm", desc: "Homing motes split when they kiss chitin.", weapons: ["censer"], boons: { expanse: 2 } },
  { id: "ash-litany", name: "Ash Litany", desc: "Maul and cannon share a mouth. Melee erupts.", weapons: ["ashcannon", "maul"] },
  { id: "quiet-end", name: "Quiet End", desc: "Lance crits chain through two nearby bugs.", weapons: ["lance"], boons: { crit: 2 } },
  { id: "host-unbroken", name: "Host Unbroken", desc: "A thorn-aura walks with the Bulwark.", classId: "bulwark", boons: { vigor: 2, carapace: 2 } },
  { id: "martyr-engine", name: "Martyr Engine", desc: "Overflow healing becomes a shell of light.", weapons: ["throneblade"], boons: { leech: 2 } },
  { id: "repeater-hymn", name: "Repeater Hymn", desc: "Every tenth hymn-round is a relic lance.", weapons: ["repeater"], boons: { tempo: 3 } },
  { id: "seraph-rain", name: "Seraph Rain", desc: "Darts fall in a ring around you.", weapons: ["darts"], boons: { volley: 2 } },
  { id: "crozius-eclipse", name: "Hour Eclipse", desc: "The flail drags the brood inward.", weapons: ["hourflail"], boons: { expanse: 2 } },
  { id: "last-gospel", name: "Last Gospel", desc: "The standard burns what it blesses.", boons: { standard: 2 } },
  { id: "scatter-consecration", name: "Scatter Consecration", desc: "Pellets bounce once and keep the faith.", weapons: ["scatter"], boons: { pierce: 1 } },
  { id: "throne-meteor", name: "Throne Meteor", desc: "Every fourth shell is a falling star.", weapons: ["mortar"], boons: { expanse: 1 } },
  { id: "penitent", name: "Penitent Harvest", desc: "Claws whip you into a frenzy.", weapons: ["claws"], boons: { leech: 1 } },
  { id: "glass-saint", name: "Glass Saint", desc: "A held breath turns the next lance into judgment.", classId: "sniper", weapons: ["lance"], boons: { crit: 3 } },
  { id: "iron-canticle", name: "Iron Canticle", desc: "Standing still charges the Heavy's wrath.", classId: "heavy", weapons: ["ashcannon"], boons: { carapace: 2 } },
  { id: "bulwark-canticle", name: "Shield Canticle", desc: "Blocking inside faith knits flesh.", classId: "bulwark", boons: { aegis: 1, standard: 1 } },
  { id: "assault-eclipse", name: "Assault Eclipse", desc: "Bash leaves a spinning hourflail ghost.", classId: "assault", weapons: ["hourflail"], boons: { breach: 1 } },
];

export function dogmaById(id: string): DogmaDef {
  return DOGMAS.find((d) => d.id === id) ?? DOGMAS[0]!;
}

export function activeDogmaIds(
  weaponIds: string[],
  boons: Record<string, number>,
  classId: ClassId,
): string[] {
  const out: string[] = [];
  for (const d of DOGMAS) {
    if (d.classId && d.classId !== classId) continue;
    if (d.weapons && !d.weapons.every((w) => weaponIds.includes(w))) continue;
    if (d.anyWeapon && !d.anyWeapon.some((w) => weaponIds.includes(w))) continue;
    if (d.boons) {
      let ok = true;
      for (const [k, n] of Object.entries(d.boons)) {
        if ((boons[k] ?? 0) < n) ok = false;
      }
      if (!ok) continue;
    }
    out.push(d.id);
  }
  return out;
}

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  score: number;
  xp: number;
  boss?: boolean;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  broodling: { kind: "broodling", name: "Broodling", hp: 8, speed: 6.1, damage: 5, radius: 0.34, score: 6, xp: 2 },
  skitter: { kind: "skitter", name: "Skitter", hp: 18, speed: 4.7, damage: 8, radius: 0.48, score: 12, xp: 3 },
  carapace: { kind: "carapace", name: "Carapace", hp: 58, speed: 3.15, damage: 14, radius: 1.15, score: 24, xp: 6 },
  spitter: { kind: "spitter", name: "Spitter", hp: 28, speed: 3.35, damage: 11, radius: 0.5, score: 18, xp: 5 },
  burster: { kind: "burster", name: "Burster", hp: 24, speed: 5.35, damage: 26, radius: 0.52, score: 16, xp: 5 },
  reaver: { kind: "reaver", name: "Reaver", hp: 74, speed: 4.2, damage: 16, radius: 0.95, score: 42, xp: 9 },
  priest: { kind: "priest", name: "Brood-Priest", hp: 96, speed: 2.55, damage: 10, radius: 0.85, score: 55, xp: 12 },
  maw: { kind: "maw", name: "Mawcolossus", hp: 980, speed: 2.15, damage: 22, radius: 3.2, score: 480, xp: 40, boss: true },
};

export const ARENA_R = 40;
export const PILLARS: { x: number; z: number; r: number }[] = [];
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2 + 0.2;
  PILLARS.push({ x: Math.cos(a) * 16.5, z: Math.sin(a) * 16.5, r: 1.15 });
}
for (let i = 0; i < 4; i++) {
  const a = (i / 4) * Math.PI * 2;
  PILLARS.push({ x: Math.cos(a) * 7.2, z: Math.sin(a) * 7.2, r: 0.9 });
}

/** Powder casks in the nave. Shot or cut, they burst. */
export const BARRELS: { x: number; z: number; r: number }[] = [
  { x: 3.5, z: 5.4, r: 0.52 },
  { x: -3.7, z: 4.5, r: 0.52 },
  { x: 4.3, z: -4.6, r: 0.52 },
  { x: -3.1, z: -5.1, r: 0.52 },
  { x: 9.4, z: 12.2, r: 0.58 },
  { x: -9.1, z: 11.2, r: 0.58 },
  { x: 10.4, z: -12.6, r: 0.58 },
  { x: -11.2, z: -10.2, r: 0.58 },
  { x: 14.2, z: 2.4, r: 0.55 },
  { x: -14.6, z: -1.6, r: 0.55 },
];

export const WAVE_NAMES = [
  "The First Stirring",
  "Chitin Rain",
  "Nave of Teeth",
  "Green Psalm",
  "The Maw Wakes",
  "Procession of Filth",
  "Unquiet Nave",
  "Spit and Scripture",
  "Reavers' Hour",
  "Second Maw",
  "Gutter Gospel",
  "Endless Verse",
];

export function waveTitle(n: number): string {
  const name = WAVE_NAMES[Math.min(n - 1, WAVE_NAMES.length - 1)] ?? "Endless Verse";
  return `Wave ${n} — ${name}`;
}

export function xpFor(level: number): number {
  return Math.floor(10 + level * 7 + Math.pow(level, 1.42) * 3);
}

export type Rarity = "common" | "rare" | "sacred" | "relic";

export interface CardOffer {
  title: string;
  detail: string;
  rarity: Rarity;
  tag: string;
  kind: "weapon" | "boon";
  ref: string;
}

export const MAX_WEAPONS = 6;
export const WEAPON_MAX_LEVEL = 8;
