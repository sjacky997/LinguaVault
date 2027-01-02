import { useState } from 'preact/hooks';
import {
  clearAllData,
  clearUserData,
  restoreBuiltinDictionary,
} from '../importExport/clearData';
import { ConfirmDialog } from './ConfirmDialog';

interface ClearDataPanelProps {
  onChanged: () => void;
}

type ClearAction = 'user' | 'all' | 'restore';

const ACTIONS: Record<
  ClearAction,
  { title: string; confirmLabel: string; danger: boolean; message: string }
> = {
  user: {
    title: '清除使用者資料',
    confirmLabel: '清除',
    danger: true,
    message:
      '會移除手動／匯入的詞條、所有語法點與收藏、使用者概念與標籤；內建詞條、內建概念、語言與欄位模板會保留。清除前建議先匯出備份。',
  },
  all: {
    title: '清除全部資料',
    confirmLabel: '清除全部',
    danger: true,
    message:
      '會移除所有詞條（包含內建詞庫）、語法點、收藏、概念與標籤。語言、欄位模板與設定會保留；之後可以用「恢復內建詞庫」重新載入內建資料。',
  },
  restore: {
    title: '恢復內建詞庫',
    confirmLabel: '恢復',
    danger: false,
    message:
      '會重新寫入內建語言、欄位模板、21 個內建詞條（19 個問候詞條、「老虎蟹」與「仆街」）與「問候」概念。你手動新增的詞條不會被刪除；若某個內建詞條與你的詞條唯一鍵相同，會保留你的詞條並略過該內建詞條。',
  },
};

export function ClearDataPanel({ onChanged }: ClearDataPanelProps) {
  const [pending, setPending] = useState<ClearAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleConfirm() {
    if (!pending || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (pending === 'user') {
        const result = await clearUserData();
        setMessage(
          `已清除使用者資料：${result.entries} 個詞條、${result.grammars} 個語法點、${result.favorites} 個收藏、${result.concepts} 個概念、${result.tags} 個標籤。`,
        );
      } else if (pending === 'all') {
        const result = await clearAllData();
        setMessage(
          `已清除全部資料：${result.entries} 個詞條、${result.grammars} 個語法點、${result.favorites} 個收藏、${result.concepts} 個概念、${result.tags} 個標籤。`,
        );
      } else {
        const result = await restoreBuiltinDictionary();
        setMessage(
          result.skippedEntries > 0
            ? `已恢復 ${result.restoredEntries} 個內建詞條，並略過 ${result.skippedEntries} 個與你現有詞條重複的內建詞條。`
            : `已恢復 ${result.restoredEntries} 個內建詞條。`,
        );
      }
      setPending(null);
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '操作失敗，請再試一次。');
    } finally {
      setBusy(false);
    }
  }

  const action = pending ? ACTIONS[pending] : null;

  return (
    <section class="panel panel-danger">
      <header class="panel-header">
        <div>
          <h2 class="panel-title">清除紀錄</h2>
          <p class="panel-subtitle">操作無法復原，請先匯出備份</p>
        </div>
        <span class="badge badge-danger">Danger zone</span>
      </header>
      <p class="panel-note">
        清除前會二次確認。你可以只清除使用者資料（保留內建詞庫與概念），或清除全部資料；
        之後可隨時用「恢復內建詞庫」重新載入內建內容。
      </p>

      <div class="settings-actions">
        <button
          type="button"
          class="button"
          onClick={() => {
            setError(null);
            setPending('restore');
          }}
        >
          恢復內建詞庫
        </button>
        <button
          type="button"
          class="button button-danger"
          onClick={() => {
            setError(null);
            setPending('user');
          }}
        >
          清除使用者資料
        </button>
        <button
          type="button"
          class="button button-danger"
          onClick={() => {
            setError(null);
            setPending('all');
          }}
        >
          清除全部資料
        </button>
      </div>

      {message ? (
        <p class="settings-message" role="status">
          {message}
        </p>
      ) : null}

      {action ? (
        <ConfirmDialog
          title={action.title}
          confirmLabel={action.confirmLabel}
          danger={action.danger}
          busy={busy}
          error={error}
          onCancel={() => {
            if (!busy) setPending(null);
          }}
          onConfirm={() => void handleConfirm()}
        >
          <p>{action.message}</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}
