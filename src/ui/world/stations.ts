import { catFront, catLoaf, catRun, FURS, type Face, type Fur } from './cat';
import { boltPath, ell, hash, ink, INK, lightningPath, poly, rr, strokePts, TAU, type C2D } from './ink';
import type { Age } from './ages';

/**
 * What each power source looks like, and the cat running it. Origin is the
 * ground at the station's centre; each is about 80 wide and 80 tall.
 */
type Draw = (ctx: C2D, a: Age, fur: Fur, face: Face, t: number, rate: number) => void;

const plinth = (ctx: C2D, a: Age, w: number, h = 12) => {
  rr(ctx, -w / 2, -h, w, h + 3, 4);
  ink(ctx, a.stoneShade);
  rr(ctx, -w / 2, -h - 1, w, 6, 3);
  ink(ctx, a.stone, 2.4);
};

const knead: Draw = (ctx, _a, fur, face, t, r) => {
  const p = Math.sin(t * 5 * r);
  ctx.save();
  ctx.translate(0, -12);
  catFront(ctx, fur, { t, face, paws: [Math.max(0, p) * 7, Math.max(0, -p) * 7] });
  ctx.restore();
  // The dough gives under whichever paw is down.
  ctx.beginPath();
  ctx.moveTo(-31, 0);
  ctx.bezierCurveTo(-37, -13, -22, -17 + Math.max(0, -p) * 5, -10, -14 + Math.max(0, -p) * 5);
  ctx.quadraticCurveTo(0, -19, 10, -14 + Math.max(0, p) * 5);
  ctx.bezierCurveTo(22, -17 + Math.max(0, p) * 5, 37, -13, 31, 0);
  ctx.quadraticCurveTo(0, 5, -31, 0);
  ink(ctx, '#ffe2a8');
  ctx.fillStyle = '#f2b866';
  for (const x of [-19, -3, 14]) {
    ell(ctx, x, -5, 2.4, 1.7);
    ctx.fill();
  }
};

const yarn: Draw = (ctx, a, fur, face, t, r) => {
  plinth(ctx, a, 74);
  ctx.save();
  ctx.translate(16, -34);
  ctx.save();
  ctx.rotate(t * 2.4 * r);
  ell(ctx, 0, 0, 22);
  ink(ctx, '#f0503c');
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#ffa08a';
  ctx.lineWidth = 2.4;
  for (const [rot, off] of [[0, -6], [0, 2], [1.1, -4], [1.1, 5], [2.2, 0], [2.2, 8]]) {
    ctx.save();
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, off, 24, 9, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
  ctx.restore();
  ctx.save();
  ctx.translate(-20, -12);
  ctx.scale(0.85, 0.85);
  catFront(ctx, fur, { t, face, side: -1, paws: [0, 10 + Math.sin(t * 7 * r) * 8] });
  ctx.restore();
};

const post: Draw = (ctx, a, fur, face, t, r) => {
  // A scratching post with a rotor on it.
  rr(ctx, 8, -66, 16, 66, 4);
  ink(ctx, '#e8c48b');
  ctx.strokeStyle = '#b98a4c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = -60; y < 0; y += 6) {
    ctx.moveTo(10, y);
    ctx.lineTo(22, y + 3);
  }
  ctx.stroke();
  rr(ctx, -4, -6, 40, 8, 3);
  ink(ctx, a.stoneShade);
  ctx.save();
  ctx.translate(16, -70);
  ctx.rotate(t * 3.2 * r);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(TAU / 4);
    poly(ctx, [0, -4, 27, -10, 27, 2, 0, 4]);
    ink(ctx, i % 2 ? a.accent : '#fff3dc', 2.6);
  }
  ell(ctx, 0, 0, 5);
  ink(ctx, '#ffce2e', 2.6);
  ctx.restore();
  ctx.save();
  ctx.translate(-16, 0);
  const s = Math.sin(t * 8 * r);
  catFront(ctx, fur, { t, face, side: -1, paws: [16 + s * 7, 22 - s * 7] });
  ctx.restore();
};

