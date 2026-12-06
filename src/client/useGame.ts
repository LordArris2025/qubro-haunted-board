import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { completeRun, saveProgress, startDuel } from './api';
import { prefersReducedMotion, toast } from './platform';
import { ambience, sfx } from './sound';
import { applyAction, initialState, replayRun, shareText, statsOf } from '../shared/game';
import type { CompleteResponse, InitResponse, LeaderboardRow, Streak } from '../shared/api';
import type { Action, GameEvent, GameState } from '../shared/types';
import type { SceneEffect } from './scene3d';
import type { DiceThrow } from './Dice3D';
import type { DevourScene } from './Devour';
import { seatBoard } from '../shared/party';
import type { CheerScene } from './Celebration';
import type { PushScene } from './Pusher';

export type ResultView = {
  stats: ReturnType<typeof statsOf>;
  rank: number | null;
  shareText: string;
  /** True for a practice run: shown, but never sent to the leaderboard. */
  practice: boolean;
  /** True when the server wrote this run to the leaderboard just now. */
  scored: boolean;
};

export type EffectPing = { id: number; kind: SceneEffect };

function describe(e: GameEvent): string | null {
  switch (e.type) {
    case 'roll':
      return e.halvedFrom ? `Webbed! Your ${e.halvedFrom} became ${e.die}: tile ${e.from} to ${e.to}.` : `Rolled a ${e.die}: tile ${e.from} to ${e.to}.`;
    case 'web':
      return 'The web clings to you. Your next roll is halved.';
    case 'trap':
      return `Bone trap! It snaps you from ${e.from} back to ${e.to}.`;
    case 'ambush':
      return `Ghost ambush on tile ${e.tile}. Fight!`;
    case 'hazard':
      return e.source === 'ghost' ? `A ghost hand grabs your ankle on tile ${e.tile}. Pull free!` : e.source === 'web' ? `Cobwebs on tile ${e.tile}. Cut yourself loose!` : `Bone trap on tile ${e.tile}. Find the key!`;
    case 'escape':
      return e.source === 'ghost' ? `You broke free of the hand on ${e.tile}.` : e.source === 'web' ? 'You cut through the web.' : 'You opened the bone trap.';
    case 'ladder':
      return `Ladder! Up from ${e.from} to ${e.to}.`;
    case 'ghostGrab':
      return `A ghost hand dragged you from ${e.from} down to ${e.to}.`;
    case 'ghostBlocked':
      return `Charm used. The ghost hand on ${e.tile} missed you.`;
    case 'ghostChoice':
      return `A ghost hand waits on tile ${e.tile}. Use your charm?`;
    case 'treasure':
      return `Treasure chest on tile ${e.tile}. Risk a duel, or skip it.`;
    case 'skip':
      return `Skipped the chest on tile ${e.tile}.`;
    case 'duelStart':
      return 'The chest is guarded. Duel!';
    case 'duelWin':
      if (e.reward === null) return 'Ambush beaten: you hold your ground.';
      return e.reward === 'charm' ? 'Duel won: you took a ghost-proof charm.' : 'Duel won: you took 2 free steps.';
    case 'bonusSteps':
      return `Bonus steps: ${e.from} to ${e.to}.`;
    case 'duelLose':
      return `Duel lost. Dragged back: ${e.from} to ${e.to}.`;
    case 'finish':
      return `You escaped the board in ${e.rolls} rolls!`;
    default:
      return null;
  }
}

/** Called after each move of a friends-mode game has fully played out; the group decides whose turn is next. */
export type SettledHandler = (state: GameState, actions: Action[]) => Promise<void>;

