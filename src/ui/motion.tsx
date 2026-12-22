import { useEffect, useRef, useState } from 'react';

/**
 * Motion helpers shared by the interface. The game publishes 12 times a second;
 * these fill in the frames between so nothing on screen ever steps.
 */

/**
 * Ease a number towards `value` every frame and hand it to `paint`. Writes to
 * the DOM directly: rendering React at 60 Hz for a counter would be waste.
 */
export function useRolling(value: number, paint: (n: number) => void): void {
  const shown = useRef(value);
  const target = useRef(value);
  const raf = useRef(0);
  const painter = useRef(paint);
  painter.current = paint;

  useEffect(() => {
    target.current = value;
    if (raf.current) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const gap = target.current - shown.current;
      const near = Math.abs(gap) <= Math.abs(target.current) * 0.0004 || !Number.isFinite(gap);
      shown.current = near ? target.current : shown.current + gap * Math.min(1, dt * 11);
      painter.current(shown.current);
      raf.current = near ? 0 : requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, [value]);
  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    },
    [],
  );
}

/** A counter that rolls between values instead of snapping. */
export function Rolling({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  const first = useRef(format(value));
  useRolling(value, (n) => {
    const text = format(n);
    if (el.current && el.current.textContent !== text) el.current.textContent = text;
  });
  return (
    <span ref={el} className={className}>
      {first.current}
    </span>
  );
}

/**
 * Keep something mounted long enough to animate away. Returns what to render
 * and whether it is on its way out.
 */
export function usePresence<T>(value: T | null, ms = 240): [T | null, boolean] {
  const [held, setHeld] = useState<T | null>(value);
  useEffect(() => {
    if (value !== null) {
      setHeld(value);
      return;
    }
    const t = window.setTimeout(() => setHeld(null), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return value !== null ? [value, false] : [held, held !== null];
}
