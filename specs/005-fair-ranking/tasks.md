---

description: "005 公平機制的實作任務清單"
---

# Tasks: 公平機制

**Input**: Design documents from `/specs/005-fair-ranking/`

**Prerequisites**: plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**Tests**: 憲章原則六要求每個功能都有正常與邊界案例的自動測試、判定邏輯必須有單元測試、跨角色的主要流程必須有端對端測試
（老師加至少兩組學生），所以本清單包含測試任務。同一個階段內，先寫測試並確認測試失敗，再寫實作。

**Organization**: 依 user story 分階段，順序同 spec 的優先順序（US1～US3 為 P1，US4 為 P2）。規則代碼、活動檔 3 版、排名型別的擴充
與快照欄位放在 Foundational（純速度下行為不變），每個 story 再加入自己的規則、事件與畫面。005 會修改 002、003 的程式
（research R-14），每個 Phase 結束時 001～003 的測試都必須照常通過。

**Gate**：依憲章品質關卡 1（2026-10-22 修訂），`checklists/requirements-quality.md` 由非負責人的組員全部勾選、組員
Approve 之後，本子功能才可以合併到 main；implement 可以在勾選前開始，勾選時發現需求問題，先改文件再改程式與測試。
依開發路線圖，005 由 B 負責；使用者在 2026-10-22 決定先繼續開發，所以 Claude 可以在 003 合併前先在 `005-fair-ranking`
分支上實作。implement 一次只做一個 Phase，該 Phase 的測試通過後才能進入下一個（品質關卡 3）。

## Format: `[ID] [P?] [Story] Description`

- **[P]**：可以平行進行（不同檔案、不依賴尚未完成的任務）
- **[Story]**：所屬的 user story（US1～US4）
- 路徑都相對於 repo 根目錄；指令以 Windows PowerShell 為準
- 「約定 N」指 001 plan 的「全專案共用約定」第 N 點；「R-xx」指本子功能的 research.md；「003 R-xx」指 003 的 research.md
- 「T2」指 `tests/fixtures/question-sets/T2-group.json`：第 1、2 題是有（1）（2）兩個小題的題組，第 3、4 題是單題；配 2 組時上限是 2
- 「範例」指 spec US2 的提交順序：第 1 組第 1 題、第 2 組第 1 題、第 1 組第 2 題、第 2 組第 2 題、第 1 組第 3 題、第 2 組第 3 題、第 2 組第 4 題

---

## Phase 1: Setup（基準確認）

**Purpose**：確認 003 已合併進分支，記錄測試數量作為「001～003 的測試照常通過」的基準。不新增套件（R-13）

- [X] T001 確認 `005-fair-ranking` 分支已合併 003（含 001、002）：`npm run typecheck`、`npm test`、`npm run build` 全部通過，把測試數量記在本 Phase 的 AI 對話紀錄中（plan「實作順序建議」第 1 階段）

**Checkpoint**：`npm run typecheck`、`npm test` 通過

---

## Phase 2: Foundational（規則代碼、活動檔 3 版、排名型別、快照欄位）

**Purpose**：所有 user story 都需要的規則代碼與說明句子、保存規則的活動檔、擴充後的排名型別，以及三種快照的
`rankingRule` 與老師矩陣的新欄位。這個階段結束時，活動一律是純速度，畫面與 003 相同

**⚠️ CRITICAL**：這個階段完成前，不能開始任何 user story

### 共用的規則代碼、上限與說明句子（`shared/`）

