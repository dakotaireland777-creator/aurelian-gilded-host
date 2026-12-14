import {
  ARENA_R,
  BOONS,
  ENEMIES,
  MAX_WEAPONS,
  PILLARS,
  WEAPON_MAX_LEVEL,
  WEAPONS,
  activeDogmaIds,
  classById,
  dogmaById,
  waveTitle,
  weaponById,
  xpFor,
  type CardOffer,
  type ClassId,
  type EnemyKind,
  type MetaUpgrade,
  type Rarity,
  type WeaponDef,
} from "./content";

export interface InputFrame {
  moveX: number;
  moveZ: number;
  aimX: number;
  aimZ: number;
  aimValid: boolean;
  fire: boolean;
  block: boolean;
  bash: boolean;
  banner: boolean;
  ult: boolean;
  oath: boolean;
}

export interface OwnedWeapon {
  id: string;
  level: number;
  cd: number;
  shots: number;
}

export interface Enemy {
  alive: boolean;
  kind: EnemyKind;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  r: number;
  speed: number;
  damage: number;
  score: number;
  xp: number;
  boss: boolean;
  flash: number;
  touchCd: number;
  atkCd: number;
  chargeT: number;
  chargeX: number;
  chargeZ: number;
  burn: number;
  slow: number;
}

export interface Bullet {
  alive: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  r: number;
  dmg: number;
  life: number;
  pierce: number;
  explode: number;
  homing: number;
  bounces: number;
  weapon: string;
  playerOwned: boolean;
  hit: number[];
  big: boolean;
}

export interface Gem {
  alive: boolean;
  x: number;
  z: number;
  v: number;
}

export interface Shock {
  alive: boolean;
  x: number;
  z: number;
  r: number;
  speed: number;
  width: number;
  dmg: number;
  maxR: number;
  hit: boolean;
  friendly: boolean;
}

export interface DeathEvt {
  x: number;
  z: number;
  yaw: number;
  kind: EnemyKind;
  big: boolean;
}
export interface HitEvt {
  x: number;
  z: number;
  kind: EnemyKind;
}
export interface BoomEvt {
  x: number;
  z: number;
  r: number;
  friendly: boolean;
}

export interface HudSnap {
  hp: number;
  maxHp: number;
  barrier: number;
  score: number;
  combo: number;
  wave: number;
  level: number;
  xp: number;
  xpNeed: number;
  weapons: { id: string; name: string; level: number; kind: string }[];
  dogmas: { id: string; name: string }[];
  cds: {
    bash: number;
    bashMax: number;
    banner: number;
    bannerMax: number;
    ult: number;
    ultMax: number;
    oath: number;
    oathMax: number;
  };
  blocking: boolean;
  bannerActive: boolean;
  ultActive: boolean;
  oathActive: boolean;
  oathName: string;
  announce: string;
  toast: string;
  lowHp: boolean;
  bossName: string;
  bossHp: number;
  bossMax: number;
  hint: boolean;
  running: boolean;
}

const MAX_E = 172;
const MAX_B = 180;
const MAX_EB = 56;
const MAX_G = 64;
const MAX_S = 8;

function clamp(n: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, n));
}

function len(x: number, z: number): number {
  return Math.hypot(x, z);
}

interface BarrelSpot {
  x: number;
  z: number;
  r: number;
}

const barrelSpots: BarrelSpot[] = [];
const barrelLive: boolean[] = [];

function pushOut(x: number, z: number, r: number): { x: number; z: number } {
  const circles: { x: number; z: number; r: number }[] = PILLARS;
  for (let i = 0; i < circles.length; i++) {
    const p = circles[i]!;
    const dx = x - p.x;
    const dz = z - p.z;
    const d = Math.hypot(dx, dz);
    const min = p.r + r;
    if (d < min && d > 0.0001) {
      const k = (min - d) / d;
      x += dx * k;
      z += dz * k;
    } else if (d <= 0.0001) {
      x += min;
    }
  }
  for (let i = 0; i < barrelSpots.length; i++) {
    if (!barrelLive[i]) continue;
    const p = barrelSpots[i]!;
    const dx = x - p.x;
    const dz = z - p.z;
    const d = Math.hypot(dx, dz);
    const min = p.r + r;
    if (d < min && d > 0.0001) {
      const k = (min - d) / d;
      x += dx * k;
      z += dz * k;
    } else if (d <= 0.0001) {
      x += min;
    }
  }
  const ad = Math.hypot(x, z);
  const limit = ARENA_R - r;
  if (ad > limit) {
    const k = limit / (ad || 1);
    x *= k;
    z *= k;
  }
  return { x, z };
}

export class Sim {
  classId: ClassId = "bulwark";
  running = false;
  dead = false;
  time = 0;
  wave = 1;
  score = 0;
  combo = 0;
  comboT = 0;
  level = 1;
  xp = 0;
  xpNeed = xpFor(1);
  offer: CardOffer[] | null = null;
  xpGate = 0;

  hp = 100;
  maxHp = 100;
  barrier = 0;
  armor = 0;
  speed = 6;
  dmgMul = 1;
  aspd = 1;
  crit = 0;
  critDmg = 1.75;
  lifesteal = 0;
  area = 1;
  cdr = 1;
  pickup = 3.2;
  xpMul = 1;
  regen = 0;
  thorns = 0;
  shieldDr = 0.5;
  projSpeedMul = 1;
  reflect = false;
  bashRadiusMul = 1;
  drStill = 0;
  execute = 0;
  chainChance = 0;
  burnDps = 0;
  healOnBlock = false;

  x = 0;
  z = 0;
  yaw = 0;
  r = 0.55;
  iframe = 1.2;
  blocking = false;
  swingT = 0;
  muzzleT = 0;
  sinceShot = 0;
  stillT = 0;
  ironMul = 1;
  frenzyT = 0;
  hitstop = 0;

  bashCd = 0;
  bashCdMax = 3.3;
  bashDmg = 24;
  bannerCd = 0;
  bannerCdMax = 13;
  bannerHeal = 8;
  bannerDur = 6;
  banner: { x: number; z: number; life: number; r: number } | null = null;
  ultCd = 0;
  ultCdMax = 38;
  ultT = 0;
  ultDur = 3.2;
  oathCd = 0;
  oathCdMax = 16;
  oathT = 0;
  oathDur = 5.5;
  oathName = "Bastion Vow";
  guardPulse = 0;

  weapons: OwnedWeapon[] = [];
  boons: Record<string, number> = {};
  dogmas: string[] = [];
  meta: MetaUpgrade = { id: "", name: "", desc: "", cost: 0 };

  enemies: Enemy[] = [];
  bullets: Bullet[] = [];
  ebullets: Bullet[] = [];
  gems: Gem[] = [];
  shocks: Shock[] = [];

  spawnQ: EnemyKind[] = [];
  spawnT = 1.4;
  calmT = 0;
  announce = "";
  announceT = 0;
  toast = "";
  toastT = 0;
  kills = 0;

  deaths: DeathEvt[] = [];
  hits: HitEvt[] = [];
  barrelHp: number[] = [];
  booms: BoomEvt[] = [];
  shake = 0;

  private bCursor = 0;
  private eCursor = 0;

  constructor() {
    this.alloc();
  }

  private alloc(): void {
    this.enemies = Array.from({ length: MAX_E }, () => this.blankEnemy());
    this.bullets = Array.from({ length: MAX_B }, () => this.blankBullet());
    this.ebullets = Array.from({ length: MAX_EB }, () => this.blankBullet());
    this.gems = Array.from({ length: MAX_G }, () => ({ alive: false, x: 0, z: 0, v: 3 }));
    this.shocks = Array.from({ length: MAX_S }, () => this.blankShock());
  }

