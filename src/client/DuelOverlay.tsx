import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import {
  CANDLES, CANDLE_SHOW_END_MS, DUEL_LIMIT_MS, HANDS, SHOOT, SKULLS, SKULL_SHOW_END_MS, THREADS, WHEEL,
  candleLitAt, candlePattern, judgeDuel, shootPattern, skullPattern, skullPositions, threadPattern, wheelAngle, wheelHit, wheelPattern,
  type DuelKind, type DuelMove, type DuelSource,
} from '../shared/duel';
import { AMBUSH_PENALTY_STEPS, PENALTY_STEPS } from '../shared/game';
import { TRAP_FALL } from '../shared/dailyGenerator';
import type { DuelReward } from '../shared/types';
import { GhostFace, GhostIcon } from './icons';
import { sfx } from './sound';

type Props = {
  kind: DuelKind;
  seed: number;
  source: DuelSource;
  /** Shown by the Test Lab so testers can refer to a duel by number. */
  label?: string;
  onFinish: (moves: DuelMove[], reward: DuelReward) => void;
};

type Phase = 'ready' | 'running' | 'won' | 'lost';

const INFO: Record<DuelKind, { title: string; how: string }> = {
  shoot: { title: 'Graveyard Shoot', how: `Ghosts rise from the graves. Tap a ghost to shoot it. Banish ${SHOOT.need} of ${SHOOT.ghosts} with ${SHOOT.bullets} silver bullets.` },
  wheel: { title: 'Wheel of Souls', how: `A ghost is chained to a spinning wheel. Throw when it is at the bottom, by the red mark. Land ${WHEEL.need} of ${WHEEL.knives} silver knives.` },
  candles: { title: 'S\u00e9ance Candles', how: `The spirit lights ${CANDLES.length} flames in order. Watch, then light the same candles in the same order.` },
  hands: { title: 'Grave Grip', how: `A dead hand has your ankle. Pull free: tap LEFT and RIGHT in turn, ${HANDS.need} pulls before the time runs out.` },
  threads: { title: 'Cut the Web', how: `Cut the ${THREADS.knots} knots in number order, 1 to ${THREADS.knots}. One slip is forgiven, the second wakes the spider.` },
  skulls: { title: 'Skull Shuffle', how: 'One skull hides the key to the trap. Watch it while the skulls trade places, then pick it. One guess.' },
};

const KICKER: Record<DuelSource, string> = { chest: 'THE CHEST IS GUARDED', ambush: 'GHOST AMBUSH', ghost: 'A GHOST HAND HOLDS YOU', web: 'CAUGHT IN THE WEB', trap: 'BONE TRAP' };

/** What is at risk, in words, for each thing that can start a duel. */
function stakes(source: DuelSource): { win: string; lose: string; lost: string; won: string } {
  switch (source) {
    case 'ambush':
      return { win: 'Hold your ground.', lose: `Dragged back ${AMBUSH_PENALTY_STEPS} tiles.`, lost: `Cold hands drag you back ${AMBUSH_PENALTY_STEPS} tiles.`, won: 'The ambush fades into the mist. You hold your ground.' };
    case 'ghost':
      return { win: 'Stay where you are.', lose: 'The hand drags you down.', lost: 'The hand drags you down into the dark.', won: 'You tear your ankle free.' };
    case 'web':
      return { win: 'Your next roll stays whole.', lose: 'Your next roll is halved.', lost: 'The web clings to you. Your next roll is halved.', won: 'The web falls away in pieces.' };
    case 'trap':
      return { win: 'The jaws let you go.', lose: `Fall back ${TRAP_FALL} tiles.`, lost: `The jaws snap shut. You fall back ${TRAP_FALL} tiles.`, won: 'The key turns and the jaws let you go.' };
    default:
      return { win: 'A ghost-proof charm or 2 free steps.', lose: `Dragged back ${PENALTY_STEPS} tiles.`, lost: `Cold hands drag you back ${PENALTY_STEPS} tiles.`, won: '' };
  }
}

