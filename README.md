# LinguaVault

**本地優先的多語言字典、詞彙收藏與語法筆記庫**
Local-first multilingual dictionary, vocabulary vault, and grammar notebook.

所有資料存放在瀏覽器的 IndexedDB，不需要帳號、後端或雲端服務；可離線使用，並以 JSON 匯出／匯入備份。

> 目前版本為 **v0.9.11（M0–M9）**：資料模型、專案骨架、路由、主題、IndexedDB 資料層、詞條管理、跨欄位搜尋、收藏管理、語法筆記、Dashboard 視覺化、備份匯入、PWA 離線快取與效能／可訪問性調整已完成；M9.1 加入詞條語源欄位，M9.2 加入「語氣助詞」詞性，M9.3 支援多詞性，M9.4 加入內建多詞性範例「老虎蟹」，M9.5 修正舊安裝缺少標籤欄位，M9.6 為「老虎蟹」加入標籤，M9.7 加入內建粗口範例「仆街」，M9.8 加入普通話語言與拼音欄位，M9.9 將普通話代碼修正為 cmn，v0.9.10 加入單一語言詞條／語法匯出，v0.9.11 加入單一語言詞條匯入；M10 進行最終測試、文件與 v1.0 發佈準備。

## 預覽

Dashboard（Chart.js 圖表；統計與圖表資料來自 IndexedDB）：

![Dashboard](docs/screenshots/dashboard.png)

語言資料庫的語言標籤分頁、詞性／類型／標籤篩選與排序（淺色主題；圖中正以「俗語」標籤篩選）：

![語言資料庫（淺色主題）](docs/screenshots/languages.png)

詞條詳情：完整欄位、收藏與跨語言概念連結（圖為普通話「你好」）：

![詞條詳情](docs/screenshots/entry-detail.png)

內建多詞性範例「老虎蟹」（名詞＋語氣助詞，含語源、例句與標籤）：

![老虎蟹內建詞條](docs/screenshots/tiger-crab.png)

內建粗口範例「仆街」（動詞、名詞、形容詞、感嘆詞，標籤：粗口、罵人、口語、語氣）：

![仆街內建詞條](docs/screenshots/puk-gaai.png)

新增詞條表單：詞性可多選（例如名詞＋動詞），釋義語言標籤為「普通話 (cmn)」，欄位依語言模板顯示：

![新增詞條表單](docs/screenshots/entry-form.png)

詞條表單中的共用「語源」欄位（可選填、多行）：

![語源欄位](docs/screenshots/entry-etymology.png)

跨欄位搜尋與跨語言分組（Web Worker 索引）：

![搜尋](docs/screenshots/search.png)

![搜尋結果按語言分組](docs/screenshots/search-groups.png)

收藏頁：按語言分組，顯示詞彙、讀音、釋義、備註與收藏標籤：

![收藏](docs/screenshots/favorites.png)

編輯收藏的備註與標籤：

![編輯收藏](docs/screenshots/favorite-edit.png)

語法頁：按語言分組的語法點、結構公式、解釋與例句：

![語法](docs/screenshots/grammar.png)

新增／編輯語法點的表單：

![語法表單](docs/screenshots/grammar-form.png)

設定頁：匯出、匯入與清除紀錄：

![設定與備份](docs/screenshots/settings.png)

匯入預覽：選擇模式、查看各類資料的新增／跳過／覆蓋數量：

![匯入預覽](docs/screenshots/import-preview.png)

行動版版面（響應式側邊欄／底部導覽）：

<p>
  <img src="docs/screenshots/languages-mobile.png" alt="行動版語言資料庫" width="260" />
</p>

## 功能路線圖

