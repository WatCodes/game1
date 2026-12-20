import { describe, expect, it } from 'vitest';
import { shouldAskForReview } from '../src/platform/review';

describe('rating prompt timing', () => {
  it('asks after the first and third ascensions only', () => {
    expect(shouldAskForReview(0, [])).toBe(false);
    expect(shouldAskForReview(1, [])).toBe(true);
    expect(shouldAskForReview(2, [1])).toBe(false);
    expect(shouldAskForReview(3, [1])).toBe(true);
    expect(shouldAskForReview(4, [1, 3])).toBe(false);
  });

  it('never asks twice for the same moment', () => {
    expect(shouldAskForReview(1, [1])).toBe(false);
    expect(shouldAskForReview(3, [1, 3])).toBe(false);
  });
});
