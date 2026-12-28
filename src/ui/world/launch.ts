import { CREW, RARITIES, ZONES } from '../../content/crew';
import { cloud, cypress, olive, sail, sun } from './ages';
import { CALM, catFront, FURS, type Fur } from './cat';
import { RARITY_COLOR } from './heroes';
import { boltPath, clamp, ell, hash, ink, INK, lerp, lightningPath, poly, rand, rr, strokePts, TAU, type C2D } from './ink';

/**
 * The Catapult's flight (docs/CREW.md). Pure drawing: it reads a `Shot` and
 * paints one frame. Like the courtyard, the screen is always 390 wide; ground
 * is laid out in metres, so the scenery, the gates and the distance readout
 * can't disagree about where the urn is.
 */
export interface Particle { x: number; y: number; vx: number; vy: number; r: number; life: number; color: string; trail?: boolean }
export interface Shot {
  phase: 'aim' | 'loose' | 'fly' | 'open' | 'card';
  t: number; // seconds into the phase
  x: number; // metres travelled
  dx: number; // metres moved this frame
  h: number; // height above the ground
  rot: number;
  arm: number; // 0 cocked … 1 thrown
  wobble: number;
  popped: boolean;
  zone: number; // where the urn will crack open
  speed: number;
  shake: number;
  flash: number;
  flashColor: string;
  parts: Particle[];
}

export const LAUNCH_W = 390;
export const PX = 5; // units per metre
const URN = 27;
export const zoneAt = (metres: number): number => clamp(Math.floor(metres / CREW.ZONE_LENGTH), 0, 3);
/** Where the urn sits on screen, and the floor line. */
export const stage = (h: number) => ({ urnX: 142, ground: h * 0.76, r: URN });

// Sky top, sky foot, ground, ground shade, far hills.
const LOOK = [
  ['#3f9be8', '#c9efff', '#f3d9a4', '#dfb978', '#8fc97a'],
  ['#2f86dc', '#a9ecf5', '#2f9fd8', '#1d78b4', '#e9dcc0'],
  ['#2a1c55', '#8f5aa8', '#5a4a82', '#43366a', '#3d2f66'],
  ['#ff9a5c', '#ffe9a8', '#fff3cf', '#f2d48c', '#ffd98a'],
];

const mix = (a: string, b: string, t: number): string =>
  `rgb(${[1, 3, 5].map((i) => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t))).join()})`;
const box = (c: C2D, fill: string | CanvasGradient, x: number, y: number, w: number, h: number) => {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
};
const fillPoly = (c: C2D, fill: string, pts: number[]) => {
  poly(c, pts);
  c.fillStyle = fill;
  c.fill();
};

/** Scenery, so no outline. */
function temple(c: C2D, x: number, y: number, s: number, lit: string, shade: string, roof: string) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  box(c, shade, -62, -9, 124, 10);
  box(c, lit, -55, -16, 110, 8);
  for (let i = 0; i < 5; i++) {
    box(c, lit, -47 + i * 21, -60, 10, 46);
    box(c, shade, -41 + i * 21, -60, 4, 46);
  }
  box(c, lit, -56, -70, 112, 11);
  fillPoly(c, roof, [-64, -70, 0, -98, 64, -70]);
  c.restore();
}

