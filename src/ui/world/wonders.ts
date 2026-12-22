import type { Age } from './ages';
import { catFront, catLoaf } from './cat';
import { ell, ink, INK, lerp, poly, rr, TAU, type C2D } from './ink';

/**
 * The eight Wonders. Each is its own building, put up piece by piece by the
 * player's progress: five stages (content/megaprojects.ts), a few pieces each.
 * What isn't built yet is chalked in, so there is always something visibly
 * unfinished. Origin is the ground at the centre; about 140 wide, 125 tall.
 */
interface Piece {
  /** Lays down the path. */
  path: (c: C2D) => void;
  fill: (a: Age) => string;
  /** Top and bottom, for the rising reveal. */
  y0: number;
  y1: number;
  x: number;
  /** Detail drawn on top once it stands. */
  deco?: (c: C2D, a: Age, t: number) => void;
}

type Fill = 'stone' | 'shade' | 'accent' | (string & {});
const paint = (f: Fill) => (a: Age) => (f === 'stone' ? a.stone : f === 'shade' ? a.stoneShade : f === 'accent' ? a.accent : f);

const box = (x: number, y: number, w: number, h: number, f: Fill, r = 2, deco?: Piece['deco']): Piece => ({
  path: (c) => rr(c, x, y, w, h, r), fill: paint(f), y0: y, y1: y + h, x: x + w / 2, deco,
});
const shape = (pts: number[], f: Fill, deco?: Piece['deco']): Piece => {
  const xs = pts.filter((_, i) => i % 2 === 0);
  const ys = pts.filter((_, i) => i % 2 === 1);
  return { path: (c) => poly(c, pts), fill: paint(f), y0: Math.min(...ys), y1: Math.max(...ys), x: (Math.min(...xs) + Math.max(...xs)) / 2, deco };
};
const oval = (x: number, y: number, rx: number, ry: number, f: Fill, deco?: Piece['deco']): Piece => ({
  path: (c) => ell(c, x, y, rx, ry), fill: paint(f), y0: y - ry, y1: y + ry, x, deco,
});
const curve = (y0: number, y1: number, x: number, f: Fill, path: Piece['path'], deco?: Piece['deco']): Piece => ({ path, fill: paint(f), y0, y1, x, deco });

const bolt = (c: C2D, x: number, y: number, s: number, fill = '#ffce2e') => {
  c.save();
  c.translate(x, y);
  poly(c, [6, -32, -17, 5, -3, 5, -9, 32, 18, -8, 3, -8, 14, -32].map((n) => n * s));
  ink(c, fill, 2.6);
  c.restore();
};

interface Wonder {
  stages: Piece[][];
  /** Behind and in front of the building, once it is finished. */
  back?: (c: C2D, a: Age, t: number) => void;
  front?: (c: C2D, a: Age, t: number) => void;
  /** A piece of the last stage that isn't a shape, faded in by its progress. */
  spirit?: (c: C2D, a: Age, t: number, p: number) => void;
}

const flute: (x: number) => Piece['deco'] = (x) => (c, a) => {
  c.fillStyle = a.stoneShade;
  c.fillRect(x + 0.8, -56, 2.6, 38);
};

