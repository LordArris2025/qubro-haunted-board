// Deterministic daily board generator for Qubro Haunted Board.
// Same UTC date in => identical board and dice out, on client and server.

import type { DailyBoard, Jump, ThemeId } from './types';

export const BOARD_SIZE = 64;
/** Day #1. Change to the real launch date of the app. */
export const FIRST_DAY = '2026-11-23';

export const LADDER_COUNT = 6;
const GHOST_MIN = 8;
const GHOST_MAX = 9;
export const WEB_COUNT = 4;
export const TRAP_COUNT = 3;
export const AMBUSH_COUNT = 3;
export const TRAP_FALL = 4;
const TREASURE_COUNT = 5;
const LADDER_RISE: [number, number] = [8, 20];
const GHOST_FALL: [number, number] = [8, 22];
const DICE_COUNT = 400;
const DUEL_SEED_COUNT = 16;
const MAX_ATTEMPTS = 1000;
/** Playability limits so no day is trivial or brutal. */
const MIN_ROLLS_RANGE: [number, number] = [4, 14];
const PAR_RANGE: [number, number] = [11, 36];

const THEMES: ThemeId[] = ['stair-shadows', 'attic-haunt', 'cellar-claws'];

// ---------- PRNG ----------

/** FNV-1a 32-bit hash of a string. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Mulberry32: small, fast, deterministic PRNG returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

// ---------- Dates ----------

export function utcDateString(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function assertDate(date: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
    throw new Error(`Invalid date "${date}", expected YYYY-MM-DD`);
  }
}

export function dayNumberOf(date: string): number {
  assertDate(date);
  const ms = Date.parse(`${date}T00:00:00Z`) - Date.parse(`${FIRST_DAY}T00:00:00Z`);
  return Math.floor(ms / 86400000) + 1;
}

// ---------- Movement rules (shared by client, server replay and validator) ----------

/** Tile reached after rolling `roll` from `pos`, ignoring jumps. Reaching or passing 64 wins. */
function step(pos: number, roll: number): number {
  return Math.min(pos + roll, BOARD_SIZE);
}

function jumpMap(ladders: Jump[], ghosts: Jump[]): Map<number, Jump & { kind: 'ladder' | 'ghost' }> {
  const m = new Map<number, Jump & { kind: 'ladder' | 'ghost' }>();
  for (const j of ladders) m.set(j.from, { ...j, kind: 'ladder' });
  for (const j of ghosts) m.set(j.from, { ...j, kind: 'ghost' });
  return m;
}

/** Grid cell for a tile in the 8x8 snake layout. row 0 = top of the board. */
export function tileToCell(n: number): { row: number; col: number } {
  const r = Math.floor((n - 1) / 8); // 0 = bottom row
  const c = (n - 1) % 8;
  return { row: 7 - r, col: r % 2 === 0 ? c : 7 - c };
}

// ---------- Validation ----------

interface Analysis {
  ok: boolean;
  minRolls: number;
}

/**
 * Graph check over every roll 1..6 from every tile:
 * - tile 64 is reachable from tile 1
 * - every tile reachable from tile 1 can still reach 64 (no trap zones, no impossible loops)
 */
function analyze(ladders: Jump[], ghosts: Jump[]): Analysis {
  const jumps = jumpMap(ladders, ghosts);
  const land = (p: number, r: number): number => {
    const t = step(p, r);
    return jumps.get(t)?.to ?? t;
  };

  // Forward BFS from tile 1.
  const dist = new Map<number, number>([[1, 0]]);
  const queue = [1];
  while (queue.length) {
    const p = queue.shift() as number;
    if (p === BOARD_SIZE) continue;
    for (let r = 1; r <= 6; r++) {
      const n = land(p, r);
      if (!dist.has(n)) {
        dist.set(n, (dist.get(p) as number) + 1);
        queue.push(n);
      }
    }
  }
  if (!dist.has(BOARD_SIZE)) return { ok: false, minRolls: Infinity };

  // Backward fixpoint: which tiles can reach 64?
  const canFinish = new Set<number>([BOARD_SIZE]);
  let changed = true;
  while (changed) {
    changed = false;
    for (let p = 1; p < BOARD_SIZE; p++) {
      if (canFinish.has(p)) continue;
      for (let r = 1; r <= 6; r++) {
        if (canFinish.has(land(p, r))) {
          canFinish.add(p);
          changed = true;
          break;
        }
      }
    }
  }
  for (const p of dist.keys()) if (!canFinish.has(p)) return { ok: false, minRolls: Infinity };

  return { ok: true, minRolls: dist.get(BOARD_SIZE) as number };
}

/**
 * Rolls needed with the given dice if the player skips every treasure, never uses
 * a charm and wins every ambush (so ambushes move nobody).
 */
function simulatePar(c: Candidate, dice: number[]): number {
  const jumps = jumpMap(c.ladders, [...c.ghosts, ...c.traps]);
  let pos = 1;
  let webbed = false;
  for (let i = 0; i < dice.length; i++) {
    const rolled = dice[i] ?? 1;
    const t = step(pos, webbed ? Math.ceil(rolled / 2) : rolled);
    pos = jumps.get(t)?.to ?? t;
    webbed = c.webs.includes(t);
    if (pos === BOARD_SIZE) return i + 1;
  }
  return Infinity;
}

