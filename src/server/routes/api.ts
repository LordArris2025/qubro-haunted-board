import { Hono } from 'hono';
import type { Context as HonoContext } from 'hono';
import { context } from '@devvit/web/server';
import { generateBoard } from '../../shared/dailyGenerator';
import { FORFEIT_ACTION, replayRun, shareText, startsWith, turnPath } from '../../shared/game';
import type {
  CompleteRequest,
  CompleteResponse,
  DuelStartRequest,
  DuelStartResponse,
  ErrorResponse,
  FinishedRun,
  InitResponse,
  ProgressRequest,
  ProgressResponse,
} from '../../shared/api';
import type { Action, RunStats } from '../../shared/types';
import { secondsToNextBoard, todayUtc, validBoardDate } from '../core/time';
import {
  addCommunity,
  bumpStreak,
  clearDuelMarker,
  getCommunity,
  getDuelMarker,
  getGhost,
  getRank,
  getResult,
  getSavedActions,
  getStreak,
  getTop,
  playerCount,
  recordResult,
  saveActions,
  setDuelMarker,
  setGhost,
} from '../core/store';

export const api = new Hono();

const TOP_N = 10;

function bad(c: HonoContext, message: string, status: 400 | 401 | 409 | 500 = 400) {
  return c.json<ErrorResponse>({ status: 'error', message }, status);
}

async function readJson<T>(c: HonoContext): Promise<T | null> {
  try {
    return await c.req.json<T>();
  } catch {
    return null;
  }
}

/** Date of the board this post shows. Posts carry their own date; anything odd falls back to today. */
function boardDateForPost(): string {
  const fromPost = validBoardDate(context.postData?.date);
  return fromPost ?? todayUtc();
}

/** What every player sees beside the board: the day's ghost and today's totals. */
async function sharedExtras(date: string) {
  const [ghost, community] = await Promise.all([getGhost(date), getCommunity(date)]);
  return { ghost, community };
}

/**
 * After a first scored finish: community totals and (if this is now the day's best run)
 * the ghost, named after the Reddit username. Best effort: the run is already saved, so a failure here
 * is logged and never turns a good finish into an error.
 */
async function recordExtras(date: string, username: string, board: ReturnType<typeof generateBoard>, stats: RunStats, actions: Action[]): Promise<void> {
  try {
    await addCommunity(date, stats);
    if ((await getRank(date, username)) === 1) await setGhost(date, { name: username, rolls: stats.rolls, path: turnPath(board, actions) });
  } catch (error) {
    console.error('extras failed', error);
  }
}

function finishedFrom(date: string, stats: RunStats, rank: number | null): FinishedRun {
  return { stats, rank, shareText: shareText(generateBoard(date), stats) };
}

/**
 * A duel left open counts as lost, so a refresh cannot be used to retry it.
 * The duel is "open" when the saved run ends at a duel and a duel-start record
 * for exactly that point exists. With no record (the duel-start call never
 * arrived), the first return only records it, so a flaky connection is not punished.
 */
async function resumeOpenDuel(
  date: string,
  username: string,
  board: ReturnType<typeof generateBoard>,
  saved: Action[],
): Promise<{ actions: Action[]; forfeited: boolean }> {
  const replay = replayRun(board, saved);
  if (!replay.ok || replay.state.phase !== 'duel') return { actions: saved, forfeited: false };
  const marker = await getDuelMarker(date, username);
  if (marker !== saved.length) {
    await setDuelMarker(date, username, saved.length);
    return { actions: saved, forfeited: false };
  }
  const lost = [...saved, FORFEIT_ACTION];
  if (!replayRun(board, lost).ok) return { actions: saved, forfeited: false };
  await saveActions(date, username, lost);
  await clearDuelMarker(date, username);
  return { actions: lost, forfeited: true };
}

api.get('/init', async (c) => {
  try {
    const date = boardDateForPost();
    const board = generateBoard(date);
    const username = context.username ?? null;
    const today = todayUtc();

    const [leaderboard, totalPlayers, extras] = await Promise.all([getTop(date, TOP_N), playerCount(date), sharedExtras(date)]);

    let savedActions: InitResponse['savedActions'] = [];
    let forfeited = false;
    let finished: FinishedRun | null = null;
    let streak: InitResponse['streak'] = null;
    if (username) {
      const [result, saved, s] = await Promise.all([getResult(date, username), getSavedActions(date, username), getStreak(username, today)]);
      streak = s;
      if (result) {
        finished = finishedFrom(date, result, await getRank(date, username));
      } else {
        savedActions = saved;
        // The splash card only peeks. Opening the game is what counts as coming back to the run.
        if (c.req.query('peek') !== '1') {
          const resumed = await resumeOpenDuel(date, username, board, saved);
          savedActions = resumed.actions;
          forfeited = resumed.forfeited;
        }
      }
    }

    return c.json<InitResponse>({
      type: 'init',
      postId: context.postId ?? null,
      username,
      board,
      isToday: date === today,
      savedActions,
      forfeited,
      ...extras,
      finished,
      streak,
      leaderboard,
      totalPlayers,
      secondsToNext: secondsToNextBoard(),
    });
  } catch (error) {
    console.error('init failed', error);
    return bad(c, 'Could not load today\'s board', 500);
  }
});

