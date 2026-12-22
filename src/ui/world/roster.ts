import type { Fur } from './cat';
import { FURS, WALTER_FUR } from './cat';

/**
 * Who works where. Every power source has one cat who runs it, with a coat and
 * a story of their own, so a station is somebody's job and not a tile.
 *
 * Keyed by source id (content/sources.ts). Presentation only: meeting a cat is
 * worked out from the save, never stored in it (see `colony()`).
 */
export interface CatBio {
  id: string;
  name: string;
  tier: number;
  job: string;
  bio: string;
  fur: Fur;
}

const c = (coat: string, shade: string, eye: string, rest: Partial<Fur> = {}): Fur => ({ coat, shade, eye, ...rest });

export const WALTER: CatBio = {
  id: 'walter', name: 'Walter', tier: 0, job: 'Management',
  bio: 'Has seen lightning before. Was not impressed then either.', fur: WALTER_FUR,
};

export const ROSTER: CatBio[] = [
  { id: 'battery-bank', tier: 0, name: 'Biscuit', job: 'Biscuit Kneader', bio: 'Has been kneading the same loaf since Tuesday. It is nearly ready.', fur: FURS[0] },
  { id: 'diesel-genset', tier: 0, name: 'Purl', job: 'Yarn Dynamo', bio: 'Insists the yarn started it.', fur: FURS[2] },
  { id: 'coal-plant', tier: 0, name: 'Slate', job: 'Scratching Post Turbine', bio: 'Was told to stop scratching. Got a turbine instead.', fur: FURS[1] },
  { id: 'gas-turbine', tier: 0, name: 'Comet', job: 'Zoomie Track', bio: 'Runs at 3 a.m. whether or not the grid needs it.', fur: FURS[3] },

  { id: 'solar-farm', tier: 1, name: 'Mochi', job: 'Sunbeam Nappery', bio: 'Follows one sunbeam across the island each day. Calls it a commute.', fur: c('#fff1da', '#e2c9a2', '#5cc8f2', { patch: ['#f2933d', '#5a5470'] }) },
  { id: 'wind-farm', tier: 1, name: 'Zephyr', job: 'Whisker Windmill', bio: 'Checks the wind with whiskers. Has never been wrong, only early.', fur: c('#c9d2e4', '#9aa6bd', '#58c9a5', { white: '#ffffff' }) },
  { id: 'hydro-dam', tier: 1, name: 'Puddle', job: 'Fountain Dam', bio: 'The only cat in the colony who likes baths. Nobody asks.', fur: c('#f4e3c8', '#d3b98f', '#58b7f0', { points: '#6b4a3a' }) },
  { id: 'geothermal-plant', tier: 1, name: 'Ember', job: 'Hearthstone Well', bio: 'Found the warmest rock in the world and sat on it.', fur: c('#d9622b', '#ab4517', '#ffd23f', { stripe: '#8f3510', white: '#ffd9b0' }) },

  { id: 'fission-reactor', tier: 2, name: 'Atom', job: 'Purr Reactor', bio: 'Purrs at exactly fifty hertz. The city is synced to it.', fur: c('#9aa6bd', '#74809a', '#b6ec4e', { white: '#eef3ff' }) },
  { id: 'breeder-reactor', tier: 2, name: 'Nona', job: 'Nine Lives Breeder', bio: 'On life six. Says five was the fun one.', fur: c('#3a3350', '#272138', '#ffc23c') },
  { id: 'fusion-tokamak', tier: 2, name: 'Caesar', job: 'Pride Fusion Core', bio: 'Technically a lion on the paperwork.', fur: c('#f5c98a', '#d6a05c', '#58c9a5', { stripe: '#cf8f45' }) },

  { id: 'orbital-solar-array', tier: 3, name: 'Laika', job: 'Orbital Sunbeam Array', bio: 'Named after a dog. Will not be discussing it.', fur: c('#fff6e6', '#dbcdb4', '#ff9a3d', { points: '#c4793b' }) },
  { id: 'space-elevator-tap', tier: 3, name: 'Otis', job: 'Skyclaw Elevator', bio: 'Presses every button on the way up.', fur: c('#a8693f', '#7e4a2a', '#ffd23f', { white: '#f7dcb8' }) },
  { id: 'antimatter-plant', tier: 3, name: 'Anti', job: 'Antimatter Cattery', bio: 'Must never meet Matter, who is lovely.', fur: c('#ffffff', '#ccd3e6', '#ff6fae') },

  { id: 'star-lifter', tier: 4, name: 'Helia', job: 'Sun-Lifter', bio: 'Lifts from the knees.', fur: c('#ffb03a', '#dc7f16', '#e2503c', { white: '#fff0c4', stripe: '#d06a10' }) },
  { id: 'solar-statite-swarm', tier: 4, name: 'Mote', job: 'Statite Prowl', bio: 'One of nine thousand. The others are also called Mote.', fur: c('#7e4a2a', '#5a3218', '#ffd23f', { stripe: '#4a2812' }) },
  { id: 'dyson-node', tier: 4, name: 'Napkin', job: 'Dyson Cradle', bio: 'Drew the whole sphere on a napkin, then slept on the napkin.', fur: c('#9aa6bd', '#74809a', '#ffd23f', { patch: ['#626e89', '#fff1da'] }) },

  { id: 'penrose-ring', tier: 5, name: 'Twirl', job: 'Penrose Prowl Ring', bio: 'Steals speed from a black hole. It has not noticed.', fur: c('#fff1da', '#d9c19a', '#5cc8f2', { patch: ['#35304a', '#f2933d'] }) },
  { id: 'hawking-tap', tier: 5, name: 'Umbra', job: 'Hawking Whisker', bio: 'Proved the dark glows a little. Naps in the glow.', fur: c('#5a5470', '#423c57', '#ffc23c', { white: '#e9e2ff' }) },
  { id: 'matrioshka-node', tier: 5, name: 'Dolly', job: 'Matrioshka Nest', bio: 'There is a smaller cat inside. And another inside that.', fur: c('#e0563c', '#b23a24', '#ffe27a', { white: '#ffe9d6' }) },

  { id: 'neutron-star-tap', tier: 6, name: 'Pebble', job: 'Neutron Claw', bio: 'Weighs as much as a mountain. Prefers your lap.', fur: c('#8fa4d8', '#6679b0', '#fff2a0', { stripe: '#5567a0' }) },
  { id: 'quasar-collector', tier: 6, name: 'Dazzle', job: 'Quasar Collector', bio: 'Outshone a galaxy once and has been insufferable since.', fur: c('#fff9ec', '#d8d2ec', '#64e0ff', { points: '#6d5bb5' }) },
  { id: 'galactic-relay', tier: 6, name: 'Echo', job: 'Galactic Relay', bio: 'Answers every message. Forty thousand years late.', fur: c('#35304a', '#241f36', '#64e0ff', { white: '#d8ecff' }) },

  { id: 'zero-point-extractor', tier: 7, name: 'Nil', job: 'Zero-Point Whisker', bio: 'Gets something from nothing. Mostly crumbs.', fur: c('#e9ddff', '#bba6e8', '#ff6fae') },
  { id: 'wormhole-siphon', tier: 7, name: 'Loop', job: 'Wormhole Siphon', bio: 'Left through one end last week. Arrives yesterday.', fur: c('#f2933d', '#cf6d22', '#7fdb5a', { patch: ['#fff1da', '#7657e0'] }) },
  { id: 'vacuum-turbine', tier: 7, name: 'Omega', job: 'Aether Turbine', bio: 'The last cat. Also, by some accounts, the first.', fur: c('#ffffff', '#c7d6ea', '#ffce2e', { points: '#ffb3d2' }) },
];

const BY_ID = new Map(ROSTER.map((r) => [r.id, r]));

export const bioFor = (sourceId: string): CatBio | undefined => BY_ID.get(sourceId);

/** The coat of whoever runs a source. The Aether tail repeats the cast. */
export const furFor = (sourceId: string, i: number): Fur => BY_ID.get(sourceId)?.fur ?? ROSTER[(sourceId.length * 7 + i * 5) % ROSTER.length].fur;

/** Everyone in work order, and whether the player has met them yet. */
export function colony(tier: number, owned: (sourceId: string) => number): { cat: CatBio; met: boolean }[] {
  return [{ cat: WALTER, met: true }, ...ROSTER.map((cat) => ({ cat, met: cat.tier < tier || (cat.tier === tier && owned(cat.id) > 0) }))];
}
