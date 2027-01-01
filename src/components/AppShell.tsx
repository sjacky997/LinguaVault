import type { ComponentChildren } from 'preact';
import { useLocation } from 'wouter';
import { ThemeToggle } from './ThemeToggle';

interface NavItem {
  path: string;
  label: string;
  icon: 'dashboard' | 'search' | 'favorite' | 'languages' | 'grammar' | 'settings';
}

const NAV_ITEMS: NavItem[] = [
  { path: '/', label: '儀表板', icon: 'dashboard' },
  { path: '/search', label: '搜尋', icon: 'search' },
  { path: '/favorites', label: '收藏', icon: 'favorite' },
  { path: '/languages', label: '語言庫', icon: 'languages' },
  { path: '/grammar', label: '語法', icon: 'grammar' },
  { path: '/settings', label: '設定', icon: 'settings' },
];

function NavIcon({ name }: { name: NavItem['icon'] }) {
  switch (name) {
    case 'dashboard':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      );
    case 'search':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" />
        </svg>
      );
    case 'favorite':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 20.5C7 17 3.5 13.8 3.5 9.9 3.5 7.2 5.6 5 8.3 5c1.6 0 3 .8 3.7 2 .7-1.2 2.1-2 3.7-2 2.7 0 4.8 2.2 4.8 4.9 0 3.9-3.5 7.1-8.5 10.6Z" />
        </svg>
      );
    case 'languages':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.6 2.6 4 5.7 4 9s-1.4 6.4-4 9c-2.6-2.6-4-5.7-4-9s1.4-6.4 4-9Z" />
        </svg>
      );
    case 'grammar':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" />
          <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5Z" />
          <path d="M8 7h8M8 10.5h5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.9.4l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.4-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
        </svg>
      );
  }
}

function isActive(current: string, path: string): boolean {
  return path === '/' ? current === '/' : current === path || current.startsWith(`${path}/`);
}

export function AppShell({ children }: { children: ComponentChildren }) {
  const [location] = useLocation();

  return (
    <div class="app-shell">
      <a
        class="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        跳至主要內容
      </a>
      <aside class="sidebar">
        <a class="brand" href="#/" aria-label="LinguaVault 首頁">
          <span class="brand-mark" aria-hidden="true">LV</span>
          <span class="brand-text">
            <span class="brand-name">LinguaVault</span>
            <span class="brand-tagline">多語言詞彙庫</span>
          </span>
        </a>

        <nav class="sidebar-nav" aria-label="主導覽">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.path}
              href={`#${item.path}`}
              class={`nav-link${isActive(location, item.path) ? ' is-active' : ''}`}
              aria-current={isActive(location, item.path) ? 'page' : undefined}
            >
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
            </a>
          ))}
        </nav>

        <div class="sidebar-footer">
          <p class="sidebar-note">
            <strong>本地優先</strong>
            <br />
            資料只存在此瀏覽器，不會上傳到任何伺服器。
          </p>
        </div>
      </aside>

      <div class="main-column">
        <header class="topbar">
          <a class="topbar-brand" href="#/" aria-label="LinguaVault 首頁">
            <span class="brand-mark brand-mark-sm" aria-hidden="true">LV</span>
            <span>LinguaVault</span>
          </a>
          <ThemeToggle />
        </header>
        <main id="main-content" class="content" tabIndex={-1}>
          {children}
        </main>
      </div>

      <nav class="bottom-nav" aria-label="行動導覽">
        {NAV_ITEMS.map((item) => (
          <a
            key={item.path}
            href={`#${item.path}`}
            class={`bottom-nav-link${isActive(location, item.path) ? ' is-active' : ''}`}
            aria-current={isActive(location, item.path) ? 'page' : undefined}
          >
            <NavIcon name={item.icon} />
            <span>{item.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
