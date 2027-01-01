import { lazy, Suspense } from 'preact/compat';
import { Route, Router, Switch } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { AppShell } from '../components/AppShell';
import { DashboardPage } from '../pages/DashboardPage';
import { NotFoundPage } from '../pages/NotFoundPage';

const SearchPage = lazy(() =>
  import('../pages/SearchPage').then((module) => ({ default: module.SearchPage })),
);
const FavoritesPage = lazy(() =>
  import('../pages/FavoritesPage').then((module) => ({ default: module.FavoritesPage })),
);
const LanguagesPage = lazy(() =>
  import('../pages/LanguagesPage').then((module) => ({ default: module.LanguagesPage })),
);
const EntryDetailPage = lazy(() =>
  import('../pages/EntryDetailPage').then((module) => ({ default: module.EntryDetailPage })),
);
const GrammarPage = lazy(() =>
  import('../pages/GrammarPage').then((module) => ({ default: module.GrammarPage })),
);
const SettingsPage = lazy(() =>
  import('../pages/SettingsPage').then((module) => ({ default: module.SettingsPage })),
);

function PageLoading() {
  return (
    <div class="page">
      <section class="panel" aria-busy="true">
        <p class="panel-note">載入頁面中…</p>
      </section>
    </div>
  );
}

export function App() {
  return (
    <Router hook={useHashLocation}>
      <AppShell>
        <Suspense fallback={<PageLoading />}>
          <Switch>
            <Route path="/" component={DashboardPage} />
            <Route path="/search" component={SearchPage} />
            <Route path="/favorites" component={FavoritesPage} />
            <Route path="/languages/:languageId/entries/:entryId" component={EntryDetailPage} />
            <Route path="/languages/:languageId" component={LanguagesPage} />
            <Route path="/languages" component={LanguagesPage} />
            <Route path="/grammar" component={GrammarPage} />
            <Route path="/settings" component={SettingsPage} />
            <Route component={NotFoundPage} />
          </Switch>
        </Suspense>
      </AppShell>
    </Router>
  );
}
