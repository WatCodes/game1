import { CONFIG } from '../content/config';
import type { AdOfferKind, AdSlot, BoostKind, GameState, Num } from './types';
import { boostLengthMult } from './pantheon';
import { fullSaleRate, powerPerSec } from './economy';
import { crateSize } from './formulas';
import { authorizedBoundary, effectiveCost, isMegaprojectComplete } from './megaproject';
import { researchRate } from './research';
import { isUnlocked } from './unlocks';
import { dayKey } from './shop';

/**
 * Pacing and payout for rewarded-ad placements.
 *
 * Nothing here shows an ad, blocks play, or gates progress. It only decides
 * *when an opt-in offer is allowed to exist*, and what taking one is worth —
 * showing the ad itself belongs to the platform layer, and the engine stays
 * pure.
 *
 * The listing used to promise "no forced ads"; that was dropped for 1.0.1, so
 * the opt-in shape below is a design choice rather than a commitment. "No timers
 * blocking your progress" is still in the description and still binding.
 *
 * The two below are the general ones. Four more live where they are useful: the
 * golden spark mouse, the daily tribute, the altar and the Wonder; and the
 * ascension card's is in ascension.ts. All voluntary:
 *
 *   1. A standing "watch for a free boost" control in the shop, rate-limited by
 *      `boostCooldown` so it is a periodic treat rather than an infinite tap.
 *   2. An offer that surfaces on its own every so often, sits quietly, and
 *      withdraws itself if ignored. It is a suggestion, never a modal.
 *
 * The Agora control pays the *same* boost the shop sells for Credits. The offer
 * pays that or a crate: ten minutes of the player's own output or research, handed
 * over now, so it is always worth the same share of where they are. Either way an
 * ad is a shortcut, never a route to something otherwise unobtainable — that keeps
 * the game honest for a player who never watches one.
 */

export const isBoost = (kind: AdOfferKind): kind is BoostKind => kind === 'power' || kind === 'rp';

/**
 * What a crate is worth this second; 0 for a boost. Credits only, no run power:
 * an ad must never buy Kardashev Points or a place on the leaderboard.
 */
export function offerAmount(s: GameState, kind: AdOfferKind): Num {
  if (kind === 'research') return crateSize(researchRate(s), CONFIG.AD_CRATE_SECONDS, 0);
  if (kind === 'spark') return s.ads.prize;
  if (kind !== 'credits') return 0;
  const floor = (Object.values(s.sources)[0]?.baseCost ?? 0) * CONFIG.AD_CRATE_FLOOR_UNITS;
  return crateSize(fullSaleRate(s), CONFIG.AD_CRATE_SECONDS, floor);
}

/** True when the free ad-funded boost is off cooldown. */
export function canWatchForBoost(s: GameState): boolean {
  return s.ads.boostCooldown <= 0;
}

/**
 * Grant the boost an ad was watched for, and start the cooldown.
 *
 * Returns false if the cooldown has not elapsed, so a double-tap or a replayed
 * callback cannot stack boosts. The caller is responsible for having actually
 * shown (or legitimately failed to show) an ad first — `shouldGrantReward`
 * decides that, and deliberately grants when ads are unavailable so a player on
 * the web build is never worse off.
 */
export function grantAdBoost(s: GameState, kind: BoostKind): boolean {
  if (!canWatchForBoost(s)) return false;
  addBoost(s, kind);
  // One cooldown covers every placement: a pop-up offer left on screen after
  // an Agora claim could otherwise grant a second boost in the same window.
  // Codex audit #21. A crate is no boost, so it can stay.
  if (s.ads.offer && isBoost(s.ads.offer)) clearOffer(s);
  return true;
}

function addBoost(s: GameState, kind: BoostKind): void {
  const seconds = CONFIG.BOOST_SECONDS * boostLengthMult(s);
  if (kind === 'power') s.boosts.powerLeft += seconds;
  else s.boosts.rpLeft += seconds;
  s.ads.boostCooldown = CONFIG.AD_BOOST_COOLDOWN_SECONDS;
}

/**
 * Take the offer off the screen the moment the player taps it, and return
 * what it was. The ad then plays with the claim already in hand, so the offer
 * can't expire or be withdrawn mid-ad and leave them with a "boost active"
 * toast and no boost. Codex audit #21.
 */
export function claimOffer(s: GameState): AdOfferKind | null {
  const kind = s.ads.offer;
  if (!kind) return null;
  clearOffer(s);
  return kind;
}

/**
 * Pay out a claimed offer. Deliberately not gated on the cooldown: the offer
 * only *appears* when the cooldown is clear, and refusing it here would mean
 * an offer the player could see and could not take. `amount` is what the card
 * said when they tapped, so a price that moves during the ad can't short them.
 */
export function grantOffer(s: GameState, kind: AdOfferKind, amount: Num = offerAmount(s, kind)): void {
  if (kind === 'credits' || kind === 'spark') s.credits += amount;
  else if (kind === 'research') s.rp += amount;
  else addBoost(s, kind);
}

/** Claim and pay in one step — no ad involved (tests, and the web build). */
export function acceptOffer(s: GameState): AdOfferKind | null {
  const amount = s.ads.offer ? offerAmount(s, s.ads.offer) : 0;
  const kind = claimOffer(s);
  if (kind) grantOffer(s, kind, amount);
  return kind;
}

export function clearOffer(s: GameState): void {
  s.ads.offer = null;
  s.ads.offerLeft = 0;
  s.ads.prize = 0;
  s.ads.nextOfferIn = offerGap(Math.random);
}

