import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The ad SDK can fail to answer at all. Before these limits, one unanswered
 * call left the away summary on "Loading…" with both buttons dead, and every
 * other ad button in the game dead with it, until the app was killed.
 *
 * The plugin here is a fake: nothing in this file can request a real ad.
 */
const never = () => new Promise<never>(() => {});
const listeners = new Map<string, Set<() => void>>();
const emit = (event: string) => listeners.get(event)?.forEach((cb) => cb());

const allowed = { status: 'NOT_REQUIRED', canRequestAds: true };
const plugin = {
  initialize: vi.fn(async () => {}),
  requestConsentInfo: vi.fn((): Promise<unknown> => Promise.resolve(allowed)),
  prepareRewardVideoAd: vi.fn((): Promise<unknown> => Promise.resolve({})),
  showRewardVideoAd: vi.fn((): Promise<unknown> => never()),
  addListener: vi.fn(async (event: string, cb: () => void) => {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event)!.add(cb);
    return { remove: async () => void listeners.get(event)!.delete(cb) };
  }),
};

vi.mock('../src/platform/native', () => ({
  isNative: () => true,
  platformName: () => 'ios',
  nativePlugin: (name: string) => (name === 'AdMob' ? plugin : null),
}));

beforeEach(() => {
  vi.resetModules(); // consent and "one ad at a time" are remembered per launch
  vi.useFakeTimers();
  listeners.clear();
  for (const f of Object.values(plugin)) f.mockClear();
  plugin.requestConsentInfo.mockImplementation(() => Promise.resolve(allowed));
  plugin.prepareRewardVideoAd.mockImplementation(() => Promise.resolve({}));
});
afterEach(() => vi.useRealTimers());

/** What a promise has settled to, or 'waiting'. */
async function after<T>(ms: number, p: Promise<T>): Promise<T | 'waiting'> {
  let got: T | 'waiting' = 'waiting';
  void p.then((v) => (got = v));
  await vi.advanceTimersByTimeAsync(ms);
  return got;
}

describe('an ad SDK that never answers', () => {
  it('gives up on a load, and grants', async () => {
    plugin.prepareRewardVideoAd.mockImplementation(never);
    const { showRewardedAd } = await import('../src/platform/ads');
    const p = showRewardedAd();
    expect(await after(10_000, p)).toBe('waiting'); // a slow network still gets its chance
    expect(await after(15_000, p)).toBe('unavailable');
    expect(plugin.showRewardVideoAd).not.toHaveBeenCalled();
  });

  it('stops retrying once it has given up', async () => {
    plugin.prepareRewardVideoAd.mockImplementation(
      () => new Promise((_, reject) => setTimeout(() => reject(new Error('Loading failed')), 12_000)),
    );
    const { showRewardedAd } = await import('../src/platform/ads');
    expect(await after(25_000, showRewardedAd())).toBe('unavailable');
    const tries = plugin.prepareRewardVideoAd.mock.calls.length;
    await vi.advanceTimersByTimeAsync(120_000);
    expect(plugin.prepareRewardVideoAd).toHaveBeenCalledTimes(tries);
  });

  it('never presents an ad that loads after we stopped waiting', async () => {
    plugin.prepareRewardVideoAd.mockImplementation(() => new Promise((ok) => setTimeout(() => ok({}), 40_000)));
    const { showRewardedAd } = await import('../src/platform/ads');
    expect(await after(25_000, showRewardedAd())).toBe('unavailable');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(plugin.showRewardVideoAd).not.toHaveBeenCalled();
  });

  it('settles a silent consent check on the conservative fallback', async () => {
    plugin.requestConsentInfo.mockImplementation(never);
    const { gatherAdConsent, fallbackConsent } = await import('../src/platform/ads');
    const info = await after(10_000, gatherAdConsent(false));
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(info).toEqual(fallbackConsent(null, tz));
  });
});

