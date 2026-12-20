# App Store listing copy — Electric Cats

Paste-ready text for App Store Connect, with character counts. **Check every count
after editing** — Apple silently truncates in some fields and rejects in others.

> Field limits: name **30**, subtitle **30**, keywords **100**, promotional text
> **170**, description **4000**.

---

## 1. Name (30 max)

**Primary choice — 26 chars:**

```
Electric Cats: Idle Tycoon
```

Why not just "Electric Cats" (13): nobody searches for a brand that doesn't exist
yet. The name field is the single heaviest ranking signal in App Store search, so
the strongest keyword you own — **idle** — belongs in it. "Tycoon" pulls in the
management-sim audience that overlaps hardest with idle players.

Alternates if that reads too generic to you:

| Option | Chars | Trade |
|---|---|---|
| `Electric Cats: Idle Empire` | 26 | "Empire" is warmer, "Tycoon" ranks better |
| `Electric Cats — Idle Power` | 26 | Most on-theme, weakest keyword pull |
| `Electric Cats` | 13 | Cleanest brand, worst discoverability |

✅ **"Electric Cats" confirmed available** (checked 26 Jul 2026). Reserve the exact
name you intend to ship the moment enrolment clears — App Store Connect locks a
name when you create the app record, and availability today is not a hold.

> Note that reserving `Electric Cats: Idle Tycoon` does **not** also reserve plain
> `Electric Cats` — they're distinct strings. If protecting the bare brand matters
> more to you than the keyword, reserve `Electric Cats` and carry "idle" in the
> subtitle instead. My call: take the longer name. The keyword is worth more than a
> brand nobody is competing for yet, and the subtitle is better spent on the hook.

## 2. Subtitle (30 max)

**Primary — 29 chars:**

```
Steal lightning, build a grid
```

It's concrete, it's the actual premise, and it uses verbs. Avoid restating words
already in the name — they're indexed once, and repeating them wastes the field.

Alternates:

- `Purr-powered energy empire` (26) — leans on charm over mechanics
- `Idle grid-builder with cats` (27) — clearer genre, duplicates "idle"

## 3. Keywords (100 max, comma-separated, **no spaces after commas**)

```
power,plant,reactor,generator,energy,electricity,kitten,kitty,zeus,greek,galaxy,kardashev,prestige
```

**98 chars — the 1.0.4 list.** Why it changed (audit, 2026-12-19): with three
ratings the app ranked only for its own name. It was absent from the top ~180
results for "idle cats", "idle tycoon", "cat tycoon", "kardashev" and
"incremental", but placed #47 for "electricity idle" and #88 for "lightning
idle". Broad words ("incremental", "upgrade", "tap", "manager", "offline")
compete with the biggest games in the genre, so they're swapped for specific
ones that combine with "idle", "tycoon" and "cats" from the name: "idle power
plant", "reactor tycoon", "kitty tycoon", "zeus idle", "idle galaxy". Recheck
ranks a few weeks after release with the iTunes Search API
(`itunes.apple.com/search?term=…&entity=software`) — ranking follows downloads
and ratings far more than keywords, so expect slow movement either way.

The 1.0.3 list, for comparison:
`incremental,clicker,prestige,energy,electricity,offline,upgrade,tap,manager,kitten,zeus`

Rules baked into this string:

- No spaces after commas — each one would burn a character for nothing.
- **No words already in the name or subtitle** ("idle", "cats", "tycoon",
  "lightning", "grid") — Apple indexes those fields already, so repeating them
  spends your 100 characters on nothing.
- Singular only; Apple matches plurals automatically.
- No competitor names — that's a rejection risk, not a clever growth hack.

Spare terms if you want to swap: `simulator`, `physics`, `factory`, `ascend`,
`kardashev`, `greek`, `automation`, `capitalist`.

## 4. Promotional text (170 max)

Changeable **without shipping an update** — use it for news, not evergreen copy.

```
The cats have inherited the world and they want the lightning back. Start with one
kneading paw; end up wiring the galaxy. A living courtyard for every era.
```

**156 chars.** Was `New: a living courtyard…` — dropped on 2026-08-12, because "New:"
on a first release announces nothing. Keep this field for actual news once there is
a version to compare against.

## 5. Description

First **~3 lines** are all anyone reads before tapping "more". Everything load-
bearing goes up top; the feature list is for the people already sold.

