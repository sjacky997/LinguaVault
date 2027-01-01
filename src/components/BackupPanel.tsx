import { useRef, useState } from 'preact/hooks';
import { backupFileName, downloadJsonFile, exportDataBundle } from '../importExport/exportData';
import {
  applyImportBundle,
  IMPORT_MODES,
  getImportPreview,
  type ImportCounts,
  type ImportMode,
} from '../importExport/importData';
import { parseImportBundle } from '../importExport/validate';
import { formatDateTime } from '../lib/format';
import { setThemeMode } from '../lib/themeStore';
import type { ExportBundle } from '../models/types';

interface BackupPanelProps {
  onChanged: () => void;
}

interface ImportFileState {
  name: string;
  bundle: ExportBundle;
}

function actionLabel(counts: { add: number; skip: number; overwrite: number }): string {
  return `新增 ${counts.add} · 跳過 ${counts.skip} · 覆蓋 ${counts.overwrite}`;
}

function upsertLabel(counts: { add: number; update: number; skip: number }): string {
  return `新增 ${counts.add} · 更新 ${counts.update} · 跳過 ${counts.skip}`;
}

export function BackupPanel({ onChanged }: BackupPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const [importFile, setImportFile] = useState<ImportFileState | null>(null);
  const [previews, setPreviews] = useState<Record<ImportMode, ImportCounts> | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>('skip');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);

  async function handleExport() {
    if (exporting) return;
    setExporting(true);
    setExportError(null);
    setExportMessage(null);
    setImportError(null);
    setImportMessage(null);
    try {
      const bundle = await exportDataBundle();
      const fileName = backupFileName(new Date(bundle.exportedAt));
      downloadJsonFile(fileName, bundle);
      setExportMessage(
        `已匯出 ${fileName}（${bundle.entries.length} 個詞條、${bundle.grammars.length} 個語法點）。`,
      );
      onChanged();
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : '匯出失敗，請再試一次。');
    } finally {
      setExporting(false);
    }
  }

  async function handleFileChange(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    setPreviewLoading(true);
    setImportFile(null);
    setPreviews(null);
    setImportError(null);
    setImportMessage(null);
    setExportError(null);
    setExportMessage(null);

    try {
      const bundle = parseImportBundle(await file.text());
      const entries = await Promise.all(
        IMPORT_MODES.map(async (mode) => {
          const counts = await getImportPreview(bundle, mode.value);
          return [mode.value, counts] as const;
        }),
      );
      setImportFile({ name: file.name, bundle });
      setPreviews(Object.fromEntries(entries) as Record<ImportMode, ImportCounts>);
      setImportMode('skip');
    } catch (cause) {
      setImportError(cause instanceof Error ? cause.message : '無法讀取匯入檔。');
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleImport() {
    if (!importFile || !previews || importing) return;
    setImporting(true);
    setImportError(null);
    setImportMessage(null);
    setExportError(null);
    setExportMessage(null);
    try {
      const result = await applyImportBundle(importFile.bundle, importMode);
      if (result.settings) setThemeMode(result.settings.theme);
      setImportMessage(
        `匯入完成：詞條${actionLabel(result.counts.entries)}；語法${actionLabel(result.counts.grammars)}。`,
      );
      setImportFile(null);
      setPreviews(null);
      onChanged();
    } catch (cause) {
      setImportError(cause instanceof Error ? cause.message : '匯入失敗，資料未變更。');
    } finally {
      setImporting(false);
    }
  }

  function cancelImport() {
    setImportFile(null);
    setPreviews(null);
    setImportError(null);
  }

  const preview = previews?.[importMode];

  return (
    <section class="panel">
      <header class="panel-header">
        <div>
          <h2 class="panel-title">備份與還原</h2>
          <p class="panel-subtitle">JSON ExportBundle v1.0</p>
        </div>
      </header>
      <p class="panel-note">
        匯出完整備份（語言、模板、詞條、語法、收藏、概念、標籤與設定），檔名包含日期。
        匯入前會驗證檔案並顯示預覽，實際寫入使用單一交易，失敗時不會留下部分資料。
      </p>

      <div class="settings-actions">
        <button
          type="button"
          class="button button-primary"
          onClick={() => void handleExport()}
          disabled={exporting || importing}
        >
          {exporting ? '匯出中…' : '匯出 JSON'}
        </button>
        <button
          type="button"
          class="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={previewLoading || importing || exporting}
        >
          {previewLoading ? '讀取中…' : '匯入 JSON…'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          class="sr-only"
          aria-label="選擇要匯入的 JSON 檔案"
          tabIndex={-1}
          onChange={(event) => void handleFileChange(event.currentTarget)}
        />
      </div>

      {exportMessage ? (
        <p class="settings-message" role="status">
          {exportMessage}
        </p>
      ) : null}
      {exportError ? (
        <p class="inline-alert" role="alert">
          {exportError}
        </p>
      ) : null}

      {previewLoading ? <p class="panel-note">正在讀取檔案與計算匯入預覽…</p> : null}

      {importFile && previews && preview ? (
        <div class="import-preview">
          <header class="import-preview-header">
            <div>
              <h3 class="import-preview-title">匯入預覽</h3>
              <p class="panel-subtitle">
                {importFile.name} · 匯出於 {formatDateTime(importFile.bundle.exportedAt)} ·
                v{importFile.bundle.appVersion}
              </p>
            </div>
            <button
              type="button"
              class="button button-sm"
              onClick={cancelImport}
              disabled={importing}
            >
              取消
            </button>
          </header>

          <fieldset class="import-mode-options">
            <legend class="form-label">匯入模式</legend>
            {IMPORT_MODES.map((mode) => (
              <label
                key={mode.value}
                class={`theme-option import-mode${importMode === mode.value ? ' is-selected' : ''}`}
              >
                <input
                  type="radio"
                  name="import-mode"
                  value={mode.value}
                  checked={importMode === mode.value}
                  onChange={() => setImportMode(mode.value)}
                  disabled={importing}
                />
                <span class="theme-option-label">{mode.label}</span>
                <span class="theme-option-hint">{mode.description}</span>
              </label>
            ))}
          </fieldset>

          <dl class="data-list import-counts">
            <div>
              <dt>詞條</dt>
              <dd>{actionLabel(preview.entries)}</dd>
            </div>
            <div>
              <dt>語法點</dt>
              <dd>{actionLabel(preview.grammars)}</dd>
            </div>
            <div>
              <dt>收藏</dt>
              <dd>{actionLabel(preview.favorites)}</dd>
            </div>
            <div>
              <dt>概念</dt>
              <dd>{actionLabel(preview.concepts)}</dd>
            </div>
            <div>
              <dt>標籤</dt>
              <dd>{actionLabel(preview.tags)}</dd>
            </div>
            <div>
              <dt>語言</dt>
              <dd>{upsertLabel(preview.languages)}</dd>
            </div>
            <div>
              <dt>欄位模板</dt>
              <dd>{upsertLabel(preview.fieldTemplates)}</dd>
            </div>
            <div>
              <dt>設定</dt>
              <dd>{preview.settings === 'restore' ? '從備份還原' : '保持不變'}</dd>
            </div>
          </dl>

          {importError ? (
            <p class="inline-alert" role="alert">
              {importError}
            </p>
          ) : null}

          <div class="settings-actions">
            <button
              type="button"
              class="button"
              onClick={cancelImport}
              disabled={importing}
            >
              取消
            </button>
            <button
              type="button"
              class="button button-primary"
              onClick={() => void handleImport()}
              disabled={importing}
            >
              {importing ? '匯入中…' : '確認匯入'}
            </button>
          </div>
        </div>
      ) : null}

      {importError && !importFile ? (
        <p class="inline-alert" role="alert">
          匯入失敗：{importError}
        </p>
      ) : null}

      {importMessage ? (
        <p class="settings-message" role="status">
          {importMessage}
        </p>
      ) : null}
    </section>
  );
}