| 里程碑 | 內容 | 狀態 |
| --- | --- | --- |
| M0 | 需求定稿、資料模型、欄位模板 | ✅ 完成 |
| M1 | 專案腳手架、路由、佈局、主題 | ✅ 完成 |
| M2 | IndexedDB 層、Schema、內建 JSON 載入 | ✅ 完成 |
| M3 | 語言標籤分頁、詞條 CRUD、欄位模板 | ✅ 完成 |
| M4 | 搜尋頁與索引 Worker | ✅ 完成 |
| M5 | 收藏頁 | ✅ 完成 |
| M6 | 語法頁 | ✅ 完成 |
| M7 | Dashboard 可視化 | ✅ 完成 |
| M8 | 設定頁：匯出、匯入、清除 | ✅ 完成 |
| M9 | PWA、效能、可訪問性、RTL | ✅ 完成 |
| M10 | 測試、文件、v1.0 發佈 | 下一步 |

## 核心目標

- 輸入任何已收錄的詞或字，顯示不同語言的釋義與對應詞條。
- 以語言標籤分頁管理 20 種語言的詞彙（粵語、客家話、普通話、英語、日語、韓語等，含 RTL 語言）。
- 每個語言可使用不同欄位模板，例如日語的平假名／語調、粵語的粵拼。
- Dashboard 可視化詞彙量、語法量、收藏量與詞性分佈。
- 收藏字詞、記錄語法筆記與詞條語源，並支援 JSON 匯出、匯入去重與清除紀錄。
- 靜態部署到 GitHub Pages，資料只留在本機。

## 快速開始

需要 Node.js 22.12 以上（測試工具 Vitest 5 的要求）。

```bash
npm install
npm run dev        # 開發伺服器
npm run build      # 型別檢查 + 產生 dist/
npm run preview    # 預覽建置結果
npm test           # 單元測試
npm run typecheck  # 只做型別檢查
```

## 資料層（M2）

- IndexedDB 資料庫名稱為 `linguavault`（version 1），包含 `languages`、`fieldTemplates`、`entries`、`concepts`、`grammars`、`favorites`、`tags`、`settings` 8 個 stores。
- 首次啟動會從 `public/data/` 載入 20 種語言、22 個內建詞條（20 個語言的「問候」詞條與粵語範例「老虎蟹」「仆街」）以及 1 個跨語言概念「問候」；其後啟動不會覆蓋使用者資料。
- 詞條與語法點各以 `entryKey`／`grammarKey` 作 unique index 去重，重複寫入會拋出 `DuplicateRecordError`。
- 存取 API 位於 `src/db/`：`listLanguages`、`createEntry`、`updateEntry`、`deleteEntry`、`createGrammar`、`addFavorite`、`getSettings`、`getDataStats` 等；刪除詞條會同步移除收藏與概念參照。
- Dashboard 與 Settings 已接上資料層；主題選擇會同步寫入 `settings.theme`。
- `npm test` 目前有 100 個單元測試，涵蓋 seed、CRUD、unique index、去重、正規化、表單映射、搜尋索引、收藏分組、語法分組、Dashboard 聚合、欄位模板遷移與匯入匯出。

## 詞條管理（M3）