function farThing(c: C2D, zone: number, x: number, y: number, r: number, t: number) {
  if (zone === 0) {
    ell(c, x, y + 30, 165 + r * 60, 80 + r * 66);
    c.fillStyle = r > 0.5 ? LOOK[0][4] : '#a9d98c';
    c.fill();
    if (r > 0.3) temple(c, x, y - 40 - r * 62, 0.72, '#fff6e2', '#e3cfa4', '#f0703c');
    else for (const dx of [-60, -20, 34]) cypress(c, x + dx, y - 34, 50 + r * 40, '#3d8a55');
  } else if (zone === 1) {
    ell(c, x, y + 20, 120 + r * 50, 60 + r * 44);
    c.fillStyle = LOOK[1][4];
    c.fill();
    for (let i = 0; i < 4; i++) { // a whitewashed village
      const bx = x - 54 + i * 28;
      const by = y - 38 - hash(r * 9 + i) * 28;
      box(c, '#ffffff', bx, by, 24, 40);
      box(c, '#cfe0ea', bx + 17, by, 7, 40);
      if (i % 2) {
        c.beginPath();
        c.arc(bx + 12, by, 12, Math.PI, 0);
        c.fillStyle = '#2f86dc';
        c.fill();
      } else box(c, '#2f86dc', bx + 7, by + 11, 6, 9);
    }
  } else if (zone === 2) {
    fillPoly(c, LOOK[2][4], [x - 160, y, x - 44, y - 130 - r * 90, x - 8, y - 92 - r * 40, x + 40, y - 150, x + 160, y]);
    fillPoly(c, '#322558', [x + 40, y - 150, x + 160, y, x + 26, y]);
  } else {
    temple(c, x, y - 24 - r * 40, 1.3, '#fffaf0', '#ffdf8a', '#ffce2e');
    for (const [dx, s] of [[-86, 1.1], [-20, 1.5], [62, 1.2]]) cloud(c, x + dx + Math.sin(t + dx) * 3, y + 2, s, '#ffffff');
  }
}

/** One of the locals, watching the urn go over. */
function onlooker(c: C2D, x: number, y: number, n: number, urnX: number, t: number) {
  const fur: Fur = FURS[Math.floor(hash(n) * FURS.length)];
  const near = Math.abs(x - urnX) < 150;
  c.save();
  c.translate(x, y - (near ? Math.abs(Math.sin(t * 9 + n)) * 13 : 0));
  c.scale(0.8, 0.8);
  catFront(c, fur, { t: t + n, face: { ...CALM, lookX: clamp((urnX - x) / 120, -1, 1), lookY: -0.7, happy: near && n % 2 === 0, shock: near && n % 2 ? 0.7 : 0 }, side: n % 2 ? 1 : -1 });
  c.restore();
}

function nearThing(c: C2D, zone: number, x: number, y: number, n: number, urnX: number, t: number) {
  const r = hash(n + 500);
  if (zone === 0) {
    if (r > 0.6) onlooker(c, x, y, n, urnX, t);
    else if (r > 0.3) olive(c, x, y, 2.1, '#3d8a55', '#7cc468');
    else {
      box(c, '#fff6e2', x - 9, y - 88, 18, 88);
      box(c, '#e3cfa4', x + 3, y - 88, 6, 88);
      box(c, '#fff6e2', x - 15, y - 97, 30, 11);
      box(c, '#e3cfa4', x - 15, y - 7, 30, 9);
    }
  } else if (zone === 1) {
    if (r > 0.45) {
      sail(c, x, y + 4, 2.3, t);
      if (r > 0.75) {
        c.save();
        c.translate(x - 4, y + 6);
        c.scale(0.45, 0.45);
        catFront(c, FURS[n % FURS.length], { t: t + n, face: { ...CALM, lookY: -0.7 } });
        c.restore();
      }
    } else {
      c.strokeStyle = 'rgba(255,255,255,.75)';
      c.lineWidth = 3;
      c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.arc(x + i * 24, y + 22 + Math.sin(t * 3 + i) * 2, 11, Math.PI * 1.1, Math.PI * 1.9);
        c.stroke();
      }
    }
  } else if (zone === 2) {
    const h = 44 + r * 66;
    fillPoly(c, '#a99cc8', [x - 10, y, x - 10, y - h, x, y - h - 12, x + 10, y - h + 6, x + 10, y]);
    box(c, '#7b6ca6', x + 3, y - h + 2, 7, h - 2);
    fillPoly(c, '#7b6ca6', [x + 26, y, x + 34, y - 17, x + 58, y - 13, x + 62, y]);
  } else if (r > 0.45) onlooker(c, x, y, n, urnX, t);
  else cloud(c, x, y - 4, 1.4, '#ffffff');
}

