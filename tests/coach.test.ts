import { describe, expect, it } from 'vitest';
import { isTopmost, tipAnchors } from '../src/ui/coach';
import { MOMENT_ORDER } from '../src/content/tutorial';

/** Just enough of an element: something that can contain others. */
const node = (...inside: unknown[]) => {
  const n = { contains: (o: unknown): boolean => o === n || inside.some((i) => i === o || (i as Element).contains(o as Node)) };
  return n as unknown as Element;
};

describe('tips never cover the Buy buttons', () => {
  it('points the first purchase at the generator, never back at the dock, once the sheet is open', () => {
    expect(tipAnchors('credits', false)).toEqual(['sources']);
    expect(tipAnchors('credits', true)).toEqual(['first-source']);
  });

  it('holds every other tip until the sheet closes', () => {
    for (const id of MOMENT_ORDER.filter((m) => m !== 'credits')) {
      expect(tipAnchors(id, true), id).toBeNull();
      expect(tipAnchors(id, false), id).toHaveLength(1);
    }
  });
});

describe('what counts as hiding a control', () => {
  const buy = node();
  const card = node(buy);
  const bubble = node();
  const layer = node(bubble);
  const sheet = node();

  it('is not the tutorial’s own bubble — that once pinned it over the first Buy button', () => {
    expect(isTopmost(card, [bubble, buy, card], layer)).toBe(true);
  });

  it('is anything else on top', () => {
    expect(isTopmost(card, [sheet, card], layer)).toBe(false);
    expect(isTopmost(card, [bubble, sheet, card], layer)).toBe(false);
    expect(isTopmost(card, [], layer)).toBe(false);
  });
});
