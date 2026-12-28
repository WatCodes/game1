import { string } from './music';

/**
 * The Catapult's soundtrack: a drum-and-lyre track that is built by playing
 * well. Synthesized like everything else, and scheduled a little ahead of the
 * clock, but unlike the courtyard's music it is meant to be noticed.
 *
 * `build` adds a layer per wind-up. `drop` is the flight: each boost adds
 * drive, each new zone moves the key up. `tense` strips it back to a heartbeat.
 * Every hit and crash of the scene lives here too, so they share one limiter and
 * can duck the music under them.
 */
export type Section = 'build' | 'hold' | 'drop' | 'tense' | 'win';

/** Phrygian dominant: the scale in every Greek wedding and every boss fight. */
const SCALE = [0, 1, 4, 5, 7, 8, 10];
const TONIC = 73.42; // D2
const BPM: Record<Section, number> = { build: 132, hold: 132, drop: 152, tense: 76, win: 152 };
/** One bar of sixteenths, as scale degrees. -1 rests. */
const RIFF = [
  [14, -1, 14, 15, 16, -1, 15, 14, -1, 14, 16, -1, 18, 17, 16, 15],
  [14, -1, 14, 15, 16, -1, 18, 19, -1, 18, 16, -1, 15, 16, 15, 14],
  [18, -1, 18, 19, 21, -1, 19, 18, -1, 16, 18, -1, 16, 15, 14, 15],
  [21, -1, 19, 18, 19, -1, 18, 16, 18, -1, 16, 15, 16, 15, 14, -1],
];
const BASS = [0, -1, 0, 0, -1, 0, 3, -1, 0, -1, 0, 0, -1, 1, 0, 1];
const WALK = [0, 0, 5, 1];

type Osc = OscillatorType;

export class Hype {
  private bus: GainNode; // music only, so hits can duck it
  private tone: BiquadFilterNode;
  private hits: GainNode;
  private limiter: DynamicsCompressorNode;
  private noise: AudioBuffer;
  private timer = 0;
  private section: Section = 'build';
  private step = 0;
  private next = 0;
  /** 0..3 in the build and in the drop. */
  drive = 0;
  /** Semitones up, one zone at a time. */
  key = 0;

  constructor(
    private c: BaseAudioContext,
    out: AudioNode,
    private music: boolean,
  ) {
    this.limiter = c.createDynamicsCompressor();
    this.limiter.threshold.value = -14;
    this.limiter.knee.value = 8;
    this.limiter.ratio.value = 9;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.14;
    const level = c.createGain();
    level.gain.value = 0.95;
    this.limiter.connect(level).connect(out);
    this.hits = c.createGain();
    this.hits.connect(this.limiter);
    this.bus = c.createGain();
    this.bus.gain.value = 0.62;
    this.tone = c.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 16000;
    this.bus.connect(this.tone).connect(this.limiter);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  start() {
    this.next = this.c.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(this.c.currentTime + 0.16), 40);
  }

  /** Fade and let go. */
  stop() {
    window.clearInterval(this.timer);
    this.bus.gain.setTargetAtTime(0, this.c.currentTime, 0.1);
    this.hits.gain.setTargetAtTime(0, this.c.currentTime + 0.3, 0.25);
    window.setTimeout(() => this.limiter.disconnect(), 1800);
  }

  /** Change section on the spot: the scene decides when, not the bar line. */
  play(section: Section) {
    this.section = section;
    this.step = 0;
    this.next = this.c.currentTime + 0.02;
    this.muffle(false, 0.03);
    const now = this.c.currentTime;
    this.bus.gain.cancelScheduledValues(now);
    this.bus.gain.setTargetAtTime(section === 'drop' ? 0.8 : section === 'win' ? 0.55 : 0.62, now, 0.01);
  }

  /** Slow motion: the track goes underwater. */
  muffle(on: boolean, ease = 0.05) {
    this.tone.frequency.setTargetAtTime(on ? 420 : 16000, this.c.currentTime, ease);
  }

  schedule(until: number) {
    if (this.next < this.c.currentTime - 0.3) this.next = this.c.currentTime + 0.02; // was backgrounded
    while (this.next < until) {
      if (this.music || this.section === 'tense') this.beat(this.step, this.next);
      this.step++;
      this.next += 60 / BPM[this.section] / 4;
    }
  }

  private hz(degree: number) {
    const oct = Math.floor(degree / 7);
    return TONIC * Math.pow(2, oct + (SCALE[((degree % 7) + 7) % 7] + this.key) / 12);
  }

