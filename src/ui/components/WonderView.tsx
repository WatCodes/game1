import { useEffect, useRef } from 'react';
import { ageFor } from '../world/ages';
import { paintBuilders, paintWonder } from '../world/wonders';

/** The Wonder up close: the same drawing that stands behind the courtyard. */
export function WonderView({ progress, tier, label, building }: { progress: number; tier: number; label: string; building: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef(progress);
  live.current = progress;
  const busy = useRef(building);
  busy.current = building;

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const age = ageFor(tier);
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const r = { width: c.clientWidth, height: c.clientHeight };
    c.width = r.width * dpr;
    c.height = r.height * dpr;
    const k = r.width / 330;
    const w = 330;
    const h = r.height / k;
    let shown = 0; // rises from nothing each time you open it
    let last = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      shown += (live.current - shown) * Math.min(1, dt * 3.2);
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      age.sky.forEach((s, i, all) => g.addColorStop(i / (all.length - 1), s));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = age.ground[0];
      ctx.beginPath();
      ctx.ellipse(w / 2, h + 40, w * 0.8, 72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(w / 2, h - 20);
      ctx.scale(1.02, 1.02);
      const site = paintWonder(ctx, age, tier, 0, 0, shown, now / 1000);
      if (site && busy.current) paintBuilders(ctx, site, now / 1000);
      ctx.restore();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [tier]);

  return <canvas ref={ref} className="card h-[176px] w-full" role="img" aria-label={label} />;
}
