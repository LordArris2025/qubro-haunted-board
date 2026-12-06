// The one rule engine. The client uses it to play; the server replays the same
// actions with it to verify a run. There is no second copy of the rules.

import { BOARD_SIZE } from './dailyGenerator';
import { duelKindFor, judgeDuel, movesAreWellFormed } from './duel';
import type { Action, DailyBoard, GameEvent, GameState, RunStats } from './types';

export const MAX_CHARMS = 2;
export const BONUS_STEPS = 2;
export const PENALTY_STEPS = 2;
export const AMBUSH_PENALTY_STEPS = 6;
/** Hard cap on actions in one run; real runs are far shorter. */
export const MAX_ACTIONS = 1200;

export function initialState(): GameState {
  return {
    pos: 1,
    rolls: 0,
    charms: 0,
    phase: 'roll',
    pending: null,
    treasuresUsed: [],
    ambushesUsed: [],
    webbed: false,
    duelsPlayed: 0,
    duelsWon: 0,
    guardDuels: 0,
    skipped: 0,
    grabs: 0,
    charmsUsed: 0,
  };
}

export type StepResult = { state: GameState; events: GameEvent[] };

export class IllegalActionError extends Error {}

/** A hazard holds the player: its duel decides whether the effect happens. */
function fight(s: GameState, source: 'ghost' | 'web' | 'trap', tile: number, to: number, events: GameEvent[]): void {
  s.phase = 'duel';
  s.pending = { tile, to, source };
  events.push({ type: 'hazard', source, tile });
}

/**
 * Resolve landing on `target`. Ladders and ghost hands apply; a treasure tile
 * opens an offer only when `allowTreasure` is true and the chest is unused.
 */
function land(board: DailyBoard, s: GameState, target: number, allowTreasure: boolean, events: GameEvent[]): void {
  if (target >= BOARD_SIZE) {
    s.pos = BOARD_SIZE;
    s.phase = 'done';
    events.push({ type: 'finish', rolls: s.rolls });
    return;
  }
  const ladder = board.ladders.find((j) => j.from === target);
  if (ladder) {
    s.pos = ladder.to;
    s.phase = 'roll';
    events.push({ type: 'ladder', from: target, to: ladder.to });
    return;
  }
  const ghost = board.ghosts.find((j) => j.from === target);
  if (ghost) {
    s.pos = target;
    if (s.charms > 0) {
      s.phase = 'ghost';
      s.pending = { tile: target, to: ghost.to };
      events.push({ type: 'ghostChoice', tile: target, to: ghost.to });
    } else {
      fight(s, 'ghost', target, ghost.to, events);
    }
    return;
  }
  const trap = board.traps.find((j) => j.from === target);
  if (trap) {
    s.pos = target;
    fight(s, 'trap', target, trap.to, events);
    return;
  }
  s.pos = target;
  if (board.webs.includes(target)) {
    fight(s, 'web', target, target, events);
    return;
  }
  // Like chests, ambushes wake when a roll lands on them, not after bonus steps.
  if (allowTreasure && board.ambushes.includes(target) && !s.ambushesUsed.includes(target)) {
    s.phase = 'duel';
    s.pending = { tile: target, to: target, source: 'ambush' };
    events.push({ type: 'ambush', tile: target });
    return;
  }
  if (allowTreasure && board.treasures.includes(target) && !s.treasuresUsed.includes(target)) {
    s.phase = 'treasure';
    s.pending = { tile: target, to: target, source: 'chest' };
    events.push({ type: 'treasure', tile: target });
    return;
  }
  s.phase = 'roll';
}

