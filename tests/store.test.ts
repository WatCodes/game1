import { describe, expect, it, vi } from 'vitest';
import { CONFIG } from '../src/content/config';
import { PACKS, SOCIALS } from '../src/content/monetization';
import { adSlotLeft, canUseAdSlot, currencyAdAmount, spendAdSlot, tickAdOffers } from '../src/engine/adOffers';
import { chargeReserve, maxChargeWatts } from '../src/engine/arbitrage';
import { buyLaunch, launchPrice } from '../src/engine/crew';
import { claimSocial, deliverPack, earnedCredits, packAmount, quotePack, settlePaid } from '../src/engine/store';
import { createInitialState } from '../src/engine/state';
import { buy } from '../src/engine/economy';
import { readFailure, settleTransaction, type PurchasesPlugin } from '../src/platform/purchases';
import { hydrate, serialize, validateSave } from '../src/store/save';
import type { GameState } from '../src/engine/types';

const [small, , large] = PACKS;
const scrolls = PACKS.find((p) => p.pays === 'research')!;

/** A running Athens with the crew and the Market open. */
function city(): GameState {
  const s = createInitialState(0);
  for (const src of Object.values(s.sources)) src.owned = 25;
  s.stats.lifetimePower = 1e9;
  s.runPower = 1e9;
  s.credits = 0;
  return s;
}
const reload = (s: GameState) => hydrate(validateSave(JSON.parse(JSON.stringify(serialize(s)))));

describe('packs', () => {
  it('have unique ids and always pay something, even at a fresh start', () => {
    expect(new Set(PACKS.map((p) => p.id)).size).toBe(PACKS.length);
    for (const p of PACKS) expect(packAmount(createInitialState(0), p)).toBeGreaterThan(0);
  });

  it('pay out once per transaction, across a reload', () => {
    const s = city();
    const first = deliverPack(s, small.id, 't1');
    expect(first?.amount).toBe(s.credits);
    expect(deliverPack(s, small.id, 't1')).toBeNull();
    const back = reload(s);
    expect(deliverPack(back, small.id, 't1')).toBeNull();
    expect(back.credits).toBe(s.credits);
    expect(deliverPack(back, small.id, 't2')).not.toBeNull();
  });

  it('never pay less than the button said, even after a reload', () => {
    const s = city();
    quotePack(s, large);
    const promised = s.store.quotes[large.id];
    const back = reload(s);
    for (const src of Object.values(back.sources)) src.owned = 0;
    expect(deliverPack(back, large.id, 't')?.amount).toBe(promised);
  });

  it('ignore products this build does not sell, and add no run power or KP', () => {
    const s = city();
    const { runPower, kp } = s;
    expect(deliverPack(s, 'electriccats.unknown', 't')).toBeNull();
    deliverPack(s, scrolls.id, 't');
    expect(s.rp).toBeGreaterThan(0);
    expect(s.store.paid).toBe(0);
    expect([s.runPower, s.kp]).toEqual([runPower, kp]);
  });
});

describe('bought Credits', () => {
  it('cannot buy a Catapult launch, but earned ones beside them can', () => {
    const s = city();
    deliverPack(s, large.id, 't');
    const price = launchPrice(1);
    expect(s.credits).toBeGreaterThan(price);
    expect(buyLaunch(s, 1)).toBe(false);
    s.credits += price;
    expect(buyLaunch(s, 1)).toBe(true);
    expect(buyLaunch(s, 1)).toBe(false);
  });

  it('cannot be traded on the Market', () => {
    const s = city();
    deliverPack(s, large.id, 't');
    expect(maxChargeWatts(s)).toBe(0);
    expect(chargeReserve(s, 1)).toBe(false);
  });

  it('build generators, and are spent after earned ones', () => {
    const s = city();
    s.credits = 100;
    deliverPack(s, large.id, 't');
    const bought = s.store.paid;
    s.credits -= 60;
    settlePaid(s);
    expect([s.store.paid, earnedCredits(s)]).toEqual([bought, 40]);
    s.credits -= 140;
    settlePaid(s);
    expect([s.store.paid, earnedCredits(s)]).toEqual([bought - 100, 0]);
    expect(buy(s, Object.keys(s.sources)[0], 1)).toBeTruthy();
  });

  it('cannot be laundered by a tampered save claiming more than the balance', () => {
    const save = serialize(city());
    save.store = { paid: 1e9, delivered: ['x'], quotes: { nope: 5 } };
    const s = hydrate(save);
    expect(s.store).toEqual({ paid: 0, delivered: ['x'], quotes: {} });
  });
});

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
    delete old.store;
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

describe('settling with the store', () => {
  const plugin = () => ({ finishTransaction: vi.fn(async () => {}), consumePurchase: vi.fn(async () => {}) });
  const as = (p: ReturnType<typeof plugin>) => p as unknown as PurchasesPlugin;
  const t = { transactionId: 'a', productIdentifier: small.id };

  it('finishes only after the game has paid out and saved', async () => {
    const p = plugin();
    expect(await settleTransaction(as(p), t, () => false, false)).toBe(false);
    expect(p.finishTransaction).not.toHaveBeenCalled();
    expect(await settleTransaction(as(p), t, () => true, false)).toBe(true);
    expect(p.finishTransaction).toHaveBeenCalledWith({ transactionId: 'a' });
  });

  it('finishes a refund without paying it out', async () => {
    const p = plugin();
    const deliver = vi.fn(() => true);
    await settleTransaction(as(p), { ...t, revocationDate: '2026-01-01' }, deliver, false);
    expect(deliver).not.toHaveBeenCalled();
    expect(p.finishTransaction).toHaveBeenCalled();
  });

  it('on Android consumes what is paid for and leaves what is pending', async () => {
    const p = plugin();
    const deliver = vi.fn(() => true);
    await settleTransaction(as(p), { ...t, purchaseToken: 'k', purchaseState: '2' }, deliver, true);
    expect(deliver).not.toHaveBeenCalled();
    await settleTransaction(as(p), { ...t, purchaseToken: 'k', purchaseState: '1' }, deliver, true);
    expect(deliver).toHaveBeenCalledWith(small.id, 'k');
    expect(p.consumePurchase).toHaveBeenCalledWith({ purchaseToken: 'k' });
  });

  it('tells a cancel and a pending approval from a failure', () => {
    expect(readFailure(new Error('User cancelled'))).toBe('cancelled');
    expect(readFailure({ code: 'USER_CANCELED', message: '' })).toBe('cancelled');
    expect(readFailure(new Error('Transaction pending'))).toBe('pending');
    expect(readFailure(new Error('Cannot connect'))).toBe('failed');
  });
});
