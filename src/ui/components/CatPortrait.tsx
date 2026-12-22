import { useEffect, useRef } from 'react';
import type { Fur } from '../world/cat';
import { runPortrait } from '../world/cat-portrait';

/** One live cat, for anywhere outside the courtyard. */
export function CatPortrait({ fur, pose = 'front', width = 80, height = 86, scale = 1, className = '' }: { fur: Fur; pose?: 'front' | 'loaf'; width?: number; height?: number; scale?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (ref.current ? runPortrait(ref.current, fur, pose, width, height, scale) : undefined), [fur, pose, width, height, scale]);
  return <canvas ref={ref} className={`pointer-events-none ${className}`} style={{ width, height }} aria-hidden />;
}