/** Apply one action. Throws IllegalActionError when the action does not fit the current phase. */
export function applyAction(board: DailyBoard, prev: GameState, action: Action): StepResult {
  const s: GameState = { ...prev, treasuresUsed: [...prev.treasuresUsed], ambushesUsed: [...prev.ambushesUsed], pending: prev.pending ? { ...prev.pending } : null };
  const events: GameEvent[] = [];

  switch (action.k) {
    case 'roll': {
      if (s.phase !== 'roll') throw new IllegalActionError(`roll not allowed in phase ${s.phase}`);
      const rolled = board.dice[s.rolls];
      if (rolled === undefined) throw new IllegalActionError('out of dice');
      const webbed = s.webbed;
      const die = webbed ? Math.ceil(rolled / 2) : rolled;
      s.webbed = false;
      const from = s.pos;
      s.rolls += 1;
      const target = Math.min(from + die, BOARD_SIZE);
      events.push(webbed ? { type: 'roll', die, from, to: target, halvedFrom: rolled } : { type: 'roll', die, from, to: target });
      land(board, s, target, true, events);
      return { state: s, events };
    }
    case 'ghost': {
      if (s.phase !== 'ghost' || !s.pending) throw new IllegalActionError(`ghost choice not allowed in phase ${s.phase}`);
      if (typeof action.useCharm !== 'boolean') throw new IllegalActionError('useCharm must be boolean');
      const { tile, to } = s.pending;
      s.pending = null;
      s.phase = 'roll';
      if (action.useCharm) {
        if (s.charms < 1) throw new IllegalActionError('no charm to use');
        s.charms -= 1;
        s.charmsUsed += 1;
        events.push({ type: 'ghostBlocked', tile });
      } else {
        fight(s, 'ghost', tile, to, events); // struggle free in Duel 4
      }
      return { state: s, events };
    }
    case 'treasure': {
      if (s.phase !== 'treasure' || !s.pending) throw new IllegalActionError(`treasure choice not allowed in phase ${s.phase}`);
      if (typeof action.accept !== 'boolean') throw new IllegalActionError('accept must be boolean');
      if (action.accept) {
        s.phase = 'duel';
        events.push({ type: 'duelStart', tile: s.pending.tile });
      } else {
        s.treasuresUsed.push(s.pending.tile);
        s.skipped += 1;
        events.push({ type: 'skip', tile: s.pending.tile });
        s.pending = null;
        s.phase = 'roll';
      }
      return { state: s, events };
    }
    case 'duel': {
      if (s.phase !== 'duel' || !s.pending) throw new IllegalActionError(`duel not allowed in phase ${s.phase}`);
      if (action.reward !== 'charm' && action.reward !== 'steps') throw new IllegalActionError('bad reward');
      const seed = board.duelSeeds[s.duelsPlayed % board.duelSeeds.length];
      if (seed === undefined) throw new IllegalActionError('no duel seed');
      const { tile, to: dragTo, source = 'chest' } = s.pending;
      const kind = duelKindFor(source, board.seed, s.guardDuels);
      if (!movesAreWellFormed(kind, action.moves)) throw new IllegalActionError('bad duel moves');
      const won = judgeDuel(kind, seed, action.moves).win;
      s.pending = null;
      s.duelsPlayed += 1;
      if (won) s.duelsWon += 1;
      s.phase = 'roll';

      if (source === 'ghost' || source === 'web' || source === 'trap') {
        if (won) {
          events.push({ type: 'escape', source, tile }); // escaping is the prize
        } else if (source === 'web') {
          s.webbed = true;
          events.push({ type: 'web', tile });
        } else {
          s.pos = dragTo; // being dragged back triggers no tile effects
          if (source === 'ghost') s.grabs += 1;
          events.push({ type: source === 'ghost' ? 'ghostGrab' : 'trap', from: tile, to: dragTo });
        }
        return { state: s, events };
      }

      const ambush = source === 'ambush';
      (ambush ? s.ambushesUsed : s.treasuresUsed).push(tile);
      s.guardDuels += 1;
      if (won) {
        events.push({ type: 'duelWin', reward: ambush ? null : action.reward });
        if (ambush) return { state: s, events }; // surviving is the prize
        if (action.reward === 'charm') {
          s.charms = Math.min(MAX_CHARMS, s.charms + 1);
        } else {
          const from = s.pos;
          const to = Math.min(from + BONUS_STEPS, BOARD_SIZE);
          events.push({ type: 'bonusSteps', from, to });
          land(board, s, to, false, events);
        }
      } else {
        const from = s.pos;
        const to = Math.max(1, from - (ambush ? AMBUSH_PENALTY_STEPS : PENALTY_STEPS));
        s.pos = to; // the penalty move triggers no tile effects
        events.push({ type: 'duelLose', from, to });
      }
      return { state: s, events };
    }
    default: {
      throw new IllegalActionError('unknown action');
    }
  }
}

