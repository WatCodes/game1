import { isNative, nativePlugin } from './native';
import { storageRead, storageWrite } from './storage';

/**
 * The store's rating prompt. Electric Cats sat at three ratings for three
 * months because it never asked; ratings drive both search rank and whether a
 * visitor installs (audit, 2026-12-19).
 *
 * Asked only at the two moments a player has just felt the game work — right
 * after their first and third ascensions, once the celebration is dismissed —
 * and once per moment per install. Apple (three showings a year per person,
 * never in TestFlight) and Google both add their own cap, so asking is never a guarantee.
 */
const ASK_AT_ASCENSIONS = [1, 3];
const ASKED_KEY = 'kardashev:ui:review-asked';

interface FeedbackPlugin {
  requestReview(): Promise<void>;
}

/** Pure: whether to ask after reaching `ascensions`, given what's been asked. */
export function shouldAskForReview(ascensions: number, asked: number[]): boolean {
  return ASK_AT_ASCENSIONS.includes(ascensions) && !asked.includes(ascensions);
}

function readAsked(): number[] {
  try {
    const v = JSON.parse(storageRead(ASKED_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

/** Call when the ascension celebration closes. No-op on the web. */
export function maybeAskForReview(ascensions: number): void {
  if (!isNative()) return;
  const asked = readAsked();
  if (!shouldAskForReview(ascensions, asked)) return;
  storageWrite(ASKED_KEY, JSON.stringify([...asked, ascensions]));
  // A beat after the overlay closes, so the sheet doesn't land mid-animation.
  window.setTimeout(() => {
    void nativePlugin<FeedbackPlugin>('Feedback')?.requestReview().catch(() => {});
  }, 1200);
}
