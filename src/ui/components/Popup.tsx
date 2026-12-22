import { useEffect, useRef, type ReactNode } from 'react';

/**
 * A sheet that springs up from behind the dock. The courtyard keeps living
 * above it, and `half` sheets leave enough showing that you watch your purchase
 * land. Drag the header down, tap ✕, or tap the dock button again to put it away.
 */
export function Popup({
  title,
  onClose,
  leaving = false,
  half = false,
  children,
}: {
  title: string;
  onClose: () => void;
  leaving?: boolean;
  half?: boolean;
  children: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; at: number; dy: number } | null>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const release = () => {
    const d = drag.current;
    drag.current = null;
    const el = sheet.current;
    if (!d || !el) return;
    const flick = d.dy / Math.max(1, performance.now() - d.at) > 0.5;
    if (d.dy > 110 || (flick && d.dy > 24)) {
      // Carry on from where the finger let go, rather than jumping back first.
      el.animate([{ transform: `translateY(${d.dy}px)` }, { transform: 'translateY(106%)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
      onClose();
      return;
    }
    if (d.dy) el.animate([{ transform: `translateY(${d.dy}px)` }, { transform: 'translateY(0)' }], { duration: 380, easing: 'cubic-bezier(.3,1.55,.5,1)' });
    el.style.transform = '';
    el.style.animation = '';
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden"
      style={{ bottom: 'calc(var(--dock-h) + env(safe-area-inset-bottom, 0px))' }}
      role="dialog"
      aria-modal={!half}
      aria-label={title}
    >
      {!half && (
        <button
          className={`scrim pointer-events-auto absolute inset-0 cursor-default ${leaving ? 'leaving' : ''}`}
          style={{ background: 'var(--scrim)' }}
          onClick={onClose}
          aria-label="Close"
          tabIndex={-1}
        />
      )}
      <div
        ref={sheet}
        className={`sheet pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col overflow-hidden rounded-t-[24px] border-x-[2.5px] border-t-[2.5px] ${leaving ? 'leaving' : ''}`}
        style={{ height: half ? '51%' : 'calc(100% - 118px - env(safe-area-inset-top, 0px))', background: 'var(--bg-panel)', borderColor: 'var(--ink)' }}
      >
        <div
          className="shrink-0 touch-none"
          onPointerDown={(e) => {
            if ((e.target as Element).closest('button')) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { y: e.clientY, at: performance.now(), dy: 0 };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !sheet.current) return;
            const raw = e.clientY - d.y;
            d.dy = raw > 0 ? raw : raw * 0.12; // rubber-bands upward
            sheet.current.style.animation = 'none';
            sheet.current.style.transform = `translateY(${d.dy}px)`;
          }}
          onPointerUp={release}
          onPointerCancel={release}
        >
          <div className="flex items-center justify-between px-4 pb-2 pt-2.5">
            <span className="font-display text-[22px] leading-none">{title}</span>
            <button ref={closeRef} className="btn h-9 w-9 !rounded-full text-[15px] leading-none" onClick={onClose} aria-label={`Close ${title}`}>
              ✕
            </button>
          </div>
          <div className="meander" aria-hidden />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
  );
}
