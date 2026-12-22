import { useCallback } from 'react';
import { ageFor } from '../world/ages';
import { CALM } from '../world/cat';
import type { C2D } from '../world/ink';
import { bioFor, furFor } from '../world/roster';
import { paintStationBase, stationArt, stationLevel, stationRise } from '../world/stations';
import { Sprite } from './Sprite';

/** A source as it looks in the courtyard, at the level it has reached. */
export function StationSprite({ id, slot, tier, owned, size = 74 }: { id: string; slot: number; tier: number; owned: number; size?: number }) {
  const level = Math.min(3, stationLevel(owned)); // the later extras don't fit a tile
  const running = owned > 0;
  const paint = useCallback(
    (ctx: C2D, t: number) => {
      const age = ageFor(tier);
      const blink = t % 3.9 < 0.15 ? 1 : 0;
      ctx.translate(0, -13);
      ctx.scale(size / 104, size / 104);
      if (level < 3) paintStationBase(ctx, age, level, t);
      else paintStationBase(ctx, age, 2, t); // flags would crowd the frame
      ctx.translate(0, -stationRise(level));
      // Not built yet: everything's there, nothing's moving.
      stationArt(tier, slot)(ctx, age, furFor(id, slot), { ...CALM, blink: running ? blink : 0 }, running ? t : 0.4, 1);
    },
    [id, slot, tier, level, running, size],
  );
  const age = ageFor(tier);
  return (
    <div
      className="shrink-0 overflow-hidden rounded-[14px] border-[2.5px]"
      style={{ borderColor: 'var(--ink)', background: `linear-gradient(${age.sky[1]} 62%, ${age.ground[0]} 62%)`, filter: running ? undefined : 'saturate(.45)' }}
      title={bioFor(id)?.name}
    >
      <Sprite paint={paint} width={size} height={size} />
    </div>
  );
}
