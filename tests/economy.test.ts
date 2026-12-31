import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/engine/state';
import { effectiveRoutePct, effectiveSellPct, setRail } from '../src/engine/unlocks';
import {
  buy,
  deliveredGain,
  dispatchGeneration,
  fireDispatch,
  generationPerSec,
  isSourceUnlocked,
  nextCost,
  nextUnitNet,
  powerPerSec,
  runAutomation,
  sourceGross,
  sourceNet,
  sourceUpkeep,
  tickDispatch,
} from '../src/engine/economy';
import { buyResearch, researchModifiers } from '../src/engine/research';
import { sourceCost, globalMilestoneMult, prestigeMult } from '../src/engine/formulas';
import { CONFIG } from '../src/content/config';

function state() {
  const s = createInitialState(0);
  s.stats.lifetimePower = 1e9; // past every progressive-unlock gate
  return s;
}

describe('a new game is winnable', () => {
  // Regression guard. This shipped broken: createInitialState seeded the
  // RETIRED Watt bank instead of CR, so a fresh player had 0 CR, 0 sources and
  // a 10 CR first purchase — no sources means no generation means no income,
  // so the game was unwinnable from the title screen. Every save used in
  // testing already had progress, which is exactly why it hid.
  it('can afford and buy its very first generator', () => {
    const s = createInitialState(0);
    const first = Object.values(s.sources)[0];
    expect(s.credits).toBeGreaterThanOrEqual(nextCost(first, 1));
    expect(buy(s, first.id, 1)).toBe(1);
    expect(s.sources[first.id].owned).toBe(1);
  });

  it('and that first generator actually produces', () => {
    const s = createInitialState(0);
    const first = Object.values(s.sources)[0];
    buy(s, first.id, 1);
    expect(generationPerSec(s)).toBeGreaterThan(0);
  });
});

describe('buy', () => {
  it('deducts the exact cost and adds units', () => {
    const s = state();
    s.credits = 1000;
    expect(buy(s, 'battery-bank', 1)).toBe(1);
    expect(s.sources['battery-bank'].owned).toBe(1);
    expect(s.credits).toBeCloseTo(990);
  });

  it('refuses unaffordable purchases', () => {
    const s = state();
    s.credits = 5;
    expect(buy(s, 'battery-bank', 1)).toBe(0);
    expect(s.credits).toBe(5);
  });

  it('buy max solves the geometric sum exactly', () => {
    const s = state();
    s.credits = sourceCost(10, CONFIG.COST_GROWTH, 0, 5);
    expect(buy(s, 'battery-bank', 'max')).toBe(5);
    expect(s.credits).toBeCloseTo(0, 6);
  });

  it('refuses locked sources', () => {
    const s = state();
    s.credits = 1e12;
    expect(isSourceUnlocked(s, s.sources['coal-plant'])).toBe(false);
    expect(buy(s, 'coal-plant', 1)).toBe(0);
  });

  it('research unlocks gated sources', () => {
    const s = state();
    s.rp = 1e6;
    buyResearch(s, 'unlock-coal-plant');
    expect(isSourceUnlocked(s, s.sources['coal-plant'])).toBe(true);
  });
});

describe('milestones flip output', () => {
  it('doubles a source line at 25 owned (gross)', () => {
    const s = state();
    const mods = researchModifiers(s);
    const src = s.sources['battery-bank'];
    src.owned = 24;
    const at24 = sourceGross(src, mods);
    src.owned = 25;
    const at25 = sourceGross(src, mods);
    // 25/24 units × the ×2 milestone
    expect(at25 / at24).toBeCloseTo((25 / 24) * 2);
  });
});

