import type { TargetedKeyboardEvent } from 'preact';
import { useState } from 'preact/hooks';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { LANGUAGES } from '../data/languages';
import { FIELD_TEMPLATE_BY_ID } from '../data/fieldTemplates';

export function LanguagesPage() {
  const [selectedId, setSelectedId] = useState<string>('yue');
  const selectedLanguage = LANGUAGES.find((language) => language.id === selectedId) ?? LANGUAGES[0]!;
  const template = FIELD_TEMPLATE_BY_ID.get(selectedLanguage.fieldTemplateId);

  function handleTabKeyDown(event: TargetedKeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % LANGUAGES.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + LANGUAGES.length) % LANGUAGES.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = LANGUAGES.length - 1;

    if (nextIndex === null) return;
    const nextLanguage = LANGUAGES[nextIndex];
    if (!nextLanguage) return;

    event.preventDefault();
    setSelectedId(nextLanguage.id);
    document.getElementById(`lang-tab-${nextLanguage.id}`)?.focus();
  }

  return (
    <div class="page">
      <PageHeader
        title="語言資料庫"
        description="以語言標籤分頁管理詞彙。每個語言都有自己的欄位模板，切換標籤不會重新載入頁面。"
      />

      <div class="language-tabs" role="tablist" aria-label="語言">
        {LANGUAGES.map((language, index) => {
          const selected = language.id === selectedLanguage.id;
          return (
            <button
              key={language.id}
              id={`lang-tab-${language.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="language-panel"
              tabIndex={selected ? 0 : -1}
              class={`language-tab${selected ? ' is-selected' : ''}`}
              onClick={() => setSelectedId(language.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              style={{
                borderColor: selected ? language.color : undefined,
                backgroundColor: selected ? `${language.color}1f` : undefined,
                color: selected ? language.color : undefined,
              }}
            >
              {language.name}
            </button>
          );
        })}
      </div>

      <section
        class="panel language-panel"
        id="language-panel"
        role="tabpanel"
        aria-labelledby={`lang-tab-${selectedLanguage.id}`}
        tabIndex={0}
      >
        <header class="language-panel-header">
          <div class="language-identity">
            <span class="language-dot language-dot-lg" style={{ backgroundColor: selectedLanguage.color }} aria-hidden="true" />
            <div>
              <h2 class="language-title" lang={selectedLanguage.id} dir={selectedLanguage.direction}>
                {selectedLanguage.nativeName}
              </h2>
              <p class="language-subtitle">
                {selectedLanguage.name} · <code>{selectedLanguage.id}</code>
              </p>
            </div>
          </div>
          <div class="language-flags">
            <span class="badge">{selectedLanguage.direction === 'rtl' ? 'RTL 由右至左' : 'LTR 由左至右'}</span>
            <span class="badge">{template?.fields.length ?? 0} 個欄位</span>
          </div>
        </header>

        <div class="field-section">
          <h3 class="field-section-title">欄位模板</h3>
          <ul class="field-chip-list">
            {(template?.fields ?? []).map((field) => (
              <li class="field-chip" key={field.key}>
                <span class="field-label">{field.label}</span>
                <code class="field-key">{field.key}</code>
                {field.required ? <span class="field-required">必填</span> : null}
              </li>
            ))}
          </ul>
        </div>

        <EmptyState icon="▤" title="詞條列表將在 M3 加入">
          <p>
            這個分頁會顯示{selectedLanguage.name}的詞條列表、詞性／類型／標籤篩選與新增、編輯、刪除功能。
            RTL 語言會自動套用由右至左的文字方向。
          </p>
        </EmptyState>
      </section>
    </div>
  );
}
