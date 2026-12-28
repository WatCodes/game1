import type { Id } from '../engine/types';

/**
 * The crew (docs/CREW.md): cats tire, managers keep them working, and the
 * Catapult is how managers are won. All tuning for the three lives here.
 */
export type Rarity = 0 | 1 | 2 | 3;
export const RARITIES = ['Common', 'Rare', 'Epic', 'Legendary'] as const;
/** Where each zone of the flight takes place, nearest to farthest. */
export const ZONES = ['Athens', 'The Aegean', 'The Storm', 'Olympus'] as const;

export interface Manager {
  id: Id;
  name: string;
  rarity: Rarity;
  line: string;
}

export const MANAGERS: Manager[] = [
  { id: 'pawtroclus', name: 'Pawtroclus', rarity: 0, line: 'Brave. Loud. Mostly loud.' },
  { id: 'meownander', name: 'Meownander', rarity: 0, line: 'Takes the long way to every bowl.' },
  { id: 'kittiope', name: 'Kittiope', rarity: 0, line: 'Writes everyone’s shifts in verse.' },
  { id: 'sockrates', name: 'Sockrates', rarity: 0, line: 'Asks why you are napping until you stop.' },
  { id: 'purrcules', name: 'Purrcules', rarity: 1, line: 'Did twelve labours. Wants twelve breakfasts.' },
  { id: 'purrseus', name: 'Purrseus', rarity: 1, line: 'Only looks at things in a mirror.' },
  { id: 'icatrus', name: 'Icatrus', rarity: 1, line: 'Was told about the sun. Twice.' },
  { id: 'meowdusa', name: 'Meowdusa', rarity: 2, line: 'Nobody naps under that stare.' },
  { id: 'clawdysseus', name: 'Clawdysseus', rarity: 2, line: 'Ten years late, never off shift.' },
  { id: 'pawseidon', name: 'Pawseidon', rarity: 3, line: 'Hates water. Rules it anyway.' },
  { id: 'purrometheus', name: 'Purrometheus', rarity: 3, line: 'Stole the first spark.' },
];
export const MANAGER_BY_ID: Record<Id, Manager> = Object.fromEntries(MANAGERS.map((m) => [m.id, m]));

export const CREW = {
  UNLOCK_POWER: 500, // lifetime W at which cats start to tire and the Catapult opens
  STAMINA_SECONDS: [75, 90, 105, 120], // awake time per line, cheapest generator first
  PET_ENERGY: 0.1, // petting a working cat tops it up by this much
  // Per rarity, indexed 0..3
  WAKE_DELAY: [4, 2, 1, 0], // seconds a cat naps before its manager wakes it
  BONUS: [0.1, 0.3, 0.4, 1], // +output on the line(s) a manager covers
  LEVEL_STEP: 0.25, // each level past 1 adds this share of the base bonus
  MAX_LEVEL: 5,
  MAX_LEVEL_REFUND_SECONDS: 300, // a duplicate past max pays this much income instead
  SURGE_SECONDS: 20, // a posted Legendary lights the Grid Surge for this long…
  SURGE_EVERY_SECONDS: 90, // …this often
  START_LAUNCHES: 1, // so every player gets a first manager
  LAUNCH_REFILL_SECONDS: 600,
  LAUNCH_REFILL_MAX: 3,
  DAILY_LAUNCHES: 1, // on top of the daily tribute's Credits
  LAUNCH_PRICE_SECONDS: 240, // a bought launch costs this much income…
  LAUNCH_PRICE_MIN: 200, // …or this, whichever is more
  FIRST_LAUNCH_MIN: 1 as Rarity, // the first launch is never Common
  PITY: 15, // Epic or better at least once in this many launches
  ZONE_LENGTH: 400, // metres
} as const;

/**
 * Every skill check in a launch is graded, and the grades add up to luck.
 * `within` is how far off centre the needle may stop (1 = the edge of the dial);
 * `seconds` how far off the moment of impact a mid-air tap may land.
 */
export const GRADES = [
  { name: 'Perfect', points: 3, within: 0.14, seconds: 0.075 },
  { name: 'Great', points: 2, within: 0.34, seconds: 0.15 },
  { name: 'Good', points: 1, within: 0.62, seconds: 0.26 },
  { name: 'Miss', points: 0, within: Infinity, seconds: Infinity },
] as const;
export const MISS = GRADES.length - 1;

/** Three on the ground to wind it up, three in the air to keep it up. */
export const WINDUPS = 3;
export const BOOSTS = 3;
export const MAX_LUCK = (WINDUPS + BOOSTS) * GRADES[0].points;

/**
 * Luck so far (0..MAX_LUCK) to odds in %. Straight lines in between the rows.
 * Skill makes the best managers likelier, never likely: a flawless launch is
 * still 1 in 50 for a Legendary. Keep it that way, or meeting one means nothing.
 */
export const LUCK = [
  { name: 'Cold', at: 0, odds: [84, 14, 1.85, 0.15] },
  { name: 'Warm', at: 6, odds: [74, 21, 4.5, 0.5] },
  { name: 'Hot', at: 12, odds: [62, 28, 9, 1] },
  { name: 'On fire', at: MAX_LUCK, odds: [50, 35, 13, 2] },
] as const;
