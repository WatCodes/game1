// All balancing constants live here (GAME_DESIGN §5). Tuning the game = editing this file.
export const CONFIG = {
  COST_GROWTH: 1.13, // per-source cost multiplier
  SOURCE_MILESTONES: [25, 50, 100, 150, 200, 300, 400, 500, 750, 1000],
  SOURCE_MILESTONE_STEP_AFTER: 500, // past the table, a milestone every +500 owned
  SOURCE_MILESTONE_MULT: 2,
  GLOBAL_MILESTONE_STEP: 1000, // every ×1000 of run-power
  GLOBAL_MILESTONE_MULT: 1.6,
  ERA_MULT_BASE: 4, // baseline ×4 global per tier
  KP_RATE: 0.02, // +2% global per Kardashev Point
  KP_GAIN_K: 3, // scales ascension payout
  KP_RP_BONUS: 0.05, // flat RP/s added per KP
  BASE_RESEARCH_RATE: 1, // RP/sec at start
  OFFLINE_CAP_SECONDS: 28800, // 8h base, raised by research — idle games punish absence at their peril
  OFFLINE_MIN_SECONDS: 30, // gaps shorter than this aren't worth a summary
  /**
   * Share of the live RP rate earned while away.
   *
   * Until 1.0.1 the answer was zero: `creditOffline` credited power, Credits and
   * auto-solved puzzles but never touched `rp`, so the tech tree alone stopped
   * dead when the app closed. Players noticed. That was an omission rather than a
   * decision — nothing in the code defended it.
   *
   * Reduced rather than full, deliberately. RP gates the tech tree, which gates
   * every other system, so paying it at full rate would make closing the app a
   * strictly optimal way to advance the part of the game that matters most. Half
   * keeps absence from being punishing without making it preferable.
   */
  OFFLINE_RP_RATE: 0.5,
  // Returning from a *backgrounded* app is a much more frequent event than a
  // cold launch — every glance at a text message triggers it. Below this, the
  // away time is still credited, but as a toast rather than a full-screen
  // modal. Kept short enough that a reviewer following the App Review note
  // ("leave the app for two minutes") reliably sees the rewarded-ad placement.
  RESUME_SUMMARY_SECONDS: 120,
  // Dispatch: charge builds over time; firing early is weak, firing at full
  // charge (or inside a peak-demand window) is the payoff.
  DISPATCH_SECONDS: 30, // burst = pps × this × charge × demand
  DISPATCH_CHARGE_SECONDS: 90, // time to reach full charge
  DISPATCH_MIN_CHARGE: 0.25, // can't fire below this
  DISPATCH_DEMAND_MIN: 0.9, // a burst's demand roll spans this range
  DISPATCH_DEMAND_MAX: 1.2,
  PEAK_MULT: 3, // burst multiplier inside a peak-demand window
  PEAK_DURATION_SECONDS: 25,
  PEAK_GAP_MIN_SECONDS: 180, // window cadence (rolled randomly in this range)
  PEAK_GAP_MAX_SECONDS: 360,
  // Spark mice (docs/GAME_DESIGN.md §3.18): a loose spark crosses the courtyard
  // and pays a little if you catch it. Sized well under the altar (30s of output
  // per 90s), so it rewards looking at the screen without making it a chore.
  // Missing one costs nothing.
  SPARK_SECONDS: 12, // a catch pays this many seconds of output, sold
  SPARK_GOLD_MULT: 5,
  SPARK_GOLD_CHANCE: 0.1,
  SPARK_GAP_MIN_SECONDS: 55,
  SPARK_GAP_MAX_SECONDS: 120,
  UPKEEP_FACTOR: 0.05, // baseUpkeep = baseOutput × this; unit k drags baseUpkeep×(k−1)
  /**
   * The first age is a player's whole first session, so it runs cheaper than the
   * ladder it starts (docs/GAME_DESIGN.md §3.19). Simulated, the first ascension
   * took 21 to 24 minutes of nonstop play and ten minutes built 5% of the Wonder.
   */
  FIRST_AGE: {
    WONDER_COST: 0.35,
    RESEARCH_COST: 0.5, // research and Wonder stages alike…
    RESEARCH_MIN_RP: 20, // …but no research under this, so the first one isn't instant
    // At full upkeep, Kneaders 19 to 24 added nothing on the way to the first ×2.
    UPKEEP: 0.5,
  },
  // Grid Surge: ×SURGE_MULT power, lit by profitable Market releases.
  SURGE_MULT: 1.5, // power multiplier while the surge is lit
  // A full battery released at +100% profit lights this many seconds; smaller
  // or thinner trades light their share (see surgeForRelease).
  SURGE_PROFIT_SECONDS: 600,
  SURGE_CAP_SECONDS: 300,
  // Retired Auto-Solver pricing, kept ONLY so the v10 migration can refund what
  // players paid for them. Do not use for anything new.
  LEGACY_SOLVER_BASE_COST: 100,
  LEGACY_SOLVER_COST_GROWTH: 1.35,
  // Shop boosts (Credits)
  BOOST_MULT: 2,
  BOOST_SECONDS: 900, // 15 min
  BOOST_POWER_COST: 250,
  BOOST_RP_COST: 200,
  DISPATCH_RECHARGE_COST: 75, // floor price of an instant refill (see dispatchRechargeCost)
  // A refill costs this × the best neutral burst, so it can never pay for itself.
  DISPATCH_RECHARGE_PRICE_MULT: 1.25,
  // Daily streak calendar: 7-day cycle, +10% per completed week, miss = reset
  DAILY_REWARDS: [50, 75, 100, 150, 200, 300, 500],
  DAILY_STREAK_BONUS: 0.1,
  // The table is also a time: each point is worth this many seconds of today's
  // output. A flat 500 CR is a rounding error by the second age.
  DAILY_SECONDS_PER_POINT: 2,
  ACHIEVEMENT_BONUS: 0.01, // +1% global output per record earned
  // Tutorial gating (docs/TUTORIAL.md). The altar beat is for new players only,
  // and the game keeps no "ever channelled" record, so lifetime power stands in
  // for "early save": past this, the player has plainly found the altar already.
  TUTORIAL_ALTAR_MAX_LIFETIME: 2_000,
  // Wonder progress at which Kardashev Points get explained — close enough to
  // ascension that the explanation is about to matter, early enough to read first.
  TUTORIAL_KP_PROGRESS: 0.8,
  // Above this, line loss is worth acting on: the readout turns red and the
  // lanes that cut loss are flagged as the fix.
  GRID_LOSS_WARN_FRAC: 0.05,
  /**
   * Rewarded-ad placements. Both current ones are opt-in: an offer is a
   * suggestion that sits in the UI until taken or dismissed.
   *
   * The listing no longer promises "no forced ads" (dropped for 1.0.1), so that
   * is a design choice now rather than a commitment. What the description still
   * says is "No timers blocking your progress" — so whatever gets added here,
   * nothing may gate progress behind an ad.
   */
  AD_BOOST_COOLDOWN_SECONDS: 1800, // 30 min between free ad-funded boosts
  // Most visits to an idle game are short. At the old 15 to 30 minutes, many
  // ended before a single offer had appeared.
  AD_OFFER_GAP_MIN_SECONDS: 480, // earliest a fresh offer can surface
  AD_OFFER_GAP_MAX_SECONDS: 840, // latest — randomised so it never feels metronomic
  AD_OFFER_LIFETIME_SECONDS: 180, // an ignored offer withdraws itself rather than nagging
  // A crate holds this much of the player's own output (or research) right now,
  // so it is worth the same to someone in Athens and someone in the Aether.
  AD_CRATE_SECONDS: 600,
  AD_CRATE_FLOOR_UNITS: 5, // …and at least this many of the age's first generator
  AD_SPARK_MULT: 10, // a golden mouse's prize, in all, once its video is watched
  AD_SPARK_LIFETIME_SECONDS: 45,
  AD_DAILY_MULT: 2, // the daily tribute, claimed with a video
  AD_STORM_COOLDOWN_SECONDS: 480, // between ad-called storms (a full altar and a peak)
  AD_STORM_MAX_CHARGE: 0.5, // only offered while the altar is still a wait away
  AD_CREW_STAGE_FRACTION: 0.25, // share of a Wonder stage a hired crew builds
  AD_CREW_COOLDOWN_SECONDS: 900,
  AD_ASCEND_KP_BONUS: 0.25, // extra Kardashev Points, on the ones just earned. 0.5 cut the whole climb by nearly half
  // Videos with a daily allowance: `limit` a day, `wait` seconds apart.
  AD_SLOTS: {
    currency: { limit: 3, wait: 1200 },
    launch: { limit: 3, wait: 1800 }, // an extra Catapult launch; the odds inside never change
  },
  AD_CURRENCY_SECONDS: 1200, // your own output, as Credits or research: twice a Hermes crate
  SOCIAL_SECONDS: 1200, // Credits for visiting one of the social accounts, once each
  SOCIAL_LAUNCHES: 1, // …and this many Catapult launches
  // The Patron (docs/LEGACY.md): finished ads unlock permanent multipliers.
  PATRON_TIER1_ADS: 10, // ×2 Credits for good
  PATRON_TIER2_ADS: 20, // ×2 Research for good
  PATRON_MULT: 2,
  PATRON_DAILY_CAP: 6, // finished ads counted per local day — the unlock spans a few visits
  // Per-tier mechanical twists (GAME_DESIGN §8) — each inert outside its tier
  LAUNCH_WINDOW_DURATION_SECONDS: 20, // T3: orbital purchases avoid the surcharge
  LAUNCH_GAP_MIN_SECONDS: 60,
  LAUNCH_GAP_MAX_SECONDS: 120,
  LAUNCH_SURCHARGE: 1.4, // ×cost outside the window
  ACCRETION_OUTPUT_BONUS: 0.6, // T5: +60% output at feed rate 100%
  ACCRETION_UPKEEP_PENALTY: 1.2, // +120% upkeep at feed rate 100%
  ACCRETION_HEAT_SECONDS: 60, // time to a flare at feed rate 100% (scales inversely)
  ACCRETION_FLARE_SECONDS: 30, // flare burst = this many seconds of current output
  RELAY_POWER_PENALTY: 0.35, // T6: -35% power at 100% research allocation
  RELAY_RP_BONUS: 1.5, // +150% RP rate at 100% research allocation
  STARTING_CREDITS: 15, // CR on hand at a fresh start — MUST cover the first generator
  // Dispatch Board — the live grid economy (GAME_DESIGN §3.14).
  // Sell rail: CR earned = soldW × price, price = BASE_PRICE / (1 + saturation).
  BASE_PRICE: 1, // CR per Watt at an unsaturated market (the key M7 pacing knob)
  MARKET_SATURATION_GAIN: 1.5, // equilibrium saturation at 100% sell → price = 1/2.5
  // A new city is too small to flood the market. The sag starts at the first of
  // these (lifetime power) and is whole by the second. When it arrived with the
  // Dispatch Board, opening the Board halved a new player's income.
  MARKET_SAG_FROM: 20_000,
  MARKET_SAG_FULL: 400_000,
  MARKET_TAU_SECONDS: 20, // how fast the price reacts to a change in sell share
  // Exogenous demand index — the half of the price the player does NOT set.
  // Mean-reverts toward 1 on a random walk, so the market moves on its own
  // ("a live economy") instead of merely echoing the Sell slider. It's also what
  // the Market trades against: buy the battery cheap, release it dear.
  INDEX_MEAN: 1,
  INDEX_VOLATILITY: 0.055, // per sqrt-second of drift
  INDEX_REVERSION: 0.05, // pull back toward the mean, per second
  INDEX_MIN: 0.55,
  INDEX_MAX: 1.75,
  INDEX_SAMPLE_SECONDS: 3, // chart resolution
  INDEX_HISTORY: 48, // samples kept (≈2.5 min of chart)
  // The Market (formerly the Arbitrage Desk): buy Watts off your own grid, hold,
  // release at a better price. Skill, not chance — no stake at risk and no
  // forced settlement. Opens with the Dispatch Board. Design: docs/MARKET.md.
  // Battery size, as seconds of current generation — scales across tiers for free.
  RESERVE_CAPACITY_SECONDS: 90,
  // Round-trip loss, as real batteries have. Also stops "buy and instantly sell"
  // from being free, so holding for a genuinely better price is the only edge.
  RESERVE_EFFICIENCY: 0.92,
  // Market upgrades (Credits). Permanent, like Credits themselves.
  DESK_CELL_STEP: 0.5, // +50% battery capacity per cell level
  DESK_CELL_MAX_LEVEL: 8,
  DESK_CELL_BASE_COST: 200,
  DESK_CELL_COST_GROWTH: 1.8,
  DESK_CHEM_STEP: 0.01, // +1 point of round-trip efficiency per level
  DESK_CHEM_MAX_LEVEL: 5, // 92% → 97%: never lossless, so flipping never pays
  DESK_CHEM_BASE_COST: 400,
  DESK_CHEM_COST_GROWTH: 2.5,
  DESK_LOG_SIZE: 8, // trades kept in the Market's log
  // Game Center (docs/GAME_CENTER.md). IDs must match App Store Connect exactly.
  LEADERBOARD_KP_ID: 'electriccats.kp',
  // Ascensions completed (= the age you're in). A Best Trade board was created in
  // App Store Connect first and dropped; `electriccats.besttrade` is never sent.
  LEADERBOARD_ASCENSION_ID: 'electriccats.ascension',
  GAME_CENTER_SUBMIT_INTERVAL_MS: 5 * 60_000, // scores go up at most this often, plus on backgrounding
  // Grid rail: keep at least DEMAND_FRACTION of output on the grid or brown out.
  DEMAND_FRACTION: 0.25, // grid demand as a share of your own generation
  BROWNOUT_SEVERITY: 0.5, // output multiplier bottoms at 1−this when the grid is starved
  // Progressive disclosure (GAME_DESIGN §3.16). Systems arrive one at a time,
  // keyed on LIFETIME power so an unlock is permanent and survives ascension.
  // Until each lands it is inert, not just hidden — a player can't be punished
  // by a mechanic they haven't met. Prime M7 onboarding knobs.
  UNLOCK_BOARD_POWER: 1_000, // Dispatch Board: sell-vs-build becomes a choice
  UNLOCK_GRID_DEMAND_POWER: 15_000, // grid demand floor + brownout start biting
  // The V×A cap / loss panel appears. Lowered from 60k after simulation: a fresh
  // run hits the transmission cap around 11 min but only crossed 60k lifetime at
  // ~12 min, so players were throttled for ~30s with the remedy still hidden and
  // no objective able to name it. The panel now arrives before the wall does.
  // Lowered again from 40k in 1.0.9: managers and the Catapult made players
  // faster, and the wall was back in front of the panel for up to 75s. The
  // cheaper first age is faster still: at 20k a real playthrough waited 70s.
  // (Unlocks key off lifetime power, so lowering one only ever unlocks earlier.)
  UNLOCK_TRANSMISSION_POWER: 6_000,
  // The "upgrade your grid" objective fires once generation overruns the
  // transmission cap by this much — i.e. a real slice of output is stranded, not
  // the momentary overshoot that's normal ("the pressure is the game"). At 0.33,
  // a third of generation is being wasted before the player is nudged.
  GRID_STRANDED_HINT_FRACTION: 0.33,
  // Megaproject source cost: completing a stage dismantles this fraction of your
  // total owned units, drawn lowest-output-source first. Escalates per stage, so
  // the final stages cut into your best plants — building the wonder cannibalizes
  // the grid (GAME_DESIGN §3.14). Applied on stage completion, once each.
  STAGE_DECOMMISSION: [0.08, 0.12, 0.18, 0.28, 0.45],
  ASCEND_SEED_UNITS: 2, // ascending grants 2× the new tier's cheapest source cost
  AUTOSAVE_INTERVAL_MS: 8000,
} as const;
