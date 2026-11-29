---

description: "004 結果與匯出的實作任務清單"
---

# Tasks: 結果與匯出

**Input**: Design documents from `/specs/004-results-export/`

**Prerequisites**: plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**Tests**: 憲章原則六要求每個功能都有正常與邊界案例的自動測試、可見性與寫回位置必須有單元測試、跨角色的主要流程必須有
端對端測試，所以本清單包含測試任務。同一個階段內，先寫測試並確認測試失敗，再寫實作。

**Organization**: 依 user story 分階段（US1、US2 為 P1，US3 為 P2，US5 為 P3；US4 依 v0.7 延期，沒有任務）。
004 會修改 002、003 的快照與廣播（research R-03），每個 Phase 結束時 001～005 的測試都必須照常通過。

**Gate**：依憲章品質關卡 1，`checklists/requirements-quality.md` 由非負責人的組員（B）全部勾選、組員 Approve 之後才可以合併到 main；
使用者在 2026-11-29 要求當天完成，所以 Claude 在勾選前先在 `004-results-export` 分支上實作。implement 一次只做一個 Phase，
該 Phase 的測試通過後才能進入下一個（品質關卡 3）。

## Format: `[ID] [P?] [Story] Description`

- **[P]**：可以平行進行（不同檔案、不依賴尚未完成的任務）
- **[Story]**：所屬的 user story
- 路徑都相對於 repo 根目錄；「R-xx」指本子功能的 research.md
- 「T2」指 `tests/fixtures/guided-notes/T2-group.xlsx`（第 1、2 題是有（1）（2）兩個小題的題組，第 3、4 題是單題）

---

## Phase 1: Setup（基準確認）

- [X] T001 確認 `004-results-export` 已合併 005（含 001～003，皆為 v0.7）：`npm run typecheck`、`npm test`、`npm run build` 通過，記錄測試數量（開始前 961 個）

---

## Phase 2: Foundational（共用型別、錯誤代碼、時間格式、結果計算）

- [X] T002 [P] 寫 `shared/tests/unit/results.test.ts`：`PublicQuestionResultSchema` 多出 `answers`、`seq`、`finalPosition` 時失敗；`SubmittedCountSchema` 的 `count` 不能是負數；`formatTaipeiIsoSeconds('2026-11-27T13:47:01.123Z')` 為 `2026-11-27T21:47:01+08:00`
- [X] T003 建立 `shared/src/results.ts`（`PublicQuestionResultSchema`、`SubmittedCountSchema`）、`shared/src/api/export.ts`（`ExportStatus`、`ExportPreview`、`RestorePreview`、`RelocationDifference`、確認請求與結果）；`shared/src/taipei-time.ts` 加入 `formatTaipeiIsoSeconds`；`shared/src/api/errors.ts` 加入 7 個錯誤代碼；從 `shared/src/index.ts` 匯出；更新 schemas 數量的測試
- [X] T004 [P] 寫 `server/tests/unit/results/activity-results.test.ts`：純速度與均分上限下 `publicResults` 只有成功組的答案、`ranking` 依原始順位、沒有提交時 `ranking` 為空、全部跳過時有 `noWinnerNote`；未結束時為 `null`；`submittedCounts` 只計被接受的提交
- [X] T005 建立 `server/src/results/activity-results.ts`（`questionResults`、`publicResults`、`submittedCounts`，R-01、R-02）

---

## Phase 3: User Story 1 - 公布結果（P1）🎯 MVP

