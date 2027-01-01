import { Route, Router, Switch } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { AppShell } from '../components/AppShell';
import { DashboardPage } from '../pages/DashboardPage';
import { EntryDetailPage } from '../pages/EntryDetailPage';
import { FavoritesPage } from '../pages/FavoritesPage';
import { GrammarPage } from '../pages/GrammarPage';
import { LanguagesPage } from '../pages/LanguagesPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { SearchPage } from '../pages/SearchPage';
import { SettingsPage } from '../pages/SettingsPage';

export function App() {
  return (
    <Router hook={useHashLocation}>
      <AppShell>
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
      </AppShell>
    </Router>
  );
}
