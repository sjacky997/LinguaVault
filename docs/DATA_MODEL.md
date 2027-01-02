# LinguaVault 資料模型（DATA_MODEL）

文件版本：v1.11（M0–M3；M9.1 語源、M9.2 語氣助詞、M9.3 多詞性、M9.4 內建老虎蟹、M9.5 標籤欄位遷移、M9.6 老虎蟹標籤、M9.7 內建仆街、M9.8 普通話、M9.9 cmn 代碼、v0.9.10 單一語言匯出）
最後更新：2027-01-02

本文件定義 LinguaVault v1.0 的資料結構、欄位模板、唯一鍵與正規化規則。實作型別位於 `src/models/types.ts`，內建語言清單位於 `src/data/languages.ts`。

## 1. 總覽

| Store／集合 | 用途 |
| --- | --- |
| `languages` | 語言基本資料、顯示方向、欄位模板對應 |
| `fieldTemplates` | 每個語言的欄位定義 |
| `entries` | 詞條（核心欄位 + 讀音 + 多語言釋義 + 語言特定擴充） |
| `concepts` | 跨語言概念連結 |
| `grammars` | 語法點 |
| `favorites` | 收藏 |
| `tags` | 標籤 |
| `settings` | 全域設定（單一文件） |

所有時間欄位使用 UTC ISO 8601 字串（如 `2027-01-02T03:01:36.000Z`）。所有 ID 使用小寫 UUID v4 或穩定自然鍵雜湊。

## 2. Language（語言）

| 欄位 | 型別 | 必填 | 說明 |
| --- | --- | --- | --- |
| `id` | string | 是 | 語言代碼，建議 BCP 47 或自訂碼，如 `yue`、`ja`、`en` |
| `name` | string | 是 | 中文名稱 |
| `nativeName` | string | 是 | 本地名稱（如 `日本語`、`العربية`） |
| `direction` | `'ltr' \| 'rtl'` | 是 | 文字方向；阿拉伯語、希伯來語為 `rtl` |
| `enabled` | boolean | 是 | 是否在 UI 啟用 |
| `fieldTemplateId` | string | 是 | 對應的欄位模板 ID |
| `order` | number | 是 | 語言標籤分頁排序（由小到大） |
| `color` | string | 是 | UI 標籤顏色（CSS color） |

## 3. FieldTemplate（欄位模板）

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `id` | string | 模板 ID，建議與 `languageId` 相同 |
| `languageId` | string | 所屬語言 |
| `fields` | `FieldDefinition[]` | 欄位定義陣列，依 `order` 排序 |

### 3.1 FieldDefinition

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `key` | string | 欄位識別碼，如 `headword`、`kana`、`yueping` |
| `label` | string | 顯示名稱 |
| `type` | `'text' \| 'textarea' \| 'select' \| 'tags' \| 'list'` | 輸入型別 |
| `required` | boolean | 是否必填 |
| `placeholder` | string? | 輸入提示 |
| `order` | number | 顯示順序 |
| `options` | string[]? | `select` 型別的選項 |

### 3.2 通用核心欄位

`headword`（詞彙）、`meanings`（意思）、`pos`（詞性）、`type`（類型）、`examples`（例子）、`synonyms`（同義詞）、`antonyms`（反義詞）、`usage`（用法）。所有語言另有可選的共用欄位 `etymology`（語源）與 `tags`（標籤）。（舊安裝若缺少這兩個欄位，會在啟動時自動補上。）

### 3.3 語言特定欄位

| 語言 | 特定欄位 |
| --- | --- |
| 日語 `ja` | 平假名 `kana`、語調 `pitch` |
| 粵語 `yue` | 粵拼 `yueping`、聲調 `tone` |
| 客家話 `hak` | 客家拼音 `hakkaPinyin`（可選） |
| 普通話 `cmn` | 拼音 `pinyin`、聲調 `tone` |
| 阿拉伯語 `ar` | RTL、變音符號 `diacritics`（可選） |
| 希伯來語 `he` | RTL、變音符號 `niqqud`（可選） |
| 英語 `en` | 音標 `ipa`（可選） |
| 韓語 `ko` | 羅馬拼音 `romaja`（可選） |
| 其他語言（`es`、`fr`、`de`、`ru`、`hi`、`hu`、`th`、`sw`、`vi`、`pl`、`el`、`la`） | 通用核心欄位 + 羅馬拼音 `romanization`（可選） |
| 所有語言 | 標籤 `tags`（可選；表單以逗號分隔輸入） |

