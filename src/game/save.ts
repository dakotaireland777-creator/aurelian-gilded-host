import { CLASSES, type ClassId, type ColorId, classById } from "./content";

export interface SaveData {
  version: 1;
  marks: number;
  marksEarned: number;
  bestScore: number;
  unlocked: Record<ClassId, boolean>;
  purchased: Record<ClassId, string[]>;
  colors: Record<ClassId, ColorId>;
  lastClass: ClassId;
  hymnUrl: string;
  runs: number;
}

const KEY = "aurelian-gilded-host-v1";

export function defaultSave(): SaveData {
  return {
    version: 1,
    marks: 0,
    marksEarned: 0,
    bestScore: 0,
    unlocked: { bulwark: true, assault: false, heavy: false, sniper: false },
    purchased: { bulwark: [], assault: [], heavy: [], sniper: [] },
    colors: { bulwark: "aureate", assault: "aureate", heavy: "aureate", sniper: "aureate" },
    lastClass: "bulwark",
    hymnUrl: "",
    runs: 0,
  };
}

function merge(raw: Partial<SaveData> | null): SaveData {
  const base = defaultSave();
  if (!raw || raw.version !== 1) return base;
  return {
    ...base,
    ...raw,
    unlocked: { ...base.unlocked, ...raw.unlocked, bulwark: true },
    purchased: { ...base.purchased, ...raw.purchased },
    colors: { ...base.colors, ...raw.colors },
  };
}

export function loadSave(): SaveData {
  if (typeof window === "undefined") return defaultSave();
  try {
    const text = window.localStorage.getItem(KEY);
    if (!text) return defaultSave();
    return merge(JSON.parse(text) as Partial<SaveData>);
  } catch {
    return defaultSave();
  }
}

export function writeSave(save: SaveData): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(save));
}

export function refreshUnlocks(save: SaveData): SaveData {
  const unlocked = { ...save.unlocked, bulwark: true };
  if (save.runs >= 2 || save.marksEarned >= 1500) unlocked.assault = true;
  if (save.runs >= 4) unlocked.heavy = true;
  if (save.runs >= 6) unlocked.sniper = true;
  return { ...save, unlocked };
}

export function grantRun(save: SaveData, score: number, wave: number): { save: SaveData; earned: number } {
  const earned = Math.floor(score / 70) + wave * 3;
  let next: SaveData = {
    ...save,
    marks: save.marks + earned,
    marksEarned: save.marksEarned + earned,
    bestScore: Math.max(save.bestScore, score),
    runs: save.runs + 1,
  };
  next = refreshUnlocks(next);
  writeSave(next);
  return { save: next, earned };
}

export function noteBest(save: SaveData, score: number): SaveData {
  if (score <= save.bestScore) return save;
  const next = { ...save, bestScore: score };
  writeSave(next);
  return next;
}

export function buyUpgrade(save: SaveData, classId: ClassId, upgradeId: string): SaveData {
  const def = classById(classId);
  const up = def.upgrades.find((u) => u.id === upgradeId);
  if (!up) return save;
  if (!save.unlocked[classId]) return save;
  if (save.purchased[classId].includes(upgradeId)) return save;
  if (save.marks < up.cost) return save;
  const next: SaveData = {
    ...save,
    marks: save.marks - up.cost,
    purchased: {
      ...save.purchased,
      [classId]: [...save.purchased[classId], upgradeId],
    },
  };
  writeSave(next);
  return next;
}

export function setColor(save: SaveData, classId: ClassId, color: ColorId): SaveData {
  const next = { ...save, colors: { ...save.colors, [classId]: color }, lastClass: classId };
  writeSave(next);
  return next;
}

export function setLastClass(save: SaveData, classId: ClassId): SaveData {
  const next = { ...save, lastClass: classId };
  writeSave(next);
  return next;
}

export function setHymnUrl(save: SaveData, hymnUrl: string): SaveData {
  const next = { ...save, hymnUrl };
  writeSave(next);
  return next;
}
