import { BOOSTS, CREW, GRADES, MAX_LUCK, MISS, RARITIES, WINDUPS, type Rarity } from '../../content/crew';
import { boostGrade, dialGrade, landing, type LaunchResult } from '../../engine/crew';
import type { PendingLaunch } from '../../engine/types';
import type { Hype } from '../hype';
import { RARITY_COLOR } from './heroes';
import { clamp, lerp, rand } from './ink';
import { LAUNCH_W, PX, stage, zoneAt, type Shot } from './launch';

/**
 * Directs one launch (docs/CREW.md): what happens when, and what a tap means.
 * launch.ts paints it, hype.ts scores it, engine/crew.ts decides it. The show
 * can't change a prize: it only reports skill checks and asks where the urn
 * comes down.
 *
 *   wind   three needle checks, each faster, each building the storm
 *   hold   everything holds its breath, then the arm goes
 *   fly    three bounces; tap on impact to kick the urn on
 *   roll   how far will it get
 *   open   smash the urn
 */
export const GRADE_COLOR = ['#ffce2e', '#ff8a55', '#4fc3f2', '#c3bde0'];
const SPEED = [2.6, 3.5, 4.5]; // needle, radians per second
const LEGS = [ // seconds, and how much of the way each bounce covers
  { time: 2.1, to: 0.34 },
  { time: 1.7, to: 0.62 },
  { time: 1.6, to: 0.84 },
  { time: 1.5, to: 0.9 },
];
const RING = 0.95; // seconds before impact that the ring appears
const LATE = 0.15; // and how long after it a tap still counts
const HEIGHT = [1, 0.86, 0.68, 0.42]; // next bounce, by grade

export interface ShowIO {
  start(): PendingLaunch | null;
  score(grade: number): void;
  settle(): LaunchResult | null;
  say(text: string, color: string, big?: boolean): void;
  phase(p: Shot['phase'], res: LaunchResult | null): void;
  buzz(style: 'light' | 'medium' | 'heavy' | 'rigid'): void;
  hype: Hype | null;
  calm: boolean;
}

export const newShot = (): Shot => ({
  phase: 'wind', t: 0, x: 0, dx: 0, h: 0, rot: 0, arm: 0, wobble: 0, popped: false, zone: 0, speed: 0, climb: 0,
  charge: 0, heat: 0, ring: null, squash: 0, cracks: 0, strike: 0, zoom: 1, dim: 0,
  shake: 0, flash: 0, flashColor: '#fff', parts: [], waves: [],
});

export class Show {
  s = newShot();
  H = 800; // screen height in design units; the frame loop keeps it current
  needle = -1;
  target = 0;
  combo = 0;
  private check = 0; // wind-ups done
  private rest = 0; // seconds until the next needle starts
  private clock = 0;
  private freeze = 0;
  private p: PendingLaunch | null = null;
  private leg = 0;
  private from = 0;
  private to = 0;
  private peak = 1;
  private tapped: number | null = null;
  private zone = 0;
  private hits = 0;
  private idle = 0;
  private gone = false; // the arm has let go
  private settled: LaunchResult | null = null;

  constructor(private io: ShowIO) {}

  get started() {
    return this.p !== null;
  }
  /** Waiting for the player to stop the needle. */
  get ready() {
    return this.s.phase === 'wind' && this.rest <= 0 && this.check < WINDUPS;
  }

  get done() {
    return this.check;
  }
  /** Hitstop: hold the picture. */
  get frozen() {
    return this.freeze > 0;
  }

  private go(phase: Shot['phase']) {
    this.s.phase = phase;
    this.s.t = 0;
    this.io.phase(phase, this.settled);
  }

  // ---- taps ----------------------------------------------------------------

  tap() {
    const { s } = this;
    if (s.phase === 'wind') this.wind();
    else if (s.phase === 'fly' && s.ring !== null && this.tapped === null) {
      this.tapped = boostGrade(s.ring);
      this.grade(this.tapped);
      if (s.ring <= 0) this.bounce();
    } else if (s.phase === 'open' && s.t > 0.35) this.crack();
  }

