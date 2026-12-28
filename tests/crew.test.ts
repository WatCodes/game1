import { describe, expect, it } from 'vitest';
import { BOOSTS, CREW, GRADES, LUCK, MANAGERS, MAX_LUCK, WINDUPS } from '../src/content/crew';
import { createInitialState } from '../src/engine/state';
import { ascend } from '../src/engine/ascension';
import { boostGrade, buyLaunch, crewMult, dialGrade, isAsleep, landing, launchPrice, managersOn, oddsFor, postManager, scoreCheck, settleLaunch, staminaFor, startLaunch, tickCrew, wakeCat } from '../src/engine/crew';
import { deliveredGain, dispatchRechargeCost, powerPerSec, restedPowerPerSec } from '../src/engine/economy';
import { reserveCapacity } from '../src/engine/arbitrage';
import { creditOffline } from '../src/engine/offline';
import { tick } from '../src/engine/loop';
import { hydrate, serialize, validateSave } from '../src/store/save';

const city = (owned = [10, 5]) => {
  const s = createInitialState(0);
  s.stats.lifetimePower = CREW.UNLOCK_POWER;
  Object.values(s.sources).forEach((src, i) => (src.owned = owned[i] ?? 0));
  return s;
};
const id = (rarity: number) => MANAGERS.find((m) => m.rarity === rarity)!.id;
const hire = (s: ReturnType<typeof city>, rarity: number, slot: number) => {
  s.crew.roster[id(rarity)] = 1;
  postManager(s, slot, id(rarity));
};

describe('tired cats', () => {
  it('never tire before the crew unlocks', () => {
    const s = city();
    s.stats.lifetimePower = 0;
    tickCrew(s, 10_000);
    expect(isAsleep(s, 0)).toBe(false);
  });

  it('stop a line when they sleep, and one tap restarts it', () => {
    const s = city([10]);
    const before = powerPerSec(s);
    tickCrew(s, staminaFor(0));
    expect(powerPerSec(s)).toBe(0);
    tickCrew(s, 10_000); // nobody comes
    expect(isAsleep(s, 0)).toBe(true);
    expect(wakeCat(s, 0)).toBe('woke');
    expect(powerPerSec(s)).toBeCloseTo(before);
  });

  it('do not reprice or shrink anything while asleep', () => {
    const s = city();
    const [recharge, battery, gain] = [dispatchRechargeCost(s), reserveCapacity(s), deliveredGain(s, Object.values(s.sources)[0], 1)];
    s.crew.energy = { 0: 0, 1: 0 };
    expect(powerPerSec(s)).toBe(0);
    expect(restedPowerPerSec(s)).toBeGreaterThan(0);
    expect(dispatchRechargeCost(s)).toBe(recharge);
    expect(reserveCapacity(s)).toBe(battery);
    expect(deliveredGain(s, Object.values(s.sources)[0], 1)).toBeCloseTo(gain);
    expect(s.crew.energy).toEqual({ 0: 0, 1: 0 }); // quoting leaves them asleep
  });

  it('cost nothing while the player is away', () => {
    const awake = city();
    const asleep = city();
    asleep.crew.energy = { 0: 0, 1: 0 };
    const a = creditOffline(awake, 3_600_000)!;
    const b = creditOffline(asleep, 3_600_000)!;
    expect(b.creditsGained).toBeCloseTo(a.creditsGained);
  });
});