const wheel: Draw = (ctx, a, fur, face, t, r) => {
  const spin = t * 3.4 * r;
  poly(ctx, [-26, 2, -5, -40, 5, -40, 26, 2]);
  ink(ctx, a.stoneShade);
  ctx.save();
  ctx.translate(0, -42);
  ell(ctx, 0, 0, 37);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.stroke();
  ell(ctx, 0, 0, 37);
  ctx.strokeStyle = a.accent;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#fff3dc';
  ctx.lineWidth = 5;
  for (let i = 0; i < 9; i++) {
    const an = spin + (i / 9) * TAU;
    ctx.beginPath();
    ctx.arc(0, 0, 37, an, an + 0.16);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(-2, 33);
  ctx.scale(0.86, 0.86);
  catRun(ctx, fur, spin * 3.2, face);
  ctx.restore();
  ctx.restore();
};

const nap: Draw = (ctx, a, fur, face, t) => {
  // Asleep on a sun panel: the most cat way to generate electricity.
  poly(ctx, [-38, 0, -30, -20, 34, -20, 40, 0]);
  ink(ctx, '#2f63c9');
  ctx.strokeStyle = '#8fc0ff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (const k of [-0.5, 0, 0.5]) {
    ctx.moveTo(2 + k * 64, -19);
    ctx.lineTo(1 + k * 78, -1);
  }
  ctx.moveTo(-34, -10);
  ctx.lineTo(37, -10);
  ctx.stroke();
  rr(ctx, -40, -2, 82, 7, 3);
  ink(ctx, a.stoneShade, 2.6);
  ctx.save();
  ctx.translate(2, -14);
  catLoaf(ctx, fur, t, face);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.2 + Math.sin(t * 1.3) * 0.06;
  poly(ctx, [-14, -150, 18, -150, 44, -4, -40, -4]);
  ctx.fillStyle = '#fff2a0';
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.35 + i / 3) % 1;
    ctx.globalAlpha = Math.sin(p * Math.PI);
    ctx.font = `${9 + p * 7}px "Bagel Fat One", sans-serif`;
    ctx.fillText('z', -18 + p * 16 + Math.sin(p * 9) * 3, -44 - p * 26);
  }
  ctx.globalAlpha = 1;
};

const mill: Draw = (ctx, a, fur, face, t, r) => {
  poly(ctx, [2, 0, 8, -58, 28, -58, 34, 0]);
  ink(ctx, a.stone);
  poly(ctx, [4, -57, 18, -74, 32, -57]);
  ink(ctx, a.accent);
  rr(ctx, 13, -16, 10, 17, 5);
  ink(ctx, '#6b3c20', 2.4);
  ctx.save();
  ctx.translate(18, -52);
  ctx.rotate(t * 1.6 * r);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(TAU / 4);
    rr(ctx, 5, -8, 27, 12, 3);
    ink(ctx, '#fff3dc', 2.6);
    ctx.fillStyle = a.accent;
    ctx.fillRect(12, -6, 4, 8);
    ctx.fillRect(22, -6, 4, 8);
  }
  ell(ctx, 0, 0, 5);
  ink(ctx, '#ffce2e', 2.6);
  ctx.restore();
  ctx.save();
  ctx.translate(-20, 0);
  ctx.scale(0.88, 0.88);
  catFront(ctx, fur, { t, face, side: -1 });
  ctx.restore();
};

const fountain: Draw = (ctx, a, fur, face, t, r) => {
  ctx.save();
  ctx.translate(-22, 0);
  ctx.scale(0.86, 0.86);
  catFront(ctx, fur, { t, face, side: -1, paws: [0, Math.max(0, Math.sin(t * 3)) * 12] });
  ctx.restore();
  rr(ctx, 13, -40, 9, 34, 3);
  ink(ctx, a.stone);
  ctx.strokeStyle = '#bff2ff';
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(17.5, -44);
      ctx.quadraticCurveTo(17.5 + s * (9 + i * 6), -60 - i * 4, 17.5 + s * (15 + i * 8), -10);
      ctx.lineWidth = 3.4;
      ctx.setLineDash([9, 6]);
      ctx.lineDashOffset = -t * 60 * r;
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ell(ctx, 17.5, -42, 9, 4);
  ink(ctx, a.stoneShade, 2.6);
  rr(ctx, -10, -12, 55, 14, 6);
  ink(ctx, a.stoneShade);
  ell(ctx, 17.5, -11, 25, 5);
  ink(ctx, '#44c6ee', 2.4);
};

