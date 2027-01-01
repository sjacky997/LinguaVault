import { render } from 'preact';
import { App } from './app/App';
import { getSettings, initializeDatabase, updateSettings } from './db';
import { isThemeMode, THEME_STORAGE_KEY } from './lib/theme';
import { setThemeMode } from './lib/themeStore';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/pages.css';
import './styles/entries.css';
import './styles/search.css';
import './styles/favorites.css';
import './styles/grammar.css';
import './styles/dashboard.css';
import './styles/settings.css';

async function bootstrap() {
  await initializeDatabase();
  const settings = await getSettings();

  let localTheme: string | null = null;
  try {
    localTheme = localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    // localStorage may be unavailable; fall back to the database preference.
  }

  if (isThemeMode(localTheme)) {
    if (settings.theme !== localTheme) {
      await updateSettings({ theme: localTheme });
    }
  } else {
    setThemeMode(settings.theme);
  }
}

void bootstrap().catch((error: unknown) => {
  console.error('[LinguaVault] 資料庫初始化失敗', error);
});

const root = document.getElementById('app');
if (root) {
  render(<App />, root);
}