- 語言標籤分頁使用路由 `#/languages/:languageId`，切換時不重新載入頁面，也支援鍵盤左右方向鍵。
- 每個語言列表可按詞性、類型、標籤篩選，並按新增時間、詞彙或讀音排序。
- 新增／編輯共用同一對話框，欄位由該語言的欄位模板產生：日語有平假名／語調，粵語有粵拼；RTL 語言的詞彙會自動套用由右至左方向。
- 所有語言共用「語源」欄位（`etymology`，可選填、多行文字）；內容會顯示在詞條詳情，也能被搜尋索引查到，並包含在匯出／匯入備份中。
- 詞性改為可多選，例如一個詞可以同時是「名詞」與「動詞」，儲存為「名詞、動詞」；列表、詳情、收藏與搜尋結果會以多個詞性標籤顯示。
- 新增普通話語言（`cmn`），使用「拼音」與「聲調」欄位；釋義語言代碼由 `zh` 改為 `cmn`。舊安裝與舊備份會自動把 `zh` 轉成 `cmn`。
- 詞性選項包含「語氣助詞」，位於「助詞」之後；既有安裝會自動補上選項。
- 詞性篩選與 Dashboard 的詞性分佈會把多詞性詞條分別計入每個詞性。
- 標籤在詞條表單的「標籤」欄位以逗號輸入；儲存後會顯示在詞條卡片與該語言的「標籤」篩選器。標籤篩選只會列出目前語言詞條已使用的標籤；舊安裝的欄位模板若缺少標籤欄位，會在啟動時自動補上。
- 內建「老虎蟹」已加上「俗語、口語、語氣」三個標籤；內建粗口範例「仆街」則使用「粗口、罵人、口語、語氣」標籤，可作為標籤篩選與 Dashboard 標籤雲的範例。
- 表單驗證：詞彙必填、至少填寫一個意思；重複的詞條唯一鍵會顯示錯誤訊息。
- 刪除詞條需要二次確認，並同步移除對應收藏與概念參照。
- 詞條詳情頁顯示完整欄位、例句、詞彙資訊、收藏按鈕與跨語言概念連結。
- 表單 ↔ `Entry` 的轉換與驗證獨立於 UI，位於 `src/lib/entryForm.ts`，已有單元測試覆蓋。

## 搜尋（M4）

- 搜尋索引在 **Web Worker** 建立，查詢也在 Worker 執行；Worker 不可用時會退回主執行緒的同一個索引實作。
- 搜尋範圍：詞彙、讀音、釋義、例句、同義詞、反義詞、用法、語源與標籤。
- 輸入 debounce 200ms；結果按語言分組，並可用語言篩選。
- 支援子串搜尋：中、日、韓、泰等文字以 1–3 字元 n-gram 建索引，長查詢再以 trigram 交集與原文驗證。
- 正規化：NFC、大小寫、空白與標點；可選「忽略變音符號」，但會保留日語濁音、印度語系與泰語等具語義的組合符號。
- 命中詞條會顯示符合欄位，並在下方列出相關的跨語言概念連結。
- 會顯示索引詞條數、索引建立與查詢耗時；1,000 筆詞條的查詢效能有單元測試覆蓋（目標 < 200ms）。
- 詳細設計見 [搜尋設計](docs/SEARCH.md)。

## 收藏（M5）

- 收藏頁按語言分組（依語言順序），每組依收藏時間由新到舊排列。
- 收藏卡片顯示詞彙、讀音、主要釋義、詞性／類型、備註、收藏標籤與收藏時間。
- 可編輯備註與收藏標籤（標籤以半形或全形逗號分隔），儲存後即時更新並持久化到 IndexedDB。
- 可取消收藏，取消前會二次確認；備註與標籤會一併移除，之後仍可重新收藏。
- 空狀態提供前往語言資料庫與搜尋頁的引導。
- Dashboard 的收藏數量會反映變更。
- 收藏會包含在 M8 的完整 `ExportBundle` 匯出中，不另外提供只匯出收藏的檔案。

## 語法筆記（M6）

- 語法頁可按語言篩選，列表按語言分組並依語言順序排列。
- 每個語法點顯示標題、結構公式、解釋、例句、標籤與更新時間。
- 新增／編輯表單包含語言、標題、結構公式、解釋、動態例句與標籤；標題、結構與解釋為必填。
- 新增與編輯都會以 `grammarKey`（語言 + 正規化標題 + 正規化結構）去重；重複時顯示清楚錯誤訊息。
- 刪除語法點需要二次確認。
- Dashboard 的語法數量會反映新增與刪除。
- 分組邏輯位於 `src/lib/grammarGroups.ts`，並有單元測試覆蓋。

## Dashboard 視覺化（M7）

