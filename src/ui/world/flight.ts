import { ageFor } from './ages';
import { catFront, type Fur } from './cat';
import { boltPath, clamp, ell, hash, ink, INK, lerp, lightningPath, poly, rand, strokePts, TAU } from './ink';
import { paintStorm } from './props';
import { paintWonder } from './wonders';

/**
 * Leaving an age. The finished Wonder takes one last strike, and Walter rides
 * the bolt back up it: out of the old sky, through the dark, to where the next
 * age's title card is waiting. `cue` fires once at each beat.
 */
const STRIKE = 1.15;
export const FLIGHT_SECONDS = 3.5;

export function runFlight(canvas: HTMLCanvasElement, fromTier: number, fur: Fur, still: boolean, cue: (beat: 'strike' | 'arrive') => void): { skip: () => void; stop: () => void } {
  const ctx = canvas.getContext('2d')!;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const cssW = canvas.clientWidth;
  const cssH = canvas.clientHeight;
  canvas.width = cssW * dpr;
  canvas.height = cssH * dpr;
  const k = (cssW / 390) * dpr;
  const W = 390;
  const H = canvas.height / k;
  const age = ageFor(fromTier);
  const hz = H * 0.66;
  let t = still ? FLIGHT_SECONDS : 0;
  let last = performance.now();
  let raf = 0;
  let struck = still;
  let landed = false;
  let bolts: number[][][] = [];
  let tick = 0;

  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    if (!struck && t >= STRIKE) {
      struck = true;
      cue('strike');
    }
    if (!landed && t >= FLIGHT_SECONDS) {
      landed = true;
      cue('arrive');
    }
    const up = clamp((t - STRIKE) / (FLIGHT_SECONDS - STRIKE)); // how far through the climb
    const ease = up * up * (3 - 2 * up);
    const rise = Math.pow(up, 2.2) * H * 4;
    const jolt = t > STRIKE && t < STRIKE + 0.45 && !still ? (STRIKE + 0.45 - t) * 34 : 0;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.translate(rand(-jolt, jolt) * 0.5, rand(-jolt, jolt) * 0.5);

    // The old age, falling away.
    if (rise < H * 1.6) {
      const g = ctx.createLinearGradient(0, 0, 0, hz);
      age.sky.forEach((c, i, all) => g.addColorStop(i / (all.length - 1), c));
      ctx.fillStyle = g;
      ctx.fillRect(-20, -20, W + 40, H + 40);
      ctx.save();
      ctx.translate(0, rise);
      age.still(ctx, W, hz);
      age.live(ctx, W, hz, t);
      ctx.beginPath();
      ctx.ellipse(W / 2, hz + 190, W * 0.95, 200, 0, 0, TAU);
      ink(ctx, age.ground[0], 3);
      ctx.save();
      ctx.translate(W / 2, hz + 22);
      ctx.scale(1.55, 1.55);
      paintWonder(ctx, age, fromTier, 0, 0, 1, t);
      ctx.restore();
      ctx.restore();
      paintStorm(ctx, W, 26, clamp(t / 0.8) * (1 - up), t);
    }
    // Night comes in over everything on the way up.
    ctx.fillStyle = `rgba(20,12,51,${clamp(ease * 1.7)})`;
    ctx.fillRect(-20, -20, W + 40, H + 40);

    // Stars, streaking while he's fast and settling when he isn't.
    const speed = Math.sin(clamp(up) * Math.PI);
    const drift = Math.pow(up, 1.6) * H * 3 + Math.max(0, t - FLIGHT_SECONDS) * 9;
    ctx.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const depth = 0.35 + hash(i + 3) * 0.9;
      const y = (((hash(i) * H + drift * depth) % (H + 40)) + H + 40) % (H + 40) - 20;
      const x = hash(i + 77) * W;
      ctx.globalAlpha = clamp(ease * 1.4) * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + i)));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 1 - speed * 95 * depth);
      ctx.lineWidth = 1.2 + depth * 1.6;
      ctx.strokeStyle = i % 5 ? '#ffffff' : '#ffce2e';
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // The strike itself.
    if (struck && t < STRIKE + 0.5 && !still) {
      if (t > tick) {
        tick = t + 0.055;
        bolts = [0, 1, 2].map((i) => lightningPath(W / 2 + rand(-90, 90) * i, -20, W / 2, hz - 130, 60));
      }
      for (const b of bolts) strokePts(ctx, b, 20, 'rgba(255,206,46,.5)');
      for (const b of bolts) strokePts(ctx, b, 9, '#fff8d2');
      ctx.fillStyle = `rgba(255,250,220,${clamp((STRIKE + 0.35 - t) * 2.6) * 0.9})`;
      ctx.fillRect(-20, -20, W + 40, H + 40);
    }

    // Walter. On the ground, then on the lightning, then simply hovering.
    const park = H * 0.335;
    const crouch = clamp((t - STRIKE + 0.35) / 0.3) * (struck ? 0 : 1);
    const wy = struck ? lerp(hz + 96, park, 1 - Math.pow(1 - clamp((t - STRIKE) / 1.5), 3)) : hz + 96;
    const settle = clamp((t - FLIGHT_SECONDS + 0.5) / 0.8);
    const s = lerp(1.7, 2.15, ease);
    const wob = struck ? Math.sin(t * 9) * 5 * (1 - settle) + Math.sin(t * 1.6) * 5 * settle : 0;
    if (settle > 0) { // rays, once he's there
      ctx.save();
      ctx.translate(W / 2, park - 40);
      ctx.rotate(t * 0.12);
      for (let i = 0; i < 14; i++) {
        ctx.rotate(TAU / 14);
        poly(ctx, [-9, 0, -46, -H * 0.75, 46, -H * 0.75, 9, 0]);
        ctx.fillStyle = `rgba(255,206,46,${0.13 * settle})`;
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(W / 2 + wob, wy + Math.sin(t * 2.2) * 4 * settle);
    ctx.scale(s, s);
    if (struck) {
      for (let i = 0; i < 9; i++) { // sparks peeling off the back
        const p = (t * 2.6 + i / 9) % 1;
        ell(ctx, (hash(i) - 0.5) * 34, 14 + p * 60 * (0.35 + speed), (1 - p) * 4.4);
        ink(ctx, i % 2 ? '#ffce2e' : '#fff6c0', 1.6);
      }
      ctx.save();
      ctx.translate(0, 9);
      ctx.rotate(1.02 + Math.sin(t * 6) * 0.05 * (1 - settle));
      boltPath(ctx, 1.25);
      ink(ctx, '#ffce2e', 3);
      ctx.restore();
    }
    ctx.scale(1 + crouch * 0.14, 1 - crouch * 0.2);
    ctx.rotate(struck ? Math.sin(t * 7) * 0.04 * (1 - settle) : 0);
    catFront(ctx, fur, { t, face: { blink: t % 3.4 < 0.15 && settle > 0 ? 1 : 0, lookX: 0, lookY: struck ? -0.7 * (1 - settle) : -0.5, shock: 0, happy: settle >= 1 && t % 7 > 5 } });
    ctx.restore();
    ctx.strokeStyle = INK;
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return {
    skip: () => {
      if (t < FLIGHT_SECONDS) {
        struck = true;
        t = FLIGHT_SECONDS;
      }
    },
    stop: () => cancelAnimationFrame(raf),
  };
}
