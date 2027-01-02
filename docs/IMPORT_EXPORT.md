# LinguaVault 匯出／匯入規格（IMPORT_EXPORT）

文件版本：v1.7（M8 已實作；M9.1 語源欄位、M9.4 內建老虎蟹、M9.7 內建仆街、M9.8 普通話、M9.9 cmn 代碼、v0.9.10 單一語言匯出、v0.9.11 單一語言匯入）
最後更新：2027-01-02

## 1. 匯出

- 匯出全部資料為單一 JSON（`ExportBundle`，見 [DATA_MODEL.md](DATA_MODEL.md#10-exportbundle匯出-json)）。
- 檔名：`linguavault-backup-YYYY-MM-DD.json`（使用本機日期）。
- 包含 `schemaVersion`、`exportedAt`、`appVersion` 與所有 store 的內容：`languages`、`fieldTemplates`、`entries`、`grammars`、`favorites`、`concepts`、`tags`、`settings`。詞條的 `etymology`（語源）也包含在內。
- 不包含瀏覽器指紋、localStorage 內容或任何敏感資訊。
- 匯出完成後更新 `settings.lastExportAt`，Settings 頁的「上次匯出」會同步刷新。
- 匯出由 Settings → 備份與還原的「匯出 JSON」按鈕觸發，使用瀏覽器下載。

> Dashboard 的「超過 N 天未匯出」提醒尚未實作，留待後續版本；目前由 Settings 顯示上次匯出時間。

### 1.1 單一語言匯出

- 語言資料庫頁：`匯出詞條 JSON`，匯出目前語言的全部詞條、該語言的 `languages` 與 `fieldTemplates`。
- 語法頁：`匯出語法 JSON`，匯出目前語言篩選的語法點；選「全部語言」時匯出全部語法，並包含相關語言與模板。
- 兩者皆為 `ExportBundle` 子集（`entries` 或 `grammars` 其中之一為空），可直接匯入；`favorites`、`concepts`、`tags` 為空。
- 檔名格式：`linguavault-<languageId>-entries-YYYY-MM-DD.json`、`linguavault-<languageId|all>-grammar-YYYY-MM-DD.json`。
- 單一語言匯出不會更新 `settings.lastExportAt`。

## 2. 匯入流程

```text
選擇檔案 → 解析 JSON → 驗證 schema → 預覽摘要（將新增／跳過／覆蓋數量）
→ 選擇模式 → 確認 → IndexedDB 單一交易寫入 → 成功／失敗提示
```

### 2.1 匯入模式

| 模式 | 詞條／語法點 | 收藏／概念／標籤 | 語言／欄位模板 | 設定 |
| --- | --- | --- | --- | --- |
| 跳過重複（預設） | 唯一鍵已存在則跳過，只新增 | 已存在則跳過，只新增 | 更新既有項目 | 從備份還原 |
| 覆蓋重複 | 唯一鍵已存在則覆蓋，只新增其他項目 | 已存在則覆蓋，只新增其他項目 | 更新既有項目 | 從備份還原 |
| 僅新增不覆蓋 | 唯一鍵已存在則跳過，只新增 | 已存在則跳過，只新增 | 只新增缺少的項目，不更新既有項目 | 保持不變 |

- 「覆蓋重複」會保留本機的詞條／語法點 `id` 與 `createdAt`，避免收藏與概念連結失效；`updatedAt` 使用匯入檔的值。
- 詞條 ID 與唯一鍵衝突時，會建立「匯入 ID → 本機 ID」的對應；收藏與概念中對應的詞條參照會自動改寫。
- 同一份匯入檔內重複的詞條／語法點採**首次出現者優先**；後續重複項目計入「跳過」。
- 詞條與語法點的來源（`source`）會保留匯入檔中的值；舊版普通話代碼 `zh` 會在匯入時轉成 `cmn`。

### 2.2 去重鍵

- Entry：`languageId | normalize(headword) | normalizeReadings(readings) | pos | type`
- Grammar：`languageId | normalize(title) | normalize(structure)`
- 匯入時會重新計算 `headwordNormalized`、`entryKey`、`grammarKey`、`nameNormalized` 等衍生欄位，不信任檔案中的衍生值。

### 2.3 驗證

- 檔案必須是有效的 JSON，根物件必須包含所有必要陣列與 `settings`。
- `schemaVersion` 目前只接受 `1.0`；未知版本會拒絕匯入。
- 檢查語言、欄位模板、詞條、語法點、收藏、概念、標籤的欄位型別與必要欄位。
- 語言必須引用存在的欄位模板；詞條與語法點的 `languageId` 必須存在於匯入檔的語言清單。
- 匯入檔中的語言、模板、詞條、語法點、概念、標籤與收藏 ID 必須唯一（詞條／語法點的唯一鍵重複允許，依首次出現者優先處理）。
- 任何驗證失敗都不會寫入：先完成整份驗證與預覽，再以單一交易寫入。
- 錯誤訊息使用繁體中文，會顯示在 Settings 的匯入區塊。

### 2.4 交易與回滾

使用單一 IndexedDB `readwrite` 交易涵蓋所有受影響的 store。交易期間任何錯誤都會中止，不留下部分資料。

### 2.5 單一語言詞條匯入

- 語言資料庫頁的「匯入詞條 JSON」會先解析完整 `ExportBundle`，再自動縮小成目前語言的詞條子集。
- 可以選擇單一語言詞條匯出檔，或包含該語言詞條的完整備份；其他語言與其他 store 不會寫入。
- 預覽會列出新增／跳過／覆蓋數量，並可選擇「跳過重複」「覆蓋重複」「僅新增不覆蓋」。
- 匯入時使用目前的設定，因此不會還原檔案的設定；語言與欄位模板會跟隨檔案內容。
- 也可以直接從 Settings 的完整匯入功能匯入單一語言檔案。

## 3. 清除與還原

- 清除前會二次確認，並在面板提示先匯出備份。
- **清除使用者資料**：移除手動／匯入的詞條、所有語法點與收藏、非內建概念、所有標籤；保留內建詞條、內建概念（`builtin-` 開頭的 ID）、語言、欄位模板與主題。`lastExportAt` 重置為 `null`。
- **清除全部資料**：移除所有詞條（含內建詞庫）、語法點、收藏、概念與標籤；保留語言、欄位模板與設定（`lastExportAt` 重置為 `null`）。因為 `languages` 仍存在，重新載入頁面時不會自動重新 seed，必須按「恢復內建詞庫」。
- **恢復內建詞庫**：重新寫入 `public/data/` 的語言、欄位模板、22 個內建詞條（20 個問候詞條、「老虎蟹」與「仆街」）與「問候」概念。
  - 若某個內建詞條的唯一鍵已被使用者的詞條佔用（不同 ID），會保留使用者的詞條並略過該內建詞條。
  - 概念中的詞條參照會改寫到使用者詞條的 ID，內建概念連結不會斷。
  - 不會刪除使用者新增的其他詞條、語法點或收藏。
- 這三個操作都包在單一交易中。

## 4. 驗收條件

- 匯出檔可重新匯入且不產生重複：已由單元測試與瀏覽器實測覆蓋。
- 匯入前顯示新增／跳過／覆蓋數量：Settings 的匯入預覽會列出各類資料的數量。
- 匯入失敗時本機資料不變：單一交易回滾。
- 清除後 Dashboard 歸零或恢復內建資料：清除全部後為 0；恢復內建詞庫後回到 22 個內建詞條。
