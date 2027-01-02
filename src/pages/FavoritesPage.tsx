import { useEffect, useMemo, useState } from 'preact/hooks';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { FavoriteDialog } from '../components/FavoriteDialog';
import { PageHeader } from '../components/PageHeader';
import {
  getEntry,
  initializeDatabase,
  listFavorites,
  listFieldTemplates,
  listLanguages,
  removeFavorite,
} from '../db';
import { groupFavorites } from '../lib/favoriteGroups';
import { primaryMeaning, readingDisplays } from '../lib/entryDisplay';
import { parsePositions } from '../lib/pos';
import { formatDateTime } from '../lib/format';
import type { Entry, Favorite, FieldTemplate, Language } from '../models/types';

interface EditingFavorite {
  favorite: Favorite;
  entry: Entry;
  language: Language;
}

export function FavoritesPage() {
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [entriesById, setEntriesById] = useState<Map<string, Entry>>(new Map());
  const [languages, setLanguages] = useState<Language[]>([]);
  const [templates, setTemplates] = useState<Map<string, FieldTemplate>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<EditingFavorite | null>(null);
  const [pendingRemove, setPendingRemove] = useState<{
    favorite: Favorite;
    entry: Entry;
  } | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    initializeDatabase()
      .then(async () => {
        const [loadedFavorites, loadedLanguages, loadedTemplates] = await Promise.all([
          listFavorites(),
          listLanguages(),
          listFieldTemplates(),
        ]);
        const loadedEntries = await Promise.all(
          loadedFavorites.map((favorite) => getEntry(favorite.entryId)),
        );
        if (cancelled) return;

        const entryMap = new Map<string, Entry>();
        for (const entry of loadedEntries) {
          if (entry) entryMap.set(entry.id, entry);
        }
        setFavorites(loadedFavorites);
        setEntriesById(entryMap);
        setLanguages(loadedLanguages);
        setTemplates(
          new Map(loadedTemplates.map((template) => [template.id, template])),
        );
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : '無法載入收藏。');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const groups = useMemo(
    () => groupFavorites(favorites, entriesById, languages),
    [favorites, entriesById, languages],
  );
  const totalCount = groups.reduce((sum, group) => sum + group.items.length, 0);

  function handleFavoriteSaved(saved: Favorite) {
    setEditing(null);
    setFavorites((previous) =>
      previous.map((favorite) => (favorite.entryId === saved.entryId ? saved : favorite)),
    );
  }

  async function confirmRemove() {
    if (!pendingRemove) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      await removeFavorite(pendingRemove.favorite.entryId);
      setFavorites((previous) =>
        previous.filter((favorite) => favorite.entryId !== pendingRemove.favorite.entryId),
      );
      setPendingRemove(null);
    } catch (cause) {
      setRemoveError(cause instanceof Error ? cause.message : '取消收藏失敗，請再試一次。');
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div class="page">
      <PageHeader
        title="收藏"
        description="按語言分組管理你收藏的字詞，加上備註與收藏標籤，方便日後複習。"
      />

      {error ? (
        <p class="inline-alert" role="alert">
          載入收藏失敗：{error}
        </p>
      ) : null}

      {loading ? (
        <section class="panel">
          <p class="panel-note">正在讀取收藏…</p>
        </section>
      ) : groups.length === 0 ? (
        <EmptyState icon="♡" title="還沒有收藏">
          <p>
            在詞條詳情頁按一下「收藏」，就能把字詞加到這裡。之後可以按語言分組查看，並加上備註與標籤。
          </p>
          <div class="favorite-empty-actions">
            <a class="button button-primary" href="#/languages">
              瀏覽語言資料庫
            </a>
            <a class="button" href="#/search">
              搜尋詞條
            </a>
          </div>
        </EmptyState>
      ) : (
        <>
          <p class="favorites-summary">
            共 <strong>{totalCount}</strong> 個收藏 · {groups.length} 種語言
          </p>
          <div class="favorite-groups">
            {groups.map(({ language, items }) => {
              const template = templates.get(language.fieldTemplateId);
              return (
                <section class="panel favorite-group" key={language.id}>
                  <header class="favorite-group-header">
                    <span
                      class="language-dot"
                      style={{ backgroundColor: language.color }}
                      aria-hidden="true"
                    />
                    <h2 class="favorite-group-title">{language.name}</h2>
                    <span class="badge">{items.length} 筆</span>
                  </header>
                  <ul class="favorite-list">
                    {items.map(({ favorite, entry }) => {
                      const detailHref = `#/languages/${entry.languageId}/entries/${entry.id}`;
                      const readings = template ? readingDisplays(entry, template) : [];
                      return (
                        <li class="entry-card favorite-card" key={entry.id}>
                          <div class="entry-card-main">
                            <div class="entry-card-head">
                              <a
                                class="entry-headword"
                                href={detailHref}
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
                            <p class="entry-meaning">
                              {primaryMeaning(entry) || '尚未填寫意思'}
                            </p>

                            {favorite.note ? (
                              <p class="favorite-note">
                                <span class="favorite-note-label">備註</span>
                                <span class="favorite-note-text">{favorite.note}</span>
                              </p>
                            ) : (
                              <p class="favorite-note-empty">尚未填寫備註</p>
                            )}

                            {favorite.tags.length > 0 ? (
                              <div class="favorite-tags">
                                <span class="favorite-tags-label">收藏標籤</span>
                                {favorite.tags.map((tag) => (
                                  <span class="tag" key={tag}>
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            ) : null}

                            <p class="favorite-meta">
                              收藏於 {formatDateTime(favorite.addedAt)}
                            </p>
                          </div>
                          <div class="entry-card-actions">
                            <a class="button button-sm" href={detailHref}>
                              查看
                            </a>
                            <button
                              type="button"
                              class="button button-sm"
                              onClick={() => setEditing({ favorite, entry, language })}
                            >
                              編輯備註
                            </button>
                            <button
                              type="button"
                              class="button button-sm button-danger-quiet"
                              onClick={() => {
                                setRemoveError(null);
                                setPendingRemove({ favorite, entry });
                              }}
                            >
                              取消收藏
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      )}

      {editing ? (
        <FavoriteDialog
          favorite={editing.favorite}
          entry={editing.entry}
          language={editing.language}
          onClose={() => setEditing(null)}
          onSaved={handleFavoriteSaved}
        />
      ) : null}

      {pendingRemove ? (
        <ConfirmDialog
          title="取消收藏"
          confirmLabel="取消收藏"
          danger
          busy={removing}
          error={removeError}
          onCancel={() => {
            if (!removing) setPendingRemove(null);
          }}
          onConfirm={() => void confirmRemove()}
        >
          <p>
            確定要取消收藏「<strong>{pendingRemove.entry.headword}</strong>」嗎？備註與收藏標籤會一併移除，之後仍可重新收藏。
          </p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
