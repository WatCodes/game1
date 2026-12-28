import { create } from 'zustand';
import type { AdOfferKind, BoostKind, GameState, Id, MegaprojectStage, Num, PendingLaunch, TradeRecord } from '../engine/types';
import { canWatchForBoost, claimOffer, clearOffer, callStorm, canCallStorm, crewWork, grantAdBoost, grantOffer, hireCrew, isBoost, offerAmount, offerSpark, adSlotLeft, currencyAdAmount, spendAdSlot } from '../engine/adOffers';
import { tutorialSnapshot } from '../engine/tutorial';
import { CONFIG } from '../content/config';
import { getTier } from '../content/tiers';
import { createInitialState } from '../engine/state';
import {
  buy,
  buyDispatchRecharge,
  catchSpark,
  deliveredGain,
  dispatchRechargeCost,
  fireDispatch,
  generationPerSec,
  isSourceUnlocked,
  maxAffordable,
  nextCost,
  nextUnitNet,
  powerPerSec,
  restedPowerPerSec,
  sourceNet,
  sourceUpkeep,
} from '../engine/economy';
import {
  brownoutMult,
  brownoutShortfall,
  creditsPerSec,
  demandFloor,
  gridFraction,
  gridPrice,
  marketIndex,
} from '../engine/market';
import {
  arbitrageUnlocked,
  buyDeskUpgrade,
  chargeReserve,
  deskUpgradeCost,
  deskUpgradeMaxed,
  maxChargeWatts,
  releaseReserve,
  reserveCapacity,
  reserveEfficiency,
  setOrder,
  type DeskUpgrade,
} from '../engine/arbitrage';
import { effectiveRoutePct, effectiveSellPct, isUnlocked, setRail } from '../engine/unlocks';
import { nextObjective, type Objective } from '../engine/objectives';
import { buyPack, loadPrices, startPurchases } from '../platform/purchases';
import { claimSocial, deliverPack, earnedCredits, hasResearchToBuy, packAmount, quotePack, socialAmount } from '../engine/store';
import { PACKS, SOCIALS } from '../content/monetization';
import { showRewardedAd, shouldGrantReward, type RewardResult } from '../platform/ads';
import { buyGift, canBuyGift, giftCost, giftLevel, isGiftUnlocked, kpBalance } from '../engine/pantheon';
import { patronCapReached, patronCountedToday, patronTier, recordFinishedAd } from '../engine/patron';
import { advanceQuests, currentQuest, questReward, skipQuest } from '../engine/quests';
import { GIFTS, GIFT_BY_ID } from '../content/pantheon';
import type { QuestTarget } from '../content/quests';
import {
  bindingConstraint,
  buyGridUpgrade,
  displayAmps,
  displayVolts,
  gridUpgradeCost,
  lossFraction,
  transmissionCap,
  type GridLane,
} from '../engine/grid';
import { gridLaneNames } from '../content/grid';
import { accretionOutputMult, accretionUpkeepMult, launchCostMult, relayPowerMult, relayRpMult, setFeedRate, setRelayAllocation } from '../engine/tierTwists';
import {
  nextGlobalMilestone,
  globalMilestoneCount,
  nextSourceMilestone,
  prestigeMult,
  sourceMilestoneMult,
} from '../engine/formulas';
import {
  buyResearch,
  isResearchAvailable,
  researchModifiers,
  researchRate,
} from '../engine/research';
import {
  authorizeStage,
  authorizedBoundary,
  canAuthorizeStage,
  decommissionFraction,
  effectiveCost,
  isMegaprojectComplete,
  megaprojectProgress,
  nextStageResearchBlock,
  stageRpCost,
  stagesCompleted,
} from '../engine/megaproject';
import { ascendBonus, grantAscendBonus, ascend, canAscend, projectedKp } from '../engine/ascension';
import {
  buyLaunch,
  crewMult,
  energyOf,
  launchPrice,
  managersOn,
  postManager,
  scoreCheck,
  settleLaunch,
  startLaunch,
  wakeCat,
  type LaunchResult,
  type WakeResult,
} from '../engine/crew';
import { CREW, MANAGER_BY_ID } from '../content/crew';
import { creditOffline, type OfflineSummary } from '../engine/offline';
import { tick } from '../engine/loop';
import {
  buyPowerBoost,
  buyRpBoost,
  canClaimDaily,
  claimDaily,
  dailyPayout,
  dayKey,
} from '../engine/shop';
import { ACHIEVEMENTS } from '../content/achievements';
import { WARDROBE } from '../content/wardrobe';
import { achievementMult } from '../engine/achievements';
import {
  clearStorage,
  exportSave,
  importSave,
  loadBackup,
  loadFromStorage,
  saveToStorage,
} from './save';
import { formatPower, formatShort, formatTime } from '../engine/format';
import { fx } from '../ui/feedback';
import { maybeAskForReview } from '../platform/review';

// ---------------------------------------------------------------------------
// Authoritative state: a module-level mutable object the loop ticks at 20 Hz.
// React never subscribes to it — only to the throttled `display` snapshot.
// ---------------------------------------------------------------------------

export const game: GameState = loadFromStorage() ?? createInitialState();
/**
 * How many times the altar has fired this session. Session-only on purpose: its
 * one reader is the tutorial's altar beat, which needs "did they channel since I
 * appeared?", not a lifetime statistic — so it stays out of the save format.
 */
let dispatchCount = 0;

const initialOffline: OfflineSummary | null = creditOffline(game, Date.now());

// --- Display snapshot types ---

export interface SourceView {
  id: Id;
  name: string;
  owned: number;
  unlocked: boolean;
  cost1: Num;
  cost10: Num;
  nextCount: number; // units to reach the next ×2 count milestone
  nextCost: Num;
  maxCount: number;
  maxCost: Num;
  // Delivered W/s the grid gains from each buy option (post-cap, post-loss).
  gain1: Num;
  gain10: Num;
  gainNext: Num;
  gainMax: Num;
  output: Num; // net W/s of this line before global mults
  upkeep: Num; // W/s lost to fuel/maintenance
  nextUnitNet: Num; // net gain of buying one more; ≤0 = curtails
  milestoneMult: number;
  toNextMilestone: number;
  nextMilestoneAt: number;
  automated: boolean;
  autoPaused: boolean;
}

export interface ResearchView {
  id: Id;
  name: string;
  desc: string;
  tier: number;
  cost: Num;
  prereqs: Id[]; // raw ids, drives graph edges
  purchased: boolean;
  available: boolean;
  affordable: boolean;
  missingPrereqs: string[];
  projectCritical: boolean; // a megaproject stage is gated behind this node
  kind: string; // effect kind, which picks the node's icon
}

export interface StageView extends MegaprojectStage {
  complete: boolean;
}

/** One generator line as the crew sees it. Slot = position in the source list. */
export interface CrewSlotView {
  slot: number;
  name: string;
  owned: number;
  unlocked: boolean;
  energy: number; // 0..1
  asleep: boolean;
  mult: number; // manager multiplier while awake
  post: Id | null; // the manager stationed here
  helpers: Id[]; // everyone covering it, neighbouring Epics included
}

