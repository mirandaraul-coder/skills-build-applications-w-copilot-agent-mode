import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type LeaderboardEntry = {
  teamName: string;
  totalPoints: number;
  rank: number;
};

export default function Leaderboard() {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getJson<{ leaderboard: LeaderboardEntry[] }>('/api/leaderboard')
      .then((data) => {
        if (active) setEntries(data.leaderboard);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error
            ? `Unable to load leaderboard: ${requestError.message}`
            : 'Unable to load leaderboard');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <section className="card h-100">
        <div className="card-body">
          <h2 className="h4">Leaderboard</h2>
          <p role="alert">{error}</p>
        </div>
      </section>
    );
  }

  if (entries === null) {
    return (
      <section className="card h-100">
        <div className="card-body">
          <h2 className="h4">Leaderboard</h2>
          <p role="status">Loading leaderboard...</p>
        </div>
      </section>
    );
  }

  if (entries.length === 0) {
    return (
      <section className="card h-100">
        <div className="card-body">
          <h2 className="h4">Leaderboard</h2>
          <p>No leaderboard rankings found.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Leaderboard</h2>
        <ol className="list-group list-group-numbered">
          {entries.map((entry) => (
            <li className="list-group-item d-flex justify-content-between" key={`${entry.rank}-${entry.teamName}`}>
              <span><strong>{entry.teamName}</strong></span>
              <span>{entry.totalPoints} points - Rank {entry.rank}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
