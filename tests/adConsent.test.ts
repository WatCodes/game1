import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConsentInfo } from '../src/platform/ads';

/**
 * EU ad consent (Codex audit #03). The ad module keeps module-level state, so
 * each test loads a fresh copy with a fresh fake plugin behind `nativePlugin`.
 */
let plugin: ReturnType<typeof fakePlugin>;

vi.mock('../src/platform/native', () => ({
  isNative: () => true,
  platformName: () => 'ios',
  nativePlugin: () => plugin,
}));

function fakePlugin(info: ConsentInfo, afterForm?: ConsentInfo) {
  return {
    initialize: vi.fn(async () => {}),
    prepareRewardVideoAd: vi.fn(async () => ({})),
    showRewardVideoAd: vi.fn(async () => ({ type: 'x', amount: 1 })),
    addListener: vi.fn(async () => ({ remove: async () => {} })),
    requestConsentInfo: vi.fn(async () => info),
    showConsentForm: vi.fn(async () => afterForm ?? info),
    showPrivacyOptionsForm: vi.fn(async () => {}),
  };
}

const load = async () => {
  vi.resetModules();
  return import('../src/platform/ads');
};

const notRequired: ConsentInfo = { status: 'NOT_REQUIRED', canRequestAds: true };
const required: ConsentInfo = {
  status: 'REQUIRED',
  isConsentFormAvailable: true,
  canRequestAds: false,
  privacyOptionsRequirementStatus: 'REQUIRED',
};

describe('ad consent', () => {
  beforeEach(() => {
    plugin = fakePlugin(notRequired);
  });

  it('outside regulated regions: no form, and the SDK starts', async () => {
    const ads = await load();
    await ads.gatherAdConsent(true);
    expect(plugin.showConsentForm).not.toHaveBeenCalled();
    expect(plugin.initialize).toHaveBeenCalledTimes(1);
  });

  it('never shows the form from the launch check — only after the intro', async () => {
    plugin = fakePlugin(required);
    const ads = await load();
    await ads.gatherAdConsent(false);
    expect(plugin.showConsentForm).not.toHaveBeenCalled();
    expect(plugin.initialize).not.toHaveBeenCalled();
  });

  it('asks when required, and starts ads once the player agrees', async () => {
    plugin = fakePlugin(required, { ...required, status: 'OBTAINED', canRequestAds: true });
    const ads = await load();
    await ads.gatherAdConsent(true);
    expect(plugin.showConsentForm).toHaveBeenCalledTimes(1);
    expect(plugin.initialize).toHaveBeenCalledTimes(1);
    expect(ads.privacyChoicesAvailable()).toBe(true);
  });

  it('requests no ad without consent, and still grants the bonus', async () => {
    plugin = fakePlugin(required); // the form was declined or never shown
    const ads = await load();
    const result = await ads.showRewardedAd();
    expect(result).toBe('unavailable');
    expect(ads.shouldGrantReward(result)).toBe(true);
    expect(plugin.prepareRewardVideoAd).not.toHaveBeenCalled();
    expect(plugin.initialize).not.toHaveBeenCalled();
  });

  it('requests no ad when consent cannot be read (offline)', async () => {
    plugin.requestConsentInfo.mockRejectedValue(new Error('offline'));
    const ads = await load();
    expect(await ads.showRewardedAd()).toBe('unavailable');
    expect(plugin.prepareRewardVideoAd).not.toHaveBeenCalled();
  });
});