export interface DisplaySnapshot {
  // No `power`: the Watt bank is retired (§3.15). Generation is a rate (`pps`)
  // and money is `credits`.
  pps: Num;
  rp: Num;
  rpRate: number;
  kp: number;
  prestige: number;
  tier: number;
  era: string;
  scaleCopy: string;
  kardashevLabel?: string;
  runPower: Num;
  globalMilestones: number;
  nextGlobalAt: Num;
  sources: SourceView[];
  research: ResearchView[];
  mega: {
    name: string;
    committed: Num;
    total: Num;
    boundary: Num; // authorized power ceiling
    progress: number;
    stages: StageView[];
    stagesAuthorized: number;
    nextStageRp: Num;
    canAuthorize: boolean;
    authBlockedBy: string | null; // research name blocking the next stage
    complete: boolean;
    routePct: number;
    decommissionPct: number; // fraction of the fleet the NEXT stage will dismantle
  };
  // Progressive disclosure — which systems the player has met yet.
  unlocks: { crew: boolean; board: boolean; gridDemand: boolean; transmission: boolean };
  objective: Objective | null; // the single "what now?" line
  /** The quest chain's head — shown in place of `objective` until the chain runs out. */
  quest: { id: Id; text: string; target: QuestTarget; reward: number; skippable: boolean } | null;
  /** docs/CREW.md */
  crew: {
    slots: CrewSlotView[];
    roster: Record<Id, number>;
    launches: number;
    refillIn: number | null; // seconds to the next free launch; null when full
    launched: number;
    price: Num; // CR for an extra launch
    canBuy: boolean; // enough earned Credits; bought ones don't count (docs/STORE.md)
    video: { left: number; wait: number }; // launches a video can still pay today
    pityIn: number; // Epic or better is guaranteed within this many launches
    allAsleep: boolean;
  };
  /** docs/LEGACY.md */
  pantheon: {
    balance: number; // KP available to spend
    gifts: {
      id: Id; god: string; name: string; desc: string; level: number; max: number;
      cost: number; unlocked: boolean; unlockTier: number; affordable: boolean;
    }[];
  };
  patron: { ads: number; tier: number; today: number; cap: number; capReached: boolean; tier1: number; tier2: number };
  // The Dispatch Board: how live generation is split, and the market it sells into.
  board: {
    sellPct: number; // Sell rail (0..1)
    projPct: number; // Project rail (= routePct)
    gridPct: number; // Grid rail (remainder)
    price: number; // CR per Watt right now
    creditsPerSec: number; // CR/s the Sell rail is minting
    demand: Num; // W/s the grid rail must cover
    gridSupply: Num; // W/s currently on the grid rail
    browned: boolean; // grid rail below demand → brownout
    brownoutPct: number; // % output lost to brownout
  };
  /** The Market (rail): store Watts cheap, release them dear. docs/MARKET.md. */
  market: {
    unlocked: boolean;
    unlockAt: Num; // lifetime W·s at which it opens
    lifetimePower: Num;
    index: number; // current demand index
    history: number[]; // recent samples for the chart, newest last
    price: number; // CR/W right now — what a charge costs and a release pays
    stored: Num; // Watts in the battery
    capacity: Num;
    avgPrice: number; // cost basis of what's held
    maxCharge: Num; // Watts affordable AND fitting right now
    efficiency: number;
    /** Realised now if released: proceeds − cost basis. Negative = hold longer. */
    unrealised: Num;
    buyBelow: number | null;
    sellAbove: number | null;
    upgrades: Record<DeskUpgrade, { level: number; max: number; cost: Num; maxed: boolean; affordable: boolean }>;
    log: TradeRecord[]; // newest last
    trades: number;
    wins: number;
    ordersFilled: number;
    lifetimeProfit: Num;
    bestTrade: Num;
  };
  ascend: { can: boolean; projected: number; nextEra: string; nextScale: string };
  dispatch: { charge: number; canFire: boolean; hasGeneration: boolean; peakActive: boolean; peakLeft: number };
  ads: { canWatch: boolean; cooldownLeft: number; offer: AdOfferKind | null; amount: Num; canStorm: boolean; crewWork: Num; crewIn: number };
  /** docs/STORE.md */
  store: {
    packs: Record<Id, Num>; // what each pack pays right now
    studying: boolean; // research is still worth having
    video: { left: number; limit: number; wait: number; credits: Num; research: Num };
    social: Num;
    visited: Id[];
  };
  tutorial: ReturnType<typeof tutorialSnapshot>;
  /** Channels fired this session. The altar beat watches it; nothing is saved. */
  dispatchCount: number;
  credits: number;
  boosts: { surgeLeft: number; powerLeft: number; rpLeft: number };
  shop: {
    canClaimDaily: boolean;
    streak: number;
    nextReward: number; // today's claim (or tomorrow's if already claimed)
    rechargeCost: number; // Spinning Reserve's live price — see dispatchRechargeCost
  };
  achievements: { id: Id; name: string; desc: string; earned: boolean }[];
  achievementMult: number;
  /** Walter's hat, and the counts the Colony page shows. */
  hat: Id | null;
  counts: { strikes: number; sparks: number; boops: number; meals: number };
  lifetimePower: Num;
  grid: {
    generation: Num;
    cap: Num;
    lossFrac: number;
    volts: Num;
    amps: Num;
    binding: 'generation' | 'transmission';
    lanes: { lane: 'v' | 'a' | 'r'; name: string; level: number; cost: Num; affordable: boolean }[];
  };
  tierTwist:
    | { kind: 'none' }
    | { kind: 'launchWindow'; active: boolean; timeLeft: number; nextIn: number; surchargePct: number }
    | { kind: 'accretion'; feedRate: number; heat: number; outputBonusPct: number; upkeepPenaltyPct: number }
    | { kind: 'relay'; allocation: number; powerPenaltyPct: number; rpBonusPct: number };
}

export interface Toast {
  id: number;
  kind: 'milestone' | 'research' | 'stage' | 'ascend' | 'info' | 'error';
  text: string;
  /** The second, quieter line. */
  detail?: string;
}

function questView(s: GameState): DisplaySnapshot['quest'] {
  const q = currentQuest(s);
  return q ? { id: q.id, text: q.text, target: q.target, reward: questReward(s, q), skippable: !!q.skippable } : null;
}

