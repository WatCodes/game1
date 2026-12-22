import { useState } from 'react';
import { setSoundMode, soundMode, type SoundMode } from '../audio';

const NEXT: Record<SoundMode, SoundMode> = { all: 'effects', effects: 'off', off: 'all' };
const SAY: Record<SoundMode, string> = {
  all: 'Sound: music and effects. Tap for effects only',
  effects: 'Sound: effects only. Tap to mute',
  off: 'Sound: muted. Tap for music and effects',
};

/** Music and effects, effects only, or nothing: always one tap away. */
export function SoundToggle() {
  const [mode, setMode] = useState(soundMode);
  return (
    <button
      className="btn flex h-8 w-8 items-center justify-center !rounded-full"
      onClick={() => {
        setSoundMode(NEXT[mode]);
        setMode(NEXT[mode]);
      }}
      aria-label={SAY[mode]}
    >
      <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {mode === 'all' ? (
          <>
            <path d="M7 15V4.500l9-2V13" />
            <circle cx="4.800" cy="15" r="2.300" fill="currentColor" />
            <circle cx="13.800" cy="13" r="2.300" fill="currentColor" />
          </>
        ) : (
          <>
            <path d="M3 7.500h3l4.500-4v13L6 12.500H3z" fill="currentColor" />
            {mode === 'effects' ? <path d="M13.500 7c1.500 1.700 1.500 4.300 0 6M16 4.500c3 3.200 3 7.800 0 11" /> : <path d="m13.500 7.500 5 5m0-5-5 5" />}
          </>
        )}
      </svg>
    </button>
  );
}
