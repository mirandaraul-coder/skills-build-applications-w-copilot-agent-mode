import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Team = {
  name: string;
  mascot?: string;
  members?: string[];
};

export default function Teams() {
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getJson<{ teams: Team[] }>('/api/teams')
      .then((data) => {
        if (active) setTeams(data.teams);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error
            ? `Unable to load teams: ${requestError.message}`
            : 'Unable to load teams');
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
          <h2 className="h4">Teams</h2>
          <p role="alert">{error}</p>
        </div>
      </section>
    );
  }

  if (teams === null) {
    return (
      <section className="card h-100">
        <div className="card-body">
          <h2 className="h4">Teams</h2>
          <p role="status">Loading teams...</p>
        </div>
      </section>
    );
  }

  if (teams.length === 0) {
    return (
      <section className="card h-100">
        <div className="card-body">
          <h2 className="h4">Teams</h2>
          <p>No teams found.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Teams</h2>
        <ul className="list-group">
          {teams.map((team, index) => (
            <li className="list-group-item" key={`${team.name}-${index}`}>
              <strong>{team.name}</strong>
              {team.mascot ? ` - Mascot: ${team.mascot}` : ''}
              {team.members && team.members.length > 0
                ? ` - Members: ${team.members.join(', ')}`
                : ' - Members: None'}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
