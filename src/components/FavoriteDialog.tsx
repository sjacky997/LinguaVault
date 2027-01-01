import type { TargetedSubmitEvent } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { updateFavorite } from '../db';
import { primaryMeaning } from '../lib/entryDisplay';
import { splitCommaList } from '../lib/listInput';
import type { Entry, Favorite, Language } from '../models/types';

interface FavoriteDialogProps {
  favorite: Favorite;
  entry: Entry;
  language: Language;
  onClose: () => void;
  onSaved: (favorite: Favorite) => void;
}

export function FavoriteDialog({
  favorite,
  entry,
  language,
  onClose,
  onSaved,
}: FavoriteDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState(favorite.note);
  const [tags, setTags] = useState(favorite.tags.join(', '));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function handleSubmit(event: TargetedSubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await updateFavorite(favorite.entryId, {
        note: note.trim(),
        tags: splitCommaList(tags),
      });
      onSaved(saved);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '儲存失敗，請再試一次。');
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      class="modal"
      aria-labelledby="favorite-dialog-title"
      onClose={onClose}
      onCancel={(event) => {
        if (saving) event.preventDefault();
      }}
      onClick={(event) => {
        if (!saving && event.target === event.currentTarget) onClose();
      }}
    >
      <div class="modal-card">
        <header class="modal-header">
          <div>
            <p class="modal-eyebrow">{language.name}</p>
            <h2 id="favorite-dialog-title" class="modal-title">
              編輯收藏
            </h2>
          </div>
          <button
            type="button"
            class="modal-close"
            onClick={onClose}
            disabled={saving}
            aria-label="關閉"
          >
            ×
          </button>
        </header>

        <form class="entry-form" onSubmit={handleSubmit}>
          <div class="favorite-dialog-entry">
            <strong lang={language.id} dir={language.direction}>
              {entry.headword}
            </strong>
            <span>{primaryMeaning(entry) || '尚未填寫意思'}</span>
          </div>

          <div class="form-field">
            <label class="form-label" for="favorite-note">
              備註
            </label>
            <textarea
              id="favorite-note"
              class="input"
              rows={4}
              value={note}
              placeholder="例如：旅遊常用、容易忘記。"
              autoFocus
              onInput={(event) => setNote(event.currentTarget.value)}
              disabled={saving}
            />
          </div>

          <div class="form-field">
            <label class="form-label" for="favorite-tags">
              收藏標籤
            </label>
            <input
              id="favorite-tags"
              type="text"
              class="input"
              value={tags}
              placeholder="以逗號分隔，例如：旅遊, 日常"
              onInput={(event) => setTags(event.currentTarget.value)}
              disabled={saving}
            />
          </div>

          {error ? (
            <p class="inline-alert" role="alert">
              {error}
            </p>
          ) : null}

          <div class="modal-actions">
            <button type="button" class="button" onClick={onClose} disabled={saving}>
              取消
            </button>
            <button type="submit" class="button button-primary" disabled={saving}>
              {saving ? '儲存中…' : '儲存'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
