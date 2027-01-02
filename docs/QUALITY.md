# LinguaVault 品質規格：PWA、效能、可訪問性與 RTL（M9）

文件版本：v1.11（M9 已實作；M9.1 語源、M9.2 語氣助詞、M9.3 多詞性、M9.4 內建老虎蟹、M9.5 標籤欄位遷移、M9.6 老虎蟹標籤、M9.7 內建仆街、M9.8 普通話、M9.9 cmn 代碼、v0.9.10 單一語言匯出、v0.9.11 單一語言匯入）
最後更新：2027-01-02

## 1. PWA 與離線快取

- 使用 `vite-plugin-pwa`（Workbox `generateSW`）建置 Service Worker。
- 註冊模式：`autoUpdate`；更新後由新的 Service Worker 接管，建置時啟用 `skipWaiting` 與 `clientsClaim`。
- `manifest.webmanifest` 內容：
  - `name` / `short_name`：LinguaVault
  - `start_url` / `scope`：`./`（配合 `base: './'`，可部署在 GitHub Pages 子路徑）
  - `display`：`standalone`
  - 主題色 `#4f46e5`、背景色 `#f4f5fb`
  - 圖示：`icons/icon-192.png`、`icons/icon-512.png`、`icons/icon-maskable-512.png`
  - 快捷方式：搜尋詞條、語言資料庫
- 圖示位於 `public/icons/`，另有 `apple-touch-icon.png` 供 iOS 加入主畫面。
- Workbox precache：
  - 快取 JS、CSS、HTML、SVG、PNG、JSON 與 webmanifest。
  - `public/data/*.json` 會被快取，因此離線啟動時仍可載入語言、模板、內建詞條與概念。
  - `navigateFallback: index.html` 讓離線重新整理仍能載入應用外殼。
- 建置後 precache 約 33 個檔案、498 KiB。
- 已在 production preview 以瀏覽器實測：第一次載入完成 Service Worker 安裝與控制後，切換為離線、重新整理，Dashboard 統計、Settings 路由與阿拉伯語頁面仍可載入。

### 1.1 建置與設定位置

- Vite 設定：`vite.config.ts` 的 `VitePWA({...})`。
- Manifest 圖示與 Service Worker 註冊腳本由外掛在建置時產生。
- 應用圖示：`public/icons/`。

## 2. 效能

- 非首頁路由使用動態載入：搜尋、收藏、語言資料庫、詞條詳情、語法與設定各自拆成獨立 chunk；Dashboard 與 404 保持靜態載入。
- Chart.js 執行期只在圖表畫布掛載時以動態 `import()` 載入；首頁第一次載入不必先下載完整 Chart.js。
- 建置結果（M9）：

| 產物 | 原始大小 | gzip |
| --- | ---: | ---: |
| 主入口 `index-*.js` | 80.82 kB | 27.63 kB |
| Chart.js `chartSetup-*.js` | 186.78 kB | 64.44 kB |
| Settings 路由（不含共用 chunk） | 11.75 kB | 3.95 kB |
| CSS | 34.23 kB | 6.62 kB |
| Search Worker | 3.70 kB | — |

- 相比 M8 主入口約 336 kB（gzip 109 kB），M9 主入口降低約 76%（gzip 約 75%）。
- 離線 precache 會一次快取全部路由 chunk，換取首次安裝後所有頁面可離線切換。
- 圖表、PWA 與路由都只在需要時載入，不增加首屏同步工作。

## 3. 可訪問性

### 3.1 鍵盤與焦點

- 保留「跳至主要內容」skip link，按 Tab 第一個焦點即為 skip link，Enter 後焦點移到 `<main tabIndex={-1}>`。
- 語言標籤分頁支援左右方向鍵、Home、End；切換後焦點跟隨選取的分頁。
- 對話框使用原生 `<dialog>`：開啟後焦點進入對話框，Escape 關閉後焦點回到觸發按鈕。
- 全域提供明顯的 `:focus-visible` 樣式。

### 3.2 語意與名稱

- 品牌連結不再使用與可見文字不一致的 `aria-label`；可由可見文字直接取得可訪問名稱。
- 主題切換按鈕的可訪問名稱包含目前可見的主題文字（例如「淺色，點擊切換主題」）。
- 匯入檔案 input 加上 `aria-label`，並從 Tab 順序移除，由「匯入 JSON…」按鈕觸發。
- 表單控制項使用 `<label>` 或 `aria-label`；狀態訊息使用 `role="status"`，錯誤使用 `role="alert"`。
- 圖表畫布有 `role="img"` 與描述性 `aria-label`。
- Dashboard 三個圖表各附一個收合的「查看…數據」`<details>` 資料表，提供語言、數值或詞性分佈的表格替代內容。

### 3.3 對比度與檢查

- 淺色主題的 `--text-faint` 由 `#878da0` 調整為 `#626a7f`，確保在白色與淺灰底上達 4.5:1。
- 深色主題的 `--text-faint` 調整為 `#8b95ad`。
- 淺色主題的 `--danger` 由 `#dc2626` 調整為 `#b91c1c`，修正 danger 按鈕與 badge 在淺紅底上的對比。
- 使用 axe-core 對 Dashboard、搜尋結果、阿拉伯語語言頁、詞條詳情、語法頁、收藏頁與 Settings 檢查 WCAG 2.0/2.1 A、AA 規則，淺色與深色主題皆為 **0 violations**。

## 4. RTL 細節

- 每個語言都有 `Language.direction`；語言資料庫、詞條詳情、搜尋結果、收藏卡片等處的詞彙、讀音值、例句、語法標題／結構／例句，以及概念連結，會套用對應的 `dir`。
- 讀音值以獨立的 `.entry-reading-value` 加上 `dir`，避免整個「讀音標籤 + 值」被反轉；表單中的讀音輸入也套用語言方向。
- 應用程式 UI 仍為 `zh-Hant`、LTR；只有語言內容使用該語言方向，避免介面導覽與表單標籤跟著反轉。
- 阿拉伯語（`ar`）與希伯來語（`he`）的欄位模板目前只包含 RTL 文字的讀音欄位。
- 已以阿拉伯語頁面實測：詞彙方向為 `rtl`、讀音值方向為 `rtl`，並且詞條表單開啟時的焦點與 Escape 返回焦點正常。

## 5. 驗證方式

- 單元測試：`npm test`，100 個測試。
- 建置：`npm run build`（含 PWA 產生 Service Worker 與 manifest）。
- Production preview 瀏覽器驗證：
  - Service Worker 安裝後可完全離線重新整理與切換路由。
  - 鍵盤 skip link、語言分頁方向鍵、對話框焦點進入與返回。
  - RTL 屬性。
  - M8 匯出與匯入預覽在路由分拆後仍正常。
- 可訪問性：axe-core 淺色／深色各頁面 0 violations。
- 目前 Playwright／axe 檢查以外部腳本執行，尚未加入 repo 的 `npm test`；M10 可視需要整理成正式 E2E 測試。
