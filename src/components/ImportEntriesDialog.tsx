import { useEffect, useRef, useState } from 'preact/hooks';
import { getSettings } from '../db';
import {
  applyImportBundle,
  IMPORT_MODES,
  getImportPreview,
  type ImportCounts,
  type ImportMode,
} from '../importExport/importData';
import { scopeEntriesImport } from '../importExport/languageImport';
import { parseImportBundle } from '../importExport/validate';
import type { ExportBundle, Language } from '../models/types';

interface ImportEntriesDialogProps {
  language: Language;
  onClose: () => void;
  onImported: (message: string) => void;
}

const ENTRY_MODE_DESCRIPTIONS: Record<ImportMode, string> = {
  skip: '重複詞條保留本機資料；只新增檔案中缺少的詞條。',
  overwrite: '重複詞條以檔案資料取代；保留本機 id 與建立時間。',
  'add-only': '只新增本機沒有的詞條；不更新任何既有記錄。',
};

export function ImportEntriesDialog({
  language,
  onClose,
  onImported,
}: ImportEntriesDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [scopedBundle, setScopedBundle] = useState<ExportBundle | null>(null);
  const [previews, setPreviews] = useState<Record<ImportMode, ImportCounts> | null>(null);
  const [mode, setMode] = useState<ImportMode>('skip');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function handleFileChange(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    setFileName(file.name);
    setScopedBundle(null);
    setPreviews(null);
    setError(null);
    setLoading(true);

    try {
      const parsed = parseImportBundle(await file.text());
      const currentSettings = await getSettings();
      const scoped = scopeEntriesImport(parsed, language.id, currentSettings);
      const entries = await Promise.all(
        IMPORT_MODES.map(async (option) => {
          const counts = await getImportPreview(scoped, option.value);
          return [option.value, counts] as const;
        }),
      );
      setScopedBundle(scoped);
      setPreviews(Object.fromEntries(entries) as Record<ImportMode, ImportCounts>);
      setMode('skip');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '無法讀取匯入檔。');
    } finally {
      setLoading(false);
    }
  }

  async function handleImport() {
    if (!scopedBundle || !previews || importing) return;
    setImporting(true);
    setError(null);
    try {
      const result = await applyImportBundle(scopedBundle, mode);
      const counts = result.counts.entries;
      onImported(
        `已匯入${language.name}詞條：新增 ${counts.add}、跳過 ${counts.skip}、覆蓋 ${counts.overwrite}。`,
      );
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '匯入失敗，資料未變更。');
    } finally {
      setImporting(false);
    }
  }

  const preview = previews?.[mode];

  return (
    <dialog
      ref={dialogRef}
      class="modal modal-wide"
      aria-labelledby="language-import-title"
      onClose={onClose}
      onCancel={(event) => {
        if (importing) event.preventDefault();
      }}
      onClick={(event) => {
        if (!importing && event.target === event.currentTarget) onClose();
      }}
    >
      <div class="modal-card">
        <header class="modal-header">
          <div>
            <p class="modal-eyebrow">{language.name}</p>
            <h2 id="language-import-title" class="modal-title">
              匯入詞條 JSON
            </h2>
          </div>
          <button
            type="button"
            class="modal-close"
            onClick={onClose}
            disabled={importing}
            aria-label="關閉"
          >
            ×
          </button>
        </header>

        <p class="panel-note">
          選擇先前從語言頁匯出的詞條 JSON，或包含{language.name}詞條的完整備份。
          只會匯入{language.name}的詞條；語法、收藏、概念、標籤與設定不會被匯入。
        </p>

        <div class="settings-actions">
          <button
            type="button"
            class="button button-primary"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading || importing}
          >
            {loading ? '讀取中…' : '選擇 JSON 檔'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            class="sr-only"
            aria-label="選擇要匯入的詞條 JSON 檔案"
            tabIndex={-1}
            onChange={(event) => void handleFileChange(event.currentTarget)}
          />
        </div>

        {fileName ? <p class="panel-note">檔案：{fileName}</p> : null}
        {error ? (
          <p class="inline-alert" role="alert">
            匯入失敗：{error}
          </p>
        ) : null}

        {scopedBundle && previews && preview ? (
          <div class="import-preview">
            <fieldset class="import-mode-options">
              <legend class="form-label">匯入模式</legend>
              {IMPORT_MODES.map((option) => (
                <label
                  key={option.value}
                  class={`theme-option import-mode${mode === option.value ? ' is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="entries-import-mode"
                    value={option.value}
                    checked={mode === option.value}
                    onChange={() => setMode(option.value)}
                    disabled={importing}
                  />
                  <span class="theme-option-label">{option.label}</span>
                  <span class="theme-option-hint">
                    {ENTRY_MODE_DESCRIPTIONS[option.value]}
                  </span>
                </label>
              ))}
            </fieldset>

            <dl class="data-list import-counts">
              <div>
                <dt>詞條</dt>
                <dd>
                  新增 {preview.entries.add} · 跳過 {preview.entries.skip} · 覆蓋{' '}
                  {preview.entries.overwrite}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}

        <div class="modal-actions">
          <button type="button" class="button" onClick={onClose} disabled={importing}>
            取消
          </button>
          <button
            type="button"
            class="button button-primary"
            onClick={() => void handleImport()}
            disabled={!scopedBundle || importing || loading}
          >
            {importing ? '匯入中…' : '確認匯入'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
