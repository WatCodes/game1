import { useState } from 'react';
import { HELP_SECTIONS } from '../../content/help';
import { openPrivacyChoices, privacyChoicesAvailable } from '../../platform/ads';

/**
 * The privacy policy and support page, reachable from inside the game.
 * Codex audit #02: Apple asks for an in-app link, not only the listing's.
 *
 * Both pages ship in the app bundle (public/), so they open offline and match
 * the build the player has; the published copy is linked for the latest text.
 * Shown in a frame rather than navigated to, because navigating the game's own
 * web view away would unload the game.
 */
const DOCS = [
  { id: 'privacy', title: 'Privacy policy', file: 'privacy.html', web: 'https://watcodes.github.io/game1/privacy.html' },
  { id: 'support', title: 'Support', file: 'support.html', web: 'https://watcodes.github.io/game1/support.html' },
] as const;

/**
 * The Field Manual — a reference the player can reach at any time.
 *
 * Accordion rather than one long scroll: nine systems of flat prose is a wall,
 * and someone opening this is looking for one answer, not a read. Everything
 * starts collapsed so the list of titles doubles as a table of contents.
 */
export function HelpPanel() {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-2 px-4 py-3.5">
      <p className="text-center font-body text-[11.5px] italic text-ink-dim">
        Nothing here is a secret — it is all discoverable in play. This is just faster.
      </p>

      {HELP_SECTIONS.map((s) => {
        const isOpen = open === s.id;
        return (
          <div key={s.id} className="rounded-xl border border-line bg-raised">
            <button
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left"
              onClick={() => setOpen(isOpen ? null : s.id)}
              aria-expanded={isOpen}
            >
              <span className="font-display text-[12.5px] font-semibold">{s.title}</span>
              <span className="font-mono text-[11px] text-ink-dim" aria-hidden>
                {isOpen ? '−' : '+'}
              </span>
            </button>
            {isOpen && (
              <div className="flex flex-col gap-2 px-3.5 pb-3">
                {s.body.map((p, i) => (
                  <p key={i} className="font-body text-[11.5px] leading-relaxed text-ink-dim">
                    {p}
                  </p>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <h3 className="mt-2 font-display text-[11px] font-semibold text-ink-dim" style={{ letterSpacing: '.14em' }}>
        PRIVACY &amp; SUPPORT
      </h3>
      {DOCS.map((d) => {
        const isOpen = open === d.id;
        return (
          <div key={d.id} className="rounded-xl border border-line bg-raised">
            <button
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left"
              onClick={() => setOpen(isOpen ? null : d.id)}
              aria-expanded={isOpen}
            >
              <span className="font-display text-[12.5px] font-semibold">{d.title}</span>
              <span className="font-mono text-[11px] text-ink-dim" aria-hidden>
                {isOpen ? '−' : '+'}
              </span>
            </button>
            {isOpen && (
              <div className="flex flex-col gap-2 px-3.5 pb-3">
                <iframe
                  title={d.title}
                  src={`${import.meta.env.BASE_URL}${d.file}`}
                  className="h-[55vh] w-full rounded-lg border border-line bg-white"
                />
                <a
                  href={d.web}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[10.5px] text-ink-dim underline"
                >
                  Latest version online ↗
                </a>
              </div>
            )}
          </div>
        );
      })}
      {privacyChoicesAvailable() && (
        <button
          className="rounded-xl border border-line bg-raised px-3.5 py-2.5 text-left font-display text-[12.5px] font-semibold"
          onClick={() => void openPrivacyChoices()}
        >
          Ad privacy choices
        </button>
      )}
    </div>
  );
}
