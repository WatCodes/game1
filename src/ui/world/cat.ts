import { paintHat, type HatId } from './hats';
import { clamp, ell, ink, INK, poly, TAU, type C2D } from './ink';

/**
 * The cats. Three poses drawn from the same head, so any cat can do any job:
 * `front` (sitting, kneading, reaching up), `run` (side-on, for the wheel) and
 * `loaf` (asleep). Origin is the ground between the feet; about 66 units tall.
 */
export interface Fur {
  coat: string;
  shade: string;
  /** Tabby stripes. */
  stripe?: string;
  /** Muzzle, chest and paws. */
  white?: string;
  eye: string;
  /** Siamese points: a dark mask, ears, paws and tail. */
  points?: string;
  /** Calico patches, over one eye and one flank. */
  patch?: [string, string];
  hat?: HatId;
}

export const WALTER_FUR: Fur = { coat: '#35304a', shade: '#241f36', white: '#fff8ea', eye: '#b6ec4e' };
export const FURS: Fur[] = [
  { coat: '#f2933d', shade: '#cf6d22', stripe: '#c95f1c', white: '#ffe9c9', eye: '#7fdb5a' },
  { coat: '#9aa6bd', shade: '#74809a', stripe: '#626e89', eye: '#ffd23f' },
  { coat: '#fff1da', shade: '#e2c9a2', eye: '#5cc8f2' },
  { coat: '#a8693f', shade: '#7e4a2a', stripe: '#6b3c20', white: '#f7dcb8', eye: '#ffd23f' },
  { coat: '#5a5470', shade: '#423c57', eye: '#ffc23c' },
  { coat: '#f5c98a', shade: '#d6a05c', white: '#fffaf0', eye: '#58c9a5' },
];

export interface Face {
  /** 0 open … 1 shut. */
  blink: number;
  /** Where the pupils point, -1..1. */
  lookX: number;
  lookY: number;
  /** Startled: wide eyes, ears back, tail puffed. 0..1 */
  shock: number;
  happy: boolean;
}

/** Coats too dark for ink-coloured features to show on. */
const DARK = new Set(['#35304a', '#5a5470', '#3a3350', '#4b4560', '#7e4a2a']);
const isDark = (f: Fur) => DARK.has(f.coat);

export const CALM: Face = { blink: 0, lookX: 0, lookY: 0, shock: 0, happy: false };

