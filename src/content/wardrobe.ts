import type { Id } from '../engine/types';

/**
 * Hats for Walter. Each is the prize for one Record and does nothing at all
 * except look good, which is why the list can grow without touching balance.
 * `id` matches the drawing in src/ui/world/hats.ts.
 */
export interface HatDef {
  id: Id;
  name: string;
  record: Id; // the achievement that earns it
}

export const WARDROBE: HatDef[] = [
  { id: 'bow', name: 'Best Bow', record: 'mouser' },
  { id: 'flower', name: 'Daisy', record: 'good-human' },
  { id: 'laurel', name: 'Laurel Wreath', record: 'first-light' },
  { id: 'mortar', name: 'Scholar’s Cap', record: 'scholar' },
  { id: 'helmet', name: 'Hoplite Helm', record: 'centurion' },
  { id: 'nightcap', name: 'Nightcap', record: 'always-on' },
  { id: 'crown', name: 'Crown', record: 'type-one' },
  { id: 'hardhat', name: 'Hard Hat', record: 'self-playing' },
  { id: 'topper', name: 'Top Hat', record: 'tycoon' },
  { id: 'shades', name: 'Sun Shades', record: 'star-cager' },
  { id: 'bubble', name: 'Space Helmet', record: 'grid-titan' },
  { id: 'wizard', name: 'Star Hat', record: 'type-three' },
  { id: 'halo', name: 'Halo', record: 'aether' },
];

export const HAT_IDS = new Set(WARDROBE.map((h) => h.id));