  private blankEnemy(): Enemy {
    return {
      alive: false,
      kind: "skitter",
      x: 0,
      z: 0,
      yaw: 0,
      hp: 1,
      maxHp: 1,
      r: 0.5,
      speed: 3,
      damage: 5,
      score: 1,
      xp: 1,
      boss: false,
      flash: 0,
      touchCd: 0,
      atkCd: 1,
      chargeT: 0,
      chargeX: 0,
      chargeZ: 0,
      burn: 0,
      slow: 0,
    };
  }

  private blankBullet(): Bullet {
    return {
      alive: false,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      r: 0.18,
      dmg: 1,
      life: 1,
      pierce: 0,
      explode: 0,
      homing: 0,
      bounces: 0,
      weapon: "",
      playerOwned: true,
      hit: [],
      big: false,
    };
  }

  private blankShock(): Shock {
    return {
      alive: false,
      x: 0,
      z: 0,
      r: 0.4,
      speed: 14,
      width: 0.7,
      dmg: 10,
      maxR: 8,
      hit: false,
      friendly: true,
    };
  }

  start(classId: ClassId, purchased: string[]): void {
    this.alloc();
    this.classId = classId;
    this.running = true;
    this.dead = false;
    this.time = 0;
    this.wave = 1;
    this.score = 0;
    this.combo = 0;
    this.comboT = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNeed = xpFor(1);
    this.offer = null;
    this.x = 0;
    this.z = 0;
    this.yaw = Math.PI;
    this.iframe = 1.4;
    this.kills = 0;
    this.barrier = 0;
    this.frenzyT = 0;
    this.stillT = 0;
    this.sinceShot = 5;
    this.banner = null;
    this.ultT = 0;
    this.oathT = 0;
    this.bashCd = 0;
    this.bannerCd = 0;
    this.ultCd = 0;
    this.oathCd = 0;
    this.spawnQ = [];
    this.calmT = 0;
    this.boons = {};
    for (let i = 0; i < barrelSpots.length; i++) {
      this.barrelHp[i] = 22;
      barrelLive[i] = true;
    }
    const def = classById(classId);
    this.oathName = def.oathName;
    this.weapons = [
      { id: def.ranged, level: 1, cd: 0.2, shots: 0 },
      { id: def.melee, level: 1, cd: 0.15, shots: 0 },
    ];
    const meta: MetaUpgrade = { id: "sum", name: "", desc: "", cost: 0 };
    for (const id of purchased) {
      const up = def.upgrades.find((u) => u.id === id);
      if (!up) continue;
      meta.hp = (meta.hp ?? 0) + (up.hp ?? 0);
      meta.armor = (meta.armor ?? 0) + (up.armor ?? 0);
      meta.speed = (meta.speed ?? 0) + (up.speed ?? 0);
      meta.dmg = (meta.dmg ?? 0) + (up.dmg ?? 0);
      meta.aspd = (meta.aspd ?? 0) + (up.aspd ?? 0);
      meta.shield = (meta.shield ?? 0) + (up.shield ?? 0);
      meta.banner = (meta.banner ?? 0) + (up.banner ?? 0);
      meta.lifesteal = (meta.lifesteal ?? 0) + (up.lifesteal ?? 0);
      meta.dashCd = (meta.dashCd ?? 0) + (up.dashCd ?? 0);
      meta.bashRadius = (meta.bashRadius ?? 0) + (up.bashRadius ?? 0);
      meta.regen = (meta.regen ?? 0) + (up.regen ?? 0);
      meta.projSpeed = (meta.projSpeed ?? 0) + (up.projSpeed ?? 0);
      meta.crit = (meta.crit ?? 0) + (up.crit ?? 0);
      meta.oathCd = (meta.oathCd ?? 0) + (up.oathCd ?? 0);
      meta.expRadius = (meta.expRadius ?? 0) + (up.expRadius ?? 0);
      meta.drStill = (meta.drStill ?? 0) + (up.drStill ?? 0);
      if (up.reflect) meta.reflect = true;
    }
    this.meta = meta;
    this.recompute();
    this.hp = this.maxHp;
    this.queueWave(1);
    this.announce = waveTitle(1);
    this.announceT = 2.6;
    this.spawnT = 1.15;
  }

  private recompute(): void {
    const c = classById(this.classId);
    const b = this.boons;
    const m = this.meta;
    const frenzy = this.frenzyT > 0 ? 0.45 : 0;
    this.maxHp = c.hp + (m.hp ?? 0) + (b.vigor ?? 0) * 18;
    this.speed = c.speed * (1 + (m.speed ?? 0)) * (1 + (b.stride ?? 0) * 0.08);
    this.armor = c.armor + (m.armor ?? 0) + (b.carapace ?? 0) * 6;
    this.dmgMul = c.dmg * (1 + (m.dmg ?? 0)) * (1 + (b.hymn ?? 0) * 0.12);
    this.aspd = c.aspd * (1 + (m.aspd ?? 0)) * (1 + (b.tempo ?? 0) * 0.09) * (1 + frenzy);
    this.crit = (m.crit ?? 0) + (b.crit ?? 0) * 0.06;
    this.critDmg = 1.7 + (b.crit ?? 0) * 0.08;
    let leech = (m.lifesteal ?? 0) + (b.leech ?? 0) * 0.04;
    if (this.classId === "assault" && this.oathT > 0) leech += 0.28;
    this.lifesteal = leech;
    this.area = (1 + (b.expanse ?? 0) * 0.14) * (1 + (m.expRadius ?? 0));
    this.cdr = 1 - Math.min(0.5, (b.haste ?? 0) * 0.08);
    this.pickup = 3.15 * (1 + (b.magnet ?? 0) * 0.22);
    this.xpMul = 1 + (b.scripture ?? 0) * 0.12;
    this.regen = (m.regen ?? 0) + (b.regen ?? 0) * 0.55;
    this.shieldDr = clamp(c.shield + (m.shield ?? 0) + (b.aegis ?? 0) * 0.08, 0.2, 0.92);
    this.projSpeedMul = 1 + (m.projSpeed ?? 0);
    this.reflect = Boolean(m.reflect);
    this.bashRadiusMul = 1 + (m.bashRadius ?? 0);
    this.drStill = m.drStill ?? 0;
    this.execute = (b.execute ?? 0) * 0.1;
    this.chainChance = (b.chain ?? 0) * 0.14;
    this.burnDps = (b.burn ?? 0) * 3.2;
    this.healOnBlock = this.dogmas.includes("bulwark-canticle");
    const ids = this.weapons.map((w) => w.id);
    const prev = this.dogmas;
    this.dogmas = activeDogmaIds(ids, this.boons, this.classId);
    for (const id of this.dogmas) {
      if (!prev.includes(id)) {
        this.toast = dogmaById(id).name;
        this.toastT = 2.8;
      }
    }
    if (this.dogmas.includes("host-unbroken")) this.thorns = (b.thorns ?? 0) * 5 + 10;
    else this.thorns = (b.thorns ?? 0) * 5;

    this.bannerHeal = (8 + (m.banner ?? 0)) * (1 + (b.standard ?? 0) * 0.3);
    this.bannerDur = 6.2 * (1 + (b.standard ?? 0) * 0.2);
    this.bannerCdMax = 13 * this.cdr * (this.classId === "bulwark" ? 0.88 : 1);
    const assault = this.classId === "assault" ? 8 : 0;
    this.bashDmg = (24 + assault) * (1 + (b.breach ?? 0) * 0.24) * this.dmgMul;
    this.bashCdMax = (this.classId === "assault" ? 2.45 : 3.25) * this.cdr * (1 - Math.min(0.45, m.dashCd ?? 0));
    this.ultDur = 3.15 + (b.last ?? 0) * 0.5 + (b.oath ?? 0) * 0;
    this.ultCdMax = 36 * this.cdr * (1 - Math.min(0.35, (b.last ?? 0) * 0.08));
    const oathBonus = 1 + (b.oath ?? 0) * 0.12;
    this.oathDur = 5.4 * oathBonus;
    this.oathCdMax = 16 * this.cdr * (1 - Math.min(0.4, m.oathCd ?? 0)) * (1 - Math.min(0.3, (b.oath ?? 0) * 0.07));
    if (this.hp > this.maxHp) this.hp = this.maxHp;
  }