/**
 * What the server adds for a player who left a duel unfinished: no moves, which
 * every duel judges as a loss. The reward is ignored on a loss.
 */
export const FORFEIT_ACTION: Action = { k: 'duel', moves: [], reward: 'steps' };

function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => sameJson((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/** True when `longer` starts with every action of `shorter` (equal lists count). */
export function startsWith(longer: readonly Action[], shorter: readonly Action[]): boolean {
  return shorter.length <= longer.length && shorter.every((a, i) => sameJson(a, longer[i]));
}

export type ReplayResult =
  | { ok: true; state: GameState; stats: RunStats }
  | { ok: false; error: string; index: number };

/** Replay a whole run from scratch. Used by the server to verify a submitted run. */
export function replayRun(board: DailyBoard, actions: readonly Action[]): ReplayResult {
  if (!Array.isArray(actions)) return { ok: false, error: 'actions must be an array', index: -1 };
  if (actions.length > MAX_ACTIONS) return { ok: false, error: 'too many actions', index: -1 };
  let state = initialState();
  for (let i = 0; i < actions.length; i++) {
    if (state.phase === 'done') return { ok: false, error: 'actions after the finish', index: i };
    try {
      const action = actions[i];
      if (!action || typeof action !== 'object') throw new IllegalActionError('malformed action');
      state = applyAction(board, state, action).state;
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'illegal action', index: i };
    }
  }
  return { ok: true, state, stats: statsOf(state) };
}

/**
 * Where a finished run stood after each of its rolls (the roll and everything it set off).
 * Entry k-1 is the tile after the k-th roll. This is all the "ghost" needs: where the
 * flame was, never the duel taps, so nobody can copy a winning duel from it.
 */
export function turnPath(board: DailyBoard, actions: readonly Action[]): number[] {
  const path: number[] = [];
  let state = initialState();
  let waiting = false;
  for (const action of actions) {
    state = applyAction(board, state, action).state;
    if (action.k === 'roll') waiting = true;
    if (waiting && (state.phase === 'roll' || state.phase === 'done')) {
      path.push(state.pos);
      waiting = false;
    }
  }
  return path;
}

export function statsOf(s: GameState): RunStats {
  return {
    rolls: s.rolls,
    duelsPlayed: s.duelsPlayed,
    duelsWon: s.duelsWon,
    skipped: s.skipped,
    grabs: s.grabs,
    charmsUsed: s.charmsUsed,
  };
}

/**
 * Leaderboard key, lower is better. Rolls decide first (as the rules say), then
 * more duels won, then fewer ghost grabs. Bounded so the three parts never overlap.
 */
export function leaderboardScore(stats: RunStats): number {
  const duels = Math.min(stats.duelsWon, 99);
  const grabs = Math.min(stats.grabs, 99);
  return stats.rolls * 10000 + (99 - duels) * 100 + grabs;
}

/** Text a player pastes into a Reddit comment. */
export function shareText(board: DailyBoard, stats: RunStats): string {
  const duels = `${stats.duelsWon}/${stats.duelsPlayed}`;
  return `Qubro Haunted Board #${board.dayNumber} | ${stats.rolls} Rolls | ${duels} Ghost Duels | ${stats.grabs} Ghost Grabs`;
}
