import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AD_SHOW_TIMEOUT_MS, AD_WATCH_TIMEOUT_MS, presentRewardedAd, shouldGrantReward } from '../src/platform/ads';
import { ADS, TEST_AD_UNITS } from '../src/content/monetization';

describe('reward policy', () => {
  it('grants when the ad was actually watched', () => {
    expect(shouldGrantReward('rewarded')).toBe(true);
  });

  it('grants when ads cannot run at all', () => {
    // Web/PWA, plugin missing, no fill, offline. A player on the browser build
    // must never be worse off than one on native — that would punish them for
    // something entirely outside their control.
    expect(shouldGrantReward('unavailable')).toBe(true);
  });

  it('withholds only on an explicit early dismissal', () => {
    expect(shouldGrantReward('dismissed')).toBe(false);
  });
});

describe('test-unit guard', () => {
  it('lists both of Google’s public rewarded sample units', () => {
    // The Android id is still a placeholder, so this list is what stops it from
    // being served as live inventory if `testing` is flipped and it's forgotten.
    expect(TEST_AD_UNITS).toContain('ca-app-pub-3940256099942544/5224354917');
    expect(TEST_AD_UNITS).toContain('ca-app-pub-3940256099942544/1712485313');
  });

  it('ships real, correctly-shaped units on both platforms', () => {
    for (const unit of [ADS.rewardedIos, ADS.rewardedAndroid]) {
      expect(TEST_AD_UNITS).not.toContain(unit);
      // Unit ids use "/", App ids use "~" — pasting the wrong one is the single
      // easiest mistake here, and it fails silently at runtime.
      expect(unit).toMatch(/^ca-app-pub-\d+\/\d+$/);
    }
    // Both units must belong to the same publisher account.
    const pub = (id: string) => id.split('/')[0];
    expect(pub(ADS.rewardedAndroid)).toBe(pub(ADS.rewardedIos));
  });

  it('ships with testing mode off — this is the submission build', () => {
    /**
     * This assertion used to be `true`, and failing on the flip was its whole
     * job: it fired once, at the exact commit that archives for submission,
     * after TestFlight had verified the flow. That has now happened.
     *
     * Inverted rather than deleted, because the guard is still worth having in
     * the other direction. Going back to `true` on a shipped build sends *test*
     * traffic to the live ad network, which is a policy violation that can
     * suspend the AdMob account — and `TEST_AD_UNITS` above cannot catch it,
     * since that list only guards the unit ids, not the flag.
     *
     * If you are here because this test failed, you probably set `testing` back
     * to `true` to develop against test ads. That is correct locally and must
     * not reach a release build.
     */
    expect(ADS.testing).toBe(false);
  });
});

/**
 * A stand-in for the native AdMob plugin that behaves like the real iOS one:
 * `showRewardVideoAd` resolves only when a reward is earned, and everything
 * else arrives as an event. Codex audit #01: awaiting that promise alone left
 * a player who closed the ad early stuck behind disabled buttons.
 */
function fakeAdMob() {
  const listeners = new Map<string, Set<(d: unknown) => void>>();
  let earn: (r: { type: string; amount: number }) => void = () => {};
  let failShow: (e: Error) => void = () => {};
  const plugin = {
    initialize: async () => {},
    prepareRewardVideoAd: async () => ({}),
    showRewardVideoAd: vi.fn(
      () =>
        new Promise<{ type: string; amount: number }>((res, rej) => {
          earn = res;
          failShow = rej;
        }),
    ),
    addListener: vi.fn(async (event: string, cb: (d: unknown) => void) => {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(cb);
      return { remove: async () => void listeners.get(event)!.delete(cb) };
    }),
  };
  const emit = (event: string) => listeners.get(event)?.forEach((cb) => cb({}));
  const listenerCount = () => [...listeners.values()].reduce((n, s) => n + s.size, 0);
  return { plugin, emit, listenerCount, earn: () => earn({ type: 'coins', amount: 1 }), failShow: () => failShow(new Error('nope')) };
}

// Drain pending promise callbacks. Not a timer: the timers here are faked.
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

describe('presenting a rewarded ad', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
  afterEach(() => vi.useRealTimers());

  async function start() {
    const f = fakeAdMob();
    const p = presentRewardedAd(f.plugin);
    await vi.waitFor(() => expect(f.plugin.showRewardVideoAd).toHaveBeenCalled());
    return { f, p };
  }

  it('grants when the ad is watched to the end', async () => {
    const { f, p } = await start();
    f.emit('onRewardedVideoAdShowed');
    f.earn();
    await expect(p).resolves.toBe('rewarded');
  });

  it('settles as dismissed when closed early — the case that froze the summary', async () => {
    const { f, p } = await start();
    f.emit('onRewardedVideoAdShowed');
    f.emit('onRewardedVideoAdDismissed');
    await expect(p).resolves.toBe('dismissed');
  });

  it('treats a failure to present as unavailable, so the bonus still lands', async () => {
    const { f, p } = await start();
    f.emit('onRewardedVideoAdFailedToShow');
    await expect(p).resolves.toBe('unavailable');
  });

  it('gives up waiting if the ad never appears', async () => {
    const { p } = await start();
    vi.advanceTimersByTime(AD_SHOW_TIMEOUT_MS + 1);
    await expect(p).resolves.toBe('unavailable');
  });

  it('releases the player if a callback is lost mid-ad', async () => {
    const { f, p } = await start();
    f.emit('onRewardedVideoAdShowed');
    vi.advanceTimersByTime(AD_SHOW_TIMEOUT_MS + 1);
    let done = false;
    void p.then(() => (done = true));
    await flush();
    expect(done).toBe(false); // still watching: the short timer was replaced
    vi.advanceTimersByTime(AD_WATCH_TIMEOUT_MS + 1);
    await expect(p).resolves.toBe('unavailable');
  });

  it('settles once: a reward followed by a dismissal is still a reward', async () => {
    const { f, p } = await start();
    f.emit('onRewardedVideoAdReward');
    f.emit('onRewardedVideoAdDismissed');
    f.earn();
    await expect(p).resolves.toBe('rewarded');
  });

  it('removes its listeners afterwards, so a late event cannot grant twice', async () => {
    const { f, p } = await start();
    f.emit('onRewardedVideoAdDismissed');
    await p;
    await flush();
    expect(f.listenerCount()).toBe(0);
  });
});
