import { ell, hash, INK, lerp, poly, rr, TAU, type C2D } from './ink';

/**
 * The eight ages as places. Each supplies a palette and the scenery behind the
 * courtyard; the courtyard itself, the stations and the cats never change
 * shape, so the ladder reads as one civilisation climbing.
 *
 * `still` is painted once and cached. `live` runs every frame, so it stays to a
 * handful of cheap shapes.
 */
export interface Age {
  /** Sky, top to horizon. */
  sky: string[];
  ground: [string, string];
  /** Paving: ring lines and the lighter inlay. */
  tile: string;
  inlay: string;
  stone: string;
  stoneShade: string;
  /** The age's signature colour: station trim, cables, lamps. */
  accent: string;
  /** Text over the ground. */
  text: string;
  still: (ctx: C2D, w: number, hz: number) => void;
  live: (ctx: C2D, w: number, hz: number, t: number) => void;
}

const hill = (ctx: C2D, w: number, hz: number, color: string, height: number, seed: number, step = 60) => {
  ctx.beginPath();
  ctx.moveTo(-20, hz + 60);
  ctx.lineTo(-20, hz - height * hash(seed));
  for (let x = -20, i = 1; x < w + 40; x += step, i++) {
    const y0 = hz - height * hash(seed + i - 1);
    const y1 = hz - height * hash(seed + i);
    ctx.bezierCurveTo(x + step / 2, y0, x + step / 2, y1, x + step, y1);
  }
  ctx.lineTo(w + 40, hz + 60);
  ctx.fillStyle = color;
  ctx.fill();
};

const cloud = (ctx: C2D, x: number, y: number, s: number, color: string) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const [dx, dy, r] of [[-24, 0, 11], [-9, -7, 15], [10, -5, 13], [25, 1, 9]]) {
    ctx.moveTo(x + (dx + r) * s, y + dy * s);
    ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
  }
  ctx.fill();
  rr(ctx, x - 35 * s, y - 1 * s, 69 * s, 11 * s, 6 * s);
  ctx.fill();
};

const clouds = (ctx: C2D, w: number, t: number, rows: [number, number, number, string][]) => {
  rows.forEach(([y, s, v, color], i) => {
    const span = w + 140;
    cloud(ctx, ((t * v + i * 173) % span) - 70, y + Math.sin(t * 0.4 + i) * 1.5, s, color);
  });
};

const starsLive = (ctx: C2D, w: number, hz: number, t: number, n: number, color = '#fff') => {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.5 + hash(i) * 1.3) + i));
    const r = 0.7 + hash(i + 40) * 1.5;
    ctx.globalAlpha = tw;
    const x = hash(i + 7) * w;
    const y = 120 + hash(i + 91) * (hz - 125);
    if (r > 1.75) {
      const q = r * 2.4 * tw; // the big ones get four points
      poly(ctx, [x, y - q, x + q * 0.25, y - q * 0.25, x + q, y, x + q * 0.25, y + q * 0.25, x, y + q, x - q * 0.25, y + q * 0.25, x - q, y, x - q * 0.25, y - q * 0.25]);
    } else ell(ctx, x, y, r);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

const sun = (ctx: C2D, x: number, y: number, r: number, core: string, ray: string, t: number) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.06);
  ctx.fillStyle = ray;
  for (let i = 0; i < 12; i++) {
    ctx.rotate(TAU / 12);
    const l = r * (1.55 + 0.12 * Math.sin(t * 2 + i * 1.7));
    poly(ctx, [-r * 0.2, -r * 1.12, 0, -l, r * 0.2, -r * 1.12]);
    ctx.fill();
  }
  ctx.restore();
  ell(ctx, x, y, r);
  ctx.fillStyle = core;
  ctx.fill();
};

const sail = (ctx: C2D, x: number, y: number, s: number, t: number) => {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 1.6 + x * 0.05) * 1.2);
  ctx.rotate(Math.sin(t * 1.2 + x) * 0.04);
  ctx.scale(s, s);
  poly(ctx, [-13, 0, 13, 0, 9, 6, -9, 6]);
  ctx.fillStyle = '#8a3f2c';
  ctx.fill();
  poly(ctx, [-1, -22, -1, -2, -13, -2]);
  ctx.fillStyle = '#fff4dd';
  ctx.fill();
  poly(ctx, [1, -20, 1, -2, 11, -2]);
  ctx.fillStyle = '#f0703c';
  ctx.fill();
  ctx.restore();
};

