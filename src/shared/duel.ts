// The six ghost duels. Layout and timing depend only on the duel seed, so every
// player faces the same pattern. The client records the player's moves; the server
// judges the same moves with the same function, so a win cannot simply be claimed.

import { mulberry32 } from './dailyGenerator';

export type DuelKind = 'shoot' | 'wheel' | 'candles' | 'hands' | 'threads' | 'skulls';
/** In number order: Duel 1 to Duel 6. */
export const DUEL_KINDS: readonly DuelKind[] = ['shoot', 'wheel', 'candles', 'hands', 'threads', 'skulls'];
/** Chests and ambushes take turns through these three. */
export const GUARD_KINDS: readonly DuelKind[] = ['shoot', 'wheel', 'candles'];
/** What started the fight. Each hazard has its own duel. */
export type DuelSource = 'chest' | 'ambush' | 'ghost' | 'web' | 'trap';

/** One tap: `t` is ms since the duel began; `at` is the grave, candle, hand, knot or skull tapped (unused on the wheel). */
export type DuelMove = { t: number; at?: number };

export const DUEL_LIMIT_MS: Record<DuelKind, number> = { shoot: 7500, wheel: 8000, candles: 10000, hands: 5000, threads: 7000, skulls: 8500 };
/** Taps earlier than this cannot be a human reaction to a fresh screen. */
export const MIN_TAP_MS = 150;
export const MAX_MOVES = 24;

export const SHOOT = { graves: 9, ghosts: 6, bullets: 6, need: 4, visibleMs: 900, reactMs: 120 } as const;
export const WHEEL = { knives: 3, need: 2, toleranceDeg: 26, reloadMs: 350 } as const;
export const CANDLES = { count: 5, length: 4, leadMs: 700, stepMs: 600, litMs: 420, gapMs: 100 } as const;
export const HANDS = { need: 16, gapMs: 70 } as const;
export const THREADS = { cells: 9, knots: 6, lives: 2, gapMs: 90 } as const;
export const SKULLS = { count: 3, swaps: 7, leadMs: 900, swapMs: 480 } as const;

/** The duel for a fight. `guardIndex` counts the chest and ambush fights so far (0-based). */
export function duelKindFor(source: DuelSource, boardSeed: number, guardIndex: number): DuelKind {
  if (source === 'ghost') return 'hands';
  if (source === 'web') return 'threads';
  if (source === 'trap') return 'skulls';
  return GUARD_KINDS[((boardSeed >>> 0) + guardIndex) % GUARD_KINDS.length] ?? 'shoot';
}

// ---------- Patterns ----------

export type ShootGhost = { from: number; to: number; grave: number };

export function shootPattern(seed: number): ShootGhost[] {
  const rng = mulberry32(seed >>> 0);
  const out: ShootGhost[] = [];
  let last = -1;
  for (let i = 0; i < SHOOT.ghosts; i++) {
    let grave = Math.floor(rng() * (SHOOT.graves - (last < 0 ? 0 : 1)));
    if (last >= 0 && grave >= last) grave += 1; // never the same grave twice in a row
    last = grave;
    const from = 600 + i * 1000 + Math.floor(rng() * 150);
    out.push({ from, to: from + SHOOT.visibleMs, grave });
  }
  return out;
}

export type WheelPattern = { start: number; degPerMs: number; wobble: number; wobbleMs: number };

export function wheelPattern(seed: number): WheelPattern {
  const rng = mulberry32(seed >>> 0);
  const dir = rng() < 0.5 ? -1 : 1;
  return {
    start: 60 + rng() * 240,
    degPerMs: dir * (0.15 + rng() * 0.05),
    wobble: 12 + rng() * 14,
    wobbleMs: 220 + rng() * 120,
  };
}

/** Where the ghost is on the wheel, 0..360 degrees. 0 is the knife mark. */
export function wheelAngle(p: WheelPattern, tMs: number): number {
  const a = p.start + p.degPerMs * tMs + p.wobble * Math.sin(tMs / p.wobbleMs);
  return ((a % 360) + 360) % 360;
}