const hearth: Draw = (ctx, a, fur, face, t, r) => {
  ctx.save();
  ctx.translate(-22, 0);
  ctx.scale(0.88, 0.88);
  catFront(ctx, fur, { t, face: face.shock > 0.2 ? face : { ...face, happy: true }, side: -1 });
  ctx.restore();
  for (const [s, c] of [[1, '#f0503c'], [0.68, '#ff9a3d'], [0.38, '#ffe06a']] as const) {
    const w = Math.sin(t * 9 * r + s * 4) * 4;
    ctx.beginPath();
    ctx.moveTo(18 - 17 * s, -14);
    ctx.bezierCurveTo(18 - 23 * s, -38 * s - 12, 18 - 4 * s + w, -38 * s - 10, 18 + w, -56 * s - 12);
    ctx.bezierCurveTo(18 + 8 * s + w, -36 * s - 10, 18 + 24 * s, -34 * s - 12, 18 + 17 * s, -14);
    ctx.closePath();
    ink(ctx, c, s === 1 ? 3 : 0);
  }
  poly(ctx, [-6, -16, 42, -16, 35, 2, 1, 2]);
  ink(ctx, a.stoneShade);
  rr(ctx, -9, -19, 54, 7, 3);
  ink(ctx, a.stone, 2.6);
};

const orb: Draw = (ctx, a, fur, face, t, r) => {
  ctx.save();
  ctx.translate(-24, 0);
  ctx.scale(0.86, 0.86);
  catFront(ctx, fur, { t, face, side: -1 });
  ctx.restore();
  poly(ctx, [-4, 2, 4, -16, 34, -16, 42, 2]);
  ink(ctx, a.stoneShade);
  const p = 1 + Math.sin(t * 3 * r) * 0.06;
  ell(ctx, 19, -40, 25);
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ell(ctx, 19, -40, 14 * p);
  ctx.fillStyle = a.accent;
  ctx.fill();
  ell(ctx, 19, -40, 8 * p);
  ctx.fillStyle = '#fff7d0';
  ctx.fill();
  if (hash(Math.floor(t * 9)) > 0.35) {
    const an = hash(Math.floor(t * 9) + 3) * TAU;
    strokePts(ctx, lightningPath(19, -40, 19 + Math.cos(an) * 23, -40 + Math.sin(an) * 23, 9), 2, '#fff');
  }
  ctx.beginPath();
  ctx.arc(19, -40, 19, 3.6, 4.5);
  ctx.strokeStyle = 'rgba(255,255,255,.9)';
  ctx.lineWidth = 3;
  ctx.stroke();
};

const ring: Draw = (ctx, a, fur, face, t, r) => {
  ctx.save();
  ctx.translate(0, -2);
  ctx.scale(0.86, 0.86);
  catFront(ctx, fur, { t, face });
  ctx.restore();
  ctx.save();
  ctx.translate(0, -32);
  for (const [k, c, off] of [[0.34, a.accent, 0], [0.28, '#ffce2e', 1.4]] as const) {
    ctx.save();
    ctx.rotate(Math.sin(t * 0.9 + off) * 0.35 + (off ? 0.5 : -0.3));
    // Front half only: the cat sits inside the ring, not behind it.
    for (const [w, col] of [[9, INK], [4.4, c]] as const) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 41, 41 * k, 0, -0.15, Math.PI + 0.15);
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.strokeStyle = col;
      ctx.stroke();
    }
    const an = (t * 2.2 * r + off) % Math.PI;
    ell(ctx, Math.cos(an) * 41, Math.sin(an) * 41 * k, 5);
    ink(ctx, '#fff7d0', 2.4);
    ctx.restore();
  }
  ctx.restore();
};

