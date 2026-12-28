import type { GameState, Num } from './types';
import { SOCIALS } from '../content/monetization';
import { CONFIG } from '../content/config';
import { crateSize } from './formulas';
import { fullSaleRate } from './economy';

export function socialAmount(s: GameState): Num {
  return crateSize(fullSaleRate(s), CONFIG.SOCIAL_SECONDS, (Object.values(s.sources)[0]?.baseCost ?? 0) * CONFIG.AD_CRATE_FLOOR_UNITS);
}

/** The gift for visiting an account: once each, for good. 0 if already given. */
export function claimSocial(s: GameState, id: string): Num {
  if (s.socials.includes(id) || !SOCIALS.some((x) => x.id === id)) return 0;
  const amount = socialAmount(s);
  s.socials = [...s.socials, id];
  s.credits += amount;
  s.crew.launches += CONFIG.SOCIAL_LAUNCHES;
  return amount;
}
