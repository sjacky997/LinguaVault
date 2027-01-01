# LinguaVault 匯出／匯入規格（IMPORT_EXPORT）

文件版本：v0.2（M0 草稿；M2 補上資料層現況，M8 實作時補齊細節）
最後更新：2027-01-02

## 1. 匯出

- 匯出全部資料為單一 JSON（`ExportBundle`，見 [DATA_MODEL.md](DATA_MODEL.md#10-exportbundle匯出-json)）。
- 檔名：`linguavault-backup-YYYY-MM-DD.json`。
- 必須包含 `schemaVersion`、`exportedAt`、`appVersion` 與所有 store 的內容。
- 不包含瀏覽器指紋、localStorage 內容或任何敏感資訊。
- 匯出完成後更新 `settings.lastExportAt`。
- 若超過 N 天（預設 14 天）未匯出，Dashboard 顯示提示。

## 2. 匯入流程

```text
選擇檔案 → 解析 JSON → 驗證 schema → 預覽摘要（將新增／跳過／覆蓋數量）
→ 使用者選擇模式並確認 → IndexedDB 單一交易寫入 → 成功／失敗提示
```

### 2.1 匯入模式

| 模式 | 行為 |
| --- | --- |
| 跳過重複（預設） | 已存在的鍵不寫入，保留本機資料 |
| 覆蓋重複 | 以匯入檔的資料取代本機同鍵資料，保留本機 `id` 與 `createdAt` 可選 |
| 僅新增不覆蓋 | 只寫入本機不存在的鍵 |

### 2.2 去重鍵

- Entry：`languageId | normalize(headword) | normalizeReadings(readings) | pos | type`
- Grammar：`languageId | normalize(title) | normalize(structure)`
- 同一份匯入檔內的重複項目也要去重（首次出現者優先）。

### 2.3 驗證

- 檢查 JSON 可否解析、必要欄位是否存在、陣列／物件型別是否正確。
- 時間欄位需為可解析的 ISO 字串；無法解析時該筆視為無效。
- 任何驗證失敗都不應部分寫入：先完成整份驗證與預覽，再於單一交易寫入。
- 未知的 `schemaVersion`：提示使用者，預設拒絕匯入。

### 2.4 交易與回滾

使用單一 IndexedDB `readwrite` 交易涵蓋所有受影響的 store。交易期間任何錯誤都中止（`transaction.abort()`），不留下部分資料。

## 3. 清除紀錄

- 二次確認，並在清除前提示先匯出備份。
- 選項：
  1. **清除使用者資料**：保留內建詞庫，移除手動／匯入的詞條、語法、收藏、概念與標籤。
  2. **清除全部資料**：清空所有使用者資料，之後可選擇重新載入內建 JSON。
- 清除後重置 `settings.lastExportAt`（或依 UI 選項保留）。
- 提供「恢復內建詞庫」：重新載入 `public/data/` 的靜態 JSON。

### 3.1 M2 資料層現況

- 首次啟動時，若 `languages` store 為空，會從 `public/data/` 載入語言、欄位模板、內建詞條與概念。
- `restoreBuiltinData()` 已可用：重新寫入內建資料，不刪除使用者資料。
- 目前以「`languages` 是否為空」判斷首次啟動；M8 實作「清除全部資料」時，需決定重新載入後是否要再次自動 seed 內建資料，並在 UI 明確告知使用者。

## 4. 驗收條件

- 匯出檔可重新匯入且不產生重複。
- 匯入前後顯示新增／跳過／覆蓋數量。
- 匯入失敗時本機資料不變。
- 清除後 Dashboard 歸零或恢復內建資料。

> M8 實作時，本文件需補上實際的錯誤代碼、UI 文案與測試案例。
