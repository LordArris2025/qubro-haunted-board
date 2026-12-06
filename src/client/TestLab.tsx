import { useEffect, useRef, useState } from 'react';
import { DUEL_KINDS, judgeDuel, type DuelKind, type DuelMove } from '../shared/duel';
import { Celebration } from './Celebration';
import { Devour } from './Devour';
import { IdleGhost } from './IdleGhost';
import { Intro } from './Intro';
import { Dice3D, type DiceThrow } from './Dice3D';
import { DuelOverlay } from './DuelOverlay';
import { idleLine } from './idleLines';
import { prefersReducedMotion, toast } from './platform';
import { sfx, voice } from './sound';
import type { DailyBoard, DuelSource } from '../shared/types';

/** A fresh duel pattern for each attempt. */
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;

const NAMES: Record<DuelKind, string> = { shoot: 'Graveyard Shoot', wheel: 'Wheel of Souls', candles: 'S\u00e9ance Candles', hands: 'Grave Grip (ghost hand)', threads: 'Cut the Web (cobweb)', skulls: 'Skull Shuffle (bone trap)' };
const HAZARD_SOURCE: Partial<Record<DuelKind, DuelSource>> = { hands: 'ghost', threads: 'web', skulls: 'trap' };
const emptyScore = () => Object.fromEntries(DUEL_KINDS.map((k) => [k, { win: 0, lose: 0 }])) as Score;
/** Fixed numbers so a tester can say "duel 2 is too hard". */
const numberOf = (k: DuelKind) => DUEL_KINDS.indexOf(k) + 1;
const SOUNDS = [
  ['Ghost hand', () => sfx.ghost()],
  ['Ladder', () => sfx.ladder()],
  ['Cobweb', () => sfx.web()],
  ['Bone trap', () => sfx.trap()],
  ['Chest', () => sfx.treasure()],
  ['Escape', () => sfx.finish()],
] as const;

type Attempt = { id: number; kind: DuelKind; seed: number };
type Score = Record<DuelKind, { win: number; lose: number }>;

type Props = { board: DailyBoard; onClose: () => void; onPractice: () => void; onShove: (direction: 'up' | 'down') => void };

