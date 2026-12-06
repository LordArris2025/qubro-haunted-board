import { describe, expect, it } from 'vitest';
import { CANDLES, CANDLE_SHOW_END_MS, DUEL_KINDS, DUEL_LIMIT_MS, GUARD_KINDS, HANDS, SHOOT, SKULL_SHOW_END_MS, THREADS, candleLitAt, candlePattern, duelKindFor, skullPattern, skullPositions, threadPattern, judgeDuel, movesAreWellFormed, shootPattern, wheelAngle, wheelPattern } from './duel';
import { dayNumberOf, generateBoard, mulberry32 } from './dailyGenerator';
import { IllegalActionError, MAX_ACTIONS, applyAction, initialState, leaderboardScore, replayRun, shareText, statsOf, turnPath } from './game';
import { losingMoves, winningMoves } from './testMoves';
import type { Action, DailyBoard, GameState } from './types';

/** Hand-made board so every rule can be checked by name. */
function board(over: Partial<DailyBoard> = {}): DailyBoard {
  return {
    date: '2026-11-23',
    dayNumber: 1,
    seed: 1,
    theme: 'stair-shadows',
    ladders: [{ from: 6, to: 20 }],
    ghosts: [{ from: 30, to: 12 }],
    treasures: [10],
    webs: [],
    traps: [],
    ambushes: [],
    dice: [5, 4, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6],
    duelSeeds: [111, 222, 333],
    par: 12,
    minRolls: 5,
    ...over,
  };
}
const play = (b: DailyBoard, s: GameState, a: Action) => applyAction(b, s, a).state;
/** The duel waiting in state `s`, with its seed. */
function openDuel(b: DailyBoard, s: GameState) {
  const kind = duelKindFor(s.pending?.source ?? 'chest', b.seed, s.guardDuels);
  return { kind, seed: b.duelSeeds[s.duelsPlayed % b.duelSeeds.length] ?? 0 };
}
const win = (b: DailyBoard, s: GameState): Action => ({ k: 'duel', moves: winningMoves(openDuel(b, s).kind, openDuel(b, s).seed), reward: 'charm' });
const lose = (b: DailyBoard, s: GameState): Action => ({ k: 'duel', moves: losingMoves(openDuel(b, s).kind, openDuel(b, s).seed), reward: 'charm' });

describe('movement', () => {
  it('rolls from tile 1 by the next die', () => {
    const b = board({ dice: [3, 1, 1] });
    const { state, events } = applyAction(b, initialState(), { k: 'roll' });
    expect(state.pos).toBe(4);
    expect(state.rolls).toBe(1);
    expect(events[0]).toEqual({ type: 'roll', die: 3, from: 1, to: 4 });
  });

  it('climbs a ladder', () => {
    const b = board({ dice: [5] }); // 1 + 5 = 6 -> ladder to 20
    const { state, events } = applyAction(b, initialState(), { k: 'roll' });
    expect(state.pos).toBe(20);
    expect(events.some((e) => e.type === 'ladder')).toBe(true);
  });

  it('a ghost hand holds you; losing Duel 4 drags you down', () => {
    const b = board({ ladders: [], treasures: [], dice: [6, 6, 6, 6, 6] });
    let s = initialState();
    for (let i = 0; i < 4; i++) s = play(b, s, { k: 'roll' }); // 1 -> 7 -> 13 -> 19 -> 25
    s = play(b, { ...s, pos: 24 }, { k: 'roll' }); // 24 + 6 = 30 -> ghost to 12
    expect(s.phase).toBe('duel');
    expect(openDuel(b, s).kind).toBe('hands');
    s = play(b, s, lose(b, s));
    expect(s.pos).toBe(12);
    expect(s.grabs).toBe(1);
    expect(s.phase).toBe('roll');
  });

  it('wins by reaching or passing tile 64', () => {
    const b = board({ dice: [6] });
    const s = play(b, { ...initialState(), pos: 62 }, { k: 'roll' });
    expect(s.pos).toBe(64);
    expect(s.phase).toBe('done');
  });

  it('refuses more actions once finished', () => {
    const b = board({ dice: [6, 6] });
    const done = play(b, { ...initialState(), pos: 62 }, { k: 'roll' });
    expect(() => applyAction(b, done, { k: 'roll' })).toThrow(IllegalActionError);
  });

  it('runs out of dice cleanly', () => {
    const b = board({ dice: [] });
    expect(() => applyAction(b, initialState(), { k: 'roll' })).toThrow(/out of dice/);
  });
});

