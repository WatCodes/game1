import type { Rarity } from '../../content/crew';
import { FURS, type Fur } from './cat';

/**
 * The managers (content/crew.ts), dressed: heroes of legend, drawn with the
 * same rig as everyone else in the courtyard. Keyed by manager id.
 */
const HEROES: Record<string, Fur> = {
  pawtroclus: { ...FURS[3], hat: 'plume' },
  meownander: { ...FURS[1], hat: 'straw' },
  kittiope: { ...FURS[2], patch: ['#f5c98a', '#9aa6bd'], hat: 'quill' },
  sockrates: { ...FURS[4], white: '#e9e2ff', hat: 'sage' },
  purrcules: { ...FURS[0], hat: 'lion' },
  purrseus: { coat: '#c9d2e4', shade: '#9aa6bd', eye: '#58c9a5', white: '#ffffff', hat: 'mirror' },
  icatrus: { coat: '#fff1da', shade: '#e2c9a2', eye: '#5cc8f2', patch: ['#f2933d', '#a8693f'], hat: 'wings' },
  meowdusa: { coat: '#a9c98a', shade: '#7fa364', eye: '#ffce2e', hat: 'snakes' },
  clawdysseus: { coat: '#5a5470', shade: '#423c57', eye: '#64e0ff', white: '#fff1da', hat: 'sailor' },
  pawseidon: { coat: '#7fc4d8', shade: '#4f97b0', eye: '#fff2a0', white: '#e8fbff', stripe: '#3f88a4', hat: 'trident' },
  purrometheus: { coat: '#d9622b', shade: '#ab4517', eye: '#ffe27a', stripe: '#8f3510', white: '#ffd9b0', hat: 'flame' },
};
export const heroFur = (id: string): Fur | undefined => HEROES[id];

/** One colour per rarity, and per zone of the flight. Ink reads on all four. */
export const RARITY_COLOR: Record<Rarity, string> = { 0: '#7fd694', 1: '#4fc3f2', 2: '#ff8a55', 3: '#ffce2e' };