/** Try any duel, the die and the sounds as often as you like. Nothing is saved or ranked. */
export function TestLab({ board, onClose, onPractice, onShove }: Props) {
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [source, setSource] = useState<DuelSource>('chest');
  const [score, setScore] = useState<Score>(emptyScore);
  const [dice, setDice] = useState<DiceThrow | null>(null);
  const [notes, setNotes] = useState('');
  const [eaten, setEaten] = useState<number | null>(null);
  const [nudging, setNudging] = useState(false);
  const [opening, setOpening] = useState(false);
  const [party, setParty] = useState<{ id: number; seat: number | null } | null>(null);
  const count = useRef(0);
  useEffect(() => voice.prime(), []);
  const [reduceMotion] = useState(() => prefersReducedMotion());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const begin = (kind: DuelKind) => setAttempt({ id: ++count.current, kind, seed: randomSeed() });

  const finish = (a: Attempt, moves: DuelMove[]) => {
    const won = judgeDuel(a.kind, a.seed, moves).win;
    setScore((s) => ({ ...s, [a.kind]: { win: s[a.kind].win + (won ? 1 : 0), lose: s[a.kind].lose + (won ? 0 : 1) } }));
    setAttempt(null);
  };

  const throwDie = (value: number, halvedFrom?: number) => {
    setDice({ id: ++count.current, value, halvedFrom });
    sfx.roll();
    timer.current = setTimeout(() => setDice(null), 2100);
  };

  const getEaten = () => {
    setEaten(++count.current);
    sfx.devour();
    timer.current = setTimeout(() => setEaten(null), 3000);
  };

  const celebrate = (seat: number | null) => {
    setParty({ id: ++count.current, seat });
    sfx.finish();
    sfx.cheer();
    timer.current = setTimeout(() => setParty(null), 4600);
  };

  const nag = () => {
    setNudging(true);
    sfx.rise();
    voice.say(idleLine('roll', 0));
    timer.current = setTimeout(() => {
      setNudging(false);
      voice.hush();
    }, 5500);
  };

  const report = () => {
    const lines = DUEL_KINDS.map((k) => `Duel ${numberOf(k)} (${NAMES[k]}): ${score[k].win} won, ${score[k].lose} lost`);
    const text = `Test Lab report\n${lines.join('\n')}\nComments: ${notes || '(none)'}`;
    navigator.clipboard.writeText(text).then(
      () => toast('Report copied.'),
      () => toast('Copy failed. Select the text and copy it yourself.'),
    );
  };

  if (attempt) {
    return <DuelOverlay key={attempt.id} kind={attempt.kind} seed={attempt.seed} source={HAZARD_SOURCE[attempt.kind] ?? source} label={`DUEL ${numberOf(attempt.kind)}`} onFinish={(moves) => finish(attempt, moves)} />;
  }
  if (opening) return <Intro board={board} onDone={() => setOpening(false)} />;
  if (party) return <Celebration key={party.id} title={party.seat === null ? 'YOU ESCAPED!' : `PLAYER ${party.seat + 1} ESCAPED!`} seat={party.seat} reduceMotion={reduceMotion} />;
  if (nudging) return <IdleGhost lab text={idleLine('roll', 0)} seat={null} />;
  if (dice) return <Dice3D key={dice.id} roll={dice} />;
  if (eaten !== null) {
    return (
      <div className="lab-devour">
        <Devour key={eaten} scene={{ id: eaten, cause: 'duel', tile: 45, to: 39 }} />
      </div>
    );
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="lab-title">
      <div className="sheet">
        <h2 id="lab-title">Test Lab</h2>
        <p className="note">Local testing only. Nothing here is saved or ranked.</p>

        <b>Opening (first thing a player sees each day)</b>
        <button className="btn btn-sm" onClick={() => setOpening(true)}>
          Watch: the opening
        </button>

        <b>Idle ghost</b>
        <button className="btn btn-sm" onClick={nag}>
          Watch: the ghost nags you to roll
        </button>

        <b>Victory party (what happens when you win)</b>
        <div className="pair">
          <button className="btn btn-sm" onClick={() => celebrate(null)}>
            Watch: you escape
          </button>
          <button className="btn btn-sm" onClick={() => celebrate(1)}>
            Watch: Player 2 escapes
          </button>
        </div>

        <b>Ghost duels</b>
        {DUEL_KINDS.map((k) => (
          <button key={k} className="btn btn-teal lab-duel" onClick={() => begin(k)}>
            <span>{`Duel ${numberOf(k)}: ${NAMES[k]}`}</span>
            <small>{`${score[k].win} won \u00b7 ${score[k].lose} lost`}</small>
          </button>
        ))}
        <label className="note">
          <input type="checkbox" checked={source === 'ambush'} onChange={(e) => setSource(e.target.checked ? 'ambush' : 'chest')} /> Play Duels 1-3 as a ghost ambush
        </label>

        <b>Throw the die</b>
        <div className="lab-grid">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <button key={n} className="btn btn-sm" onClick={() => throwDie(n)}>
              {n}
            </button>
          ))}
        </div>
        <button className="btn btn-sm" onClick={() => throwDie(3, 5)}>
          Webbed throw (5 becomes 3)
        </button>

        <b>Sounds</b>
        <div className="lab-grid">
          {SOUNDS.map(([label, play]) => (
            <button key={label} className="btn btn-sm" onClick={play}>
              {label}
            </button>
          ))}
        </div>

        <button className="btn btn-coral" onClick={getEaten}>
          Watch: the ghost eats you
        </button>

        <div className="pair">
          {(['up', 'down'] as const).map((d) => (
            <button
              key={d}
              className="btn btn-sm"
              onClick={() => {
                onClose();
                onShove(d);
              }}
            >
              {d === 'up' ? 'Watch: shoved up' : 'Watch: shoved down'}
            </button>
          ))}
        </div>

        <b>Your comments</b>
        <textarea className="lab-notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Too hard? Too easy? Too loud?" aria-label="Your comments" />
        <button className="btn" onClick={report}>
          Copy report
        </button>

        <button
          className="btn"
          onClick={() => {
            onPractice();
            onClose();
          }}
        >
          Start a fresh practice run
        </button>
        <button className="btn btn-primary" onClick={onClose}>
          Back to the board
        </button>
      </div>
    </div>
  );
}