const cypress = (ctx: C2D, x: number, y: number, h: number, color: string) => {
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.quadraticCurveTo(x + h * 0.24, y - h * 0.25, x, y);
  ctx.quadraticCurveTo(x - h * 0.24, y - h * 0.25, x, y - h);
  ctx.fillStyle = color;
  ctx.fill();
};

const olive = (ctx: C2D, x: number, y: number, s: number, leaf: string, lit: string) => {
  ctx.fillStyle = '#7a4a34';
  rr(ctx, x - 2 * s, y - 14 * s, 4 * s, 15 * s, 2);
  ctx.fill();
  for (const [dx, dy, r, c] of [[-8, -18, 9, leaf], [8, -19, 9, leaf], [0, -25, 11, leaf], [-3, -28, 6, lit]] as const) {
    ell(ctx, x + dx * s, y + dy * s, r * s, r * 0.85 * s);
    ctx.fillStyle = c;
    ctx.fill();
  }
};

const AGES: Age[] = [
  {
    // Athens, mid-morning, the sea behind it
    sky: ['#2c9fd8', '#74cdea', '#d6f1ea'],
    ground: ['#f0a468', '#d8733f'],
    tile: '#c4602f',
    inlay: '#f8bd83',
    stone: '#fff3dc',
    stoneShade: '#dcc6a2',
    accent: '#2c9fd8',
    text: '#5a2413',
    still: (ctx, w, hz) => {
      hill(ctx, w, hz - 8, '#8fc7cf', 58, 3, 74);
      ctx.fillStyle = '#2f8fb8';
      ctx.fillRect(-20, hz - 26, w + 40, 60);
      ctx.fillStyle = '#6fc3d8';
      ctx.fillRect(-20, hz - 26, w + 40, 3);
      hill(ctx, w, hz + 6, '#7fae5e', 26, 12, 66);
      hill(ctx, w, hz + 12, '#5f9350', 18, 25, 52);
      // white houses up the hillside
      for (let i = 0; i < 11; i++) {
        const x = 14 + i * 37 + hash(i) * 12;
        if (Math.abs(x - w / 2) < 74) continue;
        const h = 8 + hash(i + 5) * 9;
        ctx.fillStyle = '#fff6e4';
        ctx.fillRect(x, hz - 4 - h, 13, h + 6);
        ctx.fillStyle = i % 3 ? '#e0683a' : '#2c7fb0';
        poly(ctx, [x - 2, hz - 4 - h, x + 6.5, hz - 10 - h, x + 15, hz - 4 - h]);
        ctx.fill();
      }
      for (const [x, h] of [[8, 42], [26, 34], [w - 14, 46], [w - 32, 32], [w - 88, 26], [92, 28]]) cypress(ctx, x, hz + 6, h, '#2f6b4a');
    },
    live: (ctx, w, hz, t) => {
      sun(ctx, w - 60, hz - 92, 20, '#ffe06a', '#ffcf3d', t);
      clouds(ctx, w, t, [[hz - 112, 0.8, 5, '#ffffff'], [hz - 88, 0.55, 8, '#f2fcff']]);
    },
  },
  {
    // Colonies: islands, sails, a turquoise strait
    sky: ['#18a7b5', '#73dbd0', '#fff0c2'],
    ground: ['#f3cf7b', '#dba24a'],
    tile: '#c2873a',
    inlay: '#fbe2a4',
    stone: '#fff6e2',
    stoneShade: '#dcc79d',
    accent: '#12a594',
    text: '#5b3a10',
    still: (ctx, w, hz) => {
      hill(ctx, w, hz - 30, '#9adfd2', 34, 41, 90);
      const g = ctx.createLinearGradient(0, hz - 46, 0, hz + 10);
      g.addColorStop(0, '#2cc0bd');
      g.addColorStop(1, '#0b8296');
      ctx.fillStyle = g;
      ctx.fillRect(-20, hz - 46, w + 40, 80);
      for (const [x, r] of [[46, 34], [w - 60, 42]]) {
        ell(ctx, x, hz - 30, r, 11);
        ctx.fillStyle = '#f7e2a5';
        ctx.fill();
        ell(ctx, x, hz - 35, r * 0.8, 14);
        ctx.fillStyle = '#3f9f63';
        ctx.fill();
        ctx.fillStyle = '#fff7e6';
        ctx.fillRect(x - 5, hz - 58, 10, 14);
        ctx.fillStyle = '#e0683a';
        poly(ctx, [x - 8, hz - 57, x, hz - 66, x + 8, hz - 57]);
        ctx.fill();
      }
      hill(ctx, w, hz + 12, '#58a860', 16, 61, 58);
      for (const [x, s] of [[14, 1], [w - 16, 1.1], [98, 0.75], [w - 104, 0.7]]) olive(ctx, x, hz + 9, s, '#3d8a55', '#7cc468');
    },
    live: (ctx, w, hz, t) => {
      sun(ctx, 58, hz - 94, 18, '#fff0a8', '#ffd755', t);
      clouds(ctx, w, t, [[hz - 112, 0.7, 6, '#ffffff'], [hz - 86, 0.5, 9, '#f6fffb']]);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = 0; i < 9; i++) {
        const y = hz - 38 + hash(i) * 30;
        rr(ctx, hash(i + 3) * w + Math.sin(t + i) * 5, y, 9 + hash(i + 6) * 10, 1.6, 1);
        ctx.fill();
      }
      sail(ctx, ((t * 5) % (w + 80)) - 40, hz - 22, 0.95, t);
      sail(ctx, w - (((t * 3 + 120) % (w + 80)) - 40), hz - 36, 0.6, t);
    },
  },
  {
    // Dominion: the city at dusk
    sky: ['#4b2a86', '#c2487f', '#ffb066'],
    ground: ['#c9676d', '#8a3a63'],
    tile: '#74295a',
    inlay: '#e58a80',
    stone: '#ffe9d6',
    stoneShade: '#d6a9a0',
    accent: '#ffb347',
    text: '#ffe5cf',
    still: (ctx, w, hz) => {
      sun(ctx, w * 0.22, hz - 62, 30, '#ffd98a', 'rgba(255,200,120,.4)', 0); // behind the skyline
      for (const [layer, color, tall] of [[0, '#a5447f', 74], [1, '#6e2f73', 56]] as const) {
        for (let x = -10, i = 0; x < w + 10; i++) {
          const bw = 16 + hash(i + layer * 50) * 17;
          const bh = 18 + hash(i + 9 + layer * 50) * tall;
          ctx.fillStyle = color;
          ctx.fillRect(x, hz - bh, bw + 1, bh + 20);
          const top = hash(i + 21 + layer * 50);
          if (top > 0.66) poly(ctx, [x, hz - bh, x + bw / 2, hz - bh - 12, x + bw, hz - bh]);
          else if (top > 0.4) ell(ctx, x + bw / 2, hz - bh, bw / 2, bw / 2.4);
          else poly(ctx, [x + bw / 2 - 1, hz - bh, x + bw / 2, hz - bh - 14, x + bw / 2 + 1, hz - bh]);
          ctx.fill();
          x += bw;
        }
      }
      hill(ctx, w, hz + 12, '#5a2766', 10, 80, 70);
    },
    live: (ctx, w, hz, t) => {
      starsLive(ctx, w, hz - 70, t, 16, '#ffe9ff');
      for (let i = 0; i < 46; i++) {
        if (Math.sin(t * 0.35 + i * 5.3) < -0.55) continue;
        ctx.fillStyle = i % 4 ? '#ffd066' : '#ff8f5c';
        ctx.fillRect(hash(i + 300) * w, hz - 8 - hash(i + 330) * 38, 2.6, 3.4);
      }
      clouds(ctx, w, t, [[hz - 104, 0.7, 4, 'rgba(255,170,160,.55)']]);
    },
  },
  {
    // Ascent: a platform above the clouds, at the foot of the elevator
    sky: ['#0d1440', '#2c4fa8', '#9ad8ff'],
    ground: ['#8fa3c8', '#54679b'],
    tile: '#3f5189',
    inlay: '#b5c6e4',
    stone: '#f3f7ff',
    stoneShade: '#b3c2e0',
    accent: '#ff8a3d',
    text: '#f2f6ff',
    still: (ctx, w, hz) => {
      ell(ctx, w / 2, hz + 250, w * 0.95, 290); // the curve of the world
      ctx.fillStyle = '#3f86d8';
      ctx.fill();
      ell(ctx, w / 2, hz + 262, w * 0.95, 290);
      ctx.fillStyle = '#5fb08a';
      ctx.fill();
      for (let i = 0; i < 15; i++) cloud(ctx, i * 31 - 10, hz - 4 + hash(i) * 14, 0.7 + hash(i + 3) * 0.5, i % 2 ? '#dff0ff' : '#ffffff');
    },
    live: (ctx, w, hz, t) => {
      starsLive(ctx, w, hz - 40, t, 34);
      const x = w - 74;
      ctx.fillStyle = '#dce7ff';
      ctx.fillRect(x - 2, 0, 4, hz);
      for (let i = 0; i < 3; i++) {
        const y = hz - ((t * 26 + i * 120) % (hz + 30));
        rr(ctx, x - 8, y, 16, 20, 5);
        ctx.fillStyle = '#ff8a3d';
        ctx.fill();
        rr(ctx, x - 5, y + 4, 10, 6, 2);
        ctx.fillStyle = '#fff2c4';
        ctx.fill();
      }
      const a = t * 0.12;
      const sx = w / 2 + Math.cos(a) * w * 0.55;
      const sy = hz - 100 + Math.sin(a) * 14;
      ctx.fillStyle = '#ffce2e';
      ctx.fillRect(sx - 17, sy - 3, 12, 7);
      ctx.fillRect(sx + 5, sy - 3, 12, 7);
      ell(ctx, sx, sy, 5);
      ctx.fillStyle = '#f3f7ff';
      ctx.fill();
    },
  },
  {
    // Helios: parked in front of the sun
    sky: ['#5c1030', '#d8431f', '#ffb02e'],
    ground: ['#f7b23c', '#cf6418'],
    tile: '#a8480f',
    inlay: '#ffd577',
    stone: '#fff1cf',
    stoneShade: '#e3b877',
    accent: '#e2371f',
    text: '#4d1505',
    still: (ctx, w, hz) => {
      for (const [r, c] of [[196, 'rgba(255,190,60,.28)'], [166, 'rgba(255,205,80,.45)'], [138, '#ffd84f'], [118, '#fff0a0']] as const) {
        ell(ctx, w / 2, hz + 8, r);
        ctx.fillStyle = c;
        ctx.fill();
      }
    },
    live: (ctx, w, hz, t) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-20, 0, w + 40, hz + 10);
      ctx.clip();
      ctx.translate(w / 2, hz + 8);
      for (let i = 0; i < 16; i++) { // flares licking off the disc
        const a = Math.PI + (i / 15) * Math.PI;
        const l = 144 + Math.sin(t * 1.4 + i * 2.2) * 12;
        ctx.save();
        ctx.rotate(a);
        poly(ctx, [132, -9, l + 16, Math.sin(t * 2 + i) * 7, 132, 9]);
        ctx.fillStyle = '#ffd84f';
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < 26; i++) { // the swarm crossing it
        const a = t * (0.1 + hash(i) * 0.12) + i * 1.1;
        const x = Math.cos(a) * (150 + hash(i + 4) * 90);
        const y = -46 - hash(i + 8) * 70 + Math.sin(a) * 14;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(0.5);
        ctx.fillStyle = Math.sin(a) > 0 ? '#8c1d20' : '#ffe9a8';
        ctx.fillRect(-4, -2.5, 8, 5);
        ctx.restore();
      }
      ctx.restore();
    },
  },
  {
    // Erebus: the lip of a black hole
    sky: ['#0a0620', '#2a1160', '#7a2f8f'],
    ground: ['#43307a', '#21164a'],
    tile: '#7a4fd0',
    inlay: '#59429b',
    stone: '#cdbcf5',
    stoneShade: '#8b74c8',
    accent: '#ff9a3d',
    text: '#e6dcff',
    still: (ctx, w, hz) => {
      for (const [x, h, bw] of [[6, 70, 34], [44, 38, 26], [w - 26, 84, 40], [w - 70, 44, 28]]) {
        poly(ctx, [x - bw / 2, hz + 14, x - bw * 0.2, hz - h * 0.7, x + bw * 0.1, hz - h, x + bw / 2, hz + 14]);
        ctx.fillStyle = '#2b1c5c';
        ctx.fill();
        poly(ctx, [x + bw * 0.1, hz - h, x + bw / 2, hz + 14, x + bw * 0.12, hz + 14]);
        ctx.fillStyle = '#3d2a7c';
        ctx.fill();
      }
    },
    live: (ctx, w, hz, t) => {
      starsLive(ctx, w, hz, t, 40, '#efe4ff');
      const cx = w * 0.25;
      const cy = hz - 82;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.28);
      const disc = (front: boolean) => {
        for (const [r, c, lw] of [[62, '#ff7a2e', 5], [53, '#ffb545', 6], [44, '#ffe9a0', 4]] as const) {
          ctx.beginPath();
          ctx.ellipse(0, 0, r, r * 0.27, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
          ctx.strokeStyle = c;
          ctx.lineWidth = lw;
          ctx.setLineDash([r * 0.9, 5]);
          ctx.lineDashOffset = -t * (70 - r * 0.6);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      };
      disc(false);
      ell(ctx, 0, 0, 33);
      ctx.fillStyle = '#ffcf70';
      ctx.fill();
      ell(ctx, 0, 0, 29);
      ctx.fillStyle = '#05030f';
      ctx.fill();
      disc(true);
      ctx.restore();
      for (let i = 0; i < 10; i++) { // dust falling in
        const p = (t * 0.16 + hash(i)) % 1;
        const a = i * 2.1 + p * 5;
        const r = lerp(120, 30, p);
        ell(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.4, 1.8 * (1 - p) + 0.5);
        ctx.fillStyle = '#ffcf70';
        ctx.fill();
      }
    },
  },
  {
    // Constellations: the galaxy, and a cat drawn in it
    sky: ['#040a2c', '#0d2a6b', '#2b7bc0'],
    ground: ['#2458a8', '#0f2a66'],
    tile: '#4fa6ec',
    inlay: '#3873c4',
    stone: '#e4f1ff',
    stoneShade: '#93b6e2',
    accent: '#64e0ff',
    text: '#dcefff',
    still: (ctx, w, hz) => {
      ctx.save(); // a band of milk across the sky
      ctx.translate(w * 0.5, hz - 84);
      ctx.rotate(-0.24);
      for (let i = 0; i < 60; i++) {
        ell(ctx, (hash(i) - 0.5) * w * 1.3, (hash(i + 70) - 0.5) * 34, 10 + hash(i + 140) * 22, 6 + hash(i + 210) * 8);
        ctx.fillStyle = i % 3 ? 'rgba(120,190,255,.07)' : 'rgba(220,160,255,.08)';
        ctx.fill();
      }
      ctx.restore();
      hill(ctx, w, hz + 10, '#163f86', 12, 120, 80);
    },
    live: (ctx, w, hz, t) => {
      starsLive(ctx, w, hz, t, 60);
      // The cat constellation: ears, face, whisker stars.
      const pts = [[0, 26], [-5, 0], [8, 10], [24, 9], [36, -2], [33, 26], [16, 40], [0, 26]].map(([x, y]) => [w - 74 + x * 1.3, hz - 100 + y * 1.3]);
      const total = pts.length - 1;
      const drawn = Math.min(total, (t % 14) * 1.1);
      ctx.strokeStyle = 'rgba(100,224,255,.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 0; i < total && i < drawn; i++) {
        const f = Math.min(1, drawn - i);
        ctx.lineTo(lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f));
      }
      ctx.stroke();
      for (const [x, y] of [...pts, [w - 60, hz - 77], [w - 43, hz - 77]]) {
        ell(ctx, x, y, 2.7 + Math.sin(t * 3 + x) * 0.6);
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
      const m = (t % 6) / 0.9; // a shooting star now and then
      if (m < 1) {
        ctx.strokeStyle = `rgba(255,255,255,${1 - m})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(40 + m * 130, hz - 118 + m * 50);
        ctx.lineTo(16 + m * 130, hz - 127 + m * 50);
        ctx.stroke();
      }
    },
  },
  {
    // Aether: spacetime coming apart, politely
    sky: ['#6a5bd8', '#e58bd0', '#ffe3c2'],
    ground: ['#b7f0dc', '#6cc3cf'],
    tile: '#46a3bb',
    inlay: '#dcfff0',
    stone: '#ffffff',
    stoneShade: '#cdbdf0',
    accent: '#ff6fae',
    text: '#123f55',
    still: (ctx, w, hz) => {
      for (const [r, c] of [[150, '#ff9fb0'], [134, '#ffd48a'], [118, '#c8f5b0'], [102, '#8fe3ee'], [86, '#c9a8ff']] as const) {
        ctx.beginPath();
        ctx.arc(w / 2, hz + 14, r, Math.PI, TAU);
        ctx.strokeStyle = c;
        ctx.globalAlpha = 0.75;
        ctx.lineWidth = 15;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 13; i++) cloud(ctx, i * 36 - 12, hz + 2 + hash(i) * 8, 0.6 + hash(i + 4) * 0.5, i % 2 ? '#fff' : '#ffe9f6');
    },
    live: (ctx, w, hz, t) => {
      starsLive(ctx, w, hz, t, 18);
      for (const [x, y, s, p] of [[46, hz - 72, 1, 0], [w - 48, hz - 88, 1.1, 2], [w - 112, hz - 112, 0.55, 4]]) {
        ctx.save(); // islands adrift, each with its own tree
        ctx.translate(x, y + Math.sin(t * 0.7 + p) * 6);
        ctx.scale(s, s);
        ctx.rotate(Math.sin(t * 0.4 + p) * 0.05);
        poly(ctx, [-26, 0, 26, 0, 9, 22, -3, 28, -13, 17]);
        ctx.fillStyle = '#9a7fe0';
        ctx.fill();
        ell(ctx, 0, 0, 27, 7);
        ctx.fillStyle = '#9cecc0';
        ctx.fill();
        olive(ctx, 5, 1, 0.8, '#ff8fc0', '#ffc6dd');
        ctx.restore();
      }
    },
  },
];

/** Tiers past the authored eight repeat Aether. */
export const ageFor = (tier: number): Age => AGES[Math.min(Math.max(tier, 0), AGES.length - 1)];
export const AGE_TOTAL = AGES.length;

/** Floor painted past each side of the screen, for when the camera pulls back. */
export const GROUND_MARGIN = 90;

/** The courtyard floor: one terrace, paved in rings around the altar. */
export function paintGround(ctx: C2D, a: Age, w: number, h: number, hz: number, ax: number, ay: number) {
  const edge = () => {
    ctx.beginPath();
    ctx.moveTo(-GROUND_MARGIN - 10, hz + 34);
    ctx.quadraticCurveTo(w / 2, hz - 16, w + GROUND_MARGIN + 10, hz + 34);
    ctx.lineTo(w + GROUND_MARGIN + 10, h + 90);
    ctx.lineTo(-GROUND_MARGIN - 10, h + 90);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, hz, 0, h);
  g.addColorStop(0, a.ground[0]);
  g.addColorStop(1, a.ground[1]);
  edge();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const K = 0.46; // how far the floor is tipped towards us
  ctx.strokeStyle = a.tile;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.42;
  const rings = [66, 104, 150, 206, 272, 350, 440, 545, 670, 820];
  rings.forEach((r, i) => {
    ell(ctx, ax, ay, r, r * K);
    ctx.stroke();
    const next = rings[i + 1];
    if (!next) return;
    const n = 10 + i * 4;
    ctx.beginPath();
    for (let j = 0; j < n; j++) {
      const an = ((j + (i % 2) * 0.5) / n) * TAU;
      ctx.moveTo(ax + Math.cos(an) * r, ay + Math.sin(an) * r * K);
      ctx.lineTo(ax + Math.cos(an) * next, ay + Math.sin(an) * next * K);
    }
    ctx.stroke();
    for (let j = 0; j < n; j++) { // a few stones laid lighter, so it looks laid by paw
      if (hash(i * 31 + j) < 0.76) continue;
      const a0 = ((j + (i % 2) * 0.5) / n) * TAU;
      const a1 = a0 + TAU / n;
      ctx.beginPath();
      ctx.ellipse(ax, ay, next - 3, (next - 3) * K, 0, a0 + 0.02, a1 - 0.02);
      ctx.ellipse(ax, ay, r + 3, (r + 3) * K, 0, a1 - 0.02, a0 + 0.02, true);
      ctx.closePath();
      ctx.fillStyle = a.inlay;
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;
  // The dais: a painted key pattern, the one bit of true Greek pottery.
  ell(ctx, ax, ay, 64, 64 * K);
  ctx.fillStyle = a.inlay;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  for (let j = 0; j < 22; j++) {
    const a0 = (j / 22) * TAU;
    ctx.beginPath();
    ctx.ellipse(ax, ay, 56, 56 * K, 0, a0, a0 + TAU / 38);
    ctx.lineWidth = 6;
    ctx.strokeStyle = a.tile;
    ctx.stroke();
  }
  ctx.restore();
  edge();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/**
 * The Wonder, standing behind the courtyard and built by the player's own
 * progress: steps, columns, lintel, roof, then the bolt on top. What isn't
 * built yet is chalked in, so there is always something visibly unfinished.
 */
export function paintWonder(ctx: C2D, a: Age, x: number, y: number, progress: number, t: number) {
  const part = (i: number) => Math.max(0, Math.min(1, progress * 5 - i));
  const chalk = (p: number, build: () => void, fill: string) => {
    build();
    if (p >= 1) {
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.2)';
      ctx.fill();
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  const steps = part(0);
  for (let i = 0; i < 2; i++) chalk(steps * 2 - i, () => rr(ctx, -66 + i * 6, -8 - i * 8, 132 - i * 12, 9, 2), i ? a.stone : a.stoneShade);
  const cols = part(1);
  for (let i = 0; i < 6; i++) {
    const cx = -45 + i * 18;
    const p = Math.max(0, Math.min(1, cols * 6 - i));
    const built = p >= 1;
    if (p > 0 && !built) { // this column is going up right now
      rr(ctx, cx - 5, -16 - 42 * p, 10, 42 * p, 2);
      ctx.fillStyle = a.stone;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.stroke();
    } else chalk(p, () => rr(ctx, cx - 5, -58, 10, 42, 2), a.stone);
    if (built) {
      ctx.fillStyle = a.stoneShade;
      ctx.fillRect(cx + 0.8, -56, 2.6, 38);
    }
  }
  chalk(part(2) >= 1 ? 1 : part(2) * 0.99, () => rr(ctx, -58, -68, 116, 11, 2), a.stone);
  chalk(part(3) >= 1 ? 1 : part(3) * 0.99, () => poly(ctx, [-64, -68, 0, -97, 64, -68]), a.stoneShade);
  if (part(3) >= 1) {
    ell(ctx, 0, -78, 6);
    ctx.fillStyle = a.accent;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  const lit = part(4);
  if (lit > 0) {
    ctx.save();
    ctx.translate(0, -118 + Math.sin(t * 2) * 1.6);
    ctx.scale(0.55, 0.55);
    poly(ctx, [6, -32, -17, 5, -3, 5, -9, 32, 18, -8, 3, -8, 14, -32]);
    ctx.fillStyle = lit >= 1 ? '#ffce2e' : '#fff';
    ctx.globalAlpha = lit >= 1 ? 1 : 0.35 + lit * 0.5;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
