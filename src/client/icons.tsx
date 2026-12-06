type IconProps = { color?: string };

const base = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

export const LadderIcon = ({ color = '#C79A58' }: IconProps) => (
  <svg {...base} strokeWidth={1.8} stroke={color}>
    <path d="M8 2.5l-.6 19M16.2 2l.4 19.5" />
    <path d="M7.9 7h8.3M7.7 12.2h3.4M13.2 12.3h3.2M7.5 17.2h9" />
  </svg>
);

/** A pale skeletal hand clawing up through the floor. */
export const GhostIcon = ({ color = '#E8E1CC' }: IconProps) => (
  <svg {...base} strokeWidth={0.8} stroke="#1a0b0e" fill={color}>
    <rect x="4.6" y="4" width="2.7" height="10" rx="1.35" />
    <rect x="8.2" y="1.4" width="2.7" height="12" rx="1.35" />
    <rect x="11.9" y="1" width="2.7" height="12.4" rx="1.35" />
    <rect x="15.6" y="3.2" width="2.7" height="10.4" rx="1.35" />
    <path d="M4.6 12.5C2.8 11 1.6 11.6 2 13.6c.6 2.6 2.3 4.4 3.6 5.2z" />
    <path d="M4.6 12h13.7v3.2c0 3.3-2.6 6-6.8 6s-6.9-2.7-6.9-6z" />
    <path d="M5.8 6.6h1M9.4 5.4h1M13.1 5.2h1M16.8 7h1M5.8 9.6h1M9.4 9.2h1M13.1 9h1M16.8 10h1" stroke="#1a0b0e" strokeWidth="0.7" />
  </svg>
);

/** A cursed chest with iron bands and a glowing keyhole. */
export const ChestIcon = ({ color = '#7FD1C0' }: IconProps) => (
  <svg {...base} strokeWidth={1.4} stroke="#06100f">
    <path d="M3.5 10.5a8.5 6 0 0 1 17 0V20h-17z" fill="#3a2a1c" />
    <path d="M3.5 10.5h17" stroke="#8a8f94" strokeWidth="1.4" />
    <path d="M8 5.2V20M16 5.2V20" stroke="#6b6f74" strokeWidth="1.3" />
    <rect x="10" y="11" width="4" height="5" rx="1" fill="#1c1410" stroke={color} />
    <circle cx="12" cy="13" r="0.9" fill={color} stroke="none" />
    <path d="M12 13.4v1.8" stroke={color} strokeWidth="0.9" />
  </svg>
);

/** Tile 1: the rusted gate you enter by. */
export const GateIcon = ({ color = '#8a8f94' }: IconProps) => (
  <svg {...base} strokeWidth={1.6} stroke={color}>
    <path d="M4 21V10a8 8 0 0 1 16 0v11M8 21V9.5M12 21V6M16 21V9.5M4 15h16" />
  </svg>
);

/** Tile 64: the arched door with daylight behind it. */
export const ExitIcon = ({ color = '#FFE9A8' }: IconProps) => (
  <svg {...base} strokeWidth={1.6} stroke={color}>
    <path d="M5 21V10a7 7 0 0 1 14 0v11z" fill="rgba(255,233,168,0.28)" />
    <path d="M12 3v18M2 21h20" />
  </svg>
);

/** Faint engraved marks on the floor slabs (a snake, a warning, a moon, an eye). */
export const Rune = ({ k }: { k: number }) => {
  const shapes = [
    <g key="s">
      <path d="M16 7.500C8 5 4.500 9.500 11 12.500s6 5.500-4.500 6" strokeWidth="2.800" />
      <circle cx="17.200" cy="7.200" r="2.600" fill="currentColor" />
      <path d="M19.600 6.200l2.200-1.200M19.700 8.200l2.300 1" strokeWidth="1.200" />
      <circle cx="17.800" cy="6.500" r="0.700" fill="#0b0a14" stroke="none" />
    </g>,
    <path key="t" d="M12 4l8 14H4zM12 10v4" />,
    <path key="m" d="M15 4a8 8 0 1 0 0 16 6.5 6.5 0 0 1 0-16z" />,
    <path key="e" d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9.5v5" />,
  ];
  return (
    <svg className="rune" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {shapes[k % shapes.length]}
    </svg>
  );
};

export const Cobweb = () => (
  <svg className="web" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="0.8" strokeLinecap="round" aria-hidden="true">
    <path d="M0 0h0M0 0L40 40M0 0L40 14M0 0L14 40M0 0L40 27M0 0L27 40" />
    <path d="M7 0Q5 5 0 7M14 0Q11 11 0 14M22 0Q17 17 0 22M31 0Q24 24 0 31" />
  </svg>
);

