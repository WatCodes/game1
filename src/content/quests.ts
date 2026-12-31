import type { GameState, Id } from '../engine/types';
import { isUnlocked } from '../engine/unlocks';
import { ownsAnyGift } from '../engine/pantheon';
import { stagesCompleted } from '../engine/megaproject';

/**
 * The quest chain (docs/LEGACY.md): small goals, one at a time, each paying a
 * little Credit and each opening the exact panel where it's done. It carries
 * the "what now?" strip until it runs out, then hands back to nextObjective.
 *
 * Rewards are in units of the current era's cheapest generator, so a quest
 * finished in a later era still pays something that matters there.
 *
 * Ad quests are `skippable` and always will be — the description promises no
 * progress behind an ad, and the chain is progress.
 */
export type QuestTarget = 'courtyard' | 'sources' | 'lab' | 'wonder' | 'market' | 'agora' | 'ascend' | 'crew';

export interface Quest {
  id: Id;
  text: string;
  target: QuestTarget;
  reward: number; // × the era's cheapest generator cost, in CR
  done: (s: GameState) => boolean;
  skippable?: boolean;
}

const owned = (s: GameState): number => Object.values(s.sources).reduce((n, src) => n + src.owned, 0);
const progressed = (s: GameState): boolean => s.stats.ascensions > 0;
// Finishing a Wonder stage dismantles generators, so "own N" goals count as met by then.
const builtStage = (s: GameState): boolean => progressed(s) || stagesCompleted(s) >= 1;
const gridLevels = (s: GameState): number => s.grid.vLevel + s.grid.aLevel + s.grid.rLevel;

export const QUESTS: Quest[] = [
  { id: 'q-first', text: 'Put your first generator to work', target: 'sources', reward: 2, done: (s) => owned(s) >= 1 },
  { id: 'q-five', text: 'Own 5 generators', target: 'sources', reward: 3, done: (s) => owned(s) >= 5 },
  { id: 'q-research', text: 'Buy your first research in the Lab', target: 'lab', reward: 4, done: (s) => Object.values(s.research).some((n) => n.purchased) },
  { id: 'q-fifteen', text: 'Own 15 generators', target: 'sources', reward: 5, done: (s) => owned(s) >= 15 },
  { id: 'q-spark', text: 'Catch a spark mouse in the courtyard', target: 'courtyard', reward: 5, done: (s) => s.stats.sparks >= 1 || s.stats.ascensions > 0 },
  { id: 'q-catapult', text: 'Win a manager with the Catapult', target: 'crew', reward: 5, done: (s) => s.crew.launched >= 1 },
  { id: 'q-post', text: 'Give a manager a job', target: 'crew', reward: 5, done: (s) => Object.keys(s.crew.posts).length > 0 },
  { id: 'q-board', text: 'Open the Dispatch Board', target: 'sources', reward: 5, done: (s) => isUnlocked(s, 'board') },
  { id: 'q-route', text: 'Send power to your Wonder', target: 'wonder', reward: 6, done: (s) => s.megaproject.committed > 0 || s.stats.ascensions > 0 },
  { id: 'q-double', text: 'Own 25 of one generator for a ×2', target: 'sources', reward: 8, done: (s) => builtStage(s) || Object.values(s.sources).some((x) => x.owned >= 25) },
  { id: 'q-daily', text: 'Claim the daily tribute in the Agora', target: 'agora', reward: 5, done: (s) => s.daily.lastClaimDay !== '' },
  { id: 'q-lab4', text: 'Finish 4 pieces of research', target: 'lab', reward: 10, done: (s) => Object.values(s.research).filter((n) => n.purchased).length >= 4 },
  { id: 'q-grid', text: 'Upgrade your Transmission', target: 'sources', reward: 8, done: (s) => gridLevels(s) > 0 || s.stats.ascensions > 0 },
  { id: 'q-stage', text: 'Authorize a second Wonder stage', target: 'wonder', reward: 8, done: (s) => s.megaproject.stagesAuthorized >= 2 || s.stats.ascensions > 0 },
  { id: 'q-third', text: 'Build a Scratching Post Turbine', target: 'sources', reward: 25, done: (s) => progressed(s) || (s.sources['coal-plant']?.owned ?? 0) > 0 },
  { id: 'q-store', text: 'Store power in the Market battery', target: 'market', reward: 6, done: (s) => s.reserve.stored > 0 || s.desk.log.length > 0 },
  { id: 'q-fifty', text: 'Own 50 generators', target: 'sources', reward: 50, done: (s) => builtStage(s) || owned(s) >= 50 },
  { id: 'q-double2', text: 'Own 50 of one generator for another ×2', target: 'sources', reward: 50, done: (s) => builtStage(s) || Object.values(s.sources).some((x) => x.owned >= 50) },
  { id: 'q-ad1', text: 'Watch one ad toward the Patron’s gift', target: 'agora', reward: 5, done: (s) => s.patron.ads >= 1, skippable: true },
  { id: 'q-built', text: 'Build the first stage of your Wonder', target: 'wonder', reward: 75, done: builtStage },
  { id: 'q-half', text: 'Build 3 stages of your Wonder', target: 'wonder', reward: 100, done: (s) => progressed(s) || stagesCompleted(s) >= 3 },
  { id: 'q-ascend', text: 'Finish your Wonder and ascend', target: 'ascend', reward: 10, done: (s) => s.stats.ascensions >= 1 },
  { id: 'q-gift', text: 'Buy a gift in the Pantheon', target: 'ascend', reward: 10, done: (s) => ownsAnyGift(s) },
  { id: 'q-profit', text: 'Close a Market trade at a profit', target: 'market', reward: 10, done: (s) => s.desk.wins >= 1 },
  { id: 'q-tier2', text: 'Reach the Age of Dominion', target: 'ascend', reward: 12, done: (s) => s.tier >= 2 },
  { id: 'q-ad5', text: 'Watch 5 ads toward the Patron’s gift', target: 'agora', reward: 8, done: (s) => s.patron.ads >= 5, skippable: true },
  { id: 'q-gifts3', text: 'Own 3 different Pantheon gifts', target: 'ascend', reward: 12, done: (s) => Object.values(s.pantheon).filter((n) => n > 0).length >= 3 },
  { id: 'q-tier4', text: 'Reach the Age of Helios', target: 'ascend', reward: 15, done: (s) => s.tier >= 4 },
  { id: 'q-patron', text: 'Earn the Patron’s gift: ×2 Credits forever', target: 'agora', reward: 10, done: (s) => s.patron.ads >= 10, skippable: true },
  { id: 'q-tier8', text: 'Climb past the galaxy into the Aether', target: 'ascend', reward: 20, done: (s) => s.tier >= 8 },
];
