import { afterEach, describe, expect, it } from 'vitest';
import { createInitialState } from '../src/engine/state';
import { creditOffline, offlineCap } from '../src/engine/offline';
import { buyResearch, researchRate } from '../src/engine/research';
import { powerPerSec } from '../src/engine/economy';
import { saveToStorage } from '../src/store/save';
import { CONFIG } from '../src/content/config';

const HOUR_MS = 3_600_000;

function producing(lastSaved: number) {
  const s = createInitialState(lastSaved);
  s.sources['battery-bank'].owned = 1; // 0.5 W/s
  s.stats.lifetimePower = 1e9; // past every progressive-unlock gate
  s.credits = 0; // zero the ledger so CR assertions measure earnings only
  return s;
}

describe('creditOffline', () => {
  it('generates pps × elapsed and sells the default share for CR', () => {
    const s = producing(0);
    const pps = powerPerSec(s);
    const summary = creditOffline(s, HOUR_MS);
    expect(summary).not.toBeNull();
    expect(summary!.seconds).toBe(3600);
    expect(summary!.powerGained).toBeCloseTo(pps * 3600);
    expect(s.runPower).toBeCloseTo(pps * 3600);
    // default sellPct 0.6 at an unsaturated market → 60% sells at BASE_PRICE
    expect(summary!.creditsGained).toBeCloseTo(pps * 3600 * 0.6 * CONFIG.BASE_PRICE);
  });

  it('accrues RP while away, at the reduced offline share', () => {
    // Until 1.0.1 this was zero — power, Credits and auto-solved puzzles all
    // accrued offline and research alone did not, which read as the tech tree
    // being broken rather than as a design choice.
    const s = producing(0);
    const rate = researchRate(s);
    const rpBefore = s.rp;
    const summary = creditOffline(s, HOUR_MS);
    expect(summary!.rpGained).toBeCloseTo(rate * CONFIG.OFFLINE_RP_RATE * 3600);
    expect(s.rp - rpBefore).toBeCloseTo(summary!.rpGained);
  });

  it('pays offline RP strictly below the live rate', () => {
    // The guard that matters: if this ever reaches parity, closing the app
    // becomes a neutral-or-better way to advance the tech tree.
    const s = producing(0);
    const live = researchRate(s) * 3600;
    const summary = creditOffline(s, HOUR_MS);
    expect(summary!.rpGained).toBeLessThan(live);
    expect(summary!.rpGained).toBeGreaterThan(0);
  });

  it('still reports a summary for a parked save that only banked RP', () => {
    // No generators, so no power and no CR — but research still ticks, and
    // swallowing it silently is the bug this replaced.
    const s = createInitialState(0);
    s.credits = 0;
    const summary = creditOffline(s, HOUR_MS);
    expect(summary).not.toBeNull();
    expect(summary!.powerGained).toBe(0);
    expect(summary!.rpGained).toBeGreaterThan(0);
  });

  it('clamps offline RP to the same cap as generation', () => {
    const s = producing(0);
    const rate = researchRate(s);
    const summary = creditOffline(s, 100 * HOUR_MS);
    expect(summary!.rpGained).toBeCloseTo(rate * CONFIG.OFFLINE_RP_RATE * offlineCap(s));
  });

  it('clamps generation to the offline cap', () => {
    const s = producing(0);
    const pps = powerPerSec(s);
    creditOffline(s, 100 * HOUR_MS);
    expect(s.runPower).toBeCloseTo(pps * CONFIG.OFFLINE_CAP_SECONDS);
  });

  it('research raises the cap', () => {
    const s = producing(0);
    s.rp = 1e9;
    buyResearch(s, 'offline-t0'); // +4h
    expect(offlineCap(s)).toBe(CONFIG.OFFLINE_CAP_SECONDS + 14400);
    const pps = powerPerSec(s);
    creditOffline(s, 100 * HOUR_MS);
    expect(s.runPower).toBeCloseTo(pps * (CONFIG.OFFLINE_CAP_SECONDS + 14400));
  });

  it('never double-credits', () => {
    const s = producing(0);
    creditOffline(s, HOUR_MS);
    const after = s.runPower;
    expect(creditOffline(s, HOUR_MS + 1000)).toBeNull(); // 1s later — below threshold
    expect(s.runPower).toBe(after);
  });

  it('ignores trivial gaps', () => {
    const s = producing(0);
    expect(creditOffline(s, 10_000)).toBeNull();
    expect(s.runPower).toBe(0);
  });

  it('never fills standing orders while away — the Market is online only', () => {
    const s = producing(0);
    s.stats.lifetimePower = CONFIG.UNLOCK_BOARD_POWER;
    s.credits = 1e9;
    s.desk.buyBelow = 100; // would fill at any price, if it ran
    creditOffline(s, HOUR_MS);
    expect(s.reserve.stored).toBe(0);
    expect(s.desk.ordersFilled).toBe(0);
  });

  it('a boost pays for its own duration only — no 15-min boost × 4h exploit', () => {
    const boosted = producing(0);
    boosted.boosts.powerLeft = CONFIG.BOOST_SECONDS;
    creditOffline(boosted, HOUR_MS);
    const control = producing(0); // identical state, no boost
    const base = powerPerSec(control);
    creditOffline(control, HOUR_MS);
    // An hour at the base rate, plus the boost's extra for its 15 minutes.
    const extra = base * (CONFIG.BOOST_MULT - 1) * CONFIG.BOOST_SECONDS;
    expect(boosted.runPower).toBeCloseTo(control.runPower + extra, 6);
    expect(boosted.boosts.powerLeft).toBe(0);
  });

  it('one more second away never lowers the payout (Codex #13)', () => {
    const pay = (sec: number) => {
      const s = producing(0);
      s.boosts.powerLeft = s.boosts.rpLeft = CONFIG.BOOST_SECONDS;
      return creditOffline(s, sec * 1000)!;
    };
    const [a, b, c] = [899, 900, 901].map(pay);
    expect(b.creditsGained).toBeGreaterThanOrEqual(a.creditsGained);
    expect(c.creditsGained).toBeGreaterThanOrEqual(b.creditsGained);
    expect(b.rpGained).toBeGreaterThanOrEqual(a.rpGained);
    expect(c.rpGained).toBeGreaterThanOrEqual(b.rpGained);
  });

  it('routes the configured share to the megaproject', () => {
    const s = producing(0);
    s.sellPct = 0; // isolate the Project rail from the Sell rail
    s.routePct = 0.5;
    const pps = powerPerSec(s);
    const summary = creditOffline(s, HOUR_MS)!;
    expect(summary.projectGained).toBeCloseTo(pps * 3600 * 0.5);
    expect(s.megaproject.committed).toBeCloseTo(pps * 3600 * 0.5);
  });
});

