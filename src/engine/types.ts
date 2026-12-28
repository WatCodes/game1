export type Num = number; // swap-point for break_infinity.js later
export type Id = string;

/**
 * What a rewarded ad can be traded for: a timed boost, or a crate of minutes
 * already earned. All of it can be had without an ad, so watching one is a
 * shortcut rather than an exclusive — nothing is locked behind it.
 */
export type BoostKind = 'power' | 'rp';
export type CrateKind = 'credits' | 'research';
/** `spark`: a caught golden mouse, offering to pay again. Never rolled at random. */
export type AdOfferKind = BoostKind | CrateKind | 'spark';

export interface PowerSource {
  id: Id;
  name: string;
  tier: number;
  baseCost: Num;
  costGrowth: number;
  baseOutput: Num; // W/s per unit, gross
  baseUpkeep: Num; // W/s of fuel/maintenance drag; unit k costs baseUpkeep×(k−1)
  owned: number;
  unlockedBy?: Id | { tier: number }; // research id or tier gate
  automated?: boolean; // manager purchased (via research)
  autoPaused?: boolean; // player toggled the manager off (manager still owned)
}

export type ResearchEffect =
  | { kind: 'unlockSource'; sourceId: Id }
  | { kind: 'multSource'; sourceId: Id; x: number }
  | { kind: 'multGlobal'; x: number }
  | { kind: 'multRpRate'; x: number }
  | { kind: 'reduceMegaprojectCost'; x: number } // 0..1, fraction removed
  | { kind: 'reduceUpkeep'; x: number } // 0..1, fraction removed from all upkeep
  | { kind: 'increaseOfflineCap'; seconds: number }
  | { kind: 'unlockAutomation'; sourceId: Id }
  // One per Dispatch Board rail (GAME_DESIGN §3.15), so the Lab has real
  // leverage over the live economy rather than only over raw output.
  | { kind: 'multCredits'; x: number } // Sell rail: more CR per Watt sold
  | { kind: 'reduceDemand'; x: number } // Grid rail: 0..1 off the demand floor
  | { kind: 'reduceDecommission'; x: number }; // Project rail: 0..1 off the stage dismantle

export interface ResearchNode {
  id: Id;
  name: string;
  desc: string;
  tier: number;
  cost: Num; // RP
  prereqs: Id[];
  effect: ResearchEffect;
  purchased?: boolean;
}

export interface MegaprojectStage {
  reward: number; // permanent (this run) multiplier granted on stage completion
  label: string;
}

export interface Megaproject {
  id: Id;
  name: string;
  tier: number;
  totalCost: Num; // Power to complete (before research reductions)
  rpCost: Num; // total RP to authorize stages 2..n (stage 1 is free)
  stages: MegaprojectStage[];
  stageResearch: (Id | null)[]; // research required before a stage can be authorized
  completionReward: number; // global mult while complete (this run)
  committed: Num; // runtime progress
  stagesAuthorized: number; // stages cleared to receive power (starts at 1)
  decommissionedStages: number; // stages whose source-dismantle cost already fired
}

/**
 * Stored Watts held back from the market, with the average price paid for them.
 *
 * This replaced a futures *wager* deliberately. A stake on a random outcome is
 * gambling however it's dressed — Apple's "simulated gambling" definition covers
 * betting virtual currency on races, and betting on a price tick is the same
 * shape. Holding an asset and choosing when to sell is not: there is no stake at
 * risk, no forced settlement, and no clock. The player can always wait.
 */
export interface ReserveState {
  stored: Num; // Watts in the battery
  avgPrice: number; // CR/W cost basis, for honest profit/loss reporting
}

/** One line of the Market's trade log. */
export interface TradeRecord {
  kind: 'store' | 'release';
  watts: Num;
  price: number; // CR/W at the moment of the trade
  profit: Num; // releases only (0 for a store); negative is reported, not hidden
  byOrder: boolean; // filled by a standing order rather than a tap
}

/**
 * The Market's permanent side: upgrades, standing orders and the record.
 * Survives ascension, like Credits — it is the player's trading desk, not the
 * era's grid. Design: docs/MARKET.md.
 */
export interface DeskState {
  cellLevel: number; // battery capacity upgrades
  chemLevel: number; // round-trip efficiency upgrades
  buyBelow: number | null; // standing order: store when the price is at or below this
  sellAbove: number | null; // standing order: release when it is at or above this
  // An order fires once as the price enters its zone, then re-arms only after
  // the price leaves it — see tickOrders.
  buyArmed: boolean;
  sellArmed: boolean;
  log: TradeRecord[]; // newest last, capped at DESK_LOG_SIZE
  trades: number; // releases closed
  wins: number; // releases closed at a profit
  ordersFilled: number;
  lifetimeProfit: Num; // net, losses included
  bestTrade: Num;
}

export interface KardashevTier {
  index: number;
  era: string;
  scaleCopy: string; // "a single household" — rendered as "Powering: X"
  baseCostMult: number;
  kpDivisor: Num; // baseline lifetime run-power for the KP payout formula
  kardashevLabel?: string; // "Type I" etc.
}

/** Tired cats, managers and the Catapult (docs/CREW.md). Survives ascension. */
export interface CrewState {
  // Keyed by slot (position in the era's source list), never by source id.
  energy: Record<number, number>; // 0..1, absent = rested; not saved
  nap: Record<number, number>; // seconds asleep; not saved
  posts: Record<number, Id>; // slot → manager id
  roster: Record<Id, number>; // manager id → level
  launches: number; // ready to fire
  refill: number; // seconds toward the next free launch
  launched: number; // lifetime count
  pity: number; // launches since the last Epic or better
  wakes: number; // lifetime count
  surgeIn: number; // seconds until a posted Legendary lights a surge
  pending?: PendingLaunch; // an urn in the air
}

