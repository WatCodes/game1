/**
 * Shown once to someone returning after an update, never to a new player.
 * Bump `id` when there is something worth stopping them for. Four lines at most.
 */
export const WHATS_NEW = {
  id: '1.0.7',
  title: 'Launch Day',
  line: 'The cats need managers. The managers arrive by catapult.',
  items: [
    { art: 'tired', title: 'Cats get tired', text: 'Tap a sleeping one to put it back to work.' },
    { art: 'urn', title: 'The Catapult', text: 'Nail the timing, fling an urn, smash it open.' },
    { art: 'manager', title: 'Eleven managers', text: 'They keep the cats awake and boost their power.' },
    { art: 'gifts', title: 'More free Credits', text: 'New daily videos, all counting toward ×2 forever.' },
  ],
} as const;
export type WhatsNewArt = (typeof WHATS_NEW.items)[number]['art'];
