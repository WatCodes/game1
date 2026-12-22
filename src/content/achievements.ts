import type { GameState } from '../engine/types';

// Records: each earned achievement grants a small permanent global multiplier
// (CONFIG.ACHIEVEMENT_BONUS). Conditions read state only — never mutate.
export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  check: (s: GameState) => boolean;
}

const totalOwned = (s: GameState) => Object.values(s.sources).reduce((n, src) => n + src.owned, 0);
const gifts = (s: GameState) => Object.values(s.pantheon).filter((n) => n > 0).length;
const maxOwned = (s: GameState) => Math.max(0, ...Object.values(s.sources).map((src) => src.owned));

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-spark', name: 'First Spark', desc: 'Own your first power source.', check: (s) => maxOwned(s) >= 1 },
  { id: 'first-rack', name: 'Full Litter', desc: 'Own 25 of one source.', check: (s) => maxOwned(s) >= 25 },
  { id: 'centurion', name: 'Centurion', desc: 'Own 100 of one source.', check: (s) => maxOwned(s) >= 100 },
  { id: 'grid-titan', name: 'Grid Titan', desc: 'Own 500 of one source.', check: (s) => maxOwned(s) >= 500 },
  { id: 'megawatt-club', name: 'Megawatt Club', desc: 'Generate 1 MW·s lifetime.', check: (s) => s.stats.lifetimePower >= 1e6 },
  { id: 'terawatt-club', name: 'Terawatt Club', desc: 'Generate 1 TW·s lifetime.', check: (s) => s.stats.lifetimePower >= 1e12 },
  { id: 'yottawatt-club', name: 'Yottawatt Club', desc: 'Generate 1 YW·s lifetime.', check: (s) => s.stats.lifetimePower >= 1e24 },
  {
    id: 'scholar', name: 'Scholar', desc: 'Complete 10 research projects.',
    check: (s) => Object.values(s.research).filter((n) => n.purchased).length >= 10,
  },
  {
    id: 'polymath', name: 'Polymath', desc: 'Complete 25 research projects.',
    check: (s) => Object.values(s.research).filter((n) => n.purchased).length >= 25,
  },
  { id: 'first-light', name: 'Second Life', desc: 'Ascend for the first time.', check: (s) => s.stats.ascensions >= 1 },
  { id: 'type-one', name: 'Type I', desc: 'Reach the Age of Dominion.', check: (s) => s.tier >= 2 },
  { id: 'star-cager', name: 'Star Cager', desc: 'Reach the Age of Helios.', check: (s) => s.tier >= 4 },
  { id: 'type-three', name: 'Type III', desc: 'Reach the Age of Constellations.', check: (s) => s.tier >= 6 },
  // These three were the Works' records. The ids are kept, not the names: saves
  // store earned ids, and each record is +1% output, so a new id would quietly
  // strip that bonus from everyone who earned the old one.
  { id: 'switchyard-cadet', name: 'Floor Trader', desc: 'Close 10 trades at a profit.', check: (s) => s.desk.wins >= 10 },
  { id: 'master-electrician', name: 'Market Maker', desc: 'Close 100 trades at a profit.', check: (s) => s.desk.wins >= 100 },
  { id: 'always-on', name: 'Always On', desc: 'Hold a 7-day connection streak.', check: (s) => s.daily.streak >= 7 },
  { id: 'self-playing', name: 'Self-Playing', desc: 'Have 25 standing orders filled.', check: (s) => s.desk.ordersFilled >= 25 },
  // The courtyard
  { id: 'first-strike', name: 'Borrowed Lightning', desc: 'Fire the altar.', check: (s) => s.stats.strikes >= 1 },
  { id: 'thunder-paws', name: 'Thunder Paws', desc: 'Fire the altar 100 times.', check: (s) => s.stats.strikes >= 100 },
  { id: 'stormbringer', name: 'Stormbringer', desc: 'Fire the altar 1,000 times.', check: (s) => s.stats.strikes >= 1000 },
  { id: 'first-boop', name: 'Boop', desc: 'Pet a cat.', check: (s) => s.stats.boops >= 1 },
  { id: 'good-human', name: 'Good Human', desc: 'Pet the cats 100 times.', check: (s) => s.stats.boops >= 100 },
  { id: 'mouser', name: 'Mouser', desc: 'Catch 5 spark mice.', check: (s) => s.stats.sparks >= 5 },
  { id: 'apex-predator', name: 'Apex Predator', desc: 'Catch 100 spark mice.', check: (s) => s.stats.sparks >= 100 },
  { id: 'dinner-bell', name: 'Dinner Bell', desc: 'Fill the bowl 10 times.', check: (s) => s.stats.meals >= 10 },
  // The empire
  { id: 'full-house', name: 'Full House', desc: 'Run every power source of an age at once.', check: (s) => Object.values(s.sources).every((src) => src.owned > 0) },
  { id: 'clowder', name: 'Clowder', desc: 'Own 250 generators at once.', check: (s) => totalOwned(s) >= 250 },
  { id: 'tycoon', name: 'Tycoon', desc: 'Hold a trillion Credits.', check: (s) => s.credits >= 1e12 },
  { id: 'devotee', name: 'Devotee', desc: 'Receive a gift from the Pantheon.', check: (s) => gifts(s) >= 1 },
  { id: 'friend-of-gods', name: 'Friend of the Gods', desc: 'Receive gifts from 5 different gods.', check: (s) => gifts(s) >= 5 },
  { id: 'four-lives', name: 'Four Lives Down', desc: 'Ascend 4 times.', check: (s) => s.stats.ascensions >= 4 },
  { id: 'aether', name: 'Type IV', desc: 'Reach the Age of Aether.', check: (s) => s.tier >= 7 },
  { id: 'off-the-map', name: 'Off the Map', desc: 'Ascend past the last known age.', check: (s) => s.tier >= 8 },
];