function buildDisplay(s: GameState): DisplaySnapshot {
  const mods = researchModifiers(s);
  const tier = getTier(s.tier);
  const next = getTier(s.tier + 1);
  const done = stagesCompleted(s, mods);
  const authBlock = nextStageResearchBlock(s);
  const launchMult = launchCostMult(s);
  const pps = powerPerSec(s, mods);
  // Research the current megaproject's stages are gated behind — highlighted in
  // the Lab so "what unblocks my build?" is answerable at a glance.
  const projectNeeds = new Set(s.megaproject.stageResearch.filter((id): id is Id => !!id));
  return {
    pps,
    rp: s.rp,
    rpRate: researchRate(s),
    kp: s.kp,
    prestige: prestigeMult(s.kp),
    tier: s.tier,
    era: tier.era,
    scaleCopy: tier.scaleCopy,
    kardashevLabel: tier.kardashevLabel,
    runPower: s.runPower,
    globalMilestones: globalMilestoneCount(s.runPower),
    nextGlobalAt: nextGlobalMilestone(s.runPower),
    sources: Object.values(s.sources).map((src) => {
      const toNext = nextSourceMilestone(src.owned) - src.owned;
      const maxN = maxAffordable(src, s.credits, launchMult);
      return {
        id: src.id,
        name: src.name,
        owned: src.owned,
        unlocked: isSourceUnlocked(s, src, mods),
        cost1: nextCost(src, 1, launchMult),
        cost10: nextCost(src, 10, launchMult),
        nextCount: toNext,
        nextCost: nextCost(src, toNext, launchMult),
        maxCount: maxN,
        maxCost: nextCost(src, Math.max(1, maxN), launchMult),
        gain1: deliveredGain(s, src, 1, mods),
        gain10: deliveredGain(s, src, 10, mods),
        gainNext: deliveredGain(s, src, toNext, mods),
        gainMax: deliveredGain(s, src, Math.max(1, maxN), mods),
        output: sourceNet(src, mods),
        upkeep: sourceUpkeep(src, mods),
        nextUnitNet: nextUnitNet(src, mods),
        milestoneMult: sourceMilestoneMult(src.owned),
        toNextMilestone: toNext,
        nextMilestoneAt: nextSourceMilestone(src.owned),
        automated: !!src.automated,
        autoPaused: !!src.autoPaused,
      };
    }),
    research: Object.values(s.research)
      .filter((n) => n.tier <= s.tier)
      .map((n) => ({
        id: n.id,
        name: n.name,
        desc: n.desc,
        tier: n.tier,
        cost: n.cost,
        prereqs: n.prereqs,
        purchased: !!n.purchased,
        available: isResearchAvailable(s, n),
        affordable: s.rp >= n.cost,
        missingPrereqs: n.prereqs.filter((p) => !s.research[p]?.purchased).map((p) => s.research[p]?.name ?? p),
        projectCritical: projectNeeds.has(n.id) && !n.purchased,
        kind: n.effect.kind,
      })),
    mega: {
      name: s.megaproject.name,
      committed: s.megaproject.committed,
      total: effectiveCost(s, mods),
      boundary: authorizedBoundary(s, mods),
      progress: megaprojectProgress(s, mods),
      stages: s.megaproject.stages.map((st, i) => ({ ...st, complete: i < done })),
      stagesAuthorized: s.megaproject.stagesAuthorized,
      nextStageRp: stageRpCost(s),
      canAuthorize: canAuthorizeStage(s),
      authBlockedBy: authBlock ? (s.research[authBlock]?.name ?? authBlock) : null,
      complete: isMegaprojectComplete(s, mods),
      routePct: s.routePct,
      decommissionPct: done < s.megaproject.stages.length ? decommissionFraction(done, mods.decommissionMult) : 0,
    },
    unlocks: {
      crew: isUnlocked(s, 'crew'),
      board: isUnlocked(s, 'board'),
      gridDemand: isUnlocked(s, 'gridDemand'),
      transmission: isUnlocked(s, 'transmission'),
    },
    objective: nextObjective(s),
    quest: questView(s),
    crew: buildCrewView(s, mods),
    pantheon: {
      balance: kpBalance(s),
      gifts: GIFTS.map((g) => {
        const level = giftLevel(s, g.id);
        return {
          id: g.id, god: g.god, name: g.name, desc: g.desc, level, max: g.maxLevel,
          cost: giftCost(s, g.id), unlocked: isGiftUnlocked(s, g.id), unlockTier: g.unlockTier,
          affordable: canBuyGift(s, g.id),
        };
      }),
    },
    patron: {
      ads: s.patron.ads,
      tier: patronTier(s),
      today: patronCountedToday(s),
      cap: CONFIG.PATRON_DAILY_CAP,
      capReached: patronCapReached(s),
      tier1: CONFIG.PATRON_TIER1_ADS,
      tier2: CONFIG.PATRON_TIER2_ADS,
    },
    board: {
      sellPct: effectiveSellPct(s),
      projPct: effectiveRoutePct(s),
      gridPct: gridFraction(s),
      price: gridPrice(s),
      creditsPerSec: creditsPerSec(s, pps, mods.creditMult),
      demand: demandFloor(pps, mods.demandMult),
      gridSupply: gridFraction(s) * pps,
      browned: brownoutShortfall(s, mods.demandMult) > 0,
      brownoutPct: Math.round((1 - brownoutMult(s, mods.demandMult)) * 100),
    },
    market: buildMarketView(s),
    ascend: {
      can: canAscend(s),
      projected: projectedKp(s),
      nextEra: next.era,
      nextScale: next.scaleCopy,
    },
    dispatch: {
      charge: s.dispatch.charge,
      /**
       * Generation matters as much as charge. `fireDispatch` sells a burst of
       * `pps × DISPATCH_SECONDS × charge`, so with no generators the burst is
       * zero and it bails on `gained <= 0` — silently, leaving the charge intact.
       *
       * That is precisely the state a new player is in, and the intro tells them
       * to tap the altar first. The button glowed, said TAP TO CHANNEL, and did
       * nothing until they happened to buy a kneader. Reported as "Channel
       * doesn't work", and they were right.
       */
      canFire: s.dispatch.charge >= CONFIG.DISPATCH_MIN_CHARGE && pps > 0,
      hasGeneration: pps > 0,
      peakActive: s.dispatch.peakLeft > 0,
      peakLeft: s.dispatch.peakLeft,
    },
    tutorial: tutorialSnapshot(s),
    dispatchCount,
    ads: {
      canWatch: s.ads.boostCooldown <= 0,
      cooldownLeft: s.ads.boostCooldown,
      offer: s.ads.offer,
      amount: s.ads.offer ? offerAmount(s, s.ads.offer) : 0,
      canStorm: canCallStorm(s),
      crewWork: crewWork(s),
      crewIn: s.ads.crewCooldown,
    },
    store: {
      packs: Object.fromEntries(PACKS.map((p) => [p.id, packAmount(s, p)])),
      studying: hasResearchToBuy(s),
      video: {
        left: adSlotLeft(s, 'currency'),
        limit: CONFIG.AD_SLOTS.currency.limit,
        wait: s.ads.slots.currency.wait,
        credits: currencyAdAmount(s, 'credits'),
        research: currencyAdAmount(s, 'research'),
      },
      social: socialAmount(s),
      visited: s.socials,
    },
    credits: s.credits,
    boosts: { ...s.boosts },
    shop: buildShopView(s),
    achievements: ACHIEVEMENTS.map((a) => ({ id: a.id, name: a.name, desc: a.desc, earned: s.achievements.includes(a.id) })),
    achievementMult: achievementMult(s),
    hat: s.hat,
    counts: { strikes: s.stats.strikes, sparks: s.stats.sparks, boops: s.stats.boops, meals: s.stats.meals },
    lifetimePower: s.stats.lifetimePower,
    grid: buildGridView(s, mods),
    tierTwist: buildTierTwistView(s),
  };
}

/** CR/s with everyone awake — what launch prices and refunds are quoted in. */
const restedIncome = (s: GameState, mods = researchModifiers(s)): Num =>
  creditsPerSec(s, restedPowerPerSec(s, mods), mods.creditMult);

