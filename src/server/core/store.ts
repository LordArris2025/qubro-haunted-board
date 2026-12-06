// Redis access. Every key is per day, so one day's data never touches another's.
//
//   lb:{date}            sorted set  member = username, score = leaderboardScore (lower is better)
//   res:{date}           hash        username -> JSON RunStats (the one scored run)
//   run:{date}:{user}    string      JSON Action[] of the run in progress (3 day expiry)
//   duel:{date}:{user}   string      number of actions at which an unfinished duel opened (3 day expiry)
//   ghost:{date}         string      JSON {name (Reddit username), rolls, path} of that day's best run (path only)
//   stats:{date}         hash        escaped, grabs, duelsPlayed, duelsWon (first finishes only)
//   streak:{user}        hash        current, best, last
//   daily:{date}:post    string      post id of that day's post (idempotent creation)

import { redis } from '@devvit/web/server';
import { leaderboardScore } from '../../shared/game';
import type { CommunityStats, GhostInfo, LeaderboardRow, Streak } from '../../shared/api';
import type { Action, RunStats } from '../../shared/types';
import { addDays } from './time';

const THREE_DAYS_S = 3 * 24 * 60 * 60;

const key = {
  lb: (d: string) => `lb:${d}`,
  res: (d: string) => `res:${d}`,
  run: (d: string, u: string) => `run:${d}:${u}`,
  duel: (d: string, u: string) => `duel:${d}:${u}`,
  ghost: (d: string) => `ghost:${d}`,
  stats: (d: string) => `stats:${d}`,
  streak: (u: string) => `streak:${u}`,
  dailyPost: (d: string) => `daily:${d}:post`,
};

// ---------- In-progress run ----------

export async function getSavedActions(date: string, user: string): Promise<Action[]> {
  const raw = await redis.get(key.run(date, user));
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Action[]) : [];
  } catch {
    return [];
  }
}

export async function saveActions(date: string, user: string, actions: Action[]): Promise<void> {
  await redis.set(key.run(date, user), JSON.stringify(actions), { expiration: new Date(Date.now() + THREE_DAYS_S * 1000) });
}

// ---------- Open duel marker ----------

/** The run length at which the player's open duel began, or null when no duel is open. */
export async function getDuelMarker(date: string, user: string): Promise<number | null> {
  const raw = await redis.get(key.duel(date, user));
  if (raw === undefined || raw === null || raw === '') return null;
  const n = Number(raw);
  return Number.isInteger(n) ? n : null;
}

export async function setDuelMarker(date: string, user: string, runLength: number): Promise<void> {
  await redis.set(key.duel(date, user), String(runLength), { expiration: new Date(Date.now() + THREE_DAYS_S * 1000) });
}

export async function clearDuelMarker(date: string, user: string): Promise<void> {
  await redis.del(key.duel(date, user));
}

// ---------- Scored result and leaderboard ----------

export async function getResult(date: string, user: string): Promise<RunStats | null> {
  const raw = await redis.hGet(key.res(date), user);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as RunStats;
  } catch {
    return null;
  }
}

/** Write the first finished run of the day. Returns false if this player already has one. */
export async function recordResult(date: string, user: string, stats: RunStats): Promise<boolean> {
  const wrote = await redis.hSetNX(key.res(date), user, JSON.stringify(stats));
  if (wrote !== 1) return false;
  await redis.zAdd(key.lb(date), { member: user, score: leaderboardScore(stats) });
  return true;
}

/** Rank and row details are decoded from the score, so no second lookup is needed. */
function rowFrom(member: string, score: number, rank: number): LeaderboardRow {
  const rolls = Math.floor(score / 10000);
  const rest = score % 10000;
  return { rank, username: member, rolls, duelsWon: 99 - Math.floor(rest / 100), grabs: rest % 100 };
}

