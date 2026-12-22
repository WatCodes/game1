import { catFront, catLoaf, CALM, type Fur } from './cat';

/**
 * A single live cat on its own small canvas, for the places a cat appears
 * outside the courtyard: the intro, the away summary, tutorial bubbles.
 */
export function runPortrait(canvas: HTMLCanvasElement, fur: Fur, pose: 'front' | 'loaf', cssW: number, cssH: number, scale: number): () => void {
  const ctx = canvas.getContext('2d')!;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = cssW * dpr;
  canvas.height = cssH * dpr;
  let raf = 0;
  const seed = Math.random() * 9;
  const frame = (now: number) => {
    const t = now / 1000 + seed;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.translate(cssW / 2, cssH - 6);
    ctx.scale(scale, scale);
    const b = t % 3.7;
    const face = { ...CALM, blink: b < 0.16 ? Math.sin((b / 0.16) * Math.PI) : 0 };
    if (pose === 'loaf') catLoaf(ctx, fur, t, face);
    else catFront(ctx, fur, { t, face });
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
