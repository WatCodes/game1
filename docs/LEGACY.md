# Legacy systems — the long game (1.0.5)

Decided 2026-12-20. The pacing bot (`.audit/pace.ts`, a greedy player with no
offline time) finished all eight authored eras in ~6½ hours, after which the
game was "Aether N" with nothing new and KP was only ever a multiplier — no
choice between ascensions. Three systems address that. All of them survive
ascension and live in `GameState` as optional save fields (absent on a 1.0.4
save → nothing spent, nothing owned).

## 1. The Pantheon — permanent gifts for KP

`content/pantheon.ts`, `engine/pantheon.ts`, `ui/components/PantheonPanel.tsx`
(in the Ascend popup).

- **Spending KP never weakens you.** `s.kp` stays the *lifetime* total and keeps
  driving the prestige multiplier, the Wonder's prestige scaling and the
  leaderboard. `s.kpSpent` tracks what the Pantheon took; the balance is the
  difference. Buying is a pure gain, so the only question is *which* gift.
- **Gods unlock across the ladder** (T1 → T12), so the Aether tail — which had
  no content — now unlocks Demeter, Hephaestus and Chronos.
- **Three income gifts never cap** (Plutus +25% CR, Athena +25% RP, Hephaestus
  +10% output, each ×3 cost per level). KP grows ~×4.5 per tier, so every later
  era still buys a level or so: a standing goal in the endless tail. The rest
  cap; the bot maxes them between T5 and T15.
- Effects ride `researchModifiers` (the one bag every consumer, offline
  included, already reads). Hermes/Atlas apply in `ascend` via
  `applyAscendGifts`; Zeus in `tickDispatch`; Chronos wherever a boost is added.

**Measured (bot, gifts bought greedily):** authored content ends at ~5h40m
(was 5h54m); T19 at ~27h (was ~38h). The tree adds goals and choices but does
not lengthen the climb by itself — pacing is a separate lever if needed.

## 2. The Patron — finished ads unlock permanent multipliers

`engine/patron.ts`, `ui/components/PatronCard.tsx` (in the Agora), counted in
the store's `countFinishedAd`.

- **10 finished ads → Credits ×2 forever; 20 → Research ×2 forever.**
- **Only finished ads count** — the SDK's reward callback (`'rewarded'`). Never
  a dismissed ad, and never the `'unavailable'` grant that stands in for a
  missing ad (web build, no fill). Saved immediately after counting.
- **Daily cap: 6** counted per local day, so the unlock spans a few visits.
- No button of its own: every placement already pays something, and each
  finished ad also counts here. A ×2 button in the courtyard shows the progress and
  opens the Agora, until both gifts are won.
- **Not built yet: the $1.99 shortcut.** In-app purchases need the Paid Apps
  Agreement, banking and tax forms in App Store Connect (account-holder steps)
  and a StoreKit plugin. Add as a separate release once those exist.

## 2b. Hermes's offers

`engine/adOffers.ts`, `ui/components/AdOfferCard.tsx`. A card in the courtyard every
8 to 14 minutes of play, gone after 3 if ignored. It pays one of:

- **A crate:** ten minutes of the player's own output (sold at today's price) or
  research, handed over now. Priced from the live rate, so it is worth the same share
  to everyone; right after an ascension it falls back to five of the age's first
  generator. Research is not offered once the Lab is finished.
- **The shop's boost:** ×2 power or research for 15 minutes, only when the shared
  30-minute boost cooldown is clear.

Five more videos live where they are useful (Wyatt's call, 2026-12-23):

| Where | Pays | Limit |
|---|---|---|
| A caught golden mouse (same card) | makes the catch worth ×10 | per golden mouse |
| Daily tribute (Agora) | ×2; the tribute itself now scales with output | once a day |
| The altar, after a strike | a full charge and a ×3 peak | every 8 min |
| The Wonder | a quarter of a stage, never past the open one | every 15 min |
| The ascension card | +25% of the Kardashev Points just earned | per ascension |

Rules: say exactly what the video pays before it plays; declining is always as easy;
nothing appears under a finger mid-tap (accidental taps break AdMob policy), so the
card waits while a sheet is open and the altar's button waits 1.8 s. Ad-earned KP
work like any others but are tallied in `stats.adKp` and left off the leaderboard.

**Measured (greedy bot, no offline time), T8 reached at:** no ads 6h00m; every spot
but the ascension bonus 4h24m; all of them 3h45m, about 70 videos. At +50% the bonus
alone took it to 3h14m, which is why it is 25%.

## 3. The quest chain

`content/quests.ts`, `engine/quests.ts`, `ui/components/ObjectiveStrip.tsx`.

- Thirty small goals, one at a time, in the "what now?" strip. **Tapping a
  quest opens the panel where it's done.** Each pays Credits in units of the
  current era's cheapest generator, so a late completion still matters.
- Only completions are stored. Conditions are read from state, so a goal met
  earlier (or offline) completes the moment the chain reaches it.
- The goals between the first Wonder power and the first ascension are spaced so
  none lasts more than a few minutes (1.0.9). Finishing a stage dismantles
  generators, so the "own N" goals there also count as met once a stage is built.
- **Ad quests are always skippable** (no reward for a skip) — the listing
  promises no progress behind an ad, and the chain is progress. A test enforces
  it.
- After the chain, the strip falls back to `nextObjective` as before. The
  tutorial coach marks (docs/TUTORIAL.md) are unchanged and run alongside.
