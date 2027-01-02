import { useEffect, useState } from 'preact/hooks';
import { useLocation, useParams } from 'wouter';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { EntryFormDialog } from '../components/EntryFormDialog';
import {
  addFavorite,
  deleteEntry,
  getConceptsForEntry,
  getEntry,
  getFavorite,
  getFieldTemplate,
  getLanguage,
  initializeDatabase,
  listLanguages,
  removeFavorite,
} from '../db';
import { formatDateTime } from '../lib/format';
import { parsePositions } from '../lib/pos';
import { readingDisplays } from '../lib/entryDisplay';
import { meaningLanguageLabel } from '../lib/meaningLanguages';
import type { Concept, Entry, EntrySource, FieldTemplate, Language } from '../models/types';

interface RelatedConcept {
  concept: Concept;
  entries: Entry[];
}

interface DetailData {
  entry: Entry;
  language: Language;
  template?: FieldTemplate;
  favorite: boolean;
  concepts: RelatedConcept[];
  languagesById: Map<string, Language>;
}

const SOURCE_LABELS: Record<EntrySource, string> = {
  builtin: '內建',
  manual: '手動',
  import: '匯入',
};

export function EntryDetailPage() {
  const params = useParams<{ languageId: string; entryId: string }>();
  const [, navigate] = useLocation();
  const languageId = params.languageId;
  const entryId = params.entryId;

  const [data, setData] = useState<DetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [favoriteError, setFavoriteError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setData(null);

    async function load() {
      await initializeDatabase();
      const [entry, language] = await Promise.all([getEntry(entryId), getLanguage(languageId)]);
      if (!entry) throw new Error('找不到這個詞條，可能已被刪除。');
      if (!language) throw new Error('找不到對應的語言資料。');

      const template = await getFieldTemplate(language.fieldTemplateId);
      const [favorite, conceptList, allLanguages] = await Promise.all([
        getFavorite(entryId),
        getConceptsForEntry(entryId),
        listLanguages(),
      ]);

      const concepts = await Promise.all(
        conceptList.map(async (concept) => {
          const relatedIds = concept.entryIds.filter((id) => id !== entryId);
          const related = await Promise.all(relatedIds.map((id) => getEntry(id)));
          return {
            concept,
            entries: related.filter((item): item is Entry => item !== undefined),
          };
        }),
      );

      if (cancelled) return;
      setData({
        entry,
        language,
        template,
        favorite: Boolean(favorite),
        concepts,
        languagesById: new Map(allLanguages.map((item) => [item.id, item])),
      });
    }

    load()
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : '無法載入詞條。');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [languageId, entryId]);

  async function toggleFavorite() {
    if (!data || favoriteBusy) return;
    setFavoriteBusy(true);
    setFavoriteError(null);
    try {
      if (data.favorite) {
        await removeFavorite(data.entry.id);
        setData((previous) => (previous ? { ...previous, favorite: false } : previous));
      } else {
        await addFavorite(data.entry.id);
        setData((previous) => (previous ? { ...previous, favorite: true } : previous));
      }
    } catch (cause) {
      setFavoriteError(cause instanceof Error ? cause.message : '無法更新收藏狀態。');
    } finally {
      setFavoriteBusy(false);
    }
  }

  async function confirmDelete() {
    if (!data) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteEntry(data.entry.id);
      navigate(`/languages/${data.language.id}`);
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : '刪除失敗，請再試一次。');
    } finally {
      setDeleting(false);
    }
  }

  const dataMatchesRoute = !data || (data.entry.id === entryId && data.language.id === languageId);
  if (loading || !dataMatchesRoute) {
    return (
      <div class="page">
        <p class="panel-note">正在讀取詞條…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div class="page">
        <EmptyState icon="？" title="找不到詞條">
          <p>{error ?? '找不到這個詞條。'}</p>
          <p>
            <a class="text-link" href={`#/languages/${languageId}`}>
              返回語言資料庫
            </a>
          </p>
        </EmptyState>
      </div>
    );
  }

  const { entry, language, template, favorite, concepts, languagesById } = data;
  const readings = template ? readingDisplays(entry, template) : [];
  const meaningGroups = Object.entries(entry.meanings);

  return (
    <div class="page">
      <a class="back-link" href={`#/languages/${language.id}`}>
        ← 返回 {language.name}
      </a>

      <section class="panel entry-hero">
        <div class="entry-hero-main">
          <p class="eyebrow">
            {language.name} · <code>{language.id}</code> ·{' '}
            {language.direction === 'rtl' ? 'RTL' : 'LTR'}
          </p>
          <h1 class="entry-detail-headword" lang={language.id} dir={language.direction}>
            {entry.headword}
          </h1>
          {readings.length > 0 ? (
            <p class="entry-detail-readings">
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
          <div class="entry-badges">
            {parsePositions(entry.pos).map((pos) => (
              <span class="badge" key={pos}>
                {pos}
              </span>
            ))}
            {entry.type ? <span class="badge">{entry.type}</span> : null}
            {entry.tags.map((tag) => (
              <span class="tag" key={tag}>
                {tag}
              </span>
            ))}
          </div>
        </div>
        <div class="entry-hero-actions">
          <button
            type="button"
            class={`button favorite-button${favorite ? ' is-favorite' : ''}`}
            onClick={() => void toggleFavorite()}
            aria-pressed={favorite}
            disabled={favoriteBusy}
          >
            {favorite ? '♥ 已收藏' : '♡ 收藏'}
          </button>
          <button
            type="button"
            class="button"
            onClick={() => setEditing(true)}
            disabled={!template}
          >
            編輯
          </button>
          <button
            type="button"
            class="button button-danger-quiet"
            onClick={() => {
              setDeleteError(null);
              setDeleteOpen(true);
            }}
          >
            刪除
          </button>
        </div>
        {favoriteError ? (
          <p class="inline-alert" role="alert">
            {favoriteError}
          </p>
        ) : null}
      </section>

      <div class="entry-detail-grid">
        <div class="entry-detail-main">
          <section class="panel">
            <header class="panel-header">
              <h2 class="panel-title">意思</h2>
            </header>
            {meaningGroups.length > 0 ? (
              <dl class="meaning-list">
                {meaningGroups.map(([code, values]) => (
                  <div class="meaning-group" key={code}>
                    <dt>
                      {meaningLanguageLabel(code)} <code>{code}</code>
                    </dt>
                    <dd>
                      <ul>
                        {values.map((value, index) => (
                          <li key={index}>{value}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p class="panel-note">尚未填寫意思。</p>
            )}
          </section>

          <section class="panel">
            <header class="panel-header">
              <h2 class="panel-title">例句</h2>
            </header>
            {entry.examples.length > 0 ? (
              <ul class="example-list">
                {entry.examples.map((example, index) => (
                  <li class="example-item" key={index}>
                    <p class="example-text" lang={language.id} dir={language.direction}>
                      {example.text}
                    </p>
                    {example.translation ? (
                      <p class="example-translation">{example.translation}</p>
                    ) : null}
                    {example.source ? <p class="example-source">— {example.source}</p> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p class="panel-note">尚未填寫例句。</p>
            )}
          </section>
        </div>

        <aside class="entry-detail-side">
          <section class="panel">
            <header class="panel-header">
              <h2 class="panel-title">詞彙資訊</h2>
            </header>
            <dl class="detail-list">
              <div>
                <dt>詞性</dt>
                <dd>{entry.pos || '—'}</dd>
              </div>
              <div>
                <dt>類型</dt>
                <dd>{entry.type || '—'}</dd>
              </div>
              <div>
                <dt>同義詞</dt>
                <dd>{entry.synonyms.length > 0 ? entry.synonyms.join('、') : '—'}</dd>
              </div>
              <div>
                <dt>反義詞</dt>
                <dd>{entry.antonyms.length > 0 ? entry.antonyms.join('、') : '—'}</dd>
              </div>
              <div>
                <dt>用法</dt>
                <dd>{entry.usage || '—'}</dd>
              </div>
              <div>
                <dt>語源</dt>
                <dd>{entry.etymology || '—'}</dd>
              </div>
              <div>
                <dt>標籤</dt>
                <dd>
                  {entry.tags.length > 0 ? (
                    <span class="entry-tags">
                      {entry.tags.map((tag) => (
                        <span class="tag" key={tag}>
                          {tag}
                        </span>
                      ))}
                    </span>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div>
                <dt>來源</dt>
                <dd>{SOURCE_LABELS[entry.source]}</dd>
              </div>
              <div>
                <dt>新增時間</dt>
                <dd>{formatDateTime(entry.createdAt)}</dd>
              </div>
              <div>
                <dt>更新時間</dt>
                <dd>{formatDateTime(entry.updatedAt)}</dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      <section class="panel">
        <header class="panel-header">
          <h2 class="panel-title">概念連結</h2>
        </header>
        {concepts.length > 0 ? (
          <div class="concept-list">
            {concepts.map(({ concept, entries }) => (
              <div class="concept-block" key={concept.id}>
                <h3 class="concept-label">{concept.label}</h3>
                {entries.length > 0 ? (
                  <ul class="concept-links">
                    {entries.map((related) => {
                      const relatedLanguage = languagesById.get(related.languageId);
                      return (
                        <li key={related.id}>
                          <a
                            href={`#/languages/${related.languageId}/entries/${related.id}`}
                            lang={related.languageId}
                          >
                            <span class="concept-language">
                              {relatedLanguage?.name ?? related.languageId}
                            </span>
                            <span
                              class="concept-headword"
                              lang={related.languageId}
                              dir={relatedLanguage?.direction}
                            >
                              {related.headword}
                            </span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p class="panel-note">這個概念暫時沒有其他語言詞條。</p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p class="panel-note">尚未連結到任何概念。</p>
        )}
      </section>

      {editing && template ? (
        <EntryFormDialog
          language={language}
          template={template}
          entry={entry}
          onClose={() => setEditing(false)}
          onSaved={(saved) => {
            setEditing(false);
            setData((previous) => (previous ? { ...previous, entry: saved } : previous));
          }}
        />
      ) : null}

      {deleteOpen ? (
        <ConfirmDialog
          title="刪除詞條"
          confirmLabel="刪除"
          danger
          busy={deleting}
          error={deleteError}
          onCancel={() => {
            if (!deleting) setDeleteOpen(false);
          }}
          onConfirm={() => void confirmDelete()}
        >
          <p>
            確定要刪除「<strong>{entry.headword}</strong>」嗎？此操作無法復原，相關的收藏與概念連結也會一併移除。
          </p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
