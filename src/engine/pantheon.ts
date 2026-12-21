import type { GameState, Id } from './types';
import { GIFTS, GIFT_BY_ID, type GiftEffect } from '../content/pantheon';

/**
 * Pantheon gifts: permanent upgrades bought with KP (docs/LEGACY.md).
 *
 * `s.kp` stays the lifetime total — it drives the prestige multiplier, the
 * Wonder's prestige scaling and the leaderboard — and `s.kpSpent` tracks what
 * the Pantheon has taken. Spending therefore never makes the player weaker.
 */

export function kpBalance(s: GameState): number {
  return Math.max(0, s.kp - s.kpSpent);
}

export function giftLevel(s: GameState, id: Id): number {
  return s.pantheon[id] ?? 0;
}

export function giftCost(s: GameState, id: Id): number {
  const g = GIFT_BY_ID[id];
  if (!g) return Infinity;
  return Math.ceil(g.baseCost * Math.pow(g.costGrowth, giftLevel(s, id)));
}

export function isGiftUnlocked(s: GameState, id: Id): boolean {
  const g = GIFT_BY_ID[id];
  return !!g && s.tier >= g.unlockTier;
}

export function canBuyGift(s: GameState, id: Id): boolean {
  const g = GIFT_BY_ID[id];
  return (
    !!g && isGiftUnlocked(s, id) && giftLevel(s, id) < g.maxLevel && kpBalance(s) >= giftCost(s, id)
  );
}

export function buyGift(s: GameState, id: Id): boolean {
  if (!canBuyGift(s, id)) return false;
  s.kpSpent += giftCost(s, id);
  s.pantheon[id] = giftLevel(s, id) + 1;
  return true;
}

/** Summed per-level value of every gift with this effect (0 when none owned). */
export function giftValue(s: GameState, effect: GiftEffect): number {
  let v = 0;
  for (const g of GIFTS) if (g.effect === effect) v += giftLevel(s, g.id) * g.perLevel;
  return v;
}

/** True once any gift is owned — for the quest chain. */
export function ownsAnyGift(s: GameState): boolean {
  return Object.values(s.pantheon).some((n) => n > 0);
}

/** Multiplier on boost durations (Chronos). */
export function boostLengthMult(s: GameState): number {
  return 1 + giftValue(s, 'boostLength');
}

/** Multiplier on altar charge speed (Zeus). */
export function altarChargeMult(s: GameState): number {
  return 1 + giftValue(s, 'altarCharge');
}

/**
 * Applied right after an ascension rebuilds the era: Hermes' free generators
 * and Atlas' kept Transmission levels. Free units cost nothing and add no CR.
 */
export function applyAscendGifts(s: GameState): void {
  const free = Math.floor(giftValue(s, 'headStart'));
  if (free > 0) {
    for (const src of Object.values(s.sources).slice(0, 3)) src.owned += free;
  }
  const keep = Math.floor(giftValue(s, 'keepGrid'));
  if (keep > 0) s.grid = { vLevel: keep, aLevel: keep, rLevel: keep };
}
