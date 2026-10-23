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
| R1 | 老師與學生兩種使用者 | 002；003（只有學生能送出） | 002 FR-001～FR-004；003 FR-011 | `server/src/teacher-auth/`、`server/src/realtime/socket.ts`（握手驗證）、`web/src/pages/teacher/TeacherGate.tsx`、`web/src/pages/HomePage.tsx`；`server/src/buzzing/buzzing-handlers.ts`（`student:submit` 先確認是學生） | `server/tests/unit/teacher-auth/`、`server/tests/integration/teacher-auth-api.test.ts`、`realtime-auth.test.ts`、`web/tests/teacher-gate.test.tsx`、`e2e/smoke.spec.ts`；`server/tests/integration/buzzing-submit.test.ts` › NOT_STUDENT | `002-activity-session.md` #1～3、#8、#23 | |
| R2 | 匯入 Guided Notes，題數一致 | 001 | 001 FR-001、FR-002、FR-005、FR-021、FR-023 | `server/src/import/import-service.ts`、`server/src/guided-notes/`、`server/src/question-sets/`、`web/src/pages/teacher/ImportPage.tsx`、`QuestionSetsPage.tsx` | `server/tests/integration/guided-notes-fixtures.test.ts`（T1～T5）、`import-google-api.test.ts`、`question-sets-api.test.ts`、`e2e/import-xlsx.spec.ts` | `001-guided-notes-import.md` #1～5、#13、#15～20 | |
| R3 | 老師開啟、結束搶答 | 002（階段）；003（結束後拒收） | 002 FR-005、FR-011、FR-020、FR-022、FR-023；003 FR-005 | `server/src/activities/activity-service.ts`（`create`、`changePhase`）、`phase-rules.ts`、`web/src/pages/teacher/ActivityCreatePage.tsx`、`PhaseControls.tsx`；`server/src/buzzing/submission-rules.ts`（依階段收件）、`web/src/pages/student/StudentPhaseView.tsx`（已結束時鎖住） | `server/tests/unit/activities/phase-rules.test.ts`、`activity-service-phase.test.ts`、`server/tests/integration/activities-api.test.ts`、`realtime-sync.test.ts` › 階段切換、`e2e/activity-session.spec.ts`；`buzzing-order.test.ts` › 結束的邊界、`buzzing-submit.test.ts` › 依階段收件、`web/tests/student-page.test.tsx` › 依階段 | `002-activity-session.md` #4、#7、#13、#15；`003-buzzing.md` #15 | |
| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後） | 003 FR-019 | `server/src/buzzing/answer-views.ts`（`teacherAnswers`）、`web/src/pages/teacher/AnswerMatrix.tsx` | `server/tests/unit/buzzing/answer-views.test.ts` › 老師的「題 × 組」矩陣、`buzzing-submit.test.ts` › 老師矩陣、`web/tests/answer-matrix.test.tsx`、`e2e/buzzing.spec.ts` | `003-buzzing.md` #8～10 | |
| R5 | 成功組答案匯出到原 Guided Notes | 004 | | | | | |
| R6 | 學生在搶答開始後作答 | 002（等待畫面）；003（題目與輸入框） | 002 FR-017、FR-018；003 FR-001、FR-003 | `web/src/pages/student/StudentPhaseView.tsx`、`server/src/activities/snapshots.ts`（`toStudentSnapshot`）；`web/src/pages/student/AnswerSheet.tsx`、`AnswerCard.tsx`、`server/src/activities/rounds.ts` | `web/tests/student-page.test.tsx`、`server/tests/integration/realtime-sync.test.ts` › 題號列表；`web/tests/answer-card.test.tsx`、`answer-sheet.test.tsx`、`student-page.test.tsx` › 搶答中 | `002-activity-session.md` #8、#13；`003-buzzing.md` #1、#2 | |
| R7 | 學生以組為單位送出 | 003 | 003 FR-004、FR-009、FR-018、FR-022 | `server/src/buzzing/buzzing-service.ts`（`submit`）、`buzzing-handlers.ts`、`server/src/realtime/broadcaster.ts`（同組廣播）、`web/src/pages/student/useSubmitAnswer.ts` | `server/tests/integration/buzzing-submit.test.ts`、`server/tests/unit/buzzing/buzzing-service.test.ts`、`web/tests/use-submit-answer.test.tsx`、`e2e/buzzing.spec.ts` | `003-buzzing.md` #3、#16 | |
| R8 | 學生在結束後檢視結果 | 004 | | | | | |
| R9 | 結束前看不到其他組（伺服器端） | 002（快照只含自己組別）；003 | 002 FR-027；003 FR-020 | `server/src/activities/snapshots.ts`、`server/src/realtime/broadcaster.ts`、`rooms.ts`；`server/src/buzzing/answer-views.ts`（`myAnswers`）、`shared/src/realtime.ts`（`StudentSnapshotSchema` 不允許多餘欄位） | `server/tests/integration/realtime-filtering.test.ts`、`server/tests/unit/activities/snapshots.test.ts` › 學生版；`server/tests/integration/buzzing-visibility.test.ts`、`snapshots.test.ts` › 別組與被拒收的提交不改變第 1 組與大螢幕的快照 | `002-activity-session.md` #17；`003-buzzing.md` #12、#13 | |
| R10 | 最快的組為成功答案 | 003 | 003 FR-012、FR-013 | `server/src/buzzing/ranking/speed-rule.ts`、`server/src/activities/activity-service.ts`（`transact` 依序編號） | `server/tests/unit/buzzing/speed-rule.test.ts`、`server/tests/integration/buzzing-order.test.ts`、`buzzing-scale.test.ts` | `003-buzzing.md` #8、#9 | |
| R11 | 所有使用者的活動階段同步 | 002；003（重新整理後的作答狀態） | 002 FR-019、FR-024～FR-026；003 FR-022 | `server/src/realtime/broadcaster.ts`、`activity-channel.ts`、`web/src/realtime/useActivityChannel.ts`、`web/src/components/ConnectionBanner.tsx`；`server/src/buzzing/answer-views.ts`（`myAnswers`）、`web/src/pages/student/AnswerCard.tsx`（斷線時停用「送出」） | `server/tests/integration/realtime-sync.test.ts`、`realtime-scale.test.ts`、`realtime-reconnect.test.ts`、`web/tests/use-activity-channel.test.tsx`、`e2e/activity-session.spec.ts` › 完整流程；`server/tests/integration/buzzing-restart.test.ts`、`web/tests/student-page.test.tsx` › 重新整理與連線中斷 | `002-activity-session.md` #13、#15、#18～20、#24；`003-buzzing.md` #16、#17 | |

