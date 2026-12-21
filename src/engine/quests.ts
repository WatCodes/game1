import type { GameState, Id } from './types';
import { QUESTS, type Quest } from '../content/quests';

/**
 * Quest chain progress (docs/LEGACY.md). Only completions are stored; each
 * quest's condition is read from state, so a goal met offline or before the
 * chain reached it completes the moment the chain arrives.
 */

export function currentQuest(s: GameState): Quest | null {
  const done = new Set(s.quests);
  return QUESTS.find((q) => !done.has(q.id)) ?? null;
}

export function questReward(s: GameState, q: Quest): number {
  const cheapest = Object.values(s.sources)[0];
  return cheapest ? Math.ceil(cheapest.baseCost * q.reward) : 0;
}

/**
 * Complete every quest at the head of the chain whose goal is met, paying each
 * reward. Returns what completed, so the UI can celebrate it.
 */
export function advanceQuests(s: GameState): { quest: Quest; credits: number }[] {
  const out: { quest: Quest; credits: number }[] = [];
  for (let q = currentQuest(s); q && q.done(s); q = currentQuest(s)) {
    const credits = questReward(s, q);
    s.credits += credits;
    s.quests.push(q.id);
    out.push({ quest: q, credits });
  }
  return out;
}

/** Skip an ad quest without its reward. Only ad quests can be skipped. */
export function skipQuest(s: GameState, id: Id): boolean {
  const q = currentQuest(s);
  if (!q || q.id !== id || !q.skippable) return false;
  s.quests.push(q.id);
  return true;
}
