import { useState } from 'react';
import { audioEnabled, setAudioEnabled } from '../audio';

/** Mute, always one tap away: a phone game without one is a phone game people close. */
export function SoundToggle() {
  const [on, setOn] = useState(audioEnabled);
  const toggle = () => {
    setAudioEnabled(!on);
    setOn(!on);
  };
  return (
    <button className="btn flex h-8 w-8 items-center justify-center !rounded-full" onClick={toggle} aria-pressed={on} aria-label={on ? 'Mute audio' : 'Enable audio'}>
      <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 7.500h3l4.500-4v13L6 12.500H3z" fill="currentColor" />
        {on ? <path d="M13.500 7c1.500 1.700 1.500 4.300 0 6M16 4.500c3 3.200 3 7.800 0 11" /> : <path d="m13.500 7.500 5 5m0-5-5 5" />}
      </svg>
    </button>
  );
}
