import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/engine/state';
import { buyGift, canBuyGift, giftCost, kpBalance } from '../src/engine/pantheon';
import { patronCreditMult, patronRpMult, patronTier, recordFinishedAd } from '../src/engine/patron';
import { advanceQuests, currentQuest, skipQuest } from '../src/engine/quests';
import { researchModifiers } from '../src/engine/research';
import { prestigeMult } from '../src/engine/formulas';
import { ascend } from '../src/engine/ascension';
import { hydrate, serialize, validateSave } from '../src/store/save';
import { offlineCap } from '../src/engine/offline';
import { CONFIG } from '../src/content/config';
import { QUESTS } from '../src/content/quests';
import type { GameState } from '../src/engine/types';

const completeMegaproject = (s: GameState) => {
  s.runPower = 5e5;
  s.megaproject.committed = s.megaproject.totalCost;
};

describe('Pantheon', () => {
  it('spends KP without lowering the prestige multiplier', () => {
    const s = createInitialState(0);
    s.tier = 2;
    s.kp = 500;
    const mult = prestigeMult(s.kp);
    expect(buyGift(s, 'plutus')).toBe(true);
    expect(kpBalance(s)).toBe(500 - 40);
    expect(prestigeMult(s.kp)).toBe(mult);
  });

  it('refuses gifts before their tier, past their cap, or beyond the balance', () => {
    const s = createInitialState(0);
    s.kp = 1e12;
    expect(canBuyGift(s, 'hermes')).toBe(false); // unlocks at T1
    s.tier = 1;
    expect(canBuyGift(s, 'plutus')).toBe(false); // unlocks at T2
    for (let i = 0; i < 10; i++) expect(buyGift(s, 'hermes')).toBe(true);
    expect(buyGift(s, 'hermes')).toBe(false); // max level 10
    const poor = createInitialState(0);
    poor.tier = 1;
    poor.kp = 4;
    expect(buyGift(poor, 'hermes')).toBe(false);
  });

  it('prices each level up the growth curve', () => {
    const s = createInitialState(0);
    s.tier = 1;
    s.kp = 1e6;
    expect(giftCost(s, 'hermes')).toBe(5);
    buyGift(s, 'hermes');
    expect(giftCost(s, 'hermes')).toBe(Math.ceil(5 * 2.5));
  });

  it('feeds credits, research, offline and Wonder cost through the modifier bag', () => {
    const s = createInitialState(0);
    const base = researchModifiers(s);
    s.pantheon = { plutus: 2, athena: 1, hypnos: 3, daedalus: 2 };
    const m = researchModifiers(s);
    expect(m.creditMult / base.creditMult).toBeCloseTo(1.5);
    expect(m.rpMult / base.rpMult).toBeCloseTo(1.25);
    expect(m.megaCostMult / base.megaCostMult).toBeCloseTo(0.9);
    expect(offlineCap(s)).toBe(CONFIG.OFFLINE_CAP_SECONDS + 6 * 3600);
  });

  it('grants Hermes generators and Atlas grid levels on ascend', () => {
    const s = createInitialState(0);
    s.pantheon = { hermes: 2, atlas: 3 };
    completeMegaproject(s);
    ascend(s);
    const owned = Object.values(s.sources).map((x) => x.owned);
    expect(owned.slice(0, 3)).toEqual([2, 2, 2]);
    expect(owned.slice(3).every((n) => n === 0)).toBe(true);
    expect(s.grid).toEqual({ vLevel: 3, aLevel: 3, rLevel: 3 });
  });
});

