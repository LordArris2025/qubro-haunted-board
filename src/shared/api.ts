// Request and response shapes shared by the Hono server and the React client.

import type { Action, DailyBoard, RunStats } from './types';

export type LeaderboardRow = {
  rank: number;
  username: string;
  rolls: number;
  duelsWon: number;
  grabs: number;
};

export type Streak = {
  current: number;
  best: number;
  /** UTC date (YYYY-MM-DD) of the last scored completion, or null. */
  lastDate: string | null;
};

/** The day's best run as the flame's path only: tile after each roll. Never the duel taps. `name` is the Reddit username. */
export type GhostInfo = { name: string; rolls: number; path: number[] };

/** Totals for today's board across everyone who finished it. */
export type CommunityStats = { escaped: number; grabs: number; duelsPlayed: number; duelsWon: number };

export type FinishedRun = {
  stats: RunStats;
  /** Rank on this day's leaderboard (1 = best), or null if the player has no scored run. */
  rank: number | null;
  shareText: string;
};

export type InitResponse = {
  type: 'init';
  postId: string | null;
  /** Reddit username, or null when the viewer is logged out. */
  username: string | null;
  board: DailyBoard;
  /** True when the board is today's (UTC) board; older daily posts stay playable but do not touch streaks. */
  isToday: boolean;
  /** Saved in-progress actions, so a refresh resumes the same run. */
  savedActions: Action[];
  /** True when this load counted an unfinished duel as lost (the player left it open earlier). */
  forfeited: boolean;
  ghost: GhostInfo | null;
  community: CommunityStats;
  /** Present when this player already finished this day's board. */
  finished: FinishedRun | null;
  streak: Streak | null;
  leaderboard: LeaderboardRow[];
  totalPlayers: number;
  /** Seconds until the next board (00:00 UTC). */
  secondsToNext: number;
};

/** Sent just before a duel opens: the run so far, which must end at the duel. */
export type DuelStartRequest = { date: string; actions: Action[] };
export type DuelStartResponse = { type: 'duelStart'; ok: true };

export type ProgressRequest = { date: string; actions: Action[] };
export type ProgressResponse = { type: 'progress'; ok: true };

export type CompleteRequest = { date: string; actions: Action[] };
export type CompleteResponse = {
  type: 'complete';
  /** True when this was the first finish today and was written to the leaderboard. */
  scored: boolean;
  finished: FinishedRun;
  streak: Streak | null;
  leaderboard: LeaderboardRow[];
  totalPlayers: number;
  ghost: GhostInfo | null;
  community: CommunityStats;
};

export type ErrorResponse = { status: 'error'; message: string };
