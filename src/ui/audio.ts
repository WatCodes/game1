import { storageRead, storageWrite } from '../platform/storage';

// Synthesized control-room audio — no asset files. A low grid hum tracks
// power output; short blips punctuate toasts. Browsers require a user
// gesture before audio starts, so App primes on first pointerdown.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let humOsc: OscillatorNode | null = null;
let humGain: GainNode | null = null;
let enabled = storageRead('kardashev:ui:audio') !== '0';

export function audioEnabled(): boolean {
  return enabled;
}

export function setAudioEnabled(on: boolean): void {
  enabled = on;
  storageWrite('kardashev:ui:audio', on ? '1' : '0');
  if (!on && ctx) void ctx.suspend();
  if (on) prime();
}

/** Start (or resume) the audio graph. Safe to call repeatedly. */
export function prime(): void {
  if (!enabled || typeof window === 'undefined' || !('AudioContext' in window)) return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    // the hum: a filtered low sawtooth, gain driven by pps
    humOsc = ctx.createOscillator();
    humOsc.type = 'sawtooth';
    humOsc.frequency.value = 50;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    humGain = ctx.createGain();
    humGain.gain.value = 0;
    humOsc.connect(filter).connect(humGain).connect(master);
    humOsc.start();
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

/** Called as the display updates: hum volume/pitch scale with log output. */
export function setHum(pps: number): void {
  if (!ctx || !humGain || !humOsc || !enabled) return;
  const level = pps <= 0 ? 0 : Math.min(0.045, 0.006 + Math.log10(1 + pps) * 0.0016);
  humGain.gain.setTargetAtTime(level, ctx.currentTime, 0.6);
  humOsc.frequency.setTargetAtTime(48 + Math.min(30, Math.log10(1 + pps) * 1.2), ctx.currentTime, 0.8);
}

const BLIP_FREQ: Record<string, number> = {
  milestone: 660,
  research: 520,
  stage: 440,
  ascend: 392,
  info: 580,
  error: 180,
};

/** Short synth blip per toast kind; 'ascend' plays a rising fifth. */
export function blip(kind: string): void {
  if (!ctx || !master || !enabled || ctx.state !== 'running') return;
  const freq = BLIP_FREQ[kind] ?? 580;
  const notes = kind === 'ascend' ? [freq, freq * 1.5] : [freq];
  notes.forEach((f, i) => {
    const t = ctx!.currentTime + i * 0.12;
    const osc = ctx!.createOscillator();
    osc.type = kind === 'error' ? 'square' : 'triangle';
    osc.frequency.value = f;
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(g).connect(master!);
    osc.start(t);
    osc.stop(t + 0.2);
  });
}

// ---------------------------------------------------------------------------
// Action sounds. Synthesized like the rest — no asset files — and quiet: they
// sit under the hum, and a player tapping Buy fifty times must not get tired
// of them. Each is one short shape, so they read as feedback, not music.
// ---------------------------------------------------------------------------

export type Sfx =
  | 'buy'
  | 'deny'
  | 'channel'
  | 'peak'
  | 'research'
  | 'stage'
  | 'ascend'
  | 'store'
  | 'release'
  | 'profit'
  | 'boop'
  | 'claim'
  | 'tap';

let noise: AudioBuffer | null = null;
function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noise) return noise;
  noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

/** One enveloped oscillator note. */
function note(c: AudioContext, out: AudioNode, freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'triangle', toFreq?: number): void {
  const osc = c.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (toFreq) osc.frequency.exponentialRampToValueAtTime(toFreq, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

/** A filtered noise burst — the crackle in a zap, the air in a whoosh. */
function hiss(c: AudioContext, out: AudioNode, at: number, dur: number, vol: number, from: number, to: number, q = 1.2): void {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = q;
  bp.frequency.setValueAtTime(from, at);
  bp.frequency.exponentialRampToValueAtTime(to, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(bp).connect(g).connect(out);
  src.start(at);
  src.stop(at + dur + 0.02);
}

const semis = (base: number, n: number) => base * Math.pow(2, n / 12);

/**
 * Play an action sound. `step` raises pitch for a run of quick purchases —
 * the climbing "pling, plang, plong" of buying ten in a row.
 */
export function sfx(kind: Sfx, step = 0): void {
  if (!ctx || !master || !enabled || ctx.state !== 'running') return;
  const c = ctx;
  const out = master;
  const t = c.currentTime;
  switch (kind) {
    case 'tap':
      note(c, out, 1400, t, 0.04, 0.025, 'sine');
      break;
    case 'buy': {
      // Major-pentatonic climb, so long runs stay consonant.
      const scale = [0, 2, 4, 7, 9];
      const n = scale[step % 5] + 12 * Math.floor(step / 5);
      const f = semis(523.25, Math.min(n, 24));
      note(c, out, f, t, 0.16, 0.05, 'triangle');
      note(c, out, f * 2, t, 0.08, 0.015, 'sine');
      break;
    }
    case 'deny':
      note(c, out, 150, t, 0.12, 0.05, 'sine', 110);
      break;
    case 'channel':
    case 'peak': {
      const big = kind === 'peak';
      hiss(c, out, t, big ? 0.5 : 0.35, big ? 0.12 : 0.08, 6000, 400, 0.8);
      note(c, out, big ? 1200 : 900, t, 0.25, 0.04, 'sawtooth', 120);
      note(c, out, 70, t + 0.02, 0.35, big ? 0.14 : 0.1, 'sine', 40); // the thump
      if (big) [0, 4, 7].forEach((s, i) => note(c, out, semis(659.25, s), t + 0.12 + i * 0.07, 0.3, 0.035));
      break;
    }
    case 'research':
      note(c, out, 880, t, 0.35, 0.04, 'sine');
      note(c, out, 1318.5, t + 0.09, 0.45, 0.035, 'sine');
      break;
    case 'stage':
      [0, 4, 7, 12].forEach((s, i) => note(c, out, semis(392, s), t + i * 0.08, 0.6, 0.04, 'triangle'));
      break;
    case 'ascend':
      [0, 4, 7, 11, 14, 19].forEach((s, i) => note(c, out, semis(261.63, s), t + i * 0.11, 0.9, 0.045, 'triangle'));
      hiss(c, out, t + 0.5, 1.2, 0.03, 3000, 9000, 0.5);
      break;
    case 'store':
      hiss(c, out, t, 0.3, 0.05, 2500, 500);
      note(c, out, 500, t, 0.25, 0.025, 'sine', 300);
      break;
    case 'release':
      hiss(c, out, t, 0.3, 0.05, 500, 2500);
      note(c, out, 300, t, 0.25, 0.025, 'sine', 520);
      break;
    case 'profit':
      note(c, out, 987.8, t, 0.12, 0.04, 'triangle');
      note(c, out, 1318.5, t + 0.07, 0.3, 0.04, 'triangle');
      break;
    case 'boop': {
      // A rising-falling "mrrp": the cat answers.
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(820, t + 0.07);
      osc.frequency.exponentialRampToValueAtTime(620, t + 0.16);
      const vib = c.createOscillator();
      vib.frequency.value = 28;
      const vibGain = c.createGain();
      vibGain.gain.value = 18;
      vib.connect(vibGain).connect(osc.frequency);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(g).connect(out);
      osc.start(t);
      vib.start(t);
      osc.stop(t + 0.22);
      vib.stop(t + 0.22);
      break;
    }
    case 'claim':
      [0, 7, 12].forEach((s, i) => note(c, out, semis(523.25, s), t + i * 0.06, 0.25, 0.04, 'triangle'));
      break;
  }
}
