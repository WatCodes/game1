import type { GameState, Num } from './types';
import { PACKS, SOCIALS, type Pack } from '../content/monetization';
import { CONFIG } from '../content/config';
import { RP_BASE } from '../content/research';
import { crateSize } from './formulas';
import { fullSaleRate } from './economy';
import { researchRate } from './research';

/**
 * What real money buys, and the one limit on it (docs/STORE.md): bought Credits
 * build and upgrade like any others, but can't enter the Catapult's random draw
 * or the Market's battery. Earned Credits are always spent first, so `paid` only
 * falls once nothing else is left.
 */

/** Enough to recognise a transaction the store delivers twice. */
const KEEP_DELIVERED = 200;

export const earnedCredits = (s: GameState): Num => Math.max(0, s.credits - Math.max(0, s.store.paid));

/** Anything spent past the earned Credits came out of the bought ones. */
export function settlePaid(s: GameState): void {
  s.store.paid = Math.max(0, Math.min(s.store.paid, s.credits));
}

/** False once there is nothing left to study in this age. */
export const hasResearchToBuy = (s: GameState): boolean =>
  Object.values(s.research).some((n) => !n.purchased && n.tier <= s.tier);

export function packAmount(s: GameState, pack: Pack): Num {
  if (pack.pays === 'research') return crateSize(researchRate(s), pack.seconds, RP_BASE[Math.min(s.tier, RP_BASE.length - 1)] * pack.floor);
  return crateSize(fullSaleRate(s), pack.seconds, (Object.values(s.sources)[0]?.baseCost ?? 0) * pack.floor);
}

/** Remember what the button promised: approval can take days, and the rate moves. */
export function quotePack(s: GameState, pack: Pack): void {
  s.store.quotes[pack.id] = packAmount(s, pack);
}

/**
 * Pay out one store transaction, once. Returns the amount, or null if it was
 * already delivered or isn't a pack this build knows.
 */
export function deliverPack(s: GameState, productId: string, transaction: string): { pack: Pack; amount: Num } | null {
  const pack = PACKS.find((p) => p.id === productId);
  if (!pack || s.store.delivered.includes(transaction)) return null;
  const amount = Math.max(packAmount(s, pack), s.store.quotes[pack.id] ?? 0);
  if (pack.pays === 'research') s.rp += amount;
  else {
    settlePaid(s);
    s.credits += amount;
    s.store.paid += amount;
  }
  delete s.store.quotes[pack.id];
  s.store.delivered = [...s.store.delivered, transaction].slice(-KEEP_DELIVERED);
  return { pack, amount };
}

export function socialAmount(s: GameState): Num {
  return crateSize(fullSaleRate(s), CONFIG.SOCIAL_SECONDS, (Object.values(s.sources)[0]?.baseCost ?? 0) * CONFIG.AD_CRATE_FLOOR_UNITS);
}

/** The gift for visiting an account: once each, for good. 0 if already given. */
export function claimSocial(s: GameState, id: string): Num {
  if (s.socials.includes(id) || !SOCIALS.some((x) => x.id === id)) return 0;
  const amount = socialAmount(s);
  s.socials = [...s.socials, id];
  s.credits += amount;
  s.crew.launches += CONFIG.SOCIAL_LAUNCHES;
  return amount;
}