- [X] T002 [P] 寫 `shared/tests/unit/fairness.test.ts`（data-model「上限」「說明句子」）：`capFor` 的 (4, 2) → 2、(5, 2) → 3、(3, 3) → 1、(3, 4) → 1、(1, 10) → 1、(20, 3) → 7；`RankingRuleIdSchema` 只接受 `speed`、`cap`；`RANKING_RULE_LABELS` 為「純速度」「均分上限」；`describeRankingRule` 的 `{ id: 'speed', cap: null }` →「純速度」、`{ id: 'cap', cap: 2 }` →「均分上限（每組最多成功 2 題）」；`describeRankingNote` 的跳過 →「第 1 組已達上限 2 題」、遞補一組 →「遞補：第 1 組已達上限」、遞補兩組 →「遞補：第 1 組、第 3 組已達上限」；`describeNoWinnerReason` 一組 →「唯一送出的第 1 組已達上限 1 題」、兩組 →「送出的第 1 組、第 2 組都已達上限 1 題」；組名函式回傳「紅隊」時句子是「紅隊已達上限 2 題」；組名函式找不到組別時使用編號本身、不丟出例外；`SetRankingRuleRequestSchema` 的 `rule` 為 `fastest` 或缺少 `activityId` 時失敗
- [X] T003 [P] 建立 `shared/src/fairness.ts`（data-model、research R-05、R-06）：`RankingRuleIdSchema`（`z.enum(['speed', 'cap'])`）與型別；`RANKING_RULE_LABELS`（`Object.freeze`）；`capFor(questionCount, groupCount)`（`Math.ceil`）；`RankingNote`（`{ kind: 'skipped', groupId, cap }` 或 `{ kind: 'substitute', skippedGroupIds }`）與 `NoWinnerReason`（`{ kind: 'all-skipped', groupIds, cap }`）型別；`describeRankingNote(note, groupName)`、`describeNoWinnerReason(reason, groupName)`、`describeRankingRule(view)`（多個組別以「、」連接）；`SetRankingRuleRequestSchema { activityId: 1～64 字, rule }`。註解寫明 004 的結果頁與 CSV 用同樣的函式產生說明欄（R-11）。本檔不匯入 `activity.ts`，避免循環相依
- [X] T004 修改 `shared/src/activity.ts`（data-model「Activity」「RankingRuleChange」，R-01）：`ACTIVITY_SCHEMA_VERSION` 改為 `3`；新增 `RankingRuleChangeSchema { from, to, at, by: TransitionBy }`、`Activity.rankingRule`、`Activity.rankingRuleChanges`；驗證規則：每筆 `from` ≠ `to`、第 2 筆起 `from` 等於前一筆的 `to`、有紀錄時最後一筆的 `to` 等於 `rankingRule`、依時間排序、每一筆的 `at` 不晚於第一筆階段切換；`upgradeActivity` 改為：1 版補上 `questionTextToggles: []`，1、2 版補上 `rankingRule: 'speed'` 與 `rankingRuleChanges: []`，都改成 3 版；在 `shared/tests/unit/activity.test.ts` 加入：1 版與 2 版的活動解析為 3 版純速度、紀錄為空；紀錄不相接、最後一筆與 `rankingRule` 不同、`from` 等於 `to`、時間倒序、晚於「開始」時都失敗；原有 2 版升級的測試改為期待 3 版
- [X] T005 修改 `shared/src/api/errors.ts`：加入 `RANKING_RULE_LOCKED: 409`（contracts/realtime.md「新增的錯誤代碼」）；從 `shared/src/index.ts` 匯出 T003～T005 的全部型別與函式
- [X] T006 修改 `shared/src/realtime.ts`（data-model「快照的修改」）：新增 `RankingRuleViewSchema`（strict：`id`、`cap: 正整數 | null`，並檢查「`id` 為 `cap` ⇔ `cap` 不是 `null`」）；公開資訊加入 `rankingRule`；`TeacherAnswerEntrySchema` 加入 `finalPosition: 正整數 | null`、`skipped: boolean`、`note: string | null`；`TeacherQuestionAnswersSchema` 加入 `noWinnerNote: string | null`；`ClientToServerEvents` 加入 `'teacher:set-ranking-rule'`（內容 `SetRankingRuleRequest`，回覆 `Ack<{ snapshot: TeacherSnapshot }>`）；在 `shared/tests/unit/realtime.test.ts` 加入：學生版或大螢幕版多出 `finalPosition`、`skipped`、`note` 時解析失敗；`{ id: 'cap', cap: null }` 與 `{ id: 'speed', cap: 2 }` 失敗

### 排名型別的擴充（`server/src/buzzing/ranking/`，research R-04）

- [X] T007 [P] 在 `server/tests/unit/buzzing/speed-rule.test.ts` 加入：每一筆的 `finalPosition` 等於 `position`、`note` 為 `null`；只有第一筆 `success` 為 `true`；每題的 `noWinnerReason` 為 `null`（沒有提交的題目也是）
- [X] T008 修改 `server/src/buzzing/ranking/ranking-rule.ts`：`RankingEntry` 加入 `finalPosition: number | null`、`success: boolean`、`note: RankingNote | null`；`QuestionRanking` 加入 `noWinnerReason: NoWinnerReason | null`；`RankingRule.id` 改為 `RankingRuleId`；更新檔頭註解（005 已加入均分上限）；修改 `speed-rule.ts` 填上新欄位（data-model「RankingRule」純速度規則）

### 快照與老師矩陣的新欄位（research R-07、R-08）