  private queueWave(n: number): void {
    const count = Math.min(168, 30 + (n - 1) * 14);
    const q: EnemyKind[] = [];
    if (n % 5 === 0) {
      q.push("maw");
      const adds = Math.min(48, Math.floor(count * 0.45));
      for (let i = 0; i < adds; i++) q.push(i % 3 === 0 ? "skitter" : "broodling");
    } else {
      for (let i = 0; i < count; i++) q.push(this.rollKind(n));
      if (n >= 6) q.push("priest");
    }
    this.spawnQ = q;
    this.spawnT = 0.05;
  }

  private rollKind(wave: number): EnemyKind {
    const r = Math.random();
    if (wave >= 4 && r < 0.07) return "reaver";
    if (wave >= 3 && r < 0.16) return "burster";
    if (wave >= 2 && r < 0.3) return "spitter";
    if (wave >= 3 && r < 0.46) return "carapace";
    if (r < 0.74) return "broodling";
    return "skitter";
  }

  private scale(wave: number): number {
    return 1 + (wave - 1) * 0.17;
  }

  private aliveCount(): number {
    let n = 0;
    for (const e of this.enemies) if (e.alive) n++;
    return n;
  }

  private spawnOne(kind: EnemyKind): void {
    const slot = this.enemies.find((e) => !e.alive);
    if (!slot) return;
    const def = ENEMIES[kind];
    const hpMul = this.scale(this.wave) * (def.boss ? 1 + (this.wave / 5 - 1) * 0.35 : 1);
    const ang = Math.random() * Math.PI * 2;
    const dist = 17 + Math.random() * 8;
    let x = this.x + Math.sin(ang) * dist;
    let z = this.z + Math.cos(ang) * dist;
    const placed = pushOut(x, z, def.radius);
    x = placed.x;
    z = placed.z;
    if (Math.hypot(x - this.x, z - this.z) < 11) {
      const rim = Math.atan2(x - this.x, z - this.z) || ang;
      x = this.x + Math.sin(rim) * Math.min(ARENA_R - def.radius - 1, 24);
      z = this.z + Math.cos(rim) * Math.min(ARENA_R - def.radius - 1, 24);
      const again = pushOut(x, z, def.radius);
      x = again.x;
      z = again.z;
    }
    slot.alive = true;
    slot.kind = kind;
    slot.x = x;
    slot.z = z;
    slot.yaw = Math.atan2(this.x - x, this.z - z);
    slot.hp = def.hp * hpMul;
    slot.maxHp = slot.hp;
    slot.r = def.radius;
    slot.speed = def.speed * (1 + Math.min(0.4, (this.wave - 1) * 0.014));
    slot.damage = def.damage * (1 + (this.wave - 1) * 0.07);
    slot.score = def.score;
    slot.xp = def.xp;
    slot.boss = Boolean(def.boss);
    slot.flash = 0;
    slot.touchCd = 0.4;
    slot.atkCd = 0.8 + Math.random();
    slot.chargeT = 0;
    slot.burn = 0;
    slot.slow = 0;
  }

  step(dt: number, input: InputFrame): void {
    this.deaths.length = 0;
    this.hits.length = 0;
    this.booms.length = 0;
    this.shake = 0;
    if (!this.running || this.dead || this.offer) return;
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      return;
    }

