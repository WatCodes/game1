import { ell, ink, INK, poly, rr, TAU, type C2D } from './ink';

/**
 * Things a cat can wear. Drawn in head space: origin at the middle of the
 * skull, which is about 48 wide, with its crown at y = -17 and ear tips at -30.
 * Walter earns these from Records; the gods of the Pantheon were born in theirs,
 * and the managers turned up already dressed.
 */
export type HatId =
  | 'laurel' | 'helmet' | 'mortar' | 'crown' | 'shades' | 'wizard' | 'topper' | 'nightcap' | 'hardhat'
  | 'bubble' | 'bow' | 'halo' | 'flower' | 'winged' | 'coins' | 'globe' | 'goggles' | 'thunder' | 'wheat'
  | 'smith' | 'hourglass'
  // The managers' own (heroes.ts).
  | 'plume' | 'straw' | 'quill' | 'sage' | 'lion' | 'mirror' | 'wings' | 'snakes' | 'sailor' | 'trident' | 'flame';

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
  plume: (ctx) => {
    ctx.beginPath(); // a crest twice the size it needs to be
    ctx.moveTo(-5, -26);
    ctx.bezierCurveTo(-20, -58, 26, -62, 33, -24);
    ctx.bezierCurveTo(24, -38, 10, -36, 5, -26);
    ctx.closePath();
    ink(ctx, '#38b6ee', 3);
    ctx.beginPath();
    ctx.moveTo(-20, -9);
    ctx.bezierCurveTo(-20, -34, 20, -34, 20, -9);
    ctx.quadraticCurveTo(0, -18, -20, -9);
    ink(ctx, '#c98a4c', 3);
  },
  straw: (ctx) => {
    ell(ctx, 0, -16, 32, 7);
    ink(ctx, '#e2b659', 3);
    ctx.beginPath();
    ctx.moveTo(-15, -17);
    ctx.bezierCurveTo(-14, -37, 14, -37, 15, -17);
    ctx.quadraticCurveTo(0, -12, -15, -17);
    ink(ctx, '#f3cf7c', 3);
    ctx.beginPath();
    ctx.moveTo(-15, -20);
    ctx.quadraticCurveTo(0, -15, 15, -20);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#5fd68c';
    ctx.stroke();
  },
  quill: (ctx, t) => {
    ctx.save(); // tucked behind one ear
    ctx.translate(17, -12);
    ctx.rotate(0.5 + Math.sin(t * 2.2) * 0.05);
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-11, -8, -7, -30, 5, -38);
    ctx.bezierCurveTo(12, -24, 10, -6, 0, 8);
    ink(ctx, '#fff6e2', 2.6);
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.quadraticCurveTo(-1, -14, 4, -30);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
    rr(ctx, -19, -17, 34, 5, 2.5);
    ink(ctx, '#38b6ee', 2.2);
  },
  sage: (ctx, t) => {
    ctx.beginPath(); // the beard, and the eyebrows to go with it
    ctx.moveTo(-15, 9);
    ctx.bezierCurveTo(-18, 24, -6, 34 + Math.sin(t * 1.7), 1, 37);
    ctx.bezierCurveTo(8, 33, 18, 24, 15, 9);
    ctx.quadraticCurveTo(0, 17, -15, 9);
    ink(ctx, '#f3f0ff', 2.8);
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 11, -9.5);
      ctx.rotate(s * -0.22);
      rr(ctx, -6.5, -2.6, 13, 5, 2.5);
      ink(ctx, '#f3f0ff', 2);
      ctx.restore();
    }
  },
  lion: (ctx) => {
    ctx.beginPath(); // the pelt, jaw on the forehead
    ctx.moveTo(-26, 12);
    ctx.bezierCurveTo(-37, -14, -26, -42, 0, -42);
    ctx.bezierCurveTo(26, -42, 37, -14, 26, 12);
    ctx.bezierCurveTo(23, -8, 14, -14, 0, -14);
    ctx.bezierCurveTo(-14, -14, -23, -8, -26, 12);
    ink(ctx, '#c9742a', 3);
    for (const s of [-1, 1]) {
      ell(ctx, s * 18, -38, 6.5);
      ink(ctx, '#f0b14a', 2.6);
    }
    ell(ctx, 0, -28, 17, 12.5);
    ink(ctx, '#f0b14a', 2.6);
    ctx.fillStyle = INK;
    for (const s of [-1, 1]) {
      ell(ctx, s * 7, -31, 2);
      ctx.fill();
    }
    poly(ctx, [-3.6, -27, 3.6, -27, 0, -23]);
    ctx.fill();
    for (const s of [-1, 1]) {
      poly(ctx, [s * 11, -18, s * 5, -17, s * 8, -9]);
      ink(ctx, '#ffffff', 1.8);
    }
  },
  mirror: (ctx, t) => {
    rr(ctx, -20, -18, 40, 6, 3);
    ink(ctx, '#8a4a2c', 2.4);
    ell(ctx, 0, -26, 14.5);
    ink(ctx, '#9fb0cc', 3);
    ell(ctx, 0, -26, 9.5);
    ink(ctx, '#e8f4ff', 2);
    const g = Math.sin(t * 1.4) * 3; // a glint, going round
    ctx.beginPath();
    ctx.moveTo(-5 + g, -23);
    ctx.lineTo(2 + g, -31);
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  },
  wings: (ctx, t) => {
    const f = Math.sin(t * 7) * 0.22;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 19, -14);
      ctx.scale(s, 1);
      ctx.rotate(-0.55 + f);
      for (const [len, a, c] of [[34, 0.5, '#e6ddc8'], [38, 0.16, '#f4ecd8'], [34, -0.2, '#fffaf0']] as const) {
        ctx.save();
        ctx.rotate(a);
        ell(ctx, len / 2, 0, len / 2, 6);
        ink(ctx, c, 2.4);
        ctx.restore();
      }
      ell(ctx, 0, 0, 5); // the wax
      ink(ctx, GOLD, 2.2);
      ctx.restore();
    }
  },
  snakes: (ctx, t) => {
    [-24, -14, -4, 6, 16, 25].forEach((x, i) => {
      const a = (x / 25) * 0.95;
      const w = Math.sin(t * 2.6 + i * 1.3) * 5;
      const len = 23 + (i % 2) * 7;
      const x0 = x * 0.72;
      const y0 = -13 + Math.abs(x) * 0.12;
      const x1 = x0 + Math.sin(a) * len + w;
      const y1 = y0 - Math.cos(a) * len;
      for (const [lw, c] of [[10.5, INK], [5.6, i % 2 ? '#5fd68c' : '#2f9e61']] as const) {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(x0 + Math.sin(a) * len * 0.5 - w * 1.6, (y0 + y1) / 2, x1, y1);
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.strokeStyle = c;
        ctx.stroke();
      }
      ell(ctx, x1, y1, 5.2, 4.4);
      ink(ctx, i % 2 ? '#5fd68c' : '#2f9e61', 2.2);
      ctx.fillStyle = INK;
      for (const s of [-1, 1]) {
        ell(ctx, x1 + s * 1.9, y1 - 1, 1);
        ctx.fill();
      }
    });
  },
  sailor: (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-18, -14);
    ctx.bezierCurveTo(-15, -46, 9, -48, 22, -40);
    ctx.bezierCurveTo(16, -34, 18, -24, 18, -14);
    ctx.closePath();
    ink(ctx, '#e2503c', 3);
    rr(ctx, -21, -19, 42, 8, 4);
    ink(ctx, '#fff6e2', 2.6);
    ctx.beginPath(); // ten years of trouble, one scar
    ctx.moveTo(15, -8);
    ctx.lineTo(19, 9);
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffb3a0';
    ctx.stroke();
  },
  trident: (ctx, t) => {
    poly(ctx, [-17, -14, -23, -31, -12, -24, 0, -42, 12, -24, 23, -31, 17, -14]);
    ink(ctx, GOLD, 3);
    ell(ctx, 0, -22, 4);
    ink(ctx, '#38b6ee', 2);
    ctx.save();
    ctx.translate(31, 8 + Math.sin(t * 1.8) * 1.2);
    for (const [lw, c] of [[7.5, INK], [3.4, GOLD]] as const) {
      ctx.beginPath();
      ctx.moveTo(0, 38);
      ctx.lineTo(0, -44);
      ctx.moveTo(-9, -44);
      ctx.lineTo(-9, -34);
      ctx.quadraticCurveTo(-9, -26, 0, -26);
      ctx.quadraticCurveTo(9, -26, 9, -34);
      ctx.lineTo(9, -44);
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = c;
      ctx.stroke();
    }
    ctx.restore();
  },
  flame: (ctx, t) => {
    const f = Math.sin(t * 9) * 2;
    const g = Math.sin(t * 13 + 1) * 1.6;
    ctx.beginPath();
    ctx.moveTo(-17, -13);
    ctx.bezierCurveTo(-27, -30, -15, -36, -14 + g, -47);
    ctx.bezierCurveTo(-7, -42, -6, -39, -5, -35);
    ctx.bezierCurveTo(-3, -47, 3, -52, 5 + f, -63);
    ctx.bezierCurveTo(15, -50, 13, -43, 14, -37);
    ctx.quadraticCurveTo(18, -40, 19 - g, -46);
    ctx.bezierCurveTo(27, -32, 24, -21, 17, -13);
    ctx.quadraticCurveTo(0, -20, -17, -13);
    ink(ctx, '#f0703c', 3);
    ctx.beginPath();
    ctx.moveTo(-9, -17);
    ctx.bezierCurveTo(-13, -29, -4, -31, 2 + f * 0.6, -45);
    ctx.bezierCurveTo(11, -33, 13, -26, 9, -17);
    ctx.quadraticCurveTo(0, -20, -9, -17);
    ctx.fillStyle = GOLD;
    ctx.fill();
  },
};

export const paintHat = (ctx: C2D, hat: HatId, t: number) => HATS[hat](ctx, t);
