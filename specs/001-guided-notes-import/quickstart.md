# Quickstart：001 Guided Notes 匯入驗證指南

> 用途：實作完成後，依這份指南確認功能正確；人工測試的結果記錄在 `docs/manual-tests/001-guided-notes-import.md`。
> 指令都以 Windows PowerShell 為準，在 repo 根目錄執行。API 細節見 [contracts/](./contracts/)，資料格式見
> [data-model.md](./data-model.md)，預期解析結果見 `tests/fixtures/guided-notes/README.md`。

## 1. 前置需求

| 項目 | 確認方式 | 需要的版本 |
|---|---|---|
| Node.js | `node -v` | 22.22 以上（React Router 8 的要求；Vite 8、Vitest 5 要求 22.12 以上） |
| npm | `npm -v` | 隨 Node 安裝 |
| Git | `git --version` | 任何近期版本 |
| Google 服務帳號（只有 Google 情境需要） | 手冊 3.4 | 已啟用 Google Sheets API、已下載 JSON 金鑰 |

Node 版本太舊時，到 <https://nodejs.org> 下載 22 LTS 最新版重新安裝；版本不夠時 `npm install` 會出現 `EBADENGINE` 警告。

## 2. 安裝與設定

```powershell
npm install
Copy-Item .env.example .env
```

只測 .xlsx 時，`.env` 不需要修改。要測 Google 試算表時，用記事本打開 `.env`，填入金鑰檔的完整路徑：

```text
GOOGLE_APPLICATION_CREDENTIALS=C:\Users\asd\.secrets\buzzer-sa.json
```

金鑰檔必須放在 repo 以外；`.env` 不會被提交（已列在 `.gitignore`）。**不要把金鑰內容貼到任何對話、文件或群組。**

## 3. 自動測試

```powershell
npm run typecheck
npm test
npm run test:e2e
```

預期結果：

- `typecheck` 沒有錯誤。
- `npm test` 全部通過，包含：解析器 Q1～Q10 的單元測試、T1～T5 與 `expected.json` 的比對、Google 來源與 xlsx 來源
  結果相同的測試、API 整合測試、預覽畫面的元件測試。這些測試都不需要網路與憑證。
- `test:e2e` 第一次執行前要先安裝瀏覽器：`npx playwright install chromium`。預期 5 個情境通過：
  上傳 T2 → 預覽 → 建立 → 清單出現、預覽後取消不建立題目集（`e2e/import-xlsx.spec.ts`），以及首頁與前往匯入頁、
  直接開啟前端路由的網址、健康檢查 API（`e2e/smoke.spec.ts`）。

提交前檢查機敏資料：

```powershell
npm run check:secrets
```

預期輸出「沒有發現機敏資料」，結束代碼為 0。

## 4. 啟動系統

開發模式（修改程式後自動重新載入）：

```powershell
npm run dev
```

打開 <http://localhost:5173/teacher/import>。002 加入老師 PIN 後，開啟老師頁面時要先輸入老師 PIN（`.env` 的 `TEACHER_PIN`，
沒有設定時使用終端機顯示的 PIN）。

正式模式（Demo 與助教測試用，單一連接埠）：

```powershell
npm run build
npm start
```

打開 <http://localhost:3000/teacher/import>，先輸入老師 PIN。終端機會顯示 Google 匯入是否啟用（啟用時顯示服務帳號 email）
與老師 PIN（有設定 `TEACHER_PIN` 時不顯示 PIN 本身）。

## 5. 人工驗證情境

開啟任何老師頁面時先輸入老師 PIN；系統重新啟動後（例如情境 C）要重新輸入。每個情境記下實際結果與截圖。座標與題數以 `tests/fixtures/guided-notes/README.md` 為準。

### 情境 A：.xlsx 匯入 T1～T4（User Story 2、3；SC-001）

1. 在匯入頁選「上傳 .xlsx」，依序上傳 `tests/fixtures/guided-notes/` 的 T1、T2、T3、T4。
2. 每份都檢查預覽：表頭位置、總題數、單題與題組數、每個小題的作答格、標籤與標籤格。
3. 預期：
   - T1：表頭第 4 列；6 題單題，G5、G7、G9、G11、G13、G15。
   - T2：4 題；第 1 題作答格 H5、H6（標籤格 G5「（1）」、G6「（2）」），第 2 題 H8、H9（標籤格 G8、G9），第 3 題 G11，第 4 題 G13。
   - T3：表頭第 2 列；作答格 I3、I4、I6、I7（標籤格 H3、H4、H6、H7）、H9、H11。
   - T4：12 題、15 個作答格；第 3 題 H7～H9（標籤格 G7～G9），第 6 題 H12、H13（標籤格 G12、G13）；題號 1～12。