> 原則：所有語言都共用核心欄位；語言差異優先放入 `readings`（讀音）與 `extended`（擴充 JSON），避免頻繁變更 schema。

## 4. Entry（詞條）

| 欄位 | 型別 | 必填 | 說明 |
| --- | --- | --- | --- |
| `id` | string | 是 | 唯一 ID（UUID 或自然鍵雜湊） |
| `languageId` | string | 是 | 所屬語言 |
| `headword` | string | 是 | 詞彙（原文；查詢時另行正規化） |
| `headwordNormalized` | string | 是 | 衍生欄位：`normalize(headword)`，供排序與查詢 |
| `entryKey` | string | 是 | 衍生欄位：唯一鍵，見 §4.2；資料庫以此建立 unique index |
| `readings` | `Record<string, string>` | 是 | 讀音，如 `{ kana: "…", yueping: "…", romaja: "…" }` |
| `meanings` | `Record<string, string[]>` | 是 | 多語言釋義，如 `{ cmn: ["…"], en: ["…"] }`；舊版 `zh` 會遷移為 `cmn` |
| `pos` | string | 否 | 詞性，可多個並以「、」分隔，如「名詞、動詞」；可為自訂字串 |
| `type` | string | 否 | 類型，如「詞」「短語」「成語」「句子」「字」 |
| `tone` | string | 否 | 語調／聲調 |
| `examples` | `Example[]` | 否 | 例句，可含翻譯 |
| `synonyms` | string[] | 否 | 同義詞 |
| `antonyms` | string[] | 否 | 反義詞 |
| `usage` | string | 否 | 用法說明 |
| `etymology` | string | 否 | 語源說明（多行文字） |
| `extended` | `Record<string, unknown>` | 否 | 語言特定擴充欄位 |
| `tags` | string[] | 否 | 標籤 ID 或名稱 |
| `source` | `'builtin' \| 'manual' \| 'import'` | 是 | 來源 |
| `createdAt` | string | 是 | 建立時間（ISO） |
| `updatedAt` | string | 是 | 更新時間（ISO） |

### 4.1 Example

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `text` | string | 例句本文 |
| `translation` | string? | 翻譯 |
| `source` | string? | 出處 |

### 4.2 唯一鍵與去重

```text
entryKey = languageId + '|' + normalize(headword) + '|' + normalizeReadings(readings) + '|' + pos + '|' + type
```

- `normalize(text)`：Unicode **NFC**、去除首尾空白、連續空白壓成單一空格、轉小寫（`toLowerCase()`）。
- `normalizeReadings(readings)`：依 key 排序、對每個值套用 `normalize`、忽略空值，序列化為穩定字串。
- 匯入時以 `entryKey` 判斷重複；同一份匯入檔內重複的詞條也會被去重。
- `entryKey` 會在建立與更新詞條時自動重算並儲存；`entries` store 的 `by-unique-key` unique index 從資料庫層擋下重複寫入。
- 若日後需要更精細的去重（例如忽略變音符號），以「額外候選鍵」處理，不改變主鍵定義，避免舊資料失配。

### 4.3 索引

M2 建立的 `entries` store 索引：

| 索引 | 欄位 | 說明 |
| --- | --- | --- |
| `by-language` | `languageId` | 按語言列出詞條 |
| `by-headword` | `headwordNormalized` | 正規化詞彙查詢／排序 |
| `by-unique-key` | `entryKey` | **unique**，去重 |
| `by-updated` | `updatedAt` | 最近新增／更新 |
| `by-source` | `source` | 篩選內建／手動／匯入 |
| `by-tags` | `*tags` | multiEntry，按標籤查詢 |

## 5. Concept（跨語言概念連結）

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `id` | string | 概念 ID |
| `label` | string | 概念名稱，如「問候」 |
| `entryIds` | string[] | 關聯詞條 ID |
| `languageMap` | `Record<string, string>` | 語言 → 詞條 ID |

