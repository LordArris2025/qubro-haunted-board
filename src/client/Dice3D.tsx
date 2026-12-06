import type { CSSProperties } from 'react';

export type DiceThrow = { id: number; value: number; halvedFrom?: number | undefined };

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
/** Cube rotation (x, y in degrees) that turns each face to the front. */
const LANDING: Record<number, [number, number]> = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };

/** A real 3D die (CSS transforms) thrown across the screen. It lands on the value the rules gave. */
/** `seat` tints the die in a friends-mode player's colour. */
export function Dice3D({ roll, seat = null }: { roll: DiceThrow; seat?: number | null }) {
  // A webbed roll lands on the die's own number, then shows what it was cut to.
  const face = roll.halvedFrom ?? roll.value;
  const [x, y] = LANDING[face] ?? [0, 0];
  return (
    <div className={seat === null ? 'dice-stage' : `dice-stage tinted seat-${seat}`} aria-hidden="true">
      <div className="dice-path">
        <div className="dice-view">
          <div className="cube" style={{ '--rx': `${x}deg`, '--ry': `${y}deg` } as CSSProperties}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className={`face f${n}`}>
                {Array.from({ length: 9 }, (_, i) => (
                  <i key={i} className={PIPS[n]?.includes(i) ? 'pip' : undefined} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="dice-shadow" />
      <b className="dice-call">{roll.halvedFrom ? `${roll.halvedFrom} \u2192 ${roll.value} (webbed)` : roll.value}</b>
    </div>
  );
}
