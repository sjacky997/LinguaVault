import { useEffect, useState } from 'preact/hooks';
import { PageHeader } from '../components/PageHeader';
import type { Settings, ThemeMode } from '../models/types';
import { useThemeMode } from '../lib/themeStore';
import { formatBytes, formatDateTime } from '../lib/format';
import { getSettings, getStorageUsage, initializeDatabase, type StorageUsage } from '../db';

const THEME_OPTIONS: { value: ThemeMode; label: string; hint: string }[] = [
  { value: 'light', label: '淺色', hint: '明亮的介面' },
  { value: 'dark', label: '深色', hint: '低光環境更舒適' },
  { value: 'system', label: '跟隨系統', hint: '依作業系統設定切換' },
];

export function SettingsPage() {
  const [themeMode, setThemeMode] = useThemeMode();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [storage, setStorage] = useState<StorageUsage | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    initializeDatabase()
      .then(async () => {
        const [storedSettings, usage] = await Promise.all([getSettings(), getStorageUsage()]);
        if (!cancelled) {
          setSettings(storedSettings);
          setStorage(usage);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : '無法讀取本機資料庫。');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const storageLabel =
    storage === undefined
      ? '檢查中…'
      : storage === null
        ? '此瀏覽器不支援'
        : storage.quota > 0
          ? `${formatBytes(storage.usage)} / ${formatBytes(storage.quota)}`
          : formatBytes(storage.usage);

  return (
    <div class="page">
      <PageHeader
        title="設定"
        description="管理主題、資料備份與清除紀錄。所有資料只存在這個瀏覽器。"
      />

      {loadError ? (
        <p class="inline-alert" role="alert">
          資料庫初始化失敗：{loadError}
        </p>
      ) : null}

      <section class="panel">
        <header class="panel-header">
          <h2 class="panel-title">外觀</h2>
        </header>
        <fieldset class="theme-options">
          <legend class="sr-only">主題</legend>
          {THEME_OPTIONS.map((option) => (
            <label
              key={option.value}
              class={`theme-option${themeMode === option.value ? ' is-selected' : ''}`}
            >
              <input
                type="radio"
                name="theme"
                value={option.value}
                checked={themeMode === option.value}
                onChange={() => setThemeMode(option.value)}
              />
              <span class="theme-option-label">{option.label}</span>
              <span class="theme-option-hint">{option.hint}</span>
            </label>
          ))}
        </fieldset>
      </section>

      <section class="panel">
        <header class="panel-header">
          <h2 class="panel-title">資料</h2>
          <span class="badge">IndexedDB</span>
        </header>
        <dl class="data-list">
          <div>
            <dt>資料版本</dt>
            <dd>
              <code>{settings?.schemaVersion ?? '…'}</code>
            </dd>
          </div>
          <div>
            <dt>上次匯出</dt>
            <dd>
              {settings
                ? settings.lastExportAt
                  ? formatDateTime(settings.lastExportAt)
                  : '尚未匯出'
                : '…'}
            </dd>
          </div>
          <div>
            <dt>IndexedDB 使用量</dt>
            <dd>{storageLabel}</dd>
          </div>
        </dl>
      </section>

      <section class="panel">
        <header class="panel-header">
          <h2 class="panel-title">備份與還原</h2>
          <span class="badge">M8</span>
        </header>
        <p class="panel-note">
          匯出完整 JSON 備份（檔名含日期）、匯入時預覽新增／跳過／覆蓋數量並以單一交易寫入。
          匯入不會部分寫入，失敗時會回滾。
        </p>
        <div class="settings-actions">
          <button type="button" class="button button-primary" disabled>
            匯出 JSON
          </button>
          <button type="button" class="button" disabled>
            匯入 JSON
          </button>
        </div>
        <p class="panel-note">此功能將在 M8 啟用；目前先保留介面位置。</p>
      </section>

      <section class="panel panel-danger">
        <header class="panel-header">
          <h2 class="panel-title">清除紀錄</h2>
          <span class="badge badge-danger">M8</span>
        </header>
        <p class="panel-note">
          清除前會二次確認並提示先匯出備份。你可以只清除使用者資料（保留內建詞庫），或清除全部資料。
        </p>
        <div class="settings-actions">
          <button type="button" class="button button-danger" disabled>
            清除資料
          </button>
        </div>
      </section>
    </div>
  );
}
