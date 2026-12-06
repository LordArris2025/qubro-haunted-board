import { useEffect, useRef, useState } from 'react';
import { PARTY_MAX, PARTY_MIN, SEAT_COLORS, partyShareText, seatNames, type RankedSeat } from '../shared/party';
import { copyText, toast } from './platform';

type SetupProps = {
  onStart: (count: number) => void;
  onClose: () => void;
};

/** Pick how many people play. Nobody types a name: seats are Player 1 to Player 5, each with its own colour. */
export function PartySetup({ onStart, onClose }: SetupProps) {
  const [count, setCount] = useState(PARTY_MIN);
  const start = useRef<HTMLButtonElement>(null);
  useEffect(() => start.current?.focus(), []);
  const counts = Array.from({ length: PARTY_MAX - PARTY_MIN + 1 }, (_, i) => PARTY_MIN + i);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="party-title">
      <div className="sheet">
        <h2 id="party-title">Play with friends</h2>
        <p>{`Two to five people share this device and take turns on today's board. One roll each. Same board, but each player rolls their own dice. The round that someone escapes is the last round. This game is for fun and is not ranked online.`}</p>
        <div className="field">
          <span id="party-count-label">How many players?</span>
          <div className="counts" role="group" aria-labelledby="party-count-label">
            {counts.map((n) => (
              <button key={n} type="button" className={n === count ? 'btn btn-primary' : 'btn'} aria-pressed={n === count} onClick={() => setCount(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <ul className="seats" aria-label="Who plays which colour">
          {seatNames(count).map((label, i) => (
            <li key={label} className={`seat-${i}`}>
              <span className="swatch" aria-hidden="true">{i + 1}</span>
              {`${label} · ${SEAT_COLORS[i]}`}
            </li>
          ))}
        </ul>
        <div className="actions">
          <button ref={start} type="button" className="btn btn-primary" onClick={() => onStart(count)}>
            Start
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

type ResultProps = {
  dayNumber: number;
  ranked: RankedSeat[];
  onAgain: () => void;
  onLeave: () => void;
};

export function PartyResult({ dayNumber, ranked, onAgain, onLeave }: ResultProps) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const text = partyShareText(dayNumber, ranked);
  const copy = async () => {
    const ok = await copyText(text);
    toast(ok ? 'Copied. Paste it in the comments!' : 'Could not copy. Select the card text and copy it.');
  };
  const winners = ranked.filter((r) => r.rank === 1 && r.finished);
  const title = winners.length === 0 ? 'Nobody escaped' : winners.length === 1 ? `${winners[0]?.name} wins` : `A tie: ${winners.map((w) => w.name).join(', ')}`;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="party-result-title">
      <div className="sheet">
        <div className="hero">
          <div className="kicker">{`DAY #${dayNumber} · FRIENDS`}</div>
          <h2 id="party-result-title">{title}</h2>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Player</th>
              <th className="num">Result</th>
              <th className="num">Duels won</th>
              <th className="num">Grabs</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((r) => (
              <tr key={r.name}>
                <td>{r.rank}</td>
                <td>
                  <span className={`swatch seat-${Number(r.name.replace('Player ', '')) - 1}`} aria-hidden="true">{r.name.replace('Player ', '')}</span> {r.name}
                </td>
                <td className="num">{r.finished ? `${r.rolls} rolls` : `tile ${r.pos}`}</td>
                <td className="num">{`${r.duelsWon}/${r.duelsPlayed}`}</td>
                <td className="num">{r.grabs}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="card">{text}</div>
        <button className="btn btn-primary" onClick={() => void copy()}>
          Copy for comment
        </button>
        <div className="actions">
          <button ref={ref} className="btn" onClick={onAgain}>
            Play again
          </button>
          <button className="btn" onClick={onLeave}>
            Back to my run
          </button>
        </div>
      </div>
    </div>
  );
}
