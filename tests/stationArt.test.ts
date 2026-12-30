import { describe, expect, it } from 'vitest';
import { ageFor } from '../src/ui/world/ages';
import { CALM, FURS } from '../src/ui/world/cat';
import type { C2D } from '../src/ui/world/ink';
import { stationArt } from '../src/ui/world/stations';

/** A canvas that only remembers the words drawn on it. */
function wordsOnly() {
  const words: string[] = [];
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (o, k) => (k === 'fillText' || k === 'strokeText' ? (w: string) => words.push(w) : k in o ? o[k] : () => ({ addColorStop: () => {} })),
    set: (o, k, v) => ((o[k] = v), true),
  });
  return { ctx: ctx as unknown as C2D, words };
}

describe('station art', () => {
  // A sleeping cat earns nothing (docs/CREW.md), so Zs mean "wake me" and only
  // the world draws them, over a cat that really has stopped.
  it('never draws a working cat snoring', () => {
    for (let tier = 0; tier < 8; tier++) {
      for (let slot = 0; slot < 4; slot++) {
        const { ctx, words } = wordsOnly();
        stationArt(tier, slot)(ctx, ageFor(tier), FURS[0], CALM, 1.3, 1);
        expect(words.filter((w) => /z/i.test(w)), `tier ${tier} slot ${slot}`).toEqual([]);
      }
    }
  });
});