  private beat(i: number, t: number) {
    const s = i % 16;
    const bar = Math.floor(i / 16);
    const { bus, drive } = this;
    switch (this.section) {
      case 'build': {
        if (s % (drive > 0 ? 4 : 8) === 0) this.kick(t, 0.75, bus);
        if (drive === 0 && s === 10) this.kick(t, 0.4, bus);
        if (drive > 0 && s % 4 === 2) this.hat(t, 0.16);
        if (drive > 1 && s % 2 === 1) this.hat(t, 0.08);
        if (drive > 0 && s % 2 === 0) this.saw(this.hz(s % 8 === 6 ? 1 : 0), t, 0.12, 0.2, 500 + drive * 400);
        if (drive > 1) this.pluck(this.hz([14, 16, 18, 16][s % 4] + (bar % 2)), t, 0.2);
        if (drive > 1 && s % 8 === 4) this.clap(t, 0.32);
        if (drive > 2) this.snare(t, 0.08 + 0.16 * ((i % 32) / 32));
        break;
      }
      case 'drop': {
        const root = WALK[bar % 4];
        if (s % 4 === 0) this.kick(t, 1, bus);
        if (drive > 1 && s === 14) this.kick(t, 0.7, bus);
        if (s === 4 || s === 12) this.clap(t, 0.6);
        this.hat(t, s % 4 === 2 ? 0.24 : s % 2 ? 0.07 + drive * 0.03 : 0.1);
        if (BASS[s] >= 0) this.saw(this.hz(root + BASS[s]), t, 0.13, 0.34, 900 + drive * 700);
        const lead = RIFF[bar % 4][s];
        if (lead >= 0) {
          const f = this.hz(lead + (root === 5 ? 0 : root));
          this.pluck(f, t, 0.42);
          this.tone1(f, t, 0.11, 0.05 + drive * 0.022, 'square');
          if (drive > 1) this.tone1(f * 2, t, 0.09, 0.03 * drive, 'sawtooth');
        }
        if (s === 0 && bar % 4 === 0) this.crash(t, 0.3, bus);
        break;
      }
      case 'tense':
        if (s % 4 === 0 || s % 4 === 1) this.thump(t, s % 4 ? 0.55 : 0.9);
        break;
      case 'win': {
        const root = [0, 5, 3, 4][bar % 4];
        if (s % 8 === 0) this.kick(t, 0.6, bus);
        if (s % 8 === 4) this.clap(t, 0.26);
        if (s % 2 === 0) this.hat(t, 0.08);
        this.pluck(this.hz(root + [7, 9, 11, 14, 11, 9][i % 6]), t, 0.2);
        if (s % 4 === 0) this.saw(this.hz(root > 3 ? root - 7 : root), t, 0.24, 0.16, 500);
        break;
      }
      case 'hold':
        break;
    }
  }

  // ---- the kit -------------------------------------------------------------

  private env(at: number, peak: number, dur: number, out: AudioNode, attack = 0.002) {
    const g = this.c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(out);
    return g;
  }