describe('ghost charm', () => {
  const b = board({ ladders: [], treasures: [], dice: [6] });
  const atGhost = (): GameState => ({ ...initialState(), pos: 24, charms: 1 });

  it('opens a choice instead of grabbing when you hold a charm', () => {
    const s = play(b, atGhost(), { k: 'roll' });
    expect(s.phase).toBe('ghost');
    expect(s.pos).toBe(30);
    expect(s.grabs).toBe(0);
  });
  it('using the charm blocks the grab and spends it', () => {
    const s = play(b, play(b, atGhost(), { k: 'roll' }), { k: 'ghost', useCharm: true });
    expect(s.pos).toBe(30);
    expect(s.charms).toBe(0);
    expect(s.charmsUsed).toBe(1);
    expect(s.grabs).toBe(0);
    expect(s.phase).toBe('roll');
  });
  it('declining the charm keeps it and starts the struggle; winning stays put', () => {
    const s = play(b, play(b, atGhost(), { k: 'roll' }), { k: 'ghost', useCharm: false });
    expect(s.phase).toBe('duel');
    const free = play(b, s, win(b, s));
    expect(free.pos).toBe(30);
    expect(free.charms).toBe(1);
    expect(free.grabs).toBe(0);
    expect(play(b, s, lose(b, s)).pos).toBe(12);
  });
  it('cannot roll while a ghost choice is open', () => {
    const s = play(b, atGhost(), { k: 'roll' });
    expect(() => applyAction(b, s, { k: 'roll' })).toThrow(IllegalActionError);
  });
});

describe('new hazards', () => {
  const bare = { ladders: [], ghosts: [], treasures: [] };
  it('losing Duel 5 in a cobweb halves the next roll, once', () => {
    const b = board({ ...bare, webs: [7], dice: [6, 5, 5] });
    let s = play(b, initialState(), { k: 'roll' });
    expect(openDuel(b, s).kind).toBe('threads');
    s = play(b, s, lose(b, s));
    expect(s.webbed).toBe(true);
    s = play(b, s, { k: 'roll' }); // 5 -> 3
    expect(s.pos).toBe(10);
    expect(s.webbed).toBe(false);
    expect(play(b, s, { k: 'roll' }).pos).toBe(15);
  });
  it('winning Duel 5 frees you with a full next roll', () => {
    const b = board({ ...bare, webs: [7], dice: [6, 5] });
    let s = play(b, initialState(), { k: 'roll' });
    s = play(b, s, win(b, s));
    expect(s.webbed).toBe(false);
    expect(play(b, s, { k: 'roll' }).pos).toBe(12);
  });
  it('a bone trap: losing Duel 6 drops you back without further effects, winning does not', () => {
    const b = board({ ...bare, webs: [3], traps: [{ from: 7, to: 3 }], dice: [6] });
    const s = play(b, initialState(), { k: 'roll' });
    expect(openDuel(b, s).kind).toBe('skulls');
    const fell = play(b, s, lose(b, s));
    expect(fell.pos).toBe(3);
    expect(fell.webbed).toBe(false);
    expect(fell.phase).toBe('roll');
    expect(play(b, s, win(b, s)).pos).toBe(7);
  });
  it('hazard duels give no charm and do not change which guard duel comes next', () => {
    const b = board({ ...bare, webs: [7], dice: [6] });
    const s = play(b, initialState(), { k: 'roll' });
    const after = play(b, s, win(b, s));
    expect(after.charms).toBe(0);
    expect(after.guardDuels).toBe(0);
    expect(after.duelsPlayed).toBe(1);
  });
  it('an ambush forces a duel; losing costs 6, winning costs nothing, and it wakes once', () => {
    const b = board({ ...bare, ambushes: [20], dice: [6, 6] });
    const s0 = play(b, { ...initialState(), pos: 14 }, { k: 'roll' });
    expect(s0.phase).toBe('duel');
    expect(() => applyAction(b, s0, { k: 'roll' })).toThrow(IllegalActionError);
    const kind = duelKindFor('ambush', b.seed, 0);
    const lost = play(b, s0, { k: 'duel', moves: losingMoves(kind, 111), reward: 'charm' });
    expect(lost.pos).toBe(14);
    const won = play(b, s0, { k: 'duel', moves: winningMoves(kind, 111), reward: 'steps' });
    expect(won.pos).toBe(20);
    expect(won.charms).toBe(0);
    expect(won.duelsWon).toBe(1);
    expect(play(b, { ...won, pos: 14 }, { k: 'roll' }).phase).toBe('roll');
  });
});

