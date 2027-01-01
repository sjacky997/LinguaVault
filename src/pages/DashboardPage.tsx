import { useState } from 'preact/hooks';
import { LanguageBarChart } from '../charts/LanguageBarChart';
import { PosPieChart } from '../charts/PosPieChart';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { useDashboardData } from '../hooks/useDashboardData';
import { primaryMeaning } from '../lib/entryDisplay';
import { formatDateTime } from '../lib/format';
import { useThemeMode } from '../lib/themeStore';

export function DashboardPage() {
  const { data, error } = useDashboardData();
  const [, , resolvedTheme] = useThemeMode();
  const [posLanguage, setPosLanguage] = useState('all');

  if (error) {
    return (
      <div class="page">
        <PageHeader
          title="Dashboard"
          description="以圖表掌握各語言詞彙量、語法量、詞性分佈與最近新增詞條。"
        />
        <p class="inline-alert" role="alert">
          無法讀取 Dashboard 資料：{error}
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <div class="page">
        <PageHeader
          title="Dashboard"
          description="以圖表掌握各語言詞彙量、語法量、詞性分佈與最近新增詞條。"
        />
        <section class="panel">
          <p class="panel-note">正在讀取本機資料…</p>
        </section>
      </div>
    );
  }

  const { stats, languageStats, posByLanguage, recentEntries, tagCounts } = data;
  const languageById = new Map(
    languageStats.map(({ language }) => [language.id, language]),
  );
  const posDistribution = posByLanguage[posLanguage] ?? posByLanguage.all ?? [];
  const posLanguageLabel =
    posLanguage === 'all'
      ? '全部語言'
      : (languageById.get(posLanguage)?.name ?? posLanguage);
  const topTags = tagCounts.slice(0, 18);
  const maxTagCount = Math.max(1, ...topTags.map((item) => item.count));

  const statCards = [
    { label: '總詞條數', value: stats.entryCount, hint: '含內建、手動與匯入' },
    { label: '總語法數', value: stats.grammarCount, hint: '語法筆記總數' },
    { label: '總收藏數', value: stats.favoriteCount, hint: '收藏頁管理' },
    {
      label: '啟用語言數',
      value: stats.enabledLanguageCount,
      hint: `共 ${stats.languageCount} 種語言`,
    },
  ];

  return (
    <div class="page">
      <PageHeader
        title="Dashboard"
        description="以圖表掌握各語言詞彙量、語法量、詞性分佈與最近新增詞條。統計直接從本機 IndexedDB 讀取。"
      />

      <section class="stat-grid" aria-label="統計摘要">
        {statCards.map((stat) => (
          <article class="stat-card" key={stat.label}>
            <p class="stat-label">{stat.label}</p>
            <p class="stat-value">{stat.value}</p>
            <p class="stat-hint">{stat.hint}</p>
          </article>
        ))}
      </section>

      <section class="panel chart-panel">
        <header class="panel-header">
          <h2 class="panel-title">各語言詞彙量</h2>
          <span class="badge">{stats.entryCount} 個詞條</span>
        </header>
        {stats.entryCount > 0 ? (
          <div class="chart-with-data">
            <LanguageBarChart
              languageStats={languageStats}
              metric="entry"
              theme={resolvedTheme}
            />
            <details class="chart-data">
              <summary>查看各語言詞彙量數據</summary>
              <div class="chart-data-table-wrap">
                <table>
                  <caption class="sr-only">各語言詞彙量</caption>
                  <thead>
                    <tr>
                      <th scope="col">語言</th>
                      <th scope="col">詞條數</th>
                    </tr>
                  </thead>
                  <tbody>
                    {languageStats.map(({ language, entryCount }) => (
                      <tr key={language.id}>
                        <th scope="row">{language.name}</th>
                        <td>{entryCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        ) : (
          <EmptyState icon="＋" title="還沒有詞條">
            <p>新增詞條後，這裡會顯示各語言的詞彙量圖表。</p>
            <a class="button button-sm" href="#/languages">
              前往語言資料庫
            </a>
          </EmptyState>
        )}
      </section>

      <section class="panel chart-panel">
        <header class="panel-header">
          <h2 class="panel-title">各語言語法量</h2>
          <span class="badge">{stats.grammarCount} 個語法點</span>
        </header>
        {stats.grammarCount > 0 ? (
          <div class="chart-with-data">
            <LanguageBarChart
              languageStats={languageStats}
              metric="grammar"
              theme={resolvedTheme}
            />
            <details class="chart-data">
              <summary>查看各語言語法量數據</summary>
              <div class="chart-data-table-wrap">
                <table>
                  <caption class="sr-only">各語言語法量</caption>
                  <thead>
                    <tr>
                      <th scope="col">語言</th>
                      <th scope="col">語法點數</th>
                    </tr>
                  </thead>
                  <tbody>
                    {languageStats.map(({ language, grammarCount }) => (
                      <tr key={language.id}>
                        <th scope="row">{language.name}</th>
                        <td>{grammarCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        ) : (
          <EmptyState icon="文" title="還沒有語法點">
            <p>新增語法點後，這裡會顯示各語言的語法量圖表。</p>
            <a class="button button-sm" href="#/grammar">
              前往語法頁
            </a>
          </EmptyState>
        )}
      </section>

      <div class="dashboard-lower-grid">
        <section class="panel">
          <header class="panel-header">
            <h2 class="panel-title">詞性分佈</h2>
            <select
              class="input dashboard-pie-select"
              aria-label="詞性分佈的語言"
              value={posLanguage}
              onChange={(event) => setPosLanguage(event.currentTarget.value)}
            >
              <option value="all">全部語言</option>
              {languageStats.map(({ language }) => (
                <option key={language.id} value={language.id}>
                  {language.name}
                </option>
              ))}
            </select>
          </header>
          {posDistribution.length > 0 ? (
            <div class="chart-with-data">
              <PosPieChart distribution={posDistribution} theme={resolvedTheme} />
              <details class="chart-data">
                <summary>查看詞性分佈數據</summary>
                <div class="chart-data-table-wrap">
                  <table>
                    <caption class="sr-only">詞性分佈（{posLanguageLabel}）</caption>
                    <thead>
                      <tr>
                        <th scope="col">詞性</th>
                        <th scope="col">數量</th>
                      </tr>
                    </thead>
                    <tbody>
                      {posDistribution.map((item) => (
                        <tr key={item.pos}>
                          <th scope="row">{item.pos}</th>
                          <td>{item.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          ) : (
            <EmptyState icon="◔" title="還沒有詞性資料">
              <p>這個語言還沒有可以統計的詞性資料。</p>
            </EmptyState>
          )}
        </section>

        <section class="panel">
          <header class="panel-header">
            <h2 class="panel-title">標籤</h2>
            {tagCounts.length > 0 ? (
              <span class="badge">{tagCounts.length} 個標籤</span>
            ) : null}
          </header>
          {topTags.length > 0 ? (
            <div class="tag-cloud">
              {topTags.map((item) => {
                const size = 12 + (item.count / maxTagCount) * 12;
                return (
                  <span
                    class="tag-cloud-item"
                    key={item.tag}
                    title={`出現 ${item.count} 次`}
                    style={{ fontSize: `${size}px` }}
                  >
                    {item.tag}
                    <span class="tag-cloud-count">{item.count}</span>
                  </span>
                );
              })}
            </div>
          ) : (
            <EmptyState icon="◇" title="尚未有標籤">
              <p>在詞條、語法點或收藏中加入標籤後，這裡會顯示熱門標籤。</p>
            </EmptyState>
          )}
        </section>
      </div>

      <section class="panel">
        <header class="panel-header">
          <h2 class="panel-title">最近新增詞條</h2>
          <a class="text-link" href="#/languages">
            查看全部 →
          </a>
        </header>
        {recentEntries.length > 0 ? (
          <ul class="recent-entry-list">
            {recentEntries.map((entry) => {
              const language = languageById.get(entry.languageId);
              return (
                <li key={entry.id}>
                  <a
                    class="recent-entry"
                    href={`#/languages/${entry.languageId}/entries/${entry.id}`}
                  >
                    <span
                      class="recent-entry-headword"
                      lang={entry.languageId}
                      dir={language?.direction}
                    >
                      {entry.headword}
                    </span>
                    <span class="recent-entry-language">
                      {language?.name ?? entry.languageId}
                    </span>
                    <span class="recent-entry-meaning">
                      {primaryMeaning(entry) || '尚未填寫意思'}
                    </span>
                    <time class="recent-entry-date" dateTime={entry.createdAt}>
                      {formatDateTime(entry.createdAt)}
                    </time>
                  </a>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon="＋" title="還沒有詞條">
            <p>新增詞條後，最近新增的詞條會列在這裡。</p>
            <a class="button button-sm" href="#/languages">
              前往語言資料庫
            </a>
          </EmptyState>
        )}
      </section>
    </div>
  );
}
