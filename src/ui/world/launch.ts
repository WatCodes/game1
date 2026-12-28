import { CREW, GRADES, RARITIES, ZONES } from '../../content/crew';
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
export interface Particle { x: number; y: number; vx: number; vy: number; r: number; life: number; color: string; shape: 'dot' | 'shard'; trail?: boolean }
/** A ring that spreads from a hit. */
export interface Wave { x: number; y: number; color: string; size: number; t: number }
export interface Shot {
  phase: 'wind' | 'hold' | 'fly' | 'roll' | 'open' | 'card';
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
  climb: number; // height gained per second, for the angle of the flames
  charge: number; // wind-ups done, 0..3, eased: storm, crowd and sparks follow it
  heat: number; // luck, 0..1: the flames follow it
  ring: number | null; // seconds until impact, while a tap would count
  squash: number;
  cracks: number; // 0..1
  strike: number; // a lightning bolt on the catapult, fading
  zoom: number;
  dim: number; // 0..1: the world steps back
  shake: number;
  flash: number;
  flashColor: string;
  parts: Particle[];
  waves: Wave[];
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
/** Like `mix`, for a colour that has already been mixed. */
const mixRgb = (a: string, b: string, t: number): string => {
  const v = a.match(/\d+/g)!.map(Number);
  return `rgb(${[1, 3, 5].map((i, k) => Math.round(lerp(v[k], parseInt(b.slice(i, i + 2), 16), t))).join()})`;
};
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;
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

export function urn(c: C2D, x: number, y: number, s: number, rot: number, cracks: number, t: number) {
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
  const lines = [
    [[-25, -2], [-14, 8], [-6, -7], [4, 7], [13, -8], [25, 3]],
    [[-6, -7], [-10, -20], [-2, -29]],
    [[4, 7], [0, 17], [8, 28]],
    [[-14, 8], [-19, 18], [-12, 27]],
  ];
  lines.forEach((pts, i) => {
    const n = Math.ceil(clamp(cracks * 4 - i) * pts.length);
    if (n < 2) return;
    strokePts(c, pts.slice(0, n), 7, INK);
    strokePts(c, pts.slice(0, n), 3.4, '#fffbe0');
  });
  if (cracks > 0.4) { // somebody's awake in there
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

/** The way into each zone, with its name on. `whole`: nobody has been through it yet. */
function gate(c: C2D, x: number, y: number, k: number, whole: boolean) {
  if (whole) { // a wall of light from the floor to the sky
    c.globalAlpha = 0.5;
    box(c, RARITY_COLOR[k as 0 | 1 | 2 | 3], x - 26, -400, 52, y + 400);
    c.globalAlpha = 0.85;
    box(c, '#fff', x - 26, -400, 7, y + 400);
    fillPoly(c, '#fff', [x - 8, y, x + 6, y, x + 22, -400, x + 8, -400]);
    c.globalAlpha = 1;
  }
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

/** Fire off the back of the urn, longer and hotter with luck. */
function flames(c: C2D, x: number, y: number, s: Shot, now: number) {
  const angle = -Math.atan2(s.climb, Math.max(200, s.speed * PX)); // the way it came
  const len = (60 + s.heat * 190) * (0.9 + 0.1 * Math.sin(now * 50));
  const cols = s.heat > 0.75 ? ['#ffce2e', '#fff3b0', '#fff'] : s.heat > 0.4 ? ['#f0703c', '#ffce2e', '#fff3b0'] : ['#4fc3f2', '#a9ecf5', '#fff'];
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  cols.forEach((col, i) => {
    const w = (34 + s.heat * 14) * (1 - i * 0.27);
    const l = len * (1 - i * 0.24);
    c.beginPath();
    c.moveTo(8, -w);
    for (let k = 1; k <= 3; k++) { // tongues
      const ty = lerp(-w, w, (k - 0.5) / 3);
      const tip = l * (k === 2 ? 1 : 0.68) * (0.86 + 0.14 * Math.sin(now * 38 + k * 2 + i));
      c.quadraticCurveTo(-tip * 0.5, lerp(-w, w, (k - 1) / 3) * 1.05, -tip, ty * 0.8);
      c.quadraticCurveTo(-tip * 0.45, ty, k === 3 ? 8 : -l * 0.28, lerp(-w, w, k / 3));
    }
    c.closePath();
    if (i === 0) ink(c, col);
    else {
      c.fillStyle = col;
      c.fill();
    }
  });
  c.restore();
}

/** Tap when the moving ring meets the still one. */
function ring(c: C2D, x: number, y: number, left: number) {
  const hot = Math.abs(left) < GRADES[0].seconds;
  const color = hot ? '#ffce2e' : left < GRADES[2].seconds ? '#ff8a55' : '#fff';
  const still = 46;
  const circle = (r: number, w: number, col: string) => {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  };
  circle(still, 15, INK);
  circle(still, 8, hot ? '#fff' : '#ffce2e');
  const r = still + Math.max(0, left) * 190;
  circle(r, 17, INK);
  circle(r, 10, color);
}

/** The city turns out to watch, more of it with every good pull. */
function crowd(c: C2D, x: number, y: number, s: Shot, now: number) {
  for (let i = 0; i < 11; i++) {
    const up = clamp(s.charge * 3.7 - i);
    if (up <= 0) continue;
    const beat = Math.abs(Math.sin(now * 6.9 + (i % 3) * 0.5)) * 13 * clamp(s.charge / 2);
    c.save();
    c.translate(x + ((i * 137) % 400) - 60, y + 66 * (1 - up) - beat + (i % 2) * 7);
    c.scale(0.72, 0.72);
    catFront(c, FURS[(i * 5) % FURS.length], { t: now + i, face: { ...CALM, lookY: -0.4, happy: s.charge > 1.4 && i % 3 !== 0, shock: s.phase === 'hold' && i % 3 === 0 ? 0.8 : 0 }, side: i % 2 ? 1 : -1 });
    c.restore();
  }
}

let bolt: number[][] = [];
let boltAt = -1;
let struck: number[][] = [];

/** `lift` raises the scene clear of the meter while winding up. `fur` is Walter as dressed today. */
export function drawLaunch(c: C2D, H: number, s: Shot, now: number, dt: number, calm: boolean, lift: number, fur: Fur): void {
  const W = LAUNCH_W;
  const { urnX, r } = stage(H);
  const ground = stage(H).ground - lift;
  const z = zoneAt(s.x);
  const next = Math.min(3, z + 1);
  const L = CREW.ZONE_LENGTH;
  const blend = clamp((s.x - (z + 1) * L + 50) / 50);
  const storm = clamp(s.charge / 3) * 0.92 * clamp(1 - s.x / 90);
  const tone = (i: number) => {
    const day = mix(LOOK[z][i], LOOK[next][i], blend);
    return storm > 0 && i !== 2 && i !== 3 ? mixRgb(day, LOOK[2][i], storm) : storm > 0 ? mixRgb(day, '#7a6a94', storm * 0.6) : day;
  };
  const sx = (m: number) => urnX + (m - s.x) * PX;
  const held = s.phase === 'wind' || s.phase === 'hold';
  const home = sx(0) - 40;
  const rest = s.phase === 'open';
  const grow = rest ? 1 + 1.7 * ease(s.t / 0.5) : 1;
  const strain = held ? -0.09 * s.charge : 0;
  const land: [number, number] = [urnX, ground - 28 - s.h];
  const [ux, uy] = held
    ? cup(s.arm + strain, home, ground + 8)
    : rest
      ? [lerp(land[0], W / 2, ease(s.t / 0.5)), lerp(land[1], H * 0.46, ease(s.t / 0.5))]
      : s.phase === 'fly' && s.x < 40 ? [lerp(home + 60, urnX, clamp(s.t * 3)), land[1]] : land;

  c.save();
  box(c, INK, 0, 0, W, H);
  if (s.shake > 0 && !calm) {
    c.translate(Math.sin(now * 91) * s.shake * 0.5, Math.cos(now * 77) * s.shake * 0.5);
    c.rotate(Math.sin(now * 63) * s.shake * 0.0009);
  }
  if (s.zoom !== 1) { // on Walter while he waits, otherwise on the urn
    const [zx, zy] = s.phase === 'hold' ? [home + 70, ground - 50] : [ux, clamp(uy, H * 0.25, ground)];
    c.translate(zx, zy);
    c.scale(s.zoom, s.zoom);
    c.translate(-zx, -zy);
  }

  const sky = c.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, tone(0));
  sky.addColorStop(1, tone(1));
  box(c, sky, -60, -60, W + 120, H + 120);
  if (z !== 2 && storm < 0.5) sun(c, W * 0.8, Math.max(150, ground * 0.32), z === 3 ? 38 : 26, '#fff2b0', z === 3 ? '#ffce2e' : '#ffe27a', now);
  if (held && s.charge > 0.5) { // power gathers behind the urn
    c.save();
    c.translate(ux, uy);
    c.rotate(calm ? 0 : now * 0.5);
    c.globalAlpha = 0.16 + 0.12 * s.charge;
    for (let i = 0; i < 10; i++) {
      c.rotate(TAU / 10);
      fillPoly(c, i % 2 ? '#ffce2e' : '#b79cff', [0, 0, 700, -110, 700, 110]);
    }
    c.restore();
  }
  const drift = s.x * PX * 0.15 + now * (8 + storm * 60);
  for (let i = 0; i < 4 + storm * 5; i++) {
    const x = ((i * 157 - drift) % 560 + 560) % 560 - 80;
    cloud(c, x, ground * (0.3 + hash(i + 3) * 0.34) * (i > 3 ? 0.5 : 1), (0.9 + hash(i) * 0.7) * (1 + storm * 0.7), z === 2 || storm > 0.5 ? '#6a5490' : 'rgba(255,255,255,.85)');
  }
  if ((z === 2 || storm > 0.55) && !calm) {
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
  if (home > -300) crowd(c, home, ground + 2, s, now);
  box(c, tone(2), -60, ground, W + 120, H);
  box(c, tone(3), -60, ground + 38, W + 120, H);
  box(c, INK, -60, ground - 1.5, W + 120, 3);

  c.textAlign = 'center';
  c.font = '15px "Bagel Fat One", sans-serif';
  if (!held) for (let m = Math.max(0, Math.floor((s.x - 100) / 50) * 50); sx(m) < W + 40; m += 50) {
    c.fillStyle = zoneAt(m) === 1 || zoneAt(m) === 2 ? 'rgba(255,255,255,.8)' : 'rgba(26,18,48,.55)';
    c.fillRect(sx(m) - 1.5, ground + 3, 3, 12);
    c.fillText(`${m} m`, sx(m), ground + 62);
  }
  for (let k = Math.max(1, Math.floor((s.x - urnX / PX - 50) / 40)); sx(k * 40) < W + 90; k++) {
    const into = (k * 40) % L;
    if (into > 24 && into < L - 30 && !(held && k < 3)) nearThing(c, zoneAt(k * 40), sx(k * 40), ground + 6, k, urnX, now);
  }
  for (let k = 1; k < 4; k++) if (Math.abs(sx(k * L) - W / 2) < W / 2 + 120) gate(c, sx(k * L), ground + 6, k, s.x < k * L);

  if (home > -300) {
    const jig = held && !calm ? Math.sin(now * 70) * s.charge * 0.8 : 0;
    catapult(c, home + jig, ground + 8, s.arm + strain);
    c.save(); // Walter runs the thing. Walter does not flinch.
    c.translate(home + 118, ground + 16);
    c.scale(1.25, 1.25);
    catFront(c, fur, { t: now, face: { ...CALM, blink: now % 3.6 < 0.15 ? 1 : 0, lookX: s.phase === 'wind' ? -0.8 : s.phase === 'hold' ? 0 : 0.9, lookY: held ? 0 : -0.6 }, side: 1 });
    c.restore();
  }
  if (s.dim > 0.01) {
    c.globalAlpha = s.dim * (rest ? 0.82 : 0.42);
    box(c, '#1a1230', -80, -80, W + 160, H + 160);
    c.globalAlpha = 1;
    if (s.phase === 'hold') { // he's the one still lit
      c.save();
      c.translate(home + 118, ground + 16);
      c.scale(1.25, 1.25);
      catFront(c, fur, { t: now, face: { ...CALM, blink: s.t > 0.7 && s.t < 0.85 ? 1 : 0, lookX: 0, lookY: 0 }, side: 1 });
      c.restore();
    }
  }
  if (s.strike > 0 && !calm) {
    if (s.strike > 0.94 || !struck.length) struck = lightningPath(ux + rand(-90, 90), -60, ux, uy, 46);
    c.globalAlpha = clamp(s.strike * 2);
    strokePts(c, struck, 22, 'rgba(255,206,46,.6)');
    strokePts(c, struck, 9, '#fffbe0');
    c.globalAlpha = 1;
  } else struck = [];

  if (!held && !rest) {
    ell(c, ux, ground + 6, Math.max(9, r * (1 - s.h / H)), 5.5);
    c.fillStyle = 'rgba(26,18,48,.3)';
    c.fill();
  }
  if (s.phase === 'fly' && s.speed > 60 && !calm) {
    c.strokeStyle = 'rgba(255,255,255,.75)';
    c.lineCap = 'round';
    for (let i = 0; i < 12 + s.heat * 16; i++) {
      const tick = Math.floor(s.t * 14);
      const x = hash(i * 3 + tick) * W;
      const y = hash(i + tick) * ground;
      c.lineWidth = 2 + hash(i) * 3;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 70 + hash(i + 9) * 90, y);
      c.stroke();
    }
  }
  if (rest && !s.popped) {
    c.save();
    c.translate(ux, uy);
    c.rotate(calm ? 0 : now * (0.4 + s.cracks));
    c.globalAlpha = 0.35 + s.cracks * 0.5;
    const len = (0.25 + s.cracks) * H * ease(s.t / 0.5);
    for (let i = 0; i < 12; i++) {
      c.rotate(TAU / 12);
      fillPoly(c, i % 3 ? RARITY_COLOR[s.zone as 0 | 1 | 2 | 3] : '#fff', [0, 0, len, -len * 0.12, len, len * 0.12]);
    }
    c.restore();
  }
  for (const w of s.waves) {
    w.t += dt * 2.2;
    w.x -= s.dx * PX;
    if (w.t >= 1) continue;
    c.beginPath();
    c.arc(w.x, w.y - (rest ? 0 : lift), 20 + ease(w.t) * 190 * w.size, 0, TAU);
    c.lineWidth = 26 * (1 - w.t) * Math.sqrt(w.size);
    c.strokeStyle = w.color;
    c.stroke();
  }
  s.waves = s.waves.filter((w) => w.t < 1);
  if (s.phase === 'fly') flames(c, ux, uy, s, now);
  for (const p of s.parts) {
    p.life -= dt * 1.4;
    p.x += p.vx * dt - (p.trail ? s.dx * PX : 0);
    p.y += p.vy * dt;
    p.vy += 700 * dt;
    if (p.life <= 0) continue;
    const size = p.r * Math.min(1, p.life * 1.6);
    const y = p.y - (rest ? 0 : lift);
    if (p.shape === 'shard') {
      const a = p.x * 0.03 + p.r;
      const at = (k: number, m: number) => [p.x + Math.cos(a + k) * size * m, y + Math.sin(a + k) * size * m];
      poly(c, [...at(0, 1.3), ...at(2.3, 0.8), ...at(4, 1)]);
    } else ell(c, p.x, y, size);
    if (p.trail || size < 4) { // an outline would swallow the small ones
      c.fillStyle = p.color;
      c.fill();
    } else ink(c, p.color, 1.8);
  }
  s.parts = s.parts.filter((p) => p.life > 0 && p.y < H + 60);

  if (!s.popped) {
    c.save();
    c.translate(ux, uy);
    const q = calm ? 0 : s.squash;
    c.scale(1 + q * 0.35, 1 - q * 0.3);
    urn(c, 0, 0, grow * (held ? 1 : 1.12), (held ? Math.sin(now * 60) * 0.02 * s.charge : s.rot) + s.wobble, s.cracks, now);
    c.restore();
  }
  if (s.phase === 'fly' && s.ring !== null) ring(c, ux, uy, s.ring);
  c.restore();
  // Bars at the top and bottom when it matters.
  const bar = s.phase === 'hold' || s.phase === 'roll' ? s.dim * 0.075 * H : 0;
  if (bar > 1) {
    box(c, INK, 0, 0, W, bar);
    box(c, INK, 0, H - bar, W, bar);
  }
  if (s.flash > 0) {
    c.globalAlpha = Math.min(0.9, s.flash) * (calm ? 0.2 : 1);
    box(c, s.flashColor, 0, 0, W, H);
    c.globalAlpha = 1;
  }
}
