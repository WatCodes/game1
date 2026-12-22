import { useEffect } from 'react';
import { useGame, type Toast } from '../../store/gameStore';
import { blip } from '../audio';

const KIND_STYLE: Record<Toast['kind'], string> = {
  milestone: 'var(--amber)',
  research: '#7fdcff',
  stage: 'var(--ok)',
  ascend: 'var(--violet)',
  info: '#fff6e2',
  error: 'var(--danger)',
};

function ToastCard({ toast }: { toast: Toast }) {
  const dismissToast = useGame((s) => s.actions.dismissToast);

  useEffect(() => {
    // Actions play their own sound through ui/feedback (a purchase, a
    // channel, research, a stage). Toasts only voice what happens on its own:
    // milestones, records, warnings. Codex audit #58.
    if (toast.kind === 'milestone' || toast.kind === 'ascend' || toast.kind === 'error') blip(toast.kind);
    const t = setTimeout(() => dismissToast(toast.id), 4000);
    return () => clearTimeout(t);
  }, [toast.id, toast.kind, dismissToast]);

  return (
    <button
      className="toast-enter pointer-events-auto max-w-full rounded-2xl border-[2.5px] px-3.5 py-1.5 text-center text-[13px] font-extrabold leading-snug"
      style={{ background: KIND_STYLE[toast.kind], borderColor: 'var(--ink)', color: 'var(--ink)', boxShadow: '0 3px 0 var(--ink)' }}
      onClick={() => dismissToast(toast.id)}
    >
      {toast.text}
    </button>
  );
}

export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  return (
    // Just under the header: in view whatever is open, and clear of every
    // control the thumb is using. Newest three only — a burst of milestones
    // should not wallpaper the courtyard.
    <div
      className="pointer-events-none fixed inset-x-0 z-[45] mx-auto flex w-full max-w-sm flex-col items-center gap-1.5 px-4"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 206px)' }}
      role="status"
      aria-live="polite"
    >
      {toasts.slice(-3).map((t) => (
        <ToastCard key={t.id} toast={t} />
      ))}
    </div>
  );
}
