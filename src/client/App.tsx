import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Board2D } from './Board2D';
import { DuelOverlay } from './DuelOverlay';
import { Celebration } from './Celebration';
import { IdleGhost } from './IdleGhost';
import { Intro } from './Intro';
import { idleLine } from './idleLines';
import { Devour } from './Devour';
import { Dice3D } from './Dice3D';
import { TEST_LAB_ENABLED } from './labFlag';
import { TestLab } from './TestLab';
import { HouseView } from './HouseView';
import { HowToSheet } from './HowToSheet';
import { PartyResult, PartySetup } from './PartySheets';
import { ResultSheet } from './ResultSheet';
import { AmbushIcon, ChestIcon, CubeIcon, DieFace, FriendsIcon, GhostIcon, HelpIcon, LadderIcon, SoundIcon, TrapIcon, WebIcon } from './icons';
import { prefersReducedMotion, promptLogin, readPref, toast, writePref } from './platform';
import { ambience, isMuted, setMuted, sfx, voice } from './sound';
import { useGame, type SettledHandler } from './useGame';
import type { InitResponse } from '../shared/api';
import { duelKindFor, type DuelMove } from '../shared/duel';
import { initialState, replayRun } from '../shared/game';
import { advance, rankParty, seatBoard, seatLabel, seatNames } from '../shared/party';
import type { Action, DuelReward, GameState } from '../shared/types';

/** Decorative whispers under the title. Purely flavour; the real status is in the log and stats. */
const OMENS = [
  'The floorboards remember every step.',
  'Something is breathing behind you.',
  'The candle leans toward the dark.',
  'Cold fingers wait under the slabs.',
  'Do not count the eyes in the walls.',
  'It already knows which way you will run.',
  'The dead keep a score too.',
  'Listen. It is counting your rolls.',
  'A door closed somewhere behind you.',
  'The mist is thicker than it was.',
];

/** A group playing on one device. `runs[i]` is player i's actions so far. */
type Party = { names: string[]; runs: Action[][]; current: number; over: boolean };

