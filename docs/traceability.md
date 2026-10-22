# 需求追溯表

> 每條需求從[共同需求基準](./共同需求基準.md)追到 spec、程式、測試、人工測試與 Demo 影片。
> 「子功能」欄已依[開發手冊](./team/SpecKit開發手冊.md)第 5 節與[提示詞草稿](./team/SpecKit提示詞草稿.md)第 2、9～13 節預先分配；其餘欄位由各子功能的負責人在合併前填寫（路線圖第 3.1 節第 10 步），影片時間點在交付階段補上。
> 一條需求由兩個子功能分擔時，兩個負責人各自填自己的部分，用「；」分開，例如 `001 FR-009；003 FR-004`。

## 填寫方式

| 欄位 | 填什麼 | 例子 |
|---|---|---|
| spec 條目 | 子功能編號 + spec.md 裡的需求編號 | `001 FR-007、FR-008` |
| 程式模組 | 主要實作的檔案或模組 | `server/src/import/parser.ts` |
| 自動測試 | 測試檔與測試名稱 | `server/test/parser.test.ts › T3 表頭在第 2 列` |
| 人工測試 | `docs/manual-tests/` 的紀錄與項目編號 | `001-guided-notes-import.md #3` |
| 影片時間點 | Demo 影片裡展示這條需求的時間 | `老師篇 01:25` |

## 核心需求（R）

| 編號 | 需求摘要 | 子功能 | spec 條目 | 程式模組 | 自動測試 | 人工測試 | 影片時間點 |
|---|---|---|---|---|---|---|---|
| R1 | 老師與學生兩種使用者 | 002 | | | | | |
| R2 | 匯入 Guided Notes，題數一致 | 001 | 001 FR-001、FR-002、FR-005、FR-021、FR-023 | `server/src/import/import-service.ts`、`server/src/guided-notes/`、`server/src/question-sets/`、`web/src/pages/teacher/ImportPage.tsx`、`QuestionSetsPage.tsx` | `server/tests/integration/guided-notes-fixtures.test.ts`（T1～T5）、`import-google-api.test.ts`、`question-sets-api.test.ts`、`e2e/import-xlsx.spec.ts` | `001-guided-notes-import.md` #1～5、#13、#15～20 | |
| R3 | 老師開啟、結束搶答 | 002（階段）；003（結束後拒收） | | | | | |
| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後） | | | | | |
| R5 | 成功組答案匯出到原 Guided Notes | 004 | | | | | |
| R6 | 學生在搶答開始後作答 | 002 | | | | | |
| R7 | 學生以組為單位送出 | 003 | | | | | |
| R8 | 學生在結束後檢視結果 | 004 | | | | | |
| R9 | 結束前看不到其他組（伺服器端） | 003 | | | | | |
| R10 | 最快的組為成功答案 | 003 | | | | | |
| R11 | 所有使用者的活動階段同步 | 002 | | | | | |

## 額外需求（E）

| 編號 | 需求摘要 | 子功能 | spec 條目 | 程式模組 | 自動測試 | 人工測試 | 影片時間點 |
|---|---|---|---|---|---|---|---|
| E1 | 題組：一起填完、一起送出 | 001（匯入）；003（送出） | 001 FR-012 | `server/src/guided-notes/parser/scan.ts`、`parser/index.ts`（題型） | `server/tests/unit/guided-notes/parser-scan.test.ts` › 題號格上下合併的題組 | `001-guided-notes-import.md` #2 | |
| E2 | 匯出活動結果 CSV | 004；005（順位欄位） | | | | | |
| E3 | 更公平的搶答順位機制 | 005 | | | | | |
| E4-1 | 老師判錯遞補 | 006 | | | | | |
| E4-2 | 倒數計時自動結束 | 006 | | | | | |
| E4-3 | 大螢幕結果頁 | 004；006（倒數） | | | | | |
| E4-4 | .xlsx 備援 | 001（匯入）；004（下載） | 001 FR-003、FR-004、FR-022 | `server/src/guided-notes/xlsx-source.ts`、`server/src/import/import-routes.ts`（`POST /imports/xlsx`）、`web/src/pages/teacher/ImportPage.tsx` | `server/tests/integration/import-xlsx-api.test.ts`、`server/tests/unit/guided-notes/xlsx-source.test.ts`、`google-sheets-source.test.ts`（兩種來源結果相同）、`web/tests/ImportPage.test.tsx`、`e2e/import-xlsx.spec.ts` | `001-guided-notes-import.md` #8、#9、#16 | |

## Guided Notes 解析與回寫規則（Q）

