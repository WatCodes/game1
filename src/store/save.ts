import type { AdOfferKind, AdSlot, AdSlotState, CrewState, StoreState, DeskState, GameState, Id, Num, ReserveState, TradeRecord } from '../engine/types';
import { CONFIG } from '../content/config';
import { SAVE_VERSION, createInitialState, defaultAdSlots, defaultDesk } from '../engine/state';
import { reapplyPurchasedEffects } from '../engine/research';
import { generationPerSec } from '../engine/economy';
import { stagesCompleted } from '../engine/megaproject';
import { transmissionCap } from '../engine/grid';
import { defaultTierTwistState } from '../engine/tierTwists';
import { buildSources } from '../content/sources';
import { buildMegaproject } from '../content/megaprojects';
import { ACHIEVEMENTS } from '../content/achievements';
import { GIFT_BY_ID } from '../content/pantheon';
import { HAT_IDS } from '../content/wardrobe';
import { CREW, MANAGER_BY_ID, MAX_LUCK } from '../content/crew';
import { defaultCrew } from '../engine/crew';
import { QUESTS } from '../content/quests';
import { PACKS, SOCIALS } from '../content/monetization';
import { storageKeys, storageRead, storageReadFailed, storageRemove, storageWrite } from '../platform/storage';

const SAVE_KEY = 'kardashev:v1';

// Saves persist runtime state only — content (definitions, names, costs) is
// rehydrated from src/content so rebalancing never invalidates a save.
export interface SaveData {
  version: number;
  tier: number;
  power: Num;
  runPower: Num;
  rp: Num;
  kp: number;
  owned: Record<Id, number>;
  autoPaused?: Id[]; // managers the player toggled off (optional: absence = none paused)
  purchased: Id[];
  committed: Num;
  stagesAuthorized: number;
  // The project's cost is stored, not recomputed, so a rebalance (or the
  // prestige scaling added in §3.17) never re-prices a build already underway.
  // Absent on older saves → they keep the un-scaled cost they started with.
  megaTotalCost?: Num;
  decommissionedStages?: number; // absent on pre-v7 saves → grandfathered on load
  routePct: number; // Project rail share (0..1)
  sellPct: number; // Sell rail share (0..1); sellPct + routePct ≤ 1
  // `index`/`indexHistory`/`sampleIn` arrive in v8 and `reserve` in v9; both are
  // optional so a v7 save hydrates with a neutral market and an empty battery.
  market: { saturation: number; index?: number; indexHistory?: number[]; sampleIn?: number };
  reserve?: { stored: number; avgPrice: number };
  // v10 — the Market's desk. Optional like `ads`: hydrate defaults it, and
  // validateSave does not require it.
  desk?: DeskState;
  dispatch: { charge: number; peakLeft: number; nextPeakIn: number };
  grid: { vLevel: number; aLevel: number; rLevel: number };
  launchWindow: { active: boolean; timeLeft: number; nextIn: number };
  accretion: { feedRate: number; heat: number };
  relay: { researchAllocation: number };
  credits: number;
  boosts: { surgeLeft: number; powerLeft: number; rpLeft: number };
  // Optional on purpose: saves written before 1.0.1 have no `ads` field, and
  // they must keep loading. `hydrate` supplies defaults; `validateSave`
  // deliberately does not require it.
  ads?: { boostCooldown: number; nextOfferIn: number; offer: AdOfferKind | null; offerLeft: number; stormCooldown?: number; crewCooldown?: number; slots?: GameState['ads']['slots'] };
  daily: { lastClaimDay: string; streak: number };
  // docs/LEGACY.md (1.0.5). Optional like `ads`: absent on older saves, which
  // hydrate with nothing spent, no gifts, no Patron ads and no quests done.
  kpSpent?: number;
  pantheon?: Record<Id, number>;
  patron?: { ads: number; day: string; today: number };
  quests?: Id[];
  // docs/STORE.md. Optional like `ads`.
  store?: StoreState;
  socials?: Id[];
  // docs/CREW.md. Optional like `ads`. Energy is not saved: cats load rested.
  crew?: Omit<CrewState, 'energy' | 'nap'>;
  achievements: Id[];
  lastSaved: number;
  // The counts and `hat` arrived after v10 shipped. Optional, so no version bump.
  stats: { lifetimePower: Num; ascensions: number; startedAt: number; strikes?: number; sparks?: number; boops?: number; meals?: number; adKp?: number };
  hat?: string | null;
}

