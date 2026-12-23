/**
 * Shown once to someone returning after an update, never to a new player.
 * Bump `id` when there is something worth stopping them for. Four lines at most.
 */
export const WHATS_NEW = {
  id: '1.0.5',
  title: 'The Grand Reopening',
  line: 'Same save, same cats. Everything else has been rebuilt.',
  items: [
    { art: 'wonder', title: 'Eight new Wonders', text: 'Every age builds its own, piece by piece.' },
    { art: 'colony', title: 'Meet the colony', text: 'Every cat has a name now. Walter has hats.' },
    { art: 'spark', title: 'Spark mice', text: 'See one run past? Catch it.' },
    { art: 'gods', title: 'The Pantheon', text: 'Spend Kardashev Points on gifts that last forever.' },
  ],
} as const;
export type WhatsNewArt = (typeof WHATS_NEW.items)[number]['art'];
