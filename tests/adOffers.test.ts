import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/engine/state';
import {
  acceptOffer,
  callStorm,
  canCallStorm,
  crewWork,
  hireCrew,
  offerSpark,
  canWatchForBoost,
  claimOffer,
  clearOffer,
  grantAdBoost,
  grantOffer,
  offerAmount,
  tickAdOffers,
} from '../src/engine/adOffers';
import { hydrate, serialize, validateSave } from '../src/store/save';
import { powerPerSec } from '../src/engine/economy';
import { gridPrice } from '../src/engine/market';
import { researchModifiers, researchRate } from '../src/engine/research';
import { claimDaily, dailyPayout } from '../src/engine/shop';
import { ascend, ascendBonus, grantAscendBonus } from '../src/engine/ascension';
import { authorizedBoundary, effectiveCost } from '../src/engine/megaproject';
import { leaderboardScores } from '../src/engine/leaderboards';
import { fireDispatch, fullSaleRate } from '../src/engine/economy';
import { CONFIG } from '../src/content/config';
import type { GameState } from '../src/engine/types';

/** A state with the offer clock already expired, so one surfaces on the next tick. */
function ready(): GameState {
  const s = createInitialState(0);
  s.ads.nextOfferIn = 0;
  return s;
}

/** `n` of every generator in the age, on a grid that can carry them. */
function city(tier: number, n: number): GameState {
  const s = createInitialState(0);
  const save = serialize(s);
  save.tier = tier;
  const t = hydrate(validateSave(JSON.parse(JSON.stringify(save))));
  for (const src of Object.values(t.sources)) src.owned = n;
  t.grid = { vLevel: 200, aLevel: 200, rLevel: 200 };
  return t;
}

describe('ad-funded boosts', () => {
  it('starts available and pays the same boost the shop sells', () => {
    const s = createInitialState(0);
    expect(canWatchForBoost(s)).toBe(true);
    expect(grantAdBoost(s, 'power')).toBe(true);
    expect(s.boosts.powerLeft).toBe(CONFIG.BOOST_SECONDS);
    expect(s.credits).toBe(CONFIG.STARTING_CREDITS); // free — an ad replaces the price
  });

  it('cannot be stacked by tapping twice', () => {
    // A double-tap, or a replayed reward callback, must not compound.
    const s = createInitialState(0);
    expect(grantAdBoost(s, 'rp')).toBe(true);
    expect(grantAdBoost(s, 'rp')).toBe(false);
    expect(s.boosts.rpLeft).toBe(CONFIG.BOOST_SECONDS);
  });

  it('comes back after the cooldown elapses', () => {
    const s = createInitialState(0);
    grantAdBoost(s, 'power');
    expect(canWatchForBoost(s)).toBe(false);
    tickAdOffers(s, CONFIG.AD_BOOST_COOLDOWN_SECONDS);
    expect(canWatchForBoost(s)).toBe(true);
  });
});

describe('the standing offer', () => {
  it('does not greet a brand-new player', () => {
    // Meeting an ad prompt before meeting the game is the wrong first beat.
    const s = createInitialState(0);
    expect(s.ads.offer).toBeNull();
    expect(s.ads.nextOfferIn).toBeGreaterThan(0);
  });

  it('surfaces once the gap elapses', () => {
    const s = ready();
    tickAdOffers(s, 1, () => 0.1);
    expect(s.ads.offer).toBe('power');
    expect(s.ads.offerLeft).toBe(CONFIG.AD_OFFER_LIFETIME_SECONDS);
  });

  it('withdraws itself when ignored rather than nagging', () => {
    const s = ready();
    tickAdOffers(s, 1, () => 0.1);
    tickAdOffers(s, CONFIG.AD_OFFER_LIFETIME_SECONDS);
    expect(s.ads.offer).toBeNull();
    expect(s.ads.nextOfferIn).toBeGreaterThan(0);
  });

  it('never offers a boost while boosts are on cooldown, only a crate', () => {
    // An offer the player can see but not take is worse than no offer.
    for (const roll of [0, 0.3, 0.6, 0.999]) {
      const s = ready();
      grantAdBoost(s, 'power'); // starts the cooldown
      tickAdOffers(s, 1, () => roll);
      expect(['credits', 'research']).toContain(s.ads.offer);
    }
  });

  it('pays out when accepted, and starts the cooldown', () => {
    const s = ready();
    tickAdOffers(s, 1, () => 0.9); // the top of the roll → rp
    expect(s.ads.offer).toBe('rp');
    expect(acceptOffer(s)).toBe('rp');
    expect(s.boosts.rpLeft).toBe(CONFIG.BOOST_SECONDS);
    expect(s.ads.offer).toBeNull();
    expect(canWatchForBoost(s)).toBe(false);
  });

  it('costs nothing to dismiss', () => {
    const s = ready();
    tickAdOffers(s, 1, () => 0.1);
    const credits = s.credits;
    clearOffer(s);
    expect(s.ads.offer).toBeNull();
    expect(s.credits).toBe(credits);
    expect(canWatchForBoost(s)).toBe(true); // refusing costs no cooldown either
  });

  it('accepting nothing returns null rather than paying out', () => {
    const s = createInitialState(0);
    expect(acceptOffer(s)).toBeNull();
    expect(s.boosts.powerLeft).toBe(0);
    expect(s.boosts.rpLeft).toBe(0);
  });
});

