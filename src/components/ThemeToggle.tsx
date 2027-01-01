import type { ThemeMode } from '../models/types';
import { useThemeMode } from '../lib/themeStore';

const OPTION_LABEL: Record<ThemeMode, string> = {
  light: '淺色',
  dark: '深色',
  system: '跟隨系統',
};

export function ThemeToggle() {
  const [mode, setMode] = useThemeMode();
  const nextMode: ThemeMode = mode === 'light' ? 'dark' : mode === 'dark' ? 'system' : 'light';

  return (
    <button
      type="button"
      class="theme-toggle"
      onClick={() => setMode(nextMode)}
      aria-label={`切換主題（目前：${OPTION_LABEL[mode]}）`}
      title={`主題：${OPTION_LABEL[mode]}（點擊切換）`}
    >
      <span class="theme-toggle-icon" aria-hidden="true">
        {mode === 'light' ? '☀' : mode === 'dark' ? '☾' : '◐'}
      </span>
      <span class="theme-toggle-label">{OPTION_LABEL[mode]}</span>
    </button>
  );
}
