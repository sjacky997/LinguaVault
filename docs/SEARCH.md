# LinguaVault 搜尋（SEARCH）

文件版本：v0.5（M4；M9.1 加入語源搜尋）
最後更新：2027-01-02

M4 的搜尋完全在前端完成：主執行緒從 IndexedDB 讀取詞條後，把資料送進 **Web Worker** 建立倒排索引；查詢也在 Worker 內執行，避免阻塞 UI。

## 1. 檔案

| 檔案 | 用途 |
| --- | --- |
| `src/search/normalize.ts` | 搜尋文字正規化與可選的變音符號折疊 |
| `src/search/searchIndex.ts` | n-gram 倒排索引、查詢、驗證與評分 |
| `src/search/search.worker.ts` | Worker 訊息入口，封裝 `SearchIndex` |
| `src/search/types.ts` | 查詢結果與 Worker 訊息型別 |
| `src/pages/SearchPage.tsx` | 搜尋 UI、debounce、語言篩選、分組結果與概念連結 |

## 2. 正規化

查詢與索引使用同一套正規化：

1. **Unicode NFC**（`foldDiacritics` 關閉時）。
2. 轉小寫。
3. 選用 `foldDiacritics`：先做 NFD，再移除附著在 **Latin、Greek、Cyrillic、Arabic、Hebrew** 字母上的組合符號，之後重新 NFC。
4. 移除阿拉伯語 tatweel（U+0640）。
5. 只保留 Unicode 字母（L）、數字（N）與組合符號（M），因此空白、標點與符號不會影響匹配。

`foldDiacritics` 是**可選**的（搜尋頁的「忽略變音符號」）：

- `café` → `cafe`、`مَرْحَبًا` → `مرحبا`。
- **不折疊**日語假名的濁點／半濁點（が ≠ か）。
- **不折疊**印度語系、泰語等以組合符號區分詞義的文字。
- 關閉時保留原本的變音符號，`が` 與 `か`、帶符號與不帶符號的阿拉伯語會分別匹配。

> 注意：因為空白與標點會被移除，`hello world`、`hello-world` 與 `helloworld` 會被視為相同查詢。這個取捨是為了讓中日韓泰等無空格文字可以用同一套子串索引。

## 3. 索引

- 索引欄位與權重：

| 欄位 | 權重 |
| --- | --- |
| 詞彙 `headword` | 10 |
| 讀音 `readings` | 8 |
| 同義詞 `synonyms` | 6 |
| 反義詞 `antonyms` | 6 |
| 釋義 `meanings` | 5 |
| 標籤 `tags` | 4 |
| 例句 `examples` | 2 |
| 用法 `usage` | 2 |
| 語源 `etymology` | 2 |

- 每個欄位的文字會建立 **長度 1–3 的字元 n-gram**。例如 `ありがとう` 會包含 `あ`、`あり`、`ありが` 等。
- 查詢長度 ≤ 3 時直接使用該 n-gram；長度 > 3 時取查詢的所有 trigram 求交集，再對候選詞條做 `includes` 驗證，避免 n-gram 交集造成的假陽性。
- 索引同時保存「精確」與「折疊」兩種正規化形式，查詢時依 `foldDiacritics` 選擇其中一種驗證。
- 評分 = 匹配欄位權重之和，加上「欄位開頭匹配」的額外分數；同分時依正規化詞彙與 id 排序。
- 語言篩選在 Worker 內以 `entry.languageId` 過濾。

這種做法對 1,000 筆詞條的查詢目標是 < 200ms；單元測試有 1,000 筆資料的效能測試。

## 4. Worker 訊息協定

建立索引：

```ts
{ type: 'build', requestId: 1, entries: Entry[] }
```

Worker 回覆：

```ts
{ type: 'ready', requestId: 1, documentCount: 19, durationMs: 1.6 }
```

查詢：

```ts
{ type: 'search', requestId: 2, query: 'こんにちは', languageId: null, foldDiacritics: false }
```

Worker 回覆：

```ts
{ type: 'results', requestId: 2, results: SearchResultItem[], durationMs: 0.1 }
```

錯誤回覆包含 `phase: 'build' | 'search'`。查詢以 `requestId` 對應；過期的回應會被搜尋頁忽略，避免快速輸入時舊結果覆蓋新結果。

Web Worker 不可用或建立失敗時，搜尋頁會退回在主執行緒建立同一個 `SearchIndex`，功能不變。

## 5. 搜尋頁行為

- 輸入 debounce 200ms。
- 語言篩選：全部語言或指定語言。
- 結果按語言分組（依語言的 `order` 排列），每組顯示符合的詞條與「符合欄位」。
- 結果下方顯示與命中詞條相關的 **跨語言概念連結**。
- 顯示索引詞條數、索引建立耗時與查詢耗時，方便確認效能。
- 空查詢時顯示引導與建議查詢（你好、hello、こんにちは、مرحبا）。
- 查無結果時提示調整關鍵字、語言篩選或變音符號選項。

## 6. 目前限制與後續

- 索引在每次進入搜尋頁時重建，尚未持久化；M9 的 PWA 與後續效能工作可考慮快取或增量更新。
- 結果目前沒有命中片段高亮，只顯示符合欄位。
- 搜尋排序以欄位權重為主，尚未加入個人使用頻率或語言偏好；`settings.defaultSearchLang` 目前仍由 M8 的設定頁接上。
- 尚未實作搜尋歷史或搜尋詞建議。
