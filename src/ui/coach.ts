import { MOMENTS, type MomentId } from '../content/tutorial';

/**
 * Where a tutorial tip may point, given whether the power-sources sheet is open.
 * First match that can be seen wins; null means wait.
 *
 * A tip must never sit on the Buy buttons. The first-purchase beat therefore
 * points at the generator once the sheet is open, never back at the dock, and
 * every other beat waits for the sheet to close: they are drawn just above the
 * dock, which is exactly where the sheet keeps its buttons on a short phone.
 */
export function tipAnchors(id: MomentId, sheetOpen: boolean): string[] | null {
  if (id === 'credits') return [sheetOpen ? 'first-source' : MOMENTS.credits.anchor];
  return sheetOpen ? null : [MOMENTS[id].anchor];
}

/**
 * Whether `el` is the first thing at a point, looking straight through `layer`.
 * `stack` is `document.elementsFromPoint`, topmost first.
 *
 * The tutorial has to ignore itself here. Its own bubble once covered the
 * generator it was about to point at, so the generator read as hidden, so the
 * bubble stayed, on top of the only button that would have dismissed it.
 */
export function isTopmost(el: Pick<Node, 'contains'>, stack: Element[], layer: Pick<Node, 'contains'> | null): boolean {
  const top = stack.find((e) => !layer?.contains(e));
  return !!top && el.contains(top);
}