const clampIndex = (n: number): number =>
  Math.max(CONFIG.INDEX_MIN, Math.min(CONFIG.INDEX_MAX, Number.isFinite(n) ? n : CONFIG.INDEX_MEAN));

/**
 * Stored Watts are paid for, so a malformed reserve must never mint value:
 * anything that doesn't parse becomes an empty battery, and a stored amount
 * without a sane cost basis is treated as free (basis 0) rather than trusted.
 */
function hydrateReserve(raw: unknown): ReserveState {
  const empty: ReserveState = { stored: 0, avgPrice: 0 };
  if (!isRecord(raw)) return empty;
  const { stored, avgPrice } = raw as Record<string, unknown>;
  if (typeof stored !== 'number' || !Number.isFinite(stored) || stored <= 0) return empty;
  const basis = typeof avgPrice === 'number' && Number.isFinite(avgPrice) && avgPrice >= 0 ? avgPrice : 0;
  // Capacity depends on live generation, so it can't be checked here; the loop's
  // settleOvercapacity refunds any spill on the first tick after load.
  return { stored, avgPrice: basis };
}

const finiteOr = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

const level = (v: unknown, max: number): number => Math.max(0, Math.min(max, Math.floor(finiteOr(v, 0))));

const orderPrice = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;

/**
 * The desk carries paid-for upgrades and the player's own rules, so every field
 * is checked: levels clamp to their caps, a malformed order is dropped rather
 * than guessed at, and a crossed pair (buy ≥ sell) loses its buy side — the
 * engine refuses to set one, so a save must not be able to smuggle one in.
 */
/** Known gifts only, levels clamped to each gift's cap. */
function hydratePantheon(raw: unknown): Record<Id, number> {
  const out: Record<Id, number> = {};
  if (!isRecord(raw)) return out;
  for (const [id, lvl] of Object.entries(raw)) {
    const g = GIFT_BY_ID[id];
    if (g && typeof lvl === 'number' && Number.isFinite(lvl) && lvl > 0) out[id] = Math.min(g.maxLevel, Math.floor(lvl));
  }
  return out;
}

/** Anything malformed falls back field by field; a manager can hold one post. */
function hydrateCrew(raw: unknown): CrewState {
  const c = defaultCrew();
  if (!isRecord(raw)) return c;
  const count = (v: unknown, fallback: number): number => Math.max(0, Math.floor(finiteOr(v, fallback)));
  if (isRecord(raw.roster)) {
    for (const [id, level] of Object.entries(raw.roster)) {
      const n = Math.min(CREW.MAX_LEVEL, count(level, 0));
      if (Object.hasOwn(MANAGER_BY_ID, id) && n >= 1) c.roster[id] = n;
    }
  }
  if (isRecord(raw.posts)) {
    for (const [slot, id] of Object.entries(raw.posts)) {
      const free = typeof id === 'string' && !!c.roster[id] && !Object.values(c.posts).includes(id);
      if (free && /^[0-3]$/.test(slot)) c.posts[Number(slot)] = id;
    }
  }
  c.launches = count(raw.launches, c.launches);
  c.launched = count(raw.launched, 0);
  c.pity = count(raw.pity, 0);
  c.wakes = count(raw.wakes, 0);
  c.refill = Math.max(0, Math.min(CREW.LAUNCH_REFILL_SECONDS, finiteOr(raw.refill, 0)));
  const p = raw.pending;
  if (isRecord(p)) {
    const part = (v: unknown): number => Math.max(0, Math.min(1 - 1e-9, finiteOr(v, 0)));
    c.pending = {
      roll: part(p.roll),
      pick: part(p.pick),
      floor: Math.min(2, count(p.floor, 0)),
      luck: Math.min(MAX_LUCK, count(p.luck, 0)),
      checks: count(p.checks, 0),
    };
  }
  c.surgeIn = Math.max(0, Math.min(CREW.SURGE_EVERY_SECONDS, finiteOr(raw.surgeIn, CREW.SURGE_EVERY_SECONDS)));
  return c;
}