describe('fuel & upkeep', () => {
  it('net = gross − quadratic upkeep, floored at zero', () => {
    const s = state();
    const mods = researchModifiers(s);
    const src = s.sources['battery-bank'];
    src.owned = 30; // past the ×2 milestone
    const gross = 30 * 0.5 * 2;
    const upkeep = src.baseUpkeep * ((30 * 29) / 2);
    expect(sourceUpkeep(src, mods)).toBeCloseTo(upkeep);
    expect(sourceNet(src, mods)).toBeCloseTo(gross - upkeep);
  });

  it('a single unit pays no upkeep', () => {
    const s = state();
    const src = s.sources['battery-bank'];
    src.owned = 1;
    expect(sourceUpkeep(src, researchModifiers(s))).toBe(0);
  });

  it('overbuying curtails: the next unit can be a net loss', () => {
    const s = state();
    const mods = researchModifiers(s);
    const src = s.sources['battery-bank'];
    // marginal ≈ baseOutput×mult − baseUpkeep×owned; with mult 4 (50..99) it
    // crosses zero at owned = 4×0.5/0.025 = 80. (At full upkeep: the first age
    // runs at half, where the ×2 at 100 always arrives first.)
    src.baseUpkeep = src.baseOutput * CONFIG.UPKEEP_FACTOR;
    src.owned = 79;
    expect(nextUnitNet(src, mods)).toBeGreaterThan(0);
    src.owned = 85;
    expect(nextUnitNet(src, mods)).toBeLessThan(0);
    // ...but the ×2 at 100 rescues it: buying unit 100 jumps output
    src.owned = 99;
    expect(nextUnitNet(src, mods)).toBeGreaterThan(0);
  });

  it('every Kneader on the way to the first ×2 adds power', () => {
    const s = state();
    const mods = researchModifiers(s);
    const src = s.sources['battery-bank'];
    for (src.owned = 0; src.owned < 25; src.owned++) expect(nextUnitNet(src, mods)).toBeGreaterThan(0.2);
  });

  it('efficiency research halves upkeep', () => {
    const s = state();
    const src = s.sources['battery-bank'];
    src.owned = 30;
    const before = sourceUpkeep(src, researchModifiers(s));
    s.rp = 1e9;
    buyResearch(s, 'eff-t0');
    expect(sourceUpkeep(src, researchModifiers(s))).toBeCloseTo(before / 2);
  });
});

describe('deliveredGain', () => {
  it('equals the delivered pps delta and restores owned', () => {
    const s = state();
    s.sources['battery-bank'].owned = 5;
    const before = powerPerSec(s);
    const g = deliveredGain(s, s.sources['battery-bank'], 10);
    expect(s.sources['battery-bank'].owned).toBe(5); // restored
    s.sources['battery-bank'].owned = 15;
    const after = powerPerSec(s);
    expect(g).toBeCloseTo(after - before);
  });

  it('a milestone-crossing buy gains more than a plain one', () => {
    const s = state();
    s.sources['battery-bank'].owned = 20;
    // Buying 5 reaches the 25 milestone (×2); buying 4 doesn't.
    const toMilestone = deliveredGain(s, s.sources['battery-bank'], 5);
    const shortOf = deliveredGain(s, s.sources['battery-bank'], 4);
    expect(toMilestone).toBeGreaterThan(shortOf);
  });

  it('is zero for a non-positive count', () => {
    const s = state();
    expect(deliveredGain(s, s.sources['battery-bank'], 0)).toBe(0);
  });
});

describe('dispatchGeneration (three rails)', () => {
  it('sells the Sell-rail share for CR and routes the Project share', () => {
    const s = state();
    s.sellPct = 0.5;
    s.routePct = 0.2;
    s.market.saturation = 0; // price = BASE_PRICE
    const before = s.credits;
    const { routed, sold, sellCredits } = dispatchGeneration(s, 1000);
    expect(routed).toBeCloseTo(200); // 20% → project (below the boundary)
    expect(sold).toBeCloseTo(500); // 50% sold
    expect(sellCredits).toBeCloseTo(500 * CONFIG.BASE_PRICE);
    expect(s.credits - before).toBeCloseTo(sellCredits);
    expect(s.megaproject.committed).toBeCloseTo(200);
  });

  it('spills un-committable project overflow into the Sell rail', () => {
    const s = state();
    s.sellPct = 0.1;
    s.routePct = 0.9;
    s.megaproject.committed = s.megaproject.totalCost; // project can accept no more
    const before = s.credits;
    const { routed, sold } = dispatchGeneration(s, 1000);
    expect(routed).toBe(0);
    // Sell share (100) + spilled project overflow (900) all sell
    expect(sold).toBeCloseTo(1000);
    expect(s.credits - before).toBeCloseTo(1000 * CONFIG.BASE_PRICE);
  });
});