/**
 * Save a run in progress so a refresh resumes it. The server replays it first, so only
 * legal runs are stored, and it must continue the saved run: a saved run is never rewritten.
 * A shorter list that matches the start of the saved run is a late, stale save and is ignored.
 */
api.post('/progress', async (c) => {
  const body = await readJson<ProgressRequest>(c);
  if (!body) return bad(c, 'Invalid JSON');
  const date = validBoardDate(body.date);
  if (!date) return bad(c, 'Invalid board date');
  const username = context.username;
  if (!username) return c.json<ProgressResponse>({ type: 'progress', ok: true }); // logged out: nothing to save
  const replay = replayRun(generateBoard(date), body.actions);
  if (!replay.ok) return bad(c, `Run rejected at step ${replay.index}: ${replay.error}`);
  const saved = await getSavedActions(date, username);
  if (startsWith(saved, body.actions)) return c.json<ProgressResponse>({ type: 'progress', ok: true }); // stale or repeated save
  if (!startsWith(body.actions, saved)) return bad(c, 'This run does not continue your saved run', 409);
  await saveActions(date, username, body.actions);
  // The duel that was open has now been played, so it is no longer left open.
  const marker = await getDuelMarker(date, username);
  if (marker !== null && body.actions.length > marker) await clearDuelMarker(date, username);
  return c.json<ProgressResponse>({ type: 'progress', ok: true });
});

/**
 * Called just before a duel opens. Saves the run so far (it must end at a duel and continue
 * the saved run) and records that the duel began. If the player leaves, the next
 * time the game opens the duel counts as lost.
 */
api.post('/duel-start', async (c) => {
  const body = await readJson<DuelStartRequest>(c);
  if (!body) return bad(c, 'Invalid JSON');
  const date = validBoardDate(body.date);
  if (!date) return bad(c, 'Invalid board date');
  const username = context.username;
  if (!username) return c.json<DuelStartResponse>({ type: 'duelStart', ok: true });
  const replay = replayRun(generateBoard(date), body.actions);
  if (!replay.ok) return bad(c, `Run rejected at step ${replay.index}: ${replay.error}`);
  if (replay.state.phase !== 'duel') return bad(c, 'No duel is open in this run');
  const saved = await getSavedActions(date, username);
  if (!startsWith(body.actions, saved)) return bad(c, 'This run does not continue your saved run', 409);
  if (body.actions.length > saved.length) await saveActions(date, username, body.actions);
  await setDuelMarker(date, username, body.actions.length);
  return c.json<DuelStartResponse>({ type: 'duelStart', ok: true });
});

/**
 * Verify a finished run by replaying every action with the same rule engine the
 * client uses, then write it to the leaderboard. The client never sends a score.
 */
api.post('/complete', async (c) => {
  const body = await readJson<CompleteRequest>(c);
  if (!body) return bad(c, 'Invalid JSON');
  const date = validBoardDate(body.date);
  if (!date) return bad(c, 'Invalid board date');

  const board = generateBoard(date);
  const replay = replayRun(board, body.actions);
  if (!replay.ok) return bad(c, `Run rejected at step ${replay.index}: ${replay.error}`);
  if (replay.state.phase !== 'done') return bad(c, 'Run is not finished');

  const username = context.username;
  const today = todayUtc();

  try {
    if (!username) {
      // Logged-out viewers can play but have no identity to rank.
      const [leaderboard, totalPlayers, extras] = await Promise.all([getTop(date, TOP_N), playerCount(date), sharedExtras(date)]);
      return c.json<CompleteResponse>({
        type: 'complete',
        scored: false,
        finished: finishedFrom(date, replay.stats, null),
        streak: null,
        leaderboard,
        totalPlayers,
        ...extras,
      });
    }

    // The first finish of the day counts. It must continue the run the server has seen,
    // so a run cannot be rewound and replayed with better duel moves.
    if (!(await getResult(date, username))) {
      const saved = await getSavedActions(date, username);
      if (!startsWith(body.actions, saved)) return bad(c, 'This run does not continue your saved run', 409);
    }
    const scored = await recordResult(date, username, replay.stats);
    if (scored) await recordExtras(date, username, board, replay.stats, body.actions);
    // The official result is the first one; later finishes just show it.
    const official = scored ? replay.stats : ((await getResult(date, username)) ?? replay.stats);
    let streak = await getStreak(username, today);
    if (scored && date === today) streak = await bumpStreak(username, today);

    const [rank, leaderboard, totalPlayers, extras] = await Promise.all([getRank(date, username), getTop(date, TOP_N), playerCount(date), sharedExtras(date)]);
    return c.json<CompleteResponse>({
      type: 'complete',
      scored,
      finished: finishedFrom(date, official, rank),
      streak,
      leaderboard,
      totalPlayers,
      ...extras,
    });
  } catch (error) {
    console.error('complete failed', error);
    return bad(c, 'Could not save the result', 500);
  }
});