describe('the away summary', () => {
  const away = { seconds: 3600, powerGained: 10, projectGained: 0, creditsGained: 500, rpGained: 0 };

  async function summary() {
    const { game, useGame } = await import('../src/store/gameStore');
    game.credits = 1000; // the away earnings are already in here
    useGame.setState({ offline: away });
    return { game, useGame, claim: useGame.getState().actions.claimOfflineDouble() };
  }

  it('lets go, pays the bonus once, and leaves the next ad usable when loading hangs', async () => {
    plugin.prepareRewardVideoAd.mockImplementation(never);
    const { game, useGame, claim } = await summary();
    await after(25_000, claim);
    expect(useGame.getState().offline).toBeNull();
    expect(game.credits).toBe(1500);

    const loads = plugin.prepareRewardVideoAd.mock.calls.length;
    void useGame.getState().actions.watchAdForBoost('power');
    await vi.advanceTimersByTimeAsync(0);
    expect(plugin.prepareRewardVideoAd.mock.calls.length).toBe(loads + 1);
  });

  it('keeps what was earned, and only that, when the ad is closed early', async () => {
    const { game, useGame, claim } = await summary();
    await vi.advanceTimersByTimeAsync(0);
    emit('onRewardedVideoAdShowed');
    emit('onRewardedVideoAdDismissed');
    await claim;
    expect(useGame.getState().offline).toBeNull();
    expect(game.credits).toBe(1000);
    expect(game.patron.ads).toBe(0);
  });

  it('pays once for an ad that fails to show, without counting it for the Patron', async () => {
    const { game, claim } = await summary();
    await vi.advanceTimersByTimeAsync(0);
    emit('onRewardedVideoAdFailedToShow');
    emit('onRewardedVideoAdReward'); // a late duplicate must not pay again
    await claim;
    expect(game.credits).toBe(1500);
    expect(game.patron.ads).toBe(0);
  });
});

/** Every other spot that plays a video, with the state that makes it available. */
describe.each(['boost', 'offer', 'daily', 'storm', 'crew', 'currency', 'launch'] as const)('the %s video', (spot) => {
  async function ready() {
    const { game, useGame, publishDisplay } = await import('../src/store/gameStore');
    const { isUnlocked } = await import('../src/engine/unlocks');
    Object.values(game.sources)[0].owned = 40;
    game.stats.strikes = 1;
    game.stats.lifetimePower = game.runPower = 1e5;
    game.megaproject.stagesAuthorized = 1;
    expect(isUnlocked(game, 'board')).toBe(true); // the crew needs a Wonder to work on
    publishDisplay(); // quests this state already meets pay now, not mid-measurement
    if (spot === 'offer') Object.assign(game.ads, { offer: 'credits', offerLeft: 60 });
    const a = useGame.getState().actions;
    const watch = { boost: () => a.watchAdForBoost('power'), offer: a.acceptAdOffer, daily: a.watchForDaily, storm: a.watchForStorm, crew: a.watchForCrew, currency: () => a.watchForCurrency('credits'), launch: a.watchForLaunch }[spot];
    // Everything a video can pay into, as one string.
    const held = () => JSON.stringify([game.credits, game.rp, game.boosts, game.dispatch, game.daily, game.megaproject.committed, game.crew.launches]);
    return { watch, held };
  }

  it('pays nothing when closed early, and works again afterwards', async () => {
    const { watch, held } = await ready();
    const before = held();
    const p = watch();
    await vi.advanceTimersByTimeAsync(0);
    emit('onRewardedVideoAdShowed');
    emit('onRewardedVideoAdDismissed');
    await p;
    expect(held()).toBe(before);
    if (spot === 'offer') return; // an offer is a one-off by design: declined is gone
    const again = watch();
    await vi.advanceTimersByTimeAsync(0);
    emit('onRewardedVideoAdReward');
    await again;
    expect(held()).not.toBe(before);
  });

  it('pays anyway when no ad ever loads', async () => {
    plugin.prepareRewardVideoAd.mockImplementation(never);
    const { watch, held } = await ready();
    const before = held();
    const p = watch();
    await after(19_000, Promise.resolve(p));
    expect(held()).toBe(before);
    await vi.advanceTimersByTimeAsync(2_000);
    await p;
    expect(held()).not.toBe(before);
  });
});
