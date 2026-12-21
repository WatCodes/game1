import type { Id } from '../engine/types';

/**
 * The Pantheon — permanent gifts bought with Kardashev Points. Design:
 * docs/LEGACY.md.
 *
 * Every gift survives ascension. Spending KP never lowers the prestige
 * multiplier (that reads lifetime KP), so buying is always a pure gain and the
 * only question is *which* gift — the choice the game lacked between ascensions.
 *
 * `unlockTier` staggers the gods across the ladder on purpose: past the eight
 * authored eras the Aether tail had no new content at all, so the later gods
 * are what a T8–T12 ascension unlocks.
 */
export type GiftEffect =
  | 'headStart' // free units of each of the era's first 3 generators, per level
  | 'offlineHours' // +2h offline cap per level
  | 'credits' // +25% CR per level
  | 'research' // +25% RP per level
  | 'keepGrid' // keep this many levels in each Transmission lane on ascend
  | 'wonderCost' // −5% Wonder cost per level
  | 'altarCharge' // altar charges +15% faster per level
  | 'upkeep' // −5% generator upkeep per level
  | 'output' // +10% global output per level
  | 'boostLength'; // shop/ad boosts last +25% longer per level

export interface Gift {
  id: Id;
  god: string;
  name: string;
  desc: string;
  effect: GiftEffect;
  perLevel: number;
  maxLevel: number; // Infinity for the income gifts — the endless tail's KP sink
  baseCost: number; // KP for level 1
  costGrowth: number;
  unlockTier: number;
}

// Costs track the KP curve: ~9 KP after the first ascension, ~200 after the
// second, then roughly ×4.5 per tier (measured by .audit/pace.ts). Each god's
// first level costs a fraction of the KP a player holds when it unlocks.
// The three income gifts never cap: at ×3 a level against KP's ~×4.5 a tier,
// each era past the authored eight still buys a level or so of each.
export const GIFTS: Gift[] = [
  { id: 'hermes', god: 'Hermes', name: 'Swift Start', desc: 'Each level: +1 free unit of every era’s first three generators', effect: 'headStart', perLevel: 1, maxLevel: 10, baseCost: 5, costGrowth: 2.5, unlockTier: 1 },
  { id: 'hypnos', god: 'Hypnos', name: 'Long Nap', desc: 'Each level: +2h of away time counted', effect: 'offlineHours', perLevel: 2, maxLevel: 8, baseCost: 6, costGrowth: 2.5, unlockTier: 1 },
  { id: 'plutus', god: 'Plutus', name: 'Golden Purse', desc: 'Each level: +25% Credits', effect: 'credits', perLevel: 0.25, maxLevel: Infinity, baseCost: 40, costGrowth: 3, unlockTier: 2 },
  { id: 'athena', god: 'Athena', name: 'Owl’s Wisdom', desc: 'Each level: +25% Research', effect: 'research', perLevel: 0.25, maxLevel: Infinity, baseCost: 40, costGrowth: 3, unlockTier: 2 },
  { id: 'atlas', god: 'Atlas', name: 'Strong Shoulders', desc: 'Each level: keep 1 level of every Transmission lane when you ascend', effect: 'keepGrid', perLevel: 1, maxLevel: 10, baseCost: 200, costGrowth: 3, unlockTier: 3 },
  { id: 'daedalus', god: 'Daedalus', name: 'Master Plans', desc: 'Each level: −5% Wonder cost', effect: 'wonderCost', perLevel: 0.05, maxLevel: 8, baseCost: 1000, costGrowth: 3, unlockTier: 4 },
  { id: 'zeus', god: 'Zeus', name: 'Quick Thunder', desc: 'Each level: the altar charges 15% faster', effect: 'altarCharge', perLevel: 0.15, maxLevel: 5, baseCost: 3e4, costGrowth: 3, unlockTier: 6 },
  { id: 'demeter', god: 'Demeter', name: 'Easy Harvest', desc: 'Each level: −5% generator upkeep', effect: 'upkeep', perLevel: 0.05, maxLevel: 6, baseCost: 8e5, costGrowth: 3, unlockTier: 8 },
  { id: 'hephaestus', god: 'Hephaestus', name: 'Divine Forge', desc: 'Each level: +10% output', effect: 'output', perLevel: 0.1, maxLevel: Infinity, baseCost: 1e7, costGrowth: 3, unlockTier: 10 },
  { id: 'chronos', god: 'Chronos', name: 'Slow Hours', desc: 'Each level: boosts last 25% longer', effect: 'boostLength', perLevel: 0.25, maxLevel: 4, baseCost: 1.5e8, costGrowth: 3, unlockTier: 12 },
];

export const GIFT_BY_ID: Record<Id, Gift> = Object.fromEntries(GIFTS.map((g) => [g.id, g]));