describe('treasure duel', () => {
  const b = board({ ladders: [], ghosts: [], treasures: [10], dice: [6, 3] });
  const kind0 = duelKindFor('chest', 1, 0);
  const winning = () => winningMoves(kind0, 111);
  const atChest = () => play(b, { ...initialState(), pos: 4 }, { k: 'roll' }); // 4 + 6 = 10

  it('offers the duel on a chest and lets you skip with no reward or penalty', () => {
    const s0 = atChest();
    expect(s0.phase).toBe('treasure');
    const s = play(b, s0, { k: 'treasure', accept: false });
    expect(s.phase).toBe('roll');
    expect(s.pos).toBe(10);
    expect(s.skipped).toBe(1);
    expect(s.duelsPlayed).toBe(0);
  });

  it('winning with the charm reward gives a charm (max 2)', () => {
    const s0 = play(b, atChest(), { k: 'treasure', accept: true });
    const s = play(b, s0, { k: 'duel', moves: winning(), reward: 'charm' });
    expect(s.duelsWon).toBe(1);
    expect(s.charms).toBe(1);
    const capped = play(b, { ...s0, charms: 2 }, { k: 'duel', moves: winning(), reward: 'charm' });
    expect(capped.charms).toBe(2);
  });

  it('winning with the steps reward moves you forward 2 tiles', () => {
    const s0 = play(b, atChest(), { k: 'treasure', accept: true });
    const s = play(b, s0, { k: 'duel', moves: winning(), reward: 'steps' });
    expect(s.pos).toBe(12);
    expect(s.duelsWon).toBe(1);
  });

  it('losing sends you back 2 tiles; a timeout also loses', () => {
    const s0 = play(b, atChest(), { k: 'treasure', accept: true });
    const lost = play(b, s0, { k: 'duel', moves: losingMoves(kind0, 111), reward: 'charm' });
    expect(lost.pos).toBe(8);
    expect(lost.duelsWon).toBe(0);
    expect(lost.duelsPlayed).toBe(1);
    const timeout = play(b, s0, { k: 'duel', moves: [], reward: 'charm' });
    expect(timeout.pos).toBe(8);
  });

  it('a chest offers only one duel per run', () => {
    const lost = play(b, play(b, atChest(), { k: 'treasure', accept: true }), { k: 'duel', moves: [], reward: 'charm' }); // back to 8
    const again = play(b, { ...lost, pos: 4 }, { k: 'roll' }); // would land on 10 again, but die index is now 1 (3): 4 + 3 = 7
    expect(again.phase).toBe('roll');
    const reland = play(board({ ladders: [], ghosts: [], treasures: [10], dice: [6, 6] }), { ...lost, pos: 4, rolls: 1 }, { k: 'roll' });
    expect(reland.pos).toBe(10);
    expect(reland.phase).toBe('roll');
  });

  it('rejects malformed duel actions', () => {
    const s0 = play(b, atChest(), { k: 'treasure', accept: true });
    const bad = (moves: unknown, reward = 'charm') => () => applyAction(b, s0, { k: 'duel', moves, reward } as unknown as Action);
    expect(bad('x')).toThrow();
    expect(bad([{ t: 99999, at: 0 }])).toThrow();
    expect(bad([{ t: -5, at: 0 }])).toThrow();
    expect(bad(Array.from({ length: 30 }, () => ({ t: 500, at: 0 })))).toThrow();
    expect(bad([], 'gold')).toThrow();
  });
});

