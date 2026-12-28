import { CONFIG } from '../content/config';
import type { GameState, Num } from './types';
import { offlineSeconds } from './formulas';
import { dispatchGeneration, powerPerSec } from './economy';
import { applyStageDecommission } from './megaproject';
import { tickMarket } from './market';
import { researchModifiers, researchRate } from './research';
import { refillLaunches, restCrew } from './crew';
import { tickBoosts } from './shop';

export interface OfflineSummary {
  seconds: number;
  powerGained: Num;
  projectGained: Num;
  creditsGained: Num;
  rpGained: Num;
}

export function offlineCap(s: GameState): number {
  return CONFIG.OFFLINE_CAP_SECONDS + researchModifiers(s).offlineBonusSeconds;
}

/**
 * Credit elapsed real time since the last save, capped. Advances lastSaved so a
 * second call cannot double-credit. Returns null for gaps too short to matter.
 *
 * The window is credited in segments split at each boost's expiry: a 15-minute
 * boost pays boosted for its 15 minutes and no longer. It used to expire every
 * boost first and credit the whole window unboosted, so one second more than
 * a boost's remaining time halved the payout — 899 s away paid double, 900 s
 * paid single (Codex audit #13). Inside each segment, generation is split
 * across the Dispatch Board rails (Sell → CR, Project → committed) as in the
 * live loop. Market standing orders do not run here: the market settles to its
 * mean while you're away (docs/MARKET.md).
 */
export function creditOffline(s: GameState, nowMs: number): OfflineSummary | null {
  const elapsed = offlineSeconds(nowMs - s.lastSaved, offlineCap(s));
  s.lastSaved = nowMs;
  if (elapsed < CONFIG.OFFLINE_MIN_SECONDS) return null;
  restCrew(s); // cats never sleep through away time — docs/CREW.md
  refillLaunches(s, elapsed);
  const creditsBefore = s.credits;
  let gain = 0;
  let routed = 0;
  let rpGained = 0;
  const cuts = [s.boosts.surgeLeft, s.boosts.powerLeft, s.boosts.rpLeft]
    .filter((t) => t > 0 && t < elapsed)
    .sort((x, y) => x - y);
  let at = 0;
  for (const end of [...cuts, elapsed]) {
    const dt = end - at;
    if (dt <= 0) continue;
    const mods = researchModifiers(s);
    const segGain = powerPerSec(s, mods) * dt;
    // Research accrues while away, at a reduced share of the live rate. The
    // rate is read *before* the rails run so a window cannot pay RP on research
    // bought during the same window.
    const segRp = researchRate(s) * CONFIG.OFFLINE_RP_RATE * dt;
    s.rp += segRp;
    routed += dispatchGeneration(s, segGain, mods).routed;
    applyStageDecommission(s, mods); // stages an away window completes still cost sources
    s.runPower += segGain;
    s.stats.lifetimePower += segGain;
    tickMarket(s, dt);
    tickBoosts(s, dt);
    gain += segGain;
    rpGained += segRp;
    at = end;
  }
  const summary: OfflineSummary = {
    seconds: elapsed,
    powerGained: gain, // total generated while away (informational)
    projectGained: routed,
    creditsGained: s.credits - creditsBefore, // Sell rail income
    rpGained,
  };
  // RP counts as a reason to show the summary: a parked save with no generation
  // still banks research, and silently swallowing it is the bug this replaced.
  return gain > 0 || summary.creditsGained > 0 || rpGained > 0 ? summary : null;
}