function hydrateAdSlots(raw: unknown): Record<AdSlot, AdSlotState> {
  const slots = defaultAdSlots();
  if (!isRecord(raw)) return slots;
  for (const k of Object.keys(slots) as AdSlot[]) {
    const v = raw[k];
    if (!isRecord(v)) continue;
    slots[k] = {
      day: typeof v.day === 'string' ? v.day : '',
      used: Math.max(0, Math.floor(finiteOr(v.used, 0))),
      wait: Math.max(0, Math.min(CONFIG.AD_SLOTS[k].wait, finiteOr(v.wait, 0))),
    };
  }
  return slots;
}

/** The delivered list matters most: losing it could pay a purchase out twice. */
function hydrateStore(raw: unknown, credits: Num): StoreState {
  const store: StoreState = { paid: 0, delivered: [], quotes: {} };
  if (!isRecord(raw)) return store;
  store.paid = Math.max(0, Math.min(credits, finiteOr(raw.paid, 0)));
  if (Array.isArray(raw.delivered)) store.delivered = raw.delivered.filter((x): x is string => typeof x === 'string');
  if (isRecord(raw.quotes)) {
    for (const p of PACKS) {
      const q = finiteOr(raw.quotes[p.id], 0);
      if (q > 0) store.quotes[p.id] = q;
    }
  }
  return store;
}

function hydrateDesk(raw: unknown): DeskState {
  const d = defaultDesk();
  if (!isRecord(raw)) return d;
  d.cellLevel = level(raw.cellLevel, CONFIG.DESK_CELL_MAX_LEVEL);
  d.chemLevel = level(raw.chemLevel, CONFIG.DESK_CHEM_MAX_LEVEL);
  d.buyBelow = orderPrice(raw.buyBelow);
  d.sellAbove = orderPrice(raw.sellAbove);
  if (d.buyBelow !== null && d.sellAbove !== null && d.buyBelow >= d.sellAbove) d.buyBelow = null;
  d.buyArmed = raw.buyArmed !== false;
  d.sellArmed = raw.sellArmed !== false;
  d.log = Array.isArray(raw.log)
    ? raw.log
        .filter(isRecord)
        .map(
          (r): TradeRecord => ({
            kind: r.kind === 'store' ? 'store' : 'release',
            watts: Math.max(0, finiteOr(r.watts, 0)),
            price: Math.max(0, finiteOr(r.price, 0)),
            profit: finiteOr(r.profit, 0),
            byOrder: r.byOrder === true,
          }),
        )
        .slice(-CONFIG.DESK_LOG_SIZE)
    : [];
  d.trades = level(raw.trades, Number.MAX_SAFE_INTEGER);
  d.wins = Math.min(d.trades, level(raw.wins, Number.MAX_SAFE_INTEGER));
  d.ordersFilled = level(raw.ordersFilled, Number.MAX_SAFE_INTEGER);
  d.lifetimeProfit = finiteOr(raw.lifetimeProfit, 0);
  d.bestTrade = Math.max(0, finiteOr(raw.bestTrade, 0));
  return d;
}

/** What a player paid for `owned` Auto-Solvers, unit by unit as the shop priced them. */
export function legacySolverRefund(owned: number): number {
  const n = Math.max(0, Math.min(1000, Math.floor(owned)));
  let total = 0;
  for (let k = 0; k < n; k++) {
    total += Math.round(CONFIG.LEGACY_SOLVER_BASE_COST * Math.pow(CONFIG.LEGACY_SOLVER_COST_GROWTH, k));
  }
  return total;
}

export function serialize(s: GameState): SaveData {
  const owned: Record<Id, number> = {};
  for (const src of Object.values(s.sources)) if (src.owned > 0) owned[src.id] = src.owned;
  return {
    version: SAVE_VERSION,
    tier: s.tier,
    power: s.power,
    runPower: s.runPower,
    rp: s.rp,
    kp: s.kp,
    owned,
    autoPaused: Object.values(s.sources).filter((src) => src.autoPaused).map((src) => src.id),
    purchased: Object.values(s.research).filter((n) => n.purchased).map((n) => n.id),
    committed: s.megaproject.committed,
    stagesAuthorized: s.megaproject.stagesAuthorized,
    megaTotalCost: s.megaproject.totalCost,
    decommissionedStages: s.megaproject.decommissionedStages,
    routePct: s.routePct,
    sellPct: s.sellPct,
    market: { ...s.market, indexHistory: [...s.market.indexHistory] },
    reserve: { ...s.reserve },
    desk: { ...s.desk, log: s.desk.log.map((r) => ({ ...r })) },
    dispatch: { ...s.dispatch },
    grid: { ...s.grid },
    launchWindow: { ...s.launchWindow },
    accretion: { ...s.accretion },
    relay: { ...s.relay },
    credits: s.credits,
    boosts: { ...s.boosts },
    ads: { ...s.ads, slots: { currency: { ...s.ads.slots.currency }, launch: { ...s.ads.slots.launch } } },
    daily: { ...s.daily },
    kpSpent: s.kpSpent,
    pantheon: { ...s.pantheon },
    patron: { ...s.patron },
    quests: [...s.quests],
    store: { paid: s.store.paid, delivered: [...s.store.delivered], quotes: { ...s.store.quotes } },
    socials: [...s.socials],
    crew: {
      posts: { ...s.crew.posts },
      roster: { ...s.crew.roster },
      launches: s.crew.launches,
      refill: s.crew.refill,
      launched: s.crew.launched,
      pity: s.crew.pity,
      wakes: s.crew.wakes,
      surgeIn: s.crew.surgeIn,
      ...(s.crew.pending ? { pending: { ...s.crew.pending } } : {}),
    },
    achievements: [...s.achievements],
    lastSaved: s.lastSaved,
    stats: { ...s.stats },
    hat: s.hat,
  };
}

