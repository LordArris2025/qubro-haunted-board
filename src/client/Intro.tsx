import { useEffect, useMemo, useState } from 'react';
import { tileToCell } from '../shared/dailyGenerator';
import type { DailyBoard } from '../shared/types';
import { AmbushIcon, ChestIcon, Cobweb, ExitIcon, GateIcon, GhostIcon, LadderIcon, TrapIcon, WebIcon } from './icons';
import { sfx, unlockAudio, voice } from './sound';

export const INTRO_MS = 8600;

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

/** A bone die made of six CSS faces, so it can tumble in 3D. */
function BoneDie() {
  return (
    <div className="intro-die">
      <div className="cube">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className={`face f${n}`}>
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className={PIPS[n]?.includes(i) ? 'p on' : 'p'} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
const SCRIPT = ['Welcome... to Qubro... Haunted Board.', 'Roll the dice... escape... if you can.'];

type Hue = { body: string; glow: string };
const RED: Hue = { body: '#ff7b78', glow: '#ff4b46' };
const BLUE: Hue = { body: '#8cc4ff', glow: '#4f9bff' };
const YELLOW: Hue = { body: '#ffe27a', glow: '#ffc933' };
const WHITE: Hue = { body: '#f2f7f4', glow: '#bff5e6' };

function Ghost({ id, hue, scroll = false }: { id: string; hue: Hue; scroll?: boolean }) {
  return (
    <g className={`ig ig-${id}`}>
      <g className="ig-bob">
        <g className={scroll ? 'ig-toss' : undefined}>
        <g transform="translate(-40 -88)">
          <ellipse cx="40" cy="48" rx="46" ry="52" fill={hue.glow} opacity="0.22" />
          {scroll && <rect x="60" y="44" width="9" height="34" rx="4.500" fill="#d9c28f" stroke="#7a5a2a" strokeWidth="1.500" transform="rotate(18 64 60)" />}
          <path d="M40 8C22 8 12 22 12 40v34c0 4 4 5 6 2l5-5 6 8 5-8 5 8 6-8 5 8 6-8 5 5c2 3 6 2 6-2V40C68 22 58 8 40 8z" fill={hue.body} stroke="#0a0614" strokeWidth="2.500" />
          <ellipse cx="31" cy="40" rx="4.500" ry="6" fill="#0b0204" />
          <ellipse cx="49" cy="40" rx="4.500" ry="6" fill="#0b0204" />
          <ellipse cx="40" cy="56" rx="4" ry="5" fill="#16030a" />
        </g>
        </g>
      </g>
    </g>
  );
}

/**
 * The opening: about six seconds. Four ghosts (red, blue, yellow and white) drift
 * to a haunted house in the moonlight, three go in, and the white one unrolls the
 * board of the day across the floor, which becomes the game. All hand-drawn SVG and CSS, no
 * images or video. Tap anywhere (or press Escape) to skip.
 */
export function Intro({ board, onDone }: { board: DailyBoard; onDone: () => void }) {
  // Browsers keep sound off until a tap. If that is the case a short "tap to enter" screen comes first, so the opening has its sound.
  const [stage, setStage] = useState<'check' | 'gate' | 'play'>('check');
  useEffect(() => {
    let alive = true;
    void unlockAudio().then((ok) => {
      if (alive) setStage(ok ? 'play' : 'gate');
    });
    return () => {
      alive = false;
    };
  }, []);
  const enter = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    void unlockAudio().then(() => setStage('play'));
  };
  const cells = useMemo(() => {
    const ladder = new Map(board.ladders.map((j) => [j.from, j.to]));
    const ghost = new Map(board.ghosts.map((j) => [j.from, j.to]));
    const chests = new Set(board.treasures);
    const webs = new Set(board.webs);
    const traps = new Map(board.traps.map((j) => [j.from, j.to]));
    const ambushes = new Set(board.ambushes);
    const grid: { n: number; kind: string }[] = Array.from({ length: 64 }, () => ({ n: 0, kind: 'plain' }));
    for (let n = 1; n <= 64; n++) {
      const { row, col } = tileToCell(n);
      grid[row * 8 + col] = { n, kind: ladder.has(n) ? 'ladder' : ghost.has(n) ? 'ghost' : chests.has(n) ? 'chest' : webs.has(n) ? 'snare' : traps.has(n) ? 'trap' : ambushes.has(n) ? 'ambush' : 'plain' };
    }
    return grid;
  }, [board]);

  // Tall screens (phones) crop the sides of the scene; wide screens show all of it, with the art running on past the edges.
  const [wide] = useState(() => window.innerWidth / window.innerHeight > 0.7);
  useEffect(() => {
    if (stage !== 'play') return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    voice.prime();
    sfx.gust();
    at(700, () => voice.narrate(SCRIPT[0] ?? ''));
    at(4100, () => voice.narrate(SCRIPT[1] ?? ''));
    at(1300, sfx.wail);
    at(1900, sfx.wail);
    at(2500, sfx.wail);
    at(2850, sfx.thunder);
    at(3200, sfx.creak);
    at(4900, sfx.unroll);
    at(5600, sfx.roll);
    at(6650, sfx.chime);
    at(INTRO_MS, onDone);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') onDone();
    };
    window.addEventListener('keydown', key);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', key);
      voice.hush();
    };
  }, [onDone, stage]);

  if (stage !== 'play') {
    return (
      <div className="intro gate" role="dialog" aria-label="Opening animation" onClick={stage === 'gate' ? enter : undefined}>
        {stage === 'gate' && (
          <>
            <div className="intro-title shown">
              <small>QUBRO</small>
              <b>Haunted Board</b>
            </div>
            <p className="gate-tap">Tap to enter</p>
            <span className="gate-note">Sound on</span>
          </>
        )}
      </div>
    );
  }

  return (
    <div className={`intro${wide ? ' wide' : ''}`} role="dialog" aria-label="Opening animation. Tap anywhere to skip." onClick={onDone}>
      <svg className="intro-scene" viewBox="0 0 400 640" preserveAspectRatio={wide ? 'xMidYMax meet' : 'xMidYMax slice'} aria-hidden="true">
        <defs>
          <linearGradient id="in-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#020108" />
            <stop offset="0.5" stopColor="#120a26" />
            <stop offset="1" stopColor="#3a1642" />
          </linearGradient>
          <radialGradient id="in-moon" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#f6f2d0" stopOpacity="1" />
            <stop offset="0.38" stopColor="#e7e2b4" stopOpacity="1" />
            <stop offset="0.4" stopColor="#a8e0c8" stopOpacity="0.3" />
            <stop offset="1" stopColor="#a8e0c8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="in-fog" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#b9a8e0" stopOpacity="0.38" />
            <stop offset="1" stopColor="#b9a8e0" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="in-beam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffcf6a" stopOpacity="0.85" />
            <stop offset="1" stopColor="#ffcf6a" stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect x="-1500" y="-600" width="3400" height="1900" fill="url(#in-sky)" />
        <g className="in-stars" fill="#fff">
          {Array.from({ length: 48 }, (_, i) => (
            <circle key={i} cx={((i * 97) % 1100) - 350} cy={(i * 53) % 270} r={i % 4 === 0 ? 1.6 : 1} style={{ animationDelay: `${(i % 5) * 0.4}s` }} />
          ))}
        </g>
        <circle cx="290" cy="130" r="92" fill="url(#in-moon)" />

        <ellipse className="in-cloud" cx="290" cy="122" rx="110" ry="11" fill="#07040f" opacity="0.85" />
        <ellipse className="in-cloud c2" cx="260" cy="146" rx="90" ry="9" fill="#07040f" opacity="0.8" />

        <g className="in-bat" style={{ animationDelay: '0.6s' }}>
          <path d="M0 0q6-8 12 0 6-8 12 0-6 4-12 3-6 1-12-3z" fill="#05030a" />
        </g>
        <g className="in-bat b3" style={{ animationDelay: '0.2s' }}>
          <path d="M0 0q6-8 12 0 6-8 12 0-6 4-12 3-6 1-12-3z" fill="#05030a" />
        </g>
        <g className="in-bat b2" style={{ animationDelay: '1.7s' }}>
          <path d="M0 0q6-8 12 0 6-8 12 0-6 4-12 3-6 1-12-3z" fill="#05030a" />
        </g>

        {/* far hill, the house, a bent tree */}
        <path d="M-1500 478L-10 470C60 440 130 430 210 425 290 418 360 428 420 452L1900 478V560H-1500z" fill="#0b0719" />
        {/* a dead tree with clawing branches */}
        <g fill="none" stroke="#04020a" strokeLinecap="round">
          <path d="M96 478C92 440 104 410 92 372" strokeWidth="9" />
          <path d="M94 432C78 420 62 424 48 396M92 400C108 388 122 392 132 366M92 378C78 362 82 346 70 330M96 440C112 432 126 438 138 420M60 412c-8-2-14-8-16-16M50 398c-6 2-12 0-16-6M122 386c8-4 12-10 12-18M70 338c-8 0-12-5-14-12M96 360c2-10 10-16 10-26" strokeWidth="3.500" />
        </g>
        {/* crooked stones (round tops) and an iron fence */}
        <g fill="#080512">
          <path d="M132 484v-16a7 7 0 0 1 14 0v16z" transform="rotate(-8 139 484)" />
          <path d="M156 482v-12a6 6 0 0 1 12 0v12z" transform="rotate(7 162 482)" />
          <path d="M392 490v-17a7 7 0 0 1 14 0v17z" transform="rotate(6 399 490)" />
          <path d="M420 486v-13a6 6 0 0 1 12 0v13z" transform="rotate(-9 426 486)" />
          <path d="M-60 486v-16a7 7 0 0 1 14 0v16z" transform="rotate(8 -53 486)" />
        </g>
        <g fill="#04020a">
          {Array.from({ length: 14 }, (_, i) => (
            <path key={i} d={`M${170 + i * 7} 478v-24l2-6 2 6v24z`} />
          ))}
          <rect x="168" y="462" width="100" height="2.500" />
        </g>

        <g transform="translate(-60 0)">
        <g fill="#06030f">
          <rect x="246" y="300" width="36" height="170" />
          <path d="M240 302L264 246 288 302z" />
          <rect x="276" y="350" width="116" height="120" />
          <path d="M262 354L334 292 404 354z" />
          <rect x="362" y="296" width="13" height="40" />
          <rect x="232" y="440" width="10" height="30" />
        </g>
        <g className="in-windows" fill="#ffc94d">
          <rect x="257" y="330" width="12" height="20" rx="6" />
          <rect x="298" y="376" width="17" height="22" rx="2" />
          <rect x="352" y="376" width="17" height="22" rx="2" style={{ animationDelay: '0.7s' }} />
          <circle cx="334" cy="328" r="8" fill="#1a0508" style={{ animation: 'none' }} />
        </g>

        <g className="in-eyes">
          <circle cx="331" cy="328" r="3.600" fill="#ff2a2a" opacity="0.35" />
          <circle cx="337" cy="328" r="3.600" fill="#ff2a2a" opacity="0.35" />
          <circle cx="331" cy="328" r="1.700" fill="#ff5a4a" />
          <circle cx="337" cy="328" r="1.700" fill="#ff5a4a" />
        </g>

        {/* the door: its light spills out as it opens */}
        <path className="in-beam" d="M318 470h24l90 60H228z" fill="url(#in-beam)" />
        <path className="in-doorglow" d="M318 470V442a12 12 0 0 1 24 0v28z" fill="#ffd982" />
        <g className="in-door">
          <path d="M318 470V442a12 12 0 0 1 24 0v28z" fill="#1b0f0a" stroke="#06030f" strokeWidth="1.500" />
          <circle cx="337" cy="456" r="1.500" fill="#d9a84a" />
        </g>
        </g>

        <rect x="-1500" y="520" width="3400" height="400" fill="#07040f" />

        {/* the walkers */}
        <Ghost id="red" hue={RED} />
        <Ghost id="blue" hue={BLUE} />
        <Ghost id="yellow" hue={YELLOW} />
        <Ghost id="white" hue={WHITE} scroll />

        <ellipse className="in-fog" cx="120" cy="472" rx="700" ry="42" fill="url(#in-fog)" />
        <ellipse className="in-fog f2" cx="330" cy="500" rx="700" ry="46" fill="url(#in-fog)" />
      </svg>

      <div className="intro-flash" aria-hidden="true" />

      <div className="intro-title">
        <small>QUBRO</small>
        <b>Haunted Board</b>
      </div>

      <div className="intro-floor" aria-hidden="true">
        <div className="intro-board">
          <ol className="board">
            {cells.map((c) => (
              <li key={c.n} className={`tile ${c.kind}`}>
                {c.n === 1 && <GateIcon />}
                {c.n === 64 && <ExitIcon />}
                {c.kind === 'ladder' && <LadderIcon />}
                {c.kind === 'ghost' && <GhostIcon />}
                {c.kind === 'chest' && <ChestIcon />}
                {c.kind === 'snare' && <WebIcon />}
                {c.kind === 'trap' && <TrapIcon />}
                {c.kind === 'ambush' && <AmbushIcon />}
                {c.kind === 'plain' && c.n % 9 === 4 && <Cobweb />}
              </li>
            ))}
          </ol>
        </div>
        <div className="intro-roll" />
        <i className="intro-burst" />
        <BoneDie />
      </div>

      <span className="intro-skip">Tap to skip</span>
    </div>
  );
}
