import { useEffect, type ComponentType } from 'react';
import { useGame, type Toast } from '../../store/gameStore';
import { blip } from '../audio';
import { BoltIcon, FlaskIcon, LockIcon, PawIcon, StarIcon, TempleIcon } from './icons';

const LOOK: Record<Toast['kind'], { tint: string; Icon: ComponentType<{ size?: number }> }> = {
  milestone: { tint: '#ff9a4d', Icon: BoltIcon },
  research: { tint: '#c9efff', Icon: FlaskIcon },
  stage: { tint: '#bdf0ce', Icon: TempleIcon },
  ascend: { tint: '#e6d6ff', Icon: StarIcon },
  info: { tint: '#8fd0f5', Icon: PawIcon },
  error: { tint: 'var(--danger)', Icon: LockIcon },
};

function ToastCard({ toast }: { toast: Toast }) {
  const dismissToast = useGame((s) => s.actions.dismissToast);
  const { tint, Icon } = LOOK[toast.kind];

  useEffect(() => {
    // Actions play their own sound through ui/feedback (a purchase, a
    // channel, research, a stage). Toasts only voice what happens on its own:
    // milestones, records, warnings. Codex audit #58.
    if (toast.kind === 'milestone' || toast.kind === 'ascend' || toast.kind === 'error') blip(toast.kind);
    const t = setTimeout(() => dismissToast(toast.id), toast.kind === 'error' ? 9000 : 3600);
    return () => clearTimeout(t);
  }, [toast.id, toast.kind, dismissToast]);

  return (
    <button
      className="toast-enter pointer-events-auto flex max-w-full items-center gap-2.5 rounded-[17px] border-[2.5px] py-1 pl-1 pr-3.5 text-left"
      style={{ background: '#fff6e2', borderColor: 'var(--ink)', color: 'var(--ink)', boxShadow: '0 3px 0 var(--ink)' }}
      onClick={() => dismissToast(toast.id)}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border-2" style={{ background: tint, borderColor: 'var(--ink)' }}>
        <Icon size={25} />
      </span>
      <span className="min-w-0">
        <span className="block font-display text-[15px] leading-[1.1]">{toast.text}</span>
        {toast.detail && <span className="mt-0.5 block text-[12px] font-extrabold leading-tight opacity-70">{toast.detail}</span>}
      </span>
    </button>
  );
}

/**
 * Just under the header, clear of every control the thumb is using. Newest
 * three only. With a full sheet open they move up over the dimmed header, so
 * they never land on what was just opened; while a full-screen scene plays they
 * wait for it (`hold`) rather than expiring unseen behind it.
 */
export function Toasts({ hold, high }: { hold: boolean; high: boolean }) {
  const toasts = useGame((s) => s.toasts);
  const beside = useGame((s) => s.display.unlocks.crew) && !high; // leave the Managers button showing
  if (hold) return null;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-[45] mx-auto flex w-full max-w-sm flex-col items-center gap-1.5 px-4"
      style={{ paddingLeft: beside ? 88 : undefined, top: high ? 'calc(env(safe-area-inset-top, 0px) + 8px)' : 'calc(var(--hud, 206px) + 8px)' }}
      role="status"
      aria-live="polite"
    >
      {toasts.slice(high ? -2 : -3).map((t) => (
        <ToastCard key={t.id} toast={t} />
      ))}
    </div>
  );
}
