# LinguaVault 資料模型（DATA_MODEL）

文件版本：v1.0（M0）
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

`headword`（詞彙）、`meanings`（意思）、`pos`（詞性）、`type`（類型）、`examples`（例子）、`synonyms`（同義詞）、`antonyms`（反義詞）、`usage`（用法）。

### 3.3 語言特定欄位

| 語言 | 特定欄位 |
| --- | --- |
| 日語 `ja` | 平假名 `kana`、語調 `pitch` |
| 粵語 `yue` | 粵拼 `yueping`、聲調 `tone` |
| 客家話 `hak` | 客家拼音 `hakkaPinyin`（可選） |
| 阿拉伯語 `ar` | RTL、變音符號 `diacritics`（可選） |
| 希伯來語 `he` | RTL、變音符號 `niqqud`（可選） |
| 英語 `en` | 音標 `ipa`（可選） |
| 韓語 `ko` | 羅馬拼音 `romaja`（可選） |
| 其他語言 | 通用核心欄位 + 可選讀音 |

> 原則：所有語言都共用核心欄位；語言差異優先放入 `readings`（讀音）與 `extended`（擴充 JSON），避免頻繁變更 schema。

## 4. Entry（詞條）

| 欄位 | 型別 | 必填 | 說明 |
| --- | --- | --- | --- |
| `id` | string | 是 | 唯一 ID（UUID 或自然鍵雜湊） |
| `languageId` | string | 是 | 所屬語言 |
| `headword` | string | 是 | 詞彙（NFC 正規化） |
| `readings` | `Record<string, string>` | 是 | 讀音，如 `{ kana: "…", yueping: "…", romaji: "…" }` |
| `meanings` | `Record<string, string[]>` | 是 | 多語言釋義，如 `{ zh: ["…"], en: ["…"] }` |
| `pos` | string | 否 | 詞性，如 `noun`、`verb`、`adj`（可為自訂字串） |
| `type` | string | 否 | 類型，如 `word`、`phrase`、`idiom`、`character` |
| `tone` | string | 否 | 語調／聲調 |
| `examples` | `Example[]` | 否 | 例句，可含翻譯 |
| `synonyms` | string[] | 否 | 同義詞 |
| `antonyms` | string[] | 否 | 反義詞 |
| `usage` | string | 否 | 用法說明 |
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
- 若日後需要更精細的去重（例如忽略變音符號），以「額外候選鍵」處理，不改變主鍵定義，避免舊資料失配。

### 4.3 索引

IndexedDB 建議索引：`languageId`、`headword`（正規化後另存 `headwordNormalized` 以支援排序／查詢）、`updatedAt`、`source`、`*tags`（multiEntry）。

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

設定以單一 key（`id: 'app'`）儲存在 `settings` store。M1 的主題偏好暫時存於 `localStorage`（key：`linguavault.theme`），M2 起與 IndexedDB 設定同步。

## 10. ExportBundle（匯出 JSON）

```json
{
  "schemaVersion": "1.0",
  "exportedAt": "2027-01-02T03:01:36.000Z",
  "appVersion": "0.1.0",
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

## 11. 內建語言清單（19 種）

| 順序 | id | 中文名 | 本地名稱 | 方向 | 啟用 |
| --- | --- | --- | --- | --- | --- |
| 1 | `yue` | 粵語 | 粵語 | ltr | 是 |
| 2 | `hak` | 客家話 | 客家話 | ltr | 是 |
| 3 | `en` | 英語 | English | ltr | 是 |
| 4 | `ja` | 日語 | 日本語 | ltr | 是 |
| 5 | `ko` | 韓語 | 한국어 | ltr | 是 |
| 6 | `es` | 西班牙語 | Español | ltr | 是 |
| 7 | `ar` | 阿拉伯語 | العربية | rtl | 是 |
| 8 | `fr` | 法語 | Français | ltr | 是 |
| 9 | `de` | 德語 | Deutsch | ltr | 是 |
| 10 | `ru` | 俄語 | Русский | ltr | 是 |
| 11 | `hi` | 印地語 | हिन्दी | ltr | 是 |
| 12 | `hu` | 匈牙利語 | Magyar | ltr | 是 |
| 13 | `th` | 泰語 | ไทย | ltr | 是 |
| 14 | `sw` | 史瓦希利語 | Kiswahili | ltr | 是 |
| 15 | `vi` | 越南語 | Tiếng Việt | ltr | 是 |
| 16 | `pl` | 波蘭語 | Polski | ltr | 是 |
| 17 | `el` | 希臘語 | Ελληνικά | ltr | 是 |
| 18 | `he` | 希伯來語 | עברית | rtl | 是 |
| 19 | `la` | 拉丁語 | Latina | ltr | 是 |

## 12. 版本演進

- `schemaVersion` 隨資料結構變更遞增（`1.0` → `1.1`）。
- 匯入時遵循「先驗證、後寫入」：未知的 `schemaVersion` 需提示使用者，確認後才嘗試遷移。
- 變更本文件時，同步更新 `src/models/types.ts` 與 `src/data/languages.ts`，並在 commit 訊息註明資料模型變更。
