import { useMemo, type CSSProperties } from 'react';
import { tileToCell } from '../shared/dailyGenerator';
import type { DailyBoard, GameState } from '../shared/types';
import { Pusher, type PushScene } from './Pusher';
import { AmbushIcon, ChestIcon, Cobweb, ExitIcon, GateIcon, GhostIcon, LadderIcon, Rune, TrapIcon, WebIcon } from './icons';

/** Another player's flame in friends mode. `seat` picks the colour. */
export type OtherToken = { pos: number; name: string; seat: number };

type Props = {
  board: DailyBoard;
  pos: number;
  state: GameState;
  push?: PushScene | null;
  others?: OtherToken[];
  /** Tile of the ghost of the day's best run, or null. */
  ghostPos?: number | null;
  /** Friends mode: the colour of the player whose turn it is. Null in a solo run. */
  mainSeat?: number | null;
};

type Cell = { n: number; kind: 'plain' | 'ladder' | 'ghost' | 'chest' | 'snare' | 'trap' | 'ambush'; to: number | null };

function describeTile(c: Cell, used: boolean): string {
  if (c.n === 1) return 'Tile 1, the start';
  if (c.n === 64) return 'Tile 64, the exit';
  if (c.kind === 'ladder') return `Tile ${c.n}, ladder up to ${c.to}`;
  if (c.kind === 'ghost') return `Tile ${c.n}, ghost hand down to ${c.to}`;
  if (c.kind === 'snare') return `Tile ${c.n}, cobweb, halves your next roll`;
  if (c.kind === 'trap') return `Tile ${c.n}, bone trap, back to ${c.to}`;
  if (c.kind === 'ambush') return `Tile ${c.n}, ghost ambush${used ? ', already beaten or fled' : ''}`;
  if (c.kind === 'chest') return `Tile ${c.n}, treasure chest${used ? ', already opened' : ''}`;
  return `Tile ${c.n}`;
}

function tokenAt(tile: number): CSSProperties {
  const at = tileToCell(tile);
  return { left: `${at.col * 12.5}%`, top: `${at.row * 12.5}%` };
}

export function Board2D({ board, pos, state, push = null, others = [], ghostPos = null, mainSeat = null }: Props) {
  const cells = useMemo(() => {
    const ladder = new Map(board.ladders.map((j) => [j.from, j.to]));
    const ghost = new Map(board.ghosts.map((j) => [j.from, j.to]));
    const chests = new Set(board.treasures);
    const webs = new Set(board.webs);
    const traps = new Map(board.traps.map((j) => [j.from, j.to]));
    const ambushes = new Set(board.ambushes);
    const grid: Cell[] = Array.from({ length: 64 });
    for (let n = 1; n <= 64; n++) {
      const { row, col } = tileToCell(n);
      const kind: Cell['kind'] = ladder.has(n) ? 'ladder' : ghost.has(n) ? 'ghost' : chests.has(n) ? 'chest' : webs.has(n) ? 'snare' : traps.has(n) ? 'trap' : ambushes.has(n) ? 'ambush' : 'plain';
      grid[row * 8 + col] = { n, kind, to: ladder.get(n) ?? ghost.get(n) ?? traps.get(n) ?? null };
    }
    return grid;
  }, [board]);

  const here = tileToCell(pos);

  return (
    <div className="coffin">
      <span className="candle l" aria-hidden="true"><i /></span>
      <span className="candle r" aria-hidden="true"><i /></span>
      <span className="drip d1" aria-hidden="true" />
      <span className="drip d2" aria-hidden="true" />
      <span className="drip d3" aria-hidden="true" />
      <span className="drip d4" aria-hidden="true" />
      <div className={push ? 'board-wrap pushing' : 'board-wrap'} style={{ '--tx': `${here.col * 12.5 + 6.25}%`, '--ty': `${here.row * 12.5 + 6.25}%` } as CSSProperties}>
      <ol className="board" aria-label="The 8 by 8 board, tile 1 bottom left, tile 64 top left">
        {cells.map((c) => {
          const used = (c.kind === 'chest' && state.treasuresUsed.includes(c.n)) || (c.kind === 'ambush' && state.ambushesUsed.includes(c.n));
          const cls = ['tile', c.kind, c.n <= pos ? 'visited' : '', used ? 'used' : '', c.n === pos ? 'here' : '', c.kind === 'ghost' && c.n > pos && c.n - pos <= 6 ? 'near' : ''].filter(Boolean).join(' ');
          return (
            <li key={c.n} className={cls} aria-label={describeTile(c, used)} aria-current={c.n === pos ? 'location' : undefined}>
              <span className="n">{c.n}</span>
              {c.kind === 'plain' && c.n !== 1 && c.n !== 64 && (c.n * 7) % 5 < 2 && <Rune k={c.n} />}
              {c.kind === 'plain' && c.n % 9 === 4 && <Cobweb />}
              {c.n === 1 && <GateIcon />}
              {c.n === 64 && <ExitIcon />}
              {c.kind === 'ladder' && <LadderIcon />}
              {c.kind === 'ghost' && <GhostIcon />}
              {c.kind === 'chest' && <ChestIcon />}
              {c.kind === 'snare' && <WebIcon />}
              {c.kind === 'trap' && <TrapIcon />}
              {c.kind === 'ambush' && <AmbushIcon />}
              {c.kind === 'snare' && <span className="lab">½</span>}
              {c.kind === 'trap' && <span className="lab">{`↓${c.to}`}</span>}
              {c.kind === 'ambush' && <span className="lab">!</span>}
              {c.kind === 'ladder' && <span className="lab">{`↑${c.to}`}</span>}
              {c.kind === 'ghost' && <span className="lab">{`↓${c.to}`}</span>}
              {c.n === 1 && <span className="lab">Start</span>}
              {c.n === 64 && <span className="lab">Exit</span>}
            </li>
          );
        })}
      </ol>
      {ghostPos !== null && (
        <div className="token spirit" style={tokenAt(ghostPos)} aria-hidden="true">
          <i />
        </div>
      )}
      {others.map((o) => (
        <div key={o.seat} className={`token other seat-${o.seat}`} style={tokenAt(o.pos)} aria-hidden="true" title={`${o.name}: tile ${o.pos}`}>
          <i>{o.seat + 1}</i>
        </div>
      ))}
      <div className={`${push ? 'token pushed' : 'token'}${mainSeat === null ? '' : ` mine seat-${mainSeat}`}`} style={{ left: `${here.col * 12.5}%`, top: `${here.row * 12.5}%` }} aria-hidden="true">
        <i>{mainSeat === null ? null : mainSeat + 1}</i>
      </div>
      <div className="lantern-dark" aria-hidden="true" />
      {push && <Pusher key={push.id} scene={push} at={pos} />}
      </div>
    </div>
  );
}
