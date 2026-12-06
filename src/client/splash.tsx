import './index.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { peekInit } from './api';
import { openGame } from './platform';
import type { InitResponse } from '../shared/api';

// The inline card in the feed. Small and fast on purpose: no 3D, no sound.
// Everything heavy lives in the expanded game.

export function Splash() {
  const [init, setInit] = useState<InitResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    peekInit()
      .then(setInit)
      .catch(() => setFailed(true));
  }, []);

  const board = init?.board;
  const played = init?.finished !== null && init?.finished !== undefined;
  const hasRun = (init?.savedActions.length ?? 0) > 0;

  return (
    <main className="splash">
      <div className="eyes a" aria-hidden="true"><i /><i /></div>
      <div className="eyes b" aria-hidden="true"><i /><i /></div>
      <div>
        <div className="note" style={{ letterSpacing: '0.22em', fontWeight: 700, color: 'var(--amber)' }}>
          QUBRO
        </div>
        <h1>Haunted Board</h1>
      </div>
      <div className="facts">
        <span className="chip">{board ? `Day #${board.dayNumber}` : 'Day #...'}</span>
        <span className="chip">8-9 ghost hands</span>
        <span className="chip">3 ambushes</span>
        <span className="chip">6 different duels</span>
      </div>
      <p className="note" style={{ margin: 0 }}>
        {failed
          ? 'Could not load today\'s board. Open it anyway to try again.'
          : init
            ? `${init.totalPlayers} ${init.totalPlayers === 1 ? 'player has' : 'players have'} escaped today.${init.streak && init.streak.current > 0 ? ` Your streak: ${init.streak.current}.` : ''}`
            : 'Lighting the lanterns...'}
      </p>
      <button className="btn btn-primary" style={{ minHeight: 52 }} onClick={(e) => openGame(e.nativeEvent)}>
        {played ? 'See my report' : hasRun ? 'Continue my run' : 'Enter the board'}
      </button>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>,
);