export function useGame(init: InitResponse, onSettled?: SettledHandler) {
  const { board } = init;
  const reduce = useMemo(() => prefersReducedMotion(), []);

  // Resume a saved run by replaying it through the same rule engine (no animation).
  const restored = useMemo(() => {
    const r = replayRun(board, init.savedActions);
    return r.ok && r.state.phase !== 'done' ? { state: r.state, actions: init.savedActions } : { state: initialState(), actions: [] as Action[] };
  }, [board, init.savedActions]);

  const [state, setState] = useState<GameState>(restored.state);
  const [actions, setActions] = useState<Action[]>(restored.actions);
  const [displayPos, setDisplayPos] = useState<number>(restored.state.pos);
  const [die, setDie] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);
  const [diceThrow, setDiceThrow] = useState<DiceThrow | null>(null);
  const [devour, setDevour] = useState<DevourScene | null>(null);
  const [seat, setSeat] = useState(0); // Friends mode: which player's dice sequence is in use
  const [cheer, setCheer] = useState<CheerScene | null>(null);
  const [push, setPush] = useState<PushScene | null>(null);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>(
    init.forfeited
      ? ['You left a duel unfinished. It counts as lost.', 'Welcome back. Your run was restored.']
      : restored.actions.length
        ? ['Welcome back. Your run was restored.']
        : ['Roll the dice to enter the board.'],
  );
  const [effect, setEffect] = useState<EffectPing | null>(null);
  const [practice, setPractice] = useState(false);
  const [result, setResult] = useState<ResultView | null>(
    init.finished ? { stats: init.finished.stats, rank: init.finished.rank, shareText: init.finished.shareText, practice: false, scored: false } : null,
  );
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>(init.leaderboard);
  const [totalPlayers, setTotalPlayers] = useState(init.totalPlayers);
  const [streak, setStreak] = useState<Streak | null>(init.streak);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [community, setCommunity] = useState(init.community);

  // Friends mode: the group plays on this device and nothing is sent to the server.
  // The solo run on screen is set aside and put back when the group leaves.
  const partyRef = useRef(false);
  const settledRef = useRef<SettledHandler | null>(null);
  const solo = useRef<{ state: GameState; actions: Action[]; practice: boolean; result: ResultView | null; displayPos: number } | null>(null);
  useEffect(() => {
    settledRef.current = onSettled ?? null;
  });

  const alive = useRef(true);
  const busyRef = useRef(false);
  const pingId = useRef(0);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const wait = useCallback((ms: number) => new Promise<void>((r) => setTimeout(r, reduce ? Math.min(ms, 30) : ms)), [reduce]);
  const ping = useCallback((kind: SceneEffect) => setEffect({ id: ++pingId.current, kind }), []);
  const say = useCallback((line: string | null) => {
    if (line) setLog((prev) => [line, ...prev].slice(0, 5));
  }, []);

  /** A ghost shoves the flame straight to its new tile: up a ladder, or back down. */
  const shove = useCallback(
    async (from: number, to: number) => {
      if (!reduce) setPush({ id: ++pingId.current, from, to });
      sfx.shove(to > from);
      await wait(550);
      setDisplayPos(to);
      await wait(1450);
      setPush(null);
    },
    [reduce, wait],
  );

  /** The ghost bites first, then shoves the player back across the board. */
  const devourBack = useCallback(
    async (cause: DevourScene['cause'], from: number, to: number) => {
      if (!reduce) setDevour({ id: ++pingId.current, cause, tile: from, to });
      sfx.devour();
      await wait(1900);
      setDevour(null);
      if (to < from) await shove(from, to);
    },
    [reduce, shove, wait],
  );

  const animate = useCallback(
    async (events: GameEvent[]) => {
      for (const e of events) {
        if (!alive.current) return;
        if (e.type !== 'roll') say(describe(e)); // a roll is announced only after the die lands
        switch (e.type) {
          case 'roll': {
            setDie(null); // the number is a secret until the die lands
            setRolling(true);
            if (!reduce) setDiceThrow({ id: ++pingId.current, value: e.die, halvedFrom: e.halvedFrom });
            sfx.roll();
            await wait(2100);
            setDiceThrow(null);
            setDie(e.die);
            say(describe(e));
            setRolling(false);
            for (let t = e.from + 1; t <= e.to; t++) {
              setDisplayPos(t);
              sfx.step();
              await wait(130);
            }
            break;
          }
          case 'ladder':
            ping('ladder');
            sfx.ladder();
            await shove(e.from, e.to);
            break;
          case 'ghostGrab':
            ping('ghost');
            await devourBack('ghost', e.from, e.to);
            break;
          case 'ghostBlocked':
            ping('blocked');
            sfx.blocked();
            await wait(450);
            break;
          case 'treasure':
            ping('treasure');
            sfx.treasure();
            await wait(250);
            break;
          case 'web':
            ping('lose');
            sfx.web();
            await devourBack('web', 0, 0);
            break;
          case 'trap':
            ping('ghost');
            sfx.trap();
            await devourBack('trap', e.from, e.to);
            break;
          case 'hazard':
            ping(e.source === 'ghost' ? 'ghost' : 'lose');
            if (e.source === 'ghost') sfx.ghost();
            else if (e.source === 'web') sfx.web();
            else sfx.trap();
            await wait(900);
            break;
          case 'escape':
            ping('win');
            break;
          case 'ambush':
            ping('ghost');
            sfx.ghost();
            await wait(900);
            break;
          case 'bonusSteps':
            for (let t = e.from + 1; t <= e.to; t++) {
              setDisplayPos(t);
              sfx.step();
              await wait(130);
            }
            break;
          case 'duelWin':
            ping('win');
            sfx.win();
            break;
          case 'duelLose':
            ping('lose');
            await devourBack('duel', e.from, e.to);
            break;
          case 'finish':
            ping('win');
            sfx.finish();
            // The escape party: fireworks, paper scraps and a dancing ghost.
            setCheer({ id: ++pingId.current });
            if (!reduce) sfx.cheer();
            if (reduce) {
              // Reduced motion: a still picture for a moment, without holding up the game.
              setTimeout(() => {
                if (alive.current) setCheer(null);
              }, 2500);
            } else {
              await wait(4200);
              setCheer(null);
            }
            break;
          default:
            break;
        }
      }
    },
    [devourBack, ping, reduce, say, shove, wait],
  );

  const finish = useCallback(
    async (finalActions: Action[], finalState: GameState, isPractice: boolean) => {
      const stats = statsOf(finalState);
      const localCard = shareText(board, stats);
      if (isPractice) {
        setResult({ stats, rank: null, shareText: localCard, practice: true, scored: false });
        return;
      }
      try {
        const res: CompleteResponse = await completeRun({ date: board.date, actions: finalActions });
        if (!alive.current) return;
        setResult({ stats: res.finished.stats, rank: res.finished.rank, shareText: res.finished.shareText, practice: false, scored: res.scored });
        setLeaderboard(res.leaderboard);
        setTotalPlayers(res.totalPlayers);
        setCommunity(res.community);
        if (res.streak) setStreak(res.streak);
        setSaveError(null);
      } catch (e) {
        if (!alive.current) return;
        // Show the verified-by-you result anyway and let the player retry saving.
        setResult({ stats, rank: null, shareText: localCard, practice: false, scored: false });
        setSaveError(e instanceof Error ? e.message : 'Could not save the result');
      }
    },
    [board],
  );

  const act = useCallback(
    async (action: Action) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      ambience.start(); // any tap counts as the user gesture browsers need; no-op when muted or already running
      try {
        const { state: next, events } = applyAction(seatBoard(board, seat), state, action);
        const nextActions = [...actions, action];
        setActions(nextActions);
        await animate(events);
        if (!alive.current) return;
        setState(next);
        setDisplayPos(next.pos);
        if (partyRef.current) {
          await settledRef.current?.(next, nextActions);
        } else if (next.phase === 'done') {
          await finish(nextActions, next, practice);
        } else if (!practice && init.username) {
          if (next.phase === 'duel') {
            // Tell the server the duel is about to open: leaving it unfinished counts as lost.
            // The duel opens only after this call ends. If it fails or times out the duel still opens.
            await startDuel({ date: board.date, actions: nextActions }).catch(() => undefined);
          } else {
            saveProgress({ date: board.date, actions: nextActions }).catch(() => undefined);
          }
        }
      } catch (e) {
        console.error('action failed', e);
        toast('Something went wrong with that move.');
      } finally {
        busyRef.current = false;
        if (alive.current) setBusy(false);
      }
    },
    [actions, animate, board, finish, init.username, practice, seat, state],
  );

  /** Friends mode: set the solo run aside. */
  const enterParty = useCallback(() => {
    solo.current = { state, actions, practice, result, displayPos };
    partyRef.current = true;
  }, [actions, displayPos, practice, result, state]);

  /** Friends mode: put the solo run back exactly as it was. */
  const exitParty = useCallback(() => {
    const saved = solo.current;
    partyRef.current = false;
    solo.current = null;
    if (!saved) return;
    setState(saved.state);
    setActions(saved.actions);
    setPractice(saved.practice);
    setResult(saved.result);
    setDisplayPos(saved.displayPos);
    setDie(null);
    setSaveError(null);
    setSeat(0);
    setLog(['Back to your own run.']);
  }, []);

  /** Friends mode: show one player's run from the start of their turn. */
  const loadRun = useCallback(
    (acts: Action[], forSeat = 0) => {
      const r = replayRun(seatBoard(board, forSeat), acts);
      if (!r.ok) return;
      setSeat(forSeat);
      setState(r.state);
      setActions(acts);
      setDisplayPos(r.state.pos);
      setDie(null);
      setResult(null);
      setPractice(true); // never sent to the server
      setSaveError(null);
    },
    [board],
  );

  /** Test Lab only: show a shove on the board without touching the run. */
  const previewShove = useCallback(
    async (direction: 'up' | 'down') => {
      const jump = direction === 'up' ? board.ladders[0] : board.ghosts[board.ghosts.length - 1];
      if (!jump || busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setDisplayPos(jump.from);
      await wait(500);
      await shove(jump.from, jump.to);
      await wait(500);
      setDisplayPos(state.pos);
      busyRef.current = false;
      setBusy(false);
    },
    [board, shove, state.pos, wait],
  );

  const retrySave = useCallback(() => {
    if (state.phase === 'done') void finish(actions, state, false);
  }, [actions, finish, state]);

  const startPractice = useCallback(() => {
    setPractice(true);
    setResult(null);
    setState(initialState());
    setActions([]);
    setDisplayPos(1);
    setDie(null);
    setLog(['Practice run. Only your first finish of the day is ranked.']);
    setSaveError(null);
  }, []);

  return { board, community, enterParty, exitParty, loadRun, announce: say, state, actions, displayPos, die, rolling, diceThrow, devour, cheer, push, previewShove, busy, log, effect, practice, result, leaderboard, totalPlayers, streak, saveError, act, retrySave, startPractice };
}
