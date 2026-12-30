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

**Since 1.0.8 — 29 chars:**

```
Cute kitty clicker & catapult
```

Says what the game is, and adds three words people search for. The line up to 1.0.7
was `Steal lightning, build a grid` (29), which says neither "clicker" nor what you do.

Avoid restating words
already in the name — they're indexed once, and repeating them wastes the field.

Alternates:

- `Purr-powered energy empire` (26) — leans on charm over mechanics
- `Idle grid-builder with cats` (27) — clearer genre, duplicates "idle"

## 3. Keywords (100 max, comma-separated, **no spaces after commas**)

```
kitten,incremental,offline,relaxing,animal,kardashev,power,electricity,lightning,zeus,greek,galaxy
```

**98 chars — the 1.0.8 list.** From 1 Oct to 29 Dec 2026, search gave 2,642 impressions
and 16 downloads. A guess at why, since App Store Connect doesn't show the search terms:
words like "reactor", "plant" and "generator" reach people who want something else. This
list keeps the two terms the app was seen ranking for ("electricity", "lightning") and
moves the rest to words idle and cat players use. The 1.0.4 to 1.0.7 list:

```
power,plant,reactor,generator,energy,electricity,kitten,kitty,zeus,greek,galaxy,kardashev,prestige
```

**The 1.0.4 list, 98 chars.** Why it changed (audit, 2026-12-19): with three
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

## 4 to 6. Promotional text, description, What's New

The live copy is in plain files, one paragraph per line, so pasting them can't
put line breaks mid-sentence:

| Field | File | Limit |
|---|---|---|
| Promotional text | `marketing/store/promo.txt` | 170 |
| Description | `marketing/store/description.txt` | 4000 |
| What's New (1.0.8) | `marketing/store/whats-new.txt` | 4000 |

Only the first ~3 lines of the description show before "more". The word rules in
[LOOK.md](LOOK.md) apply. Every number in there (26 cats, 13 hats, 33 records,
eight Wonders) comes from `src/content/**` or `roster.ts`; recheck them when those
change.

## 7. Screenshots

```bash
npm run build
npx tsx marketing/store/capture.ts    # real screens from the production build
npx tsx marketing/store/compose.ts    # the posters
```

Upload-ready files land in `marketing/out/store/6.9` (1320x2868) and `6.3`
(1206x2622), numbered in listing order. Both scripts take names, to redo just one.
Order matters more than count: the first three show in search results, so they are
the Catapult's flight, the cats at work, and the urn being smashed. Capture `launch`
plays a whole real launch and saves every step; if the Catapult's timing changes, pick
new frames for posters 01 and 03.

`npx tsx marketing/store/icons.ts` draws the app icon ideas. "Zapped" won and ships from 1.0.8;
`npm run icons` paints it.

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
