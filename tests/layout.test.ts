import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The app supports iOS 15.0, and Safari only learned the `dvh` unit in 15.4.
 * With `height: 100dvh` alone, older WebKit drops the declaration and the
 * absolutely positioned game collapses to a 0 px frame — a blank screen.
 * Codex audit #04.
 */
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('app frame height', () => {
  it('never relies on dvh alone', () => {
    const src = [read('src/ui/App.tsx'), ...['IntroOverlay', 'Popup'].map((c) => read(`src/ui/components/${c}.tsx`))].join('\n');
    expect(src).not.toMatch(/\bh-dvh\b|\bmin-h-dvh\b|\bmax-h-dvh\b/);
  });

  it('declares a vh fallback before dvh', () => {
    const css = read('src/ui/theme/index.css');
    const block = css.slice(css.indexOf('.app-frame'), css.indexOf('}', css.indexOf('.app-frame')));
    expect(block.indexOf('100vh')).toBeGreaterThan(-1);
    expect(block.indexOf('100vh')).toBeLessThan(block.indexOf('100dvh'));
  });
});
