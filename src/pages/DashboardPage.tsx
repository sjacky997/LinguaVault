import { PageHeader } from '../components/PageHeader';
import { LANGUAGES } from '../data/languages';

const STATS = [
  { label: '總詞條數', value: 0, hint: 'M3 起可新增' },
  { label: '總語法數', value: 0, hint: 'M6 起可新增' },
  { label: '總收藏數', value: 0, hint: 'M5 起可收藏' },
  { label: '啟用語言數', value: LANGUAGES.filter((language) => language.enabled).length, hint: '共 19 種語言' },
];

const NEXT_STEPS = [
  { milestone: 'M2', title: '資料層', text: 'IndexedDB schema、內建語言的讀取與第一批詞庫 JSON。' },
  { milestone: 'M3', title: '詞條管理', text: '語言標籤分頁、詞條新增／編輯／刪除與欄位模板。' },
  { milestone: 'M4', title: '跨欄位搜尋', text: '以 Web Worker 建立索引，搜尋詞彙、讀音、釋義與例句。' },
];

export function DashboardPage() {
  return (
    <div class="page">
      <PageHeader
        title="Dashboard"
        description="一眼掌握各語言的詞彙量、語法量與收藏進度。目前為 M1 骨架，統計會在有資料後即時更新。"
      />

      <section class="stat-grid" aria-label="統計摘要">
        {STATS.map((stat) => (
          <article class="stat-card" key={stat.label}>
            <p class="stat-label">{stat.label}</p>
            <p class="stat-value">{stat.value}</p>
            <p class="stat-hint">{stat.hint}</p>
          </article>
        ))}
      </section>

      <div class="dashboard-grid">
        <section class="panel">
          <header class="panel-header">
            <h2 class="panel-title">下一步</h2>
            <span class="badge">M1 骨架</span>
          </header>
          <ol class="milestone-list">
            {NEXT_STEPS.map((step) => (
              <li class="milestone-item" key={step.milestone}>
                <span class="milestone-badge">{step.milestone}</span>
                <div>
                  <p class="milestone-title">{step.title}</p>
                  <p class="milestone-text">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section class="panel">
          <header class="panel-header">
            <h2 class="panel-title">語言庫</h2>
            <a class="text-link" href="#/languages">
              查看全部 →
            </a>
          </header>
          <ul class="language-chip-list">
            {LANGUAGES.map((language) => (
              <li key={language.id}>
                <a class="language-chip" href="#/languages">
                  <span class="language-dot" style={{ backgroundColor: language.color }} aria-hidden="true" />
                  {language.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section class="panel">
        <header class="panel-header">
          <h2 class="panel-title">最近新增詞條</h2>
        </header>
        <div class="placeholder-chart" aria-hidden="true">
          <div class="placeholder-bars">
            {[38, 62, 46, 78, 54, 88, 68, 42, 72, 58].map((height, index) => (
              <span key={index} style={{ height: `${height}%` }} />
            ))}
          </div>
        </div>
        <p class="panel-note">圖表將於 M7 以 Chart.js 實作；目前顯示的是佔位視覺。</p>
      </section>
    </div>
  );
}