4. 按「建立題目集」，題目集清單出現對應的項目。

### 情境 B：錯誤訊息（SC-002、SC-005）

| 操作 | 預期 |
|---|---|
| 上傳 `T5-errors-no-header.xlsx` | 「找不到表頭」，說明需要「題號」「作答」關鍵字；「建立題目集」按鈕不能按 |
| 上傳 `T5-errors-duplicate.xlsx` | 「題號重複」，指出第 3 題在 B9 與 B11；不能建立 |
| 上傳一個 .txt 或 .png 檔 | 「這不是 .xlsx 檔。」 |
| 上傳超過 5 MB 的檔案 | 「檔案太大」，說明上限 5 MB |
| 貼上 `https://example.com`（需要 Google 憑證） | 「這不是 Google 試算表的網址。」，附正確網址範例 |

每則訊息都要說明原因與下一步怎麼做。

### 情境 C：取消與重新啟動（User Story 1 情境 3、4；FR-023）

1. 上傳 T1，看到預覽後按「取消」：回到匯入頁，題目集清單沒有新增。
2. 上傳 T2 並建立題目集；在終端機按 Ctrl+C 停止系統，再 `npm start` 重新啟動。
3. 預期：題目集清單仍有 T2；`data/question-sets/` 中有對應的 `.json` 與 `.source.xlsx`。

### 情境 D：沒有 Google 憑證（User Story 3 情境 1；FR-006）

1. 把 `.env` 的 `GOOGLE_APPLICATION_CREDENTIALS` 那一行刪掉或在前面加 `#`，重新啟動。
2. 預期：匯入頁說明 Google 匯入目前無法使用、原因與設定方式，.xlsx 上傳照常可用；畫面與終端機都沒有出現任何金鑰內容。

### 情境 E：Google 試算表匯入（User Story 1；SC-001、SC-004）

前置：依路線圖 0.7，把 T1、T2（官方範本副本）與 T3～T5（上傳後「儲存為 Google 試算表」）共享給服務帳號 email，
權限設為編輯者。

1. 碼錶計時，貼上 T1 的網址 → 讀取 → 看預覽 → 建立題目集。預期結果與情境 A 的 T1 相同，全程 2 分鐘內完成。
2. 依序匯入 T2～T4，結果與情境 A 完全相同（同一份學習單兩種來源結果一致，FR-004）。
3. 準備一份有兩個工作表的試算表，網址帶第二個工作表的 `gid`：預期預選第二個工作表；改選第一個工作表，預覽隨之更新。
4. 貼上一份**沒有**共享給服務帳號的試算表網址：預期「無法存取這份試算表」，並顯示要共享的服務帳號 email 與步驟。

### 情境 F：來源不被修改（FR-005；SC-006）

1. 匯入前執行 `Get-FileHash tests\fixtures\guided-notes\T2-group.xlsx`，記下雜湊值；上傳並建立題目集後再執行一次，兩次相同。
2. Google 試算表：匯入後打開「檔案 → 版本記錄 → 查看版本記錄」，沒有服務帳號造成的新版本。

### 情境 G：`{{答}}` 標記（User Story 4；FR-014）

1. 在 Google 雲端硬碟建立 T2 的副本，在作答格 H5、H6、H8、H9、G11、G13 填入 `{{答}}`（G5、G6 等「（1）」「（2）」標籤格不動），
   並共享給服務帳號（或下載成 .xlsx 上傳）。
2. 預期：預覽顯示「標記模式」，題數、作答格位置與標籤都和原本的 T2 相同。
3. 把 G13 的標記刪掉再匯入：預期第 4 題不匯入，並有「第 4 題（B13）沒有任何作答標記，這一題不會匯入」的警告。

### 情境 H：效能（SC-003）

匯入 T4（Google 與 .xlsx 各一次），從按下「讀取」到看到預覽不超過 3 秒。100 題的情況由自動測試驗證。

## 6. 完成條件

- 第 3 節的自動測試全部通過，並把指令與結果寫進 PR 說明（憲章原則六）。
- 第 5 節情境 A～H 都由非負責人的組員實際操作過，記錄在 `docs/manual-tests/001-guided-notes-import.md`。
- `npm run check:secrets` 通過。
