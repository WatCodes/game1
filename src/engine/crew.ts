import { earnedCredits } from './store';
import type { CrewState, GameState, Id, Num, PendingLaunch } from './types';
import { CREW, MANAGERS, MANAGER_BY_ID, BOOSTS, GRADES, LUCK, MAX_LUCK, WINDUPS, type Rarity } from '../content/crew';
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

/** Needle distance from centre (0 = dead on, 1 = the edge) as an index into GRADES. */
export const dialGrade = (offset: number): number => GRADES.findIndex((g) => Math.abs(offset) < g.within);
/** Seconds between a mid-air tap and the moment of impact, likewise. */
export const boostGrade = (seconds: number): number => GRADES.findIndex((g) => Math.abs(seconds) < g.seconds);

/** Chances of each rarity, 0..1, for this much luck. */
export function oddsFor(luck: number): [number, number, number, number] {
  const x = Math.max(0, Math.min(MAX_LUCK, luck));
  const hi = Math.max(1, LUCK.findIndex((r) => x <= r.at));
  const [a, b] = [LUCK[hi - 1], LUCK[hi]];
  const t = (x - a.at) / (b.at - a.at);
  return a.odds.map((o, i) => (o + (b.odds[i] - o) * t) / 100) as [number, number, number, number];
}

export interface Landing {
  rarity: Rarity;
  distance: number; // metres
}

/**
 * Where an urn with this roll comes down. The roll IS the distance: each zone
 * spans exactly its share of the odds, so when one stops just short of Olympus
 * it really was that close. Near misses are never staged.
 *
 * For one roll, more luck never lands it nearer. That is what lets a launch be
 * steered in flight: every boost truly carries the urn on from where it would
 * have stopped (tests/crew.test.ts holds this).
 */
export function landing(p: PendingLaunch, luck = p.luck): Landing {
  const [o0, o1, o2] = oddsFor(luck);
  const from = [0, o0, o0 + o1, o0 + o1 + o2, 1];
  let z = 3;
  while (z > p.floor && p.roll < from[z]) z -= 1;
  // A guarantee lifts what would have fallen short; it never makes the best likelier.
  const start = z === p.floor ? 0 : from[z];
  const into = Math.min(1, (p.roll - start) / (from[z + 1] - start));
  const lead = z === 0 ? 150 : 10; // even the worst shot clears the ramp
  return { rarity: z as Rarity, distance: z * CREW.ZONE_LENGTH + lead + into * (CREW.ZONE_LENGTH - lead - 10) };
}

export interface LaunchResult extends Landing {
  managerId: Id;
  outcome: 'new' | 'level' | 'max';
  level: number;
  credits: Num; // paid when the manager was already at max level
}

/**
 * Spend a launch and roll it. The roll is kept in the save until `settleLaunch`,
 * so closing the app halfway can neither lose a launch nor re-roll one.
 */
export function startLaunch(s: GameState, rand: () => number = Math.random): PendingLaunch | null {
  const c = s.crew;
  if (c.pending || c.launches < 1 || !isUnlocked(s, 'crew')) return null;
  c.launches -= 1;
  const floor = c.pity >= CREW.PITY - 1 ? 2 : c.launched === 0 ? CREW.FIRST_LAUNCH_MIN : 0;
  c.pending = { roll: Math.min(rand(), 1 - 1e-9), pick: Math.min(rand(), 1 - 1e-9), floor, luck: 0, checks: 0 };
  return c.pending;
}

/** Score one skill check. Ignored once all of them have been taken. */
export function scoreCheck(s: GameState, grade: number): void {
  const p = s.crew.pending;
  if (!p || !GRADES[grade] || p.checks >= WINDUPS + BOOSTS) return;
  p.checks += 1;
  p.luck += GRADES[grade].points;
}

/** The urn has landed: hand over whoever was in it. */
export function settleLaunch(s: GameState, incomePerSec: Num): LaunchResult | null {
  const c = s.crew;
  const p = c.pending;
  if (!p) return null;
  const { rarity, distance } = landing(p);
  delete c.pending;
  const pool = MANAGERS.filter((m) => m.rarity === rarity);
  const managerId = pool[Math.floor(p.pick * pool.length)].id;
  c.launched += 1;
  c.pity = rarity >= 2 ? 0 : c.pity + 1;
  const had = c.roster[managerId] ?? 0;
  let credits = 0;
  if (had >= CREW.MAX_LEVEL) {
    credits = Math.max(CREW.LAUNCH_PRICE_MIN, Math.ceil(incomePerSec * CREW.MAX_LEVEL_REFUND_SECONDS));
    s.credits += credits;
  } else c.roster[managerId] = had + 1;
  return {
    rarity, distance, managerId, credits,
    outcome: had === 0 ? 'new' : had >= CREW.MAX_LEVEL ? 'max' : 'level',
    level: c.roster[managerId],
  };
}

export const launchPrice = (incomePerSec: Num): Num =>
  Math.max(CREW.LAUNCH_PRICE_MIN, Math.ceil(incomePerSec * CREW.LAUNCH_PRICE_SECONDS));

export function buyLaunch(s: GameState, incomePerSec: Num): boolean {
  const cost = launchPrice(incomePerSec);
  // Bought Credits can't pay for a random draw (docs/STORE.md).
  if (!isUnlocked(s, 'crew') || earnedCredits(s) < cost) return false;
  s.credits -= cost;
  s.crew.launches += 1;
  return true;
}