const WONDERS: Wonder[] = [
  {
    // The Temple of Zeus
    stages: [
      [box(-66, -8, 132, 9, 'shade'), box(-60, -16, 120, 9, 'stone')],
      [-45, -27, -9, 9, 27, 45].map((x) => box(x - 5, -58, 10, 42, 'stone', 2, flute(x))),
      [box(-58, -68, 116, 11, 'stone', 2, (c, a) => {
        c.fillStyle = a.accent;
        for (let i = 0; i < 9; i++) c.fillRect(-50 + i * 12, -64.5, 5, 4);
      })],
      [shape([-64, -68, 0, -97, 64, -68], 'shade', (c, a) => {
        ell(c, 0, -78, 6);
        ink(c, a.accent, 2);
      }), box(-3, -104, 6, 9, 'stone')],
      [],
    ],
    spirit: (c, _a, t, p) => {
      c.globalAlpha = p >= 1 ? 1 : 0.35 + p * 0.5;
      bolt(c, 0, -122 + Math.sin(t * 2) * 1.6, 0.52, p >= 1 ? '#ffce2e' : '#fff');
      c.globalAlpha = 1;
    },
  },
  {
    // The Nine Roads: a great bridge, and the towers that talk across it
    stages: [
      [shape([-72, 2, -66, -16, -44, -16, -40, 2], 'shade'), shape([40, 2, 44, -16, 66, -16, 72, 2], 'shade')],
      [
        curve(-44, 2, 0, 'stone', (c) => {
          c.beginPath();
          c.moveTo(-60, 2);
          c.lineTo(-60, -44);
          c.lineTo(60, -44);
          c.lineTo(60, 2);
          for (const x of [40, 0, -40]) {
            c.lineTo(x + 14, 2);
            c.lineTo(x + 14, -18);
            c.arc(x, -18, 14, 0, Math.PI, true);
            c.lineTo(x - 14, 2);
          }
          c.closePath();
        }),
        box(-66, -50, 132, 9, 'shade'),
      ],
      [-28, 28].flatMap((x) => [box(x - 10, -66, 20, 17, 'stone', 2, (c) => {
        rr(c, x - 3, -59, 6, 10, 3);
        c.fillStyle = '#6b3c20';
        c.fill();
      }), shape([x - 14, -65, x, -78, x + 14, -65], '#e0683a')]),
      [-55, 55].flatMap((x) => [box(x - 7, -92, 14, 43, 'stone'), box(x - 9, -103, 18, 12, '#ffe9a0', 3, (c, _a, t) => {
        ell(c, x, -97, 3.4 + Math.sin(t * 4 + x) * 0.7);
        c.fillStyle = '#ff9a3d';
        c.fill();
      }), shape([x - 12, -102, x, -114, x + 12, -102], 'accent')]),
      [box(-11, -96, 6, 47, 'stone'), box(5, -96, 6, 47, 'stone'), box(-17, -106, 34, 11, 'accent', 3)],
    ],
    front: (c, _a, t) => {
      for (let i = 0; i < 4; i++) { // carts on every road
        const x = ((t * (14 + i * 3) + i * 41) % 132) - 66;
        const d = i % 2 ? -x : x;
        rr(c, d - 5, -57, 10, 6, 2);
        ink(c, ['#ffce2e', '#f0703c', '#5fd6ff', '#fff6e2'][i], 1.8);
      }
      for (const s of [-1, 1]) { // the towers signalling
        const p = (t * 0.7 + (s > 0 ? 0.5 : 0)) % 1;
        c.globalAlpha = 1 - p;
        ell(c, s * 55, -97, 6 + p * 20);
        c.lineWidth = 2.4;
        c.strokeStyle = '#ffce2e';
        c.stroke();
      }
      c.globalAlpha = 1;
      bolt(c, 0, -122 + Math.sin(t * 2) * 1.6, 0.42);
    },
  },
  {
    // The World Hearth
    stages: [
      [box(-60, -9, 120, 11, 'shade'), box(-50, -18, 100, 10, 'stone')],
      [-38, -19, 0, 19, 38].map((x) => oval(x, -23, 9.5, 7, x % 38 ? 'stone' : 'shade')),
      [shape([-14, -26, -9, -48, 9, -48, 14, -26], 'shade'), shape([-54, -66, 54, -66, 34, -46, -34, -46], 'accent', (c, a) => {
        c.fillStyle = a.stone;
        for (let i = 0; i < 6; i++) {
          poly(c, [-41 + i * 14, -62, -29 + i * 14, -62, -35 + i * 14, -53]);
          c.fill();
        }
      })],
      [box(-60, -72, 120, 8, 'stone', 4), ...[-48, 48].map((x) => shape([x - 5, -72, x + (x < 0 ? -9 : 9), -96, x + 5, -72], '#ffce2e'))],
      [],
    ],
    spirit: (c, _a, t, p) => {
      const g = 0.25 + p * 0.75;
      for (const [s, col] of [[1, '#f0503c'], [0.7, '#ff9a3d'], [0.42, '#ffe06a'], [0.2, '#fffbe0']] as const) {
        const w = Math.sin(t * 7 + s * 5) * 5 * g;
        const k = s * g;
        c.beginPath();
        c.moveTo(-34 * k, -72);
        c.bezierCurveTo(-46 * k, -92 * k - 28, -10 * k + w, -100 * k - 14, w * 1.3, -62 * k - 66);
        c.bezierCurveTo(16 * k + w, -96 * k - 14, 46 * k, -88 * k - 28, 34 * k, -72);
        c.closePath();
        ink(c, col, s === 1 ? 3 : 0);
      }
    },
    front: (c, _a, t) => {
      for (let i = 0; i < 7; i++) {
        const p = (t * 0.45 + i / 7) % 1;
        c.globalAlpha = 1 - p;
        ell(c, Math.sin(i * 2.4 + p * 5) * 26, -84 - p * 62, 2.6 * (1 - p) + 0.8);
        c.fillStyle = '#ffe06a';
        c.fill();
      }
      c.globalAlpha = 1;
    },
  },
  {
    // The Sunbeam Swarm: a foundry that throws mirrors into the sky
    stages: [
      [box(-58, -8, 116, 10, 'shade'), curve(-30, -8, -36, 'stone', (c) => {
        c.beginPath();
        c.arc(-36, -8, 20, Math.PI, TAU);
        c.closePath();
      }), curve(-30, -8, 36, 'stone', (c) => {
        c.beginPath();
        c.arc(36, -8, 20, Math.PI, TAU);
        c.closePath();
      })],
      [shape([-12, -8, -5, -66, 5, -66, 12, -8], 'stone', (c, a) => {
        c.strokeStyle = a.stoneShade;
        c.lineWidth = 2.4;
        c.beginPath();
        for (let i = 0; i < 4; i++) {
          c.moveTo(-10 + i * 1.4, -16 - i * 13);
          c.lineTo(9 - i * 1.4, -26 - i * 12);
        }
        c.stroke();
      })],
      [curve(-94, -58, 0, 'accent', (c) => {
        c.beginPath();
        c.arc(0, -76, 18, 0, TAU);
        c.moveTo(11, -76);
        c.arc(0, -76, 11, 0, TAU, true);
      })],
      [-1, 1].flatMap((s) => [shape([s * 20, -84, s * 40, -90, s * 40, -68, s * 20, -70], '#3f7fe0', (c) => {
        c.strokeStyle = '#a8ceff';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(s * 30, -87);
        c.lineTo(s * 30, -69);
        c.moveTo(s * 20, -77);
        c.lineTo(s * 40, -79);
        c.stroke();
      }), shape([s * 43, -91, s * 63, -97, s * 63, -65, s * 43, -68], '#3f7fe0')]),
      [oval(0, -76, 9, 9, '#ffce2e')],
    ],
    back: (c, _a, t) => swarm(c, t, false),
    front: (c, _a, t) => swarm(c, t, true),
  },
  {
    // The Great Sunbed: the sun, tucked in
    stages: [
      [shape([-40, 2, -28, -22, 28, -22, 40, 2], 'shade'), box(-50, -28, 100, 8, 'stone', 4)],
      [curve(-70, -26, -30, 'stone', (c) => {
        c.beginPath();
        c.moveTo(0, -26);
        c.bezierCurveTo(-36, -24, -60, -42, -60, -70);
        c.lineTo(-48, -70);
        c.bezierCurveTo(-46, -50, -26, -38, 0, -38);
        c.closePath();
      })],
      [curve(-70, -26, 30, 'stone', (c) => {
        c.beginPath();
        c.moveTo(0, -26);
        c.bezierCurveTo(36, -24, 60, -42, 60, -70);
        c.lineTo(48, -70);
        c.bezierCurveTo(46, -50, 26, -38, 0, -38);
        c.closePath();
      })],
      [-1, 1].flatMap((s) => [0, 1, 2].map((i) => shape([s * (56 - i * 9), -58 + i * 12, s * (76 - i * 12), -70 + i * 15, s * (70 - i * 13), -50 + i * 13], 'accent'))),
      [],
    ],
    spirit: (c, _a, t, p) => {
      const y = -80 + (1 - p) * 10 + Math.sin(t * 1.3) * 1.5;
      c.save();
      c.translate(0, y);
      c.globalAlpha = 0.3 + p * 0.7;
      c.save();
      c.rotate(t * 0.12);
      c.fillStyle = '#ff9a2e';
      for (let i = 0; i < 12; i++) {
        c.rotate(TAU / 12);
        poly(c, [-7, -36, 0, -49 - Math.sin(t * 2 + i) * 3, 7, -36]);
        ink(c, '#ff9a2e', 2.4);
      }
      c.restore();
      ell(c, 0, 0, 37);
      ink(c, '#ffd84f', 3);
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.lineCap = 'round';
      c.beginPath();
      for (const s of [-1, 1]) {
        c.moveTo(s * 13 - 7, -4);
        c.quadraticCurveTo(s * 13, 3, s * 13 + 7, -4);
      }
      c.moveTo(-5, 10);
      c.quadraticCurveTo(0, 14, 5, 10);
      c.stroke();
      for (const s of [-1, 1]) {
        ell(c, s * 23, 7, 5, 3.4);
        c.fillStyle = '#ff9a5c';
        c.fill();
      }
      c.restore();
      c.globalAlpha = 1;
    },
    front: (c, _a, t) => {
      c.fillStyle = '#fff';
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.28 + i / 3) % 1;
        c.globalAlpha = Math.sin(p * Math.PI);
        c.font = `${11 + p * 9}px "Bagel Fat One", sans-serif`;
        c.lineWidth = 3;
        c.strokeStyle = INK;
        c.strokeText('z', 34 + p * 16, -104 - p * 24);
        c.fillText('z', 34 + p * 16, -104 - p * 24);
      }
      c.globalAlpha = 1;
    },
  },
  {
    // The Shkadov Prowl: strap an engine to a star, then steer it
    stages: [
      [box(-52, -9, 104, 11, 'shade'), shape([-22, -9, -14, -34, 14, -34, 22, -9], 'stone')],
      [curve(-112, -40, -46, 'stone', (c) => {
        c.beginPath();
        c.moveTo(-30, -36);
        c.bezierCurveTo(-72, -54, -72, -100, -30, -116);
        c.bezierCurveTo(-54, -98, -54, -56, -30, -36);
        c.closePath();
      })],
      [shape([30, -88, 58, -100, 58, -54, 30, -66], 'accent'), box(56, -102, 8, 50, 'shade', 3)],
      [shape([-4, -116, 10, -132, 16, -108], 'accent'), shape([-4, -38, 10, -24, 16, -44], 'accent')],
      [],
    ],
    spirit: (c, _a, t, p) => {
      if (p >= 1) {
        for (const [s, col] of [[1, '#7a5bff'], [0.6, '#64e0ff'], [0.3, '#fff']] as const) {
          const l = (34 + Math.sin(t * 16 + s * 8) * 6) * s;
          poly(c, [65, -77 - 15 * s, 65 + l, -77, 65, -77 + 15 * s]);
          ink(c, col, s === 1 ? 2.6 : 0);
        }
      }
      c.globalAlpha = 0.3 + p * 0.7;
      ell(c, 0, -76, 27 + Math.sin(t * 3) * 0.8);
      ink(c, '#ffb545', 3);
      c.save();
      c.clip();
      c.fillStyle = '#ffe08a';
      for (let i = 0; i < 4; i++) {
        ell(c, ((t * 14 + i * 22) % 80) - 40, -92 + i * 11, 13, 3.4);
        c.fill();
      }
      c.restore();
      c.globalAlpha = 1;
    },
  },
  {
    // The Galactic Cradle: rock a galaxy to sleep
    stages: [
      [curve(-14, 4, 0, 'shade', (c) => {
        c.beginPath();
        c.moveTo(-66, -14);
        c.quadraticCurveTo(0, 18, 66, -14);
        c.lineTo(60, -20);
        c.quadraticCurveTo(0, 6, -60, -20);
        c.closePath();
      })],
      [-1, 1].flatMap((s) => [box(s * 50 - 5, -78, 10, 62, 'stone'), oval(s * 50, -82, 8, 8, '#ffce2e')]),
      [box(-50, -26, 100, 9, 'accent', 3), ...[-30, -10, 10, 30].map((x) => box(x - 3, -46, 6, 21, 'stone')), box(-50, -52, 100, 8, 'accent', 3)],
      [curve(-126, -80, 0, 'stone', (c) => {
        c.beginPath();
        c.moveTo(-54, -80);
        c.bezierCurveTo(-50, -140, 50, -140, 54, -80);
        c.lineTo(46, -80);
        c.bezierCurveTo(42, -128, -42, -128, -46, -80);
        c.closePath();
      })],
      [],
    ],
    spirit: (c, _a, t, p) => {
      c.save();
      c.translate(0, -76 + Math.sin(t * 1.2) * 2);
      c.rotate(Math.sin(t * 0.8) * 0.12);
      c.scale(1, 0.62);
      c.globalAlpha = 0.25 + p * 0.75;
      ell(c, 0, 0, 38);
      ink(c, '#1b2d7a', 3);
      for (let arm = 0; arm < 3; arm++) {
        c.beginPath();
        for (let i = 0; i <= 18; i++) {
          const r = 4 + i * 1.75;
          const an = t * 0.7 + (arm / 3) * TAU + i * 0.21;
          c.lineTo(Math.cos(an) * r, Math.sin(an) * r);
        }
        c.lineWidth = 6;
        c.lineCap = 'round';
        c.strokeStyle = ['#64e0ff', '#c79bff', '#ff9ad0'][arm];
        c.stroke();
      }
      ell(c, 0, 0, 9);
      ink(c, '#fff6c0', 2.4);
      c.restore();
      c.globalAlpha = 1;
    },
    front: (c, _a, t) => {
      for (let i = 0; i < 3; i++) { // the mobile
        const x = -24 + i * 24;
        const y = -106 + Math.sin(t * 1.8 + i * 2) * 2.5;
        c.beginPath();
        c.moveTo(x, -119 + (i === 1 ? -3 : 0));
        c.lineTo(x, y);
        c.lineWidth = 1.6;
        c.strokeStyle = INK;
        c.stroke();
        star(c, x, y, 5.5, '#ffce2e');
      }
    },
  },
  {
    // The Ninth Life: a cat the size of a reality
    stages: [
      [box(-62, -9, 124, 11, 'shade'), box(-50, -20, 100, 12, 'stone')],
      [curve(-78, -20, 0, 'stone', (c) => {
        c.beginPath();
        c.moveTo(-30, -20);
        c.bezierCurveTo(-38, -48, -24, -76, 0, -78);
        c.bezierCurveTo(24, -76, 38, -48, 30, -20);
        c.closePath();
      }, (c, a) => {
        ell(c, 0, -40, 13, 20);
        c.fillStyle = a.stoneShade;
        c.fill();
      }), oval(-13, -23, 11, 7, 'stone'), oval(13, -23, 11, 7, 'stone')],
      [-1, 1].map((s) => shape([s * 26, -96, s * 28, -126, s * 6, -108], 'stone', (c, a) => {
        poly(c, [s * 23, -102, s * 24.5, -117, s * 13, -108]);
        c.fillStyle = a.accent;
        c.fill();
      })).concat([oval(0, -90, 31, 24, 'stone')]),
      [oval(0, -66, 20, 5, '#ffce2e'), oval(0, -60, 6, 6, 'accent')],
      [],
    ],
    spirit: (c, a, t, p) => {
      const lids = p >= 1 ? Math.max(0.08, Math.min(1, 1.4 - Math.abs(((t % 6) - 3) * 9))) : 0; // a slow blink
      for (const s of [-1, 1]) {
        c.beginPath();
        if (p >= 1) {
          ell(c, s * 13, -92, 7, 7.6 * (1 - lids * 0.92));
          ink(c, a.accent, 2.6);
          if (lids < 0.5) {
            ell(c, s * 13, -92, 3, 6 * (1 - lids));
            c.fillStyle = INK;
            c.fill();
          }
        } else {
          c.arc(s * 13, -94, 6, 0.3, Math.PI - 0.3);
          c.lineWidth = 2.6;
          c.strokeStyle = INK;
          c.stroke();
        }
      }
      poly(c, [-3, -84, 3, -84, 0, -80.5]);
      c.fillStyle = a.accent;
      c.fill();
      for (let i = 0; i < 9; i++) { // nine lives, lit one by one
        if (p * 9 < i) continue;
        const an = t * 0.5 + (i / 9) * TAU;
        const x = Math.cos(an) * 62;
        const y = -72 + Math.sin(an) * 20;
        ell(c, x, y, 5 + Math.sin(t * 4 + i) * 0.7);
        ink(c, ['#ff9ab0', '#ffce2e', '#8fe3ee'][i % 3], 2.2);
      }
    },
  },
];

