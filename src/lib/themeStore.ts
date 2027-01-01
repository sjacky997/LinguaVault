import { useEffect, useState } from 'preact/hooks';
import type { ThemeMode } from '../models/types';
import { applyTheme, readThemeMode, resolveTheme, saveThemeMode, watchSystemTheme } from './theme';
import { updateSettings } from '../db/settings';

const listeners = new Set<() => void>();

export function setThemeMode(mode: ThemeMode): void {
  saveThemeMode(mode);
  listeners.forEach((listener) => listener());
  // Mirror the preference into IndexedDB; failures are non-fatal for the UI.
  void updateSettings({ theme: mode }).catch(() => undefined);
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Shared theme state. Keeping a module-level listener set means the topbar toggle
 * and the settings page stay in sync without prop drilling.
 */
export function useThemeMode(): readonly [ThemeMode, (mode: ThemeMode) => void, 'light' | 'dark'] {
  const [mode, setMode] = useState<ThemeMode>(() => readThemeMode());
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() =>
    resolveTheme(readThemeMode()),
  );

  useEffect(() => {
    applyTheme(mode);
    setResolvedTheme(resolveTheme(mode));
    const unsubscribe = subscribeTheme(() => {
      const next = readThemeMode();
      setMode(next);
      setResolvedTheme(resolveTheme(next));
    });
    const unwatch = watchSystemTheme(mode, () => {
      applyTheme('system');
      setResolvedTheme(resolveTheme('system'));
    });
    return () => {
      unsubscribe();
      unwatch();
    };
  }, [mode]);

  return [mode, setThemeMode, resolvedTheme] as const;
}
