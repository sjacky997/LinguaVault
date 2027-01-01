import { useEffect, useState } from 'preact/hooks';
import { getDashboardData, initializeDatabase, type DashboardData } from '../db';

export interface DashboardDataState {
  data: DashboardData | null;
  error: string | null;
}

export function useDashboardData(): DashboardDataState {
  const [state, setState] = useState<DashboardDataState>({ data: null, error: null });

  useEffect(() => {
    let cancelled = false;
    initializeDatabase()
      .then(() => getDashboardData())
      .then((data) => {
        if (!cancelled) setState({ data, error: null });
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setState({
            data: null,
            error: cause instanceof Error ? cause.message : '無法讀取本機資料庫。',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