const coil: Draw = (ctx, a, fur, face, t, r) => {
  ctx.save();
  ctx.translate(-22, 0);
  ctx.scale(0.86, 0.86);
  catFront(ctx, fur, { t, face, side: -1 });
  ctx.restore();
  poly(ctx, [6, 2, 12, -46, 28, -46, 34, 2]);
  ink(ctx, a.stoneShade);
  for (let i = 0; i < 4; i++) {
    rr(ctx, 8 + i * 1.2, -12 - i * 10, 24 - i * 2.4, 6, 3);
    ink(ctx, a.accent, 2.2);
  }
  ell(ctx, 20, -54, 16, 9);
  ink(ctx, '#ffce2e');
  if (hash(Math.floor(t * 7 * r)) > 0.3) {
    const s = hash(Math.floor(t * 7 * r) + 9) > 0.5 ? 1 : -1;
    strokePts(ctx, lightningPath(20 + s * 14, -56, 20 + s * 30, -84, 8), 3, '#fff6c0');
  }
};

/** Units owned at which a station visibly steps up. The later ones are ×2 milestones. */
export const STATION_STEPS = [10, 25, 50, 100, 200];
export const stationLevel = (owned: number) => STATION_STEPS.filter((n) => owned >= n).length;

/** How far the platform lifts whatever stands on it. */
export const stationRise = (level: number) => (level >= 2 ? 7 : 0);