/** Rebuild a full GameState from content + a validated save's runtime values. */
export function hydrate(save: SaveData): GameState {
  const s = createInitialState(save.lastSaved);
  s.tier = save.tier;
  s.power = save.power;
  s.runPower = save.runPower;
  s.rp = save.rp;
  s.kp = save.kp;
  s.dispatch = {
    charge: Math.max(0, Math.min(1, save.dispatch.charge)),
    peakLeft: Math.max(0, save.dispatch.peakLeft),
    nextPeakIn: Math.max(0, save.dispatch.nextPeakIn),
  };
  s.grid = {
    vLevel: Math.floor(save.grid?.vLevel ?? 0),
    aLevel: Math.max(0, Math.floor(save.grid?.aLevel ?? 0)),
    rLevel: Math.max(0, Math.floor(save.grid?.rLevel ?? 0)),
  };
  s.launchWindow = {
    active: !!save.launchWindow?.active,
    timeLeft: Math.max(0, save.launchWindow?.timeLeft ?? 0),
    nextIn: Math.max(0, save.launchWindow?.nextIn ?? CONFIG.LAUNCH_GAP_MIN_SECONDS),
  };
  s.accretion = {
    feedRate: Math.max(0, Math.min(1, save.accretion?.feedRate ?? 0)),
    heat: Math.max(0, Math.min(1, save.accretion?.heat ?? 0)),
  };
  s.relay = {
    researchAllocation: Math.max(0, Math.min(1, save.relay?.researchAllocation ?? 0)),
  };
  s.lastSaved = save.lastSaved;
  // Named fields, not a spread: old saves carry a retired `puzzlesSolved`.
  s.stats = {
    lifetimePower: save.stats.lifetimePower,
    ascensions: save.stats.ascensions,
    startedAt: save.stats.startedAt,
    strikes: level(save.stats.strikes, Number.MAX_SAFE_INTEGER),
    sparks: level(save.stats.sparks, Number.MAX_SAFE_INTEGER),
    boops: level(save.stats.boops, Number.MAX_SAFE_INTEGER),
    adKp: Math.max(0, finiteOr(save.stats.adKp, 0)),
    meals: level(save.stats.meals, Number.MAX_SAFE_INTEGER),
  };
  s.hat = typeof save.hat === 'string' && HAT_IDS.has(save.hat) ? save.hat : null;
  if (save.tier !== 0) {
    s.sources = {};
    for (const src of buildSources(save.tier)) s.sources[src.id] = src;
    s.megaproject = buildMegaproject(save.tier);
  }
  for (const [id, count] of Object.entries(save.owned)) {
    const src = s.sources[id];
    if (src && typeof count === 'number' && count >= 0) src.owned = Math.floor(count);
  }
  for (const id of save.purchased) {
    const node = s.research[id];
    if (node) node.purchased = true;
  }
  // Restore the stored cost first — the stage/committed clamps below read it.
  // Missing (older save) = keep the freshly built base cost, i.e. grandfathered
  // at the price the run started at.
  if (typeof save.megaTotalCost === 'number' && isFinite(save.megaTotalCost) && save.megaTotalCost > 0) {
    s.megaproject.totalCost = save.megaTotalCost;
  }
  const n = s.megaproject.stages.length;
  // stagesAuthorized < 0 = "derive from progress" sentinel set by the v1→v2
  // migration, which had no way to know the project's totalCost.
  s.megaproject.stagesAuthorized =
    save.stagesAuthorized >= 0
      ? Math.max(1, Math.min(n, Math.floor(save.stagesAuthorized)))
      : Math.max(1, Math.min(n, Math.floor((save.committed / s.megaproject.totalCost) * n) + 1));
  s.megaproject.committed = Math.max(0, Math.min(save.committed, s.megaproject.totalCost));
  // Grandfather old saves: assume already-completed stages were paid, so loading
  // never retroactively dismantles an existing fleet.
  s.megaproject.decommissionedStages =
    typeof save.decommissionedStages === 'number'
      ? Math.max(0, Math.min(s.megaproject.stages.length, Math.floor(save.decommissionedStages)))
      : stagesCompleted(s);
  s.routePct = Math.max(0, Math.min(1, save.routePct));
  s.sellPct = Math.max(0, Math.min(1, save.sellPct ?? 0.6));
  // Enforce the rail invariant: Sell + Project can't exceed 100% of generation.
  if (s.sellPct + s.routePct > 1) s.sellPct = Math.max(0, 1 - s.routePct);
  const rawIndex = save.market?.index;
  s.market = {
    saturation: Math.max(0, save.market?.saturation ?? 0),
    // A pre-v8 save has no index; a neutral 1 is the honest default, and the
    // walk re-diverges within a few seconds of play.
    index: clampIndex(typeof rawIndex === 'number' ? rawIndex : CONFIG.INDEX_MEAN),
    indexHistory: Array.isArray(save.market?.indexHistory)
      ? save.market.indexHistory.filter((n) => typeof n === 'number' && Number.isFinite(n)).map(clampIndex).slice(-CONFIG.INDEX_HISTORY)
      : [],
    sampleIn: Math.max(0, save.market?.sampleIn ?? 0),
  };
  s.reserve = hydrateReserve(save.reserve);
  s.desk = hydrateDesk(save.desk);
  s.credits = Math.max(0, save.credits);
  s.boosts = {
    surgeLeft: Math.max(0, save.boosts?.surgeLeft ?? 0),
    powerLeft: Math.max(0, save.boosts?.powerLeft ?? 0),
    rpLeft: Math.max(0, save.boosts?.rpLeft ?? 0),
  };
  /**
   * Saves written before 1.0.1 carry no `ads` field at all, and a live app makes
   * that the common case rather than an edge one — so every value falls back
   * rather than being required.
   *
   * A restored save never resumes mid-offer: `offer` is dropped on load. An
   * offer is a momentary prompt, and reviving one from a save written hours ago
   * would put a stale card on screen the instant the player returns, which is
   * exactly the interruption the listing promises not to do.
   */
  s.ads = {
    boostCooldown: Math.max(0, save.ads?.boostCooldown ?? 0),
    nextOfferIn: Math.min(CONFIG.AD_OFFER_GAP_MAX_SECONDS, Math.max(0, save.ads?.nextOfferIn ?? CONFIG.AD_OFFER_GAP_MAX_SECONDS)),
    offer: null,
    offerLeft: 0,
    prize: 0,
    stormCooldown: Math.max(0, finiteOr(save.ads?.stormCooldown, 0)),
    crewCooldown: Math.max(0, finiteOr(save.ads?.crewCooldown, 0)),
    slots: hydrateAdSlots(save.ads?.slots),
  };
  s.daily = {
    lastClaimDay: typeof save.daily?.lastClaimDay === 'string' ? save.daily.lastClaimDay : '',
    streak: Math.max(0, Math.floor(save.daily?.streak ?? 0)),
  };
  s.pantheon = hydratePantheon(save.pantheon);
  // Never more than earned: a corrupt kpSpent must not mint a balance.
  s.kpSpent = Math.max(0, Math.min(s.kp, finiteOr(save.kpSpent, 0)));
  s.patron = {
    ads: Math.max(0, Math.floor(finiteOr(save.patron?.ads, 0))),
    day: typeof save.patron?.day === 'string' ? save.patron.day : '',
    today: Math.max(0, Math.floor(finiteOr(save.patron?.today, 0))),
  };
  s.crew = hydrateCrew(save.crew);
  s.store = hydrateStore(save.store, s.credits);
  s.socials = Array.isArray(save.socials) ? SOCIALS.map((x) => x.id).filter((id) => save.socials!.includes(id)) : [];
  const knownQuests = new Set(QUESTS.map((q) => q.id));
  s.quests = Array.isArray(save.quests) ? save.quests.filter((id) => knownQuests.has(id)) : [];
  const knownAchievements = new Set(ACHIEVEMENTS.map((a) => a.id));
  s.achievements = save.achievements.filter((id) => knownAchievements.has(id));
  reapplyPurchasedEffects(s); // restore automation managers
  if (Array.isArray(save.autoPaused)) {
    for (const id of save.autoPaused) {
      const src = s.sources[id];
      if (src) src.autoPaused = true;
    }
  }
  if (s.grid.vLevel < 0) {
    // grandfather sentinel from the v4→v5 migration (see migrate)
    s.grid.vLevel = 0;
    const gen = generationPerSec(s);
    while (transmissionCap(s) < gen && s.grid.vLevel < 99) s.grid.vLevel += 1;
  }
  return s;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

/**
 * Upgrade chain for old saves — never break one silently. v0 (pre-release)
 * lacked stats/routing; v1 had a cooldown-based dispatch and no stage
 * authorization. Synthesize defaults at each step.
 */
export function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  const version = typeof raw.version === 'number' ? raw.version : 0;
  if (version > SAVE_VERSION) throw new Error(`Save version ${version} is newer than this build`);
  let save = raw;
  if (version < 1) {
    save = {
      ...save,
      version: 1,
      routePct: save.routePct ?? 0,
      stats: save.stats ?? {
        lifetimePower: typeof save.runPower === 'number' ? save.runPower : 0,
        ascensions: 0,
        startedAt: typeof save.lastSaved === 'number' ? save.lastSaved : Date.now(),
      },
    };
  }
  if ((save.version as number) < 2) {
    const rest = { ...save };
    delete rest.dispatchReadyAt; // v1's cooldown model is gone
    save = {
      ...rest,
      version: 2,
      dispatch: { charge: 0, peakLeft: 0, nextPeakIn: 240 },
      stagesAuthorized: -1, // sentinel: hydrate derives it from committed progress
    };
  }
  if ((save.version as number) < 3) {
    const stats = isRecord(save.stats) ? save.stats : {};
    save = {
      ...save,
      version: 3,
      credits: 0,
      puzzle: null, // hydrate deals a fresh circuit
      solvers: 0,
      solverProgress: 0,
      boosts: { surgeLeft: 0, powerLeft: 0, rpLeft: 0 },
      daily: { lastClaimDay: '', streak: 0 },
      stats: { ...stats, puzzlesSolved: 0 },
    };
  }
  if ((save.version as number) < 4) {
    save = { ...save, version: 4, achievements: [] };
  }
  // Keyed on the field, not just the version: a half-updated client once wrote
  // a "v5" save without grid, and version-only gating rejected it.
  if ((save.version as number) < 5 || !isRecord(save.grid)) {
    // vLevel −1 = "grandfather" sentinel: hydrate fits enough transformer
    // levels to carry the run's current generation, so the new transmission
    // mechanic pressures future growth instead of kneecapping an old run.
    save = { ...save, version: 5, grid: { vLevel: -1, aLevel: 0, rLevel: 0 } };
  }
  if ((save.version as number) < 6 || !isRecord(save.launchWindow)) {
    save = { ...save, version: 6, ...defaultTierTwistState() };
  }
  // v7 — Dispatch Board. Power stops being the spend currency; CR is. The old
  // banked Watts convert to CR at BASE_PRICE so no value is lost, and the Watt
  // bank is retired to 0. Seed the Sell rail (default 0.6, clamped so it never
  // pushes Sell + Project over 100%); a fresh market starts unsaturated.
  if ((save.version as number) < 7 || typeof save.sellPct !== 'number' || !isRecord(save.market)) {
    const oldPower = typeof save.power === 'number' ? Math.max(0, save.power) : 0;
    const oldCredits = typeof save.credits === 'number' ? Math.max(0, save.credits) : 0;
    const routePct = typeof save.routePct === 'number' ? Math.max(0, Math.min(1, save.routePct)) : 0;
    save = {
      ...save,
      version: 7,
      power: 0,
      credits: oldCredits + oldPower * CONFIG.BASE_PRICE,
      sellPct: Math.max(0, Math.min(1 - routePct, 0.6)),
      market: { saturation: 0 },
    };
  }
  // v8 — the demand index. Purely additive: hydrate defaults a missing index to
  // neutral, so this only needs to stamp the version. Keyed on the field as well
  // as the version, for the same reason as v5 above.
  if ((save.version as number) < 8 || typeof (save.market as { index?: unknown })?.index !== 'number') {
    save = {
      ...save,
      version: 8,
      market: { ...(isRecord(save.market) ? save.market : { saturation: 0 }), index: CONFIG.INDEX_MEAN },
    };
  }
  // v9 — the Futures Desk (a wager) became the Arbitrage Desk (a battery). Any
  // position still open when the mechanic was removed is REFUNDED at its stake:
  // the stake was already deducted on placing, and settling a bet whose rules no
  // longer exist would be arbitrary. Nobody loses money to a feature being cut.
  if ((save.version as number) < 9) {
    const open = (save as { futures?: unknown }).futures;
    const stake =
      isRecord(open) && typeof open.stake === 'number' && Number.isFinite(open.stake) && open.stake > 0
        ? open.stake
        : 0;
    const credits = typeof save.credits === 'number' ? save.credits : 0;
    save = { ...save, version: 9, credits: credits + stake, reserve: { stored: 0, avgPrice: 0 } };
    delete (save as { futures?: unknown }).futures;
  }
  // v10 — the Works closed and the Market took its place. Auto-Solvers are
  // REFUNDED at what they cost, the same principle as v9: nobody loses Credits
  // to a feature being cut. The board, the solvers and the solve count go.
  if ((save.version as number) < 10) {
    const credits = typeof save.credits === 'number' ? save.credits : 0;
    const solvers = typeof save.solvers === 'number' && Number.isFinite(save.solvers) ? save.solvers : 0;
    const rest = { ...save };
    delete rest.puzzle;
    delete rest.solvers;
    delete rest.solverProgress;
    if (isRecord(rest.stats)) {
      const stats = { ...rest.stats };
      delete stats.puzzlesSolved;
      rest.stats = stats;
    }
    save = { ...rest, version: 10, credits: credits + legacySolverRefund(solvers) };
  }
  return save;
}

