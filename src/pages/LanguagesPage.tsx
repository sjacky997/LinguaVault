import type { TargetedKeyboardEvent } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useLocation, useParams } from 'wouter';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { EntryFormDialog } from '../components/EntryFormDialog';
import { ImportEntriesDialog } from '../components/ImportEntriesDialog';
import { PageHeader } from '../components/PageHeader';
import {
  deleteEntry,
  listEntriesByLanguage,
  listFieldTemplates,
  listLanguages,
  initializeDatabase,
} from '../db';
import { formatDateTime } from '../lib/format';
import { formatReadingLine, primaryMeaning, readingDisplays } from '../lib/entryDisplay';
import {
  buildLanguageEntriesExport,
  downloadJsonFile,
  languageEntriesFileName,
} from '../importExport/exportData';
import { parsePositions } from '../lib/pos';
import type { Entry, FieldTemplate, Language } from '../models/types';

type SortMode = 'created-desc' | 'headword-asc' | 'reading-asc';

interface EntryFilters {
  pos: string;
  type: string;
  tag: string;
}

const EMPTY_FILTERS: EntryFilters = { pos: '', type: '', tag: '' };

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'created-desc', label: '新增時間（新→舊）' },
  { value: 'headword-asc', label: '詞彙（A→Z）' },
  { value: 'reading-asc', label: '讀音（A→Z）' },
];

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

function sortEntries(entries: Entry[], mode: SortMode): Entry[] {
  return [...entries].sort((a, b) => {
    if (mode === 'headword-asc') {
      return a.headwordNormalized.localeCompare(b.headwordNormalized) || a.id.localeCompare(b.id);
    }
    if (mode === 'reading-asc') {
      return formatReadingLine(a).localeCompare(formatReadingLine(b)) || a.id.localeCompare(b.id);
    }
    return (
      b.createdAt.localeCompare(a.createdAt) ||
      b.updatedAt.localeCompare(a.updatedAt) ||
      a.id.localeCompare(b.id)
    );
  });
}

