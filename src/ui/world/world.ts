import { AGE_TOTAL, ageFor, GROUND_MARGIN, paintGround, type Age } from './ages';
import { CALM, catFront, catLoaf, catRun, FURS, WALTER_FUR, type Face, type Fur } from './cat';
import type { HatId } from './hats';
import { clamp, ell, hash, ink, INK, lerp, lightningPath, poly, rand, Spring, strokePts, TAU, type C2D } from './ink';
import { paintAir, paintBowl, paintCatTree, paintHeat, paintLamp, paintRocket, paintSpark, paintStorm } from './props';
import { heroFur } from './heroes';
import { furFor } from './roster';
import { paintAltar, paintPlot, paintStationBase, paintStationTop, stationArt, stationLevel, stationRise } from './stations';
import { paintBuilders, paintWonder } from './wonders';

/**
 * The living courtyard: a small retained scene drawn to one canvas at the
 * display's own frame rate. It only ever *reads* the game — `sync()` hands it
 * the throttled snapshot, and actions poke it (`strike`, `bought`, `cheer`) — so
 * nothing here can affect balance or saves.
 *
 * All coordinates are design units: the screen is always 390 wide.
 */
export const DESIGN_W = 390;
const DOCK = 84;
/** How far the camera pulls back when a sheet covers the lower half. */
const PULL = 0.3;

export interface WorldInput {
  tier: number;
  /** `slot` is the source's place in its age, so a station never moves. `bonus` is its count
   *  multiplier; `boss` the manager posted there. Sleep and energy: docs/CREW.md. */
  stations: { id: string; owned: number; slot: number; bonus: number; asleep: boolean; energy: number; boss: string | null }[];
  /** Sources with nothing built yet. `ready` when one can be bought right now. */
  plots: { slot: number; ready: boolean }[];
  /** Power is flowing into the Wonder. */
  building: boolean;
  /** Orbital launch window (Ascent only): a rocket goes up when it opens. */
  launch: boolean;
  /** 0..1 heat in the accretion disk (Erebus only). */
  heat: number;
  /** A peak-demand window is open: the altar pays triple. */
  peak: boolean;
  charge: number;
  ready: boolean;
  progress: number;
  /** 0..1-ish: how hard the grid is working. Sets the pace of everything. */
  pace: number;
}

/** What a tap landed on. */
export type Hit = { kind: 'cat' } | { kind: 'station'; slot: number } | { kind: 'spark'; gold: boolean } | { kind: 'bowl' } | { kind: 'plot' } | { kind: 'floor' };

interface Particle {
  kind: 'spark' | 'dust' | 'heart' | 'ring' | 'confetti' | 'word';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  g: number;
  spin: number;
  text?: string;
}

/** One cat's moods. Every cat has one, whatever job it's doing. */
class Mood {
  hop = new Spring(0, 210, 11);
  squash = new Spring(0, 320, 11);
  shock = 0;
  happy = 0;
  private nextBlink = rand(1, 4);
  private blinkT = -1;
  startle(power: number) {
    this.shock = Math.max(this.shock, power);
    this.hop.kick(260 * power);
    this.squash.kick(-4 * power);
  }
  boop() {
    this.happy = 1.5;
    this.shock = 0;
    this.squash.kick(7);
    this.hop.kick(120);
  }
  step(dt: number) {
    this.hop.step(dt);
    this.squash.step(dt);
    this.shock = Math.max(0, this.shock - dt * 1.1);
    this.happy = Math.max(0, this.happy - dt);
    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.blinkT = 0;
      this.nextBlink = rand(1.8, 5.5);
    }
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      if (this.blinkT > 0.16) this.blinkT = -1;
    }
  }
  face(lookX: number, lookY: number): Face {
    return {
      blink: this.shock > 0.2 || this.blinkT < 0 ? 0 : Math.sin((this.blinkT / 0.16) * Math.PI),
      lookX,
      lookY,
      shock: clamp(this.shock),
      happy: this.happy > 0,
    };
  }
}

interface Station {
  id: string;
  slot: number;
  owned: number;
  bonus: number;
  level: number;
  asleep: boolean;
  energy: number;
  boss: string | null;
  /** 0 → 1 as a new manager hops into place. */
  bossIn: number;
  bossMood: Mood;
  /** Seconds to the next Z. */
  snore: number;
  fur: Fur;
  x: number;
  y: number;
  drop: number; // 1 → 0 as it falls into place
  dropV: number;
  delay: number; // seconds before it starts to fall
  pop: Spring;
  rate: number;
  mood: Mood;
  phase: number;
}

interface Stroller {
  x: number;
  y: number;
  tx: number;
  ty: number;
  wait: number;
  /** What it does when it gets there, or is doing now. */
  act: 'sit' | 'groom' | 'nap' | 'eat' | 'chase';
  dir: 1 | -1;
  phase: number;
  lane: number;
  fur: Fur;
  mood: Mood;
}

/** Runs across the courtyard until it is caught or gets away. */
interface Runner {
  x: number;
  y: number;
  path: [number, number][];
  dir: 1 | -1;
  phase: number;
  gold: boolean;
}

/** Lamps along the terrace: x, and how far down the floor. */
const LAMPS: [number, number][] = [[14, 0.46], [DESIGN_W - 14, 0.46], [14, 1.02], [DESIGN_W - 14, 1.02]];
const HEARTS = ['#ff6f91', '#ff9ab0', '#ffce2e'];
const CONFETTI = ['#ffce2e', '#f0703c', '#5fd6ff', '#62d98b', '#ff6fae', '#ffffff'];

export class World {
  private ctx: C2D;
  private raf = 0;
  private last = 0;
  private t = 0;
  private w = DESIGN_W;
  private h = 800;
  private scale = 1;
  private dpr = 1;
  private hz = 330;
  private ax = DESIGN_W / 2;
  private ay = 480;
  private lift = 148;
  private age: Age = ageFor(0);
  private tier = -1;
  private backdrop: HTMLCanvasElement | null = null;
  private floor: HTMLCanvasElement | null = null;
  private input: WorldInput = { tier: 0, stations: [], plots: [], building: false, peak: false, launch: false, heat: 0, charge: 0, ready: false, progress: 0, pace: 0.3 };
  private stations: Station[] = [];
  private strollers: Stroller[] = [];
  private parts: Particle[] = [];
  private walter = new Mood();
  private walterPos = { x: 0, y: 0 };
  private walterFur: Fur = WALTER_FUR;
  private bowlPos = { x: 0, y: 0 };
  private food = 0;
  private treeMood = new Mood();
  private runner: Runner | null = null;
  /** Seconds since touching down in this age. The camera starts up in the sky. */
  private landed = 9;
  private altarDrop = 0;
  private altarDropV = 0;
  private storm = 0;
  /** Seconds since lift-off; parked high when nothing is flying. */
  private rocket = 99;
  private boltFrom: [number, number] | null = null;
  private covered = false;
  private altarPop = new Spring(0, 300, 9);
  private cam = new Spring(0, 110, 21);
  private shake = 0;
  private flash = 0;
  private dark = 0;
  private bolts: { pts: number[][]; w: number }[] = [];
  private boltLife = 0;
  private boltTick = 0;
  private boltPeak = false;
  private charge = 0;
  private progress = 0;
  private gaze = { x: 0, y: 0, left: 0 };
  private seeded = false;
  private calm = false;

