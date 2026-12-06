import { useEffect, useRef } from 'react';
import type { LeaderboardRow, Streak } from '../shared/api';
import type { DailyBoard } from '../shared/types';
import { copyText, promptLogin, toast } from './platform';
import { useCountdown } from './useCountdown';
import type { ResultView } from './useGame';

type Props = {
  board: DailyBoard;
  username: string | null;
  result: ResultView;
  leaderboard: LeaderboardRow[];
  totalPlayers: number;
  streak: Streak | null;
  saveError: string | null;
  secondsToNext: number;
  isToday: boolean;
  onRetry: () => void;
  onPractice: () => void;
  onClose: () => void;
};

export function ResultSheet(p: Props) {
  const { stats } = p.result;
  const countdown = useCountdown(p.secondsToNext);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => closeRef.current?.focus(), []);

  const vsPar = stats.rolls - p.board.par;
  const parLine = vsPar === 0 ? 'Exactly par for the board.' : vsPar < 0 ? `${-vsPar} better than par (${p.board.par}).` : `${vsPar} over par (${p.board.par}).`;

  const copy = async () => {
    const ok = await copyText(p.result.shareText);
    toast(ok ? 'Copied. Paste it in the comments!' : 'Could not copy. Select the card text and copy it.');
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="result-title">
      <div className="sheet">
        <div className="hero">
          <div className="kicker">{`DAY #${p.board.dayNumber} · INVESTIGATION REPORT`}</div>
          <h2 id="result-title">You escaped the board</h2>
          <div className="big">{stats.rolls}</div>
          <div className="note">rolls to reach tile 64</div>
          <div className="note">{parLine}</div>
        </div>

        <div className="grid3">
          <div className="stat">
            <b>{`${stats.duelsWon}/${stats.duelsPlayed}`}</b>
            <small>Ghost duels</small>
          </div>
          <div className="stat">
            <b>{stats.grabs}</b>
            <small>Ghost grabs</small>
          </div>
          <div className="stat">
            <b>{p.streak ? p.streak.current : '-'}</b>
            <small>Day streak</small>
          </div>
        </div>

        {p.result.practice && <p className="banner">Practice run. Only your first finish of the day is ranked.</p>}
        {!p.result.practice && p.result.rank !== null && (
          <p className="banner">{`You are #${p.result.rank} of ${p.totalPlayers} today.`}</p>
        )}
        {!p.result.practice && !p.username && (
          <p className="banner">
            You are not logged in, so this run is not ranked.{' '}
            <button className="btn btn-sm" onClick={promptLogin}>
              Log in
            </button>
          </p>
        )}
        {p.saveError && (
          <p className="banner error">
            {`Could not save: ${p.saveError}. `}
            <button className="btn btn-sm" onClick={p.onRetry}>
              Try again
            </button>
          </p>
        )}
        {!p.isToday && <p className="note">This is an older board, so it does not change your streak.</p>}

        <div>
          <div className="note">Share in the comments</div>
          <div className="card" data-testid="share-card">
            {p.result.shareText}
          </div>
        </div>
        <button className="btn btn-primary" onClick={copy}>
          Copy for comment
        </button>

        <div>
          <h2 style={{ fontFamily: 'var(--sans)', fontSize: 12, letterSpacing: '0.16em', color: 'var(--muted)' }}>TOP SURVIVORS TODAY</h2>
          {p.leaderboard.length === 0 ? (
            <p className="note">No ranked finishes yet.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Player</th>
                  <th className="num">Rolls</th>
                  <th className="num">Duels won</th>
                  <th className="num">Grabs</th>
                </tr>
              </thead>
              <tbody>
                {p.leaderboard.map((r) => (
                  <tr key={r.username} className={r.username === p.username ? 'me' : undefined}>
                    <td>{r.rank}</td>
                    <td>{`u/${r.username}`}</td>
                    <td className="num">{r.rolls}</td>
                    <td className="num">{r.duelsWon}</td>
                    <td className="num">{r.grabs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <p className="note">{`A new board arrives at 00:00 UTC (in ${countdown}).`}</p>
        <div className="actions">
          <button ref={closeRef} className="btn" onClick={p.onClose}>
            Back to the board
          </button>
          <button className="btn" onClick={p.onPractice}>
            Practice run
          </button>
        </div>
      </div>
    </div>
  );
}
