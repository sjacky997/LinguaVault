import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import {
  initializeDatabase,
  listConcepts,
  listEntries,
  listFieldTemplates,
  listLanguages,
} from '../db';
import { primaryMeaning, readingDisplays } from '../lib/entryDisplay';
import { parsePositions } from '../lib/pos';
import { SearchIndex } from '../search/searchIndex';
import type {
  SearchField,
  SearchResultItem,
  SearchWorkerRequest,
  SearchWorkerResponse,
} from '../search/types';
import type { Concept, Entry, FieldTemplate, Language } from '../models/types';

const FIELD_LABELS: Record<SearchField, string> = {
  headword: '詞彙',
  readings: '讀音',
  meanings: '釋義',
  examples: '例句',
  synonyms: '同義詞',
  antonyms: '反義詞',
  usage: '用法',
  etymology: '語源',
  tags: '標籤',
};

const SUGGESTIONS = ['你好', 'hello', 'こんにちは', 'مرحبا'];
const DEBOUNCE_MS = 200;

interface IndexInfo {
  documentCount: number;
  durationMs: number;
}

function formatMs(value: number): string {
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ms`;
}

export function SearchPage() {
  const [languages, setLanguages] = useState<Language[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [templates, setTemplates] = useState<Map<string, FieldTemplate>>(new Map());
  const [concepts, setConcepts] = useState<Concept[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [languageId, setLanguageId] = useState('all');
  const [foldDiacritics, setFoldDiacritics] = useState(false);

  const [indexStatus, setIndexStatus] = useState<'idle' | 'building' | 'ready' | 'error'>(
    'idle',
  );
  const [indexError, setIndexError] = useState<string | null>(null);
  const [indexInfo, setIndexInfo] = useState<IndexInfo | null>(null);

  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchTiming, setSearchTiming] = useState<number | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const fallbackIndexRef = useRef<SearchIndex | null>(null);
  const requestIdRef = useRef(0);
  const latestSearchIdRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    initializeDatabase()
      .then(async () => {
        const [loadedLanguages, loadedEntries, loadedConcepts, loadedTemplates] =
          await Promise.all([
            listLanguages(),
            listEntries(),
            listConcepts(),
            listFieldTemplates(),
          ]);
        if (cancelled) return;
        setLanguages(loadedLanguages);
        setEntries(loadedEntries);
        setConcepts(loadedConcepts);
        setTemplates(new Map(loadedTemplates.map((template) => [template.id, template])));
        setDataLoading(false);
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setDataError(cause instanceof Error ? cause.message : '無法載入搜尋資料。');
          setDataLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (dataLoading || dataError) return;

    setIndexStatus('building');
    setIndexError(null);
    setIndexInfo(null);

    let worker: Worker | null = null;
    let built = false;
    const buildId = ++requestIdRef.current;

    function buildFallback() {
      if (worker) {
        worker.onmessage = null;
        worker.onerror = null;
        worker.terminate();
        worker = null;
      }
      if (workerRef.current) workerRef.current = null;
      try {
        const started = performance.now();
        const index = new SearchIndex(entries);
        fallbackIndexRef.current = index;
        setIndexStatus('ready');
        setIndexInfo({
          documentCount: index.documentCount,
          durationMs: performance.now() - started,
        });
      } catch (cause) {
        setIndexStatus('error');
        setIndexError(cause instanceof Error ? cause.message : '無法建立搜尋索引。');
      }
    }

    if (typeof Worker !== 'undefined') {
      try {
        worker = new Worker(new URL('../search/search.worker.ts', import.meta.url), {
          type: 'module',
        });
      } catch {
        worker = null;
      }
    }

    if (!worker) {
      buildFallback();
      return () => {
        fallbackIndexRef.current = null;
      };
    }

    const currentWorker = worker;
    workerRef.current = currentWorker;

    currentWorker.onmessage = (event: MessageEvent<SearchWorkerResponse>) => {
      const message = event.data;
      if (message.type === 'ready') {
        if (message.requestId !== buildId) return;
        built = true;
        setIndexStatus('ready');
        setIndexInfo({
          documentCount: message.documentCount,
          durationMs: message.durationMs,
        });
        return;
      }

      if (message.type === 'results') {
        if (message.requestId !== latestSearchIdRef.current) return;
        setSearchResults(message.results);
        setSearchTiming(message.durationMs);
        setSearching(false);
        setSearchError(null);
        return;
      }

      if (message.phase === 'build') {
        buildFallback();
        return;
      }
      if (message.requestId === latestSearchIdRef.current) {
        setSearching(false);
        setSearchError(message.message);
      }
    };

    currentWorker.onerror = () => {
      if (!built) buildFallback();
      else {
        setSearching(false);
        setSearchError('搜尋 Worker 發生錯誤。');
      }
    };

    currentWorker.postMessage({
      type: 'build',
      requestId: buildId,
      entries,
    } satisfies SearchWorkerRequest);

    return () => {
      currentWorker.onmessage = null;
      currentWorker.onerror = null;
      currentWorker.terminate();
      if (workerRef.current === currentWorker) workerRef.current = null;
      fallbackIndexRef.current = null;
    };
  }, [dataLoading, dataError, entries]);

  useEffect(() => {
    if (!debouncedQuery) {
      latestSearchIdRef.current = 0;
      setSearchResults([]);
      setSearchTiming(null);
      setSearching(false);
      setSearchError(null);
      return;
    }

    if (indexStatus === 'building' || dataLoading) {
      setSearching(true);
      return;
    }
    if (indexStatus !== 'ready') {
      setSearching(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    latestSearchIdRef.current = requestId;
    setSearching(true);
    setSearchResults([]);
    setSearchTiming(null);
    setSearchError(null);

    const languageFilter = languageId === 'all' ? null : languageId;
    if (workerRef.current) {
      workerRef.current.postMessage({
        type: 'search',
        requestId,
        query: debouncedQuery,
        languageId: languageFilter,
        foldDiacritics,
      } satisfies SearchWorkerRequest);
      return;
    }

    const fallback = fallbackIndexRef.current;
    if (!fallback) {
      setSearching(false);
      setSearchError('搜尋索引尚未準備好。');
      return;
    }

    const started = performance.now();
    try {
      const results = fallback.search(debouncedQuery, {
        languageId: languageFilter,
        foldDiacritics,
      });
      if (latestSearchIdRef.current !== requestId) return;
      setSearchResults(results);
      setSearchTiming(performance.now() - started);
      setSearching(false);
    } catch (cause) {
      if (latestSearchIdRef.current === requestId) {
        setSearching(false);
        setSearchError(cause instanceof Error ? cause.message : '搜尋失敗。');
      }
    }
  }, [debouncedQuery, languageId, foldDiacritics, indexStatus, dataLoading]);

  const entryById = useMemo(() => new Map(entries.map((entry) => [entry.id, entry])), [entries]);
  const languageById = useMemo(
    () => new Map(languages.map((language) => [language.id, language])),
    [languages],
  );

  const groupedResults = useMemo(() => {
    const byLanguage = new Map<string, SearchResultItem[]>();
    for (const result of searchResults) {
      const list = byLanguage.get(result.languageId) ?? [];
      list.push(result);
      byLanguage.set(result.languageId, list);
    }
    return languages.flatMap((language) => {
      const results = byLanguage.get(language.id);
      return results && results.length > 0 ? [{ language, results }] : [];
    });
  }, [searchResults, languages]);

  const matchedConcepts = useMemo(() => {
    const matchedIds = new Set(searchResults.map((result) => result.id));
    return concepts.filter((concept) => concept.entryIds.some((id) => matchedIds.has(id)));
  }, [concepts, searchResults]);

  let indexStatusLabel = '等待載入資料…';
  if (indexStatus === 'building') indexStatusLabel = '正在建立搜尋索引…';
  else if (indexStatus === 'ready' && indexInfo) {
    indexStatusLabel = `索引就緒：${indexInfo.documentCount} 個詞條 · 建立 ${formatMs(indexInfo.durationMs)}`;
  } else if (indexStatus === 'error') indexStatusLabel = '索引建立失敗';

  const showEmptyPrompt = !debouncedQuery && !dataLoading && !dataError;

  return (
    <div class="page">
      <PageHeader
        title="搜尋"
        description="輸入任何已收錄的詞、讀音、釋義、例句、同義詞、反義詞、用法或標籤。搜尋索引由 Web Worker 在背景建立。"
      />

      {dataError ? (
        <p class="inline-alert" role="alert">
          載入搜尋資料失敗：{dataError}
        </p>
      ) : null}

      <section class="panel search-panel">
        <div class="search-controls">
          <div class="search-main-field">
            <label class="sr-only" for="search-query">
              搜尋詞條
            </label>
            <div class="search-input-wrap">
              <span class="search-icon" aria-hidden="true">
                ⌕
              </span>
              <input
                id="search-query"
                type="search"
                class="input search-input"
                placeholder="搜尋詞彙、讀音、釋義、例句或標籤…"
                value={query}
                onInput={(event) => setQuery(event.currentTarget.value)}
                autoFocus
                autoComplete="off"
                spellcheck={false}
              />
            </div>
            <p class="search-note">
              會忽略大小寫、空白與標點；中日韓泰等文字以字元 n-gram 支援子串搜尋。
            </p>
          </div>

          <label class="filter-field search-language-field">
            <span>語言</span>
            <select
              class="input"
              value={languageId}
              onChange={(event) => setLanguageId(event.currentTarget.value)}
            >
              <option value="all">全部語言</option>
              {languages.map((language) => (
                <option key={language.id} value={language.id}>
                  {language.name}
                </option>
              ))}
            </select>
          </label>

          <label class="search-toggle" title="忽略拉丁、阿拉伯、希伯來等語言的附加符號">
            <input
              type="checkbox"
              checked={foldDiacritics}
              onChange={(event) => setFoldDiacritics(event.currentTarget.checked)}
            />
            <span>忽略變音符號</span>
          </label>
        </div>

        <div class="search-status-row">
          <span class="search-index-status">{indexStatusLabel}</span>
          {searching ? <span class="search-searching">搜尋中…</span> : null}
        </div>
      </section>

      {indexError ? (
        <p class="inline-alert" role="alert">
          搜尋索引建立失敗：{indexError}
        </p>
      ) : null}
      {searchError ? (
        <p class="inline-alert" role="alert">
          搜尋失敗：{searchError}
        </p>
      ) : null}

      {showEmptyPrompt ? (
        <EmptyState icon="⌕" title="輸入詞彙、讀音或釋義開始搜尋">
          <p>
            可以先試試下面的詞，或輸入你自己的詞彙。索引會搜尋詞彙、讀音、釋義、例句、同義詞、反義詞、用法與標籤。
          </p>
          <div class="search-suggestions">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                class="button button-sm"
                onClick={() => setQuery(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </EmptyState>
      ) : null}

      {dataLoading ? (
        <section class="panel">
          <p class="panel-note">正在載入詞條與語言資料…</p>
        </section>
      ) : null}

      {debouncedQuery && searching && searchResults.length === 0 ? (
        <section class="panel" aria-live="polite">
          <p class="panel-note">正在搜尋…</p>
        </section>
      ) : null}

      {debouncedQuery &&
      indexStatus === 'ready' &&
      !searching &&
      !searchError &&
      searchResults.length === 0 &&
      !dataLoading ? (
        <EmptyState icon="⌕" title="找不到符合的詞條">
          <p>可以調整關鍵字、切換語言篩選，或試著勾選／取消「忽略變音符號」。</p>
        </EmptyState>
      ) : null}

      {debouncedQuery && indexStatus === 'ready' && !searching && searchResults.length > 0 ? (
        <p class="search-summary" role="status" aria-live="polite">
          找到 <strong>{searchResults.length}</strong> 個詞條
          {searchTiming !== null ? ` · 搜尋 ${formatMs(searchTiming)}` : ''}
        </p>
      ) : null}

      {debouncedQuery && indexStatus === 'ready' && !searching && searchResults.length > 0 ? (
        <div class="search-results">
          {groupedResults.map(({ language, results }) => (
            <section class="panel search-result-group" key={language.id}>
              <header class="search-group-header">
                <span
                  class="language-dot"
                  style={{ backgroundColor: language.color }}
                  aria-hidden="true"
                />
                <h2 class="search-group-title">{language.name}</h2>
                <span class="badge">{results.length} 筆</span>
              </header>
              <ul class="search-result-list">
                {results.map((result) => {
                  const entry = entryById.get(result.id);
                  if (!entry) return null;
                  const template = templates.get(language.fieldTemplateId);
                  const readings = template ? readingDisplays(entry, template) : [];
                  return (
                    <li class="search-result" key={result.id}>
                      <div class="search-result-main">
                        <div class="search-result-head">
                          <a
                            class="entry-headword"
                            href={`#/languages/${entry.languageId}/entries/${entry.id}`}
                            lang={entry.languageId}
                            dir={language.direction}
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
                                <span class="entry-reading-value" dir={language.direction}>
                                  {reading.value}
                                </span>
                              </span>
                            ))}
                          </p>
                        ) : null}
                        <p class="entry-meaning">{primaryMeaning(entry) || '尚未填寫意思'}</p>
                        <div class="search-match-fields">
                          <span class="search-match-label">符合欄位</span>
                          {result.matchedFields.map((field) => (
                            <span class="matched-field" key={field}>
                              {FIELD_LABELS[field]}
                            </span>
                          ))}
                        </div>
                      </div>
                      <a
                        class="button button-sm search-result-action"
                        href={`#/languages/${entry.languageId}/entries/${entry.id}`}
                      >
                        查看
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : null}

      {debouncedQuery &&
      indexStatus === 'ready' &&
      !searching &&
      searchResults.length > 0 &&
      matchedConcepts.length > 0 ? (
        <section class="panel">
          <header class="panel-header">
            <h2 class="panel-title">概念連結</h2>
          </header>
          <div class="concept-list">
            {matchedConcepts.map((concept) => (
              <div class="concept-block" key={concept.id}>
                <h3 class="concept-label">{concept.label}</h3>
                <ul class="concept-links">
                  {concept.entryIds.map((entryId) => {
                    const entry = entryById.get(entryId);
                    if (!entry) return null;
                    const language = languageById.get(entry.languageId);
                    return (
                      <li key={entryId}>
                        <a
                          href={`#/languages/${entry.languageId}/entries/${entry.id}`}
                          lang={entry.languageId}
                        >
                          <span class="concept-language">
                            {language?.name ?? entry.languageId}
                          </span>
                          <span
                            class="concept-headword"
                            lang={entry.languageId}
                            dir={language?.direction}
                          >
                            {entry.headword}
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
