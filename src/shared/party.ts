// Friends mode: 2 to 5 people take turns on one device, on the same board and the
// same dice. Nothing here touches the server; it is pure bookkeeping.

import { leaderboardScore } from './game';
import type { DailyBoard, GameState } from './types';

export const PARTY_MIN = 2;
export const PARTY_MAX = 5;

/** Players are never named: seat 0 is "Player 1" and so on, each with a fixed colour (also shown as a number, so colour is never the only clue). */
export const SEAT_COLORS = ['teal', 'coral', 'violet', 'blue', 'lime'] as const;
export const seatLabel = (seat: number): string => `Player ${seat + 1}`;
/**
 * The day's dice sequence is the same for every solo player, so on one device
 * everyone would roll identical numbers. Each seat reads the same daily sequence
 * from a different starting point: seat 0 is the daily sequence itself.
 */
export function seatBoard(board: DailyBoard, seat: number): DailyBoard {
  if (seat <= 0 || board.dice.length === 0) return board;
  const n = board.dice.length;
  const shift = (seat * 97) % n;
  return { ...board, dice: board.dice.map((_, i) => board.dice[(i + shift) % n] ?? 1) };
}

export const seatNames = (count: number): string[] => Array.from({ length: count }, (_, i) => seatLabel(i));

/**
 * Who plays next. A turn is one roll and everything it sets off (a ghost choice,
 * a duel). Players who already escaped are skipped. The round ends after the last
 * seat; if anyone escaped during the round the game is over, so everyone has had
 * the same number of turns.
 */
export function advance(finished: readonly boolean[], current: number): { current: number; over: boolean } {
  for (let i = current + 1; i < finished.length; i++) {
    if (!finished[i]) return { current: i, over: false };
  }
  if (finished.some(Boolean)) return { current: current, over: true };
  return { current: 0, over: false };
}

export type SeatStats = { name: string; state: GameState };
export type RankedSeat = { rank: number; name: string; finished: boolean; rolls: number; pos: number; duelsWon: number; duelsPlayed: number; grabs: number };

/**
 * Winners first: players who reached tile 64 ordered like the daily board
 * (fewest rolls, then more duels won, then fewer ghost grabs), then the rest by
 * how far they got. Identical results share a rank.
 */
export function rankParty(seats: readonly SeatStats[]): RankedSeat[] {
  const rows = seats.map((s) => ({
    name: s.name,
    finished: s.state.phase === 'done',
    rolls: s.state.rolls,
    pos: s.state.pos,
    duelsWon: s.state.duelsWon,
    duelsPlayed: s.state.duelsPlayed,
    grabs: s.state.grabs,
  }));
  // Lower key is better. Unfinished players always sort after finished ones.
  const key = (r: (typeof rows)[number]) =>
    r.finished
      ? leaderboardScore({ rolls: r.rolls, duelsPlayed: r.duelsPlayed, duelsWon: r.duelsWon, skipped: 0, grabs: r.grabs, charmsUsed: 0 })
      : 1e9 + (64 - r.pos) * 10000 + (99 - Math.min(r.duelsWon, 99)) * 100 + Math.min(r.grabs, 99);
  const order = rows.map((r, i) => ({ r, i, k: key(r) })).sort((a, b) => a.k - b.k || a.i - b.i);
  let rank = 0;
  let lastKey: number | null = null;
  return order.map((o, idx) => {
    if (o.k !== lastKey) {
      rank = idx + 1;
      lastKey = o.k;
    }
    return { ...o.r, rank };
  });
}

/** One line a group can paste into a Reddit comment. */
export function partyShareText(dayNumber: number, ranked: readonly RankedSeat[]): string {
  const parts = ranked.map((r) => `${r.rank}. ${r.name} ${r.finished ? `${r.rolls} rolls` : `tile ${r.pos}`}`);
  return `Qubro Haunted Board #${dayNumber} | Friends: ${parts.join(' · ')}`;
}