/** The one machine in the scene, so it gets the ink. */
function catapult(c: C2D, x: number, y: number, arm: number) {
  const a = armAngle(arm);
  c.save();
  c.translate(x, y);
  rr(c, -58, -25, 116, 15, 5);
  ink(c, '#a8693f');
  poly(c, [-14, -24, 6, -70, 18, -70, 38, -24, 25, -24, 12, -53, -1, -24]);
  ink(c, '#c98a4c');
  c.save();
  c.translate(12, -42);
  c.rotate(a);
  rr(c, -14, -6, 78, 12, 5);
  ink(c, '#e8b76f');
  c.beginPath(); // the cup
  c.arc(72, 0, 17, Math.PI * 0.42, Math.PI * 1.58);
  ink(c, '#f0703c');
  c.restore();
  ell(c, 12, -42, 7);
  ink(c, '#ffce2e');
  for (const wx of [-40, 40]) {
    ell(c, wx, -11, 17);
    ink(c, '#c98a4c');
    ell(c, wx, -11, 5);
    ink(c, '#ffce2e', 2.4);
  }
  c.restore();
}
const armAngle = (arm: number) => -2.5 + arm * 1.75; // cocked back → thrown forward
/** Where the cup holds the urn. */
const cup = (arm: number, x: number, y: number): [number, number] => [x + 12 + Math.cos(armAngle(arm)) * 78, y - 46 + Math.sin(armAngle(arm)) * 78];

function urn(c: C2D, x: number, y: number, s: number, rot: number, cracks: number, t: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  for (const k of [-1, 1]) { // the ears that give it away
    poly(c, [k * 19, -20, k * 17, -45, k * 3, -30]);
    ink(c, '#d95a2b');
    for (const [w, col] of [[9.5, INK], [4.4, '#d95a2b']] as const) {
      c.beginPath();
      c.moveTo(k * 13, -20);
      c.quadraticCurveTo(k * 38, -16, k * 24, 3);
      c.lineWidth = w;
      c.lineCap = 'round';
      c.strokeStyle = col;
      c.stroke();
    }
  }
  c.beginPath();
  c.moveTo(-12, -29);
  c.lineTo(12, -29);
  c.quadraticCurveTo(10, -20, 19, -13);
  c.quadraticCurveTo(36, 6, 12, 28);
  c.lineTo(-12, 28);
  c.quadraticCurveTo(-36, 6, -19, -13);
  c.quadraticCurveTo(-10, -20, -12, -29);
  ink(c, '#f0703c');
  c.save();
  c.clip();
  box(c, '#fff6e2', -30, -12, 60, 5);
  box(c, '#fff6e2', -30, 14, 60, 5);
  c.restore();
  rr(c, -16, -34, 32, 8, 3);
  ink(c, '#d95a2b', 2.6);
  rr(c, -14, 25, 28, 7, 3);
  ink(c, '#d95a2b', 2.6);
  c.save();
  c.translate(0, 3);
  boltPath(c, 0.33);
  ink(c, '#ffce2e', 2.2);
  c.restore();
  if (cracks > 0) {
    const pts = [[-25, -2], [-14, 8], [-6, -7], [4, 7], [13, -8], [25, 3]].slice(0, 2 + cracks * 2);
    strokePts(c, pts, 7, INK);
    strokePts(c, pts, 3.4, '#fffbe0');
  }
  if (cracks > 1) { // somebody's awake in there
    const b = t % 1.6 < 0.12 ? 0.15 : 1;
    for (const k of [-1, 1]) {
      ell(c, k * 6.5, -19, 4.4, 4.6 * b);
      ink(c, '#b6ec4e', 2);
      ell(c, k * 6.5, -19, 1.6, 3.4 * b);
      c.fillStyle = INK;
      c.fill();
    }
  }
  c.restore();
}