- [X] T009 [P] 在 `server/tests/unit/activities/snapshots.test.ts` 加入：純速度的活動三種快照的 `rankingRule` 都是 `{ id: 'speed', cap: null }`；均分上限、T2、2 組時都是 `{ id: 'cap', cap: 2 }`、4 組時 `cap` 為 1；學生版版本號在規則更改紀錄每多一筆時加 1、大螢幕版也加 1、老師版隨 `activity.revision` 加 1；沒有提交時三者仍等於 `activity.revision`；學生版與大螢幕版以 strict schema 解析通過、沒有 `finalPosition`、`skipped`、`note`、`noWinnerNote`
- [X] T010 [P] 在 `server/tests/unit/buzzing/answer-views.test.ts` 加入：純速度時 `teacherAnswers` 每一格的 `finalPosition` 等於 `position`、`skipped` 為 `false`、`note` 為 `null`，每題的 `noWinnerNote` 為 `null`（與 003 的矩陣相同）
- [X] T011 修改 `server/src/activities/snapshots.ts`：`publicView` 加入 `rankingRule`（`cap` 以 `capFor(本回合題數, 組數)` 計算，純速度時為 `null`）；`studentRevision` 加上 `rankingRuleChanges.length`、`screenRevision` 改為 `1 + transitions.length + rankingRuleChanges.length`，更新版本號的註解；修改 `server/src/buzzing/answer-views.ts` 的 `teacherAnswers`：每一格帶出 `finalPosition`、`skipped`（`note?.kind === 'skipped'`）、`note`（`describeRankingNote`，組名取自活動的組別），每題帶出 `noWinnerNote`（`describeNoWinnerReason`）
- [X] T012 修改 `server/src/activities/activity-service.ts` 的 `create`：寫入 `schemaVersion: 3`、`rankingRule: 'speed'`、`rankingRuleChanges: []`（US1 的 T020 再改成依請求）；修改 `server/tests/helpers/activity-sample.ts` 同步新欄位；`server/tests/unit/activities/json-file-activity-repository.test.ts` 的 1 版升級測試改為期待 3 版

### 測試工具

- [X] T013 [P] 修改 `server/tests/helpers/realtime-harness.ts`：`createActivity` 的選項加入 `rankingRule`；新增 `setRankingRule(client, activityId, rule)`（送出 `teacher:set-ranking-rule` 並回傳回覆）；新增 `server/tests/helpers/seeded-random.ts`：固定種子的線性同餘亂數（`next()` 回傳 0～1、`int(min, max)`、`pick(array)`），同一個種子產生相同的序列（R-12、R-13）

**Checkpoint**：`npm test` 全部通過（001～003 的測試數量不變，只多了新的測試）；新建立的活動檔是 3 版純速度；
老師矩陣與 003 相同

---

## Phase 3: User Story 1 - 選擇排名規則（Priority: P1）🎯 MVP

**Goal**：老師在建立活動時與「準備中」選擇「純速度」或「均分上限」（預設純速度），三種頁面 1 秒內顯示規則名稱與上限；
活動開始後與非老師身分的更改一律被伺服器拒絕

**Independent Test**：建立活動時選「均分上限」，老師、學生、大螢幕頁面都顯示「均分上限（每組最多成功 n 題）」；
準備中改成純速度，三個頁面 1 秒內更新；按「開始」後再送更改，伺服器回覆「搶答開始後不能更改規則」

### Tests for User Story 1