describe('managers', () => {
  it('wake their cat after their delay and add output', () => {
    const s = city([10]);
    hire(s, 0, 0);
    expect(crewMult(s, 0)).toBeCloseTo(1 + CREW.BONUS[0]);
    s.crew.energy[0] = 0;
    tickCrew(s, CREW.WAKE_DELAY[0] - 0.5);
    expect(isAsleep(s, 0)).toBe(true);
    tickCrew(s, 0.6);
    expect(isAsleep(s, 0)).toBe(false);
  });

  it('cover neighbours only when Epic', () => {
    const s = city([5, 5, 5, 5]);
    hire(s, 2, 1);
    expect([0, 1, 2, 3].map((i) => managersOn(s, i).length)).toEqual([1, 1, 1, 0]);
    hire(s, 1, 3);
    expect(managersOn(s, 2)).toEqual([id(2)]);
  });

  it('never sleep on a Legendary line, which also lights surges', () => {
    const s = city([10]);
    hire(s, 3, 0);
    for (let i = 0; i < 20 * CREW.SURGE_EVERY_SECONDS + 5; i++) {
      tickCrew(s, 1 / 20);
      expect(isAsleep(s, 0)).toBe(false);
    }
    expect(s.boosts.surgeLeft).toBeGreaterThan(0);
  });

  it('hold one post each and keep it through ascension', () => {
    const s = city([5, 5]);
    hire(s, 1, 0);
    postManager(s, 1, id(1));
    expect(s.crew.posts).toEqual({ 1: id(1) });
    expect(postManager(s, 0, 'nobody')).toBe(false);
    s.megaproject.committed = s.megaproject.totalCost;
    s.megaproject.stagesAuthorized = s.megaproject.stages.length;
    s.runPower = 1e6;
    ascend(s);
    expect(s.tier).toBe(1);
    expect(s.crew.posts).toEqual({ 1: id(1) });
  });
});

/** A whole launch at one skill level: `grade` on every check. */
const launch = (s: ReturnType<typeof city>, grade: number, income = 0, rand?: () => number) => {
  if (!startLaunch(s, rand)) return null;
  for (let i = 0; i < WINDUPS + BOOSTS; i++) scoreCheck(s, grade);
  return settleLaunch(s, income)!;
};
const dice = (seed: number) => () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;

describe('the Catapult', () => {
  it('pays the published odds, and the distance always matches the zone', () => {
    const rand = dice(7);
    LUCK.forEach((row) => {
      const seen = [0, 0, 0, 0];
      const n = 20_000;
      for (let i = 0; i < n; i++) {
        const r = landing({ roll: rand(), pick: 0, floor: 0, luck: row.at, checks: 0 });
        expect(Math.floor(r.distance / CREW.ZONE_LENGTH)).toBe(r.rarity);
        seen[r.rarity]++;
      }
      row.odds.forEach((o, i) => expect(Math.abs((100 * seen[i]) / n - o)).toBeLessThan(1.2));
      expect(row.odds.reduce((a: number, b: number) => a + b, 0)).toBeCloseTo(100);
    });
  });

  it('never carries an urn less far for more luck', () => {
    const rand = dice(11);
    for (let i = 0; i < 3000; i++) {
      const p = { roll: rand(), pick: 0, floor: i % 3, luck: 0, checks: 0 };
      let far = 0;
      for (let luck = 0; luck <= MAX_LUCK; luck++) {
        const d = landing(p, luck).distance;
        expect(d).toBeGreaterThanOrEqual(far - 1e-6);
        far = d;
      }
    }
  });

  it('turns skill checks into luck, and stops counting after the last', () => {
    const s = city();
    startLaunch(s);
    for (let i = 0; i < 20; i++) scoreCheck(s, 0);
    expect(s.crew.pending).toMatchObject({ luck: MAX_LUCK, checks: WINDUPS + BOOSTS });
    expect(oddsFor(MAX_LUCK)[3]).toBeGreaterThan(oddsFor(0)[3] * 10);
  });

  it('keeps an urn in the air through a reload, with the same roll', () => {
    const s = city();
    startLaunch(s, () => 0.8);
    scoreCheck(s, 0);
    const back = hydrate(validateSave(JSON.parse(JSON.stringify(serialize(s)))));
    expect(back.crew.pending).toEqual(s.crew.pending);
    expect(back.crew.launches).toBe(s.crew.launches);
    expect(startLaunch(back)).toBeNull(); // one at a time
    expect(settleLaunch(back, 0)).toEqual(settleLaunch(s, 0));
    expect(settleLaunch(back, 0)).toBeNull();
  });

  it('stays 1 in 50 for a Legendary at best, even with a guarantee', () => {
    const rand = dice(23);
    for (const floor of [0, 1, 2]) {
      let best = 0;
      for (let i = 0; i < 50_000; i++) if (landing({ roll: rand(), pick: 0, floor, luck: MAX_LUCK, checks: 0 }).rarity === 3) best++;
      expect(best / 50_000).toBeGreaterThan(0.017);
      expect(best / 50_000).toBeLessThan(0.023);
    }
  });

  it('makes the first launch Rare or better and keeps its Epic guarantee', () => {
    const s = city();
    s.crew.launches = 100;
    expect(launch(s, 3, 0, () => 0)!.rarity).toBe(1);
    let dry = 1;
    for (let i = 0; i < 60; i++) {
      dry = launch(s, 3, 0, () => 0)!.rarity >= 2 ? 0 : dry + 1;
      expect(dry).toBeLessThan(CREW.PITY);
    }
  });

  it('spends one launch, refuses without one, and pays out past max level', () => {
    const s = city();
    s.crew.launched = 1;
    s.crew.launches = CREW.MAX_LEVEL + 1;
    let last;
    for (let i = 0; i <= CREW.MAX_LEVEL; i++) last = launch(s, 3, 10, () => 0);
    expect(last).toMatchObject({ outcome: 'max', credits: 3000 });
    expect(launch(s, 0, 0)).toBeNull();
  });

  it('charges for extra launches', () => {
    const s = city();
    s.credits = launchPrice(1) - 1;
    expect(buyLaunch(s, 1)).toBe(false);
    s.credits += 1;
    expect(buyLaunch(s, 1)).toBe(true);
    expect(s.credits).toBe(0);
  });

  it('grades taps by how far off they are', () => {
    expect([0, 0.13, -0.2, 0.5, 0.9, -1].map(dialGrade)).toEqual([0, 0, 1, 2, 3, 3]);
    expect([0, -0.05, 0.1, 0.2, 0.5].map(boostGrade)).toEqual([0, 0, 1, 2, 3]);
    expect(GRADES.at(-1)!.points).toBe(0);
  });
});