/** The way into each zone, with its name on. */
function gate(c: C2D, x: number, y: number, k: number) {
  for (const o of [-60, 60]) {
    rr(c, x + o - 11, y - 196, 22, 198, 3);
    ink(c, '#fff6e2');
    rr(c, x + o - 17, y - 206, 34, 13, 4);
    ink(c, '#fff6e2');
    rr(c, x + o - 16, y - 8, 32, 12, 4);
    ink(c, '#fff6e2');
  }
  rr(c, x - 88, y - 262, 176, 57, 10);
  ink(c, RARITY_COLOR[k as 0 | 1 | 2 | 3], 3.5);
  c.fillStyle = INK;
  c.textAlign = 'center';
  c.font = '27px "Bagel Fat One", sans-serif';
  c.fillText(RARITIES[k], x, y - 233);
  c.font = '800 13px Nunito, sans-serif';
  c.fillText(ZONES[k], x, y - 214);
}

let bolt: number[][] = [];
let boltAt = -1;

/** `lift` raises the scene clear of the meter while aiming. `fur` is Walter as dressed today. */
export function drawLaunch(c: C2D, H: number, s: Shot, now: number, dt: number, calm: boolean, lift: number, fur: Fur): void {
  const W = LAUNCH_W;
  const { urnX, r } = stage(H);
  const ground = stage(H).ground - lift;
  const z = zoneAt(s.x);
  const next = Math.min(3, z + 1);
  const L = CREW.ZONE_LENGTH;
  const blend = clamp((s.x - (z + 1) * L + 50) / 50);
  const tone = (i: number) => mix(LOOK[z][i], LOOK[next][i], blend);
  c.save();
  if (s.shake > 0 && !calm) c.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);

  const sky = c.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, tone(0));
  sky.addColorStop(1, tone(1));
  box(c, sky, -20, -20, W + 40, H + 40);
  if (z !== 2) sun(c, W * 0.8, Math.max(150, ground * 0.32), z === 3 ? 38 : 26, '#fff2b0', z === 3 ? '#ffce2e' : '#ffe27a', now);
  const drift = s.x * PX * 0.15 + now * 8;
  for (let i = 0; i < 4; i++) {
    const x = ((i * 157 - drift) % 560 + 560) % 560 - 80;
    cloud(c, x, ground * (0.3 + hash(i + 3) * 0.34), 0.9 + hash(i) * 0.7, z === 2 ? '#6a5490' : 'rgba(255,255,255,.85)');
  }
  if (z === 2 && !calm) {
    const beat = Math.floor(now * 2.6);
    if (beat !== boltAt && hash(beat) > 0.45) {
      const x = hash(beat + 5) * W;
      bolt = lightningPath(x, -10, x + rand(-50, 50), ground - 40, 40);
    }
    boltAt = beat;
    if (hash(beat) > 0.45 && (now * 2.6) % 1 < 0.35) {
      strokePts(c, bolt, 9, 'rgba(255,206,46,.5)');
      strokePts(c, bolt, 4, '#fff8d2');
    }
  }

  const fo = s.x * PX * 0.35;
  for (let k = Math.floor((fo - 320) / 300); k * 300 - fo < W + 320; k++) farThing(c, zoneAt((k * 300 - urnX) / (PX * 0.35)), k * 300 - fo, ground, hash(k), now);
  box(c, tone(2), -20, ground, W + 40, H);
  box(c, tone(3), -20, ground + 38, W + 40, H);
  box(c, INK, -20, ground - 1.5, W + 40, 3);

  const sx = (m: number) => urnX + (m - s.x) * PX;
  c.textAlign = 'center';
  c.font = '15px "Bagel Fat One", sans-serif';
  for (let m = Math.max(0, Math.floor((s.x - 100) / 50) * 50); sx(m) < W + 40; m += 50) {
    c.fillStyle = zoneAt(m) === 1 || zoneAt(m) === 2 ? 'rgba(255,255,255,.8)' : 'rgba(26,18,48,.55)';
    c.fillRect(sx(m) - 1.5, ground + 3, 3, 12);
    c.fillText(`${m} m`, sx(m), ground + 62);
  }
  for (let k = Math.max(1, Math.floor((s.x - urnX / PX - 50) / 40)); sx(k * 40) < W + 90; k++) {
    const into = (k * 40) % L;
    if (into > 24 && into < L - 30) nearThing(c, zoneAt(k * 40), sx(k * 40), ground + 6, k, urnX, now);
  }
  for (let k = 1; k < 4; k++) if (Math.abs(sx(k * L) - W / 2) < W / 2 + 120) gate(c, sx(k * L), ground + 6, k);

  const held = s.phase === 'aim' || s.phase === 'loose';
  const home = sx(0) + 32;
  if (home > -140) {
    catapult(c, home, ground + 8, s.arm);
    c.save(); // Walter runs the thing. Walter does not flinch.
    c.translate(home + 108, ground + 12);
    c.scale(1.12, 1.12);
    catFront(c, fur, { t: now, face: { ...CALM, blink: now % 3.6 < 0.15 ? 1 : 0, lookX: held ? -0.8 : 0.9, lookY: held ? 0 : -0.6 }, side: 1 });
    c.restore();
  }

  const grow = s.phase === 'open' ? 1 + 1.1 * Math.min(1, s.t / 0.5) : 1;
  const [ux, uy] = held ? cup(s.arm, home, ground + 8) : [lerp(home + 60, urnX, s.phase === 'fly' ? clamp(s.t * 3) : 1), ground - 28 * grow - s.h];
  if (!held && !s.popped) {
    ell(c, ux, ground + 6, Math.max(9, r * grow * (1 - s.h / H)), 5.5);
    c.fillStyle = 'rgba(26,18,48,.3)';
    c.fill();
  }
  if (s.phase === 'fly' && s.speed > 60 && !calm) {
    c.strokeStyle = 'rgba(255,255,255,.7)';
    c.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const tick = Math.floor(s.t * 14);
      const x = hash(i * 3 + tick) * W;
      const y = hash(i + tick) * ground;
      c.lineWidth = 2 + hash(i) * 2.5;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 70 + hash(i + 9) * 60, y);
      c.stroke();
    }
  }
  for (const p of s.parts) {
    p.life -= dt * 1.4;
    p.x += p.vx * dt - (p.trail ? s.dx * PX : 0);
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    if (p.life <= 0) continue;
    ell(c, p.x, p.y - lift, p.r * p.life);
    if (p.trail || p.r * p.life < 3) { // an outline would swallow the small ones
      c.fillStyle = p.color;
      c.fill();
    } else ink(c, p.color, 1.8);
  }
  s.parts = s.parts.filter((p) => p.life > 0);

  const shaking = s.phase === 'open' && s.t > 0.5 && !s.popped;
  if (shaking) {
    c.save();
    c.translate(ux, uy);
    c.rotate(calm ? 0 : s.t * 0.7);
    c.globalAlpha = 0.6;
    const len = Math.min(1, (s.t - 0.5) * 1.1) * H * 0.8;
    for (let i = 0; i < 12; i++) {
      c.rotate(TAU / 12);
      fillPoly(c, RARITY_COLOR[s.zone as 0 | 1 | 2 | 3], [0, 0, len, -len * 0.13, len, len * 0.13]);
    }
    c.restore();
  }
  if (!s.popped) urn(c, ux, uy, grow, s.rot + s.wobble, shaking ? clamp(Math.ceil((s.t - 0.5) / 0.42), 1, 3) : 0, now);
  c.restore();
  if (s.flash > 0) {
    c.globalAlpha = Math.min(0.75, s.flash) * (calm ? 0.3 : 1);
    box(c, s.flashColor, 0, 0, W, H);
    c.globalAlpha = 1;
  }
}
