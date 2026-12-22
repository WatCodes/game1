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
| `src/ui/world/` | The courtyard: one canvas. `world.ts` simulates and draws, `cat.ts` is the cat rig, `stations.ts` the power sources, `ages.ts` the eight ages and the Wonder. |
| `src/ui/fxlayer.ts` | Effects over the interface: sparks, coins into a counter, confetti. |
| `src/ui/feedback.ts` | One call per action: sound, haptic, sparks, floating number. |
| `src/ui/motion.tsx` | Rolling counters, and exit animations. |
| `src/ui/theme/` | Tokens, and the `.btn` / `.card` / `.well` / `.bar` pieces. |

The world only reads the display snapshot, so nothing in it can touch balance or
saves. Reduced Motion turns off shake, flash, coins and confetti.

**Fonts** (`@fontsource`, bundled for offline launch): Bagel Fat One for titles and
numbers, Nunito for reading. They replaced Cinzel, Spectral and JetBrains Mono.

Dev: `?age=0`…`7` pins the scenery to one age.