用途：搜尋或詞條詳情時，顯示同一概念在不同語言中的對應詞條。v1.0 以手動建立為主；`languageMap` 是 `entryIds` 的冗餘便捷檢視，寫入時需保持一致。

## 6. Grammar（語法）

| 欄位 | 型別 | 必填 | 說明 |
| --- | --- | --- | --- |
| `id` | string | 是 | 唯一 ID |
| `languageId` | string | 是 | 語言 |
| `grammarKey` | string | 是 | 衍生欄位：唯一鍵，見下方公式 |
| `title` | string | 是 | 語法標題 |
| `structure` | string | 是 | 結構公式，如 `V + ている` |
| `explanation` | string | 是 | 解釋 |
| `examples` | `Example[]` | 否 | 例句 |
| `tags` | string[] | 否 | 標籤 |
| `createdAt` | string | 是 | 建立時間 |
| `updatedAt` | string | 是 | 更新時間 |

語法唯一鍵：

```text
grammarKey = languageId + '|' + normalize(title) + '|' + normalize(structure)
```

`grammars` store 的 `by-unique-key` unique index 會擋下重複的語法點；建立與更新時會自動重算。

## 7. Favorite（收藏）

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `entryId` | string | 詞條 ID（主鍵） |
| `languageId` | string | 語言 |
| `addedAt` | string | 收藏時間（ISO） |
| `note` | string | 備註 |
| `tags` | string[] | 收藏標籤 |

一個詞條最多一筆收藏，以 `entryId` 作為 key。刪除詞條時應同步刪除對應收藏。

## 8. Tag（標籤）

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `id` | string | 標籤 ID |
| `name` | string | 名稱（唯一，正規化後比較） |
| `nameNormalized` | string | 衍生欄位：`normalize(name)`，用於 unique index |
| `color` | string | 顏色 |
| `scope` | `'entry' \| 'grammar' \| 'favorite'` | 適用範圍 |

## 9. Settings（設定）

| 欄位 | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `schemaVersion` | string | `'1.0'` | 資料版本 |
| `theme` | `'light' \| 'dark' \| 'system'` | `'system'` | 主題 |
| `defaultSearchLang` | string | `'all'` | 預設搜尋語言 |
| `pageSize` | number | `25` | 列表每頁數量 |
| `lastExportAt` | string \| null | `null` | 上次匯出時間 |

設定以單一 key `app` 儲存在 `settings` store。主題偏好存於 `localStorage`（key：`linguavault.theme`）；M2 起每次切換都會同步寫入 `settings.theme`，啟動時若 localStorage 沒有記錄則採用資料庫的值。

## 10. ExportBundle（匯出 JSON）

```json
{
  "schemaVersion": "1.0",
  "exportedAt": "2027-01-02T03:01:36.000Z",
  "appVersion": "0.9.10",
  "languages": [],
  "fieldTemplates": [],
  "entries": [],
  "grammars": [],
  "favorites": [],
  "concepts": [],
  "tags": [],
  "settings": {}
}
```

- 檔名：`linguavault-backup-YYYY-MM-DD.json`。
- 不包含任何瀏覽器指紋或敏感資訊。
- `settings` 匯出時包含 `schemaVersion`，但 `lastExportAt` 以匯出當下時間更新，避免匯入後誤判。

## 11. 內建語言清單（20 種）

| 順序 | id | 中文名 | 本地名稱 | 方向 | 啟用 |
| --- | --- | --- | --- | --- | --- |
| 1 | `yue` | 粵語 | 粵語 | ltr | 是 |
| 2 | `hak` | 客家話 | 客家話 | ltr | 是 |
| 3 | `cmn` | 普通話 | 普通話 | ltr | 是 |
| 4 | `en` | 英語 | English | ltr | 是 |
| 5 | `ja` | 日語 | 日本語 | ltr | 是 |
| 6 | `ko` | 韓語 | 한국어 | ltr | 是 |
| 7 | `es` | 西班牙語 | Español | ltr | 是 |
| 8 | `ar` | 阿拉伯語 | العربية | rtl | 是 |
| 9 | `fr` | 法語 | Français | ltr | 是 |
| 10 | `de` | 德語 | Deutsch | ltr | 是 |
| 11 | `ru` | 俄語 | Русский | ltr | 是 |
| 12 | `hi` | 印地語 | हिन्दी | ltr | 是 |
| 13 | `hu` | 匈牙利語 | Magyar | ltr | 是 |
| 14 | `th` | 泰語 | ไทย | ltr | 是 |
| 15 | `sw` | 史瓦希利語 | Kiswahili | ltr | 是 |
| 16 | `vi` | 越南語 | Tiếng Việt | ltr | 是 |
| 17 | `pl` | 波蘭語 | Polski | ltr | 是 |
| 18 | `el` | 希臘語 | Ελληνικά | ltr | 是 |
| 19 | `he` | 希伯來語 | עברית | rtl | 是 |
| 20 | `la` | 拉丁語 | Latina | ltr | 是 |

