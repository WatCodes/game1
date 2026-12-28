import type { CrewState, GameState, Id, Num } from './types';
import { CREW, MANAGERS, MANAGER_BY_ID, TAPS, type Rarity } from '../content/crew';
import { isUnlocked } from './unlocks';

/**
 * Tired cats, managers and the Catapult. Design: docs/CREW.md.
 *
 * Lines are addressed by SLOT (position in the era's source list), not source
 * id: every ascension replaces the sources, and managers should keep their
 * posts across it. This file must not import the economy — the economy reads it.
 */
export function defaultCrew(): CrewState {
  return {
    energy: {},
    nap: {},
    posts: {},
    roster: {},
    launches: CREW.START_LAUNCHES,
    refill: 0,
    launched: 0,
    pity: 0,
    wakes: 0,
    surgeIn: CREW.SURGE_EVERY_SECONDS,
  };
}

const slotsOf = (s: GameState): Id[] => Object.keys(s.sources);
export const slotOf = (s: GameState, sourceId: Id): number => slotsOf(s).indexOf(sourceId);
export const staminaFor = (slot: number): number =>
  CREW.STAMINA_SECONDS[Math.min(slot, CREW.STAMINA_SECONDS.length - 1)];
/** 0..1. Absent means rested. */
export const energyOf = (s: GameState, slot: number): number => s.crew.energy[slot] ?? 1;
export const isAsleep = (s: GameState, slot: number): boolean => energyOf(s, slot) <= 0;

export function managerBonus(s: GameState, id: Id): number {
  const m = MANAGER_BY_ID[id];
  const level = s.crew.roster[id] ?? 1;
  return m ? CREW.BONUS[m.rarity] * (1 + CREW.LEVEL_STEP * (level - 1)) : 0;
}

/** Managers working this line: its own, plus an Epic posted next door. */
export function managersOn(s: GameState, slot: number): Id[] {
  const out: Id[] = [];
  for (const d of [0, -1, 1]) {
    const id = s.crew.posts[slot + d];
    if (id && (d === 0 || MANAGER_BY_ID[id]?.rarity === 2)) out.push(id);
  }
  return out;
}

/** Seconds a cat on this line naps before being woken; Infinity = until tapped. */
export const wakeDelay = (s: GameState, slot: number): number =>
  Math.min(Infinity, ...managersOn(s, slot).map((id) => CREW.WAKE_DELAY[MANAGER_BY_ID[id].rarity]));

/** The line's output multiplier: 0 asleep, otherwise 1 + manager bonuses. */
export function crewMult(s: GameState, slot: number): number {
  if (isAsleep(s, slot)) return 0;
  return managersOn(s, slot).reduce((x, id) => x + managerBonus(s, id), 1);
}

export function tickCrew(s: GameState, dt: number): void {
  if (!isUnlocked(s, 'crew')) return;
  const c = s.crew;
  slotsOf(s).forEach((id, slot) => {
    if (s.sources[id].owned <= 0) {
      delete c.energy[slot];
      return;
    }
    if (!isAsleep(s, slot)) {
      c.energy[slot] = Math.max(0, energyOf(s, slot) - dt / staminaFor(slot));
      c.nap[slot] = 0;
    } else {
      c.nap[slot] = (c.nap[slot] ?? 0) + dt;
    }
    if (isAsleep(s, slot) && (c.nap[slot] ?? 0) >= wakeDelay(s, slot)) {
      c.energy[slot] = 1;
      c.nap[slot] = 0;
    }
  });
  const legend = Object.values(c.posts).some((id) => MANAGER_BY_ID[id]?.rarity === 3);
  if (legend && (c.surgeIn -= dt) <= 0) {
    c.surgeIn = CREW.SURGE_EVERY_SECONDS;
    s.boosts.surgeLeft = Math.max(s.boosts.surgeLeft, CREW.SURGE_SECONDS);
  }
  refillLaunches(s, dt);
}

export function refillLaunches(s: GameState, dt: number): void {
  const c = s.crew;
  if (!isUnlocked(s, 'crew') || c.launches >= CREW.LAUNCH_REFILL_MAX) {
    c.refill = 0;
    return;
  }
  c.refill += dt;
  while (c.refill >= CREW.LAUNCH_REFILL_SECONDS && c.launches < CREW.LAUNCH_REFILL_MAX) {
    c.refill -= CREW.LAUNCH_REFILL_SECONDS;
    c.launches += 1;
  }
  if (c.launches >= CREW.LAUNCH_REFILL_MAX) c.refill = 0;
}

