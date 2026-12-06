import { FIRST_DAY, utcDateString } from '../../shared/dailyGenerator';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function todayUtc(now: Date = new Date()): string {
  return utcDateString(now);
}

export function secondsToNextBoard(now: Date = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(0, Math.ceil((next - now.getTime()) / 1000));
}

/** Shift a YYYY-MM-DD date by whole days (UTC). */
export function addDays(date: string, days: number): string {
  const ms = Date.parse(`${date}T00:00:00Z`) + days * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Accept a board date only if it is a real calendar date, not before day #1 and
 * not in the future. Refusing future dates stops anyone previewing tomorrow's dice.
 */
export function validBoardDate(value: unknown, now: Date = new Date()): string | null {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return null;
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== value) return null;
  if (value < FIRST_DAY) return null;
  if (value > todayUtc(now)) return null;
  return value;
}