function star(c: C2D, x: number, y: number, r: number, fill: string) {
  poly(c, [x, y - r, x + r * 0.32, y - r * 0.32, x + r, y, x + r * 0.32, y + r * 0.32, x, y + r, x - r * 0.32, y + r * 0.32, x - r, y, x - r * 0.32, y - r * 0.32]);
  ink(c, fill, 1.8);
}

function swarm(c: C2D, t: number, front: boolean) {
  for (let i = 0; i < 14; i++) {
    const an = t * 0.55 + (i / 14) * TAU;
    if (Math.sin(an) > 0 !== front) continue;
    const x = Math.cos(an) * 74;
    const y = -76 + Math.sin(an) * 22 - Math.cos(an) * 14;
    const flat = Math.abs(Math.cos(an * 2 + i));
    rr(c, x - 6, y - 1 - 4 * flat, 12, 2 + 8 * flat, 1.5);
    ink(c, flat > 0.6 ? '#ffe98a' : '#ffce2e', 2);
  }
}

/** Tiers past the authored eight rebuild the last. */
const wonderFor = (tier: number) => WONDERS[Math.min(Math.max(tier, 0), WONDERS.length - 1)];

/** Where work is going on right now, so the builders know where to stand. */
export interface Site { x: number; y: number }

export function paintWonder(ctx: C2D, a: Age, tier: number, x: number, y: number, progress: number, t: number): Site | null {
  const w = wonderFor(tier);
  const total = w.stages.length;
  const done = progress >= 1;
  let site: Site | null = null;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  if (done) w.back?.(ctx, a, t);
  w.stages.forEach((pieces, i) => {
    const sp = Math.max(0, Math.min(1, progress * total - i));
    pieces.forEach((pc, j) => {
      const p = Math.max(0, Math.min(1, sp * pieces.length - j));
      if (p >= 1) {
        pc.path(ctx);
        ink(ctx, pc.fill(a), 2.6);
        pc.deco?.(ctx, a, t);
        return;
      }
      pc.path(ctx);
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.fill();
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.stroke();
      ctx.setLineDash([]);
      if (p <= 0) {
        if (!site && sp < 1 && progress * total >= i) site = { x: pc.x, y: pc.y1 };
        return;
      }
      const top = lerp(pc.y1, pc.y0, p); // going up right now
      ctx.save();
      ctx.beginPath();
      ctx.rect(-100, top, 200, 200);
      ctx.clip();
      pc.path(ctx);
      ink(ctx, pc.fill(a), 2.6);
      ctx.restore();
      site = { x: pc.x, y: top };
    });
    if (i === total - 1 && w.spirit && sp > 0) {
      w.spirit(ctx, a, t, sp);
      if (sp < 1) site = { x: 0, y: -66 };
    }
  });
  if (done) w.front?.(ctx, a, t);
  ctx.restore();
  return site && !done ? { x: x + (site as Site).x, y: y + (site as Site).y } : null;
}

/** Hard hats on. Two kittens at the work face, hammering while power flows. */
export function paintBuilders(ctx: C2D, at: Site, t: number) {
  const swing = Math.max(0, Math.sin(t * 9));
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(0.4, 0.4);
  ctx.save();
  ctx.translate(-22, 0);
  catFront(ctx, BUILDER_A, { t, side: -1, paws: [0, 10 + swing * 20] });
  ctx.translate(15, -18 - swing * 20);
  ctx.rotate(-0.9 + swing * 1.1);
  rr(ctx, -2.5, -26, 5, 28, 2);
  ink(ctx, '#a8693f', 3);
  rr(ctx, -11, -36, 22, 13, 3);
  ink(ctx, '#c3cfe6', 3.6);
  ctx.restore();
  ctx.translate(26, 0);
  catLoaf(ctx, BUILDER_B, t); // on a break. Always on a break.
  ctx.restore();
}
const BUILDER_A = { coat: '#f2933d', shade: '#cf6d22', stripe: '#c95f1c', white: '#ffe9c9', eye: '#7fdb5a', hat: 'hardhat' as const };
const BUILDER_B = { coat: '#9aa6bd', shade: '#74809a', stripe: '#626e89', eye: '#ffd23f', hat: 'hardhat' as const };