/**
 * Tiring only happens while the player is there to do something about it. Away
 * time pays exactly what it did before this system existed, plus managers.
 */
export function restCrew(s: GameState): void {
  s.crew.energy = {};
  s.crew.nap = {};
}

export type WakeResult = 'woke' | 'pet' | null;
export function wakeCat(s: GameState, slot: number): WakeResult {
  const id = slotsOf(s)[slot];
  if (!id || s.sources[id].owned <= 0) return null;
  if (isAsleep(s, slot)) {
    s.crew.energy[slot] = 1;
    s.crew.nap[slot] = 0;
    s.crew.wakes += 1;
    return 'woke';
  }
  s.crew.energy[slot] = Math.min(1, energyOf(s, slot) + CREW.PET_ENERGY);
  return 'pet';
}

/** Post a manager on a line (moving it off any other), or clear it with null. */
export function postManager(s: GameState, slot: number, id: Id | null): boolean {
  if (slot < 0 || slot >= slotsOf(s).length) return false;
  if (id === null) {
    delete s.crew.posts[slot];
    return true;
  }
  if (!s.crew.roster[id] || !MANAGER_BY_ID[id]) return false;
  for (const k of Object.keys(s.crew.posts)) if (s.crew.posts[+k] === id) delete s.crew.posts[+k];
  s.crew.posts[slot] = id;
  return true;
}

/** Tap accuracy (0 = dead centre, 1 = the edge) → index into TAPS. */
export const tapGrade = (offset: number): number =>
  TAPS.findIndex((t) => Math.abs(offset) < t.within);

export interface LaunchResult {
  grade: number;
  rarity: Rarity;
  distance: number; // metres
  managerId: Id;
  outcome: 'new' | 'level' | 'max';
  level: number;
  credits: Num; // paid when the manager was already at max level
}

/**
 * The luck roll IS the distance: each zone spans exactly its share of the odds,
 * so when an urn stops just short of Olympus it really was that close. Near
 * misses are never staged.
 */
export function launch(s: GameState, grade: number, incomePerSec: Num, rand: () => number = Math.random): LaunchResult | null {
  const c = s.crew;
  const tap = TAPS[grade];
  if (!tap || c.launches < 1 || !isUnlocked(s, 'crew')) return null;
  c.launches -= 1;
  const [o0, o1, o2] = tap.odds.map((x) => x / 100);
  const from = [0, o0, o0 + o1, o0 + o1 + o2, 1];
  const floor = c.pity >= CREW.PITY - 1 ? 2 : c.launched === 0 ? CREW.FIRST_LAUNCH_MIN : 0;
  const u = from[floor] + (1 - from[floor]) * rand();
  let z = 3;
  while (z > 0 && u < from[z]) z -= 1;
  const rarity = z as Rarity;
  const into = Math.min(1, (u - from[z]) / (from[z + 1] - from[z]));
  const lead = z === 0 ? 70 : 10; // even the worst shot clears the ramp
  const distance = z * CREW.ZONE_LENGTH + lead + into * (CREW.ZONE_LENGTH - lead - 10);
  const pool = MANAGERS.filter((m) => m.rarity === rarity);
  const managerId = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))].id;
  c.launched += 1;
  c.pity = rarity >= 2 ? 0 : c.pity + 1;
  const had = c.roster[managerId] ?? 0;
  let credits = 0;
  if (had >= CREW.MAX_LEVEL) {
    credits = Math.max(CREW.LAUNCH_PRICE_MIN, Math.ceil(incomePerSec * CREW.MAX_LEVEL_REFUND_SECONDS));
    s.credits += credits;
  } else c.roster[managerId] = had + 1;
  return {
    grade, rarity, distance, managerId, credits,
    outcome: had === 0 ? 'new' : had >= CREW.MAX_LEVEL ? 'max' : 'level',
    level: c.roster[managerId],
  };
}

export const launchPrice = (incomePerSec: Num): Num =>
  Math.max(CREW.LAUNCH_PRICE_MIN, Math.ceil(incomePerSec * CREW.LAUNCH_PRICE_SECONDS));

export function buyLaunch(s: GameState, incomePerSec: Num): boolean {
  const cost = launchPrice(incomePerSec);
  if (!isUnlocked(s, 'crew') || s.credits < cost) return false;
  s.credits -= cost;
  s.crew.launches += 1;
  return true;
}
