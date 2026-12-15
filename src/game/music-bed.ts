/** Combat-music policy. WebAudio playback lives in audio.ts; this is the decision math. */

export type MusicLayer = "drone" | "groove" | "peak";

/** Crossfade between stems. Never a hard cut. */
export const MUSIC_CROSSFADE = 3.5;
/** Rolling window for the intensity average. */
export const MUSIC_WINDOW = 10;
/** Smoothed intensity must stay above the next threshold this long before climbing. */
export const MUSIC_UP_HOLD = 8;
/** Smoothed intensity must stay 20% under the current threshold this long before dropping. */
export const MUSIC_DOWN_HOLD = 15;
/** A stem stays up at least this long, unless a boss wave or the death screen overrides. */
export const MUSIC_MIN_PLAY = 45;

export const GROOVE_IN = 0.25;
export const PEAK_IN = 0.7;

export interface IntensitySample {
  t: number;
  v: number;
  dt: number;
}

export interface ThresholdHold {
  grooveAbove: number;
  peakAbove: number;
  grooveBelow: number;
  peakBelow: number;
}

export function freshHold(): ThresholdHold {
  return { grooveAbove: 0, peakAbove: 0, grooveBelow: 0, peakBelow: 0 };
}

/** Crowd, nearby bodies, and low health. Boss waves are an override, not part of this number. */
export function combatIntensity(alive: number, near: number, hp: number, maxHp: number): number {
  const crowd = Math.min(1, alive / 26);
  const close = Math.min(1, near / 6);
  const hurt = maxHp > 0 && hp / maxHp < 0.4 ? 0.28 : 0;
  return crowd * 0.5 + close * 0.38 + hurt;
}

/** Time-weighted mean of samples still inside the rolling window. Mutates `samples`. */
export function pushIntensity(samples: IntensitySample[], t: number, v: number, dt: number): number {
  if (dt > 0) samples.push({ t, v, dt });
  const cutoff = t - MUSIC_WINDOW;
  while (samples.length && samples[0]!.t < cutoff) samples.shift();
  let weight = 0;
  let sum = 0;
  for (const sample of samples) {
    sum += sample.v * sample.dt;
    weight += sample.dt;
  }
  return weight > 0 ? sum / weight : v;
}

export function trackThresholds(hold: ThresholdHold, smooth: number, dt: number): void {
  const grooveOut = GROOVE_IN * 0.8;
  const peakOut = PEAK_IN * 0.8;
  if (smooth >= GROOVE_IN) hold.grooveAbove += dt;
  else hold.grooveAbove = 0;
  if (smooth > PEAK_IN) hold.peakAbove += dt;
  else hold.peakAbove = 0;
  if (smooth < grooveOut) hold.grooveBelow += dt;
  else hold.grooveBelow = 0;
  if (smooth < peakOut) hold.peakBelow += dt;
  else hold.peakBelow = 0;
}

/**
 * Highest layer the smoothed intensity has earned.
 * Climb only after the destination threshold has held for MUSIC_UP_HOLD.
 * Drop only after the value has sat 20% under the current layer's threshold for MUSIC_DOWN_HOLD.
 */
export function desiredLayer(layer: MusicLayer, hold: ThresholdHold, smooth: number): MusicLayer {
  const peakReady = hold.peakAbove >= MUSIC_UP_HOLD;
  const grooveReady = hold.grooveAbove >= MUSIC_UP_HOLD;
  if (layer === "drone") {
    if (peakReady) return "peak";
    if (grooveReady) return "groove";
    return "drone";
  }
  if (layer === "groove") {
    if (peakReady) return "peak";
    if (hold.grooveBelow >= MUSIC_DOWN_HOLD) return "drone";
    return "groove";
  }
  if (hold.peakBelow >= MUSIC_DOWN_HOLD) {
    return smooth < GROOVE_IN * 0.8 ? "drone" : "groove";
  }
  return "peak";
}

/** Non-override switches wait out the minimum, then land on a phrase or loop boundary. */
export function canRetire(layerAge: number, atPhrase: boolean, hasStem: boolean): boolean {
  if (layerAge < MUSIC_MIN_PLAY) return false;
  if (!hasStem) return true;
  return atPhrase;
}

/** True within `slop` seconds of an 8-bar phrase or the stem's loop point. */
export function nearPhrase(elapsed: number, bar: number, loopDur: number, slop = 0.35): boolean {
  if (elapsed < 0) return false;
  const phrase = Math.max(8, bar * 8);
  const into = elapsed % phrase;
  if (into < slop || phrase - into < slop) return true;
  if (loopDur > 1) {
    const loop = elapsed % loopDur;
    if (loop < slop || loopDur - loop < slop) return true;
  }
  return false;
}
