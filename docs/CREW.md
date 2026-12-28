# The crew: tired cats, managers and the Catapult

wyatt's design, 2026-12-28. Content in `content/crew.ts`, rules in `engine/crew.ts`.

**Loop:** cats earn → they tire and stop → you tap to wake them → you launch the
Catapult for a manager → the manager keeps that line running → more lines need one.

## Tired cats
- Opens at `UNLOCK_POWER` lifetime watts. Inert before that, like every system.
- Each generator line has one cat. It works for `STAMINA_SECONDS`, then the line
  makes nothing until it's tapped (on the courtyard floor or in its source row).
- **Only while playing.** Away time pays as it always did, plus manager bonuses.
  This is the one place the system bends for GAME_DESIGN pillar 5 ("no mandatory
  babysitting"): active play has a job to do, but closing the app is never punished.
- Anything priced or sized from output reads `restedPowerPerSec`, never
  `powerPerSec`. Otherwise a nap shrinks the Market battery mid-hold and makes an
  altar refill nearly free to buy asleep and fire awake.

## Managers
Eleven, across four rarities. Higher rarity wakes faster and boosts more. Epic also
covers the lines beside it; Legendary never lets its cat sleep and lights the Grid
Surge. Duplicates level up; past the top level they pay Credits. Posts are saved by
slot, not source id, so managers keep their jobs through ascension.

The Lab's auto-buy research is separate: it buys generators, managers run them.

## The Catapult
- One tap stops the needle. Better timing means better odds, never a guarantee.
- **The roll is the distance.** Zones are sized by the odds, so a near miss is a real
  one. Don't stage them.
- Odds are shown in the panel. First launch is Rare or better; Epic or better within
  `PITY`. Launches come from time, the daily tribute and Credits. None are sold for
  money; if that changes, App Store rules on loot-box odds apply.
- The result is rolled and saved on the tap. Skipping or closing changes nothing.
- `VITE_PREVIEW=1` adds test tools to the panel. They are absent from normal builds.

## Where it shows
- **Courtyard** (`world/world.ts`): a tired cat blinks, then sleeps; its cable goes grey and
  its tag asks to be woken. A posted manager stands beside its station. Neither the altar nor
  the storm wakes anyone.
- **Managers** button, top left of the courtyard: launches, odds, roster (`CrewPanel.tsx`).
- **Power sheet**: each source shows its manager and its cat's energy, with a wake button.
- Players only ever read "Managers". "Hire a crew" is the Wonder's own ad offer.
- Adding a manager: an entry in `content/crew.ts`, a coat in `world/heroes.ts`, a hat in
  `world/hats.ts`. Not Hermes or Atlas; the Pantheon has them.