export function App({ init }: { init: InitResponse }) {
  const reduce = useMemo(() => prefersReducedMotion(), []);
  const [party, setParty] = useState<Party | null>(null);
  const game = useRef<ReturnType<typeof useGame> | null>(null);

  // Called after each move in friends mode has played out. A turn is one roll and what it sets off.
  const onSettled: SettledHandler = async (st: GameState, acts: Action[]) => {
    const g2 = game.current;
    if (!party || party.over || !g2) return;
    const runs = party.runs.map((r, i) => (i === party.current ? acts : r));
    if (st.phase !== 'roll' && st.phase !== 'done') {
      setParty({ ...party, runs }); // same player: a ghost choice, a chest or a duel is still open
      return;
    }
    const finished = runs.map((r, i) => {
      const x = replayRun(seatBoard(g2.board, i), r);
      return x.ok && x.state.phase === 'done';
    });
    const next = advance(finished, party.current);
    if (next.over) {
      setParty({ ...party, runs, over: true });
      return;
    }
    await new Promise<void>((r) => setTimeout(r, reduce ? 30 : 900)); // let everyone see where the flame ended up
    setParty({ ...party, runs, current: next.current });
    g2.loadRun(runs[next.current] ?? [], next.current);
    g2.announce(`${seatLabel(next.current)}'s turn.`);
  };

  const g = useGame(init, onSettled);
  useEffect(() => {
    game.current = g;
  });
  const { board, state } = g;

  const [lowGfx, setLowGfx] = useState(() => readPref('lowgfx') === '1' || (readPref('lowgfx') === null && reduce));
  const [muted, setMutedState] = useState(isMuted());
  const [showHelp, setShowHelp] = useState(() => readPref('seenhelp') !== '1');
  const [dismissed, setDismissed] = useState<typeof g.result>(null);
  const [showLab, setShowLab] = useState(false);
  const [showParty, setShowParty] = useState(false);
  const primary = useRef<HTMLButtonElement>(null);
  // The opening plays every time the game opens (a tap skips it), except with reduced motion.
  const [showIntro, setShowIntro] = useState(() => !reduce);
  const endIntro = useCallback(() => setShowIntro(false), []);
  const [nudge, setNudge] = useState<number | null>(null); // which line the idle ghost is saying

  // The report opens whenever a new result arrives; closing it remembers which result was dismissed.
  const showResult = g.result !== null && g.result !== dismissed;

  // Keep keyboard focus on the main action as the phase changes.
  useEffect(() => {
    if (!g.busy && !showHelp) primary.current?.focus();
  }, [state.phase, g.busy, showHelp]);

  // When the game is left waiting for a move, a ghost floats up and nags (every 25 s, for 9 s, until the player acts).
  const seatNow = party ? party.current : null;
  const waiting = !g.busy && !showHelp && !showLab && !showParty && !party?.over && !(g.result !== null && showResult) && (state.phase === 'roll' || state.phase === 'ghost' || state.phase === 'treasure');
  useEffect(() => {
    if (!waiting) return;
    let nudges = 0;
    const phaseNow = state.phase;
    let wake: ReturnType<typeof setTimeout> | undefined;
    let hide: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      clearTimeout(wake);
      clearTimeout(hide);
      wake = setTimeout(() => {
        if (document.hidden) return arm();
        const n = nudges++;
        setNudge(n);
        sfx.rise();
        voice.say(idleLine(phaseNow, n));
        hide = setTimeout(() => {
          setNudge(null);
          voice.hush();
          arm();
        }, 9000);
      }, 25000);
    };
    voice.prime();
    const touched = () => {
      setNudge(null);
      voice.hush();
      arm();
    };
    arm();
    const events = ['pointerdown', 'keydown', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, touched, { passive: true }));
    return () => {
      clearTimeout(wake);
      clearTimeout(hide);
      events.forEach((e) => window.removeEventListener(e, touched));
      setNudge(null);
      voice.hush();
    };
  }, [waiting, state.rolls, state.phase, seatNow]);
  const nudgeText = idleLine(state.phase, nudge ?? 0);

  const toggleGfx = () => {
    const next = !lowGfx;
    setLowGfx(next);
    writePref('lowgfx', next ? '1' : '0');
  };
  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
    if (!next) ambience.start(); // a tap just happened, so the browser allows audio now
  };
  const closeHelp = () => {
    writePref('seenhelp', '1');
    setShowHelp(false);
    ambience.start(); // starts the quiet dread bed after the first tap (unless muted)
  };

  // Stop the bed if the game screen goes away.
  useEffect(() => () => ambience.stop(), []);
  const on3dUnavailable = (reason: string) => {
    setLowGfx(true);
    toast(reason);
  };

  const seats = useMemo(
    () =>
      party
        ? party.names.map((name, i) => {
            const r = replayRun(seatBoard(board, i), party.runs[i] ?? []);
            return { name, state: r.ok ? r.state : initialState() };
          })
        : [],
    [party, board],
  );
  const others = party ? seats.flatMap((x, i) => (i === party.current ? [] : [{ pos: x.state.pos, name: x.name, seat: i }])) : [];
  const ghostPos = init.ghost && !party ? (state.rolls === 0 ? 1 : (init.ghost.path[state.rolls - 1] ?? 64)) : null;
  const who = party ? seatLabel(party.current) : '';

  const startParty = (count: number) => {
    const names = seatNames(count);
    g.enterParty();
    setParty({ names, runs: names.map(() => []), current: 0, over: false });
    g.loadRun([]);
    g.announce(`${seatLabel(0)}'s turn.`);
    setShowParty(false);
  };
  const againParty = () => {
    if (!party) return;
    setParty({ ...party, runs: party.names.map(() => []), current: 0, over: false });
    g.loadRun([]);
    g.announce(`${seatLabel(0)}'s turn.`);
  };
  const leaveParty = () => {
    g.exitParty();
    setParty(null);
  };
  const communityLine =
    g.community.escaped > 0
      ? `Today: ${g.community.escaped} escaped · ${g.community.grabs} ghost-hand grabs · ${g.community.duelsPlayed > 0 ? Math.round((100 * g.community.duelsWon) / g.community.duelsPlayed) : 0}% of duels won`
      : null;

  const duelSeed = board.duelSeeds[state.duelsPlayed % board.duelSeeds.length] ?? 0;
  const finished = state.phase === 'done' || (g.result !== null && !g.practice && g.actions.length === 0);
  const pending = state.pending;

  const prompt = (() => {
    if (finished) return { title: 'You made it out!', hint: 'Open your report to share it.' };
    switch (state.phase) {
      case 'ghost':
        return { title: 'A ghost hand reaches for you', hint: `Tile ${pending?.tile} drags you down to ${pending?.to}. Use your charm, or fight to pull free.` };
      case 'treasure':
        return { title: 'A treasure chest!', hint: 'Risk a ghost duel for a prize, or walk on.' };
      case 'duel':
        return { title: { chest: 'The chest is guarded', ambush: 'Ghost ambush!', ghost: 'A ghost hand holds you', web: 'Caught in the web', trap: 'Bone trap!' }[pending?.source ?? 'chest'], hint: 'Get ready.' };
      default:
        return { title: `${party ? `${who}: ` : ''}Roll #${state.rolls + 1}`, hint: `You are on tile ${state.pos}. Par is ${board.par}.${state.webbed ? ' Webbed: this roll is halved.' : ''}` };
    }
  })();

  const timeUp = state.rolls >= board.dice.length && state.phase === 'roll';

  return (
    <main className="app">
      {showIntro && <Intro board={board} onDone={endIntro} />}
      <header className="topbar">
        <div className="brand">
          <small>QUBRO</small>
          <h1>Haunted Board</h1>
        </div>
        <div className="chips">
          <span className="chip">{`Day #${board.dayNumber}`}</span>
          <span className="note">Same board for everyone &middot; resets 00:00 UTC</span>
          {TEST_LAB_ENABLED && (
            <button className="btn btn-sm btn-teal" onClick={() => setShowLab(true)} disabled={g.busy}>
              Test Lab
            </button>
          )}
          {!party && (
            <button className="btn btn-sm" onClick={() => setShowParty(true)} disabled={g.busy} title="2 to 5 players take turns on this device">
              <FriendsIcon /> <span>Friends</span>
            </button>
          )}
          <button className="btn btn-icon" onClick={() => setShowHelp(true)} aria-label="How to play">
            <HelpIcon />
          </button>
          <button className="btn btn-sm" onClick={toggleGfx} aria-pressed={lowGfx} title="Turn the 3D view off for speed">
            <CubeIcon /> <span>{lowGfx ? 'Low-GFX on' : 'Low-GFX'}</span>
          </button>
          <button className="btn btn-icon" onClick={toggleSound} aria-label={muted ? 'Unmute sound' : 'Mute sound'} aria-pressed={muted}>
            <SoundIcon muted={muted} />
          </button>
        </div>
      </header>

      {communityLine && <p className="note community">{communityLine}</p>}
      {party && !party.over && (
        <div className="partybar" role="status">
          <span className="chips">
            {seats.map((x, i) => (
              <span key={x.name} className={`chip seat-${i}${i === party.current ? ' now' : ''}`} aria-current={i === party.current ? 'true' : undefined}>
                <span className="swatch" aria-hidden="true">{i + 1}</span>
                {` ${x.name} · ${x.state.phase === 'done' ? 'out' : `tile ${i === party.current ? g.displayPos : x.state.pos}`}`}
              </span>
            ))}
          </span>
          <button className="btn btn-sm" onClick={leaveParty} disabled={g.busy}>
            Leave friends mode
          </button>
        </div>
      )}
      {!init.isToday && <p className="banner">You are playing an older board. It stays playable, but it does not change your streak.</p>}
      {!init.username && (
        <p className="banner">
          You can play, but you are not logged in, so runs are not ranked or saved.{' '}
          <button className="btn btn-sm" onClick={promptLogin}>
            Log in
          </button>
        </p>
      )}

      <div className="stage">
        <section className={`panel haunted${g.effect && (g.effect.kind === 'ghost' || g.effect.kind === 'lose') && !reduce ? ' shake-board' : ''}`} key={`board-${g.effect?.kind === 'ghost' || g.effect?.kind === 'lose' ? g.effect.id : 0}`} aria-label="Board">
          <div className="eyes a" aria-hidden="true"><i /><i /></div>
          <div className="eyes b" aria-hidden="true"><i /><i /></div>
          <div className="eyes c" aria-hidden="true"><i /><i /></div>
          <h2>THE BOARD &middot; TILES 1 TO 64</h2>
          <p className="omen" aria-hidden="true">{OMENS[(g.displayPos * 5 + board.dayNumber) % OMENS.length]}</p>
          <Board2D board={board} pos={g.displayPos} state={state} push={g.push} others={others} ghostPos={ghostPos} mainSeat={party ? party.current : null} />
          {init.ghost && !party && <p className="note ghostline">{`A pale flame races you: the ghost of u/${init.ghost.name}, who escaped in ${init.ghost.rolls} rolls.`}</p>}
          <div className="legend" style={{ marginTop: 10 }}>
            <span>
              <LadderIcon /> Ladder up
            </span>
            <span>
              <GhostIcon /> Ghost hand pulls you down
            </span>
            <span>
              <ChestIcon /> Treasure duel
            </span>
            <span>
              <WebIcon /> Cobweb halves a roll
            </span>
            <span>
              <TrapIcon /> Bone trap
            </span>
            <span>
              <AmbushIcon /> Ghost ambush
            </span>
          </div>
        </section>

        <div className="controls">
          <div className="hall">
            {lowGfx ? (
              <div className="house" role="img" aria-label="3D view is off (Low-GFX mode)">
                <div className="house-fallback">{`Low-GFX mode: 3D is off. You are on tile ${g.displayPos} of 64.`}</div>
              </div>
            ) : (
              <HouseView board={board} pos={g.displayPos} effect={g.effect} reduceMotion={reduce} onUnavailable={on3dUnavailable} />
            )}
            {g.devour && <Devour key={g.devour.id} scene={g.devour} />}
            {nudge !== null && waiting && !g.devour && <IdleGhost text={nudgeText} seat={party ? party.current : null} />}
          </div>

          <section className="panel controls" aria-label="Your turn">
            <div className="dierow">
              <div className={`${g.rolling ? 'die rolling' : 'die'}${party ? ` tinted seat-${party.current}` : ''}`} aria-hidden="true">
                <DieFace value={g.die} />
              </div>
              <div className="prompt">
                <strong>{prompt.title}</strong>
                <span>{prompt.hint}</span>
              </div>
            </div>

            <div className="actions">
              {state.phase === 'roll' && !finished && (
                <button ref={primary} className="btn btn-primary" disabled={g.busy || timeUp} onClick={() => void g.act({ k: 'roll' })}>
                  {timeUp ? 'Out of dice' : 'Roll the dice'}
                </button>
              )}
              {state.phase === 'ghost' && (
                <>
                  <button ref={primary} className="btn btn-teal" disabled={g.busy} onClick={() => void g.act({ k: 'ghost', useCharm: true })}>
                    Use charm
                  </button>
                  <button className="btn btn-coral" disabled={g.busy} onClick={() => void g.act({ k: 'ghost', useCharm: false })}>
                    Fight the hand
                  </button>
                </>
              )}
              {state.phase === 'treasure' && (
                <>
                  <button ref={primary} className="btn btn-teal" disabled={g.busy} onClick={() => void g.act({ k: 'treasure', accept: true })}>
                    Risk a duel
                  </button>
                  <button className="btn" disabled={g.busy} onClick={() => void g.act({ k: 'treasure', accept: false })}>
                    Skip the chest
                  </button>
                </>
              )}
              {g.result && (
                <button ref={finished ? primary : undefined} className="btn btn-primary" onClick={() => setDismissed(null)}>
                  Open my report
                </button>
              )}
            </div>

            <div className="stats">
              <div className="stat">
                <small>Rolls</small>
                <b>{state.rolls}</b>
              </div>
              <div className="stat">
                <small>Charms</small>
                <b>{`x${state.charms}`}</b>
              </div>
              <div className="stat">
                <small>Duels won</small>
                <b>{`${state.duelsWon}/${state.duelsPlayed}`}</b>
              </div>
              <div className="stat">
                <small>Ghost grabs</small>
                <b>{state.grabs}</b>
              </div>
            </div>

            <ul className="log" aria-live="polite" aria-label="What just happened">
              {g.log.map((line, i) => (
                <li key={`${i}-${line}`}>{line}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {g.effect && !reduce && <div key={g.effect.id} className={`fx fx-${g.effect.kind}`} aria-hidden="true" />}
      {showParty && <PartySetup onStart={startParty} onClose={() => setShowParty(false)} />}
      {party?.over && <PartyResult dayNumber={board.dayNumber} ranked={rankParty(seats)} onAgain={againParty} onLeave={leaveParty} />}
      {showHelp && <HowToSheet onClose={closeHelp} />}
      {showLab && <TestLab board={board} onClose={() => setShowLab(false)} onPractice={g.startPractice} onShove={(d) => void g.previewShove(d)} />}

      {g.diceThrow && <Dice3D key={g.diceThrow.id} roll={g.diceThrow} seat={party ? party.current : null} />}

      {state.phase === 'duel' && !g.busy && !showLab && !party?.over && (
        <DuelOverlay
          key={state.duelsPlayed}
          kind={duelKindFor(pending?.source ?? 'chest', board.seed, state.guardDuels)}
          seed={duelSeed}
          source={pending?.source ?? 'chest'}
          onFinish={(moves: DuelMove[], reward: DuelReward) => void g.act({ k: 'duel', moves, reward })}
        />
      )}

      {g.cheer && <Celebration key={g.cheer.id} title={party ? `${seatLabel(party.current).toUpperCase()} ESCAPED!` : 'YOU ESCAPED!'} seat={party ? party.current : null} reduceMotion={reduce} />}

      {g.result && showResult && !showHelp && !showLab && !g.busy && !party && (
        <ResultSheet
          board={board}
          username={init.username}
          result={g.result}
          leaderboard={g.leaderboard}
          totalPlayers={g.totalPlayers}
          streak={g.streak}
          saveError={g.saveError}
          secondsToNext={init.secondsToNext}
          isToday={init.isToday}
          onRetry={g.retrySave}
          onPractice={g.startPractice}
          onClose={() => setDismissed(g.result)}
        />
      )}
    </main>
  );
}
