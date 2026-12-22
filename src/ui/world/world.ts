import { AGE_TOTAL, ageFor, GROUND_MARGIN, paintGround, paintWonder, type Age } from './ages';
import { catFront, catRun, FURS, WALTER_FUR, type Face, type Fur } from './cat';
import { clamp, ell, hash, ink, INK, lerp, lightningPath, poly, rand, Spring, strokePts, TAU, type C2D } from './ink';
import { paintAltar, stationArt } from './stations';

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
  stations: { id: string; label: string; owned: number }[];
  charge: number;
  ready: boolean;
  progress: number;
  /** 0..1-ish: how hard the grid is working. Sets the pace of everything. */
  pace: number;
}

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
  label: string;
  owned: number;
  x: number;
  y: number;
  drop: number; // 1 → 0 as it falls into place
  dropV: number;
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
  dir: 1 | -1;
  phase: number;
  lane: number;
  fur: Fur;
  mood: Mood;
}

const STATION_FURS = [FURS[0], FURS[2], FURS[1], FURS[3]];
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
  private input: WorldInput = { tier: 0, stations: [], charge: 0, ready: false, progress: 0, pace: 0.3 };
  private stations: Station[] = [];
  private strollers: Stroller[] = [];
  private parts: Particle[] = [];
  private walter = new Mood();
  private walterPos = { x: 0, y: 0 };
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
      this.last = now;
      this.step(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }

  /** `hud`: where the header ends, in CSS px. The view is composed below it. */
  resize(cssW: number, cssH: number, hud: number) {
    if (!cssW || !cssH) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.scale = cssW / DESIGN_W;
    this.h = cssH / this.scale;
    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);
    const top = hud / this.scale;
    this.hz = clamp(top + 134, this.h * 0.38, this.h * 0.47);
    this.ay = this.hz + this.floorH * 0.37;
    // Lifted, the tip of the bolt sits just under the header.
    this.lift = Math.max(0, this.hz + (this.ay - 134 - this.hz) * (1 - PULL) - top - 8);
    this.walterPos = { x: 166, y: this.hz + this.floorH * 0.9 };
    for (const [i, s] of this.stations.entries()) Object.assign(s, this.spot(i));
    this.backdrop = null;
  }

  private get floorH() {
    return this.h - DOCK - this.hz;
  }

  /** Where station `i` stands: two behind the altar, two in front. */
  private spot(i: number) {
    const back = i < 2;
    return {
      x: i % 2 ? DESIGN_W - (back ? 74 : 70) : back ? 74 : 70,
      y: this.hz + this.floorH * (back ? 0.3 : 0.65),
    };
  }

  /** Altar and Walter, in design units, for the DOM hit targets. */
  targets() {
    return { altar: { x: this.ax, y: this.ay }, walter: this.walterPos };
  }

  sync(next: WorldInput) {
    this.input = next;
    if (next.tier !== this.tier) {
      const arriving = this.tier >= 0;
      this.tier = next.tier;
      this.age = ageFor(next.tier);
      this.backdrop = null;
      this.stations = [];
      this.seeded = !arriving ? false : this.seeded;
    }
    const built = next.stations;
    built.forEach((b, i) => {
      const cur = this.stations.find((s) => s.id === b.id);
      if (cur) {
        if (b.owned > cur.owned) this.bought(cur);
        cur.owned = b.owned;
        return;
      }
      this.stations.push({
        ...b,
        ...this.spot(i),
        drop: this.seeded && !this.calm ? 1 : 0, // what you already own is simply there
        dropV: 0,
        pop: new Spring(0, 300, 10),
        rate: 1,
        mood: new Mood(),
        phase: rand(0, 9),
      });
    });
    this.stations = this.stations.filter((s) => built.some((b) => b.id === s.id));
    this.stations.forEach((s, i) => Object.assign(s, this.spot(i)));

    // A bigger colony has more cats about. Log, so the first few come quickly.
    const total = built.reduce((n, b) => n + b.owned, 0);
    const want = total < 3 ? 0 : Math.min(this.floorH < 350 ? 2 : 4, 1 + Math.floor(Math.log2(total / 3) / 1.6));
    while (this.strollers.length < want) {
      const n = this.strollers.length;
      const x = this.seeded ? (n % 2 ? DESIGN_W + 40 : -40) : rand(120, 270);
      this.strollers.push({
        x,
        y: this.hz + this.floorH * rand(0.6, 0.94),
        lane: n,
        ...this.wander(n),
        wait: rand(0, 2),
        dir: 1,
        phase: rand(0, 6),
        fur: FURS[(n + 4) % FURS.length],
        mood: new Mood(),
      });
    }
    this.strollers.length = Math.min(this.strollers.length, want);
    this.seeded = true;
  }

  /** Each stroller keeps to its own patch, so they never pile up. */
  private wander(lane: number) {
    const [x0, x1, y0, y1] = [
      [236, 292, 0.86, 0.97],
      [150, 186, 0.56, 0.63],
      [310, 348, 0.86, 0.97],
      [214, 252, 0.6, 0.68],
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

  private bought(s: Station) {
    s.pop.kick(6.5);
    s.rate = Math.min(4.5, s.rate + 1.4);
    s.mood.happy = Math.max(s.mood.happy, 0.7);
    s.mood.hop.kick(80);
    this.sparks(s.x, s.y - 34, 8, 0.8);
    this.emit({ kind: 'ring', x: s.x, y: s.y, size: 44, max: 0.45, color: '#ffce2e' });
  }

  /** The altar fires. */
  strike(peak: boolean) {
    this.boltPeak = peak;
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
      jolt(s.mood, s.x, s.y);
      s.rate = Math.min(4.5, s.rate + 2);
    }
    for (const c of this.strollers) jolt(c.mood, c.x, c.y);
    // Walter does not flinch. He has seen this before.
    this.walter.squash.kick(1.2);
  }

  /** Something good finished: the whole courtyard hops. */
  cheer(big = false) {
    for (const m of [this.walter, ...this.stations.map((s) => s.mood), ...this.strollers.map((s) => s.mood)]) {
      window.setTimeout(() => m.boop(), rand(0, 260));
    }
    const n = big ? 70 : 26;
    for (let i = 0; i < n; i++) {
      this.emit({
        kind: 'confetti',
        x: this.ax + rand(-70, 70),
        y: this.hz - rand(10, 90),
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

  /** A tap at CSS pixels. True if it landed on a cat. */
  tap(cssX: number, cssY: number): boolean {
    const { x, y } = this.toWorld(cssX / this.scale, cssY / this.scale);
    this.gaze = { x, y, left: 1.6 };
    const words = ['prrp', 'mrow', 'mlem', 'purr', 'hey'];
    const word = words[Math.floor(Math.random() * words.length)];
    for (const c of [...this.strollers].sort((a, b) => b.y - a.y)) {
      if (Math.abs(x - c.x) < 28 && y < c.y + 8 && y > c.y - 66) {
        this.love(c.mood, c.x, c.y, word);
        c.wait = 1.6;
        return true;
      }
    }
    for (const s of [...this.stations].reverse()) {
      if (Math.abs(x - s.x) < 44 && y < s.y + 12 && y > s.y - 84) {
        this.love(s.mood, s.x, s.y, word);
        s.pop.kick(3);
        s.rate = Math.min(4, s.rate + 0.7);
        return true;
      }
    }
    if (y > this.hz) this.dust(x, y, 5);
    return false;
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
    // Charge and progress arrive 12×/s; ease them so they move every frame.
    this.charge += (this.input.charge - this.charge) * Math.min(1, dt * 9);
    if (this.input.ready) this.charge = Math.max(this.charge, 1);
    this.progress += (this.input.progress - this.progress) * Math.min(1, dt * 3);

    for (const s of this.stations) {
      s.mood.step(dt);
      s.pop.step(dt);
      s.rate += (1 - s.rate) * Math.min(1, dt * 0.9);
      s.phase += dt * slow * s.rate * lerp(0.7, 1.5, this.input.pace);
      if (s.drop > 0 || s.dropV < 0) {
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
    for (const c of this.strollers) {
      c.mood.step(dt);
      if (c.wait > 0) {
        c.wait -= dt;
        if (c.wait <= 0) Object.assign(c, this.wander(c.lane));
        continue;
      }
      const dx = c.tx - c.x;
      const dy = c.ty - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 3) {
        c.wait = rand(2, 6);
        continue;
      }
      const v = (c.mood.shock > 0.1 ? 120 : 34) * slow;
      c.x += (dx / d) * v * dt;
      c.y += (dy / d) * v * dt;
      if (Math.abs(dx) > 1) c.dir = dx > 0 ? 1 : -1;
      c.phase += dt * (v / 6.4);
    }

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

  private forgeBolts() {
    const top = this.hz - 330;
    const tx = this.ax;
    const ty = this.ay - 74;
    this.bolts = [{ pts: lightningPath(tx + rand(-70, 70), top, tx, ty, 46), w: this.boltPeak ? 9 : 6.5 }];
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
    const lift = this.lift * this.cam.v;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.fillStyle = age.ground[1];
    ctx.fillRect(0, 0, this.w, this.h);

    // Sky and landmarks: lifted, never zoomed.
    ctx.save();
    ctx.translate(jx * 0.4, jy * 0.4 - lift);
    ctx.fillStyle = age.sky[0];
    ctx.fillRect(-20, -40, this.w + 40, 42);
    ctx.drawImage(this.backdrop!, 0, 0, this.w, this.hz + 60);
    age.live(ctx, this.w, this.hz, t);
    if (this.dark > 0) {
      ctx.fillStyle = `rgba(16,10,52,${this.dark * 0.62})`;
      ctx.fillRect(-20, -40, this.w + 40, this.hz + 100);
    }
    ctx.restore();

    ctx.save();
    const z = this.zoom;
    ctx.translate(this.ax + jx, this.hz - lift + jy);
    ctx.scale(z, z);
    ctx.translate(-this.ax, -this.hz);
    this.onCamera(`translate(${this.ax * this.scale}px, ${(this.hz - lift) * this.scale}px) scale(${z * this.scale}) translate(${-this.ax}px, ${-this.hz}px)`);

    paintWonder(ctx, age, this.ax, this.hz + 6, this.progress, t);
    ctx.drawImage(this.floor!, -GROUND_MARGIN, this.hz - 30, this.floor!.width / k, this.floor!.height / k);
    this.cables();

    // Everything on the floor, back to front.
    const queue: { y: number; paint: () => void }[] = [
      { y: this.ay, paint: () => this.paintAltarAt() },
      { y: this.walterPos.y, paint: () => this.paintWalter() },
      ...this.stations.map((s, i) => ({ y: s.y, paint: () => this.paintStation(s, i) })),
      ...this.strollers.map((c) => ({ y: c.y, paint: () => this.paintStroller(c) })),
    ];
    queue.sort((a, b) => a.y - b.y).forEach((q) => q.paint());

    if (this.boltLife > 0) {
      const a = clamp(this.boltLife * 5);
      ctx.globalAlpha = a;
      for (const b of this.bolts) strokePts(ctx, b.pts, b.w + 7, 'rgba(255,206,46,.55)');
      for (const b of this.bolts) strokePts(ctx, b.pts, b.w, '#fff8d2');
      ctx.globalAlpha = 1;
    }
    this.particles();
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
      for (const [w, c] of [[7.5, INK], [3, this.age.accent]] as const) {
        ctx.beginPath();
        ctx.moveTo(x0, s.y);
        ctx.quadraticCurveTo(mx, my, x1, y1);
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.stroke();
      }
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

  private paintAltarAt() {
    const { ctx } = this;
    this.catShadow(this.ax, this.ay + 3, 42);
    ctx.save();
    ctx.translate(this.ax, this.ay);
    const q = clamp(this.altarPop.v, -0.25, 0.3);
    ctx.scale(1 + q * 0.3, 1 - q * 0.3);
    paintAltar(ctx, this.age, this.t, clamp(this.charge), this.input.ready, q);
    ctx.restore();
  }

  private paintWalter() {
    const { x, y } = this.walterPos;
    const [lx, ly] = this.look(x, y);
    this.catShadow(x, y, 30 - this.walter.hop.v * 0.15);
    this.posed(x, y, 1.22, this.walter, () => catFront(this.ctx, WALTER_FUR, { t: this.t, face: this.walter.face(lx, ly), side: -1 }));
  }

  private paintStation(s: Station, i: number) {
    const { ctx } = this;
    const depth = i < 2 ? 0.92 : 1.05;
    const fall = s.drop * s.drop * 320;
    this.catShadow(s.x, s.y, 42 * (1 - s.drop * 0.6));
    const [lx, ly] = this.look(s.x, s.y);
    const q = clamp(s.pop.v, -0.25, 0.3);
    ctx.save();
    ctx.translate(s.x, s.y - fall - Math.max(0, s.mood.hop.v) * 0.35);
    ctx.scale(depth * (1 + q), depth * (1 - q));
    stationArt(this.tier, i)(ctx, this.age, STATION_FURS[(i + this.tier) % STATION_FURS.length], s.mood.face(lx, ly), s.phase, 1);
    ctx.restore();
    if (s.drop > 0) return;
    // The count, on a little painted tag.
    const text = `×${s.owned}`;
    ctx.font = '13px "Bagel Fat One", sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 14;
    ctx.save();
    ctx.translate(s.x, s.y + 15);
    ctx.scale(1 + q * 0.8, 1 + q * 0.8);
    poly(ctx, [-w / 2, -8, w / 2, -8, w / 2 + 4, 1, w / 2, 10, -w / 2, 10, -w / 2 - 4, 1]);
    ink(ctx, '#fff6e2', 2.6);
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
      if (c.wait > 0) catFront(ctx, c.fur, { t: this.t + c.phase, face: c.mood.face(lx, ly), side: c.dir });
      else {
        ctx.scale(c.dir, 1);
        catRun(ctx, c.fur, c.phase, c.mood.face(0.4, 0));
      }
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