describe('crates', () => {
  it('are worth the same share of any player: ten minutes of their own output', () => {
    for (const tier of [0, 2, 5, 7]) {
      const s = city(tier, 30);
      const perSec = powerPerSec(s) * gridPrice(s) * researchModifiers(s).creditMult;
      expect(offerAmount(s, 'credits') / perSec).toBeCloseTo(CONFIG.AD_CRATE_SECONDS, 0);
      expect(offerAmount(s, 'research')).toBe(Math.ceil(researchRate(s) * CONFIG.AD_CRATE_SECONDS));
    }
    expect(offerAmount(city(3, 30), 'credits')).toBeGreaterThan(offerAmount(city(1, 30), 'credits') * 1e3);
  });

  it('still hold something the moment after an ascension, with nothing built', () => {
    const s = city(4, 0);
    const first = Object.values(s.sources)[0];
    expect(offerAmount(s, 'credits')).toBe(Math.ceil(first.baseCost * CONFIG.AD_CRATE_FLOOR_UNITS));
  });

  it('pay what the card said, even if the price moves during the ad', () => {
    const s = city(1, 30);
    s.ads.offer = 'credits';
    const said = offerAmount(s, 'credits');
    const before = s.credits;
    const kind = claimOffer(s)!;
    s.market.index = CONFIG.INDEX_MIN;
    grantOffer(s, kind, said);
    expect(s.credits - before).toBe(said);
  });

  it('never buy Kardashev Points, or use up the boost', () => {
    const s = city(1, 30);
    const { runPower } = s;
    const lifetime = s.stats.lifetimePower;
    grantOffer(s, 'credits');
    grantOffer(s, 'research');
    expect(s.runPower).toBe(runPower);
    expect(s.stats.lifetimePower).toBe(lifetime);
    expect(canWatchForBoost(s)).toBe(true);
  });

  it('are not offered as Research once the Lab is finished', () => {
    const s = ready();
    for (const n of Object.values(s.research)) if (n.tier <= s.tier) n.purchased = true;
    for (const roll of [0, 0.5, 0.999]) {
      s.ads.offer = null;
      s.ads.nextOfferIn = 0;
      tickAdOffers(s, 1, () => roll);
      expect(['power', 'credits']).toContain(s.ads.offer);
    }
  });
});

describe('save compatibility', () => {
  it('loads a pre-1.0.1 save that has no ads field at all', () => {
    /**
     * The case that matters most: the app is live, so every existing player's
     * save predates this field. Losing those saves to a validator that suddenly
     * demands `ads` would be far worse than shipping no ad placements at all.
     */
    const s = createInitialState(0);
    const raw = JSON.parse(JSON.stringify(serialize(s))) as Record<string, unknown>;
    delete raw.ads;
    const loaded = hydrate(validateSave(raw));
    expect(loaded.ads.offer).toBeNull();
    expect(loaded.ads.boostCooldown).toBe(0);
    expect(loaded.ads.nextOfferIn).toBeGreaterThan(0);
  });

  it('round-trips the cooldown so it cannot be reset by relaunching', () => {
    const s = createInitialState(0);
    grantAdBoost(s, 'power');
    const loaded = hydrate(validateSave(JSON.parse(JSON.stringify(serialize(s)))));
    expect(loaded.ads.boostCooldown).toBeCloseTo(CONFIG.AD_BOOST_COOLDOWN_SECONDS);
    expect(canWatchForBoost(loaded)).toBe(false);
  });

  it('never restores a stale offer from disk', () => {
    // An offer revived from a save written hours ago would ambush the player on
    // return — the interruption the store listing promises does not happen.
    const s = ready();
    tickAdOffers(s, 1, () => 0.1);
    expect(s.ads.offer).not.toBeNull();
    const loaded = hydrate(validateSave(JSON.parse(JSON.stringify(serialize(s)))));
    expect(loaded.ads.offer).toBeNull();
  });
});

describe('one cooldown across every placement (Codex #21)', () => {
  it('an Agora claim withdraws a visible offer, so it cannot grant a second boost', () => {
    const s = createInitialState(0);
    s.ads.offer = 'power';
    s.ads.offerLeft = 60;
    expect(grantAdBoost(s, 'rp')).toBe(true);
    expect(s.ads.offer).toBeNull();
    expect(claimOffer(s)).toBeNull();
    expect(s.boosts.powerLeft).toBe(0);
    expect(s.ads.boostCooldown).toBe(CONFIG.AD_BOOST_COOLDOWN_SECONDS);
  });

  it('a claimed offer still pays if it would have expired during the ad', () => {
    const s = createInitialState(0);
    s.ads.offer = 'rp';
    s.ads.offerLeft = 0.1;
    const kind = claimOffer(s)!;
    tickAdOffers(s, 5, () => 0.5); // the ad plays; the old offer would have lapsed
    grantOffer(s, kind);
    expect(s.boosts.rpLeft).toBe(CONFIG.BOOST_SECONDS);
  });
});