export function wheelHit(p: WheelPattern, tMs: number): boolean {
  const a = wheelAngle(p, tMs);
  return Math.min(a, 360 - a) <= WHEEL.toleranceDeg;
}

/** The candle order to repeat. No candle lights twice in a row. */
export function candlePattern(seed: number): number[] {
  const rng = mulberry32(seed >>> 0);
  const out: number[] = [];
  for (let i = 0; i < CANDLES.length; i++) {
    const last = out[i - 1];
    let c = Math.floor(rng() * (CANDLES.count - (last === undefined ? 0 : 1)));
    if (last !== undefined && c >= last) c += 1;
    out.push(c);
  }
  return out;
}

/** Time at which the candle show ends and the player may answer. */
export const CANDLE_SHOW_END_MS = CANDLES.leadMs + CANDLES.length * CANDLES.stepMs;

/** The candle lit at time `tMs` during the show, or null. */
export function candleLitAt(order: readonly number[], tMs: number): number | null {
  const since = tMs - CANDLES.leadMs;
  if (since < 0) return null;
  const i = Math.floor(since / CANDLES.stepMs);
  const c = order[i];
  return c !== undefined && since - i * CANDLES.stepMs < CANDLES.litMs ? c : null;
}

/** Where the six numbered knots hang: index 0 is knot 1, each value a cell 0..8. */
export function threadPattern(seed: number): number[] {
  const rng = mulberry32(seed >>> 0);
  const cells = Array.from({ length: THREADS.cells }, (_, i) => i);
  return Array.from({ length: THREADS.knots }, () => cells.splice(Math.floor(rng() * cells.length), 1)[0] ?? 0);
}

export type SkullPattern = { key: number; swaps: [number, number][] };

/** The skull that hides the key, then pairs of positions that trade places. */
export function skullPattern(seed: number): SkullPattern {
  const rng = mulberry32(seed >>> 0);
  const key = Math.floor(rng() * SKULLS.count);
  const pairs: [number, number][] = [[0, 1], [1, 2], [0, 2]];
  let last = -1;
  const swaps = Array.from({ length: SKULLS.swaps }, (): [number, number] => {
    let i = Math.floor(rng() * (pairs.length - (last < 0 ? 0 : 1)));
    if (last >= 0 && i >= last) i += 1; // a swap is never undone straight away
    last = i;
    return pairs[i] ?? [0, 1];
  });
  return { key, swaps };
}

export const SKULL_SHOW_END_MS = SKULLS.leadMs + SKULLS.swaps * SKULLS.swapMs;

/** Position of each skull (by its starting place) after the swaps that have begun by `tMs`. */
export function skullPositions(p: SkullPattern, tMs: number): number[] {
  const pos = Array.from({ length: SKULLS.count }, (_, i) => i);
  p.swaps.forEach(([a, b], n) => {
    if (tMs < SKULLS.leadMs + n * SKULLS.swapMs) return;
    for (let id = 0; id < pos.length; id++) pos[id] = pos[id] === a ? b : pos[id] === b ? a : (pos[id] ?? 0);
  });
  return pos;
}

// ---------- Judging ----------

export type Verdict = {
  /** Ghosts shot, knives landed, candles or knots in order, hand pulls, or the key found. */
  hits: number;
  need: number;
  /** Shots or knives used. */
  used: number;
  /** True once more moves cannot matter. */
  done: boolean;
  win: boolean;
  /** Shoot duel only: indexes of the ghosts already banished. */
  banished: number[];
};

