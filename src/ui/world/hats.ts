import { ell, ink, INK, poly, rr, TAU, type C2D } from './ink';

/**
 * Things a cat can wear. Drawn in head space: origin at the middle of the
 * skull, which is about 48 wide, with its crown at y = -17 and ear tips at -30.
 * Walter earns these from Records; the gods of the Pantheon were born in theirs.
 */
export type HatId =
  | 'laurel' | 'helmet' | 'mortar' | 'crown' | 'shades' | 'wizard' | 'topper' | 'nightcap' | 'hardhat'
  | 'bubble' | 'bow' | 'halo' | 'flower' | 'winged' | 'coins' | 'globe' | 'goggles' | 'thunder' | 'wheat'
  | 'smith' | 'hourglass';

const GOLD = '#ffce2e';

const leaves = (ctx: C2D, color: string, n: number, len: number, fat: number) => {
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + s * (0.2 + i * 0.29);
      ctx.save();
      ctx.translate(Math.cos(a) * 23, 2 + Math.sin(a) * 20);
      ctx.rotate(a + s * 0.9);
      ell(ctx, 0, 0, len, fat);
      ink(ctx, color, 2);
      ctx.restore();
    }
  }
};

const HATS: Record<HatId, (ctx: C2D, t: number) => void> = {
  laurel: (ctx) => {
    leaves(ctx, '#7fc95c', 5, 6.5, 3.4);
    ell(ctx, 0, -19, 3.4);
    ink(ctx, GOLD, 2);
  },
  wheat: (ctx) => {
    leaves(ctx, '#f0b840', 6, 7, 2.7);
    ell(ctx, 0, -20, 4);
    ink(ctx, '#e2503c', 2);
  },
  helmet: (ctx) => {
    ctx.beginPath(); // crest
    ctx.moveTo(-17, -22);
    ctx.bezierCurveTo(-16, -46, 16, -46, 17, -22);
    ctx.bezierCurveTo(8, -32, -8, -32, -17, -22);
    ink(ctx, '#e2503c', 3);
    ctx.beginPath();
    ctx.moveTo(-23, -4);
    ctx.bezierCurveTo(-25, -31, 25, -31, 23, -4);
    ctx.quadraticCurveTo(0, -15, -23, -4);
    ink(ctx, GOLD, 3);
    rr(ctx, -2.4, -13, 4.8, 13, 2);
    ink(ctx, GOLD, 2.2);
  },
  mortar: (ctx, t) => {
    rr(ctx, -13, -23, 26, 10, 3);
    ink(ctx, '#2c3f7c', 3);
    poly(ctx, [0, -34, 27, -25, 0, -16, -27, -25]);
    ink(ctx, '#3b55a5', 3);
    const s = Math.sin(t * 2) * 2;
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.quadraticCurveTo(18, -26, 21, -12 + s);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    ell(ctx, 21, -9 + s, 3, 4);
    ink(ctx, GOLD, 2);
  },
  crown: (ctx) => {
    poly(ctx, [-16, -15, -19, -36, -9, -27, 0, -40, 9, -27, 19, -36, 16, -15]);
    ink(ctx, GOLD, 3);
    for (const [x, c] of [[-9, '#5fd6ff'], [0, '#ff6f91'], [9, '#5fd6ff']] as const) {
      ell(ctx, x, -20, 2.6);
      ink(ctx, c, 1.8);
    }
  },
  shades: (ctx) => {
    for (const s of [-1, 1]) {
      rr(ctx, s * 11 - 9, -7, 18, 13, 5);
      ink(ctx, '#20183a', 3);
      ctx.beginPath();
      ctx.moveTo(s * 11 - 5, 2);
      ctx.lineTo(s * 11 + 1, -4);
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,190,90,.95)';
      ctx.stroke();
    }
    rr(ctx, -4, -6, 8, 4, 1);
    ctx.fillStyle = INK;
    ctx.fill();
  },
  wizard: (ctx, t) => {
    poly(ctx, [-17, -17, 5, -52 + Math.sin(t * 1.6), 17, -17]);
    ink(ctx, '#5b3fc4', 3);
    ell(ctx, 0, -16, 27, 6);
    ink(ctx, '#7657e0', 3);
    for (const [x, y, r] of [[-3, -25, 3.4], [5, -34, 2.6]]) {
      poly(ctx, [x, y - r, x + r * 0.35, y - r * 0.35, x + r, y, x + r * 0.35, y + r * 0.35, x, y + r, x - r * 0.35, y + r * 0.35, x - r, y, x - r * 0.35, y - r * 0.35]);
      ctx.fillStyle = GOLD;
      ctx.fill();
    }
  },
  topper: (ctx) => {
    rr(ctx, -14, -43, 28, 28, 3);
    ink(ctx, '#2b2342', 3);
    ctx.fillStyle = '#e2503c';
    ctx.fillRect(-12.5, -23, 25, 5);
    ell(ctx, 0, -16, 24, 5);
    ink(ctx, '#2b2342', 3);
  },
  nightcap: (ctx, t) => {
    const s = Math.sin(t * 1.5) * 2;
    ctx.beginPath();
    ctx.moveTo(-18, -13);
    ctx.bezierCurveTo(-14, -42, 18, -44, 32, -18 + s);
    ctx.bezierCurveTo(24, -26, 18, -22, 17, -13);
    ctx.closePath();
    ink(ctx, '#7f9bf0', 3);
    rr(ctx, -20, -18, 40, 8, 4);
    ink(ctx, '#fff6e2', 2.6);
    ell(ctx, 33, -14 + s, 5);
    ink(ctx, '#fff6e2', 2.4);
  },
  hardhat: (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-19, -13);
    ctx.bezierCurveTo(-19, -40, 19, -40, 19, -13);
    ctx.closePath();
    ink(ctx, '#ffb62e', 3);
    rr(ctx, -3.5, -35, 7, 20, 3);
    ink(ctx, '#ffd36b', 2.2);
    rr(ctx, -25, -16, 50, 6, 3);
    ink(ctx, '#ffb62e', 2.8);
  },
  bubble: (ctx) => {
    ell(ctx, 0, -6, 36, 33);
    ctx.fillStyle = 'rgba(190,235,255,.24)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-2, -6, 28, 3.6, 4.4);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.stroke();
    rr(ctx, -21, 20, 42, 8, 4);
    ink(ctx, '#f3f7ff', 2.8);
  },
  bow: (ctx) => {
    ctx.save();
    ctx.translate(15, -18);
    ctx.rotate(0.35);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(s * 6, -10, s * 15, -10, s * 14, 0);
      ctx.bezierCurveTo(s * 15, 9, s * 6, 8, 0, 0);
      ink(ctx, '#ff6fae', 2.6);
    }
    ell(ctx, 0, 0, 3.6);
    ink(ctx, '#ffb3d2', 2.2);
    ctx.restore();
  },
  halo: (ctx, t) => {
    const y = -39 + Math.sin(t * 2) * 1.5;
    for (const [w, c] of [[9, INK], [4.4, '#ffe27a']] as const) {
      ell(ctx, 0, y, 18, 5);
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.stroke();
    }
  },
  flower: (ctx) => {
    ctx.save();
    ctx.translate(-15, -17);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      ell(ctx, Math.cos(a) * 5.5, Math.sin(a) * 5.5, 4.4);
      ink(ctx, '#fff', 2);
    }
    ell(ctx, 0, 0, 3.8);
    ink(ctx, GOLD, 1.8);
    ctx.restore();
  },
  winged: (ctx, t) => {
    const f = Math.sin(t * 5) * 0.16;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 17, -19);
      ctx.scale(s, 1);
      ctx.rotate(-0.35 + f);
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.bezierCurveTo(4, -14, 16, -17, 25, -14);
      ctx.quadraticCurveTo(21, -9, 17, -8);
      ctx.quadraticCurveTo(15, -3, 10, -2);
      ctx.quadraticCurveTo(7, 3, 0, 2);
      ink(ctx, '#fff', 2.4);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.moveTo(-17, -15);
    ctx.bezierCurveTo(-15, -36, 15, -36, 17, -15);
    ctx.closePath();
    ink(ctx, GOLD, 3);
    ell(ctx, 0, -15, 23, 4.6);
    ink(ctx, '#f0a92a', 2.8);
  },
  coins: (ctx, t) => {
    [[-9, -19], [9, -19], [0, -19], [-4, -26], [5, -26], [0, -33]].forEach(([x, y], i) => {
      ell(ctx, x, y + Math.sin(t * 3 + i) * 0.5, 7.4, 4.8);
      ink(ctx, i % 2 ? '#ffdf6e' : GOLD, 2.3);
    });
  },
  globe: (ctx, t) => {
    ctx.save();
    ctx.translate(0, -36);
    ctx.rotate(Math.sin(t * 1.4) * 0.12);
    ell(ctx, 0, 0, 17);
    ink(ctx, '#58b7f0', 3);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#7fd083';
    const d = ((t * 5) % 50) - 25;
    for (const [x, y, rx, ry] of [[d, -5, 9, 6], [d + 5, 7, 6, 5], [d - 50, -5, 9, 6], [d - 26, 4, 7, 5], [d + 24, 4, 7, 5]]) {
      ell(ctx, x, y, rx, ry);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  },
  goggles: (ctx) => {
    rr(ctx, -25, -17, 50, 6, 2);
    ink(ctx, '#7e4a2a', 2.4);
    for (const s of [-1, 1]) {
      ell(ctx, s * 9.5, -15, 8.4);
      ink(ctx, '#c98a3c', 2.8);
      ell(ctx, s * 9.5, -15, 5);
      ink(ctx, '#a9ecff', 2);
      ell(ctx, s * 9.5 + 1.6, -16.8, 1.5);
      ctx.fillStyle = '#fff';
      ctx.fill();
    }
  },
  thunder: (ctx, t) => {
    poly(ctx, [-18, -14, -21, -31, -11, -24, 0, -34, 11, -24, 21, -31, 18, -14]);
    ink(ctx, '#fff6e2', 3);
    ctx.save();
    ctx.translate(0, -37 + Math.sin(t * 3) * 1.4);
    poly(ctx, [6, -32, -17, 5, -3, 5, -9, 32, 18, -8, 3, -8, 14, -32].map((n) => n * 0.42));
    ink(ctx, GOLD, 2.6);
    ctx.restore();
  },
  smith: (ctx, t) => {
    rr(ctx, -24, -15, 48, 8, 3);
    ink(ctx, '#e2503c', 2.6);
    poly(ctx, [22, -14, 33, -20, 32, -7]);
    ink(ctx, '#e2503c', 2.4);
    ctx.save(); // the hammer, tucked in the band
    ctx.translate(-9, -20);
    ctx.rotate(-0.35 + Math.sin(t * 2.4) * 0.05);
    rr(ctx, -2, -18, 4.4, 20, 2);
    ink(ctx, '#a8693f', 2.2);
    rr(ctx, -9, -26, 18, 9, 2);
    ink(ctx, '#9fb0cc', 2.6);
    ctx.restore();
  },
  hourglass: (ctx, t) => {
    ctx.save();
    ctx.translate(0, -34);
    ctx.rotate(Math.sin(t) * 0.1);
    poly(ctx, [-10, -14, 10, -14, 2, 0, 10, 14, -10, 14, -2, 0]);
    ink(ctx, '#dff5ff', 2.6);
    const p = (t * 0.12) % 1;
    ctx.fillStyle = GOLD;
    poly(ctx, [-6 + p * 5, -9 + p * 7, 6 - p * 5, -9 + p * 7, 0, -1]);
    ctx.fill();
    poly(ctx, [-7, 12, 7, 12, 1, 12 - p * 9, -1, 12 - p * 9]);
    ctx.fill();
    for (const y of [-16, 12]) {
      rr(ctx, -13, y, 26, 5, 2);
      ink(ctx, '#c98a3c', 2.4);
    }
    ctx.restore();
  },
};

export const paintHat = (ctx: C2D, hat: HatId, t: number) => HATS[hat](ctx, t);