export async function getTop(date: string, count: number): Promise<LeaderboardRow[]> {
  const rows = await redis.zRange(key.lb(date), 0, count - 1, { by: 'rank' });
  return rows.map((r, i) => rowFrom(r.member, r.score, i + 1));
}

export async function getRank(date: string, user: string): Promise<number | null> {
  const rank = await redis.zRank(key.lb(date), user);
  return rank === undefined ? null : rank + 1;
}

export async function playerCount(date: string): Promise<number> {
  return redis.zCard(key.lb(date));
}

// ---------- Ghost of the day and community totals ----------

const THIRTY_DAYS_S = 30 * 24 * 60 * 60;

export async function setGhost(date: string, ghost: GhostInfo): Promise<void> {
  await redis.set(key.ghost(date), JSON.stringify(ghost), { expiration: new Date(Date.now() + THIRTY_DAYS_S * 1000) });
}

export async function getGhost(date: string): Promise<GhostInfo | null> {
  const raw = await redis.get(key.ghost(date));
  if (!raw) return null;
  try {
    const g = JSON.parse(raw) as GhostInfo;
    return Array.isArray(g.path) ? g : null;
  } catch {
    return null;
  }
}

export async function addCommunity(date: string, stats: { grabs: number; duelsPlayed: number; duelsWon: number }): Promise<void> {
  const k = key.stats(date);
  await redis.hIncrBy(k, 'escaped', 1);
  await redis.hIncrBy(k, 'grabs', stats.grabs);
  await redis.hIncrBy(k, 'duelsPlayed', stats.duelsPlayed);
  await redis.hIncrBy(k, 'duelsWon', stats.duelsWon);
}

export async function getCommunity(date: string): Promise<CommunityStats> {
  const h = await redis.hGetAll(key.stats(date));
  const n = (v: string | undefined) => Number(v ?? 0) || 0;
  return { escaped: n(h.escaped), grabs: n(h.grabs), duelsPlayed: n(h.duelsPlayed), duelsWon: n(h.duelsWon) };
}

// ---------- Streak ----------

type StreakRaw = { current: number; best: number; lastDate: string | null };

async function readStreak(user: string): Promise<StreakRaw> {
  const h = await redis.hGetAll(key.streak(user));
  return { current: Number(h.current ?? 0) || 0, best: Number(h.best ?? 0) || 0, lastDate: h.last ?? null };
}

/** Streak as shown to the player: a streak whose last day is older than yesterday has already broken. */
export async function getStreak(user: string, today: string): Promise<Streak> {
  const s = await readStreak(user);
  const alive = s.lastDate === today || s.lastDate === addDays(today, -1);
  return { current: alive ? s.current : 0, best: s.best, lastDate: s.lastDate };
}

/** Call once per scored completion of today's board. Past days never change a streak. */
export async function bumpStreak(user: string, today: string): Promise<Streak> {
  const s = await readStreak(user);
  let current = s.current;
  if (s.lastDate === today) {
    // already counted today
  } else if (s.lastDate === addDays(today, -1)) {
    current = s.current + 1;
  } else {
    current = 1;
  }
  const best = Math.max(s.best, current);
  await redis.hSet(key.streak(user), { current: String(current), best: String(best), last: today });
  return { current, best, lastDate: today };
}

// ---------- Daily post bookkeeping ----------

export async function getDailyPostId(date: string): Promise<string | null> {
  const v = await redis.get(key.dailyPost(date));
  return v && v !== 'pending' ? v : null;
}

/** Claim the right to create the day's post. False if someone already did (or is doing it). */
export async function claimDailyPost(date: string): Promise<boolean> {
  const res = await redis.set(key.dailyPost(date), 'pending', { nx: true });
  return res === 'OK';
}

export async function finishDailyPost(date: string, postId: string): Promise<void> {
  await redis.set(key.dailyPost(date), postId);
}

export async function releaseDailyPost(date: string): Promise<void> {
  await redis.del(key.dailyPost(date));
}