/** Migrate then structurally validate — reject anything that would corrupt state. */
export function validateSave(raw: unknown): SaveData {
  if (!isRecord(raw)) throw new Error('Save is not an object');
  const m = migrate(raw);
  const numFields = [
    'tier', 'power', 'runPower', 'rp', 'kp', 'committed', 'stagesAuthorized',
    'routePct', 'sellPct', 'lastSaved', 'credits',
  ] as const;
  for (const f of numFields) {
    if (typeof m[f] !== 'number' || !isFinite(m[f] as number)) throw new Error(`Save field "${f}" is invalid`);
  }
  if ((m.tier as number) < 0 || (m.power as number) < 0) throw new Error('Save contains negative values');
  if (!isRecord(m.owned)) throw new Error('Save field "owned" is invalid');
  if (!Array.isArray(m.purchased)) throw new Error('Save field "purchased" is invalid');
  if (!isRecord(m.stats)) throw new Error('Save field "stats" is invalid');
  if (!isRecord(m.dispatch)) throw new Error('Save field "dispatch" is invalid');
  if (!isRecord(m.market)) throw new Error('Save field "market" is invalid');
  if (!isRecord(m.grid)) throw new Error('Save field "grid" is invalid');
  if (!isRecord(m.launchWindow)) throw new Error('Save field "launchWindow" is invalid');
  if (!isRecord(m.accretion)) throw new Error('Save field "accretion" is invalid');
  if (!isRecord(m.relay)) throw new Error('Save field "relay" is invalid');
  if (!isRecord(m.boosts)) throw new Error('Save field "boosts" is invalid');
  if (!isRecord(m.daily)) throw new Error('Save field "daily" is invalid');
  if (!Array.isArray(m.achievements)) throw new Error('Save field "achievements" is invalid');
  return m as unknown as SaveData;
}

