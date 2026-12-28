/**
 * The Field Manual — player-facing reference for every system.
 *
 * Content, not logic: this is prose the player reads, so it lives here rather
 * than being inlined in a component. It is deliberately written from the
 * player's side of the screen — what a thing does and when to care about it —
 * and never names a file, constant or formula.
 *
 * Keep it honest. A manual that describes a system the game no longer has is
 * worse than no manual, and docs/GAME_DESIGN.md §3.8 spent two mechanics
 * describing a puzzle that had already been replaced. If you change a system,
 * change its entry in the same commit.
 *
 * Keep it short, too. Players reported the game had too many words, and a
 * reference nobody finishes is a reference nobody reads. One idea per line; if a
 * sentence restates the one before it, cut it.
 */
export interface HelpSection {
  id: string;
  title: string;
  body: string[];
}

export const HELP_SECTIONS: HelpSection[] = [
  {
    id: 'loop',
    title: 'The loop',
    body: [
      'Sources make Watts. Watts sell for Credits. Research Points tick up on their own.',
      'Spend Research in the Lab, finish the Wonder, then ascend: you lose the buildout, keep permanent multipliers, and rebuild faster.',
      'Nothing is on a timer. Leave for a week and the grid keeps running.',
    ],
  },
  {
    id: 'sources',
    title: 'Power sources',
    body: [
      'Each source adds output and costs upkeep. The panel shows both. If upkeep outruns output, it is a bad buy.',
      'Every 25 of one source doubles its output. Go deep before you go wide.',
    ],
  },
  {
    id: 'transmission',
    title: 'Transmission',
    body: [
      'Generated is not delivered. The lines lose some, and the grid has a hard carrying cap.',
      'Transformers lift the cap and cut loss. Conductors lift the cap. Superconductors cut loss.',
      'When the panel flags a lane, that is the one to buy.',
    ],
  },
  {
    id: 'dispatch',
    title: 'Dispatch',
    body: [
      'The sell slider sets how much delivered power becomes Credits. The rest stays as Watts.',
      'Selling hard floods the market and the price sags; easing off lets it recover. There’s no wrong setting, only Credits now or a better rate later.',
    ],
  },
  {
    id: 'lab',
    title: 'The Lab',
    body: [
      'Research is permanent and survives ascension. It unlocks sources, automation, and the key project each age needs.',
      'Research Points add up on their own. While the app is closed they come in at half speed.',
    ],
  },
  {
    id: 'crew',
    title: 'Managers',
    body: [
      'Cats tire while you play. A sleeping cat makes nothing until you tap it. They never sleep while the app is closed.',
      'Managers wake cats for you and raise their output. Win them with the Catapult: the better your timing, the better your odds.',
      'Win the same manager twice and it levels up. Managers keep their posts when you ascend.',
    ],
  },
  {
    id: 'wonder',
    title: 'The Wonder',
    body: [
      'Each age has one Wonder. Finish it and you can ascend.',
      'The route slider diverts generation into construction. Too much browns out the grid. Raise it until the header complains, then back off.',
      'Each stage grants a permanent multiplier. Later ones need that age’s key research first.',
    ],
  },
  {
    id: 'market',
    title: 'The Market',
    body: [
      'Demand drifts on its own. Store power in the battery while it’s cheap, and release it when it isn’t.',
      'Batteries lose a little on the round trip, so only a real rise pays. There is no clock, so hold as long as you like.',
      'Selling at a profit lights the Grid Surge: ×1.5 power, longer for bigger wins.',
      'Standing orders trade at your prices while you play. They rest while you’re away.',
    ],
  },
  {
    id: 'courtyard',
    title: 'The courtyard',
    body: [
      'Everything you build stands here, and it grows at 10, 25, 50, 100 and 200 owned. A dashed plot is a source you haven’t started; tap it to build.',
      'Now and then a spark mouse gets loose. Tap it for a burst of Credits. A gold one pays five times as much. Miss it and nothing is lost.',
      'Fill the bowl, pet the cats, or tap the floor and see who comes. Records keep count, and some of them earn Walter a hat. The cat button at the top is his wardrobe.',
      'When clouds roll in, demand is peaking: the altar pays triple until they pass.',
    ],
  },
  {
    id: 'agora',
    title: 'The Agora',
    body: [
      'Credits buy speed, never progress. Everything here is a shortcut.',
      'Finish 10 videos, anywhere in the game, and the Patron doubles your Credits forever. At 20 your research doubles too. Six count each day.',
      'Bought Credits work like earned ones, except that Catapult launches and Market trades only take Credits you earned.',
      'The daily tribute grows on a streak. Miss one day and it is forgiven; miss two and it resets.',
    ],
  },
  {
    id: 'ascend',
    title: 'Ascension',
    body: [
      'Ascending resets sources, stored power and the megaproject. You keep Kardashev Points, research and Research Points.',
      'Kardashev Points multiply output forever. Ascending is always a gain. The reset is the point.',
      'Spend Kardashev Points in the Pantheon (on the Ascend screen) on gifts that last forever. Spending never lowers your bonus, which counts every KP you’ve ever earned.',
    ],
  },
  {
    id: 'away',
    title: 'Away time',
    body: [
      'The grid runs while the app is closed or in the background. Come back to a summary, with an optional video to double it.',
      'Short absences arrive as a note instead of a summary, so an app-switch never interrupts play.',
      'Research banks while you are away too, at a reduced rate. Very long absences stop paying eventually.',
    ],
  },
];