describe('Patron', () => {
  it('unlocks ×2 Credits at 10 ads and ×2 Research at 20', () => {
    const s = createInitialState(0);
    let day = 0;
    const next = () => recordFinishedAd(s, `d${Math.floor(day++ / CONFIG.PATRON_DAILY_CAP)}`);
    for (let i = 0; i < 9; i++) expect(next()).toBe(0);
    expect(patronCreditMult(s)).toBe(1);
    expect(next()).toBe(1);
    expect(patronCreditMult(s)).toBe(2);
    expect(patronRpMult(s)).toBe(1);
    for (let i = 0; i < 9; i++) next();
    expect(next()).toBe(2);
    expect(patronRpMult(s)).toBe(2);
    expect(patronTier(s)).toBe(2);
  });

  it('counts at most the daily cap per day, then resets on a new day', () => {
    const s = createInitialState(0);
    for (let i = 0; i < CONFIG.PATRON_DAILY_CAP; i++) expect(recordFinishedAd(s, 'mon')).toBeGreaterThanOrEqual(0);
    expect(recordFinishedAd(s, 'mon')).toBe(-1);
    expect(s.patron.ads).toBe(CONFIG.PATRON_DAILY_CAP);
    expect(recordFinishedAd(s, 'tue')).toBe(0);
    expect(s.patron.today).toBe(1);
  });

  it('survives ascension', () => {
    const s = createInitialState(0);
    s.patron = { ads: 10, day: 'x', today: 0 };
    completeMegaproject(s);
    ascend(s);
    expect(patronCreditMult(s)).toBe(2);
  });
});

describe('Quest chain', () => {
  it('completes the head of the chain and pays Credits', () => {
    const s = createInitialState(0);
    expect(currentQuest(s)?.id).toBe('q-first');
    expect(advanceQuests(s)).toEqual([]);
    Object.values(s.sources)[0].owned = 5;
    const before = s.credits;
    const done = advanceQuests(s).map((d) => d.quest.id);
    expect(done).toEqual(['q-first', 'q-five']); // both met: chain advances twice
    expect(s.credits).toBeGreaterThan(before);
    expect(currentQuest(s)?.id).toBe('q-research');
  });

  it('only lets ad quests be skipped, and never pays for a skip', () => {
    const s = createInitialState(0);
    expect(skipQuest(s, 'q-first')).toBe(false);
    s.quests = QUESTS.slice(0, QUESTS.findIndex((q) => q.id === 'q-ad1')).map((q) => q.id);
    const credits = s.credits;
    expect(skipQuest(s, 'q-ad1')).toBe(true);
    expect(s.credits).toBe(credits);
    expect(currentQuest(s)?.id).toBe(QUESTS[QUESTS.findIndex((q) => q.id === 'q-ad1') + 1].id);
  });

  it('never sends someone who has ascended back to a first-age goal', () => {
    const s = createInitialState(0);
    s.stats.ascensions = 1;
    for (const id of ['q-double', 'q-third', 'q-fifty', 'q-half']) expect(QUESTS.find((q) => q.id === id)!.done(s)).toBe(true);
  });

  it('every ad quest is skippable', () => {
    for (const q of QUESTS) if (/\bads?\b|Patron/i.test(q.text)) expect(q.skippable).toBe(true);
  });
});

describe('save', () => {
  it('round-trips Pantheon, Patron and quests', () => {
    const s = createInitialState(0);
    s.kp = 1000;
    s.kpSpent = 300;
    s.pantheon = { hermes: 3, plutus: 1 };
    s.patron = { ads: 7, day: '2026-12-20', today: 2 };
    s.quests = ['q-first', 'q-five'];
    const back = hydrate(validateSave(JSON.parse(JSON.stringify(serialize(s)))));
    expect(back.kpSpent).toBe(300);
    expect(back.pantheon).toEqual({ hermes: 3, plutus: 1 });
    expect(back.patron).toEqual(s.patron);
    expect(back.quests).toEqual(['q-first', 'q-five']);
  });

  it('loads a 1.0.4 save with none of the new fields', () => {
    const s = createInitialState(0);
    const raw = JSON.parse(JSON.stringify(serialize(s)));
    delete raw.kpSpent;
    delete raw.pantheon;
    delete raw.patron;
    delete raw.quests;
    const back = hydrate(validateSave(raw));
    expect(back.kpSpent).toBe(0);
    expect(back.pantheon).toEqual({});
    expect(back.patron.ads).toBe(0);
    expect(back.quests).toEqual([]);
  });

  it('never trusts a corrupt save to mint KP or overflow gift levels', () => {
    const s = createInitialState(0);
    s.kp = 100;
    const raw = JSON.parse(JSON.stringify(serialize(s)));
    raw.kpSpent = -500;
    raw.pantheon = { hermes: 999, bogus: 3 };
    const back = hydrate(validateSave(raw));
    expect(kpBalance(back)).toBe(100);
    expect(back.pantheon).toEqual({ hermes: 10 });
  });
});