- 統計卡顯示詞條、語法、收藏與啟用語言數量。
- Chart.js 長條圖顯示各語言詞彙量與語法量；圓餅圖顯示詞性分佈，可切換全部語言或指定語言；多詞性詞條會分別計入各詞性。
- 熱門標籤雲聚合詞條、語法點與收藏的標籤；最近新增詞條顯示 5 筆並可點擊進入詳情。
- 進入 Dashboard 時從 IndexedDB 重新讀取資料；在詞條、語法或收藏頁變更後返回即可看到更新。
- 無資料時顯示引導用的空狀態；圖表配色會跟隨淺色／深色主題更新；行動版長條圖可水平滾動以查看全部語言標籤。
- 內建詞條時間戳修正為 `2027-01-01T00:00:00.000Z`，舊安裝中未被編輯的內建詞條會自動遷移，避免新詞條在「最近新增」排序中落後於內建資料。

## 備份、匯入與清除（M8）

- 匯出完整 `ExportBundle`（含語言、模板、詞條、語法、收藏、概念、標籤與設定），檔名為 `linguavault-backup-YYYY-MM-DD.json`；匯出後更新 `settings.lastExportAt`。
- 匯入前會解析並驗證 JSON、檢查 `schemaVersion`、重新計算衍生唯一鍵，並顯示各類資料的「新增／跳過／覆蓋」預覽。
- 三種匯入模式：跳過重複（預設）、覆蓋重複、僅新增不覆蓋；詞條／語法點使用唯一鍵去重，覆蓋時保留本機 id 與 createdAt，並改寫收藏與概念中的詞條參照。
- 匯入以單一 IndexedDB 交易寫入，失敗時回滾；同一份檔案內的重複項目採首次出現者優先。
- 清除選項：清除使用者資料（保留內建詞庫與概念）／清除全部資料（詞條、語法、收藏、概念與標籤全部清空）；兩者都會重置上次匯出時間。語言、欄位模板與設定會保留，因此重新載入不會自動重新 seed。
- 可隨時「恢復內建詞庫」重新寫入內建語言、模板、22 個內建詞條與概念；若與使用者詞條的唯一鍵衝突，會保留使用者詞條並重新對應概念連結。
- 詳細規格與模式差異見 [匯出／匯入規格](docs/IMPORT_EXPORT.md)。
- Dashboard 的「超過 N 天未匯出」提醒尚未實作，留待後續版本。

## PWA、效能、可訪問性與 RTL（M9）

- 以 `vite-plugin-pwa` 產生 manifest 與 Service Worker；manifest 包含 192／512 圖示、maskable 圖示、apple-touch-icon 與搜尋／語言資料庫快捷方式。
- 使用 Workbox precache 快取應用外殼、路由 chunk、圖示與 `public/data/*.json`；離線重新整理與切換路由仍可使用。Service Worker 採 `autoUpdate`。
- 非 Dashboard 路由改為動態載入；Chart.js 只在圖表畫布掛載時才下載。主入口 JS 由 M8 的約 336 kB 降至約 81 kB（gzip 109 kB → 約 28 kB）。
- 可訪問性：skip link、焦點樣式、語言分頁方向鍵、原生對話框焦點管理、圖表資料表替代內容、匯入檔案 input 標籤與狀態訊息 ARIA。
- 對比度：調整淺色／深色主題的 `--text-faint`，並將淺色 danger 色加深；axe-core 在淺色與深色主題的 7 個主要頁面皆為 0 violations。
- RTL：語言內容（詞彙、讀音值、例句、語法、概念連結）套用 `dir`；應用程式 UI 維持 LTR，讀音輸入也套用語言方向。
- 詳細規格與驗證方式見 [品質規格](docs/QUALITY.md)。

## 單一語言匯出與匯入（v0.9.11）

