import { useEffect, useState } from 'preact/hooks';
import { BackupPanel } from '../components/BackupPanel';
import { ClearDataPanel } from '../components/ClearDataPanel';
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

  async function refreshInfo() {
    try {
      const [storedSettings, usage] = await Promise.all([getSettings(), getStorageUsage()]);
      setSettings(storedSettings);
      setStorage(usage);
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : '無法讀取本機資料庫。');
    }
  }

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

      <BackupPanel onChanged={() => void refreshInfo()} />
      <ClearDataPanel onChanged={() => void refreshInfo()} />
    </div>
  );
}