/** Fires on press (fast for touch and mouse); `click` with detail 0 covers the keyboard. */
function PressButton({ onPress, ...rest }: ComponentProps<'button'> & { onPress: () => void }) {
  return (
    <button
      type="button"
      {...rest}
      onPointerDown={(e) => {
        if (e.button === 0) onPress();
      }}
      onClick={(e) => {
        if (e.detail === 0) onPress();
      }}
    />
  );
}

export function DuelOverlay({ kind, seed, source, label, onFinish }: Props) {
  const [phase, setPhase] = useState<Phase>('ready');
  const [now, setNow] = useState(0);
  const [moves, setMoves] = useState<DuelMove[]>([]);
  const movesRef = useRef<DuelMove[]>([]);
  const startAt = useRef(0);
  const endTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const info = INFO[kind];
  const limit = DUEL_LIMIT_MS[kind];
  const risk = stakes(source);

  useEffect(() => {
    primary.current?.focus();
  }, [phase]);

  const end = useCallback(() => {
    const win = judgeDuel(kind, seed, movesRef.current).win;
    if (win) sfx.win();
    else sfx.lose();
    setPhase(win ? 'won' : 'lost');
  }, [kind, seed]);

  useEffect(
    () => () => {
      if (endTimer.current) clearTimeout(endTimer.current);
    },
    [],
  );

  // The duel clock. It lives in an effect so it is cleaned up with the phase.
  useEffect(() => {
    if (phase !== 'running') return;
    startAt.current = performance.now();
    let id = 0;
    let lit: number | null = null;
    const ghosts = kind === 'shoot' ? shootPattern(seed) : [];
    const order = kind === 'candles' ? candlePattern(seed) : [];
    let risen = 0;
    let swapped = 0;
    sfx.heartbeat();
    const beat = setInterval(() => sfx.heartbeat(), 900);
    const loop = () => {
      const t = performance.now() - startAt.current;
      setNow(Math.min(t, limit));
      const next = ghosts[risen];
      if (next && t >= next.from) {
        risen++;
        sfx.rise();
      }
      const c = kind === 'candles' ? candleLitAt(order, t) : null;
      if (c !== lit) {
        lit = c;
        if (c !== null) sfx.candle(c);
      }
      if (kind === 'skulls' && swapped < SKULLS.swaps && t >= SKULLS.leadMs + swapped * SKULLS.swapMs) {
        swapped++;
        sfx.shuffle();
      }
      if (t >= limit) {
        end();
        return;
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(id);
      clearInterval(beat);
    };
  }, [phase, kind, seed, limit, end]);

  const move = (at?: number) => {
    if (phase !== 'running') return;
    const t = Math.min(limit, Math.round(performance.now() - startAt.current));
    const before = judgeDuel(kind, seed, movesRef.current);
    if (before.done) return;
    const m: DuelMove = at === undefined ? { t } : { t, at };
    const nextMoves = [...movesRef.current, m];
    const after = judgeDuel(kind, seed, nextMoves);
    if (after.used === before.used) return; // reloading, or the candles are still showing
    movesRef.current = nextMoves;
    setMoves(nextMoves);
    if (kind === 'candles') {
      if (after.hits > before.hits) sfx.candle(at ?? 0);
    } else if (kind === 'hands') {
      sfx.pull();
    } else if (kind === 'threads') {
      if (after.hits > before.hits) sfx.snip();
      else sfx.web();
    } else if (kind === 'skulls') {
      sfx.tap();
    } else {
      if (kind === 'shoot') sfx.shot();
      else sfx.knife();
      if (after.hits > before.hits) sfx.banish();
    }
    if (after.done) endTimer.current = setTimeout(end, kind === 'wheel' ? 1100 : 550);
  };

  const v = judgeDuel(kind, seed, moves);
  const left = Math.max(0, (limit - now) / 1000);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="duel-title">
      <div className={`sheet duel duel-${kind}`}>
        <p className="duel-kicker">{`${label ? `${label} \u00b7 ` : ''}${KICKER[source]}`}</p>
        <h2 id="duel-title">{phase === 'won' ? (source === 'chest' || source === 'ambush' ? 'The spirit is banished!' : 'You are free!') : phase === 'lost' ? 'The dead laugh at you' : info.title}</h2>

        {phase === 'ready' && (
          <>
            <div className="duel-emblem" aria-hidden="true">
              <GhostFace />
            </div>
            <p>{info.how}</p>
            <div className="pair">
              <div className="win">
                <b>WIN</b>
                {risk.win}
              </div>
              <div className="lose">
                <b>LOSE</b>{risk.lose}
              </div>
            </div>
            <button ref={primary} className="btn btn-primary tapbtn" onClick={() => setPhase('running')}>
              Begin the duel
            </button>
          </>
        )}

        {phase === 'running' && (
          <>
            {kind === 'shoot' && <Graves seed={seed} now={now} banished={v.banished} onShoot={move} />}
            {kind === 'wheel' && <Wheel seed={seed} now={now} moves={moves} />}
            {kind === 'candles' && <Candles seed={seed} now={now} moves={moves} hits={v.hits} onPick={move} />}

            {kind === 'hands' && <Hands moves={moves} hits={v.hits} onPull={move} />}
            {kind === 'threads' && <Threads seed={seed} hits={v.hits} slips={moves.length - v.hits} onCut={move} />}
            {kind === 'skulls' && <Skulls seed={seed} now={now} onPick={move} />}

            <div className="timer" aria-hidden="true">
              <i style={{ width: `${(left / (limit / 1000)) * 100}%` }} />
            </div>
            <p className="duel-score" aria-live="polite">
              {kind === 'shoot' && `Banished ${v.hits}/${v.need} \u00b7 Bullets ${SHOOT.bullets - v.used}`}
              {kind === 'wheel' && `Hits ${v.hits}/${v.need} \u00b7 Knives ${WHEEL.knives - v.used}`}
              {kind === 'candles' && (now < CANDLE_SHOW_END_MS ? 'Watch the flames...' : `Your turn: ${v.hits}/${v.need}`)}
              {kind === 'hands' && `Pulls ${v.hits}/${v.need}`}
              {kind === 'threads' && `Cut ${v.hits}/${v.need} \u00b7 Slips left ${THREADS.lives - (moves.length - v.hits)}`}
              {kind === 'skulls' && (now < SKULL_SHOW_END_MS ? 'Follow the key...' : 'Which skull has the key?')}
            </p>
            {kind === 'wheel' && (
              <PressButton ref={primary} className="btn btn-primary tapbtn" onPress={() => move()}>
                Throw the knife
              </PressButton>
            )}
          </>
        )}

        {(phase === 'won' || phase === 'lost') && kind === 'wheel' && <Wheel seed={seed} now={now} moves={moves} />}
        {(phase === 'won' || phase === 'lost') && kind === 'skulls' && <Skulls seed={seed} now={limit} reveal picked={moves[0]?.at} />}

        {phase === 'won' &&
          (source !== 'chest' ? (
            <>
              <p>{risk.won}</p>
              <button ref={primary} className="btn btn-teal" onClick={() => onFinish(moves, 'charm')}>
                Walk on
              </button>
            </>
          ) : (
            <>
              <p>Choose your prize:</p>
              <div className="actions">
                <button ref={primary} className="btn btn-teal" onClick={() => onFinish(moves, 'charm')}>
                  Ghost-proof charm
                </button>
                <button className="btn btn-teal" onClick={() => onFinish(moves, 'steps')}>
                  +2 free steps
                </button>
              </div>
            </>
          ))}

        {phase === 'lost' && (
          <>
            <p>{risk.lost}</p>
            <button ref={primary} className="btn btn-coral" onClick={() => onFinish(moves, 'charm')}>
              Continue
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Graves({ seed, now, banished, onShoot }: { seed: number; now: number; banished: number[]; onShoot: (grave: number) => void }) {
  const ghosts = shootPattern(seed);
  return (
    <div className="graves">
      {Array.from({ length: SHOOT.graves }, (_, grave) => {
        const i = ghosts.findIndex((g) => g.grave === grave && now >= g.from && now <= g.to);
        const up = i >= 0;
        const dead = up && banished.includes(i);
        return (
          <PressButton key={grave} className={`grave${up ? ' up' : ''}${dead ? ' dead' : ''}`} aria-label={`Grave ${grave + 1}${up && !dead ? ', ghost' : ''}`} onPress={() => onShoot(grave)}>
            <span className="stone" aria-hidden="true">RIP</span>
            {up && (
              <span className="spook" aria-hidden="true">
                <GhostFace />
              </span>
            )}
          </PressButton>
        );
      })}
    </div>
  );
}

function Knife() {
  return (
    <svg viewBox="0 0 20 74">
      <path d="M10 0C15 12 15.5 26 13.5 40h-7C4.5 26 5 12 10 0z" fill="#dfe7ee" stroke="#1a1d22" />
      <path d="M10 3v36" stroke="#8d99a4" strokeWidth="1.2" />
      <rect x="2" y="40" width="16" height="5" rx="2" fill="#c79a58" stroke="#1a0f08" />
      <rect x="6.5" y="45" width="7" height="24" rx="2" fill="#4a2c17" stroke="#120904" />
      <path d="M6.5 51h7M6.5 57h7M6.5 63h7" stroke="#a97a45" />
      <circle cx="10" cy="70" r="3.5" fill="#c79a58" stroke="#1a0f08" />
    </svg>
  );
}

/** Every thrown knife stays stuck where it landed and turns with the wheel. */
function Wheel({ seed, now, moves }: { seed: number; now: number; moves: DuelMove[] }) {
  const p = wheelPattern(seed);
  const stuck = moves.map((m) => ({ t: m.t, angle: wheelAngle(p, m.t), hit: wheelHit(p, m.t) }));
  const last = stuck[stuck.length - 1];
  const impact = last !== undefined && now - last.t < 320;
  return (
    <div className={`wheel-stage${impact ? (last.hit ? ' struck' : ' thunk') : ''}`} aria-hidden="true">
      <div className="wheel" style={{ transform: `rotate(${wheelAngle(p, now)}deg)` }}>
        <span className={`wheel-ghost${stuck.some((k) => k.hit) ? ' hit' : ''}`}>
          <GhostFace />
        </span>
        {stuck.map((k, i) => (
          // The knife entered at the bottom of the screen, so undo the wheel's turn at that moment.
          <span key={i} className={`stuck${k.hit ? ' hit' : ''}`} style={{ transform: `rotate(${-k.angle}deg)` }}>
            <span className="knife">
              <Knife />
            </span>
          </span>
        ))}
      </div>
      <span className="wheel-mark" />
    </div>
  );
}

function Candles({ seed, now, moves, hits, onPick }: { seed: number; now: number; moves: DuelMove[]; hits: number; onPick: (c: number) => void }) {
  const order = candlePattern(seed);
  const shown = candleLitAt(order, now);
  const last = moves[moves.length - 1];
  const tapped = last && now - last.t < 260 ? last.at : null;
  const answering = now >= CANDLE_SHOW_END_MS;
  const wrong = last !== undefined && judgeDuel('candles', seed, moves).used > hits;
  return (
    <div className={`altar${wrong ? ' wrong' : ''}`}>
      {Array.from({ length: CANDLES.count }, (_, c) => (
        <PressButton key={c} className={`wick c${c}${shown === c || tapped === c ? ' lit' : ''}`} aria-label={`Candle ${c + 1}${shown === c ? ', lit' : ''}`} aria-disabled={!answering} onPress={() => onPick(c)}>
          <i aria-hidden="true" />
          <b aria-hidden="true">{c + 1}</b>
        </PressButton>
      ))}
    </div>
  );
}

function Hands({ moves, hits, onPull }: { moves: DuelMove[]; hits: number; onPull: (side: number) => void }) {
  const last = moves[moves.length - 1]?.at;
  return (
    <div className="grip">
      <div className="grip-hand" aria-hidden="true">
        {/* sinks away as you pull free */}
        <div key={hits} style={{ transform: `translateY(${(hits / HANDS.need) * 70}%)` }}>
          <span className={hits > 0 ? 'jerk' : undefined}>
            <GhostIcon />
          </span>
        </div>
      </div>
      <div className="grip-bar" aria-hidden="true">
        <i style={{ width: `${(hits / HANDS.need) * 100}%` }} />
      </div>
      <div className="pair">
        {['LEFT', 'RIGHT'].map((name, side) => (
          <PressButton key={name} className={`btn pull${last === side ? '' : ' next'}`} onPress={() => onPull(side)}>
            {name}
          </PressButton>
        ))}
      </div>
    </div>
  );
}

function Threads({ seed, hits, slips, onCut }: { seed: number; hits: number; slips: number; onCut: (cell: number) => void }) {
  const knots = threadPattern(seed);
  return (
    <div key={slips} className={`silk${slips > 0 ? ' torn' : ''}`}>
      {Array.from({ length: THREADS.cells }, (_, cell) => {
        const n = knots.indexOf(cell);
        if (n < 0) return <span key={cell} />;
        const cut = n < hits;
        return (
          <PressButton key={cell} className={`knot${cut ? ' cut' : ''}`} disabled={cut} aria-label={`Knot ${n + 1}${cut ? ', cut' : ''}`} onPress={() => onCut(cell)}>
            {cut ? '\u2702' : n + 1}
          </PressButton>
        );
      })}
    </div>
  );
}

function Skulls({ seed, now, onPick, reveal, picked }: { seed: number; now: number; onPick?: (pos: number) => void; reveal?: boolean; picked?: number | undefined }) {
  const p = skullPattern(seed);
  const at = skullPositions(p, now);
  const showKey = reveal || now < SKULLS.leadMs * 0.85;
  const answering = !reveal && now >= SKULL_SHOW_END_MS;
  return (
    <div className="crypt">
      {at.map((pos, id) => (
        <PressButton
          key={id}
          className={`skull${showKey && id === p.key ? ' open' : ''}${reveal && picked === pos ? ' picked' : ''}`}
          style={{ left: `${(pos * 100) / SKULLS.count}%` }}
          aria-label={`Skull in place ${pos + 1}${showKey && id === p.key ? ', holding the key' : ''}`}
          aria-disabled={!answering}
          onPress={() => onPick?.(pos)}
        >
          <svg viewBox="0 0 48 52" aria-hidden="true">
            <path d="M24 2C11 2 4 11 4 23c0 7 3 11 8 14v9c0 3 2 4 4 4h16c2 0 4-1 4-4v-9c5-3 8-7 8-14C44 11 37 2 24 2z" fill="#e5d9bd" stroke="#1a0f08" strokeWidth="2" />
            <circle cx="16" cy="24" r="6" fill="#140806" />
            <circle cx="32" cy="24" r="6" fill="#140806" />
            <path d="M24 29l-4 7h8zM18 42v7M24 42v7M30 42v7" fill="#140806" stroke="#140806" strokeWidth="1.6" />
          </svg>
          <span className="key" aria-hidden="true">
            <svg viewBox="0 0 40 16">
              <path d="M8 2a6 6 0 1 0 0 12 6 6 0 0 0 5.600-4H24v4h4v-4h3v4h4V6H13.600A6 6 0 0 0 8 2zm0 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" fill="#ffc94a" stroke="#4a2c05" />
            </svg>
          </span>
        </PressButton>
      ))}
    </div>
  );
}