- [X] T014 [P] [US1] 寫 `server/tests/unit/fairness/fairness-service.test.ts`（`FakeActivityRepository`、`RecordingBroadcaster`）：準備中由純速度改成均分上限 → 保存一次、`rankingRule` 為 `cap`、紀錄一筆（`from: 'speed'`、`to: 'cap'`、老師的 `teacherSessionId`、注入的時間）、`activity.revision` 加 1、廣播對象 `'everyone'`、回傳老師版快照；改成相同的規則 → 不保存、不廣播、回傳目前的老師版快照；搶答中與已結束 → `RANKING_RULE_LOCKED`（message「搶答開始後不能更改規則。」與 hint），不保存、不廣播；活動不存在 → `ACTIVITY_NOT_FOUND`；保存失敗 → `INTERNAL_ERROR`、記憶體不變；改了再改回 → 紀錄兩筆、`rankingRule` 回到 `speed`
- [X] T015 [P] [US1] 在 `server/tests/unit/activities/activity-service-create.test.ts` 加入：請求沒有 `rankingRule` 時為 `speed`、帶 `cap` 時為 `cap`，紀錄都是空的；在 `server/tests/integration/activities-api.test.ts` 加入：`POST /api/teacher/activities` 帶 `"rankingRule": "cap"` 回覆 201、活動檔的 `rankingRule` 為 `cap`；帶 `"fastest"` 回覆 400 `VALIDATION_ERROR`、沒有建立活動（contracts/http-api.md）
- [X] T016 [P] [US1] 寫 `server/tests/integration/fairness-rule.test.ts`（真實 Socket.IO、`realtime-harness`）：老師、第 1 組與第 2 組學生、大螢幕各一個連線；準備中改成均分上限 → 1 秒內四個連線都收到 `rankingRule` 為 `{ id: 'cap', cap: n }` 的快照、學生版與大螢幕版的 `revision` 比之前大；改成相同的規則 → 沒有任何連線收到新快照；按「開始」後送更改 20 次、「結束」後送 20 次 → 全部 `RANKING_RULE_LOCKED`、規則不變、沒有廣播；學生與大螢幕連線各送 20 次 → 全部 `NOT_TEACHER`；沒有憑證的連線 → `TEACHER_AUTH_REQUIRED`；`rule` 不正確 → `VALIDATION_ERROR`（SC-004）；同一個老師連線不等待回覆連續送出「開始」與「更改」→ 更改被拒；連續送出「更改」與「開始」→ 兩者都成功、活動以新規則進入搶答中（R-02）；重新啟動伺服器後規則與紀錄不變（FR-004）
- [X] T017 [P] [US1] 在 `web/tests/activity-create-page.test.tsx` 加入：「排名規則」預設選「純速度」；改選「均分上限」後顯示「每組最多成功 n 題」，n 隨選擇的題目集題數與組數即時改變（T2：2 組 2、3 組 2、5 組 1）；送出的請求帶 `rankingRule: 'cap'`；沒有改時帶 `'speed'`
- [X] T018 [P] [US1] 寫 `web/tests/ranking-rule-control.test.tsx`：準備中顯示兩個單選、目前的規則被選取；選另一個時送出 `teacher:set-ranking-rule`（`activityId`、`rule`），等待回覆時兩個單選停用；斷線時停用；回覆錯誤時顯示 `message` 與 `hint`、選取回到快照中的規則；搶答中與已結束只顯示唯讀文字「排名規則：均分上限（每組最多成功 2 題）」，沒有單選；在 `web/tests/activity-control-page.test.tsx` 加入：控制頁在準備中與搶答中都有「排名規則」區塊；在 `web/tests/student-page.test.tsx` 與 `web/tests/screen-page.test.tsx` 加入：準備中與搶答中都顯示「排名規則：純速度」或「排名規則：均分上限（每組最多成功 2 題）」，快照的規則改變時文字跟著改變

### Implementation for User Story 1

- [X] T019 [US1] 建立 `server/src/fairness/messages.ts`（`RANKING_RULE_LOCKED` 的 message、hint，contracts/realtime.md）與 `server/src/fairness/fairness-service.ts`：`FairnessService.setRankingRule(activityId, rule, teacher)` 透過 `ActivityService.transact()`：不在準備中 → 丟出 `RANKING_RULE_LOCKED`；與目前相同 → `change: null`；否則加入一筆紀錄、`rankingRule` 改成 `rule`、`revision` 加 1、廣播 `'everyone'`；回傳老師版快照（寫法同 003 的 `BuzzingService.setQuestionText`）；pino log 只記錄活動編號、規則代碼與 `revision`
- [X] T020 [US1] 修改 `shared/src/api/activities.ts` 的 `CreateActivityRequestSchema` 加入選填的 `rankingRule`；修改 `server/src/activities/activity-service.ts` 的 `create` 寫入 `request.rankingRule ?? 'speed'`
- [X] T021 [US1] 建立 `server/src/fairness/fairness-handlers.ts`：`teacher:set-ranking-rule` 的 schema 與角色檢查（學生、大螢幕 → `NOT_TEACHER`；沒有老師憑證 → `TEACHER_AUTH_REQUIRED`，同 003 的 `teacher:set-question-text`）；修改 `server/src/server.ts` 組裝 `FairnessService` 並合併事件處理；修改 `server/src/realtime/activity-channel.ts` 的註解列出 005 的事件
- [X] T022 [P] [US1] 建立 `web/src/pages/teacher/RankingRuleOptions.tsx`：兩個單選（`fieldset` + `legend`「排名規則」）與說明「純速度（預設）：每題最先送出的組成功」「均分上限：每組最多成功 n 題，已達上限的組由後面的組遞補」，props 為目前的規則、上限、停用與 `onChange`；文字放在 `web/src/pages/teacher/messages.ts`，規則名稱來自 `RANKING_RULE_LABELS`；修改 `ActivityCreatePage.tsx`：在組別設定下方放入，上限以 `capFor(選擇的題目集題數, 組數)` 即時計算，請求帶 `rankingRule`
- [X] T023 [US1] 建立 `web/src/pages/teacher/RankingRuleControl.tsx`：準備中使用 `RankingRuleOptions`，選了就送出 `teacher:set-ranking-rule`（不需要確認，R-10），送出中與斷線時停用、錯誤時顯示訊息；之後顯示唯讀文字（`describeRankingRule`）；修改 `ActivityControlPage.tsx` 放在 `QuestionTextToggle` 旁邊
- [X] T024 [P] [US1] 修改 `web/src/pages/student/StudentPhaseView.tsx` 與 `web/src/pages/screen/ScreenPage.tsx`：在活動名稱下方顯示「排名規則：」加上 `describeRankingRule(snapshot.rankingRule)`，大螢幕沿用 002 的大字；文字放在各自的 `messages.ts`