function buildCrewView(s: GameState, mods: ReturnType<typeof researchModifiers>): DisplaySnapshot['crew'] {
  const slots = Object.values(s.sources).map((src, slot): CrewSlotView => {
    const energy = energyOf(s, slot);
    const helpers = managersOn(s, slot);
    return {
      slot,
      name: src.name,
      owned: src.owned,
      unlocked: isSourceUnlocked(s, src, mods),
      energy,
      asleep: src.owned > 0 && energy <= 0,
      mult: energy > 0 ? crewMult(s, slot) : 1,
      post: s.crew.posts[slot] ?? null,
      helpers,
    };
  });
  const working = slots.filter((x) => x.owned > 0);
  return {
    slots,
    roster: { ...s.crew.roster },
    launches: s.crew.launches,
    refillIn: s.crew.launches >= CREW.LAUNCH_REFILL_MAX ? null : CREW.LAUNCH_REFILL_SECONDS - s.crew.refill,
    launched: s.crew.launched,
    price: launchPrice(restedIncome(s, mods)),
    canBuy: earnedCredits(s) >= launchPrice(restedIncome(s, mods)),
    video: { left: adSlotLeft(s, 'launch'), wait: s.ads.slots.launch.wait },
    pityIn: Math.max(1, CREW.PITY - s.crew.pity),
    allAsleep: working.length > 0 && working.every((x) => x.asleep),
  };
}

function buildTierTwistView(s: GameState): DisplaySnapshot['tierTwist'] {
  if (s.tier === 3) {
    return {
      kind: 'launchWindow',
      active: s.launchWindow.active,
      timeLeft: s.launchWindow.timeLeft,
      nextIn: s.launchWindow.nextIn,
      surchargePct: Math.round((CONFIG.LAUNCH_SURCHARGE - 1) * 100),
    };
  }
  if (s.tier === 5) {
    return {
      kind: 'accretion',
      feedRate: s.accretion.feedRate,
      heat: s.accretion.heat,
      outputBonusPct: Math.round((accretionOutputMult(s) - 1) * 100),
      upkeepPenaltyPct: Math.round((accretionUpkeepMult(s) - 1) * 100),
    };
  }
  if (s.tier === 6) {
    return {
      kind: 'relay',
      allocation: s.relay.researchAllocation,
      powerPenaltyPct: Math.round((1 - relayPowerMult(s)) * 100),
      rpBonusPct: Math.round((relayRpMult(s) - 1) * 100),
    };
  }
  return { kind: 'none' };
}

function buildMarketView(s: GameState): DisplaySnapshot['market'] {
  const price = gridPrice(s);
  const efficiency = reserveEfficiency(s);
  const { stored, avgPrice } = s.reserve;
  const upgrade = (kind: DeskUpgrade, level: number, max: number) => {
    const cost = deskUpgradeCost(s, kind);
    const maxed = deskUpgradeMaxed(s, kind);
    return { level, max, cost, maxed, affordable: !maxed && s.credits >= cost };
  };
  return {
    unlocked: arbitrageUnlocked(s),
    unlockAt: CONFIG.UNLOCK_BOARD_POWER,
    lifetimePower: s.stats.lifetimePower,
    index: marketIndex(s),
    history: s.market.indexHistory,
    price,
    stored,
    capacity: reserveCapacity(s),
    avgPrice,
    maxCharge: maxChargeWatts(s),
    efficiency,
    // What releasing everything would actually net, efficiency included — the
    // number the player needs to decide "hold or sell", shown even when negative.
    unrealised: stored > 0 ? stored * price * efficiency - stored * avgPrice : 0,
    buyBelow: s.desk.buyBelow,
    sellAbove: s.desk.sellAbove,
    upgrades: {
      cells: upgrade('cells', s.desk.cellLevel, CONFIG.DESK_CELL_MAX_LEVEL),
      chemistry: upgrade('chemistry', s.desk.chemLevel, CONFIG.DESK_CHEM_MAX_LEVEL),
    },
    log: s.desk.log.map((r) => ({ ...r })),
    trades: s.desk.trades,
    wins: s.desk.wins,
    ordersFilled: s.desk.ordersFilled,
    lifetimeProfit: s.desk.lifetimeProfit,
    bestTrade: s.desk.bestTrade,
  };
}

function buildGridView(s: GameState, mods: ReturnType<typeof researchModifiers>): DisplaySnapshot['grid'] {
  const generation = generationPerSec(s, mods);
  const names = gridLaneNames(s.tier);
  const levels = [s.grid.vLevel, s.grid.aLevel, s.grid.rLevel];
  return {
    generation,
    cap: transmissionCap(s),
    lossFrac: lossFraction(s),
    volts: displayVolts(s),
    amps: displayAmps(s),
    binding: bindingConstraint(s, generation),
    lanes: (['v', 'a', 'r'] as const).map((lane, i) => {
      const cost = gridUpgradeCost(s, lane);
      return { lane, name: names[i], level: levels[i], cost, affordable: s.credits >= cost };
    }),
  };
}

function buildShopView(s: GameState): DisplaySnapshot['shop'] {
  const now = Date.now();
  const claimable = canClaimDaily(s, now);
  // The streak the NEXT claim will pay out at: continues if the last claim was
  // within the grace window (yesterday or the day before), or today already.
  const continues =
    !claimable ||
    s.daily.lastClaimDay === dayKey(now - 86_400_000) ||
    s.daily.lastClaimDay === dayKey(now - 2 * 86_400_000);
  return {
    canClaimDaily: claimable,
    streak: s.daily.streak,
    nextReward: dailyPayout(s, continues ? s.daily.streak + 1 : 1),
    rechargeCost: dispatchRechargeCost(s),
  };
}

// --- Store ---

/**
 * Two away windows collapsing into one tally. Needed because the player can
 * background the app *while the summary is on screen*: the second window's
 * gain has already been applied to state, so replacing the summary would show
 * them less CR than they actually earned — and `claimOfflineDouble` pays out
 * whatever the modal is displaying.
 */
function mergeOffline(a: OfflineSummary, b: OfflineSummary): OfflineSummary {
  return {
    seconds: a.seconds + b.seconds,
    powerGained: a.powerGained + b.powerGained,
    projectGained: a.projectGained + b.projectGained,
    creditsGained: a.creditsGained + b.creditsGained,
    rpGained: a.rpGained + b.rpGained,
  };
}

export type DevCheat =
  | 'power'
  | 'rp'
  | 'credits'
  | 'kp'
  | 'mega'
  | 'dispatch'
  | 'peak'
  | 'spike'
  | 'slump'
  | 'warp'
  | 'window'
  | 'flare'
  | 'nextTier';

export interface Cinematic {
  fromTier: number;
  toTier: number;
  fromEra: string; // the age being left behind — the title card strikes it through
  era: string;
  scaleCopy: string;
  kardashevLabel?: string;
  kpGained: number;
  kpBonus: number; // what the title card's video would add
  bonusTaken: boolean;
}

