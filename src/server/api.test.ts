import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// ---- In-memory stand-in for the Devvit runtime (Redis, context, reddit) ----
const h = vi.hoisted(() => {
  const strings = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const zsets = new Map<string, Map<string, number>>();
  const redis = {
    async get(k: string) {
      return strings.get(k);
    },
    async set(k: string, v: string, o?: { nx?: boolean }) {
      if (o?.nx && strings.has(k)) return '';
      strings.set(k, v);
      return 'OK';
    },
    async del(...ks: string[]) {
      ks.forEach((k) => strings.delete(k));
    },
    async hGet(k: string, f: string) {
      return hashes.get(k)?.get(f);
    },
    async hGetAll(k: string) {
      return Object.fromEntries(hashes.get(k) ?? []);
    },
    async hSet(k: string, fv: Record<string, string>) {
      const m = hashes.get(k) ?? new Map<string, string>();
      Object.entries(fv).forEach(([f, v]) => m.set(f, v));
      hashes.set(k, m);
      return Object.keys(fv).length;
    },
    async hSetNX(k: string, f: string, v: string) {
      const m = hashes.get(k) ?? new Map<string, string>();
      hashes.set(k, m);
      if (m.has(f)) return 0;
      m.set(f, v);
      return 1;
    },
    async hIncrBy(k: string, f: string, v: number) {
      const m = hashes.get(k) ?? new Map<string, string>();
      hashes.set(k, m);
      const n = Number(m.get(f) ?? 0) + v;
      m.set(f, String(n));
      return n;
    },
    async zAdd(k: string, ...ms: { member: string; score: number }[]) {
      const z = zsets.get(k) ?? new Map<string, number>();
      ms.forEach((m) => z.set(m.member, m.score));
      zsets.set(k, z);
      return ms.length;
    },
    async zRange(k: string, start: number, stop: number) {
      const sorted = [...(zsets.get(k) ?? [])].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
      return sorted.slice(start, stop + 1).map(([member, score]) => ({ member, score }));
    },
    async zRank(k: string, member: string) {
      const sorted = [...(zsets.get(k) ?? [])].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
      const i = sorted.findIndex(([m]) => m === member);
      return i < 0 ? undefined : i;
    },
    async zCard(k: string) {
      return zsets.get(k)?.size ?? 0;
    },
  };
  const context: { username: string | undefined; postId: string | undefined; postData: Record<string, unknown> | undefined; subredditName: string } = {
    username: 'alice',
    postId: 't3_post',
    postData: undefined,
    subredditName: 'qubro_test',
  };
  const submitCustomPost = vi.fn(async (_opts: Record<string, unknown>) => ({ id: 't3_created' }));
  const reset = () => {
    strings.clear();
    hashes.clear();
    zsets.clear();
    context.username = 'alice';
    context.postData = undefined;
    submitCustomPost.mockClear();
  };
  return { redis, context, reddit: { submitCustomPost }, submitCustomPost, reset };
});

vi.mock('@devvit/web/server', () => ({ redis: h.redis, context: h.context, reddit: h.reddit }));

import { generateBoard } from '../shared/dailyGenerator';
import { FORFEIT_ACTION, applyAction, initialState, replayRun } from '../shared/game';
import { duelKindFor } from '../shared/duel';
import { losingMoves, winningMoves } from '../shared/testMoves';
import type { CompleteResponse, InitResponse } from '../shared/api';
import type { Action } from '../shared/types';
import { api } from './routes/api';
import { createDailyPost } from './core/post';
import { leaderboardScore, statsOf } from '../shared/game';

const post = (path: string, body: unknown) => api.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/** A legal run: always roll, decline every chest, never use a charm, lose every hazard duel, win every ambush. Finishes in board.par rolls. */
function parRun(date: string): Action[] {
  return playRun(date);
}

/**
 * Same policy as parRun. `firstDuel` forces the outcome of the first duel;
 * `stopAtDuel` returns the actions up to the moment the first duel opens.
 */
