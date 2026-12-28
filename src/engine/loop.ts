import type { GameState } from './types';
import { dispatchGeneration, powerPerSec, runAutomation, tickDispatch } from './economy';
import { applyStageDecommission } from './megaproject';
import { tickMarket, tickMarketIndex } from './market';
import { settleOvercapacity, tickOrders } from './arbitrage';
import { researchModifiers, researchRate } from './research';
import { tickCrew } from './crew';
import { tickBoosts } from './shop';
import { tickAdOffers } from './adOffers';
import { settlePaid } from './store';
import { checkAchievements } from './achievements';
import { tickAccretion, tickLaunchWindow } from './tierTwists';

/**
 * Advance the simulation by dt seconds. Pure state mutation — no React, no
 * clocks (rand is injectable for deterministic tests). Milestones and other
 * derived values are computed on read, not stored.
 */
export function tick(s: GameState, dt: number, rand: () => number = Math.random): void {
  const mods = researchModifiers(s);
  const pps = powerPerSec(s, mods);
  const gain = pps * dt;
  // Dispatch Board: generation flows across the Sell / Project / Grid rails
  // instead of banking as Watts. runPower/lifetimePower still count the full
  // generation (Kardashev progress is about total power produced).
  dispatchGeneration(s, gain, mods);
  applyStageDecommission(s, mods); // completing a stage dismantles some sources
  s.runPower += gain;
  s.stats.lifetimePower += gain;
  tickMarket(s, dt);
  tickMarketIndex(s, dt, rand);
  // If generation fell (decommission, brownout, ascension) the battery may now
  // exceed capacity; refund the spill at cost rather than deleting paid-for Watts.
  settleOvercapacity(s);
  // Standing orders run here and only here — never in creditOffline.
  tickOrders(s);
  s.rp += researchRate(s) * dt;
  runAutomation(s, mods);
  tickDispatch(s, dt, rand);
  tickCrew(s, dt);
  tickBoosts(s, dt);
  tickAdOffers(s, dt, rand);
  settlePaid(s);
  checkAchievements(s);
  tickLaunchWindow(s, dt, rand);
  tickAccretion(s, dt, pps);
}
