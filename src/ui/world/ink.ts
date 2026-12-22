/**
 * Drawing primitives for the illustrated world. One rule makes the whole scene
 * read as a single hand: anything you can touch or that matters gets a heavy
 * ink outline; scenery behind it gets none, so depth comes from line weight.
 */
export const INK = '#1a1230';
export type C2D = CanvasRenderingContext2D;

export const TAU = Math.PI * 2;
export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

/** A repeatable 0..1 value, for scenery that must not shuffle between frames. */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** A damped spring. `v` is the live value; `kick` it, or move `target`. */
export class Spring {
  v: number;
  vel = 0;
  constructor(
    public target = 0,
    private k = 260,
    private c = 14,
  ) {
    this.v = target;
  }
  kick(vel: number) {
    this.vel += vel;
  }
  step(dt: number) {
    // Semi-implicit Euler, sub-stepped so a dropped frame can't make it explode.
    const n = Math.ceil(dt / 0.012);
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.vel += (-this.k * (this.v - this.target) - this.c * this.vel) * h;
      this.v += this.vel * h;
    }
  }
}

/** Fill then outline the current path. */
export function ink(ctx: C2D, fill: string | CanvasGradient, width = 3) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (width > 0) {
    ctx.lineWidth = width;
    ctx.strokeStyle = INK;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

export function ell(ctx: C2D, x: number, y: number, rx: number, ry = rx, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
}

export function rr(ctx: C2D, x: number, y: number, w: number, h: number, r: number) {
  const q = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}

export function poly(ctx: C2D, pts: number[]) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}

/** The game's bolt, centred on 0,0, about 40×64 at size 1. */
export function boltPath(ctx: C2D, s = 1) {
  poly(ctx, [6, -32, -17, 5, -3, 5, -9, 32, 18, -8, 3, -8, 14, -32].map((n) => n * s));
}

/** A jagged strike between two points: midpoint displacement, plus forks. */
export function lightningPath(x0: number, y0: number, x1: number, y1: number, spread: number): number[][] {
  const split = (a: number[], b: number[], d: number): number[][] => {
    if (d < 5) return [a, b];
    const m = [(a[0] + b[0]) / 2 + rand(-d, d), (a[1] + b[1]) / 2 + rand(-d, d) * 0.35];
    return [...split(a, m, d / 2).slice(0, -1), ...split(m, b, d / 2)];
  };
  return split([x0, y0], [x1, y1], spread);
}

export function strokePts(ctx: C2D, pts: number[][], w: number, color: string) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.lineWidth = w;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}
