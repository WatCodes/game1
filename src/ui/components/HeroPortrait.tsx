import { useCallback } from 'react';
import { CALM, catFront } from '../world/cat';
import { heroFur } from '../world/heroes';
import type { C2D } from '../world/ink';
import { Sprite } from './Sprite';

/** A manager, live. Not met yet: only a shape. Leaves headroom for the tall hats. */
export function HeroPortrait({ id, met = true, size = 66 }: { id: string; met?: boolean; size?: number }) {
  const paint = useCallback(
    (ctx: C2D, t: number) => {
      const fur = heroFur(id);
      if (!fur) return;
      ctx.scale(size / 122, size / 122);
      ctx.translate(0, -5);
      catFront(ctx, fur, { t: met ? t : 1, face: { ...CALM, blink: met && t % 3.6 < 0.15 ? 1 : 0 } });
    },
    [id, met, size],
  );
  return (
    <div className="shrink-0" style={{ filter: met ? undefined : 'brightness(0) opacity(.45)' }}>
      <Sprite paint={paint} width={size} height={size} />
    </div>
  );
}
