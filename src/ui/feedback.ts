import { sfx, type Sfx } from './audio';
import { nativePlugin, platformName } from '../platform/native';

/**
 * Feedback for player actions: one call per action plays its sound, buzzes the
 * phone, and floats a number where the finger was. Every action goes through
 * here so the three never drift apart, and so the toast system no longer
 * decides what an action sounds like (Codex audit #58).
 *
 * Haptics use the app's own `Feedback` plugin when present (iOS); everywhere
 * else — the web build, or a binary built before that plugin existed — they
 * quietly do nothing. Nothing here affects the game: it is all presentation.
 */

type Impact = 'light' | 'medium' | 'heavy' | 'soft' | 'rigid';
interface FeedbackPlugin {
  impact(o: { style: Impact }): Promise<void>;
  notification(o: { type: 'success' | 'warning' | 'error' }): Promise<void>;
  selection(): Promise<void>;
}

let haptics: FeedbackPlugin | null | undefined;
const plugin = () => (haptics ??= platformName() === 'ios' ? nativePlugin<FeedbackPlugin>('Feedback') : null);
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
function float(text: string, at: At | undefined, tone: 'volt' | 'ok' | 'danger' | 'current' = 'volt'): void {
  if (!at || typeof document === 'undefined') return;
  const el = document.createElement('div');
  el.className = `fx-float fx-${tone}`;
  el.textContent = text;
  el.setAttribute('aria-hidden', 'true');
  el.style.left = `${at.x}px`;
  el.style.top = `${at.y}px`;
  if (!reduceMotion()) el.style.setProperty('--fx-drift', `${Math.round(Math.random() * 24 - 12)}px`);
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 1100);
}

// A run of quick purchases climbs in pitch; a pause resets it.
let buyStep = 0;
let lastBuy = 0;
const BUY_RUN_MS = 1200;

const play = (kind: Sfx, step?: number) => sfx(kind, step);

export const fx = {
  /** A source bought. `text` is the gain, e.g. "+1.2 kW/s". */
  buy(at?: At, text?: string) {
    const now = Date.now();
    buyStep = now - lastBuy < BUY_RUN_MS ? buyStep + 1 : 0;
    lastBuy = now;
    play('buy', buyStep);
    impact('light');
    if (text) float(text, at, 'volt');
  },
  /** Tapped something that can't be afforded or done right now. */
  deny() {
    play('deny');
    impact('soft');
  },
  /** The altar fired. */
  channel(peak: boolean) {
    play(peak ? 'peak' : 'channel');
    impact(peak ? 'heavy' : 'medium');
  },
  research(at?: At) {
    play('research');
    impact('medium');
    float('Researched', at, 'current');
  },
  /** A Wonder stage finished (ambient — no tap position). */
  stage() {
    play('stage');
    success();
  },
  ascend() {
    play('ascend');
    impact('heavy');
    window.setTimeout(success, 400);
  },
  store(at?: At) {
    play('store');
    impact('rigid');
    float('Stored', at, 'current');
  },
  /** A Market release; `profit` decides the sound and the colour. */
  release(profit: number, at?: At, text?: string) {
    play(profit > 0 ? 'profit' : 'release');
    impact(profit > 0 ? 'medium' : 'light');
    if (text) float(text, at, profit >= 0 ? 'ok' : 'danger');
  },
  boop() {
    play('boop');
    impact('soft');
  },
  /** A reward collected: the daily tribute, a boost, the away bonus. */
  claim(at?: At, text?: string) {
    play('claim');
    success();
    if (text) float(text, at, 'volt');
  },
  /** A plain control (opening a panel). Sound only, and barely. */
  tap() {
    play('tap');
  },
};