export const SoundIcon = ({ muted }: { muted: boolean }) => (
  <svg {...base} width={22} height={22} stroke="currentColor">
    <path d="M4 9v6h4l5 4V5L8 9H4z" />
    {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
  </svg>
);

export const HelpIcon = () => (
  <svg {...base} width={22} height={22} stroke="currentColor">
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 17h.01" />
  </svg>
);

export const CubeIcon = () => (
  <svg {...base} width={22} height={22} stroke="currentColor">
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM12 12l8-4.5M12 12v9M12 12L4 7.5" />
  </svg>
);

/** Dice face with pips, or a number for tiny sizes. */
export const DieFace = ({ value }: { value: number | null }) => {
  if (value === null) return <span aria-hidden="true">?</span>;
  const spots: Record<number, [number, number][]> = {
    1: [[22, 22]],
    2: [[12, 12], [32, 32]],
    3: [[12, 12], [22, 22], [32, 32]],
    4: [[12, 12], [32, 12], [12, 32], [32, 32]],
    5: [[12, 12], [32, 12], [22, 22], [12, 32], [32, 32]],
    6: [[12, 11], [32, 11], [12, 22], [32, 22], [12, 33], [32, 33]],
  };
  return (
    <svg viewBox="0 0 44 44" width="40" height="40" aria-hidden="true">
      {(spots[value] ?? []).map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="4.2" fill="#1a1208" />
      ))}
    </svg>
  );
};

/** A wailing spirit, used inside the duels. */
export const GhostFace = () => (
  <svg viewBox="0 0 64 72" fill="#dfe8e4" stroke="#0b1413" strokeWidth="1.5" aria-hidden="true">
    <path d="M32 3C15 3 9 17 9 31c0 12-1 22-6 35 6-1 9-4 11-7 1 6 4 9 8 10 1-4 3-6 5-7 1 3 2 5 5 6 3-1 4-3 5-6 3 1 5 3 6 7 4-1 7-4 8-10 2 3 5 6 10 7-5-13-6-23-6-35C55 17 49 3 32 3z" />
    <ellipse cx="22" cy="28" rx="6" ry="8" fill="#0b0508" />
    <ellipse cx="42" cy="28" rx="6" ry="8" fill="#0b0508" />
    <circle cx="23" cy="29" r="1.8" fill="#ff5040" stroke="none" />
    <circle cx="41" cy="29" r="1.8" fill="#ff5040" stroke="none" />
    <path d="M32 40c-6 0-8 7-7 12 2 5 12 5 14 0 1-5-1-12-7-12z" fill="#0b0508" />
  </svg>
);

/** A thick cobweb hazard. */
export const WebIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#d5dde0" strokeWidth="1" strokeLinecap="round" aria-hidden="true">
    <path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19" />
    <path d="M12 6l4.2 1.8L18 12l-1.8 4.2L12 18l-4.2-1.8L6 12l1.8-4.2zM12 9.5l1.8.7.7 1.8-.7 1.8-1.8.7-1.8-.7-.7-1.8.7-1.8z" />
  </svg>
);

/** Snapping jaws of bone. */
export const TrapIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="#e5d9bd" stroke="#1a0f08" strokeWidth="0.8" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 8l3 5 2.5-5 2.3 5L12 8l2.2 5 2.3-5 2.5 5 3-5v-3c-6-4-14-4-20 0z" />
    <path d="M2 17l3-4 2.5 5 2.3-5 2.2 5 2.2-5 2.3 5 2.5-5 3 4v2c-6 4-14 4-20 0z" />
  </svg>
);

/** A spirit waiting to pounce. */
export const AmbushIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="#c9b6ff" stroke="#10081c" strokeWidth="0.9" aria-hidden="true">
    <path d="M12 2C6.5 2 4.5 6.5 4.5 11c0 4-.5 7-2 10 2.5-.5 3.5-1.5 4-2.5.5 2 1.5 3 3 3.5.5-1.500 1.500-2.5 2.5-2.5s2 1 2.5 2.5c1.500-.5 2.5-1.5 3-3.5.5 1 1.500 2 4 2.5-1.500-3-2-6-2-10 0-4.5-2-9-7.500-9z" />
    <circle cx="9" cy="10" r="1.8" fill="#12040a" />
    <circle cx="15" cy="10" r="1.8" fill="#12040a" />
    <ellipse cx="12" cy="15" rx="1.8" ry="2.4" fill="#12040a" />
  </svg>
);

export const TrophyIcon = () => (
  <svg {...base} width={22} height={22} stroke="currentColor">
    <path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8.5 20h7M10 17h4" />
  </svg>
);

export const FriendsIcon = () => (
  <svg {...base} width={22} height={22} stroke="currentColor">
    <circle cx="9" cy="8" r="3" />
    <path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.5M17.5 14a5 5 0 0 1 3.5 5" />
  </svg>
);