  private wind() {
    if (!this.ready || this.s.t < 0.25) return;
    if (!this.p) {
      this.p = this.io.start();
      if (!this.p) return;
    }
    // The needle's last drawn position is what the player saw, so it's what counts.
    const grade = dialGrade(this.needle - this.target);
    this.io.score(grade);
    this.check++;
    this.grade(grade);
    const { s, H } = this;
    this.burst(12 + (MISS - grade) * 10, 260 + (MISS - grade) * 90, [GRADE_COLOR[grade], '#fff', '#ffce2e'], 62, stage(H).ground - 100);
    this.rest = this.check < WINDUPS ? 0.95 : 0.75;
    if (this.check < WINDUPS) {
      this.io.hype?.riser(0.9);
      if (this.io.hype) this.io.hype.drive = this.check;
    }
    s.strike = grade < 2 ? 1 : 0;
  }

  /** What every graded tap has in common. */
  private grade(grade: number) {
    const { s, io } = this;
    this.combo = grade === MISS ? 0 : this.combo + 1;
    const name = GRADES[grade].name;
    io.say(grade === MISS ? 'Miss' : this.combo > 1 ? `${name}! x${this.combo}` : `${name}!`, GRADE_COLOR[grade], grade === 0);
    if (grade === MISS) {
      io.hype?.miss();
      io.buzz('light');
      return;
    }
    io.hype?.hit(this.combo, grade);
    io.buzz(grade === 0 ? 'heavy' : 'medium');
    this.freeze = [0.1, 0.06, 0.03][grade];
    s.shake = [20, 12, 6][grade];
    s.zoom += [0.16, 0.1, 0.05][grade];
    s.flash = [0.45, 0.25, 0.1][grade];
    s.flashColor = GRADE_COLOR[grade];
  }

  /** The urn is on the floor and the check has been taken, or missed. */
  private bounce() {
    const { s, io } = this;
    const grade = this.tapped ?? MISS;
    if (this.tapped === null) this.grade(MISS);
    io.score(grade);
    this.tapped = null;
    s.ring = null;
    s.squash = 1;
    const g = stage(this.H);
    this.wave(g.urnX, g.ground, GRADE_COLOR[grade], 1.5 - grade * 0.3);
    this.burst(34 - grade * 8, 620 - grade * 130, zoneAt(s.x) === 1 ? ['#a9ecf5', '#fff', GRADE_COLOR[grade]] : ['#ffe2a8', '#fff', GRADE_COLOR[grade]], g.urnX, g.ground, 'shard');
    if (grade < 2) io.hype?.boom(0.5);
    io.hype?.whoosh();
    if (io.hype) io.hype.drive = Math.max(0, Math.min(3, this.combo / 2));
    this.leg++;
    this.aim(HEIGHT[grade]);
  }

  /** Point the next bounce at wherever the urn would now come down. */
  private aim(peak: number) {
    const d = landing(this.p!).distance;
    this.from = this.s.x;
    this.to = Math.max(this.from, d * LEGS[this.leg].to);
    this.peak = peak;
    this.clock = 0;
  }

  private crack() {
    const { s, io, H } = this;
    if (s.popped || this.hits >= this.needed) return;
    this.hits++;
    this.idle = 0;
    s.cracks = this.hits / this.needed;
    s.shake = 8 + this.hits * 3;
    s.zoom += 0.07;
    s.wobble = (this.hits % 2 ? 1 : -1) * 0.3;
    s.flash = 0.12 + s.cracks * 0.2;
    s.flashColor = RARITY_COLOR[s.zone as Rarity];
    io.hype?.crack(this.hits);
    io.buzz(this.hits > 3 ? 'heavy' : 'medium');
    this.wave(LAUNCH_W / 2, H * 0.46, RARITY_COLOR[s.zone as Rarity], 1 + s.cracks);
    this.burst(14, 480, ['#f0703c', '#fff6e2', RARITY_COLOR[s.zone as Rarity]], LAUNCH_W / 2, H * 0.46, 'shard');
    if (this.hits >= this.needed) {
      this.clock = 0;
      io.hype?.inhale(0.6);
    }
  }
  private get needed() {
    return 6 + this.s.zone;
  }

  /** Straight to the prize. The checks not taken count as Good. */
  skip() {
    if (!this.p) return;
    while (this.p.checks < WINDUPS + BOOSTS && !this.settled) this.io.score(2);
    if (!this.settled) this.settled = this.io.settle();
    this.io.hype?.reveal(this.settled?.rarity ?? 0);
    this.go('card');
  }

  // ---- the clock -----------------------------------------------------------