/** Basic shape check for moves received from a client. */
export function movesAreWellFormed(kind: DuelKind, moves: unknown): moves is DuelMove[] {
  if (!Array.isArray(moves) || moves.length > MAX_MOVES) return false;
  const places = { shoot: SHOOT.graves, wheel: 0, candles: CANDLES.count, hands: 2, threads: THREADS.cells, skulls: SKULLS.count }[kind];
  let prev = 0;
  for (const m of moves as unknown[]) {
    if (!m || typeof m !== 'object') return false;
    const { t, at } = m as DuelMove;
    if (typeof t !== 'number' || !Number.isFinite(t) || t < prev || t > DUEL_LIMIT_MS[kind]) return false;
    if (places > 0 && (typeof at !== 'number' || !Number.isInteger(at) || at < 0 || at >= places)) return false;
    prev = t;
  }
  return true;
}

export function judgeDuel(kind: DuelKind, seed: number, moves: readonly DuelMove[]): Verdict {
  const banished: number[] = [];
  let hits = 0;
  let used = 0;

  if (kind === 'shoot') {
    const ghosts = shootPattern(seed);
    for (const m of moves.slice(0, SHOOT.bullets)) {
      used++;
      const i = ghosts.findIndex((g, n) => !banished.includes(n) && g.grave === m.at && m.t >= g.from + SHOOT.reactMs && m.t <= g.to);
      if (i >= 0) banished.push(i);
    }
    hits = banished.length;
    const win = hits >= SHOOT.need;
    return { hits, need: SHOOT.need, used, win, done: win || SHOOT.bullets - used + hits < SHOOT.need, banished };
  }

  if (kind === 'wheel') {
    const p = wheelPattern(seed);
    let ready = MIN_TAP_MS;
    for (const m of moves) {
      if (used >= WHEEL.knives) break;
      if (m.t < ready) continue; // still reloading
      used++;
      ready = m.t + WHEEL.reloadMs;
      if (wheelHit(p, m.t)) hits++;
    }
    const win = hits >= WHEEL.need;
    return { hits, need: WHEEL.need, used, win, done: win || WHEEL.knives - used + hits < WHEEL.need, banished };
  }

  if (kind === 'hands') {
    // Pull free: only a tap on the other hand than the last one counts.
    let ready = MIN_TAP_MS;
    let last: number | undefined;
    for (const m of moves) {
      if (hits >= HANDS.need) break;
      if (m.t < ready || m.at === last) continue;
      used++;
      hits++;
      last = m.at;
      ready = m.t + HANDS.gapMs;
    }
    const win = hits >= HANDS.need;
    return { hits, need: HANDS.need, used, win, done: win, banished };
  }

  if (kind === 'threads') {
    const knots = threadPattern(seed);
    let ready = MIN_TAP_MS;
    let mistakes = 0;
    for (const m of moves) {
      if (hits >= knots.length || mistakes >= THREADS.lives) break;
      const knot = knots.indexOf(m.at ?? -1);
      if (m.t < ready || (knot >= 0 && knot < hits)) continue; // already cut
      used++;
      ready = m.t + THREADS.gapMs;
      if (knot === hits) hits++;
      else mistakes++;
    }
    const win = hits >= knots.length;
    return { hits, need: knots.length, used, win, done: win || mistakes >= THREADS.lives, banished };
  }

  if (kind === 'skulls') {
    const p = skullPattern(seed);
    const pick = moves.find((m) => m.t >= SKULL_SHOW_END_MS); // one guess only
    const win = pick !== undefined && pick.at === skullPositions(p, SKULL_SHOW_END_MS)[p.key];
    return { hits: win ? 1 : 0, need: 1, used: pick ? 1 : 0, win, done: pick !== undefined, banished };
  }

  const order = candlePattern(seed);
  let ready: number = CANDLE_SHOW_END_MS;
  let wrong = false;
  for (const m of moves) {
    if (hits >= order.length) break;
    if (m.t < ready) continue;
    used++;
    ready = m.t + CANDLES.gapMs;
    if (m.at !== order[hits]) {
      wrong = true;
      break;
    }
    hits++;
  }
  const win = hits >= order.length;
  return { hits, need: order.length, used, win, done: win || wrong, banished };
}
