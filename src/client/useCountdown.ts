import { useEffect, useState } from 'react';

/** Counts down from `initialSeconds` and formats it as HH:MM:SS. */
export function useCountdown(initialSeconds: number): string {
  const [left, setLeft] = useState(initialSeconds);
  useEffect(() => {
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, []);
  const h = Math.floor(left / 3600);
  const m = Math.floor((left % 3600) / 60);
  const s = left % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return left === 0 ? 'any moment' : `${pad(h)}:${pad(m)}:${pad(s)}`;
}
