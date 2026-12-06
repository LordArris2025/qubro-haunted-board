/** A big ghost that floats up in the hallway and nags the player when the game has been left waiting. Purely visual. */
export function IdleGhost({ text, seat, lab = false }: { text: string; seat: number | null; lab?: boolean }) {
  return (
    <div className={`idle-ghost${lab ? ' lab' : ''}${seat !== null ? ` seat-${seat}` : ''}`} role="status">
      <span className="idle-bubble">{text}</span>
      <svg className="idle-ghost-art" viewBox="0 0 80 90" aria-hidden="true">
        <path className="arm l" d="M18 52C8 48 4 40 6 30" fill="none" stroke="#e9f3ef" strokeWidth="6" strokeLinecap="round" />
        <path className="arm" d="M62 52c10-4 14-12 12-22" fill="none" stroke="#e9f3ef" strokeWidth="6" strokeLinecap="round" />
        <path d="M40 8C22 8 12 22 12 40v34c0 4 4 5 6 2l5-5 6 8 5-8 5 8 6-8 5 8 6-8 5 5c2 3 6 2 6-2V40C68 22 58 8 40 8z" fill="#e9f3ef" stroke="#06100d" strokeWidth="2.5" />
        <ellipse cx="31" cy="42" rx="4.5" ry="6" fill="#0b0204" />
        <ellipse cx="49" cy="42" rx="4.5" ry="6" fill="#0b0204" />
        <ellipse className="mouth" cx="40" cy="58" rx="4" ry="5" fill="#16030a" />
      </svg>
    </div>
  );
}
