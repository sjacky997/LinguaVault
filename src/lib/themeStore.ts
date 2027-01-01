import { useEffect, useState } from 'preact/hooks';
import type { ThemeMode } from '../models/types';
import { applyTheme, readThemeMode, saveThemeMode, watchSystemTheme } from './theme';

const listeners = new Set<() => void>();

export function setThemeMode(mode: ThemeMode): void {
  saveThemeMode(mode);
  listeners.forEach((listener) => listener());
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Shared theme state. Keeping a module-level listener set means the topbar toggle
 * and the settings page stay in sync without prop drilling.
 */
export function useThemeMode(): readonly [ThemeMode, (mode: ThemeMode) => void] {
  const [mode, setMode] = useState<ThemeMode>(() => readThemeMode());

  useEffect(() => {
    applyTheme(mode);
    const unsubscribe = subscribeTheme(() => setMode(readThemeMode()));
    const unwatch = watchSystemTheme(mode, () => applyTheme('system'));
    return () => {
      unsubscribe();
      unwatch();
    };
  }, [mode]);

  return [mode, setThemeMode] as const;
}
