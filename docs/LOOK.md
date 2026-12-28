# The look: Ink & Lightning

Replaced "Marble & Gold" (parchment, Cinzel, thin gold borders) in the `game-feel`
branch. That look read as generic, and the courtyard was CSS boxes behind a rail.

**Rules**

1. Anything you can press or that matters has a heavy ink outline. Scenery has none.
2. Flat colour. No gradients on UI, no glows.
3. Yellow means power, or the one button that gets you more of it.
4. Every action answers in the world, not just in a number: buildings drop in,
   power runs down the cables, the cats react. **Walter never flinches.**

**Where things live**

| | |
|---|---|
| `src/ui/world/world.ts` | The courtyard: one canvas that simulates and draws. |
| `world/cat.ts`, `hats.ts`, `roster.ts` | The cat rig, what cats wear, and who each one is. |
| `world/stations.ts`, `props.ts` | Power sources and how they grow; bowl, lamps, cat tree, spark mouse, storm, air. |
| `world/ages.ts`, `wonders.ts` | The eight skies and floors, and the eight Wonders, built piece by piece. |
| `world/heroes.ts`, `launch.ts` | The managers' coats and hats, and the Catapult's flight (CREW.md). |
| `world/flight.ts` | The ascension: Walter rides the bolt out. |
| `components/Sprite.tsx` | Any of the above as a small live picture in a panel. Paints only while visible. |
| `src/ui/music.ts` | The generative lyre: a mode and a voice per age. |
| `src/ui/fxlayer.ts` | Effects over the interface: sparks, coins into a counter, confetti. |
| `src/ui/feedback.ts` | One call per action: sound, haptic, sparks, floating number. |
| `src/ui/motion.tsx` | Rolling counters, and exit animations. |
| `src/ui/theme/` | Tokens, and the `.btn` / `.card` / `.well` / `.bar` pieces. |

The world only reads the display snapshot, so nothing in it can touch balance or
saves. Reduced Motion turns off shake, flash, coins and confetti.

**Fonts** (`@fontsource`, bundled for offline launch): Bagel Fat One for titles and
numbers, Nunito for reading. They replaced Cinzel, Spectral and JetBrains Mono.

**Words.** Short, plain, a little dry. No long dashes and no emoji in anything a player
reads. It's a *Wonder* (never megaproject), *generators* (never plants or fleet), an *age*
(never tier). A toast is a title and one quieter line.

**Presses.** Buy buttons repeat while held (`hooks/useHoldRepeat.ts`). Anything that opens
under the finger must ignore the tap that opened it (see the Lab card).

Returning players get one card after a big update (`content/whats-new.ts`; bump `id`).

Adding a source? It needs a `Draw` in `stations.ts` and a cat in `roster.ts`. Adding a
hat? One entry in `hats.ts` and one in `content/wardrobe.ts`.

Dev: `?age=0`…`7` pins the scenery to one age.