describe('dispatch-rail research', () => {
  it('folds all three rail levers into the modifier bag', () => {
    const s = state();
    s.rp = 1e9;
    s.tier = 2; // salvage nodes start at tier 2
    buyResearch(s, 'credits-t0');
    buyResearch(s, 'demand-t0');
    buyResearch(s, 'salvage-t2');
    const m = researchModifiers(s);
    expect(m.creditMult).toBeCloseTo(1.25);
    expect(m.demandMult).toBeCloseTo(0.8);
    expect(m.decommissionMult).toBeCloseTo(0.7);
  });

  it('credits research pays more CR for the same power sold', () => {
    const s = state();
    s.sellPct = 1;
    s.routePct = 0;
    const before = dispatchGeneration(s, 1000).sellCredits;
    s.rp = 1e9;
    buyResearch(s, 'credits-t0');
    const after = dispatchGeneration(s, 1000).sellCredits;
    expect(after).toBeCloseTo(before * 1.25);
  });
});

describe('brownout throttles generation', () => {
  it('a starved grid rail bottoms output at 1−severity', () => {
    const s = state();
    s.sources['battery-bank'].owned = 10;
    s.routePct = 0;
    s.sellPct = 1 - CONFIG.DEMAND_FRACTION; // grid share exactly meets demand
    const full = generationPerSec(s);
    s.sellPct = 1; // starve the grid rail
    const starved = generationPerSec(s);
    expect(starved).toBeCloseTo(full * (1 - CONFIG.BROWNOUT_SEVERITY));
  });
});

describe('generation multiplier order', () => {
  it('composes source → global milestone → era → prestige → research global', () => {
    const s = state();
    s.sources['battery-bank'].owned = 1; // 0.5 W/s base
    s.runPower = 1e6; // 2 global milestones → ×1.6²
    s.kp = 50; // prestige ×2
    s.rp = 1e9;
    buyResearch(s, 'boost-battery-bank'); // battery ×2
    buyResearch(s, 'global-t0'); // global ×1.5
    const expected = 0.5 * 2 * globalMilestoneMult(1e6) * 1 /* era t0 */ * prestigeMult(50) * 1.5;
    expect(generationPerSec(s)).toBeCloseTo(expected);
  });
});

describe('automation', () => {
  it('managers buy one unit per tick while affordable', () => {
    const s = state();
    s.rp = 1e9;
    buyResearch(s, 'auto-battery-bank');
    expect(s.sources['battery-bank'].automated).toBe(true);
    s.credits = 25;
    runAutomation(s); // buys one at 10
    expect(s.sources['battery-bank'].owned).toBe(1);
    runAutomation(s); // second costs 11.3
    expect(s.sources['battery-bank'].owned).toBe(2);
    runAutomation(s); // third costs 12.77 > remaining
    expect(s.sources['battery-bank'].owned).toBe(2);
  });

  it('a paused manager stops buying; resuming picks back up', () => {
    const s = state();
    s.rp = 1e9;
    buyResearch(s, 'auto-battery-bank');
    s.credits = 1000;
    s.sources['battery-bank'].autoPaused = true;
    runAutomation(s);
    expect(s.sources['battery-bank'].owned).toBe(0);
    expect(s.credits).toBe(1000);
    s.sources['battery-bank'].autoPaused = false;
    runAutomation(s);
    expect(s.sources['battery-bank'].owned).toBe(1);
  });
});

