/**
 * The courtyard's music: a lyre nobody is quite paying attention to. Written as
 * rules rather than recorded, like every other sound here, so it never loops
 * audibly and adds nothing to the download.
 *
 * Each age has its own mode and voice. A phrase is eight steps over a root that
 * wanders slowly; strong steps lean on chord notes, weak ones often rest. It is
 * meant to sit under the game: quiet, sparse, and never in a hurry.
 */
interface Tune {
  /** Semitones above the tonic, seven to the octave. */
  mode: number[];
  tonic: number; // Hz
  bpm: number;
  /** 0 = gut-string lyre, 1 = glass. */
  glass: number;
  /** Chance a weak step sounds. */
  busy: number;
}

const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const IONIAN = [0, 2, 4, 5, 7, 9, 11];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const MIXO = [0, 2, 4, 5, 7, 9, 10];
const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];

const TUNES: Tune[] = [
  { mode: DORIAN, tonic: 146.83, bpm: 78, glass: 0, busy: 0.5 }, // Athens
  { mode: IONIAN, tonic: 164.81, bpm: 84, glass: 0, busy: 0.6 }, // Colonies
  { mode: AEOLIAN, tonic: 146.83, bpm: 74, glass: 0.2, busy: 0.5 }, // Dominion
  { mode: LYDIAN, tonic: 174.61, bpm: 70, glass: 0.6, busy: 0.42 }, // Ascent
  { mode: MIXO, tonic: 155.56, bpm: 80, glass: 0.3, busy: 0.58 }, // Helios
  { mode: PHRYGIAN, tonic: 138.59, bpm: 62, glass: 0.7, busy: 0.34 }, // Erebus
  { mode: LYDIAN, tonic: 164.81, bpm: 66, glass: 1, busy: 0.45 }, // Constellations
  { mode: IONIAN, tonic: 185.0, bpm: 72, glass: 0.8, busy: 0.5 }, // Aether
];
/** Roots the bass walks through, as scale degrees, four bars each. */
const WALK = [0, 5, 3, 4, 0, 2, 5, 4];

export const tuneFor = (tier: number): Tune => TUNES[Math.min(Math.max(tier, 0), TUNES.length - 1)];

const pluckCache = new WeakMap<BaseAudioContext, AudioBuffer>();
const PLUCK_HZ = 220;

/**
 * One plucked string (Karplus–Strong): a burst of noise going round a delay
 * line, losing its edge each lap. Made once, then replayed at other pitches.
 */
export function pluck(ctx: BaseAudioContext): AudioBuffer {
  const hit = pluckCache.get(ctx);
  if (hit) return hit;
  const sr = ctx.sampleRate;
  const n = Math.round(sr / PLUCK_HZ);
  const buf = ctx.createBuffer(1, Math.floor(sr * 2.2), sr);
  const out = buf.getChannelData(0);
  const line = new Float32Array(n);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    prev = prev * 0.55 + (Math.random() * 2 - 1) * 0.45; // softened: a fingertip, not a pick
    line[i] = prev;
  }
  let peak = 0;
  for (let i = 0, p = 0; i < out.length; i++, p = (p + 1) % n) {
    const v = line[p];
    out[i] = v;
    peak = Math.max(peak, Math.abs(v));
    line[p] = (v * 0.5 + line[(p + 1) % n] * 0.5) * 0.9965;
  }
  const fade = sr * 0.3;
  for (let i = 0; i < out.length; i++) out[i] = (out[i] / peak) * Math.min(1, (out.length - i) / fade);
  pluckCache.set(ctx, buf);
  return buf;
}

export function string(ctx: BaseAudioContext, out: AudioNode, hz: number, at: number, vol: number): void {
  const src = ctx.createBufferSource();
  src.buffer = pluck(ctx);
  src.playbackRate.value = hz / PLUCK_HZ;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(g).connect(out);
  src.start(at);
}

function glass(ctx: BaseAudioContext, out: AudioNode, hz: number, at: number, vol: number): void {
  for (const [mult, v, dur] of [[1, 1, 2.2], [2.76, 0.16, 0.7]] as const) {
    const o = ctx.createOscillator();
    o.frequency.value = hz * mult;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol * v, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + dur + 0.05);
  }
}

/** Somewhere to put the notes: dry, plus a soft echo. */
export function musicBus(ctx: BaseAudioContext, dest: AudioNode, level: number): GainNode {
  const bus = ctx.createGain();
  bus.gain.value = level;
  const warm = ctx.createBiquadFilter();
  warm.type = 'lowpass';
  warm.frequency.value = 3200;
  const echo = ctx.createDelay(1.5);
  echo.delayTime.value = 0.46;
  const back = ctx.createGain();
  back.gain.value = 0.34;
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  bus.connect(warm).connect(dest);
  warm.connect(echo).connect(back).connect(echo);
  echo.connect(wet).connect(dest);
  return bus;
}

export const stepSeconds = (tier: number) => 60 / tuneFor(tier).bpm / 2;

let last = 7; // the melody's last degree, so it moves by step rather than by dice

/** Play step `i` of the endless tune at time `at`. */
export function playStep(ctx: BaseAudioContext, bus: AudioNode, tier: number, i: number, at: number, rnd: () => number = Math.random): void {
  const tune = tuneFor(tier);
  const beat = i % 8;
  const bar = Math.floor(i / 8);
  // Whole phrases of rest. Silence is most of why this doesn't get annoying.
  const phrase = bar % 12;
  const root = WALK[Math.floor(bar / 2) % WALK.length];
  const hz = (degree: number) => {
    const oct = Math.floor(degree / 7);
    return tune.tonic * Math.pow(2, oct + tune.mode[((degree % 7) + 7) % 7] / 12);
  };
  const say = (degree: number, vol: number, t = at) => {
    // Hands, not a machine.
    const when = t + rnd() * 0.016;
    if (tune.glass < 1) string(ctx, bus, hz(degree), when, vol * (1 - tune.glass * 0.75));
    if (tune.glass > 0) glass(ctx, bus, hz(degree + 7), when, vol * tune.glass * 0.34);
  };
  if (beat === 0) say(root - (root > 3 ? 7 : 0), 0.62); // the thumb
  if (phrase >= 9) {
    if (beat === 4 && phrase === 9) say(root + 4, 0.26);
    return;
  }
  const strong = beat % 4 === 0;
  if (!strong && rnd() > tune.busy * (beat % 2 ? 0.62 : 1)) return;
  const chord = [root + 7, root + 9, root + 11, root + 14];
  const move = strong ? chord.reduce((a, b) => (Math.abs(b - last) < Math.abs(a - last) ? b : a)) : last + (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.75 ? 1 : 2);
  last = Math.max(5, Math.min(16, move));
  say(last, strong ? 0.44 : 0.3);
  if (beat === 0 && rnd() < 0.3) { // now and then, a strum
    say(root + 9, 0.2, at + 0.05);
    say(root + 11, 0.18, at + 0.1);
  }
}