**Checkpoint**：US1 的單元、整合、元件測試通過；在瀏覽器建立均分上限的活動，老師、學生、大螢幕都顯示規則與上限，
準備中改規則後三個頁面 1 秒內更新，開始後控制頁只剩唯讀文字

---

## Phase 4: User Story 2 - 均分上限（Priority: P1）

**Goal**：均分上限規則跨所有題目、依序號逐筆處理被接受的提交：已達上限的組被跳過、由後面的組遞補；活動選了均分上限時，
老師矩陣的成功組依這個規則計算

**Independent Test**：以範例的事件序列分別執行兩種規則，結果與 spec US2 情境 1、2 相同；情境 3～6 也相同

### Tests for User Story 2

- [X] T025 [P] [US2] 寫 `server/tests/unit/buzzing/cap-rule.test.ts`（用 `server/tests/helpers/event-sample.ts` 產生事件）：範例在均分上限下第 1、2 題第 1 組成功、第 3 題第 1 組跳過（`position` 1、`finalPosition` null、`note` 為跳過與 `cap` 2）由第 2 組遞補（`position` 2、`finalPosition` 1、`note` 為遞補 `['g1']`）、第 4 題第 2 組成功，同一份事件以 `speedRule` 執行是第 1 組成功第 1～3 題（SC-001）；US2 情境 3（5 題 2 組）、情境 4（3 題 3 組，第 2 題 `winner` 為 null、`noWinnerReason` 為 `{ all-skipped, ['g1'], 1 }`）、情境 6（2 題 2 組，先送第 2 題）結果與 spec 相同（SC-002）；情境 5：T2 的第 2 題是題組，成功後該組只加 1 題；Clarifications：第 1 組達上限後送出第 2 組已經成功的題目 → 第 1 組那一筆跳過、沒有最終順位，排在它後面的第 3 組最終順位減 1；被拒收的提交不參與（拒收的那一筆不會讓該組成功或被跳過）；沒有人作答的題目算在題數內（4 題只有 2 題有人作答時上限仍是 ⌈4 ÷ 2⌉）；組數多於題數時上限為 1；排在成功組之後、沒有被跳過的提交 `success` 為 false、`note` 為 null、照常有最終順位；輸入的事件陣列沒有被修改；同一份事件重算 100 次結果完全相同（SC-003）
- [X] T026 [P] [US2] 在 `cap-rule.test.ts` 加入性質測試（R-12，`seeded-random.ts`）：以 200 個種子各產生一組隨機事件序列（2～10 組、1～20 題、每組每題最多一筆被接受、夾雜被拒收的提交），每一組都確認：每組成功題數不超過 `capFor`、每題最多一個成功組、成功組的 `finalPosition` 是 1、被跳過的提交 `finalPosition` 為 null 且 `note.kind` 是 `skipped`、成功且 `position` 大於 1 的提交 `note.kind` 是 `substitute` 且 `skippedGroupIds` 等於排在它前面的組、有提交但沒有成功組的題目 `noWinnerReason` 列出全部送出的組、沒有任何組達到上限時結果與 `speedRule` 相同；失敗時訊息印出種子
- [X] T027 [P] [US2] 在 `server/tests/unit/buzzing/answer-views.test.ts` 加入：活動的 `rankingRule` 為 `cap` 時 `teacherAnswers` 依均分上限計算成功組（範例的第 3 題 `winnerGroupId` 為 `g2`）；`rankingRule` 為 `speed` 時與 003 相同

### Implementation for User Story 2