function offerGap(rand: () => number): number {
  const { AD_OFFER_GAP_MIN_SECONDS: min, AD_OFFER_GAP_MAX_SECONDS: max } = CONFIG;
  return min + rand() * (max - min);
}

/** A golden mouse was caught for `paid`: offer to make it AD_SPARK_MULT times that. */
export function offerSpark(s: GameState, paid: Num): void {
  if (!(paid > 0)) return;
  s.ads.offer = 'spark';
  s.ads.prize = Math.ceil(paid * (CONFIG.AD_SPARK_MULT - 1));
  s.ads.offerLeft = CONFIG.AD_SPARK_LIFETIME_SECONDS;
}

/** A storm: the altar full, and a peak to spend it in. Offered while it would be a wait. */
export function canCallStorm(s: GameState): boolean {
  return s.ads.stormCooldown <= 0 && s.dispatch.peakLeft <= 0 && s.dispatch.charge < CONFIG.AD_STORM_MAX_CHARGE && s.stats.strikes > 0 && powerPerSec(s) > 0;
}
/** Paid even if the altar filled during the ad; only the cooldown can refuse. */
export function callStorm(s: GameState): boolean {
  if (s.ads.stormCooldown > 0) return false;
  s.dispatch.charge = 1;
  s.dispatch.peakLeft = CONFIG.PEAK_DURATION_SECONDS;
  s.ads.stormCooldown = CONFIG.AD_STORM_COOLDOWN_SECONDS;
  return true;
}

/** Watts a hired crew would add to the Wonder now; 0 when there is nowhere to put them. */
export function crewWork(s: GameState): Num {
  if (!isUnlocked(s, 'board') || isMegaprojectComplete(s)) return 0;
  const room = authorizedBoundary(s) - s.megaproject.committed;
  const work = (effectiveCost(s) / s.megaproject.stages.length) * CONFIG.AD_CREW_STAGE_FRACTION;
  return Math.max(0, Math.min(room, work));
}
/** Stages it finishes take their generators in the next tick, like any others. */
export function hireCrew(s: GameState): boolean {
  const work = crewWork(s);
  if (s.ads.crewCooldown > 0 || work <= 0) return false;
  s.megaproject.committed += work;
  s.ads.crewCooldown = CONFIG.AD_CREW_COOLDOWN_SECONDS;
  return true;
}

/** False once there is nothing left to study in this age. */
export const hasResearchLeft = (s: GameState): boolean =>
  Object.values(s.research).some((n) => !n.purchased && n.tier <= s.tier);

const today = (): string => dayKey(Date.now());

/** Videos left in a slot today. */
export function adSlotLeft(s: GameState, slot: AdSlot, day: string = today()): number {
  const { day: usedOn, used } = s.ads.slots[slot];
  return Math.max(0, CONFIG.AD_SLOTS[slot].limit - (usedOn === day ? used : 0));
}

export const canUseAdSlot = (s: GameState, slot: AdSlot, day: string = today()): boolean =>
  s.ads.slots[slot].wait <= 0 && adSlotLeft(s, slot, day) > 0;

/** Take one, or refuse. Midnight resets the count, not the wait. */
export function spendAdSlot(s: GameState, slot: AdSlot, day: string = today()): boolean {
  if (!canUseAdSlot(s, slot, day)) return false;
  const left = adSlotLeft(s, slot, day);
  const { limit, wait } = CONFIG.AD_SLOTS[slot];
  s.ads.slots[slot] = { day, used: limit - left + 1, wait };
  return true;
}

/** What the currency video is worth now. No run power, like every crate. */
export function currencyAdAmount(s: GameState, kind: 'credits' | 'research'): Num {
  if (kind === 'research') return crateSize(researchRate(s), CONFIG.AD_CURRENCY_SECONDS, 0);
  const floor = (Object.values(s.sources)[0]?.baseCost ?? 0) * CONFIG.AD_CRATE_FLOOR_UNITS;
  return crateSize(fullSaleRate(s), CONFIG.AD_CURRENCY_SECONDS, floor);
}

/** What could be offered right now, and would actually be of use. */
function offerable(s: GameState): AdOfferKind[] {
  const boost = canWatchForBoost(s);
  const studying = hasResearchLeft(s);
  return [...(boost ? (['power'] as const) : []), 'credits', ...(studying ? (['research'] as const) : []), ...(boost && studying ? (['rp'] as const) : [])];
}

/**
 * Advance the ad clocks by `dt` seconds.
 *
 * Boosts are offered only when the boost cooldown is clear, so the player is
 * never shown something they cannot act on; a crate is always worth having. Ignoring it withdraws it — an
 * offer that waits forever becomes wallpaper, and one that nags becomes the
 * forced ad the listing says does not exist.
 */
export function tickAdOffers(s: GameState, dt: number, rand: () => number = Math.random): void {
  const a = s.ads;
  a.boostCooldown = Math.max(0, a.boostCooldown - dt);
  a.stormCooldown = Math.max(0, a.stormCooldown - dt);
  a.crewCooldown = Math.max(0, a.crewCooldown - dt);
  for (const slot of Object.values(a.slots)) slot.wait = Math.max(0, slot.wait - dt);

  if (a.offer) {
    a.offerLeft -= dt;
    if (a.offerLeft <= 0) clearOffer(s);
    return;
  }

  a.nextOfferIn -= dt;
  if (a.nextOfferIn > 0) return;
  const kinds = offerable(s);
  a.offer = kinds[Math.min(kinds.length - 1, Math.floor(rand() * kinds.length))];
  a.offerLeft = CONFIG.AD_OFFER_LIFETIME_SECONDS;
}