## 額外需求（E）

| 編號 | 需求摘要 | 子功能 | spec 條目 | 程式模組 | 自動測試 | 人工測試 | 影片時間點 |
|---|---|---|---|---|---|---|---|
| E1 | 題組：一起填完、一起送出 | 001（匯入）；003（送出） | 001 FR-012；003 FR-003、FR-007 | `server/src/guided-notes/parser/scan.ts`、`parser/index.ts`（題型）；`server/src/buzzing/submission-rules.ts`（`GROUP_INCOMPLETE`）、`web/src/pages/student/AnswerCard.tsx`（提示還沒填的小題） | `server/tests/unit/guided-notes/parser-scan.test.ts` › 題號格上下合併的題組；`buzzing-submit.test.ts` › 只填 T2 第 2 題的（1）、`web/tests/answer-card.test.tsx`、`e2e/buzzing.spec.ts` | `001-guided-notes-import.md` #2；`003-buzzing.md` #5 | |
| E2 | 匯出活動結果 CSV | 004；005（順位欄位） | | | | | |
| E3 | 更公平的搶答順位機制 | 005 | | | | | |
| E4-1 | 老師判錯遞補 | 006 | | | | | |
| E4-2 | 倒數計時自動結束 | 006 | | | | | |
| E4-3 | 大螢幕結果頁 | 002（大螢幕頁）；003（不送答案）；004；006（倒數） | 002 FR-028、FR-029；003 FR-021 | `web/src/pages/screen/`、`server/src/activities/snapshots.ts`（`toScreenSnapshot`）、`server/src/realtime/activity-channel.ts`（`screen:watch`）；`server/src/activities/snapshots.ts`（大螢幕版不含答案） | `server/tests/unit/activities/snapshots.test.ts` › 大螢幕版、`realtime-sync.test.ts` › screen:watch、`web/tests/screen-page.test.tsx`、`web/tests/screen-join-address.test.tsx`、`e2e/activity-session.spec.ts` › 完整流程；`buzzing-visibility.test.ts`（大螢幕收到 0 則）、`snapshots.test.ts` › 別組與被拒收的提交不改變第 1 組與大螢幕的快照 | `002-activity-session.md` #23、#24；`003-buzzing.md` #14 | |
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
| D1 | 整份開放，每題各自判定 | 002（回合）；003（判定） | 002 FR-008、FR-018；003 FR-001、FR-013 | `server/src/activities/activity-service.ts`（建立第 1 回合）、`snapshots.ts`（`currentRound`）；`server/src/buzzing/ranking/speed-rule.ts`（每題各自判定） | `server/tests/unit/activities/activity-service-create.test.ts`、`snapshots.test.ts`；`speed-rule.test.ts` | `002-activity-session.md` #13；`003-buzzing.md` #8 | |
| D2 | 三個階段與切換規則 | 002 | 002 FR-010、FR-020、FR-021 | `server/src/activities/phase-rules.ts`、`keyed-serial-queue.ts`、`web/src/components/ConfirmDialog.tsx`、`web/src/pages/teacher/PhaseControls.tsx` | `server/tests/unit/activities/phase-rules.test.ts`、`keyed-serial-queue.test.ts`、`server/tests/integration/realtime-auth.test.ts`、`web/tests/activity-control-page.test.tsx` › 階段切換 | `002-activity-session.md` #12～16 | |
| D3 | 每組每題只收第一筆、空白拒收、上限 200 字 | 003 | 003 FR-006、FR-008、FR-009、FR-023 | `server/src/buzzing/submission-rules.ts`、`shared/src/answers.ts`（答案正規化與上限）、`web/src/pages/student/AnswerCard.tsx`（字數） | `server/tests/unit/buzzing/submission-rules.test.ts`、`buzzing-submit.test.ts` › 每種拒收、`web/tests/answer-card.test.tsx` | `003-buzzing.md` #3、#4、#11 | |
| D4 | 伺服器遞增序號判定先後 | 003 | 003 FR-008、FR-010、FR-012 | `server/src/activities/activity-service.ts`（`transact`）、`keyed-serial-queue.ts`、`server/src/buzzing/buzzing-service.ts`（提交編號去重） | `server/tests/unit/activities/activity-service-transact.test.ts`、`buzzing-order.test.ts` | `003-buzzing.md` #9、#11 | |
| D5 | 活動代碼 + 選組加入，身分屬於分頁 | 002 | 002 FR-009、FR-012～FR-016 | `server/src/activities/activity-code.ts`、`student-routes.ts`、`web/src/pages/student/`、`web/src/session/tab-storage.ts` | `server/tests/unit/activities/activity-code.test.ts`、`server/tests/integration/activities-api.test.ts`、`realtime-sync.test.ts` › 學生加入、`web/tests/student-page.test.tsx`、`tab-storage.test.ts` | `002-activity-session.md` #6、#8～11 | |
| D6 | 組數與組名由老師設定 | 002 | 002 FR-006、FR-007、FR-016 | `server/src/activities/group-rules.ts`、`server/src/realtime/presence.ts`、`web/src/pages/teacher/ActivityCreatePage.tsx` | `server/tests/unit/activities/group-rules.test.ts`、`server/tests/integration/activities-api.test.ts`、`web/tests/activity-create-page.test.tsx` | `002-activity-session.md` #4、#5、#9 | |
| D7 | 均分上限 | 005 | | | | | |
| D8 | 學生端預設只顯示題號 | 001（保存題目敘述）；003 | 001 FR-015；003 FR-002 | `server/src/guided-notes/parser/scan.ts`（`description`）；`server/src/buzzing/buzzing-service.ts`（`setQuestionText`）、`answer-views.ts`（`questionTexts`）、`web/src/pages/teacher/QuestionTextToggle.tsx` | `parser-scan.test.ts` › 題目敘述去除前後空白；`server/tests/integration/buzzing-question-text.test.ts`、`web/tests/question-text-toggle.test.tsx`、`answer-sheet.test.tsx` | `001-guided-notes-import.md` #2；`003-buzzing.md` #6、#7 | |
| D9 | 憑證放在儲存庫以外 | 001 | 001 FR-006 | `server/src/guided-notes/google-auth.ts`、`server/src/logger.ts`（遮蔽）、`scripts/check-secrets.mjs` | `server/tests/unit/guided-notes/google-auth.test.ts`、`logger.test.ts`、`import-google-api.test.ts` › 所有回應都不含 private_key | `001-guided-notes-import.md` #14 | |
| D10 | 本機執行、一個指令啟動 | 001 | 001 plan.md（research R-19） | `server/src/index.ts`、`server/src/http/static-web.ts` | `server/tests/integration/app.test.ts` › 有 web/dist 時、`e2e/smoke.spec.ts` | `001-guided-notes-import.md` #13 | |
| D11 | 擴充點：排名規則、回合、事件紀錄、答案正規化 | 002（回合）；003（其餘） | 002 FR-008；003 FR-014～FR-016、FR-023 | `shared/src/activity.ts`（`RoundSchema`）、`server/src/activities/activity-service.ts`；`server/src/buzzing/ranking/`（`RankingRule`、`rankingRuleFor`）、`shared/src/buzzing.ts`（事件紀錄）、`shared/src/answers.ts`（答案正規化） | `server/tests/unit/activities/activity-service-create.test.ts`；`speed-rule.test.ts`、`answer-views.test.ts` › 成功組與 rankingRuleFor 相同 | —；`003-buzzing.md` #19 | |
| D12 | 重新啟動後保留活動並恢復階段 | 002；003（提交紀錄）；004（匯出備份）；005（排名規則）；006（倒數與判錯） | 002 FR-022；003 FR-016、FR-017 | `server/src/activities/json-file-activity-repository.ts`、`server/src/storage/json-file.ts`、`activity-service.ts`（`load`）、`server/src/index.ts`（啟動訊息）；`server/src/storage/jsonl-file.ts`、`json-file-activity-repository.ts`（事件紀錄與修復） | `server/tests/unit/activities/json-file-activity-repository.test.ts`、`server/tests/integration/restart-recovery.test.ts`；`server/tests/unit/storage/jsonl-file.test.ts`、`json-file-activity-repository.test.ts` › 紀錄修復、`buzzing-restart.test.ts` | `002-activity-session.md` #21、#22；`003-buzzing.md` #18、#19 | |
