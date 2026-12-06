import { describe, expect, it } from 'vitest';
import { BOARD_SIZE, FIRST_DAY, dayNumberOf, generateBoard, hashString, mulberry32, tileToCell, utcDateString } from './dailyGenerator';

const DAYS = 3650;
const START = Date.parse(`${FIRST_DAY}T00:00:00Z`);
const dateAt = (i: number) => new Date(START + i * 86400000).toISOString().slice(0, 10);

describe('mulberry32', () => {
  it('is deterministic and stays in [0, 1)', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    for (let i = 0; i < 1000; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
  it('gives different streams for different seeds', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
});

describe('hashString', () => {
  it('is stable', () => {
    expect(hashString('qubro')).toBe(hashString('qubro'));
    expect(hashString('qubro')).not.toBe(hashString('qubrO'));
  });
});

describe('dates', () => {
  it('numbers days from FIRST_DAY', () => {
    expect(dayNumberOf(FIRST_DAY)).toBe(1);
    expect(dayNumberOf(dateAt(13))).toBe(14);
  });
  it('rejects bad dates', () => {
    expect(() => generateBoard('2026-13-45')).toThrow();
    expect(() => generateBoard('tomorrow')).toThrow();
  });
  it('formats UTC dates', () => {
    expect(utcDateString(new Date('2026-12-07T23:59:59Z'))).toBe('2026-12-07');
  });
});

describe('tileToCell', () => {
  it('lays tiles out as an 8x8 snake with tile 1 bottom-left', () => {
    expect(tileToCell(1)).toEqual({ row: 7, col: 0 });
    expect(tileToCell(8)).toEqual({ row: 7, col: 7 });
    expect(tileToCell(9)).toEqual({ row: 6, col: 7 });
    expect(tileToCell(64)).toEqual({ row: 0, col: 0 });
    const cells = new Set(Array.from({ length: BOARD_SIZE }, (_, i) => JSON.stringify(tileToCell(i + 1))));
    expect(cells.size).toBe(BOARD_SIZE);
  });
});

describe(`generateBoard over ${DAYS} days`, () => {
  it('is deterministic, valid and playable every day', () => {
    for (let i = 0; i < DAYS; i++) {
      const date = dateAt(i);
      const a = generateBoard(date);
      const b = generateBoard(date);
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));

      const used = [...a.ladders.flatMap((j) => [j.from, j.to]), ...a.ghosts.flatMap((j) => [j.from, j.to]), ...a.treasures, ...a.webs, ...a.ambushes, ...a.traps.map((j) => j.from)];
      expect(new Set(used).size, `${date} overlap`).toBe(used.length);
      expect(used.every((n) => n >= 2 && n <= BOARD_SIZE - 1), `${date} start/end tile used`).toBe(true);
      expect(a.ladders).toHaveLength(6);
      expect(a.treasures).toHaveLength(5);
      expect(a.ghosts.length).toBeGreaterThanOrEqual(8);
      expect(a.ghosts.length).toBeLessThanOrEqual(9);
      expect(a.webs).toHaveLength(4);
      expect(a.ambushes).toHaveLength(3);
      expect(a.traps).toHaveLength(3);
      expect(a.traps.every((j) => j.from - j.to === 4 && j.to >= 2)).toBe(true);
      expect(a.ladders.every((j) => j.to - j.from >= 8 && j.to - j.from <= 20)).toBe(true);
      expect(a.ghosts.every((j) => j.from - j.to >= 8 && j.from - j.to <= 22)).toBe(true);
      expect(a.dice.every((d) => Number.isInteger(d) && d >= 1 && d <= 6)).toBe(true);
      expect(a.par).toBeGreaterThanOrEqual(11);
      expect(a.par).toBeLessThanOrEqual(36);
      expect(a.minRolls).toBeGreaterThanOrEqual(4);
      expect(a.minRolls).toBeLessThanOrEqual(14);
      expect(a.minRolls).toBeLessThanOrEqual(a.par);
    }
  });

  it('gives different boards on different days', () => {
    const sigs = new Set(Array.from({ length: 60 }, (_, i) => JSON.stringify(generateBoard(dateAt(i)).ladders)));
    expect(sigs.size).toBeGreaterThan(55);
  });
});
