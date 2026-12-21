import type { GameState } from './types';
import { CONFIG } from '../content/config';
import { dayKey } from './shop';

/**
 * The Patron: a permanent reward for watching rewarded ads (docs/LEGACY.md).
 *
 * Only *finished* ads count — the caller records one only on the SDK's reward
 * callback, never for a dismissed ad or the 'unavailable' grant that covers a
 * missing ad. A daily cap turns the unlock into a few days of visits rather
 * than one long sitting. Both tiers survive ascension: that permanence is what
 * makes ten ads feel worth it.
 */

const todayKey = (): string => dayKey(Date.now());

export function patronCountedToday(s: GameState, today: string = todayKey()): number {
  return s.patron.day === today ? s.patron.today : 0;
}

export function patronCapReached(s: GameState, today: string = todayKey()): boolean {
  return patronCountedToday(s, today) >= CONFIG.PATRON_DAILY_CAP;
}

/**
 * Count one finished ad toward the Patron tiers. Returns the tier just
 * reached (1 or 2), 0 if counted with no new tier, or -1 if today's cap had
 * already been hit and nothing was counted.
 */
export function recordFinishedAd(s: GameState, today: string = todayKey()): number {
  if (patronCapReached(s, today)) return -1;
  const before = patronTier(s);
  s.patron = { ads: s.patron.ads + 1, day: today, today: patronCountedToday(s, today) + 1 };
  const after = patronTier(s);
  return after > before ? after : 0;
}

export function patronTier(s: GameState): number {
  if (s.patron.ads >= CONFIG.PATRON_TIER2_ADS) return 2;
  if (s.patron.ads >= CONFIG.PATRON_TIER1_ADS) return 1;
  return 0;
}

/** Tier 1 doubles Credits for good. */
export function patronCreditMult(s: GameState): number {
  return patronTier(s) >= 1 ? CONFIG.PATRON_MULT : 1;
}

/** Tier 2 doubles Research for good. */
export function patronRpMult(s: GameState): number {
  return patronTier(s) >= 2 ? CONFIG.PATRON_MULT : 1;
}
