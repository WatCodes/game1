import { CONFIG } from '../content/config';
import { CREW } from '../content/crew';
import type { GameState, Num } from './types';
import { canAfford, crateSize } from './formulas';
import { fullSaleRate } from './economy';
import { boostLengthMult } from './pantheon';

/** Local calendar day, e.g. "2026-7-6" — daily rewards reset at local midnight. */
export function dayKey(nowMs: number): string {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function canClaimDaily(s: GameState, nowMs: number): boolean {
  return s.daily.lastClaimDay !== dayKey(nowMs);
}

/** Reward for a given streak day (1-based): 7-day cycle, +10% per completed week. */
export function dailyReward(streak: number): Num {
  const table = CONFIG.DAILY_REWARDS;
  const idx = (streak - 1) % table.length;
  const weeks = Math.floor((streak - 1) / table.length);
  return Math.round(table[idx] * (1 + CONFIG.DAILY_STREAK_BONUS * weeks));
}

/** What a streak day pays this player: minutes of their own output, never less than the table. */
export function dailyPayout(s: GameState, streak: number): Num {
  const points = dailyReward(streak);
  return crateSize(fullSaleRate(s), points * CONFIG.DAILY_SECONDS_PER_POINT, points);
}

/**
 * Claim today's reward, `mult` times over (the video on the tribute card). Consecutive days grow the streak, and a single missed
 * day is forgiven (grace day) — punishing one bad day is how idle games lose
 * players. Two or more missed days reset to day 1.
 */
export function claimDaily(s: GameState, nowMs: number, mult = 1): Num {
  if (!canClaimDaily(s, nowMs)) return 0;
  const yesterday = dayKey(nowMs - 86_400_000);
  const dayBefore = dayKey(nowMs - 2 * 86_400_000);
  const continues = s.daily.lastClaimDay === yesterday || s.daily.lastClaimDay === dayBefore;
  s.daily.streak = continues ? s.daily.streak + 1 : 1;
  s.daily.lastClaimDay = dayKey(nowMs);
  const reward = dailyPayout(s, s.daily.streak) * mult;
  s.credits += reward;
  s.crew.launches += CREW.DAILY_LAUNCHES;
  return reward;
}

export function buyPowerBoost(s: GameState): boolean {
  if (!canAfford(s.credits, CONFIG.BOOST_POWER_COST)) return false;
  s.credits -= CONFIG.BOOST_POWER_COST;
  s.boosts.powerLeft += CONFIG.BOOST_SECONDS * boostLengthMult(s);
  return true;
}

export function buyRpBoost(s: GameState): boolean {
  if (!canAfford(s.credits, CONFIG.BOOST_RP_COST)) return false;
  s.credits -= CONFIG.BOOST_RP_COST;
  s.boosts.rpLeft += CONFIG.BOOST_SECONDS * boostLengthMult(s);
  return true;
}

/** Global output multiplier from active surge (Market profits) + shop boost. */
export function boostPowerMult(s: GameState): number {
  return (s.boosts.surgeLeft > 0 ? CONFIG.SURGE_MULT : 1) * (s.boosts.powerLeft > 0 ? CONFIG.BOOST_MULT : 1);
}

export function boostRpMult(s: GameState): number {
  return s.boosts.rpLeft > 0 ? CONFIG.BOOST_MULT : 1;
}

/** Count down all boost timers (called from tick). */
export function tickBoosts(s: GameState, dt: number): void {
  s.boosts.surgeLeft = Math.max(0, s.boosts.surgeLeft - dt);
  s.boosts.powerLeft = Math.max(0, s.boosts.powerLeft - dt);
  s.boosts.rpLeft = Math.max(0, s.boosts.rpLeft - dt);
}