function head(ctx: C2D, f: Fur, face: Face, t: number, tilt = 0, twitch = 0) {
  ctx.save();
  ctx.rotate(tilt);
  // ears
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 14, -11);
    ctx.rotate(s * (0.16 + face.shock * 0.55) + (s > 0 ? twitch : 0));
    poly(ctx, [-9, 4, s * 3, -17, 9, 4]);
    ink(ctx, f.points ?? (f.patch && s > 0 ? f.patch[1] : f.coat), 3);
    poly(ctx, [-4, 1, s * 2, -9, 4, 1]);
    ctx.fillStyle = '#f39aa2';
    ctx.fill();
    ctx.restore();
  }
  // skull: wide and a little flat, cheeks low
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.bezierCurveTo(17, -17, 25, -7, 24, 3);
  ctx.bezierCurveTo(23, 14, 11, 17, 0, 17);
  ctx.bezierCurveTo(-11, 17, -23, 14, -24, 3);
  ctx.bezierCurveTo(-25, -7, -17, -17, 0, -17);
  ink(ctx, f.coat, 3);
  ctx.save();
  ctx.clip();
  if (f.white) {
    ctx.fillStyle = f.white;
    ctx.beginPath(); // a blaze running down into the muzzle
    ctx.moveTo(0, -9);
    ctx.bezierCurveTo(3, 0, 16, 3, 16, 12);
    ctx.lineTo(12, 20);
    ctx.lineTo(-12, 20);
    ctx.lineTo(-16, 12);
    ctx.bezierCurveTo(-16, 3, -3, 0, 0, -9);
    ctx.fill();
  }
  if (f.points) {
    ell(ctx, 0, 6, 15, 13);
    ctx.fillStyle = f.points;
    ctx.fill();
  }
  if (f.patch) {
    ell(ctx, -15, -7, 14, 13);
    ctx.fillStyle = f.patch[0];
    ctx.fill();
    ell(ctx, 17, -12, 12, 9);
    ctx.fillStyle = f.patch[1];
    ctx.fill();
  }
  if (f.stripe) {
    ctx.strokeStyle = f.stripe;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const x of [-6, 0, 6]) {
      ctx.moveTo(x, -18);
      ctx.lineTo(x * 0.8, x ? -11 : -8);
    }
    for (const s of [-1, 1]) {
      ctx.moveTo(s * 25, 2);
      ctx.lineTo(s * 18, 4);
      ctx.moveTo(s * 24, 8);
      ctx.lineTo(s * 18, 8);
    }
    ctx.stroke();
  }
  ctx.restore();
  // eyes
  const open = 1 - face.blink;
  for (const s of [-1, 1]) {
    const x = s * 10.5;
    if (face.happy || open < 0.2) {
      ctx.beginPath();
      if (face.happy) ctx.arc(x, 2, 4.6, Math.PI * 1.1, Math.PI * 1.9);
      else ctx.arc(x, -2, 4.6, Math.PI * 0.15, Math.PI * 0.85);
      ctx.strokeStyle = isDark(f) ? '#fff8ea' : INK;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.stroke();
      continue;
    }
    const grow = 1 + face.shock * 0.28;
    ell(ctx, x, -0.5, 6.4 * grow, 6.8 * open * grow);
    ink(ctx, f.eye, 2.2);
    const p = 1 - face.shock * 0.5;
    ell(ctx, x + face.lookX * 2, -0.3 + face.lookY * 2, 3.6 * p, 5.2 * open * p);
    ctx.fillStyle = INK;
    ctx.fill();
    ell(ctx, x + face.lookX * 2 + 1.5, -2.6 + face.lookY * 2, 1.5 * open);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
  // nose, mouth
  poly(ctx, [-2.8, 5.6, 2.8, 5.6, 0, 8.6]);
  ctx.fillStyle = '#ef7d8b';
  ctx.fill();
  const line = (f.points || (isDark(f) && !f.white)) ? '#fff' : INK;
  ctx.strokeStyle = line;
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (face.shock > 0.4) {
    ctx.ellipse(0, 12, 2.4, 3, 0, 0, TAU);
  } else {
    ctx.moveTo(0, 8.6);
    ctx.quadraticCurveTo(-0.5, 12, -5, 11);
    ctx.moveTo(0, 8.6);
    ctx.quadraticCurveTo(0.5, 12, 5, 11);
  }
  ctx.stroke();
  // whiskers
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(s * 18, 8);
    ctx.lineTo(s * 31, 6 - face.shock * 3);
    ctx.moveTo(s * 18, 10.5);
    ctx.lineTo(s * 30, 12);
  }
  ctx.stroke();
  if (f.hat) paintHat(ctx, f.hat, t);
  ctx.restore();
}

function tail(ctx: C2D, f: Fur, x: number, y: number, sway: number, shock: number, side = 1) {
  const w = 7 + shock * 6;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + side * 20, y + 2, x + side * (22 + sway * 5), y - 16, x + side * (13 + sway * 9), y - 28 - shock * 8);
  };
  ctx.lineCap = 'round';
  path();
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 5.5;
  ctx.stroke();
  path();
  ctx.strokeStyle = f.points ?? f.patch?.[0] ?? f.coat;
  ctx.lineWidth = w;
  ctx.stroke();
}

function paw(ctx: C2D, x: number, y: number, f: Fur) {
  ell(ctx, x, y, 6.6, 5);
  ink(ctx, f.points ?? f.white ?? f.coat, 2.6);
}

export interface PoseOpts {
  t: number;
  face?: Face;
  /** Which way the tail falls and the head leans. */
  side?: 1 | -1;
  /** front: 0 = sat, otherwise forepaw height offsets [left, right]. */
  paws?: [number, number];
  /** 0..1: nose down into a bowl. */
  dip?: number;
}