interface GameStore {
  /** Pack id → the store's price. Empty until loaded, and wherever there is no store. */
  prices: Record<Id, string>;
  display: DisplaySnapshot;
  toasts: Toast[];
  offline: OfflineSummary | null;
  cinematic: Cinematic | null;
  actions: {
    /** Units bought (0 when nothing could be bought). */
    buySource: (id: Id, count: number | 'max') => number;
    toggleAutomation: (id: Id) => void;
    wakeCat: (slot: number) => WakeResult;
    postManager: (slot: number, id: Id | null) => void;
    /** One launch, start to finish: pay and roll, score each skill check, collect. */
    startLaunch: () => PendingLaunch | null;
    scoreCheck: (grade: number) => void;
    settleLaunch: () => LaunchResult | null;
    buyLaunch: () => boolean;
    /** Preview builds only — see CrewPanel. */
    previewTool: (kind: 'launches' | 'tired' | 'credits' | 'legend' | 'waits') => void;
    buyGridLane: (lane: GridLane) => void;
    buyResearchNode: (id: Id) => boolean;
    buyPantheonGift: (id: Id) => boolean;
    skipCurrentQuest: () => void;
    authorizeNextStage: () => void;
    setRoutePct: (pct: number) => void;
    setSellPct: (pct: number) => void;
    /** Store this share (0..1] of what fits and is affordable right now. */
    chargeBattery: (fraction: number) => boolean;
    /** Release this share (0..1] of what's held. */
    releaseBattery: (fraction: number) => ReturnType<typeof releaseReserve>;
    /** Set or clear (null) a standing order. False if it would cross the other side. */
    setStandingOrder: (side: 'buy' | 'sell', price: number | null) => boolean;
    buyMarketUpgrade: (kind: DeskUpgrade) => void;
    setAccretionFeedRate: (rate: number) => void;
    setRelayAllocation: (pct: number) => void;
    doDispatch: () => ReturnType<typeof fireDispatch>;
    /** A spark mouse was caught. Null when there's nothing to sell yet. */
    catchSparkMouse: (gold: boolean) => ReturnType<typeof catchSpark>;
    /** Small pleasures: they count toward Records and nothing else. */
    petCat: () => void;
    fillBowl: () => void;
    /** False if Walter hasn't earned it. */
    wearHat: (id: Id | null) => boolean;
    doAscend: () => void;
    /** CR granted (0 when already claimed today). */
    claimDailyReward: () => number;
    buyShopBoost: (kind: 'power' | 'rp' | 'dispatch') => void;
    watchAdForBoost: (kind: BoostKind) => Promise<void>;
    /** Resolves true if the reward was paid. */
    acceptAdOffer: () => Promise<boolean>;
    /** The placements that live where they're used. Each resolves true if it paid. */
    watchForDaily: () => Promise<boolean>;
    watchForStorm: () => Promise<boolean>;
    watchForCrew: () => Promise<boolean>;
    watchForAscendBonus: () => Promise<boolean>;
    watchForCurrency: (kind: 'credits' | 'research') => Promise<boolean>;
    watchForLaunch: () => Promise<boolean>;
    /** Ask the store what it sells. Safe to call again; it only fills gaps. */
    loadStore: () => Promise<void>;
    /** Resolves true if the pack was paid out. */
    buyCurrency: (packId: Id) => Promise<boolean>;
    visitSocial: (id: Id) => void;
    dismissAdOffer: () => void;
    creditAwayTime: () => void;
    reportSaveFailure: () => void;
    dismissOffline: () => void;
    claimOfflineDouble: () => Promise<void>;
    dismissCinematic: () => void;
    dismissToast: (id: number) => void;
    exportSaveString: () => string;
    importSaveString: (encoded: string) => boolean;
    restoreFromBackup: () => boolean;
    hardReset: () => void;
    devCheat: (kind: DevCheat) => void;
  };
}

let toastSeq = 0;
let warnedSaveFailure = false;
/**
 * One rewarded ad at a time, across every placement. Only one can be on screen
 * anyway, so a second tap while one is loading would fail to present — which
 * resolves `unavailable`, which grants. Codex audit #21.
 */
let adInFlight = false;
let buying = false;

/**
 * Pay out a store transaction and save. True only once it is safely on disk,
 * because that is what lets platform/purchases finish it with the store. A save
 * that fails leaves it unfinished: this session has the goods, and the next
 * launch, which won't remember, is handed the same transaction again.
 */
function deliver(productId: string, transaction: string): boolean {
  if (!PACKS.some((p) => p.id === productId)) return false; // sold by a newer build
  const paid = deliverPack(game, productId, transaction);
  const saved = saveToStorage(game);
  if (paid) {
    pushToast('ascend', `+${formatShort(paid.amount)} ${paid.pack.pays === 'research' ? 'RP' : 'CR'}`, `${paid.pack.name}. Thank you!`);
    publishDisplay();
  }
  return saved;
}

const pushToast = (kind: Toast['kind'], text: string, detail?: string) =>
  useGame.setState((st) => ({ toasts: [...st.toasts.slice(-4), { id: ++toastSeq, kind, text, detail }] }));

/**
 * One wording for every release, tapped or filled by an order. The loss is
 * reported as plainly as the gain — selling low is a real outcome of a real
 * decision, and hiding it would make the Market feel rigged.
 */
function releaseToast(watts: Num, price: number, profit: Num, surge: number, byOrder = false): [string, string] {
  const sign = profit >= 0 ? '+' : '';
  const who = byOrder ? 'Sell order filled' : profit >= 0 ? 'Sold at a profit' : 'Sold at a loss';
  const lit = surge >= 1 ? ` · Surge +${formatTime(surge)}` : '';
  return [`${who}: ${sign}${formatShort(Math.round(profit))} CR`, `${formatPower(watts)} at ${price.toFixed(2)} CR/W${lit}`];
}

/**
 * Count an ad toward the Patron only when the SDK reported the reward — not a
 * dismissal, and not the 'unavailable' grant that stands in for a missing ad.
 * Saved at once so a crash can't lose a counted ad. docs/LEGACY.md.
 */
function countFinishedAd(result: RewardResult): void {
  if (result !== 'rewarded') return;
  const reached = recordFinishedAd(game);
  if (reached === 1) pushToast('ascend', 'The Patron’s gift', `Credits ×${CONFIG.PATRON_MULT}, forever`);
  if (reached === 2) pushToast('ascend', 'The Patron’s second gift', `Research ×${CONFIG.PATRON_MULT}, forever`);
  saveToStorage(game);
}

/**
 * Show a video, count it, and `pay` if it earned the reward. `pay` returns false
 * when there turned out to be nothing to give, so nobody is told otherwise.
 */
async function withAd(pay: () => boolean): Promise<boolean> {
  if (adInFlight) return false;
  adInFlight = true;
  try {
    const result = await showRewardedAd();
    countFinishedAd(result);
    if (!shouldGrantReward(result) || !pay()) return false;
    saveToStorage(game);
    publishDisplay();
    return true;
  } finally {
    adInFlight = false;
  }
}

const boostToast = (kind: BoostKind) =>
  `${kind === 'power' ? 'Power' : 'Research'} ×${CONFIG.BOOST_MULT} for ${Math.round(CONFIG.BOOST_SECONDS / 60)} min`;