const BACKUP_KEY = 'kardashev:backup';
let backupLifetime = -1; // lazily learned from storage on first save

/**
 * Every write goes through here, and it never throws.
 *
 * `localStorage.setItem` can fail for reasons that have nothing to do with us:
 * the quota is full, or the WebView is in a mode that reports storage but
 * refuses writes. An exception escaping a save would abort whatever action
 * triggered it half-done — and, in the autosave interval, do it every 8s.
 */
function writeKey(key: string, value: string): boolean {
  return storageWrite(key, value);
}

/**
 * Whether the most recent write failed — i.e. whether saving is broken *right
 * now*. The UI reads this to warn the player, because the alternative (playing
 * for hours against storage that is silently discarding every save) is the
 * worst outcome this file can produce. It clears again if a later write lands,
 * since a full quota can be freed.
 */
let saveFailed = false;
export const hasSaveFailed = (): boolean => saveFailed;

/** Returns false if progress could NOT be persisted. Never throws. */
export function saveToStorage(s: GameState, now: number = Date.now()): boolean {
  // Couldn't read storage at some point this session (see platform/storage):
  // the save there may be real and simply unseen. Writing now would replace
  // it with whatever this session holds — refuse, and let the UI warn.
  if (storageReadFailed()) {
    saveFailed = true;
    return false;
  }
  s.lastSaved = now;
  const ok = writeKey(SAVE_KEY, JSON.stringify(serialize(s)));
  if (ok) maybeBackup(s);
  saveFailed = !ok;
  return ok;
}