describe('dispatch', () => {
  function generating() {
    const s = state();
    s.sources['battery-bank'].owned = 10;
    return s;
  }

  it('cannot fire below minimum charge', () => {
    const s = generating();
    s.dispatch.charge = CONFIG.DISPATCH_MIN_CHARGE - 0.01;
    expect(fireDispatch(s, () => 0.5)).toBeNull();
  });

  it('fires nothing, and keeps the charge, with no generation to dispatch', () => {
    /**
     * The shape of a first-run bug reported after launch. A new player owns no
     * sources, so the burst is `0 × DISPATCH_SECONDS × charge` and fireDispatch
     * bails on `gained <= 0`. That is correct — there is genuinely nothing to
     * sell — but the charge is *not* consumed, so the altar sits lit at full
     * charge forever while tapping does nothing.
     *
     * The engine behaviour is fine and stays. What was wrong was the UI calling
     * this state fireable; `display.dispatch.canFire` now requires pps > 0. This
     * test pins the engine half so the two cannot drift apart again.
     */
    const s = createInitialState(0);
    s.dispatch.charge = 1;
    expect(powerPerSec(s)).toBe(0);
    expect(fireDispatch(s, () => 0.5)).toBeNull();
    expect(s.dispatch.charge).toBe(1); // untouched — nothing was spent
  });

  it('burst scales with charge and demand, then resets charge', () => {
    const s = generating();
    s.dispatch.charge = 0.5;
    const pps = powerPerSec(s);
    const result = fireDispatch(s, () => 0.5); // demand = 0.9 + 0.15 = 1.05
    expect(result).not.toBeNull();
    expect(result!.peak).toBe(false);
    expect(result!.gained).toBeCloseTo(pps * CONFIG.DISPATCH_SECONDS * 0.5 * 1.05);
    expect(s.dispatch.charge).toBe(0);
    expect(fireDispatch(s, () => 0.5)).toBeNull(); // spent
  });

  it('peak windows multiply the burst', () => {
    const s = generating();
    s.dispatch.charge = 1;
    s.dispatch.peakLeft = 10;
    const pps = powerPerSec(s);
    const result = fireDispatch(s, () => 0.5)!;
    expect(result.peak).toBe(true);
    expect(result.gained).toBeCloseTo(pps * CONFIG.DISPATCH_SECONDS * 1 * 1.05 * CONFIG.PEAK_MULT);
  });

  it('charge builds over time and peak windows open on schedule', () => {
    const s = generating();
    tickDispatch(s, CONFIG.DISPATCH_CHARGE_SECONDS / 2, () => 0.5);
    expect(s.dispatch.charge).toBeCloseTo(0.5);
    tickDispatch(s, CONFIG.DISPATCH_CHARGE_SECONDS * 2, () => 0.5);
    expect(s.dispatch.charge).toBe(1); // clamped
    // burn down to the next peak window
    s.dispatch.nextPeakIn = 1;
    tickDispatch(s, 1.5, () => 0.5);
    expect(s.dispatch.peakLeft).toBe(CONFIG.PEAK_DURATION_SECONDS);
    expect(s.dispatch.nextPeakIn).toBeCloseTo(
      CONFIG.PEAK_GAP_MIN_SECONDS + 0.5 * (CONFIG.PEAK_GAP_MAX_SECONDS - CONFIG.PEAK_GAP_MIN_SECONDS),
    );
  });
});

describe('rail sliders before the Board', () => {
  it('cannot store a split while the rails are locked (Codex #07)', () => {
    const s = createInitialState(0);
    s.stats.lifetimePower = CONFIG.UNLOCK_BOARD_POWER - 1;
    const before = { route: s.routePct, sell: s.sellPct };
    expect(setRail(s, 'route', 1)).toBe(false);
    expect(setRail(s, 'sell', 0)).toBe(false);
    expect({ route: s.routePct, sell: s.sellPct }).toEqual(before);
    // Crossing the threshold: the split is still the safe default.
    s.stats.lifetimePower = CONFIG.UNLOCK_BOARD_POWER;
    expect(effectiveRoutePct(s)).toBe(0);
    expect(effectiveSellPct(s)).toBeCloseTo(before.sell);
  });

  it('shares one budget once open', () => {
    const s = createInitialState(0);
    s.stats.lifetimePower = CONFIG.UNLOCK_BOARD_POWER;
    expect(setRail(s, 'route', 0.7)).toBe(true);
    expect(s.sellPct + s.routePct).toBeLessThanOrEqual(1);
    expect(setRail(s, 'sell', 0.9)).toBe(true);
    expect(s.routePct).toBeCloseTo(0.1);
    expect(setRail(s, 'route', Number.NaN)).toBe(false);
  });
});