/** What a station stands on: bare floor, a rug, then a platform with flags. */
export function paintStationBase(ctx: C2D, a: Age, level: number, t: number) {
  if (level >= 3) { // pennants, behind everything
    for (const s of [-1, 1]) {
      const x = s * 43;
      ctx.beginPath();
      ctx.moveTo(x, 4);
      ctx.lineTo(x, -76);
      ctx.lineCap = 'round';
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = level >= 4 ? '#ffce2e' : a.stone;
      ctx.stroke();
      const w = (k: number) => Math.sin(t * 3 - k * 1.5 + s) * 2.6 * k;
      ctx.beginPath();
      ctx.moveTo(x, -75);
      ctx.quadraticCurveTo(x - s * 9, -76 + w(0.6), x - s * 21, -67 + w(1));
      ctx.quadraticCurveTo(x - s * 9, -58 + w(0.6), x, -57);
      ctx.closePath();
      ink(ctx, a.accent, 2.6);
    }
  }
  if (level >= 2) {
    const trim = level >= 4 ? '#ffce2e' : a.stoneShade;
    ctx.beginPath();
    ctx.ellipse(0, -4, 48, 14, 0, Math.PI, 0);
    ctx.lineTo(48, 5);
    ctx.ellipse(0, 5, 48, 14, 0, 0, Math.PI);
    ctx.closePath();
    ink(ctx, trim);
    ell(ctx, 0, -4, 48, 14);
    ink(ctx, a.stone, 2.6);
    ell(ctx, 0, -4, 37, 10);
    ctx.fillStyle = a.accent;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (level === 1) {
    ell(ctx, 0, 2, 45, 13);
    ink(ctx, a.accent, 2.6);
    ell(ctx, 0, 2, 37, 10);
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/** The extras a grown station earns: an apprentice, then a crown of sparks. */
export function paintStationTop(ctx: C2D, level: number, i: number, face: Face, t: number) {
  if (level >= 4) {
    ctx.save();
    ctx.translate(i % 2 ? -37 : 37, 3);
    ctx.scale(0.46, 0.46);
    const p = Math.max(0, Math.sin(t * 5));
    catFront(ctx, FURS[(i * 2 + 3) % FURS.length], { t: t + 2, face, side: i % 2 ? -1 : 1, paws: [p * 12, (1 - p) * 5] });
    ctx.restore();
  }
  if (level >= 5) {
    for (let k = 0; k < 5; k++) {
      const an = t * 1.1 + (k / 5) * TAU;
      ctx.save();
      ctx.translate(Math.cos(an) * 34, -88 + Math.sin(an) * 8);
      boltPath(ctx, 0.2);
      ink(ctx, '#ffce2e', 2);
      ctx.restore();
    }
  }
}

/** A marked-out plot: something could stand here. `ready` when it can be built. */
export function paintPlot(ctx: C2D, ready: boolean, t: number) {
  ell(ctx, 0, 0, 42, 15);
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.fill();
  ctx.setLineDash([7, 6]);
  ctx.lineDashOffset = ready ? -t * 9 : 0;
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = `rgba(255,255,255,${ready ? 0.95 : 0.5})`;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(0, -13 + (ready ? Math.sin(t * 3) * 2.5 : 0));
  if (ready) {
    ell(ctx, 0, 0, 13);
    ink(ctx, '#ffce2e');
    ctx.fillStyle = INK;
    rr(ctx, -6.5, -1.7, 13, 3.4, 1.5);
    ctx.fill();
    rr(ctx, -1.7, -6.5, 3.4, 13, 1.5);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, -4, 5, Math.PI, 0);
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#e6dcc6';
    ctx.stroke();
    rr(ctx, -8.5, -4, 17, 13, 3);
    ink(ctx, '#e6dcc6', 2.8);
    ell(ctx, 0, 2, 2.2);
    ctx.fillStyle = INK;
    ctx.fill();
  }
  ctx.restore();
}

/** Station art per age, in source order (content/sources.ts). */
const LINEUP: Draw[][] = [
  [knead, yarn, post, wheel],
  [nap, mill, fountain, hearth],
  [orb, wheel, ring],
  [nap, coil, orb],
  [coil, nap, ring],
  [ring, coil, orb],
  [orb, mill, coil],
  [orb, ring, mill],
];

export const stationArt = (tier: number, i: number): Draw => {
  const row = LINEUP[Math.min(Math.max(tier, 0), LINEUP.length - 1)];
  return row[i % row.length];
};

/** The altar. `charge` fills the bolt from the bottom, like a battery. */
export function paintAltar(ctx: C2D, a: Age, t: number, charge: number, ready: boolean, squash: number) {
  poly(ctx, [-34, 6, -28, -12, 28, -12, 34, 6]);
  ink(ctx, a.stoneShade);
  poly(ctx, [-24, -10, -20, -34, 20, -34, 24, -10]);
  ink(ctx, a.stone);
  ctx.fillStyle = a.stoneShade;
  for (const x of [-12, -2, 8]) ctx.fillRect(x, -31, 4, 19);
  rr(ctx, -29, -42, 58, 11, 4);
  ink(ctx, a.stone);
  rr(ctx, -13, -40, 26, 5, 2);
  ctx.fillStyle = ready ? '#ffce2e' : a.stoneShade;
  ctx.fill();

  ctx.save();
  ctx.translate(0, -90 + Math.sin(t * 2.2) * 4);
  if (ready) {
    ctx.save(); // slow rays behind a full bolt
    ctx.rotate(t * 0.5);
    ctx.fillStyle = 'rgba(255,226,110,.5)';
    for (let i = 0; i < 9; i++) {
      ctx.rotate(TAU / 9);
      const l = 62 + Math.sin(t * 4 + i * 2) * 6;
      poly(ctx, [-5, -18, 0, -l, 5, -18]);
      ctx.fill();
    }
    ctx.restore();
  }
  const pulse = ready ? 1.12 + Math.sin(t * 6) * 0.05 : 1;
  ctx.scale(pulse * (1 + squash), pulse * (1 - squash));
  ctx.rotate(ready ? Math.sin(t * 9) * 0.03 : 0);
  boltPath(ctx, 1.18);
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.fill();
  ctx.save();
  ctx.clip();
  const top = 38 - 76 * charge;
  ctx.fillStyle = '#ffce2e';
  ctx.beginPath();
  ctx.moveTo(-30, 42);
  for (let x = -30; x <= 30; x += 5) ctx.lineTo(x, charge >= 1 ? -44 : top + Math.sin(x * 0.3 + t * 5) * 1.8);
  ctx.lineTo(30, 42);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.65)'; // a highlight down the lit edge
  poly(ctx, [9, -40, -15, 4, -9, 4, 14, -40]);
  if (charge > 0.5) ctx.fill();
  ctx.restore();
  boltPath(ctx, 1.18);
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}