| 編號 | 需求摘要 | 子功能 | spec 條目 | 程式模組 | 自動測試 | 人工測試 | 影片時間點 |
|---|---|---|---|---|---|---|---|
| Q1 | 依關鍵字找表頭列 | 001 | 001 FR-007 | `server/src/guided-notes/parser/header.ts`、`server/src/config.ts`（`GN_*_KEYWORDS`） | `server/tests/unit/guided-notes/parser-header.test.ts` | `001-guided-notes-import.md` #3、#6 | |
| Q2 | 由表頭得到各欄位置 | 001 | 001 FR-008 | `server/src/guided-notes/parser/header.ts` | `server/tests/unit/guided-notes/parser-header.test.ts` | `001-guided-notes-import.md` #3 | |
| Q3 | 逐列判斷新題、小題、空白列 | 001 | 001 FR-009、FR-019 | `server/src/guided-notes/parser/scan.ts` | `server/tests/unit/guided-notes/parser-scan.test.ts` | `001-guided-notes-import.md` #1、#4 | |
| Q4 | 題號正規化 | 001 | 001 FR-010 | `server/src/guided-notes/parser/question-number.ts`、`parser/text.ts` | `server/tests/unit/guided-notes/question-number.test.ts`、`text.test.ts` | `001-guided-notes-import.md` #4 | |
| Q5 | 記錄作答格座標（合併格取左上角） | 001 | 001 FR-011 | `server/src/guided-notes/cell-grid.ts`、`parser/scan.ts`、`shared/src/cell-ref.ts` | `server/tests/unit/guided-notes/cell-grid.test.ts`、`parser-scan.test.ts` › 作答格與標籤 | `001-guided-notes-import.md` #1～4 | |
| Q6 | 單題與題組 | 001 | 001 FR-012 | `server/src/guided-notes/parser/index.ts`、`shared/src/guided-notes.ts`（`QuestionSchema`） | `server/tests/integration/guided-notes-fixtures.test.ts`、`shared/tests/unit/schemas.test.ts` | `001-guided-notes-import.md` #2 | |
| Q7 | 小題標籤格與標籤右邊的作答格 | 001（辨識）；004（只寫作答格） | 001 FR-013 | `server/src/guided-notes/parser/scan.ts`、`parser/text.ts`（`extractLabel`） | `server/tests/unit/guided-notes/parser-scan.test.ts` › 作答格與標籤、`text.test.ts` | `001-guided-notes-import.md` #2、#3 | |
| Q8 | `{{答}}` 顯式標記（選用） | 001 | 001 FR-014 | `server/src/guided-notes/parser/marker.ts` | `server/tests/unit/guided-notes/parser-marker.test.ts` | `001-guided-notes-import.md` #21、#22 | |
| Q9 | 匯入預覽，確認後才建立 | 001 | 001 FR-016、FR-018、FR-020 | `server/src/import/import-service.ts`、`import/preview-store.ts`、`parser/checks.ts`、`web/src/pages/teacher/ImportPreview.tsx` | `server/tests/unit/import/preview-store.test.ts`、`parser-checks.test.ts`、`import-google-api.test.ts`、`web/tests/ImportPreview.test.tsx` | `001-guided-notes-import.md` #5、#12 | |
| Q10 | 匯入錯誤訊息 | 001 | 001 FR-017 | `server/src/guided-notes/parser/messages.ts`、`server/src/import/messages.ts`、`web/src/api/client.ts` | `parser-checks.test.ts`、`import-google-api.test.ts`、`import-xlsx-api.test.ts`、`web/tests/ImportPage.test.tsx`、`api-client.test.ts` | `001-guided-notes-import.md` #6～11、#18 | |
| Q11 | 匯出前重新定位比對 | 004 | | | | | |
| Q12 | 只寫作答格，備份後可還原 | 004 | | | | | |
| Q13 | 沒有成功組的題目不寫 | 004 | | | | | |

## 設計決策（D）

| 編號 | 需求摘要 | 子功能 | spec 條目 | 程式模組 | 自動測試 | 人工測試 | 影片時間點 |
|---|---|---|---|---|---|---|---|
| D1 | 整份開放，每題各自判定 | 002（回合）；003（判定） | | | | | |
| D2 | 三個階段與切換規則 | 002 | | | | | |
| D3 | 每組每題只收第一筆、空白拒收、上限 200 字 | 003 | | | | | |
| D4 | 伺服器遞增序號判定先後 | 003 | | | | | |
| D5 | 活動代碼 + 選組加入，身分屬於分頁 | 002 | | | | | |
| D6 | 組數與組名由老師設定 | 002 | | | | | |
| D7 | 均分上限 | 005 | | | | | |
| D8 | 學生端預設只顯示題號 | 001（保存題目敘述）；003 | 001 FR-015 | `server/src/guided-notes/parser/scan.ts`（`description`） | `parser-scan.test.ts` › 題目敘述去除前後空白 | `001-guided-notes-import.md` #2 | |
| D9 | 憑證放在儲存庫以外 | 001 | 001 FR-006 | `server/src/guided-notes/google-auth.ts`、`server/src/logger.ts`（遮蔽）、`scripts/check-secrets.mjs` | `server/tests/unit/guided-notes/google-auth.test.ts`、`logger.test.ts`、`import-google-api.test.ts` › 所有回應都不含 private_key | `001-guided-notes-import.md` #14 | |
| D10 | 本機執行、一個指令啟動 | 001 | 001 plan.md（research R-19） | `server/src/index.ts`、`server/src/http/static-web.ts` | `server/tests/integration/app.test.ts` › 有 web/dist 時、`e2e/smoke.spec.ts` | `001-guided-notes-import.md` #13 | |
| D11 | 擴充點：排名規則、回合、事件紀錄、答案正規化 | 002（回合）；003（其餘） | | | | | |