/**
 * The phone lifecycle, which is the common one and was silently unhandled: iOS
 * and Android SUSPEND a WebView rather than unloading it. The page survives, so
 * the app's one-shot load-time credit never runs again — only an explicit
 * resume hook can pay out the time away. These lock in the arithmetic that hook
 * depends on.
 */
describe('background → resume', () => {
  // Node has no localStorage, and saveToStorage no-ops without one — but the
  // `lastSaved` stamp it writes is exactly what the resume path measures from.
  function installStorage() {
    const store = new Map<string, string>();
    (globalThis as Record<string, unknown>).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
  }

  afterEach(() => {
    delete (globalThis as Record<string, unknown>).localStorage;
  });

  it('credits the whole suspended span, measured from the hide-time save', () => {
    installStorage();
    const s = producing(0);
    const pps = powerPerSec(s);
    saveToStorage(s, 5_000); // visibilitychange:hidden, 5s into the session
    const summary = creditOffline(s, 5_000 + HOUR_MS)!; // ...an hour later, resumed
    expect(summary.seconds).toBe(3600);
    expect(summary.powerGained).toBeCloseTo(pps * 3600);
  });

  it('a second resume with no gap pays nothing (no farming the app switcher)', () => {
    installStorage();
    const s = producing(0);
    saveToStorage(s, 5_000);
    const first = creditOffline(s, 5_000 + HOUR_MS)!;
    const banked = s.credits;
    expect(creditOffline(s, 5_000 + HOUR_MS)).toBeNull();
    expect(s.credits).toBe(banked);
    expect(first.creditsGained).toBeGreaterThan(0);
  });

  it('short app-switches are credited but stay below the modal threshold', () => {
    installStorage();
    const s = producing(0);
    saveToStorage(s, 0);
    // 45s away: past OFFLINE_MIN_SECONDS so it pays, under
    // RESUME_SUMMARY_SECONDS so the store shows a toast, not a full screen.
    const summary = creditOffline(s, 45_000)!;
    expect(summary.seconds).toBe(45);
    expect(summary.creditsGained).toBeGreaterThan(0);
    expect(summary.seconds).toBeLessThan(CONFIG.RESUME_SUMMARY_SECONDS);
  });

  it('a real absence clears the modal threshold, so the ad placement shows', () => {
    installStorage();
    const s = producing(0);
    saveToStorage(s, 0);
    const summary = creditOffline(s, HOUR_MS)!;
    expect(summary.seconds).toBeGreaterThanOrEqual(CONFIG.RESUME_SUMMARY_SECONDS);
    expect(summary.creditsGained).toBeGreaterThan(0);
  });
});
