import { describe, expect, it } from 'vitest';
import { generateBoard } from './dailyGenerator';
import { initialState } from './game';
import { PARTY_MAX, PARTY_MIN, SEAT_COLORS, advance, partyShareText, rankParty, seatBoard, seatLabel, seatNames } from './party';
import type { GameState } from './types';

const at = (over: Partial<GameState>): GameState => ({ ...initialState(), ...over });

describe('advance', () => {
  it('moves to the next seat', () => {
    expect(advance([false, false, false], 0)).toEqual({ current: 1, over: false });
    expect(advance([false, false, false], 1)).toEqual({ current: 2, over: false });
  });
  it('starts a new round after the last seat when nobody has escaped', () => {
    expect(advance([false, false, false], 2)).toEqual({ current: 0, over: false });
  });
  it('ends the game at the end of the round in which someone escaped', () => {
    // Seat 1 just escaped; seat 2 still takes its turn so everyone has had the same number of turns.
    expect(advance([false, true, false], 1)).toEqual({ current: 2, over: false });
    expect(advance([false, true, false], 2)).toEqual({ current: 2, over: true });
  });
  it('skips players who already escaped', () => {
    expect(advance([false, true, false], 0)).toEqual({ current: 2, over: false });
  });
  it('a player who escapes in the last seat ends the game at once', () => {
    expect(advance([false, false, true], 2)).toEqual({ current: 2, over: true });
  });
  it('limits are 2 to 5', () => {
    expect([PARTY_MIN, PARTY_MAX]).toEqual([2, 5]);
  });
});

describe('seats', () => {
  it('players are numbered, never named, and every seat has its own colour', () => {
    expect(seatLabel(0)).toBe('Player 1');
    expect(seatNames(3)).toEqual(['Player 1', 'Player 2', 'Player 3']);
    expect(SEAT_COLORS).toHaveLength(PARTY_MAX);
    expect(new Set(SEAT_COLORS).size).toBe(PARTY_MAX);
  });
});

describe('rankParty', () => {
  it('puts finished players first, fewest rolls first', () => {
    const r = rankParty([
      { name: 'A', state: at({ phase: 'done', pos: 64, rolls: 14 }) },
      { name: 'B', state: at({ pos: 50, rolls: 14 }) },
      { name: 'C', state: at({ phase: 'done', pos: 64, rolls: 12 }) },
    ]);
    expect(r.map((x) => x.name)).toEqual(['C', 'A', 'B']);
    expect(r.map((x) => x.rank)).toEqual([1, 2, 3]);
  });
  it('breaks a tie on rolls by duels won, then fewer grabs', () => {
    const r = rankParty([
      { name: 'A', state: at({ phase: 'done', pos: 64, rolls: 13, duelsWon: 1, duelsPlayed: 2, grabs: 1 }) },
      { name: 'B', state: at({ phase: 'done', pos: 64, rolls: 13, duelsWon: 2, duelsPlayed: 2, grabs: 5 }) },
      { name: 'C', state: at({ phase: 'done', pos: 64, rolls: 13, duelsWon: 1, duelsPlayed: 2, grabs: 0 }) },
    ]);
    expect(r.map((x) => x.name)).toEqual(['B', 'C', 'A']);
  });
  it('ranks players who did not escape by how far they got', () => {
    const r = rankParty([
      { name: 'A', state: at({ pos: 30 }) },
      { name: 'B', state: at({ pos: 55 }) },
    ]);
    expect(r.map((x) => x.name)).toEqual(['B', 'A']);
  });
  it('identical results share a rank and keep seat order', () => {
    const r = rankParty([
      { name: 'A', state: at({ phase: 'done', pos: 64, rolls: 13, duelsWon: 1, duelsPlayed: 1 }) },
      { name: 'B', state: at({ phase: 'done', pos: 64, rolls: 13, duelsWon: 1, duelsPlayed: 1 }) },
      { name: 'C', state: at({ pos: 10 }) },
    ]);
    expect(r.map((x) => [x.name, x.rank])).toEqual([['A', 1], ['B', 1], ['C', 3]]);
  });
});

describe('partyShareText', () => {
  it('lists winners and tile for the rest', () => {
    const ranked = rankParty([
      { name: 'Player 1', state: at({ phase: 'done', pos: 64, rolls: 13 }) },
      { name: 'Player 2', state: at({ pos: 40 }) },
    ]);
    expect(partyShareText(7, ranked)).toBe('Qubro Haunted Board #7 | Friends: 1. Player 1 13 rolls · 2. Player 2 tile 40');
  });
});

describe('seatBoard (each player gets their own dice)', () => {
  const board = generateBoard('2027-10-15');
  it('keeps seat 0 on the daily sequence and the rest of the board unchanged', () => {
    expect(seatBoard(board, 0)).toBe(board);
    const b = seatBoard(board, 2);
    expect(b.dice).toHaveLength(board.dice.length);
    expect(b.ladders).toEqual(board.ladders);
    expect(b.par).toBe(board.par);
  });
  it('gives every seat a different run of dice, drawn from the same daily sequence', () => {
    const starts = [0, 1, 2, 3, 4].map((s) => seatBoard(board, s).dice.slice(0, 12).join(''));
    expect(new Set(starts).size).toBe(5);
    for (const s of [1, 2, 3, 4]) {
      expect([...seatBoard(board, s).dice].sort()).toEqual([...board.dice].sort());
    }
  });
  it('is the same every time (so a replay agrees)', () => {
    expect(seatBoard(board, 3).dice).toEqual(seatBoard(board, 3).dice);
  });
});
