import { sfx, type Sfx } from './audio';
import { burst, coins, confetti } from './fxlayer';
import { nativePlugin } from '../platform/native';

/**
 * Feedback for player actions: one call per action plays its sound, buzzes the
 * phone, and floats a number where the finger was. Every action goes through
 * here so the three never drift apart, and so the toast system no longer
 * decides what an action sounds like (Codex audit #58).
 *
 * Haptics use the app's own `Feedback` plugin (Swift on iOS, Java on Android);
 * on the web they quietly do nothing. Nothing here affects the game: it is all presentation.
 */

type Impact = 'light' | 'medium' | 'heavy' | 'soft' | 'rigid';
interface FeedbackPlugin {
  impact(o: { style: Impact }): Promise<void>;
  notification(o: { type: 'success' | 'warning' | 'error' }): Promise<void>;
  selection(): Promise<void>;
}

let haptics: FeedbackPlugin | null | undefined;
const plugin = () => (haptics ??= nativePlugin<FeedbackPlugin>('Feedback'));
const impact = (style: Impact) => void plugin()?.impact({ style }).catch(() => {});
const success = () => void plugin()?.notification({ type: 'success' }).catch(() => {});

/** Where a floating number starts: the tap, or the middle of the screen. */
export interface At {
  x: number;
  y: number;
}
export const atEvent = (e: { clientX: number; clientY: number } | undefined): At | undefined =>
  e && (e.clientX || e.clientY) ? { x: e.clientX, y: e.clientY } : undefined;

const reduceMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * A number that rises from the tap and fades. Plain DOM rather than React
 * state: dozens can be in flight during a buying spree, and none of them should
 * re-render the game.
 */
function float(text: string, at: At | undefined, tone: 'volt' | 'ok' | 'danger' | 'current' = 'volt', big = false): void {
  if (!at || typeof document === 'undefined') return;
  const el = document.createElement('div');
  el.className = `fx-float fx-${tone}${big ? ' fx-big' : ''}`;
  el.textContent = text;
  el.setAttribute('aria-hidden', 'true');
  el.style.left = `${at.x}px`;
  el.style.top = `${at.y}px`;
  if (!reduceMotion()) el.style.setProperty('--fx-drift', `${Math.round(Math.random() * 24 - 12)}px`);
  document.body.appendChild(el);
  // Near an edge, slide in until the whole number shows.
  const half = (el.offsetWidth * 1.22) / 2 + 14;
  el.style.left = `${Math.max(half, Math.min(window.innerWidth - half, at.x))}px`;
  window.setTimeout(() => el.remove(), big ? 1350 : 1100);
}

// A run of quick purchases climbs in pitch; a pause resets it.
let buyStep = 0;
let lastBuy = 0;
let lastFloat = 0;
const BUY_RUN_MS = 1200;

const play = (kind: Sfx, step?: number) => sfx(kind, step);

export const fx = {
  /** Just the buzz, for the Catapult, which brings its own sound (hype.ts). */
  buzz: impact,
  /** A source bought. `text` is the gain, e.g. "+1.2 kW/s". */
  buy(at?: At, text?: string) {
    const now = Date.now();
    const before = lastBuy;
    buyStep = now - lastBuy < BUY_RUN_MS ? buyStep + 1 : 0;
    lastBuy = now;
    play('buy', buyStep);
    impact('light');
    // Held down, purchases come fifteen a second: fewer sparks each, and only
    // some of them get a number, or it turns to soup.
    const rapid = now - before < 220;
    if (at) burst(at.x, at.y, '#ffce2e', rapid ? 5 : Math.min(16, 8 + buyStep));
    if (text && now - lastFloat > 260) {
      lastFloat = now;
      float(text, at, 'volt');
    }
  },
  /** Tapped something that can't be afforded or done right now. */
  deny() {
    play('deny');
    impact('soft');
  },
  /** The altar fired: coins leave it for the Credits counter. */
  channel(peak: boolean, at?: At, text?: string) {
    if (at) coins(at.x, at.y, peak ? 22 : 12);
    if (text) float(text, at, 'volt', true);
    play(peak ? 'peak' : 'channel');
    impact(peak ? 'heavy' : 'medium');
  },
  research(at?: At) {
    play('research');
    impact('medium');
    if (at) burst(at.x, at.y, '#5fd6ff', 18, 1.3);
    float('Researched', at, 'current');
  },
  /** A Wonder stage finished (ambient — no tap position). */
  stage() {
    play('stage');
    success();
  },
  /** The moment before the last strike of an age. */
  gather() {
    play('gather');
    impact('medium');
  },
  /** That strike. */
  thunder() {
    play('peak');
    impact('heavy');
    window.setTimeout(() => impact('heavy'), 120);
  },
  ascend() {
    confetti();
    play('ascend');
    impact('heavy');
    window.setTimeout(success, 400);
  },
  store(at?: At) {
    play('store');
    impact('rigid');
    if (at) burst(at.x, at.y, '#5fd6ff', 10);
    float('Stored', at, 'current');
  },
  /** A Market release; `profit` decides the sound and the colour. */
  release(profit: number, at?: At, text?: string) {
    play(profit > 0 ? 'profit' : 'release');
    impact(profit > 0 ? 'medium' : 'light');
    if (at && profit > 0) coins(at.x, at.y, 14);
    if (text) float(text, at, profit >= 0 ? 'ok' : 'danger');
  },
  boop() {
    play('boop');
    impact('soft');
  },
  /** A sleeping cat, woken: back to work. */
  wake(at?: At, text = 'Awake!') {
    play('caught');
    impact('medium');
    if (at) burst(at.x, at.y, '#ffce2e', 14);
    float(text, at, 'ok');
  },
  /** The urn hitting the ground. */
  thud() {
    play('release');
    impact('rigid');
  },
  /** Something small and electric just ran in. */
  squeak() {
    play('squeak');
  },
  /** A spark mouse, caught. */
  caught(gold: boolean, at?: At, text?: string) {
    play(gold ? 'peak' : 'caught');
    impact(gold ? 'heavy' : 'medium');
    if (at) coins(at.x, at.y, gold ? 20 : 8);
    if (text) float(text, at, 'volt', true);
  },
  /** Kibble into a bowl. */
  pour() {
    play('pour');
    impact('soft');
  },
  /** A source reached its next ×2, or a station grew. */
  levelUp() {
    play('levelup');
    success();
  },
  /** A reward collected: the daily tribute, a boost, the away bonus. */
  claim(at?: At, text?: string) {
    play('claim');
    success();
    if (at) coins(at.x, at.y, 14);
    if (text) float(text, at, 'volt');
  },
  /** An upgrade that isn't a power source: a lane, a gift, a boost. */
  upgrade(at?: At, text?: string) {
    play('claim');
    impact('medium');
    if (at) burst(at.x, at.y, '#6fe39a', 14);
    if (text) float(text, at, 'ok');
  },
  /** A god's gift. Rarer than an upgrade, so it says so. */
  gift(at?: At, text?: string) {
    play('levelup');
    success();
    if (at) burst(at.x, at.y, '#cdadff', 26, 1.4);
    if (text) float(text, at, 'current', true);
  },
  /** Walter tries something on. */
  dress(at?: At) {
    play('pour');
    impact('light');
    if (at) burst(at.x, at.y, '#ff6fae', 12);
  },
  /** A plain control (opening a panel). Sound only, and barely. */
  tap() {
    play('tap');
  },
};
