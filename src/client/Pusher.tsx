import { useEffect, useRef, type CSSProperties } from 'react';
import { tileToCell } from '../shared/dailyGenerator';

/** A forced move on the board: up a ladder, or down because something shoved you. */
export type PushScene = { id: number; from: number; to: number };

/** The grinning ghost that does the shoving, both arms stretched out. */
function Shover() {
  return (
    <svg viewBox="0 0 80 80">
      <path d="M40 6C24 6 17 20 17 36c0 12-2 24-8 36 8-1 12-5 14-9 2 7 6 11 11 12 1-5 3-7 6-8 3 1 5 3 6 8 5-1 9-5 11-12 2 4 6 8 14 9-6-12-8-24-8-36C63 20 56 6 40 6z" fill="#e3f2ec" stroke="#08110f" strokeWidth="2" />
      <path d="M20 36C8 32 6 20 12 8M60 36c12-4 14-16 8-28" fill="none" stroke="#e3f2ec" strokeWidth="7" strokeLinecap="round" />
      <path d="M26 24l10 5M54 24l-10 5" stroke="#08110f" strokeWidth="3" strokeLinecap="round" />
      <circle cx="31" cy="34" r="5" fill="#120206" />
      <circle cx="49" cy="34" r="5" fill="#120206" />
      <circle cx="32" cy="35" r="1.8" fill="#ff3b2a" />
      <circle cx="48" cy="35" r="1.8" fill="#ff3b2a" />
      <path d="M27 47c6 14 20 14 26 0l-5 4-4-4-4 5-4-5-4 4z" fill="#2a0309" />
    </svg>
  );
}

const centre = (tile: number) => {
  const c = tileToCell(tile);
  return { x: c.col + 0.5, y: c.row + 0.5 };
};

type Props = { scene: PushScene; at: number };

/** Drawn inside the board: the ladder being climbed and the ghost behind the flame. */
export function Pusher({ scene, at }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // On phones the board may be off screen when the move happens.
    ref.current?.parentElement?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);

  const a = centre(scene.from);
  const b = centre(scene.to);
  const up = scene.to > scene.from;
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const dx = (b.x - a.x) / length;
  const dy = (b.y - a.y) / length;
  const here = tileToCell(at);
  // Stand just behind the flame, hands pointing the way it is being shoved.
  const style = {
    left: `${(here.col - dx * 0.85) * 12.5}%`,
    top: `${(here.row - dy * 0.85) * 12.5}%`,
    '--turn': `${(Math.atan2(dx, -dy) * 180) / Math.PI}deg`,
  } as CSSProperties;

  // Rails run beside the line of travel, rungs across it.
  const nx = -dy * 0.22;
  const ny = dx * 0.22;
  const rungs = Math.max(3, Math.round(length * 2.4));

  return (
    <>
      {up && (
        <svg className="climb" viewBox="0 0 8 8" preserveAspectRatio="none" aria-hidden="true">
          <path d={`M${a.x + nx} ${a.y + ny}L${b.x + nx} ${b.y + ny}M${a.x - nx} ${a.y - ny}L${b.x - nx} ${b.y - ny}`} />
          {Array.from({ length: rungs }, (_, i) => {
            const f = (i + 0.5) / rungs;
            const x = a.x + (b.x - a.x) * f;
            const y = a.y + (b.y - a.y) * f;
            return <path key={i} d={`M${x + nx} ${y + ny}L${x - nx} ${y - ny}`} />;
          })}
        </svg>
      )}
      <div ref={ref} className={`shover ${up ? 'up' : 'down'}`} style={style} aria-hidden="true">
        <span>
          <Shover />
        </span>
      </div>
    </>
  );
}
