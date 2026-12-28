import type { ReactNode } from 'react';

/**
 * Hand-drawn icons in the world's own style: flat colour, one ink outline.
 * Inline SVG, so there's no icon font and nothing to load.
 */
const S = { stroke: '#0c1530', strokeWidth: 2.4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const icon = (children: ReactNode) =>
  function Icon({ size = 32 }: { size?: number }) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
        {children}
      </svg>
    );
  };

export const BoltIcon = icon(<path d="M19 2 6 18h8l-3 12 15-18h-9l5-10z" fill="#ffce2e" {...S} />);
export const CoinIcon = icon(
  <>
    <circle cx="16" cy="16" r="12.5" fill="#ffce2e" {...S} />
    <path d="M10 13.500 11.500 9l3 2.500h3L20.500 9l1.500 4.500c.7 5-2 8-6 8s-6.700-3-6-8z" fill="#fff3c0" stroke="#b97a0c" strokeWidth="1.8" strokeLinejoin="round" />
  </>,
);
export const FlaskIcon = icon(
  <>
    <path d="M12.500 3.500h7v8l7 12c1.500 3-.3 5-3 5h-15c-2.700 0-4.500-2-3-5l7-12z" fill="#fff6e6" {...S} />
    <path d="M9.300 18.500h13.400l3.300 5.700c.8 1.800-.4 3-2.500 3h-15c-2.100 0-3.300-1.200-2.500-3z" fill="#38b6ee" />
    <path d="M12.500 3.500h7v8l7 12c1.500 3-.3 5-3 5h-15c-2.700 0-4.500-2-3-5l7-12z" {...S} />
    <circle cx="13.500" cy="22.500" r="1.600" fill="#fff" />
    <circle cx="18.500" cy="20.500" r="1.100" fill="#fff" />
  </>,
);
export const StarIcon = icon(<path d="m16 2.500 4 8.700 9.500 1.200-7 6.500 1.900 9.400L16 23.600l-8.400 4.700 1.900-9.400-7-6.500 9.500-1.200z" fill="#b48bff" {...S} />);
export const TempleIcon = icon(
  <>
    <path d="M7 14h4v11H7zM14 14h4v11h-4zM21 14h4v11h-4z" fill="#fff6e6" {...S} />
    <path d="M3 13.500 16 4l13 9.500z" fill="#f0703c" {...S} />
    <path d="M3.500 24.500h25v4h-25z" fill="#f0703c" {...S} />
  </>,
);
export const ChartIcon = icon(
  <>
    <path d="M4 5h24v22H4z" fill="#fff6e6" {...S} />
    <path d="m8 21 5-6 4 3.500 7-8.500" stroke="#0c1530" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="m8 21 5-6 4 3.500 7-8.500" stroke="#5fd68c" strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round" />
  </>,
);
export const AmphoraIcon = icon(
  <>
    <path d="M10 8c-5 0-5 7-1 8M22 8c5 0 5 7 1 8" {...S} strokeWidth="3" />
    <path d="M11.500 4h9v3.500c5 3 5.500 12-1.500 17.500v3h-6v-3C6 19.500 6.500 10.500 11.500 7.500z" fill="#f0703c" {...S} />
    <path d="M8.600 13.500h14.800M8.800 17.500h14.400" stroke="#0c1530" strokeWidth="2" />
  </>,
);
export const RiseIcon = icon(
  <>
    <path d="M16 3 5 14.500h6V21h10v-6.500h6z" fill="#b48bff" {...S} />
    <path d="M11 24.500h10v4H11z" fill="#ffce2e" {...S} />
  </>,
);
export const PawIcon = icon(
  <>
    <path d="M16 15c4.500 0 8.500 4.500 8.500 8.500 0 3-2.500 4.500-5 4-2.300-.5-4.700-.5-7 0-2.500.5-5-1-5-4C7.500 19.500 11.500 15 16 15z" fill="#ffce2e" {...S} />
    <ellipse cx="6.500" cy="14.500" rx="3" ry="4" fill="#ffce2e" {...S} />
    <ellipse cx="12.500" cy="8" rx="3.200" ry="4.500" fill="#ffce2e" {...S} />
    <ellipse cx="19.500" cy="8" rx="3.200" ry="4.500" fill="#ffce2e" {...S} />
    <ellipse cx="25.500" cy="14.500" rx="3" ry="4" fill="#ffce2e" {...S} />
  </>,
);
export const LockIcon = icon(
  <>
    <path d="M10 14v-3.500a6 6 0 0 1 12 0V14" {...S} strokeWidth="3.500" />
    <path d="M6.500 14h19v13.500h-19z" fill="#8296c8" {...S} />
  </>,
);

/** The Colony: a cat's face, front on. */
export const CatIcon = icon(
  <>
    <path d="M5 4.500 11 8.500c3-1 7-1 10 0l6-4c1.500 4 2 8 1.500 12C28 23 23 27 16 27S4 23 3.500 16.500C3 12.500 3.500 8.500 5 4.500z" fill="#fff6e6" {...S} />
    <ellipse cx="11" cy="16.500" rx="1.900" ry="2.700" fill="#0c1530" />
    <ellipse cx="21" cy="16.500" rx="1.900" ry="2.700" fill="#0c1530" />
    <path d="M14.500 20h3L16 21.800z" fill="#ef7d8b" stroke="#ef7d8b" strokeWidth="1" strokeLinejoin="round" />
  </>,
);

export function MedalIcon({ size = 32, color, ribbon }: { size?: number; color: string; ribbon: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className="shrink-0" aria-hidden>
      <path d="M8 2h6l3 9-5 3zM24 2h-6l-3 9 5 3z" fill={ribbon} {...S} />
      <circle cx="16" cy="20" r="9.500" fill={color} {...S} />
      <path d="m18 13.500-6 7.500h3.500l-1.500 5.500 6-7.500h-3.500z" fill="#0c1530" />
    </svg>
  );
}

export const CatapultIcon = icon(
  <>
    <path d="M8 10.500 17 18" {...S} strokeWidth="6.500" />
    <path d="M8 10.500 17 18" stroke="#e8b76f" strokeWidth="2.600" strokeLinecap="round" />
    <path d="M10.500 25 16 14.500h3L24.500 25z" fill="#c98a4c" {...S} />
    <path d="M3.500 22.500h25v4h-25z" fill="#a8693f" {...S} />
    <circle cx="7.500" cy="8" r="5" fill="#f0703c" {...S} />
    <circle cx="8.500" cy="27" r="2.800" fill="#ffce2e" {...S} />
    <circle cx="23.500" cy="27" r="2.800" fill="#ffce2e" {...S} />
  </>,
);