- [X] T006 [P] [US1] 寫 `server/tests/integration/results-visibility.test.ts`（真實 Socket.IO）：結束前學生的 `results` 為 `null`；結束後 1 秒內兩組都收到結果，非成功組的答案在學生收到的所有資料中出現 0 次；結束後才加入與重新整理的學生直接拿到結果（SC-006、SC-007）
- [X] T007 [US1] 修改 `shared/src/realtime.ts`（`StudentSnapshot.results`）與 `server/src/activities/snapshots.ts`（學生版加入 `publicResults`）；更新 shared 的 realtime 測試
- [X] T008 [P] [US1] 寫 `web/tests/results-panel.test.tsx`：成功組與答案、題組依標籤分列、順位清單附答案與送出時間、「沒有組別送出」、005 的原因句子
- [X] T009 [US1] 建立 `web/src/pages/teacher/ResultsPanel.tsx`，`ActivityControlPage.tsx` 在「已結束」時顯示
- [X] T010 [P] [US1] 寫 `web/tests/student-results.test.tsx`：成功組答案、其他組只有「第 n 位：組名」、沒有組別送出
- [X] T011 [US1] 建立 `web/src/pages/student/StudentResults.tsx`，`StudentPhaseView.tsx` 在「已結束」時顯示

---

## Phase 4: User Story 2 - 匯出回原 Google 試算表（P1）

- [X] T012 [P] [US2] 寫 `server/tests/unit/export/write-plan.test.ts`：T1～T4、T6 的題目集與網格產生的計畫只含作答格；題組寫進標籤右邊；標籤格即作答格寫「（n）答案」；`{{答}}` 取代且保留前後文字（含 `$&` 等特殊字元）；沒有成功組列在 `skipped`；`overwrites` 判斷
- [X] T013 [US2] 建立 `server/src/export/write-plan.ts`（R-05）
- [X] T014 [P] [US2] 寫 `server/tests/unit/export/relocate.test.ts`：T1 原樣一致；插入一列、刪除一列、改題號、工作表改名或刪除都回傳差異；覆蓋層讓已寫入答案與已取代 `{{答}}` 的網格仍一致（SC-002、FR-013）
- [X] T015 [US2] 建立 `server/src/export/relocate.ts`（R-04）
- [X] T016 [P] [US2] 寫 `server/tests/unit/export/export-store.test.ts` 與 `plan-store.test.ts`：備份讀寫、格式錯誤視為沒有備份；計畫 10 分鐘過期、用過即刪、別的活動取不到
- [X] T017 [US2] 建立 `server/src/export/export-store.ts`、`plan-store.ts`（R-07、R-09）
- [X] T018 [US2] 建立 `server/src/export/sheets-writer.ts`（`GoogleExport` 介面、`values.batchUpdate` + `RAW`、工作表名稱的單引號）與 `server/tests/unit/export/sheets-writer.test.ts`（假的用戶端記錄請求內容；403 → 權限錯誤）（R-06）
- [X] T019 [P] [US2] 寫 `server/tests/integration/export-api.test.ts`（假的 Google 讀寫）：狀態 API；未結束、`.xlsx`、Google 停用的錯誤；預覽與確認寫入、寫入只限作答格；插入列後停止且沒有寫入；權限不足；計畫用過即失效；連續匯出兩次相同；還原預覽標出人工修改、確認後回到原值；匯出、還原、再匯出相同（SC-001～SC-003）
- [X] T020 [US2] 建立 `server/src/export/export-service.ts`、`export-routes.ts`、`messages.ts`；`google-auth.ts` 加入寫入用戶端；`server.ts`、`app.ts`、`index.ts` 掛上；`tests/helpers/test-app.ts` 加入假的試算表
- [X] T021 [P] [US2] 寫 `web/tests/export-panel.test.tsx`：預覽列出格子與「會覆蓋」、不寫入的題目；確認後顯示格數；不一致時列出差異；`.xlsx` 與 Google 停用時的說明；還原預覽與確認
- [X] T022 [US2] 建立 `web/src/pages/teacher/ExportPanel.tsx` 與 `web/src/api/client.ts` 的匯出、還原 API

---

## Phase 5: User Story 3 - 匯出 CSV（P2）

- [X] T023 [P] [US3] 寫 `server/tests/unit/results/results-csv.test.ts`：BOM、CRLF、9 個欄位、題組每小題一列、沒有組別送出一列、逗號／雙引號／換行加引號、`=`／`+`／`-`／`@` 前加 `'`、時間格式、均分上限的最終順位與說明、檔名
- [X] T024 [US3] 建立 `server/src/results/results-csv.ts`、`results-routes.ts`、`messages.ts`，掛在 `app.ts`；寫 `server/tests/integration/results-csv-api.test.ts`（未結束 409、Content-Disposition）
- [X] T025 [US3] `ExportPanel.tsx` 加入「下載 CSV」（`fetch` 帶老師憑證後下載）