  step(real: number) {
    const { s, io, H } = this;
    // Hitstop: the picture holds, the shake doesn't.
    this.freeze -= real;
    const dt = this.freeze > 0 ? 0 : real;
    s.t += dt;
    s.dx = 0;
    s.shake = Math.max(0, s.shake - real * (s.shake > 14 ? 70 : 34));
    s.flash = Math.max(0, s.flash - real * 2);
    s.strike = Math.max(0, s.strike - dt * 2.4);
    s.squash = Math.max(0, s.squash - dt * 5);
    s.wobble *= Math.max(0, 1 - dt * 9);
    s.heat += ((this.p?.luck ?? 0) / MAX_LUCK - s.heat) * Math.min(1, dt * 5);
    s.charge += (this.check - s.charge) * Math.min(1, dt * 4);
    let zoom = 1;
    let dim = 0;
    const g = stage(H);

    if (s.phase === 'wind') {
      zoom = 1 + s.charge * 0.05;
      if (this.rest > 0) {
        this.rest -= dt;
        if (this.rest <= 0) {
          if (this.check >= WINDUPS) {
            this.go('hold');
            io.hype?.play('hold');
            io.hype?.riser(io.calm ? 0.5 : 1.25);
          } else {
            this.target = (Math.random() < 0.5 ? -1 : 1) * rand(0.2, 0.45);
            this.clock = this.target > 0 ? 0 : Math.PI; // start from the far side
          }
        }
      } else {
        this.clock += dt * SPEED[this.check];
        this.needle = -Math.cos(this.clock);
      }
    } else if (s.phase === 'hold') {
      const wait = io.calm ? 0.6 : 1.5; // the last quarter second is silent
      zoom = 1.15 + 0.75 * clamp(s.t / wait);
      dim = clamp(s.t / 0.4);
      if (s.t < wait) s.shake = Math.max(s.shake, 5 * (s.t / wait));
      const snap = clamp((s.t - wait) / 0.11);
      s.arm = snap * snap;
      if (snap >= 1 && !this.gone) {
        this.gone = true;
        s.zoom = 1.5;
        s.strike = 1;
        s.flash = 0.95;
        s.flashColor = '#fff8d2';
        s.shake = 34;
        this.freeze = 0.09;
        io.hype?.play('drop');
        io.hype?.boom();
        if (io.hype) io.hype.drive = Math.min(3, this.combo / 2);
        io.buzz('heavy');
        io.say(['LIFTOFF!', 'LIFTOFF!', 'SEND IT!', 'TO OLYMPUS!'][Math.floor(clamp((this.p!.luck - 1) / 8) * 3)], '#ffce2e', true);
        this.wave(60, g.ground - 60, '#fff', 2.4);
        this.wave(60, g.ground - 60, '#ffce2e', 1.8);
        this.burst(70, 900, ['#ffce2e', '#fff', '#f0703c', '#ff8a55'], 60, g.ground - 90);
        this.leg = 0;
        this.aim(1);
        this.go('fly');
      }
    } else if (s.phase === 'fly') {
      this.fly(dt);
      zoom = s.ring !== null ? 1.14 : 1 + 0.05 * s.heat;
    } else if (s.phase === 'roll') {
      const d = landing(this.p!).distance;
      const T = io.calm ? 1.2 : 2.6;
      const q = clamp(s.t / T);
      this.move(lerp(this.from, d, 1 - (1 - q) ** 2.4), dt);
      s.h = 14 * Math.abs(Math.sin(q * 9)) * (1 - q) ** 2;
      zoom = 1 + 0.55 * q;
      dim = q * 0.8;
      if (s.t >= T + 0.55 && !this.settled) {
        this.settled = io.settle();
        s.zone = zoneAt(s.x);
        s.parts = [];
        this.idle = -0.7; // time to read the ask before it starts by itself
        this.go('open');
        io.hype?.play('tense');
      } else if (q >= 1 && !this.stopped) {
        this.stopped = true;
        // Only ever said when it's true: the roll is the distance.
        const short = (zoneAt(d) + 1) * CREW.ZONE_LENGTH - d;
        if (zoneAt(d) < 3 && short < 30) io.say('So close!', '#fff6e6');
        else io.say(`${RARITIES[zoneAt(d)]}!`, RARITY_COLOR[zoneAt(d) as Rarity]);
      }
    } else if (s.phase === 'open') {
      dim = 1;
      zoom = 1 + s.cracks * 0.14;
      s.rot *= Math.max(0, 1 - dt * 9);
      this.idle += dt;
      if (this.hits < this.needed) {
        if (this.idle > (io.calm ? 0.3 : 0.55)) this.crack();
      } else if (!s.popped) {
        this.clock += dt;
        zoom = 1.14 - 0.3 * clamp(this.clock / 0.6);
        s.shake = Math.max(s.shake, 14 * clamp(this.clock / 0.6));
        s.wobble = io.calm ? 0 : Math.sin(this.clock * 90) * 0.1;
        if (this.clock > 0.78) { // a beat of nothing, then
          s.popped = true;
          s.flash = 1;
          s.flashColor = '#fff';
          s.shake = 30;
          s.zoom = 1.4;
          io.hype?.play('win');
          io.hype?.reveal(this.settled?.rarity ?? 0);
          io.buzz('heavy');
          this.burst(90, 900, [RARITY_COLOR[s.zone as Rarity], '#fff', '#f0703c'], LAUNCH_W / 2, H * 0.46, 'shard');
          this.wave(LAUNCH_W / 2, H * 0.46, '#fff', 3);
          s.t = 0;
        }
      } else if (s.t > 0.3) this.go('card');
    }
    s.zoom += ((io.calm ? 1 : zoom) - s.zoom) * Math.min(1, real * (s.phase === 'hold' ? 5 : 7));
    s.dim += (dim - s.dim) * Math.min(1, real * 6);
  }
  private stopped = false;

