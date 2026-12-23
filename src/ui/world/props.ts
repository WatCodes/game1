import type { Age } from './ages';
import { catLoaf, FURS, type Face } from './cat';
import { ell, hash, ink, INK, poly, rr, TAU, type C2D } from './ink';

/**
 * The small furniture of the courtyard, and what drifts through its air. None
 * of it means anything to the economy; it is here so the place looks lived in,
 * and so there is always something to poke.
 */

/** Kibble. Fill it and every loose cat comes running. */
export function paintBowl(ctx: C2D, a: Age, food: number) {
  if (food > 0.02) {
    ctx.fillStyle = '#a8693f';
    for (let i = 0; i < 12 * food; i++) {
      ell(ctx, (hash(i) - 0.5) * 30, -12 - hash(i + 9) * 7 * food, 4.2, 3.4);
      ink(ctx, i % 3 ? '#c98a4c' : '#a8693f', 1.8);
    }
  }
  poly(ctx, [-22, -12, 22, -12, 17, 3, -17, 3]);
  ink(ctx, a.accent);
  ell(ctx, 0, -12, 22, 4.6);
  ink(ctx, food > 0.02 ? 'rgba(0,0,0,0)' : a.stoneShade, 2.8);
  ctx.fillStyle = '#fff6e2'; // a paw print, so nobody else eats from it
  ell(ctx, 0, -2.5, 3.4, 2.7);
  ctx.fill();
  for (const x of [-4.4, 0, 4.4]) {
    ell(ctx, x, -6.4 + Math.abs(x) * 0.25, 1.4);
    ctx.fill();
  }
}

/** A cat tree with somebody asleep on top. Fills the fourth spot in three-source ages. */
export function paintCatTree(ctx: C2D, a: Age, t: number, face: Face, i: number) {
  rr(ctx, -30, -7, 60, 10, 4);
  ink(ctx, a.stoneShade);
  for (const [x, h] of [[-14, 38], [14, 66]]) {
    rr(ctx, x - 6, -h, 12, h - 5, 3);
    ink(ctx, '#e8c48b');
    ctx.strokeStyle = '#b98a4c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let y = -h + 6; y < -10; y += 6) {
      ctx.moveTo(x - 4.5, y);
      ctx.lineTo(x + 4.5, y + 2.5);
    }
    ctx.stroke();
  }
  rr(ctx, -34, -44, 36, 8, 4);
  ink(ctx, a.accent);
  const sw = Math.sin(t * 2.2) * 5; // a toy on a string
  ctx.beginPath();
  ctx.moveTo(-26, -37);
  ctx.lineTo(-26 + sw, -18);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ell(ctx, -26 + sw, -15, 5);
  ink(ctx, '#ff6fae', 2.4);
  rr(ctx, -10, -73, 50, 9, 4);
  ink(ctx, a.accent);
  ctx.save();
  ctx.translate(15, -73);
  ctx.scale(0.78, 0.78);
  catLoaf(ctx, FURS[(i + 1) % FURS.length], t, face);
  ctx.restore();
}

/** A lamp at the edge of the terrace. */
export function paintLamp(ctx: C2D, a: Age, t: number, i: number) {
  poly(ctx, [-9, 2, -4, -8, 4, -8, 9, 2]);
  ink(ctx, a.stoneShade, 2.6);
  rr(ctx, -2.6, -38, 5.2, 31, 2);
  ink(ctx, a.stone, 2.6);
  poly(ctx, [-11, -46, 11, -46, 6, -36, -6, -36]);
  ink(ctx, a.accent, 2.6);
  const w = Math.sin(t * 8 + i * 3) * 2;
  for (const [s, c] of [[1, '#ff9a3d'], [0.55, '#ffe58a']] as const) {
    ctx.beginPath();
    ctx.moveTo(-7 * s, -46);
    ctx.quadraticCurveTo(-9 * s, -55, w * s, -46 - 20 * s);
    ctx.quadraticCurveTo(9 * s, -55, 7 * s, -46);
    ctx.closePath();
    ink(ctx, c, s === 1 ? 2.4 : 0);
  }
}

