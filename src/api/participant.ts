import { useEffect, useState } from 'react';

import { useEmpower, type Participant } from './empower';

/** The signed-in participant, or null while loading or when signed out. */
export function useParticipant(): Participant | null {
  const client = useEmpower();
  const [participant, setParticipant] = useState<Participant | null>(null);
  useEffect(() => {
    let current = true; // ignore a late answer after the screen has gone
    client
      .getSession()
      .then((session) => {
        if (current) setParticipant(session?.participant ?? null);
      })
      .catch(() => {
        // No name is shown; the greeting works without one.
      });
    return () => {
      current = false;
    };
  }, [client]);
  return participant;
}