  private fly(dt: number) {
    const { s, io, H } = this;
    const { time } = LEGS[this.leg];
    const last = this.leg >= BOOSTS;
    this.clock += dt;
    const q = clamp(this.clock / time);
    const w = q + 0.42 * q * (1 - q); // quick away, slowing into the bounce
    this.move(lerp(this.from, this.to, w), dt);
    const h0 = this.leg === 0 ? 90 * (1 - w) : 0;
    const h = h0 + 4 * w * (1 - w) * this.peak * H * 0.36;
    s.climb = dt ? (h - s.h) / dt : s.climb;
    s.h = h;
    if (dt && Math.random() < dt * (30 + s.heat * 60)) {
      const g = stage(H);
      s.parts.push({ x: g.urnX - 20, y: g.ground - 28 - h + rand(-14, 14), vx: rand(-60, 20), vy: rand(-60, 40), r: rand(3, 9), life: 0.9, color: ['#ffce2e', '#fff', '#ff8a55'][Math.floor(Math.random() * 3)], shape: 'dot', trail: true });
    }
    if (last) {
      s.ring = null;
      if (q >= 1) {
        this.from = s.x;
        s.squash = 1;
        this.go('roll');
        io.hype?.play('tense');
        io.hype?.boom(0.35);
        io.buzz('medium');
      }
      return;
    }
    const left = time - this.clock;
    s.ring = left < RING ? left : null; // keeps closing after a tap, so it reads as contact
    if (left <= 0 && (this.tapped !== null || left < -LATE)) this.bounce();
  }

  private move(x: number, dt: number) {
    const { s, io, H } = this;
    s.dx = x - s.x;
    s.x = x;
    s.speed = dt ? s.dx / dt : 0;
    s.rot += (s.dx * PX) / 60;
    const z = zoneAt(x);
    if (z <= this.zone) return;
    // Through the wall.
    this.zone = z;
    const color = RARITY_COLOR[z as Rarity];
    const g = stage(H);
    io.say(`${RARITIES[z]}!`, color, true);
    s.flash = 0.8;
    s.flashColor = color;
    s.shake = 18 + z * 5;
    s.zoom += 0.2;
    this.freeze = 0.08;
    for (let i = 0; i < 46; i++) {
      s.parts.push({ x: g.urnX + rand(0, 30), y: rand(0, g.ground), vx: rand(100, 900), vy: rand(-420, 200), r: rand(6, 19), life: rand(0.7, 1.2), color: i % 3 ? color : '#fff', shape: 'shard' });
    }
    this.wave(g.urnX, g.ground - 28 - s.h, color, 2.2);
    if (io.hype) io.hype.key = z * 2;
    io.hype?.smash(z);
    io.buzz('heavy');
  }

  private burst(n: number, v: number, colors: string[], x: number, y: number, shape: 'dot' | 'shard' = 'dot') {
    const many = this.io.calm ? n / 4 : n;
    for (let i = 0; i < many; i++) {
      const a = Math.random() * 7;
      const k = v * (0.25 + Math.random());
      this.s.parts.push({ x, y, vx: Math.cos(a) * k, vy: Math.sin(a) * k - v * 0.35, r: rand(3, shape === 'shard' ? 13 : 9), life: rand(0.6, 1.1), color: colors[i % colors.length], shape });
    }
  }
  private wave(x: number, y: number, color: string, size: number) {
    this.s.waves.push({ x, y, color, size, t: 0 });
  }
}