/** Ambient toasts fire on state transitions, whether from a buy or a tick. */
function detectTransitions(prev: DisplaySnapshot, next: DisplaySnapshot): void {
  if (next.globalMilestones > prev.globalMilestones && prev.runPower > 0) {
    pushToast('milestone', `Everything ×${CONFIG.GLOBAL_MILESTONE_MULT}`, 'You passed a power milestone');
  }
  for (const src of next.sources) {
    const old = prev.sources.find((p) => p.id === src.id);
    if (old && src.milestoneMult > old.milestoneMult) {
      fx.levelUp();
      pushToast('milestone', `${src.name} ×2`, `${src.owned} owned`);
    }
  }
  const prevStages = prev.mega.stages.filter((st) => st.complete).length;
  const nextStages = next.mega.stages.filter((st) => st.complete).length;
  if (nextStages > prevStages && prev.mega.name === next.mega.name) {
    fx.stage();
    pushToast('stage', next.mega.stages[nextStages - 1].label, `${next.mega.name}, stage ${nextStages} of ${next.mega.stages.length}`);
  }
  if (next.mega.complete && !prev.mega.complete && prev.mega.name === next.mega.name) {
    pushToast('ascend', `${next.mega.name} stands`, 'You can ascend whenever you’re ready');
  }
  // Progressive disclosure: announce each system as it comes online, so it
  // never just silently appears on screen.
  if (next.unlocks.crew && !prev.unlocks.crew) {
    pushToast('milestone', 'Your cats get tired now', 'Tap a sleeping one to wake it, or win a manager');
  }
  if (next.unlocks.board && !prev.unlocks.board) {
    pushToast('milestone', 'Dispatch Board open', 'Sell your power, or send it to the Wonder');
  }
  if (next.unlocks.gridDemand && !prev.unlocks.gridDemand) {
    pushToast('milestone', 'The city is plugged in', `It needs ${Math.round(CONFIG.DEMAND_FRACTION * 100)}% of your power, or it browns out`);
  }
  if (next.unlocks.transmission && !prev.unlocks.transmission) {
    pushToast('milestone', 'Transmission open', 'Your lines can only carry so much power');
  }
  if (next.dispatch.peakActive && !prev.dispatch.peakActive) {
    pushToast('info', 'Peak demand!', `The altar pays ×${CONFIG.PEAK_MULT} for ${CONFIG.PEAK_DURATION_SECONDS} seconds`);
  }
  // Standing orders fill inside the tick, so the toast comes from here. Read
  // from the log: the newest entries since the count moved are the fills.
  const fills = next.market.ordersFilled - prev.market.ordersFilled;
  if (fills > 0) {
    for (const r of next.market.log.filter((x) => x.byOrder).slice(-fills)) {
      if (r.kind === 'store') {
        pushToast('info', 'Buy order filled', `Stored ${formatPower(r.watts)} at ${r.price.toFixed(2)} CR/W`);
      } else {
        pushToast(r.profit >= 0 ? 'milestone' : 'info', ...releaseToast(r.watts, r.price, r.profit, 0, true));
      }
    }
  }
  const fresh = next.achievements.filter((a) => a.earned && !prev.achievements.find((p) => p.id === a.id)?.earned);
  const bonus = Math.round(fresh.length * CONFIG.ACHIEVEMENT_BONUS * 100);
  if (fresh.length > 2) {
    // An update that adds Records can hand a long-time player a dozen at once.
    const hats = fresh.filter((a) => WARDROBE.some((h) => h.record === a.id)).length;
    pushToast('ascend', `${fresh.length} new Records`, `Output +${bonus}%${hats ? `, and ${hats === 1 ? 'a hat' : `${hats} hats`} for Walter` : ''}`);
  } else {
    for (const a of fresh) {
      const hat = WARDROBE.find((h) => h.record === a.id);
      pushToast('ascend', `Record: ${a.name}`, `Output +${Math.round(CONFIG.ACHIEVEMENT_BONUS * 100)}%${hat ? `, and a hat for Walter` : ''}`);
    }
  }
}

/** Snapshot the authoritative state into React. The loop calls this at ~12 Hz. */
export function publishDisplay(): void {
  const prev = useGame.getState().display;
  const completed = advanceQuests(game);
  if (completed.length > 2) {
    pushToast('milestone', `${completed.length} quests done`, `+${formatShort(completed.reduce((n, c) => n + c.credits, 0))} CR`);
  } else {
    for (const { quest, credits } of completed) pushToast('milestone', 'Quest done', `${quest.text} · +${formatShort(credits)} CR`);
  }
  if (completed.length) saveToStorage(game);
  const next = buildDisplay(game);
  detectTransitions(prev, next);
  useGame.setState({ display: next });
}

/** Preview builds: the next launch rolls the best there is. */
let previewRig = false;