export function catFront(ctx: C2D, f: Fur, o: PoseOpts) {
  const face = o.face ?? CALM;
  const side = o.side ?? 1;
  const breathe = Math.sin(o.t * 2.1) * 0.8;
  tail(ctx, f, side * 13, -7, Math.sin(o.t * 1.7), face.shock, side);
  // body
  ctx.beginPath();
  ctx.moveTo(-19 - breathe * 0.5, -2);
  ctx.bezierCurveTo(-23, -18, -14, -36, 0, -37 - breathe);
  ctx.bezierCurveTo(14, -36, 23, -18, 19 + breathe * 0.5, -2);
  ctx.quadraticCurveTo(0, 3, -19 - breathe * 0.5, -2);
  ink(ctx, f.coat, 3);
  ctx.save();
  ctx.clip();
  ell(ctx, side * 16, -10, 13, 26);
  ctx.fillStyle = f.shade;
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;
  if (f.patch) {
    ell(ctx, side * -15, -22, 11, 12);
    ctx.fillStyle = f.patch[1];
    ctx.fill();
  }
  if (f.stripe) {
    ctx.strokeStyle = f.stripe;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const y of [-25, -18, -11]) {
      for (const s of [-1, 1]) {
        ctx.moveTo(s * 24, y + 1);
        ctx.lineTo(s * 13, y + 3);
      }
    }
    ctx.stroke();
  }
  if (f.white) {
    ell(ctx, 0, -17, 9.5, 17);
    ctx.fillStyle = f.white;
    ctx.fill();
  }
  ctx.restore();
  const [l, r] = o.paws ?? [0, 0];
  if (l || r) {
    // Forelegs reaching: short sleeves so a lifted paw stays attached.
    for (const [x, up] of [[-9, l], [9, r]] as const) {
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, -14);
      ctx.lineTo(x * 1.1, -4 - up);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 13;
      ctx.stroke();
      ctx.strokeStyle = f.coat;
      ctx.lineWidth = 7.6;
      ctx.stroke();
    }
  }
  paw(ctx, -9 * (l || r ? 1.1 : 1), -3 - l, f);
  paw(ctx, 9 * (l || r ? 1.1 : 1), -3 - r, f);
  ctx.save();
  const dip = o.dip ?? 0;
  ctx.translate(0, -47 - breathe * 1.4 + dip * 24);
  const tw = Math.sin(o.t * 0.9 + side) > 0.96 ? Math.sin(o.t * 40) * 0.2 : 0;
  head(ctx, f, face, o.t, Math.sin(o.t * 0.8 + side) * 0.05, tw);
  ctx.restore();
}

/** Side-on gallop, facing right. `phase` drives the legs. */
export function catRun(ctx: C2D, f: Fur, phase: number, face: Face = CALM) {
  const bob = Math.sin(phase * 2) * 1.8;
  const leg = (x: number, off: number, back: boolean) => {
    const a = Math.sin(phase + off) * 0.85;
    ctx.save();
    ctx.translate(x, -17 + bob);
    ctx.rotate(a);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 12);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 11;
    ctx.stroke();
    ctx.strokeStyle = back ? f.shade : (f.points ?? f.white ?? f.coat);
    ctx.lineWidth = 5.8;
    ctx.stroke();
    ctx.restore();
  };
  leg(-13, 0.6, true);
  leg(11, 3.6, true);
  ctx.save();
  ctx.translate(-17, -24 + bob);
  ctx.rotate(-1.1 + Math.sin(phase) * 0.2);
  tail(ctx, f, 0, 0, Math.sin(phase * 0.7), face.shock, -1);
  ctx.restore();
  ell(ctx, 0, -22 + bob, 21, 11.5, Math.sin(phase * 2 + 1) * 0.08);
  ink(ctx, f.coat, 3);
  leg(-10, 3.4, false);
  leg(14, 0.4, false);
  ctx.save();
  ctx.translate(21, -34 + bob * 1.4);
  ctx.scale(0.82, 0.82);
  head(ctx, f, face, phase * 0.15, 0.05);
  ctx.restore();
}

/** Curled into a loaf. Asleep, unless `awake`: then its eyes follow `face`. */
export function catLoaf(ctx: C2D, f: Fur, t: number, face: Face = CALM, awake = false) {
  const b = Math.sin(t * 1.5) * 1.3;
  ctx.beginPath();
  ctx.moveTo(-25, -1);
  ctx.bezierCurveTo(-33, -26 - b, 28, -34 - b, 27, -4);
  ctx.quadraticCurveTo(26, 1, 0, 1);
  ctx.quadraticCurveTo(-22, 1, -25, -1);
  ink(ctx, f.coat, 3);
  if (f.stripe) {
    ctx.strokeStyle = f.stripe;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const x of [4, 12, 19]) {
      ctx.moveTo(x, -24 - b + (x - 4) * 0.35);
      ctx.lineTo(x + 1, -15 + (x - 4) * 0.2);
    }
    ctx.stroke();
  }
  ctx.save(); // tail wrapped round the front
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(25, -5);
  ctx.quadraticCurveTo(16, 4, -2, 0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.strokeStyle = f.shade;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(-15, -17 - b * 0.4);
  ctx.scale(0.9, 0.9);
  head(ctx, f, awake ? face : { ...face, blink: clamp(1 - face.shock) }, t, -0.12);
  ctx.restore();
}
