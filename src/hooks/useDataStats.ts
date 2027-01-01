import { useEffect, useState } from 'preact/hooks';
import { getDataStats, initializeDatabase, type DataStats } from '../db';

export interface DataStatsState {
  stats: DataStats | null;
  error: string | null;
}

export function useDataStats(): DataStatsState {
  const [state, setState] = useState<DataStatsState>({ stats: null, error: null });

  useEffect(() => {
    let cancelled = false;
    initializeDatabase()
      .then(() => getDataStats())
      .then((stats) => {
        if (!cancelled) setState({ stats, error: null });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({
            stats: null,
            error: error instanceof Error ? error.message : '無法讀取本機資料庫。',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
