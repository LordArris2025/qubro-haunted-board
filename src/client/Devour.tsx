export type DevourScene = { id: number; cause: 'duel' | 'ghost' | 'trap' | 'web'; tile: number; to: number };

const TITLE: Record<DevourScene['cause'], string> = { duel: 'IT DEVOURS YOU', ghost: 'DRAGGED INTO ITS JAWS', trap: 'THE BONES BITE DOWN', web: 'WRAPPED FOR SUPPER' };

/** The price of losing: a ghost lunges, bites, and hauls you backwards. Shown over the hallway view. */
export function Devour({ scene }: { scene: DevourScene }) {
  return (
    <div className="devour" aria-hidden="true">
      <div className="maw">
        <svg viewBox="0 0 200 220">
          <path d="M100 6C48 6 22 48 22 100c0 38-4 72-18 108 22-2 32-12 40-22 4 18 14 28 28 32 4-12 14-20 28-22 14 2 24 10 28 22 14-4 24-14 28-32 8 10 18 20 40 22-14-36-18-70-18-108C178 48 152 6 100 6z" fill="#cfe3dc" stroke="#06100d" strokeWidth="3" />
          <path d="M48 58l34 16M152 58l-34 16" stroke="#06100d" strokeWidth="8" strokeLinecap="round" />
          <ellipse cx="68" cy="84" rx="15" ry="17" fill="#0b0204" />
          <ellipse cx="132" cy="84" rx="15" ry="17" fill="#0b0204" />
          <circle className="glare" cx="70" cy="87" r="5" fill="#ff3b2a" />
          <circle className="glare" cx="130" cy="87" r="5" fill="#ff3b2a" />
          <ellipse cx="100" cy="151" rx="58" ry="44" fill="#16030a" />
          {/* the small flame is you */}
          <path className="prey" d="M100 132c12 14 16 22 16 30a16 16 0 0 1-32 0c0-8 4-16 16-30z" fill="#ffb347" />
          <path className="jaw up" d="M44 138c14-36 98-36 112 0l-9-5-7 26-10-27-9 30-11-32-10 34-10-34-11 32-9-30-10 27-7-26z" fill="#f4efdc" stroke="#2a0a0c" strokeWidth="2" />
          <path className="jaw down" d="M46 168l9 4 8-22 10 25 10-27 10 29 7-30 7 30 10-29 10 27 10-25 8 22 9-4c-16 34-92 34-108 0z" fill="#f4efdc" stroke="#2a0a0c" strokeWidth="2" />
        </svg>
      </div>
      <b className="devour-title">{TITLE[scene.cause]}</b>
      <span className="devour-tile">{scene.cause === 'web' ? 'Your next roll is halved' : scene.tile > scene.to ? `Tile ${scene.tile} \u2193 ${scene.to}` : `Back on tile ${scene.to}`}</span>
    </div>
  );
}
