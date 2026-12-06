// Test helper: move lists that certainly win or lose each duel.
import { CANDLES, CANDLE_SHOW_END_MS, DUEL_LIMIT_MS, HANDS, MIN_TAP_MS, SHOOT, SKULL_SHOW_END_MS, WHEEL, candlePattern, shootPattern, skullPattern, skullPositions, threadPattern, wheelHit, wheelPattern } from './duel';
import type { DuelKind, DuelMove } from './duel';

export function winningMoves(kind: DuelKind, seed: number): DuelMove[] {
  if (kind === 'shoot') return shootPattern(seed).slice(0, SHOOT.need).map((g) => ({ t: g.from + 300, at: g.grave }));
  if (kind === 'candles') return candlePattern(seed).map((at, i) => ({ t: CANDLE_SHOW_END_MS + 200 + i * 300, at }));
  if (kind === 'hands') return Array.from({ length: HANDS.need }, (_, i) => ({ t: 300 + i * 200, at: i % 2 }));
  if (kind === 'threads') return threadPattern(seed).map((at, i) => ({ t: 500 + i * 400, at }));
  if (kind === 'skulls') {
    const s = skullPattern(seed);
    return [{ t: SKULL_SHOW_END_MS + 400, at: skullPositions(s, SKULL_SHOW_END_MS)[s.key] ?? 0 }];
  }
  const p = wheelPattern(seed);
  const out: DuelMove[] = [];
  for (let t = MIN_TAP_MS; t <= DUEL_LIMIT_MS.wheel && out.length < WHEEL.need; t += 5) {
    if (wheelHit(p, t)) {
      out.push({ t });
      t += WHEEL.reloadMs;
    }
  }
  return out;
}

export function losingMoves(kind: DuelKind, seed: number): DuelMove[] {
  if (kind === 'candles') return [{ t: CANDLE_SHOW_END_MS + 200, at: ((candlePattern(seed)[0] ?? 0) + 1) % CANDLES.count }];
  return []; // doing nothing never wins
}
