# Quickstart：001 Guided Notes 匯入驗證指南

> 人工驗證結果記錄於 `docs/manual-tests/001-guided-notes-import.md`。本功能只支援從 Google 試算表匯入；E4-4 `.xlsx` 上傳／下載延期，`.xlsx` fixture 僅供本機解析器自動測試。

## 1. 前置需求與設定

- Node.js 22.22 以上、npm、Git。
- Google Sheets API 已啟用的服務帳號；金鑰檔放在 repo 外。

```powershell
npm install
Copy-Item .env.example .env
```

在 `.env` 設定 `GOOGLE_APPLICATION_CREDENTIALS` 為金鑰檔完整路徑。不要把金鑰內容貼到對話或文件。將操作用的 Google 試算表副本共享給服務帳號 email。

## 2. 執行與驗證指令

```powershell
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run check:secrets
```

預期所有指令成功。自動測試包含 Q1～Q10 解析規則、T1～T6 fixtures 與 `expected.json` 比對、Google API 假資料、頁面測試；自動測試不連 Google。端對端測試確認匯入頁沒有 `.xlsx` 上傳控制項。

開發模式：`npm run dev`，開啟 <http://localhost:5173/teacher/import>。Demo 模式：`npm run build` 後執行 `npm start`，開啟 <http://127.0.0.1:3000/teacher/import>。002 加入老師 PIN 後，開啟老師頁面時要先輸入老師 PIN（`.env` 的 `TEACHER_PIN`，沒有設定時使用終端機顯示的 PIN）；系統重新啟動後要重新輸入。

## 3. 人工驗證情境

### A：基本題與題組（R2、E1、SC-001）

匯入 T1、T2 的 Google 試算表副本，確認題數、題型、座標與 `tests/fixtures/guided-notes/README.md` 相同；確認建立後清單出現題目集。

### B：不同版型與題號（Q1～Q5）

匯入 T3、T4 副本。T3 表頭在第 2 列；T4 共 12 題、15 個作答格，題號正規化為 1～12。對照 fixture README 的座標。

### C：錯誤資料與取消（Q9、Q10）

- T5 無表頭：顯示找不到表頭並禁止建立。
- T5 重複題號：顯示第 3 題重複，位置 B9、B11，並禁止建立。
- 貼上 `https://example.com`：顯示正確網址格式與下一步。
- 預覽後取消：題目集清單不新增資料。

### D：服務帳號與來源唯讀（D9、FR-005）

未設定 Google 憑證時，頁面須說明原因與設定方法且不提供 `.xlsx` 上傳。使用未共享的表單確認錯誤會提示服務帳號 email。匯入前後檢查 Google 試算表版本記錄，確認匯入沒有修改來源。

### E：Q8 `{{答}}` 標記

匯入 T6 的 Google 試算表副本。應顯示標記模式，題數、題型、標籤、作答格與 T2 相同。刪除其中一題的標記後重匯，該題應略過並顯示警告。

### F：預覽與重啟（R2、Q9）

建立 T2 題目集，重新啟動系統後確認清單仍存在；`data/question-sets/` 僅有題目集 JSON，不保存 `.source.xlsx`。

### G：效能（SC-003、SC-004）

用 Google 試算表副本計時：100 題時從按「讀取」到看到預覽不超過 3 秒（Google 服務正常時）；首次使用者 2 分鐘內完成 T1 的讀取、確認與建立。

## 4. 完成條件

- 自動檢查全部通過，將結果記在 PR。
- `docs/manual-tests/001-guided-notes-import.md` 由非負責人執行並填寫結果與截圖。
- `npm run check:secrets` 通過。