    this.time += dt;
    this.sinceShot += dt;
    if (this.announceT > 0) this.announceT -= dt;
    if (this.toastT > 0) this.toastT -= dt;
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }
    if (this.iframe > 0) this.iframe -= dt;
    if (this.swingT > 0) this.swingT -= dt;
    if (this.muzzleT > 0) this.muzzleT -= dt;
    for (const w of this.weapons) w.cd = Math.max(0, w.cd - dt);
    if (this.frenzyT > 0) {
      this.frenzyT -= dt;
      if (this.frenzyT <= 0) this.recompute();
    }
    if (this.ultT > 0) this.ultT -= dt;
    if (this.oathT > 0) {
      this.oathT -= dt;
      if (this.oathT <= 0) this.recompute();
    }
    this.bashCd = Math.max(0, this.bashCd - dt);
    this.bannerCd = Math.max(0, this.bannerCd - dt);
    this.ultCd = Math.max(0, this.ultCd - dt);
    this.oathCd = Math.max(0, this.oathCd - dt);

    const moveLen = Math.hypot(input.moveX, input.moveZ);
    if (this.dogmas.includes("iron-canticle")) {
      if (moveLen < 0.12) this.stillT += dt;
      else this.stillT = Math.max(0, this.stillT - dt * 2);
      this.ironMul = 1 + Math.min(1, this.stillT / 1.15);
    } else this.ironMul = 1;

    this.blocking = input.block && this.ultT <= 0;
    let spd = this.speed;
    if (this.blocking) spd *= this.boons.aegis ? 0.72 : 0.58;
    if (this.classId === "heavy" && this.oathT > 0) spd *= 0.72;
    if (this.classId === "sniper" && this.oathT > 0) spd *= 0.86;

    this.x += input.moveX * spd * dt;
    this.z += input.moveZ * spd * dt;
    const pushed = pushOut(this.x, this.z, this.r);
    this.x = pushed.x;
    this.z = pushed.z;

    if (input.aimValid) {
      const dx = input.aimX - this.x;
      const dz = input.aimZ - this.z;
      if (dx * dx + dz * dz > 0.04) {
        const target = Math.atan2(dx, dz);
        let diff = target - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = 14 * dt;
        this.yaw += clamp(diff, -maxTurn, maxTurn);
      }
    }

    if (input.bash && this.bashCd <= 0) this.doBash();
    if (input.banner && this.bannerCd <= 0) this.plantBanner();
    if (input.ult && this.ultCd <= 0) this.castUlt();
    if (input.oath && this.oathCd <= 0) this.castOath();

    if (this.banner) {
      this.banner.life -= dt;
      const br = this.banner.r;
      if (Math.hypot(this.x - this.banner.x, this.z - this.banner.z) <= br) {
        this.heal(this.bannerHeal * dt);
      }
      const gospel = this.dogmas.includes("last-gospel") ? 2.3 : 1;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - this.banner.x, e.z - this.banner.z);
        if (d < br + e.r) {
          e.slow = 0.35;
          this.hurt(e, 7 * this.dmgMul * gospel * dt, { weapon: "banner", tick: true });
        }
      }
      if (this.banner.life <= 0) this.banner = null;
    }

    if (this.ultT > 0) {
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - this.x, e.z - this.z) < 3.4 * this.area) {
          this.hurt(e, 22 * this.dmgMul * dt, { weapon: "ult", tick: true });
        }
      }
    }

    if (this.blocking && this.boons.guard) {
      this.guardPulse -= dt;
      if (this.guardPulse <= 0) {
        this.guardPulse = 0.55;
        this.boom(this.x, this.z, 2.4 * this.area, 8 * this.dmgMul * (this.boons.guard ?? 1), true);
        this.spawnShock(this.x, this.z, 2.6 * this.area, 8 * this.dmgMul, true);
      }
    }

    if (this.healOnBlock && this.blocking) this.heal(5 * dt);
    this.heal(this.regen * dt);
    if (this.dogmas.includes("host-unbroken")) {
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - this.x, e.z - this.z) < 2.4) {
          this.hurt(e, 8 * dt, { weapon: "thorns", tick: true });
        }
      }
    }

    if (input.fire) this.attack();

    this.updateEnemies(dt);
    this.updateBullets(this.bullets, dt, true);
    this.updateBullets(this.ebullets, dt, false);
    this.updateGems(dt);
    this.updateShocks(dt);
    this.separate();
    this.updateSpawns(dt);

    if (this.hp <= 0 && this.ultT <= 0) {
      this.hp = 0;
      this.dead = true;
      this.running = false;
    }
  }

  private attack(): void {
    for (const w of this.weapons) {
      if (w.cd > 0) continue;
      const def = weaponById(w.id);
      if (def.kind === "melee") {
        if (!this.meleeThreat(def, w.level)) continue;
        this.swingMelee(def, w);
      } else {
        this.shoot(def, w);
      }
    }
  }

  private meleeThreat(def: WeaponDef, level: number): boolean {
    const range = def.range * this.area * (1 + (level - 1) * 0.03);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - this.x, e.z - this.z) <= range + e.r) return true;
    }
    return def.id === "crescent";
  }

  private shoot(def: WeaponDef, w: OwnedWeapon): void {
    const level = w.level;
    w.shots++;
    const cd = def.cooldown * (1 - Math.min(0.42, (level - 1) * 0.05)) / this.aspd;
    const oathAspd = this.classId === "assault" && this.oathT > 0 && def.kind === "melee" ? 0.65 : 1;
    const ultAspd = this.ultT > 0 ? 0.62 : 1;
    w.cd = cd * oathAspd * ultAspd * (this.classId === "sniper" && this.oathT > 0 ? 0.75 : 1);
    let pellets = def.pellets + Math.floor((level - 1) / 3) + (this.boons.volley ?? 0);
    if (def.id === "lance") pellets = 1;
    if (def.id === "mortar") pellets = 1 + Math.floor((this.boons.volley ?? 0) / 2);
    let dmg =
      def.damage *
      (1 + (level - 1) * 0.26) *
      this.dmgMul *
      this.ironMul *
      (this.ultT > 0 ? 1.22 : 1);
    let pierce = def.pierce + (this.boons.pierce ?? 0);
    let explode = def.explode * this.area * (1 + (level - 1) * 0.08);
    let big = false;
    if (this.classId === "sniper" && this.oathT > 0) {
      pierce += 8;
      dmg *= 1.35;
    }
    if (this.dogmas.includes("glass-saint") && this.sinceShot > 1.12 && def.id === "lance") {
      dmg *= 4;
      big = true;
      this.shake = Math.max(this.shake, 0.35);
    }
    this.sinceShot = 0;
    if (this.dogmas.includes("repeater-hymn") && def.id === "repeater" && w.shots % 10 === 0) {
      dmg *= 3.2;
      pierce += 6;
      big = true;
    }
    if (this.dogmas.includes("throne-meteor") && def.id === "mortar" && w.shots % 4 === 0) {
      explode *= 2.15;
      dmg *= 1.8;
      big = true;
    }
    if (this.dogmas.includes("procession") && def.id === "carbine") explode = Math.max(explode, 1.35 * this.area);
    const speed = def.speed * this.projSpeedMul * (1 + (level - 1) * 0.03);
    const base = this.yaw;
    const spread = def.spread * (def.id === "scatter" ? 1 : 0.85);
    for (let i = 0; i < pellets; i++) {
      const t = pellets === 1 ? 0 : (i / (pellets - 1)) * 2 - 1;
      const ang = base + t * spread * (pellets > 1 ? 1 : 0) + (def.id === "repeater" ? (Math.random() - 0.5) * 0.05 : 0);
      const bounce = this.dogmas.includes("scatter-consecration") && def.id === "scatter" ? 1 : 0;
      this.launchBullet(this.bullets, this.bCursorNext(), {
        x: this.x + Math.sin(this.yaw) * 0.7,
        z: this.z + Math.cos(this.yaw) * 0.7,
        vx: Math.sin(ang) * speed,
        vz: Math.cos(ang) * speed,
        r: big ? 0.34 : def.id === "mortar" ? 0.32 : 0.14,
        dmg,
        life: (def.range * (1 + (level - 1) * 0.04)) / Math.max(6, speed),
        pierce,
        explode,
        homing: def.homing,
        bounces: bounce,
        weapon: def.id,
        playerOwned: true,
        big,
      });
    }
    if (this.dogmas.includes("seraph-rain") && def.id === "darts") {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + this.time;
        this.launchBullet(this.bullets, this.bCursorNext(), {
          x: this.x + Math.sin(ang) * 3.2,
          z: this.z + Math.cos(ang) * 3.2,
          vx: Math.sin(ang + Math.PI) * 18,
          vz: Math.cos(ang + Math.PI) * 18,
          r: 0.12,
          dmg: dmg * 0.7,
          life: 0.45,
          pierce: 1,
          explode: 0,
          homing: 2,
          bounces: 0,
          weapon: "darts",
          playerOwned: true,
          big: false,
        });
      }
    }
    this.muzzleT = 0.06;
  }

  private bCursorNext(): number {
    const start = this.bCursor;
    for (let i = 0; i < this.bullets.length; i++) {
      const idx = (start + i) % this.bullets.length;
      if (!this.bullets[idx]!.alive) {
        this.bCursor = (idx + 1) % this.bullets.length;
        return idx;
      }
    }
    this.bCursor = (this.bCursor + 1) % this.bullets.length;
    return this.bCursor;
  }

  private launchBullet(pool: Bullet[], idx: number, src: Omit<Bullet, "alive" | "hit">): void {
    const b = pool[idx]!;
    b.alive = true;
    b.x = src.x;
    b.z = src.z;
    b.vx = src.vx;
    b.vz = src.vz;
    b.r = src.r;
    b.dmg = src.dmg;
    b.life = src.life;
    b.pierce = src.pierce;
    b.explode = src.explode;
    b.homing = src.homing;
    b.bounces = src.bounces;
    b.weapon = src.weapon;
    b.playerOwned = src.playerOwned;
    b.big = src.big;
    b.hit.length = 0;
  }

  private swingMelee(def: WeaponDef, w: OwnedWeapon): void {
    const level = w.level;
    const cd = (def.cooldown * (1 - Math.min(0.4, (level - 1) * 0.045))) / this.aspd;
    const oath = this.classId === "assault" && this.oathT > 0 ? 0.55 : 1;
    w.cd = cd * oath * (this.ultT > 0 ? 0.7 : 1);
    w.shots++;
    const range = def.range * this.area * (1 + (level - 1) * 0.035);
    const arc = def.arc >= 6 ? Math.PI * 2 : def.arc * (0.92 + this.area * 0.08);
    let dmg = def.damage * (1 + (level - 1) * 0.26) * this.dmgMul * this.ironMul * (this.ultT > 0 ? 1.2 : 1);
    if (this.classId === "assault" && this.oathT > 0) dmg *= 1.45;
    if (this.classId === "heavy" && this.oathT > 0) dmg *= 1.35;
    let hitAny = false;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i]!;
      if (!e.alive) continue;
      const dx = e.x - this.x;
      const dz = e.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d > range + e.r) continue;
      if (arc < 6) {
        const ang = Math.atan2(dx, dz);
        let diff = ang - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > arc * 0.5) continue;
      }
      hitAny = true;
      const killed = this.hurt(e, dmg, { weapon: def.id, melee: true });
      const nx = dx / (d || 1);
      const nz = dz / (d || 1);
      const kb = def.knock * (0.8 + level * 0.05);
      const pos = pushOut(e.x + nx * kb, e.z + nz * kb, e.r);
      e.x = pos.x;
      e.z = pos.z;
      if (this.dogmas.includes("crozius-eclipse") && def.id === "hourflail") {
        e.x -= nx * 0.85;
        e.z -= nz * 0.85;
      }
      if (killed && def.healOnKill) this.heal(def.healOnKill + level);
      if (this.dogmas.includes("ash-litany") && (def.id === "maul" || this.weapons.some((o) => o.id === "ashcannon"))) {
        this.boom(e.x, e.z, 1.7 * this.area, dmg * 0.45, true);
      }
    }
    for (let i = 0; i < barrelSpots.length; i++) {
      if (this.barrelHp[i]! <= 0) continue;
      const br = barrelSpots[i]!;
      const dx = br.x - this.x;
      const dz = br.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d > range + br.r) continue;
      if (arc < 6) {
        const ang = Math.atan2(dx, dz);
        let diff = ang - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > arc * 0.5) continue;
      }
      hitAny = true;
      this.crackBarrel(i, dmg);
    }
    if (def.id === "crescent" || (this.dogmas.includes("procession") && def.id === "halberd")) {
      const speed = def.id === "crescent" ? 24 : 28;
      this.launchBullet(this.bullets, this.bCursorNext(), {
        x: this.x + Math.sin(this.yaw) * 1.1,
        z: this.z + Math.cos(this.yaw) * 1.1,
        vx: Math.sin(this.yaw) * speed,
        vz: Math.cos(this.yaw) * speed,
        r: 0.28,
        dmg: dmg * (def.id === "crescent" ? 0.85 : 0.55),
        life: def.id === "crescent" ? 0.55 : 0.35,
        pierce: def.id === "crescent" ? 3 + (this.boons.pierce ?? 0) : 1,
        explode: 0,
        homing: 0,
        bounces: 0,
        weapon: def.id,
        playerOwned: true,
        big: false,
      });
    }
    if (hitAny && def.cooldown >= 0.7) this.hitstop = 0.035;
    this.swingT = 0.14;
    this.shake = Math.max(this.shake, hitAny ? 0.12 : 0.04);
  }

  private doBash(): void {
    this.bashCd = this.bashCdMax;
    const dist = this.classId === "assault" ? 8.2 : 6.4;
    const nx = Math.sin(this.yaw);
    const nz = Math.cos(this.yaw);
    const pos = pushOut(this.x + nx * dist, this.z + nz * dist, this.r);
    this.x = pos.x;
    this.z = pos.z;
    this.iframe = Math.max(this.iframe, 0.22);
    const radius = (this.classId === "assault" ? 2.5 : 2.15) * this.bashRadiusMul * this.area;
    this.boom(this.x, this.z, radius, this.bashDmg, true);
    this.spawnShock(this.x, this.z, radius + 0.4, this.bashDmg * 0.35, true);
    this.shake = Math.max(this.shake, 0.28);
    if (this.dogmas.includes("assault-eclipse")) {
      this.launchBullet(this.bullets, this.bCursorNext(), {
        x: this.x,
        z: this.z,
        vx: 0,
        vz: 0,
        r: 2.1 * this.area,
        dmg: this.bashDmg * 0.15,
        life: 1.1,
        pierce: 99,
        explode: 0,
        homing: 0,
        bounces: 0,
        weapon: "ghostflail",
        playerOwned: true,
        big: true,
      });
    }
    if (this.classId === "assault" && this.oathT > 0) this.bashCd = Math.min(this.bashCd, 0.35);
  }

  private plantBanner(): void {
    this.bannerCd = this.bannerCdMax;
    this.banner = {
      x: this.x,
      z: this.z,
      life: this.bannerDur,
      r: 4.6 * this.area,
    };
    this.announce = "Standard planted";
    this.announceT = Math.max(this.announceT, 1.1);
  }

  private castUlt(): void {
    this.ultCd = this.ultCdMax;
    this.ultT = this.ultDur;
    this.iframe = Math.max(this.iframe, this.ultDur);
    this.heal(this.maxHp * 0.28);
    this.shake = 0.45;
    this.spawnShock(this.x, this.z, 6.5, 18 * this.dmgMul, true);
    if (this.dogmas.includes("last-gospel")) this.plantBanner();
    this.toast = "Last Stand";
    this.toastT = 1.6;
  }

  private castOath(): void {
    this.oathCd = this.oathCdMax;
    this.oathT = this.oathDur;
    this.recompute();
    this.toast = this.oathName;
    this.toastT = 1.6;
    if (this.classId === "bulwark") this.barrier = Math.max(this.barrier, this.maxHp * 0.2);
    if (this.classId === "heavy") this.spawnShock(this.x, this.z, 4.2 * this.area, 20 * this.dmgMul, true);
  }

  private heal(amount: number): void {
    if (amount <= 0 || this.dead) return;
    const room = this.maxHp - this.hp;
    if (amount <= room) {
      this.hp += amount;
      return;
    }
    this.hp = this.maxHp;
    if (this.dogmas.includes("martyr-engine")) {
      this.barrier = Math.min(this.maxHp * 0.6, this.barrier + (amount - room));
    }
  }

  private hurt(
    e: Enemy,
    amount: number,
    opts: { weapon: string; melee?: boolean; tick?: boolean; noChain?: boolean; forceCrit?: boolean },
  ): boolean {
    if (!e.alive || amount <= 0) return false;
    let amt = amount;
    let crit = Boolean(opts.forceCrit);
    if (!opts.tick) {
      const wounded = e.hp / e.maxHp < 0.32;
      if (wounded) amt *= 1 + (this.boons.execute ?? 0) * 0.16;
      const critChance =
        this.crit + (this.classId === "sniper" && this.oathT > 0 ? 0.55 : 0) + (opts.forceCrit ? 1 : 0);
      if (Math.random() < critChance) {
        crit = true;
        amt *= this.critDmg;
      }
      const hm = this.weapons.find((w) => w.id === "headman");
      const execChance =
        this.execute + (opts.weapon === "headman" && hm ? 0.12 + hm.level * 0.02 : 0);
      if (!e.boss && e.hp / e.maxHp < 0.28 && Math.random() < execChance) amt = e.hp + 5;
    }
    e.hp -= amt;
    e.flash = 0.08;
    if (!opts.tick && this.lifesteal > 0) this.heal(amt * this.lifesteal);
    if (!opts.tick && this.burnDps > 0) e.burn = Math.max(e.burn, 2.4);
    if (!opts.tick && !opts.noChain && this.chainChance > 0 && Math.random() < this.chainChance) {
      this.chainFrom(e, amt * 0.55);
    }
    if (crit && !opts.tick && this.dogmas.includes("quiet-end") && !opts.noChain) {
      this.chainFrom(e, amt * 0.7, 2);
    }
    if (e.hp <= 0) {
      this.kill(e, opts.weapon);
      return true;
    }
    if (!opts.tick) this.hits.push({ x: e.x, z: e.z, kind: e.kind });
    return false;
  }

  private chainFrom(src: Enemy, dmg: number, n = 1): void {
    let left = n;
    let fromX = src.x;
    let fromZ = src.z;
    const used = new Set<Enemy>([src]);
    while (left > 0) {
      let best: Enemy | null = null;
      let bestD = 7.5;
      for (const e of this.enemies) {
        if (!e.alive || used.has(e)) continue;
        const d = Math.hypot(e.x - fromX, e.z - fromZ);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (!best) break;
      used.add(best);
      this.hurt(best, dmg, { weapon: "chain", noChain: true });
      fromX = best.x;
      fromZ = best.z;
      left--;
    }
  }

  private kill(e: Enemy, weapon: string): void {
    e.alive = false;
    e.hp = 0;
    this.kills++;
    this.combo++;
    this.comboT = 2.5;
    const gain = Math.floor(e.score * (1 + this.combo * 0.08) * (1 + this.wave * 0.015));
    this.score += gain;
    this.grantXp(e.xp);
    this.deaths.push({ x: e.x, z: e.z, yaw: e.yaw, kind: e.kind, big: e.boss || e.kind === "carapace" || e.kind === "reaver" });
    this.dropGem(e.x, e.z, e.xp);
    if (e.boss) this.dropGem(e.x + 0.6, e.z, e.xp);
    const pike = weapon === "pike";
    if (pike) this.heal(4);
    if (e.kind === "burster") this.enemyBoom(e.x, e.z, 2.5, e.damage);
    this.shake = Math.max(this.shake, e.boss ? 0.55 : 0.08);
    if (e.kind === "carapace" || e.boss) this.hitstop = e.boss ? 0.06 : 0.03;
  }

  private grantXp(amount: number): void {
    if (this.offer) {
      this.xp += amount * this.xpMul;
      return;
    }
    this.xp += amount * this.xpMul;
    if (this.xp >= this.xpNeed) this.openOffer();
  }

  private openOffer(): void {
    this.xpGate = this.xpNeed;
    this.offer = this.rollOffer();
  }

  choose(index: number): void {
    if (!this.offer) return;
    const card = this.offer[index];
    if (!card) return;
    if (card.kind === "weapon") {
      const owned = this.weapons.find((w) => w.id === card.ref);
      if (owned) owned.level = Math.min(WEAPON_MAX_LEVEL, owned.level + 1);
      else if (this.weapons.length < MAX_WEAPONS) this.weapons.push({ id: card.ref, level: 1, cd: 0.25, shots: 0 });
    } else {
      this.boons[card.ref] = (this.boons[card.ref] ?? 0) + 1;
    }
    this.xp -= this.xpGate;
    if (this.xp < 0) this.xp = 0;
    this.level++;
    this.xpNeed = xpFor(this.level);
    this.offer = null;
    this.recompute();
    if (this.xp >= this.xpNeed) this.openOffer();
  }

  private rollOffer(): CardOffer[] {
    type Cand = { card: CardOffer; w: number };
    const cands: Cand[] = [];
    for (const def of WEAPONS) {
      const owned = this.weapons.find((w) => w.id === def.id);
      if (!owned && this.weapons.length >= MAX_WEAPONS) continue;
      if (owned && owned.level >= WEAPON_MAX_LEVEL) continue;
      const level = owned ? owned.level + 1 : 1;
      const rarity: Rarity = !owned ? "rare" : level >= 5 ? "sacred" : "rare";
      const card: CardOffer = {
        title: owned ? `${def.name}` : def.name,
        detail: owned
          ? `${def.blurb} Rises to rank ${level}.`
          : `${def.blurb} A new arm of the Host.`,
        rarity,
        tag: owned ? `Rank ${level}` : def.kind === "melee" ? "Melee arm" : "Ranged arm",
        kind: "weapon",
        ref: def.id,
      };
      let weight = owned ? 2.2 : 3.4;
      if (this.completesDogma(card)) {
        card.rarity = "relic";
        card.detail = `${card.detail} A dogma stands ready.`;
        weight += 4;
      }
      cands.push({ card, w: weight });
    }
    for (const boon of BOONS) {
      const stacks = this.boons[boon.id] ?? 0;
      if (stacks >= boon.max) continue;
      const card: CardOffer = {
        title: boon.name,
        detail: boon.desc,
        rarity: stacks >= 4 ? "sacred" : "common",
        tag: `${stacks + 1}/${boon.max}`,
        kind: "boon",
        ref: boon.id,
      };
      let weight = 1.55;
      if (this.completesDogma(card)) {
        card.rarity = "relic";
        card.detail = `${boon.desc} This verse completes a dogma.`;
        weight += 4.5;
      }
      cands.push({ card, w: weight });
    }
    const picked: CardOffer[] = [];
    const pool = cands.slice();
    while (picked.length < 3 && pool.length) {
      let sum = 0;
      for (const c of pool) sum += c.w;
      let r = Math.random() * sum;
      let idx = 0;
      for (; idx < pool.length; idx++) {
        r -= pool[idx]!.w;
        if (r <= 0) break;
      }
      if (idx >= pool.length) idx = pool.length - 1;
      picked.push(pool[idx]!.card);
      pool.splice(idx, 1);
    }
    while (picked.length < 3) {
      picked.push({
        title: "Martyr's Lung",
        detail: "+18 maximum vigor",
        rarity: "common",
        tag: "Boon",
        kind: "boon",
        ref: "vigor",
      });
    }
    return picked;
  }

  private completesDogma(card: CardOffer): boolean {
    const ids = this.weapons.map((w) => w.id);
    const boons = { ...this.boons };
    if (card.kind === "weapon") {
      if (!ids.includes(card.ref)) ids.push(card.ref);
    } else boons[card.ref] = (boons[card.ref] ?? 0) + 1;
    const next = activeDogmaIds(ids, boons, this.classId);
    return next.some((id) => !this.dogmas.includes(id));
  }

  private dropGem(x: number, z: number, v: number): void {
    const g = this.gems.find((gem) => !gem.alive) ?? this.gems[0]!;
    g.alive = true;
    g.x = x + (Math.random() - 0.5) * 0.4;
    g.z = z + (Math.random() - 0.5) * 0.4;
    g.v = Math.max(2, v);
  }

  setBarrels(spots: BarrelSpot[]): void {
    barrelSpots.length = 0;
    barrelLive.length = 0;
    this.barrelHp = [];
    for (const s of spots) {
      barrelSpots.push({ x: s.x, z: s.z, r: s.r });
      barrelLive.push(true);
      this.barrelHp.push(22);
    }
  }

  private crackBarrel(i: number, dmg: number): void {
    if ((this.barrelHp[i] ?? 0) <= 0) return;
    this.barrelHp[i] = Math.max(0, this.barrelHp[i]! - dmg);
    if (this.barrelHp[i]! > 0) return;
    barrelLive[i] = false;
    const b = barrelSpots[i]!;
    this.boom(b.x, b.z, 2.6, 26 * this.dmgMul, true);
    this.shake = Math.max(this.shake, 0.22);
    for (let j = 0; j < barrelSpots.length; j++) {
      if (j === i || (this.barrelHp[j] ?? 0) <= 0) continue;
      const o = barrelSpots[j]!;
      if (Math.hypot(o.x - b.x, o.z - b.z) < 2.8) this.crackBarrel(j, 40);
    }
  }

  private boom(x: number, z: number, radius: number, dmg: number, friendly: boolean): void {
    this.booms.push({ x, z, r: radius, friendly });
    if (!friendly) {
      if (Math.hypot(this.x - x, this.z - z) < radius + this.r) this.takeHit(dmg, x, z);
      return;
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - x, e.z - z) <= radius + e.r) {
        this.hurt(e, dmg, { weapon: "blast" });
        const dx = e.x - x;
        const dz = e.z - z;
        const d = Math.hypot(dx, dz) || 1;
        const pos = pushOut(e.x + (dx / d) * 1.4, e.z + (dz / d) * 1.4, e.r);
        e.x = pos.x;
        e.z = pos.z;
      }
    }
  }

  private enemyBoom(x: number, z: number, radius: number, dmg: number): void {
    this.boom(x, z, radius, dmg, false);
    for (const e of this.enemies) {
      if (!e.alive || e.kind === "burster") continue;
      if (Math.hypot(e.x - x, e.z - z) < radius) this.hurt(e, dmg * 0.4, { weapon: "burst", tick: true });
    }
  }

  private spawnShock(x: number, z: number, maxR: number, dmg: number, friendly: boolean): void {
    const s = this.shocks.find((sh) => !sh.alive) ?? this.shocks[0]!;
    s.alive = true;
    s.x = x;
    s.z = z;
    s.r = 0.4;
    s.speed = 16;
    s.width = 0.65;
    s.dmg = dmg;
    s.maxR = maxR;
    s.hit = false;
    s.friendly = friendly;
  }

  private takeHit(raw: number, fromX: number, fromZ: number): void {
    if (this.iframe > 0 || this.ultT > 0 || this.dead) return;
    let armor = this.armor;
    if (this.drStill > 0 && this.stillT > 0.25) armor += this.armor * this.drStill * 4;
    if (this.classId === "bulwark" && this.oathT > 0) armor += 18;
    const reduction = armor / (armor + 48);
    let taken = raw * (1 - reduction);
    const dx = fromX - this.x;
    const dz = fromZ - this.z;
    const facing = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw);
    const inFront = facing > 0;
    if (this.blocking && inFront) taken *= 1 - this.shieldDr;
    if (this.barrier > 0) {
      const use = Math.min(this.barrier, taken);
      this.barrier -= use;
      taken -= use;
    }
    taken = Math.max(0, taken);
    if (taken < 0.5) {
      this.iframe = Math.max(this.iframe, 0.08);
      return;
    }
    this.hp -= taken;
    this.iframe = 0.16;
    this.shake = Math.max(this.shake, 0.22);
    if (this.thorns > 0) {
      let best: Enemy | null = null;
      let bestD = 2.2;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - fromX, e.z - fromZ);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (best) this.hurt(best, this.thorns, { weapon: "thorns", tick: true });
    }
  }

  private updateEnemies(dt: number): void {
    let priestAura = false;
    for (const e of this.enemies) {
      if (e.alive && e.kind === "priest") priestAura = true;
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.flash = Math.max(0, e.flash - dt);
      e.touchCd = Math.max(0, e.touchCd - dt);
      e.atkCd = Math.max(0, e.atkCd - dt);
      e.slow = Math.max(0, e.slow - dt);
      if (e.burn > 0) {
        e.burn -= dt;
        e.hp -= this.burnDps * dt;
        if (e.hp <= 0) this.kill(e, "burn");
        if (!e.alive) continue;
      }
      const dx = this.x - e.x;
      const dz = this.z - e.z;
      const d = Math.hypot(dx, dz) || 1;
      let spd = e.speed * (e.slow > 0 ? 0.62 : 1) * (priestAura && e.kind !== "priest" ? 1.18 : 1);
      e.yaw = Math.atan2(dx, dz);
      if (e.kind === "spitter") {
        if (d > 7.2) {
          e.x += (dx / d) * spd * dt;
          e.z += (dz / d) * spd * dt;
        } else if (d < 5.2) {
          e.x -= (dx / d) * spd * dt;
          e.z -= (dz / d) * spd * dt;
        }
        if (e.atkCd <= 0 && d < 16) {
          e.atkCd = Math.max(0.7, 1.45 - this.wave * 0.03);
          const sp = 12;
          const slot = this.ebullets.find((b) => !b.alive) ?? this.ebullets[this.eCursor++ % this.ebullets.length]!;
          this.launchBullet(this.ebullets, this.ebullets.indexOf(slot), {
            x: e.x,
            z: e.z,
            vx: (dx / d) * sp,
            vz: (dz / d) * sp,
            r: 0.28,
            dmg: e.damage,
            life: 2.1,
            pierce: 0,
            explode: 0,
            homing: 0.4,
            bounces: 0,
            weapon: "spit",
            playerOwned: false,
            big: false,
          });
        }
      } else if (e.kind === "reaver") {
        if (e.chargeT > 0) {
          e.chargeT -= dt;
          e.x += e.chargeX * dt;
          e.z += e.chargeZ * dt;
        } else {
          e.x += (dx / d) * spd * dt;
          e.z += (dz / d) * spd * dt;
          if (e.atkCd <= 0 && d < 13) {
            e.atkCd = 2.4;
            e.chargeT = 0.42;
            e.chargeX = (dx / d) * 16;
            e.chargeZ = (dz / d) * 16;
          }
        }
      } else if (e.kind === "maw") {
        e.x += (dx / d) * spd * dt;
        e.z += (dz / d) * spd * dt;
        if (e.atkCd <= 0) {
          e.atkCd = 2.7;
          this.spawnShock(e.x, e.z, 7.5, e.damage, false);
          if (this.aliveCount() < MAX_E - 2) {
            this.spawnOne("broodling");
            this.spawnOne("broodling");
          }
        }
      } else if (e.kind === "burster") {
        e.x += (dx / d) * spd * dt;
        e.z += (dz / d) * spd * dt;
        if (d < e.r + this.r + 0.45) {
          this.enemyBoom(e.x, e.z, 2.6, e.damage);
          e.alive = false;
          this.deaths.push({ x: e.x, z: e.z, yaw: e.yaw, kind: e.kind, big: true });
          this.score += e.score;
          this.grantXp(e.xp);
          continue;
        }
      } else {
        e.x += (dx / d) * spd * dt;
        e.z += (dz / d) * spd * dt;
      }
      const pos = pushOut(e.x, e.z, e.r);
      e.x = pos.x;
      e.z = pos.z;
      if (e.touchCd <= 0 && Math.hypot(e.x - this.x, e.z - this.z) < e.r + this.r + 0.05) {
        e.touchCd = e.boss ? 0.7 : 0.55;
        this.takeHit(e.damage, e.x, e.z);
      }
    }
  }

  private separate(): void {
    const cell = 2.4;
    const origin = ARENA_R + 2;
    const cols = 34;
    const buckets: number[][] = [];
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i]!;
      if (!a.alive) continue;
      const cx = Math.max(0, Math.min(cols - 1, ((a.x + origin) / cell) | 0));
      const cz = Math.max(0, Math.min(cols - 1, ((a.z + origin) / cell) | 0));
      const key = cz * cols + cx;
      (buckets[key] ??= []).push(i);
    }
    for (let i = 0; i < list.length; i++) {
      const a = list[i]!;
      if (!a.alive) continue;
      const cx = Math.max(0, Math.min(cols - 1, ((a.x + origin) / cell) | 0));
      const cz = Math.max(0, Math.min(cols - 1, ((a.z + origin) / cell) | 0));
      for (let oz = -1; oz <= 1; oz++) {
        const nz = cz + oz;
        if (nz < 0 || nz >= cols) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = cx + ox;
          if (nx < 0 || nx >= cols) continue;
          const bucket = buckets[nz * cols + nx];
          if (!bucket) continue;
          for (const j of bucket) {
            if (j <= i) continue;
            const b = list[j]!;
            if (!b.alive) continue;
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const min = a.r + b.r + 0.08;
            const d2 = dx * dx + dz * dz;
            if (d2 < min * min && d2 > 1e-8) {
              const d = Math.sqrt(d2);
              const k = ((min - d) / d) * 0.5;
              a.x -= dx * k;
              a.z -= dz * k;
              b.x += dx * k;
              b.z += dz * k;
            }
          }
        }
      }
    }
  }

  private updateBullets(pool: Bullet[], dt: number, playerOwned: boolean): void {
    for (const b of pool) {
      if (!b.alive) continue;
      if (b.weapon === "ghostflail") {
        b.life -= dt;
        b.x = this.x;
        b.z = this.z;
        if (b.life <= 0) {
          b.alive = false;
          continue;
        }
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i]!;
          if (!e.alive) continue;
          if (b.hit.includes(i)) continue;
          if (Math.hypot(e.x - b.x, e.z - b.z) < b.r + e.r) {
            b.hit.push(i);
            this.hurt(e, b.dmg, { weapon: "hourflail", melee: true });
          }
        }
        if (b.hit.length > 24) b.hit.splice(0, b.hit.length - 12);
        continue;
      }
      if (b.homing > 0 && playerOwned) {
        let best: Enemy | null = null;
        let bestD = 8;
        for (const e of this.enemies) {
          if (!e.alive) continue;
          const d = Math.hypot(e.x - b.x, e.z - b.z);
          if (d < bestD) {
            bestD = d;
            best = e;
          }
        }
        if (best) {
          const dx = best.x - b.x;
          const dz = best.z - b.z;
          const d = Math.hypot(dx, dz) || 1;
          const sp = Math.hypot(b.vx, b.vz) || 16;
          b.vx += (dx / d) * b.homing * 10 * dt;
          b.vz += (dz / d) * b.homing * 10 * dt;
          const n = Math.hypot(b.vx, b.vz) || 1;
          b.vx = (b.vx / n) * sp;
          b.vz = (b.vz / n) * sp;
        }
      } else if (!playerOwned && b.homing > 0) {
        const dx = this.x - b.x;
        const dz = this.z - b.z;
        const d = Math.hypot(dx, dz) || 1;
        const sp = Math.hypot(b.vx, b.vz) || 12;
        b.vx += (dx / d) * 4 * dt;
        b.vz += (dz / d) * 4 * dt;
        const n = Math.hypot(b.vx, b.vz) || 1;
        b.vx = (b.vx / n) * sp;
        b.vz = (b.vz / n) * sp;
      }
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.life -= dt;
      if (b.life <= 0 || Math.hypot(b.x, b.z) > ARENA_R + 2) {
        b.alive = false;
        continue;
      }
      let blockedPillar = false;
      for (const p of PILLARS) {
        if (Math.hypot(b.x - p.x, b.z - p.z) < p.r + b.r) {
          blockedPillar = true;
          break;
        }
      }
      if (blockedPillar && b.pierce <= 0) {
        if (b.explode > 0 && playerOwned) this.boom(b.x, b.z, b.explode, b.dmg * 0.85, true);
        b.alive = false;
        continue;
      }
      if (playerOwned) {
        let broke = false;
        for (let i = 0; i < barrelSpots.length; i++) {
          if ((this.barrelHp[i] ?? 0) <= 0) continue;
          const br = barrelSpots[i]!;
          if (Math.hypot(b.x - br.x, b.z - br.z) >= br.r + b.r) continue;
          this.crackBarrel(i, b.dmg);
          if (b.explode > 0) this.boom(b.x, b.z, b.explode, b.dmg * 0.45, true);
          if (b.pierce <= 0) b.alive = false;
          else b.pierce -= 1;
          broke = true;
          break;
        }
        if (broke) continue;
      }
      if (playerOwned) {
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i]!;
          if (!e.alive || b.hit.includes(i)) continue;
          if (Math.hypot(e.x - b.x, e.z - b.z) < e.r + b.r) {
            b.hit.push(i);
            this.hurt(e, b.dmg, { weapon: b.weapon });
            if (b.explode > 0) this.boom(b.x, b.z, b.explode, b.dmg * 0.75, true);
            if (this.dogmas.includes("censer-storm") && b.weapon === "censer" && b.bounces === 0) {
              for (let k = 0; k < 3; k++) {
                const ang = (k / 3) * Math.PI * 2;
                this.launchBullet(this.bullets, this.bCursorNext(), {
                  x: b.x,
                  z: b.z,
                  vx: Math.sin(ang) * 14,
                  vz: Math.cos(ang) * 14,
                  r: 0.12,
                  dmg: b.dmg * 0.45,
                  life: 0.6,
                  pierce: 0,
                  explode: 0,
                  homing: 5,
                  bounces: 1,
                  weapon: "censer",
                  playerOwned: true,
                  big: false,
                });
              }
            }
            if (b.pierce > 0) {
              b.pierce--;
            } else if (b.bounces > 0) {
              b.bounces--;
              b.vx = -b.vx + (Math.random() - 0.5) * 8;
              b.vz = -b.vz + (Math.random() - 0.5) * 8;
              b.hit.length = 0;
            } else {
              b.alive = false;
              break;
            }
          }
        }
      } else if (Math.hypot(this.x - b.x, this.z - b.z) < this.r + b.r) {
        const dx = b.x - this.x;
        const dz = b.z - this.z;
        const inFront = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw) > 0;
        if (this.blocking && inFront) {
          b.alive = false;
          if (this.reflect || this.classId === "bulwark") {
            this.launchBullet(this.bullets, this.bCursorNext(), {
              x: this.x + Math.sin(this.yaw),
              z: this.z + Math.cos(this.yaw),
              vx: Math.sin(this.yaw) * 22,
              vz: Math.cos(this.yaw) * 22,
              r: 0.22,
              dmg: b.dmg * this.dmgMul,
              life: 0.8,
              pierce: 1,
              explode: 0,
              homing: 0,
              bounces: 0,
              weapon: "reflect",
              playerOwned: true,
              big: false,
            });
          }
          this.shake = Math.max(this.shake, 0.08);
        } else {
          this.takeHit(b.dmg, b.x, b.z);
          b.alive = false;
        }
      }
    }
  }

  private updateGems(dt: number): void {
    for (const g of this.gems) {
      if (!g.alive) continue;
      const dx = this.x - g.x;
      const dz = this.z - g.z;
      const d = Math.hypot(dx, dz);
      if (d < this.pickup) {
        const sp = d < 1.4 ? 18 : 9;
        g.x += (dx / (d || 1)) * sp * dt;
        g.z += (dz / (d || 1)) * sp * dt;
      }
      if (d < this.r + 0.45) {
        g.alive = false;
        this.grantXp(g.v);
      }
    }
  }

  private updateShocks(dt: number): void {
    for (const s of this.shocks) {
      if (!s.alive) continue;
      s.r += s.speed * dt;
      if (s.friendly) {
        for (const e of this.enemies) {
          if (!e.alive) continue;
          const d = Math.hypot(e.x - s.x, e.z - s.z);
          if (Math.abs(d - s.r) < s.width + e.r) this.hurt(e, s.dmg * dt * 6, { weapon: "shock", tick: true });
        }
      } else if (!s.hit) {
        const d = Math.hypot(this.x - s.x, this.z - s.z);
        if (Math.abs(d - s.r) < s.width + this.r) {
          s.hit = true;
          this.takeHit(s.dmg, s.x, s.z);
        }
      }
      if (s.r > s.maxR) s.alive = false;
    }
  }

  private updateSpawns(dt: number): void {
    const alive = this.aliveCount();
    if (this.spawnQ.length > 0) {
      this.spawnT -= dt;
      const interval = Math.max(0.04, 0.14 - this.wave * 0.008);
      if (this.spawnT <= 0 && alive < MAX_E - 1) {
        this.spawnT = interval;
        const kind = this.spawnQ.shift();
        if (kind) this.spawnOne(kind);
      }
      return;
    }
    if (alive === 0 && !this.offer) {
      this.calmT += dt;
      if (this.calmT > 2.4) {
        this.calmT = 0;
        const bonus = this.wave * 40;
        this.score += bonus;
        this.heal(this.maxHp * 0.1);
        this.wave++;
        this.queueWave(this.wave);
        this.announce = waveTitle(this.wave);
        this.announceT = 2.5;
      } else if (this.announceT <= 0) {
        this.announce = "The plaza holds";
        this.announceT = 0.4;
      }
    } else this.calmT = 0;
  }

  snap(): HudSnap {
    let bossName = "";
    let bossHp = 0;
    let bossMax = 0;
    for (const e of this.enemies) {
      if (e.alive && e.boss) {
        bossName = "Mawcolossus";
        bossHp = e.hp;
        bossMax = e.maxHp;
      }
    }
    return {
      hp: this.hp,
      maxHp: this.maxHp,
      barrier: this.barrier,
      score: this.score,
      combo: this.combo,
      wave: this.wave,
      level: this.level,
      xp: this.xp,
      xpNeed: this.xpNeed,
      weapons: this.weapons.map((w) => {
        const d = weaponById(w.id);
        return { id: w.id, name: d.name, level: w.level, kind: d.kind };
      }),
      dogmas: this.dogmas.map((id) => {
        const d = dogmaById(id);
        return { id, name: d.name };
      }),
      cds: {
        bash: this.bashCd,
        bashMax: this.bashCdMax,
        banner: this.bannerCd,
        bannerMax: this.bannerCdMax,
        ult: this.ultCd,
        ultMax: this.ultCdMax,
        oath: this.oathCd,
        oathMax: this.oathCdMax,
      },
      blocking: this.blocking,
      bannerActive: Boolean(this.banner),
      ultActive: this.ultT > 0,
      oathActive: this.oathT > 0,
      oathName: this.oathName,
      announce: this.announceT > 0 ? this.announce : "",
      toast: this.toastT > 0 ? this.toast : "",
      lowHp: this.hp / this.maxHp < 0.32,
      bossName,
      bossHp,
      bossMax,
      hint: this.time < 10,
      running: this.running && !this.dead,
    };
  }

  /** Screen-relative step. +moveX is screen-left (+world X; camera sits on +Z). +moveZ is screen-down (+world Z). */
  debugMove(dt: number, moveX: number, moveZ: number): void {
    this.step(dt, {
      moveX,
      moveZ,
      aimX: this.x,
      aimZ: this.z - 2,
      aimValid: false,
      fire: false,
      block: false,
      bash: false,
      banner: false,
      ult: false,
      oath: false,
    });
  }
}