- [X] T028 [US2] 建立 `server/src/buzzing/ranking/cap-rule.ts`（R-03）：`capRule: RankingRule`，`id: 'cap'`；`cap = capFor(questionNumbers.length, groups.length)`；被接受的提交依 `seq` 排序後逐筆處理（`wins` 與 `winner` 兩個 Map），再依題目產生 `entries`（原始順位、最終順位、`success`、`note`）與 `noWinnerReason`；純函式，不讀時間、不修改輸入；註解寫明處理順序是跨題目依序號（US2 情境 6）與 Clarifications 的讀法
- [X] T029 [US2] 修改 `server/src/buzzing/ranking/index.ts`：`rankingRuleFor(activity)` 依 `activity.rankingRule` 回傳 `capRule` 或 `speedRule`；匯出 `capRule`；更新註解（004 以 `rankingRuleFor(activity).rank(...)` 取得結果，R-11）

**Checkpoint**：US2 的測試通過；性質測試 200 組全部通過；均分上限的活動在老師矩陣的成功組依規則計算

---

## Phase 5: User Story 3 - 結果說明（Priority: P1）

**Goal**：每一筆被接受的提交都有原始順位、最終順位、是否成功與說明；老師矩陣在搶答中與結束後標示「已達上限（跳過）」、
最終順位與遞補說明；學生與大螢幕在結束前看不到這些資料（R9）。結果頁與 CSV 的版面由 004 使用同一份資料與句子（R-11）

**Independent Test**：T2、2 組、均分上限的活動依範例送出後，老師矩陣第 3 題的第 1 組顯示「已達上限（跳過）」與「第 1 組已達上限 2 題」，
第 2 組顯示「最終第 1 位」「成功」與「遞補：第 1 組已達上限」；學生連線收到的資料中沒有這些內容

### Tests for User Story 3

- [X] T030 [P] [US3] 在 `server/tests/unit/buzzing/answer-views.test.ts` 加入：均分上限、範例的事件下，第 3 題的兩格依序為 `{ g1, position 1, finalPosition null, skipped true, note「第 1 組已達上限 2 題」}`、`{ g2, position 2, finalPosition 1, skipped false, note「遞補：第 1 組已達上限」}`；只送到序號 5 時第 3 題的 `noWinnerNote` 為「唯一送出的第 1 組已達上限 2 題」；組名是「紅隊」「藍隊」時說明使用組名（FR-011、SC-005 的資料部分）
- [X] T031 [P] [US3] 在 `web/tests/answer-matrix.test.tsx` 加入：被跳過的格子顯示「已達上限（跳過）」標籤與說明，不只靠顏色；遞補成功的格子顯示「第 2 位」「最終第 1 位」「成功」與說明；最終順位等於原始順位時不顯示「最終第 m 位」；`noWinnerNote` 不是 null 時成功組欄顯示「—」與原因；純速度的快照畫面與 003 相同（沒有任何新的文字）
- [X] T032 [P] [US3] 寫 `server/tests/integration/fairness-judging.test.ts`（真實 Socket.IO）：T2、2 組、均分上限；第 1、2 組各兩個學生連線與一個大螢幕連線記錄收到的全部內容；依範例送出 → 老師矩陣的成功組依序是 `g1、g1、g2、g2`，第 3 題兩格的 `finalPosition`、`skipped`、`note` 與 T030 相同；第 1 組送出第 3 題時，第 1 組學生收到的快照中沒有 `finalPosition`、`skipped`、`note`、`noWinnerNote` 欄位，也沒有「已達上限」「遞補」的字串（FR-013）；大螢幕收到的內容同樣沒有；按「結束」後老師矩陣保留同樣的內容；把 003 的 `server/tests/integration/buzzing-scale.test.ts` 改成純速度與均分上限各跑一次，均分上限下每筆被接受的提交仍在 1 秒內出現在老師與同組頁面（plan Performance Goals）

### Implementation for User Story 3

- [X] T033 [US3] 修改 `web/src/pages/teacher/AnswerMatrix.tsx`（R-10）：被跳過的格子顯示「已達上限（跳過）」標籤（文字加邊框，不只靠顏色）與說明；`finalPosition` 不是 null 且不等於 `position` 時在「第 n 位」後面顯示「最終第 m 位」；成功的格子有 `note` 時在「成功」旁顯示說明；成功組欄在 `winnerGroupId` 為 null 且 `noWinnerNote` 不是 null 時顯示「—」與原因；表格說明文字補上均分上限的意思；文字放在 `web/src/pages/teacher/messages.ts` 的 `ANSWER_MATRIX_MESSAGES`