describe('ads that live where they are used', () => {
  it('a golden mouse pays its prize again, up to the full multiple', () => {
    const s = city(1, 30);
    offerSpark(s, 1000);
    expect(s.ads.offer).toBe('spark');
    const before = s.credits;
    expect(acceptOffer(s)).toBe('spark');
    expect(s.credits - before).toBe(1000 * (CONFIG.AD_SPARK_MULT - 1));
    offerSpark(s, 1000);
    const said = offerAmount(s, 'spark');
    expect(said).toBe(1000 * (CONFIG.AD_SPARK_MULT - 1));
    offerSpark(s, 0); // nothing caught, nothing offered in its place
    expect(offerAmount(s, 'spark')).toBe(said);
  });

  it('the daily tribute keeps up with the player, and doubles for a video', () => {
    const s = city(3, 30);
    const day1 = dailyPayout(s, 1);
    expect(day1 / fullSaleRate(s)).toBeCloseTo(CONFIG.DAILY_REWARDS[0] * CONFIG.DAILY_SECONDS_PER_POINT, 0);
    const before = s.credits;
    expect(claimDaily(s, 1e12, CONFIG.AD_DAILY_MULT)).toBe(day1 * 2);
    expect(s.credits - before).toBeCloseTo(day1 * 2, -3);
    expect(claimDaily(s, 1e12, CONFIG.AD_DAILY_MULT)).toBe(0); // once a day, video or not
  });

  it('a storm fills the altar and pays the peak, then has to rest', () => {
    const s = city(1, 30);
    expect(canCallStorm(s)).toBe(false); // never before the first strike
    s.stats.strikes = 1;
    expect(canCallStorm(s)).toBe(true);
    expect(callStorm(s)).toBe(true);
    expect(fireDispatch(s, () => 0.5)?.peak).toBe(true);
    expect(callStorm(s)).toBe(false);
    s.dispatch.peakLeft = 0;
    expect(canCallStorm(s)).toBe(false);
    tickAdOffers(s, CONFIG.AD_STORM_COOLDOWN_SECONDS);
    expect(canCallStorm(s)).toBe(true);
  });

  it('a crew builds a quarter stage and never past the open one', () => {
    const s = city(1, 30);
    s.stats.lifetimePower = CONFIG.UNLOCK_BOARD_POWER;
    const stage = effectiveCost(s) / s.megaproject.stages.length;
    expect(crewWork(s)).toBeCloseTo(stage * CONFIG.AD_CREW_STAGE_FRACTION);
    expect(hireCrew(s)).toBe(true);
    expect(hireCrew(s)).toBe(false); // on a break
    s.ads.crewCooldown = 0;
    s.megaproject.committed = authorizedBoundary(s) - 1;
    expect(crewWork(s)).toBeCloseTo(1);
    expect(hireCrew(s)).toBe(true);
    s.ads.crewCooldown = 0;
    expect(crewWork(s)).toBe(0); // the stage is full: nothing to sell
    expect(hireCrew(s)).toBe(false);
  });

  it('bonus Kardashev Points work, but never reach the leaderboard', () => {
    const s = city(1, 30);
    s.megaproject.committed = effectiveCost(s);
    s.megaproject.stagesAuthorized = s.megaproject.stages.length;
    s.runPower = 1e14;
    const gained = ascend(s);
    expect(gained).toBeGreaterThan(0);
    const { kp } = s;
    const { totalCost } = s.megaproject;
    const score = leaderboardScores(s)[CONFIG.LEADERBOARD_KP_ID];
    expect(grantAscendBonus(s, gained)).toBe(ascendBonus(gained));
    expect(s.kp).toBe(kp + ascendBonus(gained));
    expect(s.megaproject.totalCost).toBeGreaterThanOrEqual(totalCost); // the gate keeps pace
    expect(leaderboardScores(s)[CONFIG.LEADERBOARD_KP_ID]).toBe(score);
    const loaded = hydrate(validateSave(JSON.parse(JSON.stringify(serialize(s)))));
    expect(leaderboardScores(loaded)[CONFIG.LEADERBOARD_KP_ID]).toBe(score);
  });

  it('remembers the rests across a relaunch', () => {
    const s = city(1, 30);
    s.ads.stormCooldown = 100;
    s.ads.crewCooldown = 200;
    const loaded = hydrate(validateSave(JSON.parse(JSON.stringify(serialize(s)))));
    expect([loaded.ads.stormCooldown, loaded.ads.crewCooldown]).toEqual([100, 200]);
  });
});