/**
 * Rolling second save with a monotonic guard: a state with LESS lifetime
 * power than the backup never overwrites it. If a code bug ever wipes the
 * main save to a fresh state again, the backup survives indefinitely.
 */
function maybeBackup(s: GameState): void {
  if (backupLifetime < 0) {
    backupLifetime = backupInfo()?.lifetimePower ?? 0;
  }
  if (s.stats.lifetimePower >= backupLifetime) {
    // Only advance the watermark if the write actually landed, so a failed
    // backup is retried next tick instead of being remembered as done.
    if (writeKey(BACKUP_KEY, JSON.stringify(serialize(s)))) {
      backupLifetime = s.stats.lifetimePower;
    }
  }
}

export function backupInfo(): { lastSaved: number; lifetimePower: Num } | null {
  const raw = storageRead(BACKUP_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SaveData;
    return { lastSaved: parsed.lastSaved ?? 0, lifetimePower: parsed.stats?.lifetimePower ?? 0 };
  } catch {
    return null;
  }
}

export function loadBackup(): GameState | null {
  const raw = storageRead(BACKUP_KEY);
  if (!raw) return null;
  try {
    return hydrate(validateSave(JSON.parse(raw)));
  } catch (err) {
    console.error('Backup failed to load', err);
    return null;
  }
}

