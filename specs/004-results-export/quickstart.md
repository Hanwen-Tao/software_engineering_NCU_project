# Quickstart：驗證 004 結果與匯出

> 實作完成後，用這份指南確認功能符合 spec。自動測試對應的情境寫在每段最後；人工驗證的步驟與結果記錄在
> `docs/manual-tests/004-results-export.md`（憲章原則六）。指令以 Windows PowerShell 為準。
> API 與錯誤代碼見 [contracts/http-api.md](./contracts/http-api.md)，快照見 [contracts/realtime.md](./contracts/realtime.md)。

## 事前準備

1. 依 [002 的 quickstart「事前準備」](../002-activity-session/quickstart.md#事前準備)：`npm install`、設定老師 PIN、`npm run dev`。
2. 情境 A～C 可以用 T2 題目集（`node scripts/seed-question-set.mjs data`）；情境 D 需要自己的 Google 服務帳號
   （001 quickstart「Google 服務帳號」），金鑰檔放在 repo 以外，`.env` 設定 `GOOGLE_APPLICATION_CREDENTIALS`。
3. 依 D10 並排開啟：老師控制頁 1 個、第 1 組與第 2 組學生頁各 1 個、大螢幕 1 個。

## 情境 A：大螢幕的已送出組數（US5 情境 1；FR-021）

1. 用 T2 建立 3 組的活動，三個頁面加入後老師按「開始」。大螢幕每題顯示「已送出 0 組」。
2. 第 1 組送出第 1 題：1 秒內大螢幕第 1 題變成「已送出 1 組」；第 2 組的頁面沒有任何變化。
3. 第 2 組送出第 1 題：大螢幕變成「已送出 2 組」，畫面上沒有組名與答案。

自動測試：`server/tests/integration/results-visibility.test.ts`、`web/tests/screen-page.test.tsx`。

## 情境 B：結束後的結果（US1；US5 情境 2；FR-001、FR-002、FR-022；SC-006、SC-007）

1. 接續情境 A：第 2 組送出第 2 題（題組的兩個小題）。老師按「結束」。
2. 1 秒內：
   - 老師頁出現「結果」區：第 1 題成功組「第 1 組」與答案，順位清單「第 1 位 第 1 組、第 2 位 第 2 組」都有答案與送出時間；
     第 2 題的成功組答案依「（1）」「（2）」分開；第 3、4 題「沒有組別送出」。
   - 兩個學生頁自動切到結果畫面：第 1 題顯示第 1 組與答案，以及「第 2 位：第 2 組」，**沒有**第 2 組的答案。
   - 大螢幕以大字顯示相同內容。
3. 第 2 組的學生頁重新整理：直接看到結果畫面。
4. 均分上限的活動：達上限的組別送出、沒有成功組的題目顯示 005 的原因句子。

自動測試：`results-visibility.test.ts`、`web/tests/results-panel.test.tsx`、`web/tests/student-results.test.tsx`、`e2e/results.spec.ts`。

## 情境 C：下載 CSV（US3；FR-014～FR-017；SC-004）

1. 老師頁按「下載 CSV」：下載「活動名稱-結果.csv」。
2. 用 Excel 直接開啟：中文正常；第一列是 9 個欄位名稱；第 2 題的第 2 組有兩列（小題（1）、（2））；第 3、4 題各一列，說明「沒有組別送出」。
3. 送出時間是 `2026-11-29T15:04:05+08:00` 的格式。另開一個活動，讓某組的答案是 `=1+1`：Excel 顯示 `'=1+1` 的文字，沒有計算。

自動測試：`server/tests/unit/results/results-csv.test.ts`、`results-csv-api.test.ts`、`e2e/results.spec.ts`（下載）。

## 情境 D：匯出到 Google 試算表與還原（US2；FR-004～FR-013；SC-001～SC-003、SC-005、SC-008，人工）

1. 把官方題組範本複製一份到自己的雲端硬碟，**以「檢視者」**共享給服務帳號，從匯入頁用網址匯入，建立 2 組的活動並跑完、結束。
2. 按「匯出到試算表」→ 預覽列出作答格（例如 H5、H6）、目前內容與即將寫入的答案，以及「不會寫入」的題目與原因。
3. 按「確認寫入」：顯示「服務帳號沒有編輯權限」與服務帳號 email。把共享改成「編輯者」後重新預覽並確認：
   顯示「已寫入 n 格」；打開試算表，答案在作答格、「（1）」「（2）」標籤格不變、沒有成功組的作答格不變。
4. 再匯出一次：預覽中每格都已經是同樣的答案，確認後試算表不變。
5. 手動修改一個作答格，按「還原」→ 預覽把該格標為「匯出後被修改」；確認還原：所有寫過的格子回到匯出前（空白）。
6. 在試算表最上方插入一列再按「匯出到試算表」：停止並列出哪一題、哪一格不同，試算表沒有任何改變。
7. 檢查 `data/exports/<活動編號>.json`：`originals` 是第一次匯出前的值、`history` 有每次匯出與還原。

自動測試（假的 Google 用戶端）：`server/tests/integration/export-api.test.ts`、`server/tests/unit/export/*.test.ts`、`web/tests/export-panel.test.tsx`。

## 情境 E：不能匯出的情況（spec 邊界情況）

1. 活動還在「搶答中」：控制頁沒有結果區與匯出區；直接呼叫 API 回覆 `ACTIVITY_NOT_ENDED`。
2. 沒有設定 Google 憑證：匯出區說明需要設定服務帳號，「下載 CSV」仍可使用。
3. 舊的 `.xlsx` 題目集（T2 seed）：匯出區說明 `.xlsx` 備援已延期，只提供 CSV。

自動測試：`export-api.test.ts`、`results-csv-api.test.ts`、`web/tests/export-panel.test.tsx`。