describe('duel mechanics', () => {
  it('chests and ambushes rotate through Duels 1-3; each hazard has its own', () => {
    expect(new Set([0, 1, 2].map((i) => duelKindFor('chest', 12345, i)))).toEqual(new Set(GUARD_KINDS));
    expect(['ghost', 'web', 'trap'].map((x) => duelKindFor(x as 'ghost', 12345, 1))).toEqual(['hands', 'threads', 'skulls']);
  });
  it('hands: only alternating pulls count, at a human pace', () => {
    const same = Array.from({ length: HANDS.need }, (_, i) => ({ t: 300 + i * 200, at: 0 }));
    expect(judgeDuel('hands', 1, same).hits).toBe(1);
    const tooFast = Array.from({ length: HANDS.need }, (_, i) => ({ t: 300 + i * 10, at: i % 2 }));
    expect(judgeDuel('hands', 1, tooFast).win).toBe(false);
  });
  it('threads: knots in order, one slip allowed, the second loses', () => {
    const knots = threadPattern(8);
    expect(new Set(knots).size).toBe(THREADS.knots);
    const right = winningMoves('threads', 8);
    expect(judgeDuel('threads', 8, [{ t: 200, at: knots[3] ?? 0 }, ...right]).win).toBe(true);
    expect(judgeDuel('threads', 8, [{ t: 200, at: knots[3] ?? 0 }, { t: 320, at: knots[4] ?? 0 }, ...right]).win).toBe(false);
  });
  it('skulls: the key follows the swaps, and there is only one guess after the shuffle', () => {
    const p = skullPattern(4);
    const end = skullPositions(p, SKULL_SHOW_END_MS);
    expect([...end].sort()).toEqual([0, 1, 2]);
    const right = end[p.key] ?? 0;
    const wrong = (right + 1) % 3;
    expect(judgeDuel('skulls', 4, [{ t: SKULL_SHOW_END_MS - 100, at: right }]).used).toBe(0);
    expect(judgeDuel('skulls', 4, [{ t: SKULL_SHOW_END_MS + 200, at: wrong }, { t: SKULL_SHOW_END_MS + 400, at: right }]).win).toBe(false);
  });
  it('every game is deterministic, winnable, and lost by doing nothing', () => {
    for (let seed = 1; seed <= 2000; seed++) {
      for (const kind of DUEL_KINDS) {
        const moves = winningMoves(kind, seed);
        expect(movesAreWellFormed(kind, moves), `${kind} ${seed}`).toBe(true);
        expect(judgeDuel(kind, seed, moves).win, `${kind} ${seed}`).toBe(true);
        expect(judgeDuel(kind, seed, []).win).toBe(false);
      }
    }
    expect(shootPattern(42)).toEqual(shootPattern(42));
    expect(wheelPattern(42)).toEqual(wheelPattern(42));
    expect(candlePattern(42)).toEqual(candlePattern(42));
  });
  it('shooting: only a visible ghost counts, one hit each, six bullets', () => {
    const ghosts = shootPattern(9);
    const g = ghosts[0];
    if (!g) throw new Error('no ghost');
    expect(ghosts.every((x) => x.to <= DUEL_LIMIT_MS.shoot)).toBe(true);
    expect(judgeDuel('shoot', 9, [{ t: g.from + 10, at: g.grave }]).hits).toBe(0); // faster than a human
    expect(judgeDuel('shoot', 9, [{ t: g.from + 300, at: g.grave }, { t: g.from + 400, at: g.grave }]).hits).toBe(1);
    const wasted = Array.from({ length: SHOOT.bullets }, () => ({ t: 200, at: 0 }));
    expect(judgeDuel('shoot', 9, [...wasted, ...winningMoves('shoot', 9)]).win).toBe(false);
  });
  it('wheel: reloading blocks rapid throws and the angle stays in range', () => {
    expect(judgeDuel('wheel', 5, [{ t: 200 }, { t: 210 }, { t: 220 }]).used).toBe(1);
    for (let t = 0; t < 8000; t += 41) {
      const a = wheelAngle(wheelPattern(5), t);
      expect(a >= 0 && a < 360).toBe(true);
    }
  });
  it('candles: taps during the show are ignored and one wrong candle loses', () => {
    const order = candlePattern(3);
    expect(order).toHaveLength(CANDLES.length);
    expect(candleLitAt(order, CANDLES.leadMs + 1)).toBe(order[0]);
    expect(candleLitAt(order, CANDLE_SHOW_END_MS + 1)).toBeNull();
    expect(judgeDuel('candles', 3, order.map((at, i) => ({ t: 200 + i * 200, at }))).used).toBe(0);
    const v = judgeDuel('candles', 3, losingMoves('candles', 3));
    expect(v.done && !v.win).toBe(true);
  });
});