/** Test seam: forget the cached backup watermark. */
export function resetBackupCache(): void {
  backupLifetime = -1;
}

const RECOVERY_KEY = 'kardashev:recovery';
const RECOVERY_KEEP = 3;

/**
 * Recovery snapshots are written on every failed load and never read back by
 * the game — they exist so a human can rescue a save by hand. Left unbounded
 * they are a slow storage leak, and a load failure that recurs on every launch
 * would fill the quota with full copies of the save until the saves that DO
 * work start failing too. Keep only the newest few.
 */
function pruneRecovery(): void {
  const prefix = `${RECOVERY_KEY}:`;
  const keys = storageKeys().filter((k) => k.startsWith(prefix));
  keys.sort((a, b) => Number(a.slice(prefix.length)) - Number(b.slice(prefix.length)));
  for (const k of keys.slice(0, Math.max(0, keys.length - RECOVERY_KEEP))) storageRemove(k);
}

export function loadFromStorage(): GameState | null {
  const raw = storageRead(SAVE_KEY);
  if (!raw) return null;
  try {
    return hydrate(validateSave(JSON.parse(raw)));
  } catch (err) {
    // NEVER lose a save to a load bug: stash the raw payload so it can be
    // recovered (import it, or a fixed build can re-read it), then start fresh.
    console.error('Failed to load save — preserved under kardashev:recovery', err);
    writeKey(`${RECOVERY_KEY}:${Date.now()}`, raw);
    pruneRecovery();
    return null;
  }
}

export function clearStorage(): void {
  storageRemove(SAVE_KEY);
}

/** Base64 backup string for copy-paste export/import. */
export function exportSave(s: GameState): string {
  return btoa(JSON.stringify(serialize(s)));
}

export function importSave(encoded: string): GameState {
  let json: string;
  try {
    json = atob(encoded.trim());
  } catch {
    throw new Error('Not a valid save string');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Save string is corrupted');
  }
  return hydrate(validateSave(parsed));
}