/** A launch that has been paid for and rolled, but hasn't landed (engine/crew.ts). */
export interface PendingLaunch {
  roll: number; // 0..1: how far, before luck
  pick: number; // 0..1: which manager of that rarity
  floor: number; // lowest rarity it can land on
  luck: number; // points from skill checks so far
  checks: number; // how many have been taken
}

export type AdSlot = 'currency' | 'launch';
export interface AdSlotState {
  day: string; // local day `used` counts for
  used: number;
  wait: number; // seconds until the next one
}

/** Real-money purchases (engine/store.ts). */
export interface StoreState {
  paid: Num; // bought Credits not yet spent; earned ones always go first
  delivered: string[]; // transactions already paid out, newest last
  quotes: Record<Id, Num>; // pack id → amount shown when its purchase began
}

export interface GameState {
  version: number;
  tier: number;
  power: Num;
  runPower: Num; // lifetime power this run — drives global milestones + KP, resets on ascend
  rp: Num;
  kp: number; // Kardashev Points (permanent)
  sources: Record<Id, PowerSource>; // current tier's sources only
  research: Record<Id, ResearchNode>; // all tiers — purchases are permanent
  megaproject: Megaproject; // current tier's project
  // Dispatch Board: generation is split across three rails (must sum to ≤1).
  // routePct = Project rail; sellPct = Sell-to-market rail; the remainder
  // (1 − sellPct − routePct) is the Grid rail, which must cover the demand
  // floor or the run takes a brownout penalty.
  routePct: number; // % of generation routed to the megaproject (0..1)
  sellPct: number; // % of generation sold to the grid for CR (0..1)
  market: {
    saturation: number; // ≥0; rises as you sell, decays back; depresses price
    /**
     * Exogenous demand — the half of the price the player does NOT control.
     * Mean-reverts toward 1 on a random walk. Without it the market only ever
     * reacted to the Sell slider, which made the "live economy" inert and made
     * betting on the price a free win (slide Sell to 0, price always rises).
     */
    index: number;
    /** Recent index samples, newest last — drives the Agora chart. Capped. */
    indexHistory: number[];
    /** Seconds until the next history sample is taken. */
    sampleIn: number;
  };
  /** The battery: Watts bought off your own grid, awaiting a better price. */
  reserve: ReserveState;
  desk: DeskState;
  dispatch: {
    charge: number; // 0..1, builds over time; firing spends it
    peakLeft: number; // seconds remaining of an active peak-demand window
    nextPeakIn: number; // seconds until the next window opens
  };
  // Delivery infrastructure — rebuilt each run, like sources
  grid: { vLevel: number; aLevel: number; rLevel: number };
  // Per-tier mechanical twists (GAME_DESIGN §8) — inert outside their tier,
  // reset on ascend like grid
  launchWindow: { active: boolean; timeLeft: number; nextIn: number }; // T3
  accretion: { feedRate: number; heat: number }; // T5
  relay: { researchAllocation: number }; // T6
  // Shop meta-economy — persists through ascension, like KP
  credits: number;
  boosts: {
    surgeLeft: number; // seconds of ×SURGE_MULT power, lit by profitable Market releases
    powerLeft: number; // seconds of shop ×2 power boost
    rpLeft: number; // seconds of shop ×2 RP boost
  };
  /**
   * Rewarded-ad pacing. Timers only — nothing here grants anything on its own.
   *
   * `offer` is the opt-in prompt the player may take or dismiss; it is never a
   * modal and never blocks input, because the store listing promises no forced
   * ads. A `null` offer simply means none is on screen.
   */
  ads: {
    boostCooldown: number; // seconds until a free ad-funded boost is offered again
    nextOfferIn: number; // seconds until the next offer surfaces
    offer: AdOfferKind | null; // what is currently on the table, if anything
    offerLeft: number; // seconds before an ignored offer withdraws itself
    prize: Num; // what a `spark` offer pays; 0 otherwise
    stormCooldown: number; // seconds until an ad can call the next storm
    crewCooldown: number; // seconds until an ad can hire the next Wonder crew
    slots: Record<AdSlot, AdSlotState>; // videos with a daily allowance
  };
  daily: { lastClaimDay: string; streak: number }; // local YYYY-MM-DD
  // docs/LEGACY.md — everything below survives ascension.
  kpSpent: number; // KP spent in the Pantheon; `kp` stays the lifetime total
  pantheon: Record<Id, number>; // gift id → level bought
  patron: { ads: number; day: string; today: number }; // finished ads: total, and today's count
  quests: Id[]; // quest ids completed, in order
  store: StoreState;
  socials: Id[]; // accounts visited, each paid once
  crew: CrewState;
  achievements: Id[]; // earned records — permanent, +bonus each
  lastSaved: number; // epoch ms
  stats: {
    lifetimePower: Num;
    ascensions: number;
    startedAt: number;
    // Counts of small pleasures. They feed Records and nothing else.
    strikes: number; // altar fired
    sparks: number; // spark mice caught
    boops: number; // cats petted
    adKp: number; // Kardashev Points that came from ads, kept off the leaderboard
    meals: number; // bowls filled
  };
  /** What Walter is wearing (content/wardrobe.ts), or null. Purely cosmetic. */
  hat: Id | null;
}