/** The spark mouse: a loose bolt that thinks it's a rodent. Faces right. */
export function paintSpark(ctx: C2D, phase: number, gold: boolean, t: number) {
  const body = gold ? '#ffce2e' : '#8fe9ff';
  const hop = Math.abs(Math.sin(phase)) * 5;
  ctx.save();
  ctx.globalAlpha = 0.35 + Math.sin(t * 20) * 0.1;
  ell(ctx, 0, -9 - hop, 25, 19);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(0, -hop);
  ctx.beginPath(); // a tail with a bolt in it
  ctx.moveTo(-12, -7);
  ctx.lineTo(-20, -13);
  ctx.lineTo(-19, -5);
  ctx.lineTo(-30, -12 + Math.sin(phase * 2) * 3);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = body;
  ctx.stroke();
  for (const s of [-1, 1]) {
    ell(ctx, -3 + s * 7, -1.5 + Math.sin(phase * 2 + s) * 1.6, 3.4, 2.4);
    ink(ctx, body, 2);
  }
  ctx.beginPath();
  ctx.moveTo(16, -6);
  ctx.bezierCurveTo(10, -20, -13, -20, -14, -7);
  ctx.quadraticCurveTo(-13, 0, 0, 0);
  ctx.quadraticCurveTo(13, 0, 16, -6);
  ink(ctx, body, 2.8);
  ell(ctx, 1, -17, 6);
  ink(ctx, body, 2.6);
  ell(ctx, 1, -17, 2.8);
  ctx.fillStyle = '#ff9ab0';
  ctx.fill();
  ell(ctx, 9, -9, 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ell(ctx, 16.5, -6, 2.2);
  ctx.fillStyle = '#ff6f91';
  ctx.fill();
  ctx.restore();
}

/** What hangs in the air of each age, in front of everything. */
type Drift = (ctx: C2D, x: number, y: number, k: number, i: number, t: number) => void;
const petal = (color: string): Drift => (ctx, x, y, _k, i, t) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 1.4 + i);
  ell(ctx, 0, 0, 4.6, 2.3 * Math.abs(Math.cos(t * 2 + i)) + 0.7);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
};
const mote = (colors: string[], r: number): Drift => (ctx, x, y, k, i, t) => {
  ctx.globalAlpha = Math.sin(k * Math.PI) * (0.55 + 0.45 * Math.sin(t * 3 + i * 2));
  ell(ctx, x, y, r * (0.6 + hash(i) * 0.8));
  ctx.fillStyle = colors[i % colors.length];
  ctx.fill();
  ctx.globalAlpha = 1;
};
/** [how many, fall speed (negative rises), sideways pull, look] */
const AIR: [number, number, number, Drift][] = [
  [9, 0.055, 60, petal('#ffe9d2')], // almond blossom
  [8, 0.05, 90, petal('#eafff4')],
  [14, -0.05, 26, mote(['#ffd066', '#ffb347'], 2.6)], // fireflies
  [16, 0.06, 20, mote(['#ffffff'], 2)], // frost
  [16, -0.12, 30, mote(['#fff0a0', '#ff7a2e'], 2.4)], // embers
  [14, -0.045, 40, mote(['#b58cff', '#ff9a3d'], 2.4)],
  [16, -0.035, 30, mote(['#ffffff', '#64e0ff'], 2)],
  [11, 0.05, 60, petal('#ffb3d9')],
];

export function paintAir(ctx: C2D, tier: number, w: number, y0: number, y1: number, t: number) {
  const [n, v, pull, look] = AIR[Math.min(Math.max(tier, 0), AIR.length - 1)];
  for (let i = 0; i < n; i++) {
    const p = (((t * v * (0.7 + hash(i + 60) * 0.6) + hash(i)) % 1) + 1) % 1;
    const x = ((hash(i + 20) * (w + 80) + p * pull + Math.sin(t * 0.8 + i) * 12) % (w + 80)) - 40;
    look(ctx, x, y0 + (y1 - y0) * p, p, i, t);
  }
}

/** Storm clouds that roll in for a peak-demand window. `k` is how far in they are. */
export function paintStorm(ctx: C2D, w: number, top: number, k: number, t: number) {
  if (k < 0.01) return;
  ctx.save();
  ctx.translate(0, top - 74 * (1 - k));
  const lit = hash(Math.floor(t * 6)) > 0.86;
  for (const [row, color] of [[0, lit ? '#8f86d6' : '#4a4288'], [1, lit ? '#6d64b8' : '#332c66']] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.rect(-30, -60, w + 60, 74 - row * 16);
    for (let i = 0; i < 9; i++) {
      const x = -20 + i * 54 + Math.sin(t * 0.7 + i + row * 2) * 7 + row * 24;
      const r = 24 + hash(i + row * 13) * 12;
      ctx.moveTo(x + r, 14 - row * 16);
      ctx.arc(x, 14 - row * 16, r, 0, TAU);
    }
    ctx.fill();
  }
  ctx.restore();
}

/** Launch window open: a rocket leaves the pad behind the terrace. `s` is seconds since lift-off. */
export function paintRocket(ctx: C2D, x: number, hz: number, s: number) {
  const up = Math.pow(Math.max(0, s - 0.5), 2.1) * 15;
  for (let i = 0; i < 9; i++) { // the cloud it leaves
    const p = Math.min(1, s / 1.6 + i * 0.05);
    ctx.globalAlpha = Math.max(0, 1 - s / 4);
    ell(ctx, x + (hash(i) - 0.5) * 74 * p, hz + 2 - hash(i + 4) * 12, 8 + hash(i + 8) * 9 * p);
    ctx.fillStyle = i % 2 ? '#ffffff' : '#dbe8ff';
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(x + Math.sin(s * 40) * 0.7, hz - 4 - up);
  const l = 16 + Math.sin(s * 50) * 5;
  for (const [k, c] of [[1, '#ff7a2e'], [0.55, '#ffe58a']] as const) {
    poly(ctx, [-6 * k, 0, 0, l * k + 4, 6 * k, 0]);
    ink(ctx, c, k === 1 ? 2.2 : 0);
  }
  for (const f of [-1, 1]) {
    poly(ctx, [f * 7, -12, f * 15, 3, f * 5, 0]);
    ink(ctx, '#ff8a3d', 2.4);
  }
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.bezierCurveTo(12, -32, 9, -8, 7, 0);
  ctx.lineTo(-7, 0);
  ctx.bezierCurveTo(-9, -8, -12, -32, 0, -46);
  ink(ctx, '#f3f7ff', 2.6);
  ell(ctx, 0, -25, 4.4);
  ink(ctx, '#64c8ff', 2.2);
  ctx.restore();
}

/** The accretion disk, running hot. */
export function paintHeat(ctx: C2D, x: number, y: number, heat: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 10; i++) {
    ctx.rotate(TAU / 10);
    const l = 46 + heat * (16 + Math.sin(t * 9 + i * 2.3) * 9);
    poly(ctx, [-4 - heat * 3, -36, Math.sin(t * 5 + i) * 4, -l, 4 + heat * 3, -36]);
    ctx.fillStyle = i % 2 ? '#ffce2e' : '#ff7a2e';
    ctx.globalAlpha = heat * 0.85;
    ctx.fill();
  }
  ctx.restore();
}
