import { useEffect, useState } from 'react';
import { parseSkillOrderSnapshot } from '../lib/skillOrder';
import type { SkillOrderSnapshot } from '../types';

export function useSkillOrderSnapshot() {
  const [snapshot, setSnapshot] = useState<SkillOrderSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}skill-orders.json`, {
          cache: 'no-cache',
        });
        if (!response.ok) {
          throw new Error(`Could not load the saved OP.GG snapshot (${response.status}).`);
        }
        const data: unknown = await response.json();
        if (active) setSnapshot(parseSkillOrderSnapshot(data));
      } catch (error: unknown) {
        if (!active) return;
        setError(
          error instanceof Error ? error.message : 'Could not load the saved OP.GG snapshot.',
        );
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  return { snapshot, loading, error };
}