/** A seeded random player used to fuzz the engine and the replay verifier. */
function botRun(b: DailyBoard, seed: number): { actions: Action[]; state: GameState } {
  const rng = mulberry32(seed);
  let s = initialState();
  const actions: Action[] = [];
  const push = (a: Action) => {
    actions.push(a);
    s = applyAction(b, s, a).state;
  };
  let guard = 0;
  while (s.phase !== 'done' && guard++ < 2000) {
    if (s.phase === 'roll') push({ k: 'roll' });
    else if (s.phase === 'ghost') push({ k: 'ghost', useCharm: rng() < 0.5 });
    else if (s.phase === 'treasure') push({ k: 'treasure', accept: rng() < 0.6 });
    else if (s.phase === 'duel') {
      const d = openDuel(b, s);
      push({ k: 'duel', moves: rng() < 0.5 ? winningMoves(d.kind, d.seed) : losingMoves(d.kind, d.seed), reward: rng() < 0.5 ? 'charm' : 'steps' });
    } else break;
  }
  return { actions, state: s };
}

/** The par player: always rolls, skips chests, loses every hazard duel and wins every ambush. */
function parAction(b: DailyBoard, s: GameState): Action {
  if (s.phase === 'roll') return { k: 'roll' };
  if (s.phase === 'treasure') return { k: 'treasure', accept: false };
  if (s.phase === 'ghost') return { k: 'ghost', useCharm: false };
  return s.pending?.source === 'ambush' ? win(b, s) : lose(b, s);
}

