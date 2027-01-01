# LinguaVault

**本地優先的多語言字典、詞彙收藏與語法筆記庫**
Local-first multilingual dictionary, vocabulary vault, and grammar notebook.

所有資料存放在瀏覽器的 IndexedDB，不需要帳號、後端或雲端服務；可離線使用，並以 JSON 匯出／匯入備份。

> 目前版本為 **v0.2.0（M0–M2）**：資料模型、專案骨架、路由、主題與 IndexedDB 資料層已完成；M3 起會加入詞條 CRUD。

## 預覽

M2 資料層畫面（深色主題；Dashboard 統計來自 IndexedDB）：

![Dashboard（深色主題）](docs/screenshots/dashboard.png)

語言資料庫的語言標籤分頁與欄位模板（淺色主題）：

![語言資料庫（淺色主題）](docs/screenshots/languages.png)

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
| M3 | 語言標籤分頁、詞條 CRUD、欄位模板 | 下一步 |
| M4 | 搜尋頁與索引 Worker | 規劃中 |
| M5 | 收藏頁 | 規劃中 |
| M6 | 語法頁 | 規劃中 |
| M7 | Dashboard 可視化 | 規劃中 |
| M8 | 設定頁：匯出、匯入、清除 | 規劃中 |
| M9 | PWA、效能、可訪問性、RTL | 規劃中 |
| M10 | 測試、文件、v1.0 發佈 | 規劃中 |

## 核心目標

- 輸入任何已收錄的詞或字，顯示不同語言的釋義與對應詞條。
- 以語言標籤分頁管理 19 種語言的詞彙（粵語、客家話、英語、日語、韓語等，含 RTL 語言）。
- 每個語言可使用不同欄位模板，例如日語的平假名／語調、粵語的粵拼。
- Dashboard 可視化詞彙量、語法量、收藏量與詞性分佈。
- 收藏字詞、記錄語法筆記，並支援 JSON 匯出、匯入去重與清除紀錄。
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
- 首次啟動會從 `public/data/` 載入 19 種語言、19 個內建「問候」詞條與 1 個跨語言概念「問候」；其後啟動不會覆蓋使用者資料。
- 詞條與語法點各以 `entryKey`／`grammarKey` 作 unique index 去重，重複寫入會拋出 `DuplicateRecordError`。
- 存取 API 位於 `src/db/`：`listLanguages`、`createEntry`、`updateEntry`、`deleteEntry`、`createGrammar`、`addFavorite`、`getSettings`、`getDataStats` 等；刪除詞條會同步移除收藏與概念參照。
- Dashboard 與 Settings 已接上資料層；主題選擇會同步寫入 `settings.theme`。
- `npm test` 目前有 36 個單元測試，涵蓋 seed、CRUD、unique index、去重與正規化。

## 技術選型

| 層面 | 選擇 |
| --- | --- |
| 建置工具 | Vite |
| 語言 | TypeScript（strict） |
| 前端框架 | Preact |
| 路由 | wouter（hash routing，靜態部署免伺服器設定） |
| 儲存 | IndexedDB（以 `idb` 封裝） |
| 搜尋 | 自建索引（M4 起考慮 Web Worker） |
| 圖表 | Chart.js（M7） |
| 樣式 | 原生 CSS Variables + 輕量 utility，支援深色模式與 RTL |
| PWA | vite-plugin-pwa（M9） |
| 測試 | Vitest + Playwright（M10 前補齊 E2E） |
| 部署 | GitHub Pages + GitHub Actions |

## 專案結構

```text
linguavault/
├─ public/
│  ├─ data/                 # 內建語言、模板、詞條、概念 JSON
│  └─ favicon.svg
├─ src/
│  ├─ app/                  # 路由與佈局
│  ├─ pages/                # Dashboard、搜尋、收藏、語言資料庫、語法、設定
│  ├─ components/           # 通用 UI
│  ├─ db/                   # IndexedDB schema、seed 與存取 API
│  ├─ hooks/                # 資料層 Preact hooks
│  ├─ models/               # 型別與驗證
│  ├─ search/               # 搜尋索引與 Worker（M4）
│  ├─ importExport/         # 匯出、匯入、去重（M8）
│  ├─ charts/               # Dashboard 圖表（M7）
│  └─ styles/
├─ tests/
├─ docs/
│  ├─ DATA_MODEL.md
│  └─ IMPORT_EXPORT.md
├─ .github/
├─ README.md
├─ LICENSE
└─ vite.config.ts
```

## 文件

- [資料模型](docs/DATA_MODEL.md)
- [匯出／匯入規格](docs/IMPORT_EXPORT.md)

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