  /** `onCamera` lets the DOM hit targets ride along with the drawn scene. */
  constructor(
    private canvas: HTMLCanvasElement,
    private onCamera: (css: string) => void,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }

  start() {
    this.last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - this.last) / 1000, 0.05);
      this.pace(now - this.last);
      this.last = now;
      this.step(dt);
      if (!this.covered) this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }

  /** The finest pixel ratio worth painting at. Drops on a phone that can't keep up. */
  private sharpest = 2.5;
  private late = 0;
  private counted = 0;
  private quickest = 99;
  private size: [number, number, number] | null = null;

  /**
   * Smooth beats sharp. If a good share of the last few seconds' frames came in
   * late, paint fewer pixels. A phone in Low Power Mode is *evenly* slow (every
   * frame 33 ms, none quicker): that is the system's cap, and fewer pixels
   * wouldn't help, so it's left alone.
   */
  private pace(ms: number) {
    if (this.covered || ms > 250 || this.landed < 3) return; // not painting, or just back
    this.counted++;
    this.quickest = Math.min(this.quickest, ms);
    if (ms > 24) this.late++;
    if (this.counted < 240) return;
    if (this.late / this.counted > 0.3 && this.quickest < 24 && this.sharpest > 1.5 && this.size) {
      this.sharpest -= 0.5;
      this.resize(...this.size);
    }
    this.counted = this.late = 0;
    this.quickest = 99;
  }

  /** A full-height sheet hides the courtyard: keep time, but don't paint it. */
  setCovered(on: boolean) {
    this.covered = on;
  }

  wear(hat: HatId | undefined) {
    this.walterFur = hat ? { ...WALTER_FUR, hat } : WALTER_FUR;
  }

  /** `hud`: where the header ends, in CSS px. The view is composed below it. */
  resize(cssW: number, cssH: number, hud: number) {
    if (!cssW || !cssH) return;
    this.size = [cssW, cssH, hud];
    this.dpr = Math.min(window.devicePixelRatio || 1, this.sharpest);
    this.scale = cssW / DESIGN_W;
    this.h = cssH / this.scale;
    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);
    const top = hud / this.scale;
    this.skyTop = top;
    this.hz = clamp(top + 134, this.h * 0.38, this.h * 0.47);
    this.ay = this.hz + this.floorH * 0.37;
    // Lifted, the tip of the bolt sits just under the header.
    this.lift = Math.max(0, this.hz + (this.ay - 134 - this.hz) * (1 - PULL) - top - 8);
    this.walterPos = { x: 178, y: this.hz + this.floorH * 0.9 };
    this.bowlPos = { x: 58, y: this.hz + this.floorH * 0.9 };
    for (const s of this.stations) Object.assign(s, this.spot(s.slot));
    this.backdrop = null;
    // Sizing a canvas wipes it, and this runs after the frame's paint: without a
    // repaint here, every banner that comes or goes blanks the scene for a frame.
    if (!this.covered) this.draw();
  }

  /** Where the visible sky starts, just under the header. */
  private skyTop = 200;

  private get floorH() {
    return this.h - DOCK - this.hz;
  }

  /** Short screens get slightly smaller buildings, so the rows don't collide. */
  private get snug() {
    return clamp(this.floorH / 400, 0.8, 1);
  }

  /** Where station `i` stands: two behind the altar, two in front. */
  private spot(i: number) {
    const back = i < 2;
    return {
      x: i % 2 ? DESIGN_W - (back ? 74 : 70) : back ? 74 : 70,
      y: this.hz + this.floorH * (back ? 0.26 : 0.65),
    };
  }

  /** Altar and Walter, in design units, for the DOM hit targets. */
  targets() {
    return { altar: { x: this.ax, y: this.ay }, walter: this.walterPos };
  }

  sync(next: WorldInput) {
    if (next.launch && !this.input.launch) this.rocket = 0;
    // Heat only ever drops all at once, and only because the disk let go.
    if (this.input.heat > 0.7 && next.heat < 0.2 && next.tier === this.tier) this.flare();
    this.input = next;
    if (next.tier !== this.tier) {
      const arriving = this.tier >= 0;
      this.tier = next.tier;
      this.age = ageFor(next.tier);
      this.backdrop = null;
      this.stations = [];
      this.runner = null;
      if (!arriving) this.land();
    }
    const built = next.stations;
    let fresh = 0;
    for (const b of built) {
      const cur = this.stations.find((s) => s.id === b.id);
      if (cur) {
        if (b.owned > cur.owned) this.bought(cur, b);
        cur.owned = b.owned;
        cur.bonus = b.bonus;
        cur.level = stationLevel(b.owned);
        if (b.boss !== cur.boss) this.posted(cur, b.boss);
        if (cur.asleep && !b.asleep) this.woken(cur);
        cur.asleep = b.asleep;
        cur.energy = b.energy;
        continue;
      }
      this.stations.push({
        ...b,
        ...this.spot(b.slot),
        level: stationLevel(b.owned),
        bossIn: 1,
        bossMood: new Mood(),
        snore: 0,
        fur: furFor(b.id, b.slot),
        drop: this.calm ? 0 : 1,
        dropV: 0,
        // What you already own arrives with the courtyard, one after another.
        delay: this.seeded && this.landed > 2 ? 0 : 0.75 + fresh++ * 0.13,
        pop: new Spring(0, 300, 10),
        rate: 1,
        mood: new Mood(),
        phase: rand(0, 9),
      });
    }
    this.stations = this.stations.filter((s) => built.some((b) => b.id === s.id));

    // A bigger colony has more cats about. Log, so the first few come quickly.
    const total = built.reduce((n, b) => n + b.owned, 0);
    const want = total < 3 ? 0 : Math.min(this.floorH < 350 ? 2 : 4, 1 + Math.floor(Math.log2(total / 3) / 1.6));
    while (this.strollers.length < want) {
      const n = this.strollers.length;
      this.strollers.push({
        // In from off screen, each by a way that doesn't cross the others.
        x: n === 1 ? -40 : DESIGN_W + 40 + n * 20,
        y: this.hz + this.floorH * (n % 2 ? 0.79 : 0.93),
        lane: n,
        ...this.wander(n),
        act: 'sit',
        wait: 0,
        dir: 1,
        phase: rand(0, 6),
        fur: FURS[(n + 4) % FURS.length],
        mood: new Mood(),
      });
    }
    this.strollers.length = Math.min(this.strollers.length, want);
    this.seeded = true;
  }

  /** Come down out of the sky into this age, and drop everything into place. */
  land() {
    if (this.calm) return;
    this.landed = 0;
    this.altarDrop = 1;
    this.altarDropV = 0;
    this.stations.forEach((s, i) => Object.assign(s, { drop: 1, dropV: 0, delay: 0.95 + i * 0.13 }));
  }

  /** Let a spark mouse loose. It crosses the courtyard once. */
  releaseSpark(gold: boolean) {
    if (this.runner) return;
    const left = Math.random() < 0.5;
    const at = (k: number) => this.hz + this.floorH * k;
    const xs = [70, 150, 235, 315].map((x) => x + rand(-24, 24));
    const path = xs.map((x, i): [number, number] => [x, at(i % 2 ? rand(0.7, 0.8) : rand(0.46, 0.56))]);
    if (!left) path.reverse();
    path.push([left ? DESIGN_W + 60 : -60, at(0.72)]);
    this.runner = { x: left ? -40 : DESIGN_W + 40, y: at(0.6), path, dir: left ? 1 : -1, phase: 0, gold };
  }
  get sparkLoose() {
    return !!this.runner;
  }

  /** Every loose cat downs tools and goes to the bowl. */
  private feed() {
    this.food = 1;
    this.sparks(this.bowlPos.x, this.bowlPos.y - 16, 7, 0.5, '#c98a4c');
    const seats = [[40, 4], [24, -16], [-22, -14], [46, 18]];
    this.strollers.forEach((c, i) => {
      const [dx, dy] = seats[i % seats.length];
      Object.assign(c, { tx: this.bowlPos.x + dx, ty: this.bowlPos.y + dy, wait: 0, act: 'eat' });
      c.mood.hop.kick(130);
    });
  }

  /** Each stroller keeps to its own patch, so they never pile up. */
  private wander(lane: number) {
    const [x0, x1, y0, y1] = [
      [240, 280, 0.88, 0.95],
      [150, 180, 0.58, 0.64],
      [322, 352, 0.9, 0.96],
      [222, 256, 0.62, 0.7],
    ][lane % 4];
    return { tx: rand(x0, x1), ty: this.hz + this.floorH * rand(y0, y1) };
  }

  /** A sheet is covering the lower half: lift the courtyard into what's left. */
  setLifted(on: boolean) {
    this.cam.target = on ? 1 : 0;
    if (this.calm) this.cam.v = this.cam.target;
  }

  // ---- things that happen --------------------------------------------------

  private emit(p: Partial<Particle> & Pick<Particle, 'kind' | 'x' | 'y'>) {
    if (this.parts.length > 260) this.parts.shift();
    const max = p.max ?? 0.7;
    this.parts.push({ vx: 0, vy: 0, size: 4, color: '#ffce2e', g: 0, spin: rand(-8, 8), ...p, life: max, max });
  }

  private sparks(x: number, y: number, n: number, power = 1, color = '#ffce2e') {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const v = rand(80, 260) * power;
      this.emit({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * power, g: 420, size: rand(2.5, 5), max: rand(0.3, 0.7), color });
    }
  }

  private dust(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      this.emit({ kind: 'dust', x: x + s * rand(4, 26), y: y + rand(-3, 3), vx: s * rand(30, 120), vy: rand(-46, -8), size: rand(5, 11), max: rand(0.35, 0.65), color: this.age.inlay });
    }
  }

  private bought(s: Station, next: { owned: number; bonus: number }) {
    if (next.bonus > s.bonus) this.stepUp(s, '×2 power!');
    else if (stationLevel(next.owned) > s.level) this.stepUp(s, 'Level up!');
    s.pop.kick(6.5);
    s.rate = Math.min(4.5, s.rate + 1.4);
    s.mood.happy = Math.max(s.mood.happy, 0.7);
    s.mood.hop.kick(80);
    this.sparks(s.x, s.y - 34, 8, 0.8);
    this.emit({ kind: 'ring', x: s.x, y: s.y, size: 44, max: 0.45, color: '#ffce2e' });
  }

  /** Up and working again, by a tap or by the manager. */
  private woken(s: Station) {
    s.mood.boop();
    s.pop.kick(6);
    s.rate = 3;
    this.sparks(s.x, s.y - 40, 12, 0.8);
    if (s.boss) s.bossMood.hop.kick(150);
  }

  private posted(s: Station, boss: string | null) {
    s.boss = boss;
    if (!boss) return;
    s.bossIn = this.calm ? 1 : 0;
    s.bossMood.happy = 2;
    this.dust(this.bossAt(s).x, s.y + 12, 8);
    this.confetti(s.x, s.y - 60, 20, 40);
  }

  /** A manager stands on the altar's side of the station, a step nearer. */
  private bossAt(s: Station) {
    return { x: s.x + (s.x < this.ax ? 45 : -45), y: s.y + 15 };
  }

  /** A station doubles, or crosses one of its steps and visibly becomes something bigger. */
  private stepUp(s: Station, text: string) {
    s.pop.kick(9);
    s.mood.boop();
    s.rate = 4.5;
    this.dust(s.x, s.y, 14);
    this.sparks(s.x, s.y - 40, 26, 1.25);
    for (const [d, size] of [[0, 70], [0.12, 110]]) {
      window.setTimeout(() => this.emit({ kind: 'ring', x: s.x, y: s.y, size, max: 0.6, color: '#ffce2e' }), d * 1000);
    }
    this.confetti(s.x, s.y - 60, 24, 40);
    this.emit({ kind: 'word', x: clamp(s.x, 60, DESIGN_W - 60), y: s.y - 100, vy: -20, size: 24, max: 1.6, color: '#ffce2e', text });
    if (!this.calm) this.shake = 5;
  }

  /** The altar fires. */
  strike(peak: boolean) {
    this.boltPeak = peak;
    this.boltFrom = null;
    this.boltLife = peak ? 0.62 : 0.4;
    this.boltTick = 0;
    this.altarPop.kick(peak ? 9 : 6.5);
    this.charge = 0;
    if (!this.calm) {
      this.shake = peak ? 13 : 7;
      this.flash = peak ? 0.95 : 0.7;
      this.dark = 1;
    }
    this.sparks(this.ax, this.ay - 78, peak ? 46 : 26, peak ? 1.5 : 1.15);
    this.sparks(this.ax, this.ay - 78, 10, 1, '#ffffff');
    this.dust(this.ax, this.ay, 12);
    for (const [d, size] of [[0, 150], [0.12, 210], ...(peak ? [[0.24, 270]] : [])]) {
      window.setTimeout(() => this.emit({ kind: 'ring', x: this.ax, y: this.ay, size, max: 0.6, color: '#fff2a8' }), d * 1000);
    }
    // The shock rolls outward, so the nearest cats jump first.
    const jolt = (m: Mood, x: number, y: number) =>
      window.setTimeout(() => m.startle(peak ? 1.25 : 0.9), Math.hypot(x - this.ax, y - this.ay) * 0.9 + 30);
    for (const s of this.stations) {
      if (s.boss) jolt(s.bossMood, s.x, s.y);
      if (s.asleep) continue; // cats sleep through anything
      jolt(s.mood, s.x, s.y);
      s.rate = Math.min(4.5, s.rate + 2);
    }
    for (const c of this.strollers) jolt(c.mood, c.x, c.y);
    // Walter does not flinch. He has seen this before.
    this.walter.squash.kick(1.2);
  }

  /** The black hole gives some back: an arc from the disk down into the altar. */
  private flare() {
    const x = this.w * 0.25;
    const y = this.hz - 82;
    this.boltFrom = [x, y];
    this.boltPeak = false;
    this.boltLife = 0.7;
    this.boltTick = 0;
    this.altarPop.kick(6);
    this.sparks(x, y, 34, 1.3, '#ffb545');
    this.sparks(this.ax, this.ay - 78, 20);
    this.emit({ kind: 'word', x: this.ax, y: this.ay - 168, vy: -18, size: 24, max: 1.6, color: '#ffce2e', text: 'Flare!' });
    if (!this.calm) {
      this.flash = 0.6;
      this.shake = 8;
    }
  }

  /** Something good finished: the whole courtyard hops. */
  cheer(big = false) {
    for (const m of [this.walter, ...this.stations.map((s) => s.mood), ...this.strollers.map((s) => s.mood)]) {
      window.setTimeout(() => m.boop(), rand(0, 260));
    }
    this.confetti(this.ax, this.hz - 50, big ? 70 : 26, 70);
  }

  private confetti(x: number, y: number, n: number, spread: number) {
    if (this.calm) return;
    for (let i = 0; i < n; i++) {
      this.emit({
        kind: 'confetti',
        x: x + rand(-spread, spread),
        y: y + rand(-30, 30),
        vx: rand(-150, 150),
        vy: rand(-240, -40),
        g: 260,
        size: rand(4, 8),
        max: rand(1.2, 2.2),
        color: CONFETTI[i % CONFETTI.length],
      });
    }
  }

  private love(m: Mood, x: number, y: number, word: string) {
    m.boop();
    for (let i = 0; i < 6; i++) {
      this.emit({ kind: 'heart', x: x + rand(-14, 14), y: y - rand(40, 60), vx: rand(-46, 46), vy: rand(-110, -50), g: 50, size: rand(5, 9), max: rand(0.7, 1.1), color: HEARTS[i % 3] });
    }
    this.emit({ kind: 'word', x, y: y - 88, vy: -26, size: 15, max: 1, color: '#fff', text: word });
  }

  boopWalter() {
    this.love(this.walter, this.walterPos.x, this.walterPos.y, 'Walter');
  }

  /** A tap at CSS pixels, and what it hit. */
  tap(cssX: number, cssY: number): Hit {
    const { x, y } = this.toWorld(cssX / this.scale, cssY / this.scale);
    this.gaze = { x, y, left: 1.6 };
    // Fast and small, so it gets the most generous target and first refusal.
    const run = this.runner;
    if (run && Math.hypot(x - run.x, y - (run.y - 10)) < 46) {
      this.runner = null;
      this.sparks(run.x, run.y - 10, run.gold ? 40 : 22, 1.2, run.gold ? '#ffce2e' : '#8fe9ff');
      this.emit({ kind: 'ring', x: run.x, y: run.y, size: 80, max: 0.5, color: run.gold ? '#ffce2e' : '#8fe9ff' });
      // Below the catch: the payout floats up from the finger.
      this.emit({ kind: 'word', x: clamp(run.x, 60, DESIGN_W - 60), y: run.y + 34, vy: 10, size: 18, max: 1.2, color: '#fff', text: run.gold ? 'Golden!' : 'Caught it!' });
      for (const c of this.strollers) {
        if (c.act === 'chase') Object.assign(c, { act: 'sit', wait: 1.5 });
        c.mood.boop();
      }
      return { kind: 'spark', gold: run.gold };
    }
    // A sleeping cat comes before anyone strolling past it.
    const sleeper = this.stations.find((s) => s.asleep && Math.abs(x - s.x) < 52 && y < s.y + 32 && y > s.y - 92);
    if (sleeper) return { kind: 'station', slot: sleeper.slot };
    const words = ['prrp', 'mrow', 'mlem', 'purr', 'hey'];
    const word = words[Math.floor(Math.random() * words.length)];
    for (const c of [...this.strollers].sort((a, b) => b.y - a.y)) {
      if (Math.abs(x - c.x) < 28 && y < c.y + 8 && y > c.y - 66) {
        this.love(c.mood, c.x, c.y, word);
        if (c.act !== 'eat') Object.assign(c, { act: 'sit', wait: 1.6 });
        return { kind: 'cat' };
      }
    }
    if (Math.abs(x - this.bowlPos.x) < 32 && Math.abs(y - this.bowlPos.y + 8) < 24) {
      this.feed();
      return { kind: 'bowl' };
    }
    for (const s of [...this.stations].reverse()) {
      if (Math.abs(x - s.x) < 44 && y < s.y + 12 && y > s.y - 84) {
        this.love(s.mood, s.x, s.y, word);
        s.pop.kick(3);
        s.rate = Math.min(4, s.rate + 0.7);
        return { kind: 'station', slot: s.slot };
      }
    }
    for (const pl of this.input.plots) {
      const at = this.spot(pl.slot);
      if (Math.abs(x - at.x) < 46 && y < at.y + 18 && y > at.y - 40) return { kind: 'plot' };
    }
    if (this.hasTree) {
      const at = this.spot(3);
      if (Math.abs(x - at.x) < 40 && y < at.y + 10 && y > at.y - 104) {
        this.treeMood.startle(0.9); // woken up, briefly
        return { kind: 'cat' };
      }
    }
    if (y > this.hz) {
      this.dust(x, y, 5);
      // Whoever is nearest comes to see what that was.
      const near = this.strollers.filter((c) => c.act !== 'eat' && c.act !== 'chase').sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      if (near && y > this.hz + this.floorH * 0.5) {
        Object.assign(near, { tx: clamp(x, 30, DESIGN_W - 30), ty: y + 4, wait: 0, act: 'sit' });
        near.mood.hop.kick(90);
      }
    }
    return { kind: 'floor' };
  }

  /** Ages with three sources have a spot to spare. The cats found a use for it. */
  private get hasTree() {
    return !this.input.stations.some((s) => s.slot === 3) && !this.input.plots.some((p) => p.slot === 3);
  }

  // ---- camera --------------------------------------------------------------

  private get zoom() {
    return 1 - PULL * this.cam.v;
  }
  /** World → screen for the floor: scaled about the horizon's centre, lifted. */
  private toWorld(sx: number, sy: number) {
    const z = this.zoom;
    return { x: (sx - this.ax) / z + this.ax, y: (sy + this.lift * this.cam.v - this.hz) / z + this.hz };
  }

  // ---- simulation ----------------------------------------------------------

  private step(dt: number) {
    const slow = this.calm ? 0.35 : 1;
    this.t += dt * slow;
    this.cam.step(dt);
    this.altarPop.step(dt);
    this.walter.step(dt);
    this.shake = Math.max(0, this.shake - dt * 26);
    this.flash = Math.max(0, this.flash - dt * 4.2);
    this.dark = Math.max(0, this.dark - dt * 1.7);
    this.gaze.left -= dt;
    this.landed += dt;
    this.rocket += dt * slow;
    this.treeMood.step(dt);
    this.storm += ((this.input.peak ? 1 : 0) - this.storm) * Math.min(1, dt * 2.2);
    if (this.altarDrop > 0 && this.landed > 0.75) {
      this.altarDropV += dt * 7;
      this.altarDrop -= this.altarDropV * dt;
      if (this.altarDrop <= 0) {
        this.altarDrop = 0;
        this.altarPop.kick(9);
        this.dust(this.ax, this.ay, 18);
        this.shake = 9;
      }
    }
    // Charge and progress arrive 12×/s; ease them so they move every frame.
    this.charge += (this.input.charge - this.charge) * Math.min(1, dt * 9);
    if (this.input.ready) this.charge = Math.max(this.charge, 1);
    this.progress += (this.input.progress - this.progress) * Math.min(1, dt * 3);

    for (const s of this.stations) {
      s.mood.step(dt);
      s.pop.step(dt);
      s.rate += ((s.asleep ? 0 : 1) - s.rate) * Math.min(1, dt * (s.asleep ? 5 : 0.9));
      s.bossMood.step(dt);
      s.bossIn = Math.min(1, s.bossIn + dt * 2.4);
      if (s.asleep && s.drop <= 0 && (s.snore -= dt) <= 0) {
        s.snore = this.calm ? 3 : 1.1;
        this.emit({ kind: 'word', x: s.x + 16, y: s.y - 62, vx: 9, vy: -21, size: rand(15, 23), max: 1.9, color: '#cfe4ff', text: 'Z' });
      }
      s.phase += dt * slow * s.rate * lerp(0.7, 1.5, this.input.pace);
      if (s.delay > 0) {
        s.delay -= dt;
      } else if (s.drop > 0) {
        s.dropV += dt * 7;
        s.drop -= s.dropV * dt;
        if (s.drop <= 0) {
          const hard = s.dropV > 1.2;
          s.drop = 0;
          s.dropV = 0;
          if (hard) {
            s.pop.kick(9);
            this.dust(s.x, s.y, 14);
            this.sparks(s.x, s.y - 30, 14);
            if (!this.calm) this.shake = 5;
          }
        }
      }
    }
    this.roam(dt, slow);

    if (this.boltLife > 0) {
      this.boltLife -= dt;
      this.boltTick -= dt;
      if (this.boltTick <= 0) {
        this.boltTick = 0.055;
        this.forgeBolts();
      }
    }
    if (this.input.ready && Math.random() < dt * 5) {
      this.sparks(this.ax + rand(-16, 16), this.ay - 90 + rand(-26, 26), 1, 0.6);
    }

    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.parts.splice(i, 1);
        continue;
      }
      p.vy += p.g * dt;
      if (p.kind === 'confetti') p.vx *= 1 - dt * 1.4;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  private roam(dt: number, slow: number) {
    const run = this.runner;
    if (run) {
      const [tx, ty] = run.path[0];
      const dx = tx - run.x;
      const dy = ty - run.y;
      const d = Math.hypot(dx, dy);
      const v = (run.gold ? 118 : 92) * (this.calm ? 0.6 : 1);
      if (d < 5) run.path.shift();
      else {
        run.x += (dx / d) * v * dt;
        run.y += (dy / d) * v * dt;
        if (Math.abs(dx) > 2) run.dir = dx > 0 ? 1 : -1;
      }
      run.phase += dt * 13;
      if (Math.random() < dt * 16) this.sparks(run.x - run.dir * 14, run.y - 6, 1, 0.35, run.gold ? '#ffce2e' : '#8fe9ff');
      if (!run.path.length) this.runner = null; // it got away
    }
    let eating = 0;
    for (const [i, c] of this.strollers.entries()) {
      c.mood.step(dt);
      if (this.runner && c.act !== 'eat') {
        c.act = 'chase';
        c.wait = 0;
        c.tx = this.runner.x - this.runner.dir * (46 + i * 26);
        c.ty = this.runner.y + (i % 2 ? 10 : -8);
      } else if (c.act === 'chase' && !this.runner) {
        Object.assign(c, this.wander(c.lane), { act: 'sit' });
      }
      if (c.wait > 0) {
        c.wait -= dt;
        if (c.act === 'eat') {
          eating++;
          if (this.food <= 0) {
            c.wait = 0;
            c.mood.boop();
            this.emit({ kind: 'heart', x: c.x, y: c.y - 58, vy: -50, size: 7, max: 1, color: HEARTS[0] });
          }
        }
        if (c.wait <= 0) Object.assign(c, this.wander(c.lane), { act: 'sit' });
        continue;
      }
      const dx = c.tx - c.x;
      const dy = c.ty - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 3) {
        if (c.act === 'eat') {
          c.dir = c.x > this.bowlPos.x ? -1 : 1;
          c.wait = 30;
        } else if (c.act !== 'chase') {
          const pick = Math.random();
          c.act = pick < 0.45 ? 'sit' : pick < 0.75 ? 'groom' : 'nap';
          c.wait = c.act === 'nap' ? rand(6, 12) : rand(2.5, 6);
        }
        continue;
      }
      const hurry = c.act === 'chase' ? 112 : c.act === 'eat' ? 105 : c.mood.shock > 0.1 ? 120 : 34;
      const v = hurry * slow;
      const go = Math.min(d, v * dt);
      c.x += (dx / d) * go;
      c.y += (dy / d) * go;
      if (Math.abs(dx) > 1) c.dir = dx > 0 ? 1 : -1;
      c.phase += dt * (v / 6.4);
    }
    this.food = Math.max(0, this.food - eating * dt * 0.09);
  }

  private forgeBolts() {
    const top = this.hz - 330;
    const tx = this.ax;
    const ty = this.ay - 74;
    const [fx, fy] = this.boltFrom ?? [tx + rand(-70, 70), top];
    this.bolts = [{ pts: lightningPath(fx, fy, tx, ty, this.boltFrom ? 30 : 46), w: this.boltPeak ? 9 : 6.5 }];
    if (this.boltPeak) this.bolts.push({ pts: lightningPath(tx + rand(-130, 130), top, tx, ty, 52), w: 5 });
    const main = this.bolts[0].pts;
    for (let i = 0; i < (this.boltPeak ? 5 : 3); i++) { // forks
      const from = main[Math.floor(rand(0.2, 0.85) * main.length)];
      this.bolts.push({ pts: lightningPath(from[0], from[1], from[0] + rand(-90, 90), from[1] + rand(40, 110), 20), w: 2.6 });
    }
  }

  // ---- drawing -------------------------------------------------------------

  private bake() {
    const make = (w: number, h: number) => {
      const c = document.createElement('canvas');
      const k = this.scale * this.dpr;
      c.width = Math.ceil(w * k);
      c.height = Math.ceil(h * k);
      const x = c.getContext('2d')!;
      x.scale(k, k);
      return [c, x] as const;
    };
    const [b, bc] = make(this.w, this.hz + 60);
    const g = bc.createLinearGradient(0, 60, 0, this.hz);
    this.age.sky.forEach((c, i, all) => g.addColorStop(i / (all.length - 1), c));
    bc.fillStyle = g;
    bc.fillRect(0, 0, this.w, this.hz + 60);
    this.age.still(bc, this.w, this.hz);
    this.backdrop = b;
    const [f, fc] = make(this.w + GROUND_MARGIN * 2, this.h + 80 - (this.hz - 30));
    fc.translate(GROUND_MARGIN, -(this.hz - 30));
    paintGround(fc, this.age, this.w, this.h, this.hz, this.ax, this.ay);
    this.floor = f;
  }

  private catShadow(x: number, y: number, w: number) {
    ell(this.ctx, x, y + 1, w, w * 0.26);
    this.ctx.fillStyle = 'rgba(26,18,48,.24)';
    this.ctx.fill();
  }

  /** Run `paint` with a cat's hop and squash applied about its feet. */
  private posed(x: number, y: number, s: number, m: Mood, paint: () => void) {
    const { ctx } = this;
    const hop = Math.max(0, m.hop.v);
    const q = clamp(m.squash.v, -0.3, 0.35);
    ctx.save();
    ctx.translate(x, y - hop);
    ctx.scale(s * (1 + q), s * (1 - q));
    paint();
    ctx.restore();
  }

  private look(x: number, y: number): [number, number] {
    if (this.gaze.left > 0) return [clamp((this.gaze.x - x) / 60, -1, 1), clamp((this.gaze.y - y + 40) / 80, -1, 1)];
    const k = Math.floor(this.t / 2.6 + x);
    return [hash(k) > 0.6 ? (hash(k + 5) - 0.5) * 1.8 : 0, 0];
  }

  private draw() {
    if (this.tier < 0) return;
    if (!this.backdrop || !this.floor) this.bake();
    const { ctx, age, t } = this;
    const k = this.scale * this.dpr;
    const sh = this.shake;
    const jx = sh ? rand(-sh, sh) * 0.5 : 0;
    const jy = sh ? rand(-sh, sh) * 0.5 : 0;
    // Arriving, the camera starts up in the sky and comes down: the ground rises into view.
    const e = clamp(this.landed / 1.25);
    const fall = (1 - (1 - Math.pow(1 - e, 3))) * this.h * 0.62;
    const lift = this.lift * this.cam.v - fall;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.fillStyle = fall > 1 ? age.sky[0] : age.ground[1];
    ctx.fillRect(0, 0, this.w, this.h);

    // Sky and landmarks: lifted, never zoomed.
    ctx.save();
    // The sky falls slower than the ground, which is what makes it read as height.
    ctx.translate(jx * 0.4, jy * 0.4 - lift - fall * 0.3);
    ctx.fillStyle = age.sky[0];
    ctx.fillRect(-20, -this.h, this.w + 40, this.h + 2);
    ctx.drawImage(this.backdrop!, 0, 0, this.w, this.hz + 60);
    age.live(ctx, this.w, this.hz, t);
    if (this.input.heat > 0.02) paintHeat(ctx, this.w * 0.25, this.hz - 82, this.input.heat, t);
    if (this.rocket < 5) paintRocket(ctx, 62, this.hz, this.rocket);
    if (this.dark > 0) {
      ctx.fillStyle = `rgba(16,10,52,${this.dark * 0.62})`;
      ctx.fillRect(-20, -this.h, this.w + 40, this.h + this.hz + 100);
    }
    paintStorm(ctx, this.w, this.skyTop + this.lift * this.cam.v, this.storm, t);
    ctx.restore();

    ctx.save();
    const z = this.zoom;
    ctx.translate(this.ax + jx, this.hz - lift + jy);
    ctx.scale(z, z);
    ctx.translate(-this.ax, -this.hz);
    this.onCamera(`translate(${this.ax * this.scale}px, ${(this.hz - lift) * this.scale}px) scale(${z * this.scale}) translate(${-this.ax}px, ${-this.hz}px)`);

    const site = paintWonder(ctx, age, this.tier, this.ax, this.hz + 6, this.progress, t);
    if (site && this.input.building) paintBuilders(ctx, site, t);
    ctx.drawImage(this.floor!, -GROUND_MARGIN, this.hz - 30, this.floor!.width / k, this.floor!.height / k);
    this.cables();

    // Everything on the floor, back to front.
    const queue: { y: number; paint: () => void }[] = [
      { y: this.ay, paint: () => this.paintAltarAt() },
      { y: this.walterPos.y, paint: () => this.paintWalter() },
      { y: this.bowlPos.y, paint: () => this.at(this.bowlPos.x, this.bowlPos.y, 1, () => paintBowl(ctx, age, this.food)) },
      ...LAMPS.map(([x, f], i) => ({ y: this.hz + this.floorH * f, paint: () => this.at(x, this.hz + this.floorH * f, 0.86 + f * 0.2, () => paintLamp(ctx, age, t, i)) })),
      ...this.input.plots.map((pl) => ({ y: this.spot(pl.slot).y - 20, paint: () => this.at(this.spot(pl.slot).x, this.spot(pl.slot).y, 1, () => paintPlot(ctx, pl.ready, t)) })),
      ...(this.hasTree ? [{ y: this.spot(3).y, paint: () => this.paintTree() }] : []),
      ...(this.runner ? [{ y: this.runner.y, paint: () => this.paintRunner() }] : []),
      ...this.stations.map((s) => ({ y: s.y, paint: () => this.paintStation(s) })),
      ...this.stations.filter((s) => s.boss && s.drop <= 0).map((s) => ({ y: this.bossAt(s).y, paint: () => this.paintBoss(s) })),
      ...this.strollers.map((c) => ({ y: c.y, paint: () => this.paintStroller(c) })),
    ];
    queue.sort((a, b) => a.y - b.y).forEach((q) => q.paint());
    for (const s of this.stations) this.paintTag(s);

    if (this.boltLife > 0) {
      const a = clamp(this.boltLife * 5);
      ctx.globalAlpha = a;
      for (const b of this.bolts) strokePts(ctx, b.pts, b.w + 7, 'rgba(255,206,46,.55)');
      for (const b of this.bolts) strokePts(ctx, b.pts, b.w, '#fff8d2');
      ctx.globalAlpha = 1;
    }
    this.particles();
    paintAir(ctx, this.tier, this.w, this.hz - 90, this.h - 40, t);
    ctx.restore();

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,250,220,${this.flash * 0.8})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }
  }

  private cables() {
    const { ctx } = this;
    for (const s of this.stations) {
      if (s.drop > 0) continue;
      const x0 = s.x + (s.x < this.ax ? 22 : -22);
      const x1 = this.ax + (s.x < this.ax ? -46 : 46);
      const y1 = this.ay + (s.y > this.ay ? 12 : -4);
      const mx = (x0 + x1) / 2;
      const my = (s.y + y1) / 2 + 20;
      ctx.lineCap = 'round';
      for (const [w, c] of [[7.5, INK], [3, s.asleep ? '#7d86a8' : this.age.accent]] as const) {
        ctx.beginPath();
        ctx.moveTo(x0, s.y);
        ctx.quadraticCurveTo(mx, my, x1, y1);
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.stroke();
      }
      if (s.asleep) continue; // nothing coming down the line
      const n = 2 + Math.min(4, Math.floor(Math.log2(s.owned + 1) / 1.5));
      for (let i = 0; i < n; i++) { // the power itself, on its way in
        const p = (s.phase * 0.42 + i / n) % 1;
        const q = 1 - p;
        const x = q * q * x0 + 2 * q * p * mx + p * p * x1;
        const y = q * q * s.y + 2 * q * p * my + p * p * y1;
        ell(ctx, x, y, 4.6);
        ink(ctx, '#ffce2e', 2.2);
      }
    }
  }

  private at(x: number, y: number, s: number, paint: () => void) {
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.scale(s, s);
    paint();
    this.ctx.restore();
  }

  private paintTree() {
    const at = this.spot(3);
    this.catShadow(at.x, at.y, 34);
    this.at(at.x, at.y, 0.94 * this.snug, () => paintCatTree(this.ctx, this.age, this.t, this.treeMood.face(0, 0), this.tier));
  }

  private paintRunner() {
    const r = this.runner!;
    this.catShadow(r.x, r.y, 15);
    this.at(r.x, r.y, 1.15, () => {
      this.ctx.scale(r.dir, 1);
      paintSpark(this.ctx, r.phase, r.gold, this.t);
    });
  }

  private paintAltarAt() {
    const { ctx } = this;
    this.catShadow(this.ax, this.ay + 3, 42 * (1 - this.altarDrop * 0.6));
    ctx.save();
    ctx.translate(this.ax, this.ay - this.altarDrop * this.altarDrop * 380);
    const q = clamp(this.altarPop.v, -0.25, 0.3);
    ctx.scale(1 + q * 0.3, 1 - q * 0.3);
    paintAltar(ctx, this.age, this.t, clamp(this.charge), this.input.ready, q);
    ctx.restore();
  }

  private paintWalter() {
    const { x, y } = this.walterPos;
    const [lx, ly] = this.look(x, y);
    this.catShadow(x, y, 30 - this.walter.hop.v * 0.15);
    this.posed(x, y, 1.22, this.walter, () => catFront(this.ctx, this.walterFur, { t: this.t, face: this.walter.face(lx, ly), side: -1 }));
  }

  private paintStation(s: Station) {
    const { ctx } = this;
    const i = s.slot;
    const depth = (i < 2 ? 0.92 : 1.05) * this.snug;
    const fall = s.drop * s.drop * 320;
    this.catShadow(s.x, s.y + (s.level >= 2 ? 6 : 0), (s.level >= 2 ? 50 : 42) * (1 - s.drop * 0.6));
    const [lx, ly] = this.look(s.x, s.y);
    let face = s.mood.face(lx, ly);
    if (s.asleep) face = { ...CALM, blink: 1 };
    // Eyelids first: the last fifth of a shift is mostly blinking.
    else if (s.energy < 0.2 && face.shock < 0.1 && !face.happy) face.blink = Math.max(face.blink, 0.45 + 0.35 * Math.sin(this.t * 2.2));
    const q = clamp(s.pop.v, -0.25, 0.3);
    ctx.save();
    ctx.translate(s.x, s.y - fall);
    ctx.scale(depth, depth);
    paintStationBase(ctx, this.age, s.level, this.t + i);
    ctx.save();
    ctx.translate(0, -stationRise(s.level) - Math.max(0, s.mood.hop.v) * 0.35);
    ctx.scale(1 + q, 1 - q);
    stationArt(this.tier, i)(ctx, this.age, s.fur, face, s.phase, 1);
    ctx.restore();
    paintStationTop(ctx, s.level, i, face, s.phase);
    ctx.restore();
  }

  private paintBoss(s: Station) {
    const { x, y } = this.bossAt(s);
    const fur = heroFur(s.boss!);
    if (!fur) return;
    const [lx, ly] = this.look(x, y);
    const up = (1 - s.bossIn) * (1 - s.bossIn) * 150;
    this.catShadow(x, y, 17);
    this.posed(x, y - up, 0.62 * this.snug, s.bossMood, () => catFront(this.ctx, fur, { t: this.t + s.slot, face: s.bossMood.face(lx, ly), side: s.x < this.ax ? 1 : -1 }));
  }

  /** The count, on a little painted tag. Drawn after everything, so it's never hidden. */
  private paintTag(s: Station) {
    if (s.drop > 0) return;
    const { ctx } = this;
    const q = clamp(s.pop.v, -0.25, 0.3);
    // Nobody coming to wake it: ask the player to.
    const call = s.asleep && !s.boss;
    const text = call ? 'Wake me!' : `×${s.owned}`;
    ctx.font = `${call ? 15 : 13}px "Bagel Fat One", sans-serif`;
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 14;
    ctx.save();
    ctx.translate(s.x, s.y + (s.level >= 2 ? 25 : 17));
    const beat = call && !this.calm ? 1 + 0.07 * Math.sin(this.t * 7) : 1;
    ctx.scale((1 + q * 0.8) * beat, (1 + q * 0.8) * beat);
    poly(ctx, [-w / 2, -8, w / 2, -8, w / 2 + 4, 1, w / 2, 10, -w / 2, 10, -w / 2 - 4, 1]);
    ink(ctx, call ? '#ffce2e' : '#fff6e2', 2.6);
    ctx.fillStyle = INK;
    ctx.fillText(text, 0, 6);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  private paintStroller(c: Stroller) {
    const { ctx } = this;
    this.catShadow(c.x, c.y, 22);
    const [lx, ly] = this.look(c.x, c.y);
    const s = lerp(0.68, 0.86, clamp((c.y - this.hz) / this.floorH));
    this.posed(c.x, c.y, s, c.mood, () => {
      if (c.wait <= 0) {
        ctx.scale(c.dir, 1);
        catRun(ctx, c.fur, c.phase, c.mood.face(0.4, 0));
        return;
      }
      const t = this.t + c.phase;
      const face = c.mood.face(lx, ly);
      if (c.act === 'nap' && c.mood.shock < 0.1 && !face.happy) catLoaf(ctx, c.fur, t, face);
      else if (c.act === 'groom') {
        const lick = Math.max(0, Math.sin(t * 6)) * 5;
        catFront(ctx, c.fur, { t, face: { ...face, blink: 1, lookX: 0 }, side: c.dir, paws: [0, 30 + lick] });
      } else if (c.act === 'eat') catFront(ctx, c.fur, { t, face: { ...face, blink: 0.9 }, side: c.dir === 1 ? -1 : 1, dip: 0.75 + Math.sin(t * 11) * 0.25 });
      else catFront(ctx, c.fur, { t, face, side: c.dir });
    });
  }

  private particles() {
    const { ctx } = this;
    for (const p of this.parts) {
      const k = p.life / p.max;
      switch (p.kind) {
        case 'spark': {
          const d = Math.hypot(p.vx, p.vy) || 1;
          const l = 5 + d * 0.035;
          strokePts(ctx, [[p.x, p.y], [p.x - (p.vx / d) * l, p.y - (p.vy / d) * l]], p.size * k + 0.5, p.color);
          break;
        }
        case 'dust':
          ctx.globalAlpha = k;
          ell(ctx, p.x, p.y, p.size * (1.4 - k * 0.6), p.size * (1.1 - k * 0.4));
          ctx.fillStyle = p.color;
          ctx.fill();
          ctx.globalAlpha = 1;
          break;
        case 'ring': {
          const r = p.size * (1 - k * k);
          ctx.globalAlpha = k;
          ell(ctx, p.x, p.y, r, r * 0.46);
          ctx.lineWidth = 7 * k + 1;
          ctx.strokeStyle = p.color;
          ctx.stroke();
          ctx.globalAlpha = 1;
          break;
        }
        case 'heart': {
          const s = p.size * Math.min(1, (1 - k) * 6) * Math.min(1, k * 3);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y + s);
          ctx.bezierCurveTo(p.x - s * 1.7, p.y - s * 0.2, p.x - s * 0.8, p.y - s * 1.3, p.x, p.y - s * 0.4);
          ctx.bezierCurveTo(p.x + s * 0.8, p.y - s * 1.3, p.x + s * 1.7, p.y - s * 0.2, p.x, p.y + s);
          ink(ctx, p.color, 2);
          break;
        }
        case 'confetti':
          ctx.save();
          ctx.globalAlpha = Math.min(1, k * 3);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.spin * p.life);
          ctx.scale(1, Math.cos(p.life * p.spin * 1.6));
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size / 1.5);
          ctx.restore();
          break;
        case 'word': {
          const s = Math.min(1, (1 - k) * 9);
          ctx.save();
          ctx.globalAlpha = Math.min(1, k * 3);
          ctx.translate(p.x, p.y);
          ctx.scale(s, s);
          ctx.font = `${p.size}px "Bagel Fat One", sans-serif`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 5;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = INK;
          ctx.strokeText(p.text ?? '', 0, 0);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text ?? '', 0, 0);
          ctx.restore();
          break;
        }
      }
    }
  }
}

/** Dev: `?age=5` pins the scenery to one age. Scenery only, dev builds only. */
export function devAgeOverride(): number | null {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('age');
  const n = Number(raw);
  return raw !== null && n >= 0 && n < AGE_TOTAL ? n : null;
}