- 語言資料庫頁的「匯出詞條 JSON」會匯出目前語言的全部詞條、該語言的欄位模板與語言資料；檔名為 `linguavault-<languageId>-entries-YYYY-MM-DD.json`。
- 語法頁的「匯出語法 JSON」會匯出目前語言篩選的語法點；選「全部語言」時匯出全部語法。檔名為 `linguavault-<languageId|all>-grammar-YYYY-MM-DD.json`。
- 兩者都是完整 `ExportBundle` 的子集格式，可直接透過 Settings 的匯入功能匯入；只包含該語言相關資料，其他 store 為空。
- 單一語言匯出不會更新 Settings 的「上次匯出」時間；該時間仍代表完整備份。
- 語言資料庫頁的「匯入詞條 JSON」可選擇先前匯出的詞條檔，或包含該語言的完整備份；匯入前會顯示預覽並可選擇跳過重複、覆蓋重複或僅新增不覆蓋。
- 單一語言匯入只會匯入目前語言的詞條，其他語言不變；語法、收藏、概念、標籤與設定不會被匯入。

![匯入語言詞條](docs/screenshots/language-import.png)

## 技術選型

| 層面 | 選擇 |
| --- | --- |
| 建置工具 | Vite |
| 語言 | TypeScript（strict） |
| 前端框架 | Preact |
| 路由 | wouter（hash routing，靜態部署免伺服器設定） |
| 儲存 | IndexedDB（以 `idb` 封裝） |
| 搜尋 | 自建 n-gram 索引 + Web Worker（M4） |
| 圖表 | Chart.js（M7） |
| 樣式 | 原生 CSS Variables + 輕量 utility，支援深色模式與 RTL |
| PWA | vite-plugin-pwa（M9） |
| 測試 | Vitest（單元）＋ Playwright／axe-core（M9 建置後驗證，M10 可整理為正式 E2E） |
| 部署 | GitHub Pages + GitHub Actions |

## 專案結構

```text
linguavault/
├─ public/
│  ├─ data/                 # 內建語言、模板、詞條、概念 JSON
│  ├─ icons/                # PWA 與 apple-touch 圖示
│  └─ favicon.svg
├─ src/
│  ├─ app/                  # 路由與佈局
│  ├─ pages/                # Dashboard、搜尋、收藏、語言資料庫、語法、設定
│  ├─ components/           # 通用 UI
│  ├─ db/                   # IndexedDB schema、seed 與存取 API
│  ├─ hooks/                # 資料層 Preact hooks
│  ├─ models/               # 型別與驗證
│  ├─ search/               # 搜尋正規化、n-gram 索引與 Worker
│  ├─ importExport/         # 匯出、匯入、清除與還原（M8）
│  ├─ charts/               # Dashboard 圖表（M7）
│  └─ styles/
├─ tests/
├─ docs/
│  ├─ DATA_MODEL.md
│  ├─ IMPORT_EXPORT.md
│  ├─ QUALITY.md
│  └─ SEARCH.md
├─ .github/
├─ README.md
├─ LICENSE
└─ vite.config.ts
```

## 文件

- [資料模型](docs/DATA_MODEL.md)
- [匯出／匯入規格](docs/IMPORT_EXPORT.md)
- [品質規格：PWA、效能、可訪問性與 RTL](docs/QUALITY.md)
- [搜尋設計](docs/SEARCH.md)

## 設計原則

- **Local-first**：資料只存在瀏覽器，無追蹤、無外部請求。
- **Privacy by default**：匯出檔不包含瀏覽器指紋或敏感資訊。
- **Progressive**：核心欄位保持通用，語言特定欄位放進 `extended`，方便日後擴充。
- **Accessible**：鍵盤操作、ARIA、對比度、焦點樣式與 RTL 由一開始納入設計。

## 部署

推送到 `main` 後，GitHub Actions 會自動建置並部署到 GitHub Pages：

<https://sjacky997.github.io/LinguaVault/>

首次部署前，請到 repo 的 **Settings → Pages → Build and deployment**，將 Source 設為 **GitHub Actions**。

## 授權

[MIT](LICENSE)