**Checkpoint**：三個 P1 完成，可以展示「選均分上限 → 依範例送出 → 老師矩陣顯示跳過與遞補」；學生看不到任何跳過資料有自動測試證明

---

## Phase 6: User Story 4 - 可重現（Priority: P2）

**Goal**：同一份事件紀錄與同一個規則永遠算出同一個結果；伺服器重新啟動後規則與結果不變；舊的活動檔讀回時是純速度

**Independent Test**：均分上限的活動依範例送出後重新啟動伺服器，老師矩陣與重新啟動前完全相同

### Tests for User Story 4

- [X] T034 [P] [US4] 在 `server/tests/integration/fairness-judging.test.ts` 加入重新啟動的測試：依範例送出、按「結束」後記下老師矩陣，`harness.restart()` 後老師重新連線取得的 `rankingRule` 與 `answers` 和重新啟動前完全相同（US4 情境 2、SC-003）
- [X] T035 [P] [US4] 在 `server/tests/unit/activities/json-file-activity-repository.test.ts` 加入：把 2 版的活動檔（003 建立，沒有規則欄位）放進資料夾，`loadAll` 讀回為 3 版純速度、紀錄為空；更改規則後保存，檔案是 3 版、`rankingRule` 與紀錄都在；規則更改紀錄不合法（例如最後一筆與 `rankingRule` 不同）的活動檔被略過並列在 `skippedFiles`

### Implementation for User Story 4

- [X] T036 [US4] 確認 T034、T035 通過；若有失敗，修正 `shared/src/activity.ts` 的升級或 `cap-rule.ts`（規則必須只依賴輸入）。本 story 的實作大部分在 T004、T028，這裡只補齊測試與修正

**Checkpoint**：四個 user story 都可以獨立操作；SC-001～SC-004 都有自動測試

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T037 [P] 修改 `e2e/helpers/activity.ts` 的 `createActivity(page, name, options?)`：選項 `groupCount`（刪掉多出的組別）與 `rankingRule`（`'speed' | 'cap'`），沒有帶時行為不變；寫 `e2e/fairness.spec.ts`：老師以 T2、2 組、均分上限建立活動；第 1、2 組學生頁與大螢幕都顯示「排名規則：均分上限（每組最多成功 2 題）」；開始後依範例送出（每一步等「已送出」）；老師矩陣第 3 題第 1 組顯示「已達上限（跳過）」與「第 1 組已達上限 2 題」、第 2 組顯示「最終第 1 位」與「遞補：第 1 組已達上限」，成功組欄依序是第 1 組、第 1 組、第 2 組、第 2 組；第 1 組學生頁沒有「已達上限」的文字；控制頁的規則只剩唯讀文字
- [X] T038 [P] 修改 `README.md` 的「頁面與老師 PIN」：`/teacher` 一列加入「建立活動時選擇排名規則（純速度或均分上限）」，`/student` 與大螢幕說明會顯示規則
- [X] T039 [P] 修改 `docs/traceability.md`：E2、E3、D4、D7、D11、D12、R4、R9 的列加入 005 的 FR、程式位置、自動測試與人工測試編號（E3、D7 的子功能欄已有 005，補上其他欄位）
- [X] T040 [P] 建立 `docs/manual-tests/005-fair-ranking.md`：依 quickstart 情境 A～H 列出步驟、預期結果、實際結果與截圖欄位（格式同 `docs/manual-tests/003-buzzing.md`）；情境 G 註明在 004 驗收
- [X] T041 寫 `specs/005-fair-ranking/diagram-verification.md`（憲章原則十）：逐一比對三張圖與實作（plan「圖與程式的對照」），列出差異與處理方式
- [X] T042 執行 `npm run typecheck`、`npm test`、`npm run build`、`npm run test:e2e`、`npm run check:secrets` 全部通過；001～003 的測試數量與 T001 相同（只多了新的測試）；`fairness-rule.test.ts` 與 `fairness-judging.test.ts` 連續執行 5 次都通過
- [X] T043 匯出各 Phase 的 AI 對話紀錄到 `docs/ai-logs/005/`（檔名 `2026-MM-DD-claude-implement-<階段>.md`），提交前以 `npm run check:secrets` 檢查，並確認沒有代理連接埠、PEM 標記、個人資料

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup（Phase 1）**：沒有相依，立即開始
- **Foundational（Phase 2）**：依賴 Setup；完成前不能開始任何 user story
- **US1（Phase 3）**、**US2（Phase 4）**：都只依賴 Foundational，可以平行
- **US3（Phase 5）**：依賴 US2（需要均分上限才有跳過與遞補）；元件測試 T031 只依賴 Foundational 的快照欄位，可以提早寫
- **US4（Phase 6）**：依賴 US1（建立與更改規則）與 US2
- **Polish（Phase 7）**：依賴全部 user story

