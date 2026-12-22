import { useEffect, useRef } from 'react';
import type { C2D } from '../world/ink';

/**
 * A small live drawing from the courtyard's own art: a station in its row, a
 * god in the Pantheon. Off-screen ones stop painting, and all of them run at 30
 * fps, so a long list costs about what's visible.
 */
export function Sprite({
  paint,
  width,
  height,
  className = '',
}: {
  /** Origin is the bottom centre. Keep it stable (useCallback) — it restarts the loop. */
  paint: (ctx: C2D, t: number) => void;
  width: number;
  height: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    c.width = width * dpr;
    c.height = height * dpr;
    const seed = Math.random() * 20;
    let raf = 0;
    let last = 0;
    const draw = (now: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.translate(width / 2, height);
      paint(ctx, now / 1000 + seed);
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 30) return;
      last = now;
      draw(now);
    };
    draw(performance.now()); // never blank, even before the observer reports
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      raf = e.isIntersecting ? requestAnimationFrame(frame) : 0;
    });
    io.observe(c);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [paint, width, height]);
  return <canvas ref={ref} className={`pointer-events-none block ${className}`} style={{ width, height }} aria-hidden />;
}
