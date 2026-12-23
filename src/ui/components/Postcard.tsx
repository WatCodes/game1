import { useCallback } from 'react';
import { ageFor } from '../world/ages';
import { ink, INK, type C2D } from '../world/ink';
import { paintWonder } from '../world/wonders';
import { Sprite } from './Sprite';

const W = 330;
const H = 150;

/**
 * A live view of another age: its own sky and landmarks, and the Wonder waiting
 * there still only chalked in. What an ascension actually buys.
 */
export function Postcard({ tier }: { tier: number }) {
  const paint = useCallback(
    (c: C2D, t: number) => {
      const age = ageFor(tier);
      const hz = H - 24;
      c.translate(-W / 2, -H);
      const g = c.createLinearGradient(0, 0, 0, hz);
      age.sky.forEach((s, i, all) => g.addColorStop(i / (all.length - 1), s));
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      age.still(c, W, hz);
      age.live(c, W, hz, t);
      c.beginPath();
      c.ellipse(W / 2, H + 58, W * 0.8, 84, 0, 0, Math.PI * 2);
      ink(c, age.ground[0], 3);
      c.save();
      c.translate(W / 2, hz + 8);
      c.scale(0.94, 0.94);
      paintWonder(c, age, tier, 0, 0, 0, t);
      c.restore();
      c.strokeStyle = INK;
    },
    [tier],
  );
  return (
    <div className="flex h-[150px] justify-center overflow-hidden rounded-[13px] border-[2.5px]" style={{ borderColor: 'var(--ink)' }}>
      <Sprite paint={paint} width={W} height={H} className="shrink-0" />
    </div>
  );
}