  private tone1(f: number, at: number, dur: number, vol: number, type: Osc, to = f, out: AudioNode = this.bus, attack = 0.004) {
    const o = this.c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + dur);
    o.connect(this.env(at, vol, dur, out, attack));
    o.start(at);
    o.stop(at + dur + 0.03);
  }

  private air(at: number, dur: number, vol: number, type: BiquadFilterType, from: number, to = from, out: AudioNode = this.bus, attack = 0.002, q = 0.8) {
    const src = this.c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = this.c.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    if (to !== from) f.frequency.exponentialRampToValueAtTime(to, at + dur);
    src.connect(f).connect(this.env(at, vol, dur, out, attack));
    src.start(at, Math.random() * 0.8);
    src.stop(at + dur + 0.03);
  }

  private kick(t: number, vol: number, out: AudioNode) {
    this.tone1(170, t, 0.24, vol, 'sine', 44, out);
    this.tone1(900, t, 0.02, vol * 0.4, 'square', 200, out); // the click a phone speaker can play
  }
  private hat(t: number, vol: number) {
    this.air(t, 0.045, vol, 'highpass', 8500);
  }
  private clap(t: number, vol: number) {
    for (const d of [0, 0.011, 0.022]) this.air(t + d, d ? 0.16 : 0.03, vol, 'bandpass', 1700, 1300, this.bus, 0.001, 0.9);
  }
  private snare(t: number, vol: number) {
    this.air(t, 0.08, vol, 'highpass', 1800);
    this.tone1(220, t, 0.06, vol, 'triangle', 150);
  }
  private crash(t: number, vol: number, out: AudioNode) {
    this.air(t, 1.3, vol, 'highpass', 5200, 3000, out);
  }
  private thump(t: number, vol: number) {
    this.tone1(95, t, 0.2, vol, 'sine', 42, this.hits);
    this.tone1(240, t, 0.05, vol * 0.35, 'triangle', 90, this.hits);
  }
  private saw(f: number, t: number, dur: number, vol: number, cut: number) {
    const lp = this.c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 5;
    lp.frequency.setValueAtTime(cut * 2.2, t);
    lp.frequency.exponentialRampToValueAtTime(cut * 0.5, t + dur);
    lp.connect(this.bus);
    this.tone1(f, t, dur, vol, 'sawtooth', f, lp);
    this.tone1(f * 1.007, t, dur, vol * 0.6, 'sawtooth', f * 1.007, lp);
    this.tone1(f / 2, t, dur, vol * 0.7, 'triangle', f / 2, lp);
  }
  private pluck(f: number, t: number, vol: number) {
    string(this.c, this.bus, f, t, vol);
  }
  private duck(amount: number, back: number) {
    const now = this.c.currentTime;
    const g = this.bus.gain;
    const full = this.section === 'drop' ? 0.8 : 0.62;
    g.cancelScheduledValues(now);
    g.setValueAtTime(full * amount, now);
    g.setTargetAtTime(full, now + back * 0.5, back * 0.4);
  }

  // ---- the scene's own sounds ----------------------------------------------

  /** A skill check landed. Climbs with the combo, so a clean run plays a scale. */
  hit(combo: number, grade: number) {
    const t = this.c.currentTime;
    const root = this.hz(14 + Math.min(combo, 7));
    this.duck(0.35, 0.22);
    this.thump(t, 0.8);
    this.air(t, 0.18, 0.5, 'bandpass', 5200, 1400, this.hits);
    const chord = grade === 0 ? [1, 1.26, 1.5, 2, 3] : grade === 1 ? [1, 1.5, 2] : [1, 1.5];
    chord.forEach((m, i) => this.tone1(root * m, t + i * 0.022, 0.5, 0.17, 'triangle', root * m, this.hits));
    if (grade === 0) this.air(t, 0.7, 0.16, 'highpass', 7000, 11000, this.hits);
  }
  miss() {
    const t = this.c.currentTime;
    this.duck(0.15, 0.5);
    this.tone1(196, t, 0.4, 0.3, 'sawtooth', 70, this.hits);
    this.tone1(185, t, 0.4, 0.3, 'square', 62, this.hits);
  }
  /** Winding up: a rising sweep that ends exactly when it should. */
  riser(seconds: number) {
    const t = this.c.currentTime;
    this.air(t, seconds, 0.42, 'bandpass', 300, 7500, this.hits, seconds * 0.96, 1.4);
    this.tone1(110, t, seconds, 0.2, 'sawtooth', 880, this.hits, seconds * 0.96);
  }
  /** The arm lets go. */
  boom(size = 1) {
    const t = this.c.currentTime;
    this.tone1(150, t, 0.95, 1.1 * size, 'sine', 27, this.hits);
    this.tone1(420, t, 0.16, 0.6 * size, 'square', 60, this.hits);
    this.air(t, 0.5, 1 * size, 'lowpass', 5200, 180, this.hits);
    this.air(t, 1.6, 0.34 * size, 'highpass', 3800, 1800, this.hits);
  }
  whoosh(up = true) {
    const t = this.c.currentTime;
    this.air(t, 0.65, 0.5, 'bandpass', up ? 500 : 3600, up ? 4200 : 400, this.hits, 0.2, 1.1);
  }
  /** Through a zone's wall: glass, and a fanfare that gets longer each time. */
  smash(zone: number) {
    const t = this.c.currentTime;
    this.boom(0.55);
    for (let i = 0; i < 9; i++) this.tone1(2200 + Math.random() * 4200, t + Math.random() * 0.28, 0.16, 0.09, 'triangle', undefined, this.hits);
    [0, 2, 4, 7, 9, 11].slice(0, 2 + zone * 1.4).forEach((d, i) => this.tone1(this.hz(14 + d), t + 0.05 + i * 0.07, 0.42, 0.2, 'sawtooth', undefined, this.hits));
  }
  /** One blow on the urn, higher each time. */
  crack(n: number) {
    const t = this.c.currentTime;
    this.thump(t, 1);
    this.air(t, 0.11, 0.8, 'bandpass', 2600 + n * 350, 900, this.hits);
    this.tone1(this.hz(12 + n * 1), t, 0.35, 0.22, 'triangle', undefined, this.hits);
  }
  /** Everything gets sucked in. Ends in the silence before the bang. */
  inhale(seconds: number) {
    const t = this.c.currentTime;
    this.air(t, seconds, 0.6, 'bandpass', 5200, 260, this.hits, seconds * 0.9, 1.2);
    this.tone1(700, t, seconds, 0.2, 'sine', 60, this.hits, seconds * 0.9);
  }
  /** Who it is. A plain chord for a Common, the full brass for a Legendary. */
  reveal(rarity: number) {
    const t = this.c.currentTime;
    this.boom(0.7 + rarity * 0.15);
    const notes = [[0, 2, 4], [0, 2, 4, 7], [0, 2, 4, 7, 9], [0, 2, 4, 7, 9, 11, 14]][rarity];
    const dur = 0.9 + rarity * 0.5;
    notes.forEach((d, i) => {
      const f = this.hz(14 + d);
      this.tone1(f, t + 0.06 + i * 0.06, dur, 0.15, 'sawtooth', undefined, this.hits);
      this.tone1(f * 1.006, t + 0.06 + i * 0.06, dur, 0.1, 'sawtooth', undefined, this.hits);
      this.tone1(f / 2, t + 0.06, dur, 0.1, 'triangle', undefined, this.hits);
    });
    if (rarity === 3) {
      for (const d of [0.9, 1.5, 2.1]) {
        this.air(t + d, 0.6, 0.6, 'lowpass', 4500, 200, this.hits);
        this.tone1(120, t + d, 0.6, 0.8, 'sine', 30, this.hits);
      }
    }
  }
}
