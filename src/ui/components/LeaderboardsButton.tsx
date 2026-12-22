import { useState } from 'react';
import { gameCenterAvailable, showLeaderboards } from '../../platform/gameCenter';

/**
 * Opens Apple's leaderboard screen. iOS only — absent on the web and Android,
 * where there is nothing to open. Docs: docs/GAME_CENTER.md.
 */
export function LeaderboardsButton() {
  const [failed, setFailed] = useState(false);
  if (!gameCenterAvailable()) return null;

  return (
    <div className="card p-3">
      <button
        className="btn btn-gold w-full py-2 font-display text-[16px]"
        onClick={() => {
          setFailed(false);
          void showLeaderboards().then((ok) => setFailed(!ok));
        }}
      >
        Leaderboards
      </button>
      {failed && (
        <p className="mt-1.5 text-center font-body text-[12.5px] text-ink-dim">
          Game Center isn&rsquo;t signed in. Sign in under Settings → Game Center, then try again.
        </p>
      )}
    </div>
  );
}