// ---------- Generation ----------

interface Candidate {
  ladders: Jump[];
  ghosts: Jump[];
  treasures: number[];
  webs: number[];
  traps: Jump[];
  ambushes: number[];
}

/** Place specials on tiles 2..63 with no tile used twice (start and end tiles both reserved). */
function candidate(rng: () => number): Candidate | null {
  const used = new Set<number>();

  const ladders: Jump[] = [];
  for (let i = 0; i < LADDER_COUNT; i++) {
    let placed = false;
    for (let t = 0; t < 60 && !placed; t++) {
      const rise = randInt(rng, LADDER_RISE[0], LADDER_RISE[1]);
      const from = randInt(rng, 2, BOARD_SIZE - 1 - rise);
      const to = from + rise; // never 64, so a ladder cannot hand out the win
      if (used.has(from) || used.has(to)) continue;
      used.add(from);
      used.add(to);
      ladders.push({ from, to });
      placed = true;
    }
    if (!placed) return null;
  }

  const ghosts: Jump[] = [];
  const ghostCount = randInt(rng, GHOST_MIN, GHOST_MAX);
  for (let i = 0; i < ghostCount; i++) {
    let placed = false;
    for (let t = 0; t < 60 && !placed; t++) {
      const fall = randInt(rng, GHOST_FALL[0], GHOST_FALL[1]);
      const from = randInt(rng, 2 + fall, BOARD_SIZE - 1);
      const to = from - fall;
      if (used.has(from) || used.has(to)) continue;
      used.add(from);
      used.add(to);
      ghosts.push({ from, to });
      placed = true;
    }
    if (!placed) return null;
  }

  /** `count` unused tiles in `min`..63, or null when the layout is too crowded. */
  const pick = (count: number, min: number): number[] | null => {
    const out: number[] = [];
    for (let i = 0; i < count; i++) {
      let placed = false;
      for (let t = 0; t < 60 && !placed; t++) {
        const n = randInt(rng, min, BOARD_SIZE - 1);
        if (used.has(n)) continue;
        used.add(n);
        out.push(n);
        placed = true;
      }
      if (!placed) return null;
    }
    return out.sort((a, b) => a - b);
  };

  const treasures = pick(TREASURE_COUNT, 2);
  const webs = pick(WEB_COUNT, 5);
  const ambushes = pick(AMBUSH_COUNT, 10);
  const trapTiles = pick(TRAP_COUNT, 2 + TRAP_FALL);
  if (!treasures || !webs || !ambushes || !trapTiles) return null;
  const traps = trapTiles.map((from) => ({ from, to: from - TRAP_FALL }));

  const byFrom = (a: Jump, b: Jump) => a.from - b.from;
  return { ladders: ladders.sort(byFrom), ghosts: ghosts.sort(byFrom), treasures, webs, traps, ambushes };
}

/**
 * Build the board for a UTC date (YYYY-MM-DD).
 * Dice and duel seeds depend only on the date. The layout is retried (deterministically)
 * until the board is solvable and its par with today's dice is playable.
 */
export function generateBoard(date: string): DailyBoard {
  assertDate(date);
  // Seed salt is kept as the original project id so boards never change between releases.
  const seed = hashString(`qubro-haunted-house:${date}`);

  const diceRng = mulberry32((seed ^ 0xd1ce5eed) >>> 0);
  const dice = Array.from({ length: DICE_COUNT }, () => randInt(diceRng, 1, 6));
  const duelRng = mulberry32((seed ^ 0x0ddba11) >>> 0);
  const duelSeeds = Array.from({ length: DUEL_SEED_COUNT }, () => Math.floor(duelRng() * 4294967296) >>> 0);
  const theme = THEMES[Math.floor(mulberry32((seed ^ 0x7e3a11) >>> 0)() * THEMES.length)] ?? 'stair-shadows';

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const rng = mulberry32((seed + Math.imul(attempt + 1, 0x9e3779b1)) >>> 0);
    const c = candidate(rng);
    if (!c) continue;
    const a = analyze(c.ladders, [...c.ghosts, ...c.traps]);
    if (!a.ok || a.minRolls < MIN_ROLLS_RANGE[0] || a.minRolls > MIN_ROLLS_RANGE[1]) continue;
    const par = simulatePar(c, dice);
    if (par < PAR_RANGE[0] || par > PAR_RANGE[1]) continue;
    return {
      date,
      dayNumber: dayNumberOf(date),
      seed,
      theme,
      ladders: c.ladders,
      ghosts: c.ghosts,
      treasures: c.treasures,
      webs: c.webs,
      traps: c.traps,
      ambushes: c.ambushes,
      dice,
      duelSeeds,
      par,
      minRolls: a.minRolls,
    };
  }
  throw new Error(`No valid board found for ${date} after ${MAX_ATTEMPTS} attempts`);
}