export const useGame = create<GameStore>((set) => {
  const refresh = publishDisplay;

  return {
    display: buildDisplay(game),
    prices: {},
    toasts: [],
    offline: initialOffline,
    cinematic: null,
    actions: {
      buySource: (id, count) => {
        const n = buy(game, id, count);
        if (n > 0) refresh();
        return n;
      },
      toggleAutomation: (id) => {
        const src = game.sources[id];
        if (!src?.automated) return;
        src.autoPaused = !src.autoPaused;
        saveToStorage(game);
        refresh();
      },
      wakeCat: (slot) => {
        const r = wakeCat(game, slot);
        if (r) refresh();
        return r;
      },
      postManager: (slot, id) => {
        if (!postManager(game, slot, id)) return;
        saveToStorage(game);
        refresh();
        if (id) pushToast('info', `${MANAGER_BY_ID[id].name} is on the job`, `Running the ${Object.values(game.sources)[slot].name}`);
      },
      startLaunch: () => {
        const pending = startLaunch(game, previewRig ? () => 1 : undefined);
        if (pending) {
          previewRig = false;
          saveToStorage(game);
          refresh();
        }
        return pending;
      },
      scoreCheck: (grade) => {
        scoreCheck(game, grade);
        saveToStorage(game);
      },
      settleLaunch: () => {
        const result = settleLaunch(game, restedIncome(game));
        if (result) {
          saveToStorage(game);
          refresh();
        }
        return result;
      },
      buyLaunch: () => {
        const ok = buyLaunch(game, restedIncome(game));
        if (ok) {
          saveToStorage(game);
          refresh();
        }
        return ok;
      },
      previewTool: (kind) => {
        if (kind === 'launches') game.crew.launches += 10;
        if (kind === 'credits') game.credits += Math.max(500, restedIncome(game) * 600);
        if (kind === 'legend') {
          previewRig = true;
          game.crew.launches += 1;
        }
        if (kind === 'waits') Object.values(game.ads.slots).forEach((slot) => (slot.wait = 0));
        if (kind === 'tired') Object.keys(game.sources).forEach((_, slot) => (game.crew.energy[slot] = 0));
        refresh();
      },
      buyGridLane: (lane) => {
        if (buyGridUpgrade(game, lane)) {
          saveToStorage(game);
          refresh();
        }
      },
      buyResearchNode: (id) => {
        if (!buyResearch(game, id)) return false; // the Lab card says so itself
        saveToStorage(game);
        refresh();
        return true;
      },
      buyPantheonGift: (id) => {
        const g = GIFT_BY_ID[id];
        if (!g || !buyGift(game, id)) return false;
        pushToast('milestone', `${g.god}’s gift`, `${g.name}, level ${giftLevel(game, id)}`);
        saveToStorage(game);
        refresh();
        return true;
      },
      skipCurrentQuest: () => {
        const q = currentQuest(game);
        if (q && skipQuest(game, q.id)) {
          saveToStorage(game);
          refresh();
        }
      },
      authorizeNextStage: () => {
        const stage = game.megaproject.stages[game.megaproject.stagesAuthorized];
        if (authorizeStage(game)) {
          pushToast('stage', 'Next stage open', stage.label);
          saveToStorage(game);
          refresh();
        }
      },
      chargeBattery: (fraction) => {
        const f = Math.max(0, Math.min(1, fraction));
        if (!chargeReserve(game, maxChargeWatts(game) * f)) return false;
        saveToStorage(game); // stored Watts are paid for — never lose them to a crash
        refresh();
        return true;
      },
      releaseBattery: (fraction) => {
        const f = Math.max(0, Math.min(1, fraction));
        const r = releaseReserve(game, game.reserve.stored * f);
        if (!r) return null;
        // 'info' (silent): the tap already played its own sound via ui/feedback.
        pushToast('info', ...releaseToast(r.watts, r.price, r.profit, r.surge));
        saveToStorage(game);
        refresh();
        return r;
      },
      setStandingOrder: (side, price) => {
        const ok = setOrder(game, side, price);
        if (ok) {
          saveToStorage(game);
          refresh();
        }
        return ok;
      },
      buyMarketUpgrade: (kind) => {
        if (buyDeskUpgrade(game, kind)) {
          pushToast('info', kind === 'cells' ? 'Bigger battery' : 'Better chemistry', kind === 'cells' ? 'It holds more power' : 'Less is lost on each round trip');
          saveToStorage(game);
          refresh();
        }
      },
      // The two rails share one budget, and both are locked until the Board
      // opens — see setRail.
      setRoutePct: (pct) => {
        if (setRail(game, 'route', pct)) refresh();
      },
      setSellPct: (pct) => {
        if (setRail(game, 'sell', pct)) refresh();
      },
      setAccretionFeedRate: (rate) => {
        setFeedRate(game, rate);
        refresh();
      },
      setRelayAllocation: (pct) => {
        setRelayAllocation(game, pct);
        refresh();
      },
      doDispatch: () => {
        const result = fireDispatch(game);
        if (result) {
          dispatchCount += 1;
          // The courtyard shows the amount itself; only a peak needs saying.
          if (result.peak) pushToast('milestone', `Peak bolt! ×${CONFIG.PEAK_MULT}`);
          refresh();
        }
        return result;
      },
      catchSparkMouse: (gold) => {
        const result = catchSpark(game, gold);
        if (result) {
          if (gold) offerSpark(game, result.creditsGained);
          saveToStorage(game);
          refresh();
        }
        return result;
      },
      // No save or refresh of their own: the next tick and autosave carry them.
      petCat: () => {
        game.stats.boops += 1;
      },
      fillBowl: () => {
        game.stats.meals += 1;
      },
      wearHat: (id) => {
        const hat = WARDROBE.find((h) => h.id === id);
        if (id !== null && (!hat || !game.achievements.includes(hat.record))) return false;
        game.hat = id;
        saveToStorage(game);
        refresh();
        return true;
      },
      doAscend: () => {
        const before = game.tier;
        const fromEra = getTier(before).era;
        const gained = ascend(game);
        if (game.tier !== before) {
          const t = getTier(game.tier);
          set({
            cinematic: { fromTier: before, toTier: game.tier, fromEra, era: t.era, scaleCopy: t.scaleCopy, kardashevLabel: t.kardashevLabel, kpGained: gained, kpBonus: ascendBonus(gained), bonusTaken: false },
          });
          saveToStorage(game);
          refresh();
        }
      },
      claimDailyReward: () => {
        const reward = claimDaily(game, Date.now());
        if (reward > 0) {
          pushToast('info', `Tribute: +${formatShort(reward)} CR`, `${game.daily.streak} day streak${isUnlocked(game, 'crew') ? ', and a Catapult launch' : ''}`);
          saveToStorage(game);
          refresh();
        }
        return reward;
      },
      buyShopBoost: (kind) => {
        const bought =
          kind === 'power' ? buyPowerBoost(game) : kind === 'rp' ? buyRpBoost(game) : buyDispatchRecharge(game);
        if (bought) {
          const label =
            kind === 'power' ? '×2 power for 15 minutes' : kind === 'rp' ? '×2 research for 15 minutes' : 'The altar is full';
          pushToast('info', 'Boost on', label);
          saveToStorage(game);
          refresh();
        }
      },
      /**
       * Credit time spent with the app backgrounded. **This is the phone case,
       * and it is the common one:** iOS and Android suspend a WebView rather
       * than unloading it, so the module-level `creditOffline` above runs only
       * on a cold launch. Without this, a player who backgrounds the app for
       * four hours and returns to a still-live page earns nothing for it — and
       * never sees the away summary that carries the rewarded-ad placement.
       *
       * Safe to call on every resume: `creditOffline` advances `lastSaved`
       * itself, so it cannot double-credit, and it returns null for gaps too
       * short to matter.
       */
      creditAwayTime: () => {
        const summary = creditOffline(game, Date.now());
        if (!summary) return;
        saveToStorage(game);
        refresh();
        if (summary.seconds < CONFIG.RESUME_SUMMARY_SECONDS) {
          // Glancing at a notification shouldn't feel like coming home from a
          // trip — credit it, but don't take over the screen to say so.
          if (summary.creditsGained >= 1) {
            pushToast(
              'info',
              `+${formatShort(Math.floor(summary.creditsGained))} CR`,
              `Earned while you were away ${formatTime(summary.seconds)}`,
            );
          }
          return;
        }
        set((st) => ({ offline: st.offline ? mergeOffline(st.offline, summary) : summary }));
      },
      // Warned at most once per session: repeating it every 8s would bury the
      // export button that's the actual way out.
      reportSaveFailure: () => {
        if (warnedSaveFailure) return;
        warnedSaveFailure = true;
        pushToast('error', 'Your progress isn’t saving', 'This phone won’t let the game save. Copy your save from Ascend, under Save data.');
      },
      dismissOffline: () => set({ offline: null }),
      // "Watch an ad for ×2": grant the away CR a second time. On native this
      // shows a real rewarded ad; on web (and on any failure) it resolves to
      // 'unavailable' and the bonus is granted anyway — see shouldGrantReward.
      claimOfflineDouble: async () => {
        if (adInFlight) return;
        adInFlight = true;
        try {
          const summary = useGame.getState().offline;
          const result = await showRewardedAd();
          countFinishedAd(result);
          if (summary && summary.creditsGained > 0 && shouldGrantReward(result)) {
            game.credits += summary.creditsGained;
            saveToStorage(game);
            refresh();
          }
          set({ offline: null });
        } finally {
          adInFlight = false;
        }
      },
      /**
       * Trade a rewarded ad for a boost the shop otherwise sells for Credits.
       *
       * Same contract as claimOfflineDouble: a failed or unavailable ad still
       * grants, so a browser player is never worse off than a native one. The
       * cooldown is claimed by `grantAdBoost` itself, so a second tap while the
       * ad is on screen cannot stack a second boost.
       */
      watchAdForBoost: async (kind) => {
        if (adInFlight || !canWatchForBoost(game)) return;
        adInFlight = true;
        try {
          const result = await showRewardedAd();
          countFinishedAd(result);
          if (!shouldGrantReward(result)) return;
          // False if the cooldown was claimed meanwhile: then say nothing,
          // rather than toast a boost that wasn't given.
          if (!grantAdBoost(game, kind)) return;
          pushToast('info', boostToast(kind));
          saveToStorage(game);
          refresh();
        } finally {
          adInFlight = false;
        }
      },
      acceptAdOffer: async () => {
        if (adInFlight) return false;
        // Claimed before the ad, so the offer can't expire mid-ad. Dismissing
        // the ad early still withdraws it — declining is never re-prompted.
        // The amount is read first, because claiming clears a golden mouse's prize.
        const amount = game.ads.offer ? offerAmount(game, game.ads.offer) : 0;
        const kind = claimOffer(game);
        if (!kind) return false;
        adInFlight = true;
        refresh();
        try {
          const result = await showRewardedAd();
          countFinishedAd(result);
          if (!shouldGrantReward(result)) return false;
          grantOffer(game, kind, amount);
          if (isBoost(kind)) pushToast('info', boostToast(kind));
          else pushToast('info', `+${formatShort(amount)} ${kind === 'research' ? 'RP' : 'CR'}`, kind === 'spark' ? 'A golden mouse, paid again' : 'Delivered by Hermes');
          saveToStorage(game);
          refresh();
          return true;
        } finally {
          adInFlight = false;
        }
      },
      watchForDaily: () =>
        withAd(() => {
          const reward = claimDaily(game, Date.now(), CONFIG.AD_DAILY_MULT);
          if (reward <= 0) return false;
          pushToast('info', `Tribute ×${CONFIG.AD_DAILY_MULT}: +${formatShort(reward)} CR`, `${game.daily.streak} day streak`);
          return true;
        }),
      // The peak that follows announces itself (see detectTransitions).
      watchForStorm: () => withAd(() => callStorm(game)),
      watchForCrew: () =>
        withAd(() => {
          if (!hireCrew(game)) return false;
          pushToast('info', 'The crew did their bit', 'They want it known that they also napped');
          return true;
        }),
      watchForAscendBonus: () =>
        withAd(() => {
          const { cinematic } = useGame.getState();
          if (!cinematic || cinematic.bonusTaken) return false;
          grantAscendBonus(game, cinematic.kpGained);
          set({ cinematic: { ...cinematic, bonusTaken: true } });
          return true;
        }),
      watchForCurrency: (kind) => {
        if (adSlotLeft(game, 'currency') <= 0 || game.ads.slots.currency.wait > 0) return Promise.resolve(false);
        const amount = currencyAdAmount(game, kind); // what the button said
        return withAd(() => {
          if (!spendAdSlot(game, 'currency')) return false;
          grantOffer(game, kind, amount);
          pushToast('info', `+${formatShort(amount)} ${kind === 'research' ? 'RP' : 'CR'}`, 'Thanks for watching');
          return true;
        });
      },
      watchForLaunch: () => {
        if (adSlotLeft(game, 'launch') <= 0 || game.ads.slots.launch.wait > 0) return Promise.resolve(false);
        return withAd(() => {
          if (!spendAdSlot(game, 'launch')) return false;
          game.crew.launches += 1;
          return true;
        });
      },
      loadStore: async () => {
        if (Object.keys(useGame.getState().prices).length > 0) return;
        set({ prices: await loadPrices() });
      },
      buyCurrency: async (packId) => {
        const pack = PACKS.find((p) => p.id === packId);
        if (!pack || buying) return false;
        buying = true;
        try {
          quotePack(game, pack);
          saveToStorage(game);
          const result = await buyPack(packId, deliver);
          if (result === 'pending') pushToast('info', 'Waiting for approval', 'It arrives here as soon as it goes through');
          if (result === 'failed') pushToast('error', 'That didn’t go through', 'If you were charged, it will arrive when you reopen the game');
          return result === 'bought';
        } finally {
          buying = false;
        }
      },
      visitSocial: (id) => {
        const amount = claimSocial(game, id);
        if (amount <= 0) return;
        const name = SOCIALS.find((x) => x.id === id)?.name;
        pushToast('info', `+${formatShort(amount)} CR and a launch`, `Thanks for visiting us on ${name}`);
        saveToStorage(game);
        refresh();
      },
      dismissAdOffer: () => {
        clearOffer(game);
        refresh();
      },
      dismissCinematic: () => {
        set({ cinematic: null });
        maybeAskForReview(game.stats.ascensions);
      },
      dismissToast: (id) => set((st) => ({ toasts: st.toasts.filter((t) => t.id !== id) })),
      exportSaveString: () => exportSave(game),
      importSaveString: (encoded) => {
        try {
          const imported = importSave(encoded);
          Object.assign(game, imported);
          saveToStorage(game);
          refresh();
          pushToast('info', 'Save imported');
          return true;
        } catch (err) {
          pushToast('error', err instanceof Error ? err.message : 'Import failed');
          return false;
        }
      },
      restoreFromBackup: () => {
        const restored = loadBackup();
        if (!restored) {
          pushToast('error', 'No usable backup found');
          return false;
        }
        Object.assign(game, restored);
        saveToStorage(game);
        refresh();
        pushToast('info', 'Backup restored');
        return true;
      },
      hardReset: () => {
        clearStorage();
        Object.assign(game, createInitialState());
        refresh();
        pushToast('info', 'Grid reset to zero');
      },
      // Dev-only tools — gated in the UI, but harmless if reached: single-player
      devCheat: (kind) => {
        switch (kind) {
          case 'power': {
            // Grants an hour of income as spendable CR (power is no longer banked).
            const gain = Math.max(1e4, powerPerSec(game) * 3600);
            game.credits += gain * gridPrice(game);
            game.runPower += gain;
            game.stats.lifetimePower += gain;
            break;
          }
          case 'rp':
            game.rp += 1000;
            break;
          case 'credits':
            game.credits += 1000;
            break;
          case 'kp':
            game.kp += 25;
            break;
          case 'mega':
            game.megaproject.stagesAuthorized = game.megaproject.stages.length;
            game.megaproject.committed = game.megaproject.totalCost;
            break;
          case 'dispatch':
            game.dispatch.charge = 1;
            break;
          case 'peak':
            game.dispatch.peakLeft = CONFIG.PEAK_DURATION_SECONDS;
            break;
          case 'spike':
            game.market.index = CONFIG.INDEX_MAX;
            break;
          case 'slump':
            game.market.index = CONFIG.INDEX_MIN;
            break;
          case 'warp':
            for (let i = 0; i < 3600; i++) tick(game, 1);
            break;
          case 'window':
            game.launchWindow.active = true;
            game.launchWindow.timeLeft = CONFIG.LAUNCH_WINDOW_DURATION_SECONDS;
            break;
          case 'flare':
            game.accretion.heat = 1;
            break;
          case 'nextTier':
            // Reuses the real ascension code path (same resets everywhere
            // else get) instead of a bespoke tier-jump — quick way to QA
            // tier-gated content like the T3/T5/T6 twists.
            game.megaproject.stagesAuthorized = game.megaproject.stages.length;
            game.megaproject.committed = game.megaproject.totalCost;
            ascend(game);
            break;
        }
        pushToast('info', `[dev] ${kind}`);
        refresh();
      },
    },
  };
});

// The app was closed with an urn in the air. It came down anyway.
if (game.crew.pending) {
  const landed = settleLaunch(game, restedIncome(game));
  if (landed) {
    saveToStorage(game);
    publishDisplay();
    pushToast('info', `${MANAGER_BY_ID[landed.managerId].name} landed without you`, 'Your last launch finished. Give them a job');
  }
}

// Anything bought but not yet paid out: approved overnight, or cut off by a crash.
void startPurchases(deliver);