```
Humans are gone. The cats remain — and they've decided the lightning Zeus hoards
belongs to them.

Electric Cats is an idle power-empire game. It starts with a single cat making
biscuits for less than a watt a second. It ends with your paws on the energy budget
of a galaxy.

BUILD THE GRID
Kneaders, yarn dynamos, scratching-post turbines, sunbeam napperies. Every
generator you buy is a real line on a real grid — and every one of them costs
upkeep, so overbuilding a bad plant will curtail it.

POWER ISN'T MONEY
Generation is a live flow, not a bank. Split it across three rails on the Dispatch
Board: sell it for Credits at a floating market price, pour it into your Wonder, or
keep the city's lights on. Flood the market and the price sags. Starve the grid and
you brown out. Balance is the game.

THE MARKET HAS A MIND OF ITS OWN
Demand rises and falls whether you're watching or not, and it moves what every Watt
is worth. Store power in the battery while it's cheap and sell it back when it
isn't — close a trade at a profit and the whole grid surges. Set standing orders
and the cats trade at your prices. No timers, no stakes — just your read on the
chart.

RAISE A WONDER
Each era is gated by one signature megaproject — the Temple of Zeus, the Nine
Roads, the Great Sunbed. They're built stage by stage from routed power, gated by
research, and they cost you: finishing a stage dismantles your weakest plants to
feed the next one.

CLIMB THE KARDASHEV SCALE
Athens. The colonies. The whole world. Orbit. The sun. A black hole. The galaxy.
Spacetime itself. Ascend and you trade your buildout for permanent multipliers,
then do it all again, faster — and each age has its own sky, its own architecture,
and its own cats.
Then see where you rank on the Game Center leaderboards.

MIND THE PHYSICS
Power has to be carried, not just made. Transformers and conductors set what your
grid can deliver; line losses eat the rest. Outgrow your transmission cap and your
generators are just expensive scenery.

WHILE YOU'RE AWAY
The cats keep the grid running. Come back to a full tally of what they earned —
and the option to double it.

NO NONSENSE
No timers blocking your progress. No account, no sign-up —
your save lives on your device, and you can export it whenever you like. Rewarded
videos are optional, and if one won't load, you get the bonus anyway.

Steal the lightning. Light the world.
```

**2,365 chars** (1.0.3: BALANCE THE FEEDERS removed with the Works, standing orders
and the profit surge added to the market section) — comfortably inside 4,000.

This said "~1,900" for a long time and was simply wrong: the text was 2,306 before
BALANCE THE FEEDERS was added. Counted with the hard wraps included, because App
Store Connect preserves the newlines you paste. If you edit the copy, recount rather
than adjusting the number by eye.

## 6. What's New (for the first release)

```
First release. The cats have the lightning. Please tell us what breaks.
```

## 7. Screenshot shot-list

Order matters more than count — screenshot 1 does most of the converting, and many
people never swipe. Capture on the **largest iPhone simulator** and let Apple scale
the rest down.

| # | Screen | How to get it | Caption to overlay |
|---|---|---|---|
| 1 | Athens courtyard, mid-build | Fresh save, ~15 generators, sources visible | **Steal lightning from the gods** |
| 2 | Dispatch Board expanded | Board open, all three rails non-zero | **Sell it, build with it, or keep the lights on** |
| 3 | The Wonder | Wonder pop-up, 2–3 stages lit | **Raise a Wonder to climb an era** |
| 4 | A later age | `?age=5` (Erebus) or a real high-tier save | **Athens to the event horizon** |
| 5 | The Market | Market rail panel, once the chart has ~30s of history and an order is set | **Read the market. Time the trade.** |
| 6 | While you were away | Backdate a save's `lastSaved` | **The cats keep working** |

**Use a fresh tier-0 save for shots 1–3.** The Athens courtyard and readable early
numbers sell the game; a maxed Aether run shows `1.36e27 W/s`, which means nothing
to a browsing stranger and actively looks broken.

Add a short text overlay to each — bare screenshots of a UI convert poorly.

## 8. Category and rating

- **Primary category:** Games → Simulation. Simulation is the better home for
  grid/tycoon play.

  **As actually shipped (verified in App Store Connect 2026-08-12):** primary
  `Games`, subcategory one `Simulation`, subcategory two `Casual`, no secondary
  category. This doc previously said "Secondary: Games → Strategy", which does not
  match — and note the shape of the field differs from what that implied: iOS asks
  for one primary category with *two subcategories*, not a separate secondary
  category slot for games. `Casual` was picked over `Strategy` at submission time.
  Worth revisiting after launch: this doc's own reasoning warns Casual is "more
  crowded", so if discovery underperforms, swapping subcategory two to `Strategy`
  is a metadata-only change needing no new build.

  There is **no category key in `Info.plist`** — `LSApplicationCategoryType` is a
  macOS concern. For iOS the App Store Connect selection is the only one that
  counts, so don't go looking for it in the bundle.
- **Do NOT opt into the Kids category.** The cat art invites it, but it imposes
  advertising restrictions that conflict with running AdMob at all.
- Answer the age-rating questionnaire honestly. No violence, no gambling (the
  market price is not a wager), no user content, no unrestricted web access. The
  presence of ads is what will set the floor.
