import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/content/config';
import { SOCIALS } from '../src/content/monetization';
import { adSlotLeft, canUseAdSlot, currencyAdAmount, spendAdSlot, tickAdOffers } from '../src/engine/adOffers';
import { claimSocial } from '../src/engine/socials';
import { createInitialState } from '../src/engine/state';
import { hydrate, serialize, validateSave } from '../src/store/save';
import type { GameState } from '../src/engine/types';

function city(): GameState {
  const s = createInitialState(0);
  for (const src of Object.values(s.sources)) src.owned = 25;
  return s;
}
const reload = (s: GameState) => hydrate(validateSave(JSON.parse(JSON.stringify(serialize(s)))));

describe('videos with a daily allowance', () => {
  it('allow three a day with a wait between, and reset the next day', () => {
    const s = city();
    for (let i = 0; i < CONFIG.AD_SLOTS.currency.limit; i++) {
      expect(spendAdSlot(s, 'currency', 'mon')).toBe(true);
      expect(spendAdSlot(s, 'currency', 'mon')).toBe(false); // still waiting
      tickAdOffers(s, CONFIG.AD_SLOTS.currency.wait, () => 0);
    }
    expect(adSlotLeft(s, 'currency', 'mon')).toBe(0);
    expect(canUseAdSlot(s, 'currency', 'mon')).toBe(false);
    expect(adSlotLeft(s, 'launch', 'mon')).toBe(CONFIG.AD_SLOTS.launch.limit);
    expect(spendAdSlot(s, 'currency', 'tue')).toBe(true);
  });

  it('survive a reload, and older saves start with a full allowance', () => {
    const s = city();
    spendAdSlot(s, 'currency', 'mon');
    expect(reload(s).ads.slots).toEqual(s.ads.slots);
    const old = serialize(s);
    delete old.ads!.slots;
    delete old.socials;
    expect(canUseAdSlot(hydrate(old), 'currency')).toBe(true);
  });

  it('are always worth taking for Credits', () => {
    expect(currencyAdAmount(createInitialState(0), 'credits')).toBeGreaterThan(0);
  });
});

describe('social gifts', () => {
  it('pay once each, for good', () => {
    const s = city();
    const { launches } = s.crew;
    expect(claimSocial(s, SOCIALS[0].id)).toBeGreaterThan(0);
    expect(claimSocial(reload(s), SOCIALS[0].id)).toBe(0);
    expect(claimSocial(s, 'myspace')).toBe(0);
    expect(s.crew.launches).toBe(launches + CONFIG.SOCIAL_LAUNCHES);
  });
});