## 12. 版本演進

- `schemaVersion` 隨資料結構變更遞增（`1.0` → `1.1`）。
- 匯入時遵循「先驗證、後寫入」：未知的 `schemaVersion` 需提示使用者，確認後才嘗試遷移。
- 變更本文件時，同步更新 `src/models/types.ts` 與 `src/data/languages.ts`，並在 commit 訊息註明資料模型變更。

## 13. M2 實作附註

- IndexedDB 名稱：`linguavault`，版本 `1`，共 8 個 stores：`languages`、`fieldTemplates`、`entries`、`concepts`、`grammars`、`favorites`、`tags`、`settings`。
- `public/data/` 為內建資料來源：`languages.json`、`field-templates.json`、`builtin-entries.json`、`builtin-concepts.json`。
- 首次啟動（`languages` store 為空）會載入上述 JSON；之後啟動只確保 `settings` 存在，不會覆蓋使用者資料。
- 內建詞庫目前包含 20 個語言的「問候」詞條、粵語範例「老虎蟹」（標籤：俗語、口語、語氣）與「仆街」（標籤：粗口、罵人、口語、語氣；共 22 個內建詞條）與 1 個跨語言概念「問候」，來源標記為 `builtin`，時間戳固定為 `2027-01-01T00:00:00.000Z`（舊版以 `2027-01-02T00:00:00.000Z` 建立的未修改內建詞條會在啟動時遷移）。
- 刪除詞條時會在同一交易內移除對應收藏，並清理概念中的 `entryIds` 與 `languageMap` 參照。
- 資料存取 API 位於 `src/db/`：`entries.ts`、`grammars.ts`、`favorites.ts`、`concepts.ts`、`tags.ts`、`settings.ts`、`languages.ts`、`stats.ts`。
- `restoreBuiltinData()` 會重新寫入內建資料但不刪除使用者資料，供 M8 的「恢復內建詞庫」使用。

## 14. M3 實作附註

- 詞條表單依 `FieldTemplate.fields` 產生，欄位映射如下：
  - `headword`、`meanings`、`pos`、`type`、`examples`、`synonyms`、`antonyms`、`usage`、`etymology`、`tags` 對應 `Entry` 的同名欄位。
  - `tone` 對應 `Entry.tone`。
  - 其他語言特定欄位（`kana`、`yueping`、`ipa`、`romanization` 等，見 `READING_FIELD_KEYS`）對應 `Entry.readings`。
  - 未識別的模板欄位對應 `Entry.extended`。
- `meanings` 在表單中以「語言代碼 + 多行文字」呈現，儲存時轉成 `Record<string, string[]>`；同義詞、反義詞、標籤以半形或全形逗號分隔。
- 新增與編輯共用同一個表單；驗證規則為詞彙必填、至少填寫一個意思。重複唯一鍵會顯示 `DuplicateRecordError` 的訊息。
- 刪除詞條需要二次確認；刪除時同步移除收藏與概念參照。
- 路由：語言資料庫 `/languages/:languageId`、詞條詳情 `/languages/:languageId/entries/:entryId`。
- 篩選：詞性、類型、標籤；排序：新增時間（新→舊）、詞彙（A→Z）、讀音（A→Z）。
- 詞條詳情顯示完整欄位、收藏按鈕與跨語言概念連結；收藏狀態儲存在 `favorites`，M4 搜尋與 M5 收藏頁會重用同一批資料。
- 表單轉換與驗證邏輯位於 `src/lib/entryForm.ts`，不依賴瀏覽器，已有單元測試覆蓋。
