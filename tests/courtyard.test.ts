import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../src/content/achievements';
import { CONFIG } from '../src/content/config';
import { buildSources } from '../src/content/sources';
import { transmissionFor, TRANSMISSIONS } from '../src/content/transmissions';
import { WARDROBE } from '../src/content/wardrobe';
import { catchSpark, powerPerSec } from '../src/engine/economy';
import { gridPrice } from '../src/engine/market';
import { checkAchievements } from '../src/engine/achievements';
import { createInitialState } from '../src/engine/state';
import { hydrate, serialize, validateSave } from '../src/store/save';
import { bioFor, colony, ROSTER } from '../src/ui/world/roster';
import { stationLevel } from '../src/ui/world/stations';

const running = () => {
  const s = createInitialState(0);
  Object.values(s.sources)[0].owned = 10;
  return s;
};

describe('spark mice', () => {
  it('sells SPARK_SECONDS of output at the current price', () => {
    const s = running();
    const expected = powerPerSec(s) * CONFIG.SPARK_SECONDS;
    const before = s.credits;
    const r = catchSpark(s, false)!;
    expect(r.gained).toBeCloseTo(expected);
    expect(s.credits - before).toBeCloseTo(expected * gridPrice(s));
    expect(s.runPower).toBeCloseTo(expected);
    expect(s.stats.sparks).toBe(1);
  });

  it('pays more for a gold one', () => {
    expect(catchSpark(running(), true)!.gained / catchSpark(running(), false)!.gained).toBeCloseTo(CONFIG.SPARK_GOLD_MULT);
  });

  it('pays nothing, and counts nothing, with nothing built', () => {
    const s = createInitialState(0);
    expect(catchSpark(s, true)).toBeNull();
    expect(s.stats.sparks).toBe(0);
    expect(s.credits).toBe(CONFIG.STARTING_CREDITS);
  });

  it('stays a smaller earner than the altar even if every one is caught', () => {
    const avgCatch = CONFIG.SPARK_SECONDS * (1 + CONFIG.SPARK_GOLD_CHANCE * (CONFIG.SPARK_GOLD_MULT - 1));
    const perSecond = avgCatch / ((CONFIG.SPARK_GAP_MIN_SECONDS + CONFIG.SPARK_GAP_MAX_SECONDS) / 2);
    expect(perSecond).toBeLessThan(CONFIG.DISPATCH_SECONDS / CONFIG.DISPATCH_CHARGE_SECONDS);
  });
});

describe('the save', () => {
  const roundTrip = (s: ReturnType<typeof running>) => hydrate(validateSave(JSON.parse(JSON.stringify(serialize(s)))));

  it('keeps the counts and the hat', () => {
    const s = running();
    Object.assign(s.stats, { strikes: 3, sparks: 4, boops: 5, meals: 6 });
    s.hat = 'crown';
    const back = roundTrip(s);
    expect(back.stats).toMatchObject({ strikes: 3, sparks: 4, boops: 5, meals: 6 });
    expect(back.hat).toBe('crown');
  });

  it('loads a save from before any of this existed', () => {
    const old = JSON.parse(JSON.stringify(serialize(running())));
    for (const k of ['strikes', 'sparks', 'boops', 'meals']) delete old.stats[k];
    delete old.hat;
    const s = hydrate(validateSave(old));
    expect(s.stats).toMatchObject({ strikes: 0, sparks: 0, boops: 0, meals: 0 });
    expect(s.hat).toBeNull();
  });

  it('ignores a hat it has never heard of and counts that are not numbers', () => {
    const bad = JSON.parse(JSON.stringify(serialize(running())));
    bad.hat = 'sombrero';
    bad.stats.boops = 'lots';
    const s = hydrate(validateSave(bad));
    expect(s.hat).toBeNull();
    expect(s.stats.boops).toBe(0);
  });
});

describe('content lines up', () => {
  it('has unique record ids, and a real record behind every hat', () => {
    const ids = ACHIEVEMENTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const h of WARDROBE) expect(ids).toContain(h.record);
  });

  it('gives a new game no records', () => {
    expect(checkAchievements(createInitialState(0))).toEqual([]);
  });

  it('has a cat for every authored source, and no strays', () => {
    const sources = Array.from({ length: 8 }, (_, t) => buildSources(t).map((s) => ({ id: s.id, tier: t }))).flat();
    for (const s of sources) expect(bioFor(s.id)?.tier, s.id).toBe(s.tier);
    expect(ROSTER.length).toBe(sources.length);
    expect(new Set(ROSTER.map((r) => r.name)).size).toBe(ROSTER.length);
  });

  it('meets cats by climbing or by hiring', () => {
    const met = colony(1, (id) => (id === 'solar-farm' ? 2 : 0)).filter((c) => c.met).map((c) => c.cat.id);
    expect(met).toEqual(['walter', ...buildSources(0).map((s) => s.id), 'solar-farm']);
  });

  it('steps a station up as it grows', () => {
    expect([0, 9, 10, 25, 50, 100, 200, 5000].map(stationLevel)).toEqual([0, 0, 1, 2, 3, 4, 5, 5]);
  });

  it('takes turns through the lines for the current power', () => {
    expect(transmissionFor(0, 0)).toBe(TRANSMISSIONS[0][1][0]);
    expect(transmissionFor(0, 1)).toBe(TRANSMISSIONS[0][1][1]);
    expect(transmissionFor(0, 3)).toBe(TRANSMISSIONS[0][1][0]);
    expect(transmissionFor(Infinity)).toBe(TRANSMISSIONS.at(-1)![1][0]);
  });
});