---

## Phase 6: User Story 5 - 大螢幕結果頁（P3）

- [X] T026 [P] [US5] 在 `results-visibility.test.ts` 加入：搶答中提交被接受後大螢幕 1 秒內收到 `submittedCounts`，收到的資料中答案與組名出現 0 次；結束後大螢幕的 `results` 不含非成功組的答案；更新 003 中「大螢幕收不到提交」的測試
- [X] T027 [US5] 修改 `shared/src/realtime.ts`（`ScreenSnapshot.submittedCounts`、`results`）、`snapshots.ts`（大螢幕版本號）、`broadcaster.ts`（被接受的提交也送大螢幕）
- [X] T028 [US5] 修改 `web/src/pages/screen/ScreenPage.tsx`：搶答中顯示「已送出 n 組」、已結束顯示結果（投影字級）；擴充 `web/tests/screen-page.test.tsx`

---

## Phase 7: Polish

- [X] T029 寫 `e2e/results.spec.ts`：老師與兩組學生跑完 T2，結束後三種畫面顯示結果、下載 CSV
- [X] T030 [P] 更新三張 `diagrams/004-export-*.puml` 並重新產生 PNG；寫 `specs/004-results-export/diagram-verification.md`
- [X] T031 [P] 寫 `docs/manual-tests/004-results-export.md`（quickstart 情境 D 的人工步驟與結果欄）；更新追溯表 R4、R5、R8、E2、E4-3、Q7、Q8、Q11～Q13、D12；README 的功能清單
- [X] T032 執行 `npm run lint`、`npm run typecheck`、`npm test`、`npm run build`、e2e；執行 speckit-converge 把剩下的工作補成任務
- [X] T033 把對話紀錄匯出到 `docs/ai-logs/004/`（先掃描金鑰與個人資料）

## Converge（2026-11-29）

依 speckit-converge 對照 spec、plan、tasks 與目前的程式碼，沒有未完成的功能需求；以下是與任務描述不同的地方，都不需要新增任務：

- T016：預覽計畫的測試放在 `export-store.test.ts` 的「預覽計畫」區塊，沒有另外建立 `plan-store.test.ts`。
- T020：寫入用的 Google 用戶端放在 `server/src/export/sheets-writer.ts`（`createGoogleExport`，scope 為 `spreadsheets`），
  與 001 唯讀的用戶端分開；`server.ts` 預設建立，所以 `server/src/index.ts` 不需要修改。
- T021：converge 時補上「伺服器沒有設定 Google 服務帳號」的畫面測試（原本只有 `.xlsx` 的說明）。
- T032：repo 沒有 `lint` 指令（001 起即如此），型別檢查由 `npm run typecheck` 與 `npm run build` 進行。
  結果：自動測試 1026 個（開始前 961 個）、e2e 13 個全部通過，`npm run build` 通過。

## 合併前的程式審查（2026-11-29）

- 匯出：確認時再讀一次試算表並比對，備份取自確認當下的內容；寫入前先記下即將寫入的內容，寫入途中失敗也能還原（403 時回到寫入前）。
- CSV：「說明」欄也加上防公式（說明以組名開頭）。
- 匯出區：確認失敗後重新讀取狀態（出現「還原」）；第一次讀取狀態失敗時可以重新讀取。
- 不修：還原以值寫回（作答格不會有公式）；防公式只處理「=」「+」「-」「@」（與 OpenSpec 組相同）。
- 結果：自動測試 1030 個、results e2e、typecheck、`check:secrets` 通過；詳見 diagram-verification.md 第 10 項。

## Dependencies

- Phase 2 → Phase 3～6；Phase 3 的快照修改（T007）與 Phase 6（T027）改同一個檔案，依序進行
- Phase 4 的 T013、T015、T017、T018 → T020 → T022
- Phase 5 依賴 Phase 2 的 `questionResults`