export function LanguagesPage() {
  const params = useParams<{ languageId?: string }>();
  const [, navigate] = useLocation();

  const [languages, setLanguages] = useState<Language[]>([]);
  const [templates, setTemplates] = useState<Map<string, FieldTemplate>>(new Map());
  const [entries, setEntries] = useState<Entry[]>([]);
  const [entriesLanguageId, setEntriesLanguageId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<EntryFilters>(EMPTY_FILTERS);
  const [sortMode, setSortMode] = useState<SortMode>('created-desc');
  const [entryForm, setEntryForm] = useState<{ entry: Entry | null } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Entry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [exportingEntries, setExportingEntries] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);

  const selectedLanguage =
    languages.find((language) => language.id === params.languageId) ?? languages[0];
  const template = selectedLanguage
    ? templates.get(selectedLanguage.fieldTemplateId)
    : undefined;

  useEffect(() => {
    let cancelled = false;
    initializeDatabase()
      .then(async () => {
        const [loadedLanguages, loadedTemplates] = await Promise.all([
          listLanguages(),
          listFieldTemplates(),
        ]);
        if (cancelled) return;
        setLanguages(loadedLanguages);
        setTemplates(
          new Map(loadedTemplates.map((item) => [item.id, item])),
        );
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : '無法載入語言資料。');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const languageId = selectedLanguage?.id;
    if (!languageId) return;
    let cancelled = false;
    setEntries([]);
    setLoading(true);
    setError(null);
    listEntriesByLanguage(languageId)
      .then((items) => {
        if (!cancelled) {
          setEntries(items);
          setEntriesLanguageId(languageId);
          setLoading(false);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : '無法載入詞條。');
          setEntriesLanguageId(languageId);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedLanguage?.id]);

  useEffect(() => {
    setFilters(EMPTY_FILTERS);
    setExportError(null);
    setExportMessage(null);
    setImportMessage(null);
    setImportDialogOpen(false);
  }, [selectedLanguage?.id]);

  async function refreshEntries() {
    if (!selectedLanguage) return;
    const items = await listEntriesByLanguage(selectedLanguage.id);
    setEntries(items);
    setEntriesLanguageId(selectedLanguage.id);
  }

  async function refreshLanguageData() {
    const [loadedLanguages, loadedTemplates] = await Promise.all([
      listLanguages(),
      listFieldTemplates(),
    ]);
    setLanguages(loadedLanguages);
    setTemplates(new Map(loadedTemplates.map((item) => [item.id, item])));
    if (!selectedLanguage) return;
    const items = await listEntriesByLanguage(selectedLanguage.id);
    setEntries(items);
    setEntriesLanguageId(selectedLanguage.id);
  }

  async function handleImported(message: string) {
    setImportDialogOpen(false);
    setImportMessage(message);
    setExportError(null);
    setExportMessage(null);
    await refreshLanguageData();
  }

  async function handleExportEntries() {
    if (!selectedLanguage || exportingEntries) return;
    setExportingEntries(true);
    setExportError(null);
    setExportMessage(null);
    setImportMessage(null);
    try {
      const bundle = await buildLanguageEntriesExport(selectedLanguage.id);
      const fileName = languageEntriesFileName(
        selectedLanguage.id,
        new Date(bundle.exportedAt),
      );
      downloadJsonFile(fileName, bundle);
      setExportMessage(`已匯出 ${fileName}（${bundle.entries.length} 個詞條）。`);
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : '詞條匯出失敗，請再試一次。');
    } finally {
      setExportingEntries(false);
    }
  }

  async function handleSaved(saved: Entry) {
    const wasEditing = Boolean(entryForm?.entry);
    setEntryForm(null);
    await refreshEntries();
    if (!wasEditing) {
      navigate(`/languages/${saved.languageId}/entries/${saved.id}`);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteEntry(pendingDelete.id);
      setPendingDelete(null);
      await refreshEntries();
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : '刪除失敗，請再試一次。');
    } finally {
      setDeleting(false);
    }
  }

  function handleTabKeyDown(event: TargetedKeyboardEvent<HTMLAnchorElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % languages.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + languages.length) % languages.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = languages.length - 1;
    if (nextIndex === null) return;
    const next = languages[nextIndex];
    if (!next) return;
    event.preventDefault();
    navigate(`/languages/${next.id}`);
    requestAnimationFrame(() => document.getElementById(`lang-tab-${next.id}`)?.focus());
  }

  const entriesForSelected = entriesLanguageId === selectedLanguage?.id ? entries : [];
  const isLoading = loading || Boolean(selectedLanguage && entriesLanguageId !== selectedLanguage.id);
  const posOptions = uniqueStrings([
    ...(template?.fields.find((field) => field.key === 'pos')?.options ?? []),
    ...entriesForSelected.flatMap((entry) => parsePositions(entry.pos)),
  ]);
  const typeOptions = uniqueStrings([
    ...(template?.fields.find((field) => field.key === 'type')?.options ?? []),
    ...entriesForSelected.map((entry) => entry.type ?? ''),
  ]);
  const tagOptions = uniqueStrings(entriesForSelected.flatMap((entry) => entry.tags));

  const filteredEntries = entriesForSelected.filter((entry) => {
    if (filters.pos && !parsePositions(entry.pos).includes(filters.pos)) return false;
    if (filters.type && entry.type !== filters.type) return false;
    if (filters.tag && !entry.tags.includes(filters.tag)) return false;
    return true;
  });
  const visibleEntries = sortEntries(filteredEntries, sortMode);
  const hasActiveFilters = Boolean(filters.pos || filters.type || filters.tag);

  return (
    <div class="page">
      <PageHeader
        title="語言資料庫"
        description="以語言標籤分頁管理詞彙。切換語言標籤不會重新載入頁面，表單欄位會依該語言的欄位模板顯示。"
      />

      {error ? (
        <p class="inline-alert" role="alert">
          {error}
        </p>
      ) : null}

      <div class="language-tabs" role="tablist" aria-label="語言">
        {languages.map((language, index) => {
          const selected = language.id === selectedLanguage?.id;
          return (
            <a
              key={language.id}
              id={`lang-tab-${language.id}`}
              href={`#/languages/${language.id}`}
              role="tab"
              aria-selected={selected}
              aria-controls="language-panel"
              tabIndex={selected ? 0 : -1}
              class={`language-tab${selected ? ' is-selected' : ''}`}
              onClick={(event) => {
                if (language.id === selectedLanguage?.id) event.preventDefault();
              }}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              style={{
                borderColor: selected ? language.color : undefined,
                backgroundColor: selected ? `${language.color}1f` : undefined,
              }}
            >
              {language.name}
            </a>
          );
        })}
      </div>

      {selectedLanguage ? (
        <section
          class="panel language-panel"
          id="language-panel"
          role="tabpanel"
          aria-labelledby={`lang-tab-${selectedLanguage.id}`}
          tabIndex={0}
        >
          <header class="language-panel-header">
            <div class="language-identity">
              <span
                class="language-dot language-dot-lg"
                style={{ backgroundColor: selectedLanguage.color }}
                aria-hidden="true"
              />
              <div>
                <h2 class="language-title" lang={selectedLanguage.id} dir={selectedLanguage.direction}>
                  {selectedLanguage.nativeName}
                </h2>
                <p class="language-subtitle">
                  {selectedLanguage.name} · <code>{selectedLanguage.id}</code>
                </p>
              </div>
            </div>
            <div class="language-panel-actions">
              <div class="language-flags">
                <span class="badge">
                  {selectedLanguage.direction === 'rtl' ? 'RTL 由右至左' : 'LTR 由左至右'}
                </span>
                <span class="badge">{template?.fields.length ?? 0} 個欄位</span>
              </div>
              <button
                type="button"
                class="button"
                onClick={() => {
                  setImportMessage(null);
                  setExportError(null);
                  setExportMessage(null);
                  setImportDialogOpen(true);
                }}
                disabled={!template}
                title="從 JSON 匯入此語言的詞條"
              >
                匯入詞條 JSON
              </button>
              <button
                type="button"
                class="button"
                onClick={() => void handleExportEntries()}
                disabled={
                  isLoading || !template || entriesForSelected.length === 0 || exportingEntries
                }
                title="匯出此語言全部詞條（不受目前篩選影響）"
              >
                {exportingEntries ? '匯出中…' : '匯出詞條 JSON'}
              </button>
              <button
                type="button"
                class="button button-primary"
                onClick={() => setEntryForm({ entry: null })}
                disabled={!template}
              >
                ＋ 新增詞條
              </button>
            </div>
          </header>

          {exportError ? (
            <p class="inline-alert" role="alert">
              詞條匯出失敗：{exportError}
            </p>
          ) : null}
          {exportMessage ? (
            <p class="settings-message" role="status">
              {exportMessage}
            </p>
          ) : null}
          {importMessage ? (
            <p class="settings-message" role="status">
              {importMessage}
            </p>
          ) : null}

          {template ? (
            <details class="template-details">
              <summary>欄位模板（{template.fields.length} 個欄位）</summary>
              <ul class="field-chip-list">
                {template.fields.map((field) => (
                  <li class="field-chip" key={field.key}>
                    <span class="field-label">{field.label}</span>
                    <code class="field-key">{field.key}</code>
                    {field.required ? <span class="field-required">必填</span> : null}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}

          <div class="entry-toolbar">
            <div class="entry-filters" role="group" aria-label="篩選詞條">
              <label class="filter-field">
                <span>詞性</span>
                <select
                  class="input"
                  value={filters.pos}
                  onChange={(event) =>
                    setFilters((previous) => ({ ...previous, pos: event.currentTarget.value }))
                  }
                >
                  <option value="">全部</option>
                  {posOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label class="filter-field">
                <span>類型</span>
                <select
                  class="input"
                  value={filters.type}
                  onChange={(event) =>
                    setFilters((previous) => ({ ...previous, type: event.currentTarget.value }))
                  }
                >
                  <option value="">全部</option>
                  {typeOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label class="filter-field">
                <span>標籤</span>
                <select
                  class="input"
                  value={filters.tag}
                  onChange={(event) =>
                    setFilters((previous) => ({ ...previous, tag: event.currentTarget.value }))
                  }
                  disabled={tagOptions.length === 0}
                >
                  <option value="">
                    {tagOptions.length === 0 ? '尚未有標籤，請先編輯詞條加入' : '全部'}
                  </option>
                  {tagOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div class="entry-sort">
              <label class="filter-field">
                <span>排序</span>
                <select
                  class="input"
                  value={sortMode}
                  onChange={(event) => setSortMode(event.currentTarget.value as SortMode)}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              {hasActiveFilters ? (
                <button
                  type="button"
                  class="button button-sm"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                >
                  清除篩選
                </button>
              ) : null}
            </div>
          </div>

          <div class="entry-list-header">
            <h3 class="section-title">詞條列表</h3>
            <p class="entry-count">
              {isLoading
                ? '載入中…'
                : hasActiveFilters
                  ? `顯示 ${visibleEntries.length} / ${entriesForSelected.length} 個詞條`
                  : `共 ${entriesForSelected.length} 個詞條`}
            </p>
          </div>

          {isLoading ? (
            <p class="panel-note">正在讀取 IndexedDB…</p>
          ) : visibleEntries.length === 0 ? (
            <EmptyState
              icon={hasActiveFilters ? '⌕' : '＋'}
              title={hasActiveFilters ? '找不到符合條件的詞條' : '這個語言還沒有詞條'}
            >
              <p>
                {hasActiveFilters
                  ? '請調整詞性、類型或標籤篩選條件。'
                  : '新增第一個詞條後，它會出現在這裡，並可用於搜尋、收藏與概念連結。'}
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  class="button button-sm"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                >
                  清除篩選
                </button>
              ) : (
                <button
                  type="button"
                  class="button button-primary"
                  onClick={() => setEntryForm({ entry: null })}
                  disabled={!template}
                >
                  ＋ 新增第一個詞條
                </button>
              )}
            </EmptyState>
          ) : (
            <ul class="entry-list">
              {visibleEntries.map((entry) => {
                const detailHref = `#/languages/${entry.languageId}/entries/${entry.id}`;
                const readings = template ? readingDisplays(entry, template) : [];
                return (
                  <li class="entry-card" key={entry.id}>
                    <div class="entry-card-main">
                      <div class="entry-card-head">
                        <a
                          class="entry-headword"
                          href={detailHref}
                          lang={entry.languageId}
                          dir={selectedLanguage.direction}
                        >
                          {entry.headword}
                        </a>
                        <div class="entry-badges">
                          {parsePositions(entry.pos).map((pos) => (
                            <span class="badge" key={pos}>
                              {pos}
                            </span>
                          ))}
                          {entry.type ? <span class="badge">{entry.type}</span> : null}
                        </div>
                      </div>
                      {readings.length > 0 ? (
                        <p class="entry-readings">
                          {readings.map((reading) => (
                            <span class="entry-reading" key={reading.key}>
                              <span class="entry-reading-label">{reading.label}</span>
                              <span class="entry-reading-value" dir={selectedLanguage.direction}>
                                {reading.value}
                              </span>
                            </span>
                          ))}
                        </p>
                      ) : null}
                      <p class="entry-meaning">{primaryMeaning(entry) || '尚未填寫意思'}</p>
                      <div class="entry-meta">
                        {entry.tags.length > 0 ? (
                          <span class="entry-tags">
                            {entry.tags.slice(0, 4).map((tag) => (
                              <span class="tag" key={tag}>
                                {tag}
                              </span>
                            ))}
                            {entry.tags.length > 4 ? (
                              <span class="entry-more-tags">+{entry.tags.length - 4}</span>
                            ) : null}
                          </span>
                        ) : null}
                        <time class="entry-date" dateTime={entry.createdAt}>
                          新增於 {formatDateTime(entry.createdAt)}
                        </time>
                      </div>
                    </div>
                    <div class="entry-card-actions">
                      <a class="button button-sm" href={detailHref}>
                        查看
                      </a>
                      <button
                        type="button"
                        class="button button-sm"
                        onClick={() => setEntryForm({ entry })}
                      >
                        編輯
                      </button>
                      <button
                        type="button"
                        class="button button-sm button-danger-quiet"
                        onClick={() => {
                          setDeleteError(null);
                          setPendingDelete(entry);
                        }}
                      >
                        刪除
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : (
        <p class="panel-note">載入語言資料中…</p>
      )}

      {entryForm && selectedLanguage && template ? (
        <EntryFormDialog
          language={selectedLanguage}
          template={template}
          entry={entryForm.entry}
          onClose={() => setEntryForm(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {importDialogOpen && selectedLanguage ? (
        <ImportEntriesDialog
          language={selectedLanguage}
          onClose={() => setImportDialogOpen(false)}
          onImported={(message) => void handleImported(message)}
        />
      ) : null}

      {pendingDelete ? (
        <ConfirmDialog
          title="刪除詞條"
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
            確定要刪除「<strong>{pendingDelete.headword}</strong>」嗎？此操作無法復原，相關的收藏與概念連結也會一併移除。
          </p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