### User Story Dependencies

- **US1（P1）**：Foundational 之後即可開始；不依賴其他 story
- **US2（P1）**：Foundational 之後即可開始；不依賴 US1（測試以純函式與活動樣本進行）
- **US3（P1）**：依賴 US2 的 `capRule`；整合測試 T032 以 `createActivity({ rankingRule: 'cap' })` 建立活動，依賴 T020
- **US4（P2）**：依賴 US1、US2

### Within Each User Story

- 先寫測試並確認失敗，再實作
- `shared/` 的型別與函式先於伺服器與畫面
- 伺服器的服務先於事件處理，事件處理先於畫面
- story 完成後才進入下一個優先順序

### Parallel Opportunities

- Foundational 的 T002、T007、T009、T010、T013 是不同檔案，可以同時撰寫；T003 與 T002 可以同時進行
- US1 的測試 T014～T018 可以同時撰寫；實作 T022、T024 可以和伺服器的 T019～T021 平行
- US2 的 T025～T027 可以同時撰寫，也可以在 US1 進行時開始
- Polish 的 T037～T040 可以同時進行

---

## Parallel Example: User Story 1

```text
同時撰寫測試：
Task: "fairness-service.test.ts（T014）"
Task: "activity-service-create.test.ts、activities-api.test.ts（T015）"
Task: "fairness-rule.test.ts（T016）"
Task: "activity-create-page.test.tsx（T017）"
Task: "ranking-rule-control.test.tsx、student-page、screen-page（T018）"

同時撰寫獨立模組：
Task: "fairness/messages.ts、fairness-service.ts（T019）"
Task: "teacher/RankingRuleOptions.tsx（T022）"
Task: "StudentPhaseView.tsx、ScreenPage.tsx（T024）"
```

## Parallel Example: User Story 2

```text
不依賴 US1，可以提早寫：
Task: "cap-rule.test.ts（T025、T026）"
Task: "answer-views.test.ts 的規則選擇（T027）"
```

---

## Implementation Strategy

### MVP First

1. Phase 1 Setup、Phase 2 Foundational（001～003 的測試照常通過）
2. Phase 3 US1：可以選規則、三頁顯示、開始後鎖住
3. **STOP and VALIDATE**：依 quickstart 情境 A、B 驗證
4. Phase 4 US2 + Phase 5 US3：均分上限與老師矩陣的說明（依 quickstart 情境 C～E 驗證）
5. Phase 6 US4、Phase 7 收尾

### Incremental Delivery

1. Setup + Foundational → 活動檔 3 版、排名結果有最終順位與說明的欄位（004 可以開始使用）
2. US1 → 可以選規則
3. US2 → 均分上限（006 的判錯遞補要「仍套用 005 的規則」）
4. US3 → 老師矩陣顯示跳過與遞補（004 的結果頁與 CSV 用同樣的句子）
5. US4 → 重新啟動與舊活動檔

### 每個 Phase 完成後

`npm test` 通過 → 在瀏覽器實際操作一次 → `git commit -m "feat(005): <階段內容>"` → 推送 → 匯出該段 AI 對話（T043）

---

## Notes

- [P] 任務 = 不同檔案、沒有相依
- [Story] 標籤對應 spec 的 user story，方便追溯
- 先確認測試失敗再實作
- 每個任務或一組相關任務完成後提交
- 發現 spec、plan 或圖表需要修改時，先停下來回寫文件（憲章原則二）
- 003 的提交判斷（`submission-rules.ts`）、序號、事件紀錄、`BuzzingService.submit` 與 002 的階段切換都不修改（FR-009、R-14）；
  若實作時發現需要修改，先回寫 research R-14
- 結果頁與 CSV 屬於 004（R-11）；本清單只提供 `rankingRuleFor` 的結果與說明句子，不實作 004 的頁面

## 共同需求基準 v0.7 調整（2026-11-29）

- [X] T044 合併 003 的 v0.7 版本（E4-4 延期，移除 `.xlsx` 原始檔副本）；spec、plan 的現行基準改為 v0.7，requirements-quality 的 CHK003、CHK005、CHK016 改為檢查「與 v0.7 句型一致」（不代替審查者勾選）；`shared/src/fairness.ts` 的兩種「沒有成功組」句型已符合 v0.7，程式不需修改