describe('crew saves', () => {
  it('round-trip, and load every cat rested', () => {
    const s = city();
    hire(s, 2, 1);
    s.crew.energy = { 0: 0 };
    const back = hydrate(validateSave(JSON.parse(JSON.stringify(serialize(s)))));
    expect(back.crew).toEqual({ ...s.crew, energy: {}, nap: {} });
  });

  it('load a save from before the crew, and shrug off a corrupt one', () => {
    const raw = JSON.parse(JSON.stringify(serialize(city())));
    delete raw.crew;
    expect(hydrate(validateSave(raw)).crew.launches).toBe(CREW.START_LAUNCHES);
    raw.crew = { roster: { nobody: 3, purrcules: 99, catlas: -1, constructor: 2 }, posts: { 0: 'purrcules', 1: 'purrcules', 9: 'purrcules' }, launches: 'x', pity: NaN, pending: { roll: 7, pick: 'x', floor: 9, luck: 1e9 } };
    const c = hydrate(validateSave(raw)).crew;
    expect(c.roster).toEqual({ purrcules: CREW.MAX_LEVEL });
    expect(c.posts).toEqual({ 0: 'purrcules' });
    expect(c.pending).toEqual({ roll: 1 - 1e-9, pick: 0, floor: 2, luck: MAX_LUCK, checks: 0 });
    expect([c.launches, c.pity]).toEqual([CREW.START_LAUNCHES, 0]);
  });
});

it('a line left alone in the live loop stops earning', () => {
  const s = city([10]);
  for (let i = 0; i < 20 * (CREW.STAMINA_SECONDS[0] + 5); i++) tick(s, 1 / 20, () => 0.5);
  const credits = s.credits;
  for (let i = 0; i < 200; i++) tick(s, 1 / 20, () => 0.5);
  expect(s.credits).toBe(credits);
});