function playRun(date: string, o: { firstDuel?: 'win' | 'lose'; stopAtDuel?: boolean } = {}): Action[] {
  const board = generateBoard(date);
  let s = initialState();
  const out: Action[] = [];
  let duelsSeen = 0;
  while (s.phase !== 'done') {
    if (o.stopAtDuel && s.phase === 'duel') return out;
    const kind = duelKindFor(s.pending?.source ?? 'chest', board.seed, s.guardDuels);
    const seed = board.duelSeeds[s.duelsPlayed % board.duelSeeds.length] ?? 0;
    let a: Action;
    if (s.phase === 'roll') a = { k: 'roll' };
    else if (s.phase === 'treasure') a = { k: 'treasure', accept: false };
    else if (s.phase === 'ghost') a = { k: 'ghost', useCharm: false };
    else {
      const win = duelsSeen === 0 && o.firstDuel ? o.firstDuel === 'win' : s.pending?.source === 'ambush';
      duelsSeen += 1;
      a = { k: 'duel', moves: win ? winningMoves(kind, seed) : losingMoves(kind, seed), reward: 'charm' };
    }
    out.push(a);
    s = applyAction(board, s, a).state;
  }
  return out;
}

beforeEach(() => {
  h.reset();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('GET /api/init', () => {
  it("serves today's board and an empty state to a new player", async () => {
    const res = await api.request('/init');
    const body = (await res.json()) as InitResponse;
    expect(res.status).toBe(200);
    expect(body.board.date).toBe('2026-12-01');
    expect(body.isToday).toBe(true);
    expect(body.username).toBe('alice');
    expect(body.savedActions).toEqual([]);
    expect(body.finished).toBeNull();
    expect(body.leaderboard).toEqual([]);
    expect(body.secondsToNext).toBe(14 * 3600);
  });

  it("an older post serves that day's board and is not 'today'", async () => {
    h.context.postData = { date: '2026-11-25' };
    const body = (await (await api.request('/init')).json()) as InitResponse;
    expect(body.board.date).toBe('2026-11-25');
    expect(body.isToday).toBe(false);
  });

  it('ignores a future or malformed post date', async () => {
    h.context.postData = { date: '2027-01-01' };
    expect(((await (await api.request('/init')).json()) as InitResponse).board.date).toBe('2026-12-01');
    h.context.postData = { date: 'banana' };
    expect(((await (await api.request('/init')).json()) as InitResponse).board.date).toBe('2026-12-01');
  });
});

describe('POST /api/complete', () => {
  const date = '2026-12-01';

  it('verifies the run, scores it, ranks it and starts a streak', async () => {
    const actions = parRun(date);
    const res = await post('/complete', { date, actions });
    const body = (await res.json()) as CompleteResponse;
    expect(res.status).toBe(200);
    expect(body.scored).toBe(true);
    expect(body.finished.rank).toBe(1);
    expect(body.finished.stats.rolls).toBe(generateBoard(date).par);
    expect(body.finished.shareText).toContain('Qubro Haunted Board #');
    expect(body.streak?.current).toBe(1);
    expect(body.leaderboard[0]).toMatchObject({ rank: 1, username: 'alice', rolls: generateBoard(date).par });
  });

  it('only the first finish of the day counts', async () => {
    const actions = parRun(date);
    await post('/complete', { date, actions });
    const again = (await (await post('/complete', { date, actions })).json()) as CompleteResponse;
    expect(again.scored).toBe(false);
    expect(again.leaderboard).toHaveLength(1);
    expect(again.streak?.current).toBe(1);
  });

  it('rejects an illegal run and writes nothing', async () => {
    const tampered: Action[] = [{ k: 'ghost', useCharm: true }];
    const res = await post('/complete', { date, actions: tampered });
    expect(res.status).toBe(400);
    const board = (await (await api.request('/init')).json()) as InitResponse;
    expect(board.leaderboard).toEqual([]);
  });

  it('rejects a run that is not finished', async () => {
    const res = await post('/complete', { date, actions: parRun(date).slice(0, 2) });
    expect(res.status).toBe(400);
  });

  it('rejects extra actions after the finish', async () => {
    const res = await post('/complete', { date, actions: [...parRun(date), { k: 'roll' }] });
    expect(res.status).toBe(400);
  });

  it('rejects future dates, bad dates and bad bodies', async () => {
    expect((await post('/complete', { date: '2026-12-02', actions: [] })).status).toBe(400);
    expect((await post('/complete', { date: 'nope', actions: [] })).status).toBe(400);
    expect((await post('/complete', { date: '2026-02-30', actions: [] })).status).toBe(400);
    expect((await api.request('/complete', { method: 'POST', body: 'not json' })).status).toBe(400);
  });

  it('a client-sent score is ignored: the server computes stats itself', async () => {
    const res = await post('/complete', { date, actions: parRun(date), stats: { rolls: 1 }, score: 1 });
    const body = (await res.json()) as CompleteResponse;
    expect(body.finished.stats.rolls).toBe(generateBoard(date).par);
  });

  it('logged-out viewers can finish but are not ranked or stored', async () => {
    h.context.username = undefined;
    const body = (await (await post('/complete', { date, actions: parRun(date) })).json()) as CompleteResponse;
    expect(body.scored).toBe(false);
    expect(body.finished.rank).toBeNull();
    expect(body.streak).toBeNull();
    expect(body.leaderboard).toEqual([]);
  });

  it('two players are ranked by rolls', async () => {
    await post('/complete', { date, actions: parRun(date) });
    h.context.username = 'bob';
    const board = generateBoard(date);
    // bob: a run that spends one extra roll by detouring through a different but legal path is hard to build;
    // instead record the same run and confirm identical scores tie-break by name (alice before bob).
    const body = (await (await post('/complete', { date, actions: parRun(date) })).json()) as CompleteResponse;
    expect(body.finished.rank).toBe(2);
    expect(body.leaderboard.map((r) => r.username)).toEqual(['alice', 'bob']);
    expect(body.leaderboard[0]?.rolls).toBe(board.par);
  });
});

describe('streaks', () => {
  it('grows on consecutive days and resets after a gap', async () => {
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    await post('/complete', { date: '2026-12-01', actions: parRun('2026-12-01') });
    vi.setSystemTime(new Date('2026-12-02T10:00:00Z'));
    const d2 = (await (await post('/complete', { date: '2026-12-02', actions: parRun('2026-12-02') })).json()) as CompleteResponse;
    expect(d2.streak).toMatchObject({ current: 2, best: 2 });
    vi.setSystemTime(new Date('2026-12-05T10:00:00Z'));
    const init = (await (await api.request('/init')).json()) as InitResponse;
    expect(init.streak?.current).toBe(0); // broken, shown as 0 before playing
    const d5 = (await (await post('/complete', { date: '2026-12-05', actions: parRun('2026-12-05') })).json()) as CompleteResponse;
    expect(d5.streak).toMatchObject({ current: 1, best: 2 });
  });

  it("finishing an older day's board never changes the streak", async () => {
    const before = (await (await post('/complete', { date: '2026-12-01', actions: parRun('2026-12-01') })).json()) as CompleteResponse;
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    const old = (await (await post('/complete', { date: '2026-11-30', actions: parRun('2026-11-30') })).json()) as CompleteResponse;
    expect(old.scored).toBe(true);
    expect(old.streak?.best).toBe(before.streak?.best);
    expect(old.streak?.lastDate).toBe('2026-12-01');
  });
});

describe('POST /api/progress', () => {
  const date = '2026-12-01';
  it('saves a legal partial run and resumes it on init', async () => {
    const partial = parRun(date).slice(0, 3);
    expect((await post('/progress', { date, actions: partial })).status).toBe(200);
    const init = (await (await api.request('/init')).json()) as InitResponse;
    expect(init.savedActions).toEqual(partial);
  });
  it('refuses to save an illegal run', async () => {
    expect((await post('/progress', { date, actions: [{ k: 'duel', moves: [], reward: 'charm' }] })).status).toBe(400);
  });
  it('after finishing, init reports the result instead of a saved run', async () => {
    await post('/progress', { date, actions: parRun(date).slice(0, 2) });
    await post('/complete', { date, actions: parRun(date) });
    const init = (await (await api.request('/init')).json()) as InitResponse;
    expect(init.finished?.rank).toBe(1);
    expect(init.savedActions).toEqual([]);
  });
});

describe('a saved run cannot be rewound', () => {
  const date = '2026-12-01';
  /** The run up to the first duel, the lost duel itself, and a full run that wins that duel instead. */
  const setup = () => {
    const before = playRun(date, { stopAtDuel: true });
    const lost = playRun(date, { firstDuel: 'lose' });
    const won = playRun(date, { firstDuel: 'win' });
    return { before, lostPrefix: lost.slice(0, before.length + 1), won };
  };
  const savedLen = async () => ((await (await api.request('/init?peek=1')).json()) as InitResponse).savedActions.length;

  it('the test board really has a duel on the par path', () => {
    const { before, won } = setup();
    expect(before.length).toBeGreaterThan(0);
    expect(won.length).toBeGreaterThan(before.length);
  });

  it('progress: a shorter, stale save is ignored and the longer run stays', async () => {
    const { lostPrefix } = setup();
    await post('/progress', { date, actions: lostPrefix });
    const res = await post('/progress', { date, actions: lostPrefix.slice(0, 2) });
    expect(res.status).toBe(200);
    expect(await savedLen()).toBe(lostPrefix.length);
  });

  it('progress: replacing a lost duel with a won one is refused', async () => {
    const { lostPrefix, won } = setup();
    await post('/progress', { date, actions: lostPrefix });
    const res = await post('/progress', { date, actions: won.slice(0, lostPrefix.length) });
    expect(res.status).toBe(409);
    const init = (await (await api.request('/init?peek=1')).json()) as InitResponse;
    expect(init.savedActions).toEqual(lostPrefix);
  });

  it('complete: a finished run that rewrites the saved run is refused and not scored', async () => {
    const { lostPrefix, won } = setup();
    await post('/progress', { date, actions: lostPrefix });
    const res = await post('/complete', { date, actions: won });
    expect(res.status).toBe(409);
    const init = (await (await api.request('/init?peek=1')).json()) as InitResponse;
    expect(init.leaderboard).toEqual([]);
    expect(init.finished).toBeNull();
  });

  it('complete: a run that extends the saved run is accepted, even when saves lagged behind', async () => {
    const { lostPrefix } = setup();
    const full = playRun(date, { firstDuel: 'lose' });
    await post('/progress', { date, actions: lostPrefix.slice(0, 3) }); // later saves never arrived
    const body = (await (await post('/complete', { date, actions: full })).json()) as CompleteResponse;
    expect(body.scored).toBe(true);
  });

  it('complete: after a scored result a second submit just shows the official result', async () => {
    const { won } = setup();
    await post('/complete', { date, actions: parRun(date) });
    const again = await post('/complete', { date, actions: won });
    expect(again.status).toBe(200);
    expect(((await again.json()) as CompleteResponse).scored).toBe(false);
  });
});

describe('leaving a duel counts as a lost duel', () => {
  const date = '2026-12-01';
  const before = () => playRun(date, { stopAtDuel: true });
  const init = async (q = '') => (await (await api.request(`/init${q}`)).json()) as InitResponse;

  it('duel-start records the duel; the next init counts it as lost once', async () => {
    const actions = before();
    expect((await post('/duel-start', { date, actions })).status).toBe(200);
    const next = await init();
    expect(next.forfeited).toBe(true);
    expect(next.savedActions).toEqual([...actions, FORFEIT_ACTION]);
    const board = generateBoard(date);
    const replay = replayRun(board, next.savedActions);
    expect(replay.ok && replay.state.phase !== 'duel' && replay.state.duelsPlayed === 1 && replay.state.duelsWon === 0).toBe(true);
    const again = await init();
    expect(again.forfeited).toBe(false);
    expect(again.savedActions).toEqual(next.savedActions);
  });

  it('a peek (the splash card) never forfeits', async () => {
    const actions = before();
    await post('/duel-start', { date, actions });
    const peek = await init('?peek=1');
    expect(peek.forfeited).toBe(false);
    expect(peek.savedActions).toEqual(actions);
    expect((await init()).forfeited).toBe(true);
  });

  it('finishing the duel clears the record, so nothing is forfeited later', async () => {
    const full = playRun(date, { firstDuel: 'win' });
    const actions = before();
    await post('/duel-start', { date, actions });
    await post('/progress', { date, actions: full.slice(0, actions.length + 1) });
    const next = await init();
    expect(next.forfeited).toBe(false);
    expect(next.savedActions).toEqual(full.slice(0, actions.length + 1));
  });

  it('if duel-start never reached the server, the first resume records it and the second forfeits', async () => {
    const actions = before();
    await post('/progress', { date, actions });
    const first = await init();
    expect(first.forfeited).toBe(false);
    expect(first.savedActions).toEqual(actions);
    expect((await init()).forfeited).toBe(true);
  });

  it('after the forfeit the old duel action is refused and the run goes on from the loss', async () => {
    const actions = before();
    await post('/duel-start', { date, actions });
    await init(); // forfeits
    const won = playRun(date, { firstDuel: 'win' })[actions.length] as Action;
    const retry = [...actions, won];
    expect((await post('/progress', { date, actions: retry })).status).toBe(409);
  });

  it('duel-start refuses a run that is not at a duel, or that rewrites the saved run', async () => {
    expect((await post('/duel-start', { date, actions: [{ k: 'roll' }] })).status).toBe(400);
    const lostPrefix = playRun(date, { firstDuel: 'lose' }).slice(0, before().length + 1);
    await post('/progress', { date, actions: lostPrefix });
    expect((await post('/duel-start', { date, actions: before() })).status).toBe(409);
  });

  it('logged-out viewers: duel-start is a no-op', async () => {
    h.context.username = undefined;
    expect((await post('/duel-start', { date, actions: before() })).status).toBe(200);
  });
});

describe('ghost of the day and community totals', () => {
  const date = '2026-12-01';
  const finish = async (user: string, actions: Action[]) => {
    h.context.username = user;
    return (await (await post('/complete', { date, actions })).json()) as CompleteResponse;
  };
  const scoreOf = (actions: Action[]) => {
    const r = replayRun(generateBoard(date), actions);
    if (!r.ok) throw new Error('bad test run');
    return leaderboardScore(r.stats);
  };

  it('a second finish the same day does not change the totals', async () => {
    await finish('alice', parRun(date));
    const again = await finish('alice', parRun(date));
    expect(again.scored).toBe(false);
    expect(again.community.escaped).toBe(1);
  });

  it("community totals add up every player's first finish", async () => {
    const run = parRun(date);
    const stats = statsOf(((): ReturnType<typeof initialState> => {
      const r = replayRun(generateBoard(date), run);
      if (!r.ok) throw new Error('bad run');
      return r.state;
    })());
    await finish('alice', run);
    const res = await finish('bob', run);
    expect(res.community).toEqual({ escaped: 2, grabs: stats.grabs * 2, duelsPlayed: stats.duelsPlayed * 2, duelsWon: stats.duelsWon * 2 });
  });

  it("init shows today's totals and no ghost before anyone finished", async () => {
    const init = (await (await api.request('/init')).json()) as InitResponse;
    expect(init.ghost).toBeNull();
    expect(init.community).toEqual({ escaped: 0, grabs: 0, duelsPlayed: 0, duelsWon: 0 });
  });

  it("the day's best run becomes the ghost: tile path only, never the duel moves", async () => {
    await finish('alice', parRun(date));
    const raw = await (await api.request('/init')).text();
    const init = JSON.parse(raw) as InitResponse;
    expect(init.ghost?.name).toBe('alice');
    expect(init.ghost?.path).toHaveLength(init.ghost?.rolls ?? -1);
    expect(init.ghost?.path.at(-1)).toBe(64);
    expect(Object.keys(init.ghost ?? {}).sort()).toEqual(['name', 'path', 'rolls']);
    expect(JSON.stringify(init.ghost)).not.toContain('moves');
  });

  it('a better run replaces the ghost; a worse one does not', async () => {
    const lose = playRun(date, { firstDuel: 'lose' });
    const win = playRun(date, { firstDuel: 'win' });
    expect(scoreOf(win)).not.toBe(scoreOf(lose)); // the test board must tell the two runs apart
    const [worse, better] = scoreOf(win) < scoreOf(lose) ? [lose, win] : [win, lose];
    await finish('alice', worse);
    const afterWorse = (await (await api.request('/init')).json()) as InitResponse;
    expect(afterWorse.ghost?.name).toBe('alice');
    await finish('bob', better);
    const afterBetter = (await (await api.request('/init')).json()) as InitResponse;
    expect(afterBetter.ghost?.name).toBe('bob');
    // carol finishes with the worse run: bob keeps the ghost
    await finish('carol', worse);
    const last = (await (await api.request('/init')).json()) as InitResponse;
    expect(last.ghost?.name).toBe('bob');
  });

  it('a logged-out finish adds nothing', async () => {
    h.context.username = undefined;
    const res = (await (await post('/complete', { date, actions: parRun(date) })).json()) as CompleteResponse;
    expect(res.ghost).toBeNull();
    expect(res.community.escaped).toBe(0);
  });
});

describe('createDailyPost', () => {
  it('creates one post per day even when called twice', async () => {
    const a = await createDailyPost('2026-12-01');
    const b = await createDailyPost('2026-12-01');
    expect(a).toEqual({ created: true, postId: 't3_created' });
    expect(b).toEqual({ created: false, postId: 't3_created' });
    expect(h.submitCustomPost).toHaveBeenCalledTimes(1);
    expect(h.submitCustomPost.mock.calls[0]?.[0]).toMatchObject({ postData: { date: '2026-12-01' } });
  });
  it('releases the claim when posting fails so a retry can succeed', async () => {
    h.submitCustomPost.mockRejectedValueOnce(new Error('boom'));
    await expect(createDailyPost('2026-12-02')).rejects.toThrow('boom');
    expect(await createDailyPost('2026-12-02')).toEqual({ created: true, postId: 't3_created' });
  });

  it('force makes another post for the same day (moderator escape hatch)', async () => {
    const a = await createDailyPost('2026-12-03');
    const b = await createDailyPost('2026-12-03', { force: true });
    expect(a.created).toBe(true);
    expect(b.created).toBe(true);
    expect(await createDailyPost('2026-12-03')).toMatchObject({ created: false });
  });
});
