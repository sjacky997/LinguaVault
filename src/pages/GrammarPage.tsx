import { useEffect, useMemo, useState } from 'preact/hooks';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { GrammarFormDialog } from '../components/GrammarFormDialog';
import { PageHeader } from '../components/PageHeader';
import {
  deleteGrammar,
  initializeDatabase,
  listGrammars,
  listLanguages,
} from '../db';
import {
  buildLanguageGrammarExport,
  downloadJsonFile,
  languageGrammarFileName,
} from '../importExport/exportData';
import { formatDateTime } from '../lib/format';
import { groupGrammars } from '../lib/grammarGroups';
import type { Grammar, Language } from '../models/types';

export function GrammarPage() {
  const [grammars, setGrammars] = useState<Grammar[]>([]);
  const [languages, setLanguages] = useState<Language[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [languageFilter, setLanguageFilter] = useState('all');
  const [formState, setFormState] = useState<{ grammar: Grammar | null } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Grammar | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [exportingGrammar, setExportingGrammar] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    initializeDatabase()
      .then(async () => {
        const [loadedLanguages, loadedGrammars] = await Promise.all([
          listLanguages(),
          listGrammars(),
        ]);
        if (cancelled) return;
        setLanguages(loadedLanguages);
        setGrammars(loadedGrammars);
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : '無法載入語法資料。');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function refreshGrammars() {
    setGrammars(await listGrammars());
  }

  useEffect(() => {
    setExportError(null);
    setExportMessage(null);
  }, [languageFilter]);

  async function handleExportGrammar() {
    if (exportingGrammar) return;
    setExportingGrammar(true);
    setExportError(null);
    setExportMessage(null);
    try {
      const languageId = languageFilter === 'all' ? null : languageFilter;
      const bundle = await buildLanguageGrammarExport(languageId);
      const fileName = languageGrammarFileName(languageId, new Date(bundle.exportedAt));
      downloadJsonFile(fileName, bundle);
      setExportMessage(`已匯出 ${fileName}（${bundle.grammars.length} 個語法點）。`);
    } catch (cause) {
      setExportError(
        cause instanceof Error ? cause.message : '語法匯出失敗，請再試一次。',
      );
    } finally {
      setExportingGrammar(false);
    }
  }

  async function handleSaved(saved: Grammar) {
    setFormState(null);
    await refreshGrammars();
    if (languageFilter !== 'all' && languageFilter !== saved.languageId) {
      setLanguageFilter(saved.languageId);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteGrammar(pendingDelete.id);
      setPendingDelete(null);
      await refreshGrammars();
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : '刪除失敗，請再試一次。');
    } finally {
      setDeleting(false);
    }
  }

  const groups = useMemo(() => groupGrammars(grammars, languages), [grammars, languages]);
  const visibleGroups = groups.filter(
    (group) => languageFilter === 'all' || group.language.id === languageFilter,
  );
  const displayedCount = visibleGroups.reduce((sum, group) => sum + group.grammars.length, 0);
  const hasAnyGrammars = grammars.length > 0;
  const hasActiveFilter = languageFilter !== 'all';
  const defaultLanguageId =
    languageFilter === 'all' ? languages[0]?.id : languageFilter;

  return (
    <div class="page">
      <PageHeader
        title="語法"
        description="按語言記錄語法點：標題、結構公式、解釋與例句。語法量會計入 Dashboard。"
      />

      {error ? (
        <p class="inline-alert" role="alert">
          載入語法資料失敗：{error}
        </p>
      ) : null}

      <section class="panel grammar-toolbar">
        <div class="grammar-toolbar-row">
          <label class="filter-field grammar-filter">
            <span>語言</span>
            <select
              id="grammar-language-filter"
              class="input"
              value={languageFilter}
              onChange={(event) => setLanguageFilter(event.currentTarget.value)}
            >
              <option value="all">全部語言</option>
              {languages.map((language) => (
                <option key={language.id} value={language.id}>
                  {language.name}
                </option>
              ))}
            </select>
          </label>
          <div class="grammar-toolbar-actions">
            <button
              type="button"
              class="button"
              onClick={() => void handleExportGrammar()}
              disabled={loading || displayedCount === 0 || exportingGrammar}
              title={
                languageFilter === 'all'
                  ? '匯出全部語言的語法點'
                  : '匯出此語言全部語法點'
              }
            >
              {exportingGrammar ? '匯出中…' : '匯出語法 JSON'}
            </button>
            <button
              type="button"
              class="button button-primary"
              onClick={() => setFormState({ grammar: null })}
            >
              ＋ 新增語法點
            </button>
          </div>
        </div>
        {exportError ? (
          <p class="inline-alert" role="alert">
            語法匯出失敗：{exportError}
          </p>
        ) : null}
        {exportMessage ? (
          <p class="settings-message" role="status">
            {exportMessage}
          </p>
        ) : null}
      </section>

      {loading ? (
        <section class="panel">
          <p class="panel-note">正在讀取語法資料…</p>
        </section>
      ) : visibleGroups.length === 0 ? (
        <EmptyState
          icon="文"
          title={hasAnyGrammars ? '這個語言還沒有語法點' : '還沒有語法點'}
        >
          <p>
            {hasAnyGrammars
              ? '可以切換到其他語言，或為這個語言新增第一個語法點。'
              : '新增第一個語法點後，它會按語言分組顯示在這裡，並計入 Dashboard 的語法數量。'}
          </p>
          <div class="grammar-empty-actions">
            {hasActiveFilter ? (
              <button
                type="button"
                class="button"
                onClick={() => setLanguageFilter('all')}
              >
                顯示全部語言
              </button>
            ) : null}
            <button
              type="button"
              class="button button-primary"
              onClick={() => setFormState({ grammar: null })}
            >
              ＋ 新增語法點
            </button>
          </div>
        </EmptyState>
      ) : (
        <>
          <p class="grammar-summary">
            {hasActiveFilter
              ? `顯示 ${displayedCount} 個語法點`
              : `共 ${grammars.length} 個語法點 · ${groups.length} 種語言`}
          </p>
          <div class="grammar-groups">
            {visibleGroups.map(({ language, grammars: items }) => (
              <section class="panel grammar-group" key={language.id}>
                <header class="grammar-group-header">
                  <span
                    class="language-dot"
                    style={{ backgroundColor: language.color }}
                    aria-hidden="true"
                  />
                  <h2 class="grammar-group-title">{language.name}</h2>
                  <span class="badge">{items.length} 筆</span>
                </header>
                <ul class="grammar-list">
                  {items.map((grammar) => (
                    <li class="grammar-card" key={grammar.id}>
                      <div class="grammar-main">
                        <h3
                          class="grammar-title"
                          lang={language.id}
                          dir={language.direction}
                        >
                          {grammar.title}
                        </h3>
                        <p class="grammar-structure">
                          <code dir={language.direction}>{grammar.structure}</code>
                        </p>
                        <p class="grammar-explanation">
                          {grammar.explanation || '尚未填寫解釋。'}
                        </p>

                        {grammar.examples.length > 0 ? (
                          <ul class="example-list grammar-examples">
                            {grammar.examples.map((example, index) => (
                              <li class="example-item" key={index}>
                                <p
                                  class="example-text"
                                  lang={language.id}
                                  dir={language.direction}
                                >
                                  {example.text}
                                </p>
                                {example.translation ? (
                                  <p class="example-translation">{example.translation}</p>
                                ) : null}
                                {example.source ? (
                                  <p class="example-source">— {example.source}</p>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p class="grammar-empty-examples">尚未加入例句。</p>
                        )}

                        {grammar.tags.length > 0 ? (
                          <div class="grammar-tags">
                            <span class="grammar-tags-label">標籤</span>
                            {grammar.tags.map((tag) => (
                              <span class="tag" key={tag}>
                                {tag}
                              </span>
                            ))}
                          </div>
                        ) : null}

                        <p class="grammar-meta">
                          更新於 {formatDateTime(grammar.updatedAt)}
                        </p>
                      </div>
                      <div class="grammar-actions">
                        <button
                          type="button"
                          class="button button-sm"
                          onClick={() => setFormState({ grammar })}
                        >
                          編輯
                        </button>
                        <button
                          type="button"
                          class="button button-sm button-danger-quiet"
                          onClick={() => {
                            setDeleteError(null);
                            setPendingDelete(grammar);
                          }}
                        >
                          刪除
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}

      {formState ? (
        <GrammarFormDialog
          languages={languages}
          grammar={formState.grammar}
          defaultLanguageId={defaultLanguageId}
          onClose={() => setFormState(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {pendingDelete ? (
        <ConfirmDialog
          title="刪除語法點"
          confirmLabel="刪除"
          danger
          busy={deleting}
          error={deleteError}
          onCancel={() => {
            if (!deleting) setPendingDelete(null);
          }}
          onConfirm={() => void confirmDelete()}
        >
          <p>
            確定要刪除語法點「<strong>{pendingDelete.title}</strong>」嗎？此操作無法復原。
          </p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
