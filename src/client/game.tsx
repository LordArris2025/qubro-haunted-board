import './index.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { getInit } from './api';
import type { InitResponse } from '../shared/api';

export function Loader() {
  const [init, setInit] = useState<InitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getInit()
      .then((data) => {
        if (!cancelled) setInit(data);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load the board');
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };

  if (init) return <App init={init} />;
  return (
    <main className="app" style={{ minHeight: '100vh', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
      <h1 style={{ fontFamily: 'var(--serif)' }}>Qubro Haunted Board</h1>
      {error ? (
        <>
          <p className="error">{`The board will not load: ${error}`}</p>
          <button className="btn btn-primary" onClick={retry}>
            Try again
          </button>
        </>
      ) : (
        <p className="note" role="status">
          Lighting the lanterns...
        </p>
      )}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Loader />
  </StrictMode>,
);