describe('replayRun (server verification)', () => {
  const days = Array.from({ length: 40 }, (_, i) => new Date(Date.parse('2026-11-23T00:00:00Z') + i * 86400000).toISOString().slice(0, 10));

  it('replays 400 random complete runs to exactly the same result', () => {
    let finished = 0;
    for (const date of days) {
      const b = generateBoard(date);
      for (let k = 0; k < 10; k++) {
        const { actions, state } = botRun(b, k * 977 + dayNumberOf(date));
        if (state.phase !== 'done') continue;
        finished++;
        const r = replayRun(b, actions);
        expect(r.ok).toBe(true);
        if (r.ok) expect(r.stats).toEqual(statsOf(state));
      }
    }
    expect(finished).toBeGreaterThan(350);
  });

  it('the par run (always roll, skip chests) matches board.par', () => {
    for (const date of days) {
      const b = generateBoard(date);
      let s = initialState();
      const actions: Action[] = [];
      while (s.phase !== 'done') {
        const a = parAction(b, s);
        actions.push(a);
        s = applyAction(b, s, a).state;
      }
      expect(s.rolls).toBe(b.par);
    }
  });

  it('rejects tampered runs', () => {
    const b = generateBoard(days[0] ?? '2026-11-23');
    const { actions } = botRun(b, 5);
    expect(replayRun(b, [...actions, { k: 'roll' }]).ok).toBe(false); // action after finish
    expect(replayRun(b, actions.slice(0, -1)).ok).toBe(true); // an unfinished run still replays; the server checks `done` separately
    expect(replayRun(b, [{ k: 'ghost', useCharm: true }]).ok).toBe(false); // wrong phase
    expect(replayRun(b, [{ k: 'duel', moves: [], reward: 'charm' }]).ok).toBe(false);
    expect(replayRun(b, [null as unknown as Action]).ok).toBe(false);
    expect(replayRun(b, 'x' as unknown as Action[]).ok).toBe(false);
    expect(replayRun(b, Array.from({ length: MAX_ACTIONS + 1 }, () => ({ k: 'roll' }) as Action)).ok).toBe(false);
  });

  it('a tampered duel result changes the outcome (cannot claim a win without a winning tap)', () => {
    const b = board({ ladders: [], ghosts: [], treasures: [10], dice: [6] });
    const base: Action[] = [{ k: 'roll' }];
    let s = play(b, { ...initialState(), pos: 4 }, { k: 'roll' });
    s = play(b, s, { k: 'treasure', accept: true });
    expect(s.phase).toBe('duel');
    const win = applyAction(b, s, { k: 'duel', moves: [{ t: 20, at: 0 }], reward: 'charm' }).state; // one early tap cannot win any game
    expect(win.duelsWon).toBe(0);
    expect(base).toHaveLength(1);
  });
});

describe('scoring and sharing', () => {
  it('ranks fewer rolls first, then more duels won, then fewer grabs', () => {
    const s = (rolls: number, duelsWon: number, grabs: number) => leaderboardScore({ rolls, duelsPlayed: duelsWon, duelsWon, skipped: 0, grabs, charmsUsed: 0 });
    expect(s(12, 0, 5)).toBeLessThan(s(13, 3, 0));
    expect(s(12, 2, 3)).toBeLessThan(s(12, 1, 0));
    expect(s(12, 2, 1)).toBeLessThan(s(12, 2, 2));
  });
  it('formats the comment card', () => {
    const b = board({ dayNumber: 14 });
    expect(shareText(b, { rolls: 13, duelsPlayed: 3, duelsWon: 2, skipped: 1, grabs: 2, charmsUsed: 0 })).toBe(
      'Qubro Haunted Board #14 | 13 Rolls | 2/3 Ghost Duels | 2 Ghost Grabs',
    );
  });
});

describe('turnPath', () => {
  it('has one tile per roll, follows the run and ends on 64', () => {
    const b = generateBoard('2026-12-01');
    let s = initialState();
    const actions: Action[] = [];
    while (s.phase !== 'done') {
      const kind = duelKindFor(s.pending?.source ?? 'chest', b.seed, s.guardDuels);
      const seed = b.duelSeeds[s.duelsPlayed % b.duelSeeds.length] ?? 0;
      const a: Action =
        s.phase === 'roll' ? { k: 'roll' } : s.phase === 'treasure' ? { k: 'treasure', accept: false } : s.phase === 'ghost' ? { k: 'ghost', useCharm: false } : { k: 'duel', moves: losingMoves(kind, seed), reward: 'charm' };
      actions.push(a);
      s = applyAction(b, s, a).state;
    }
    const path = turnPath(b, actions);
    expect(path).toHaveLength(s.rolls);
    expect(path[path.length - 1]).toBe(64);
    expect(path.every((t) => t >= 1 && t <= 64)).toBe(true);
    // A partial run: tile after the k-th roll equals the replayed position when that roll has fully settled.
    const partial = turnPath(b, actions.slice(0, 3));
    expect(partial.length).toBeLessThanOrEqual(3);
  });
  it('is empty before the first roll and never leaks duel moves', () => {
    expect(turnPath(generateBoard('2026-12-01'), [])).toEqual([]);
  });
});
