---

description: "003 搶答作答與判定的實作任務清單"
---

# Tasks: 搶答作答與判定

**Input**: Design documents from `/specs/003-buzzing/`

**Prerequisites**: plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**Tests**: 憲章原則六要求每個功能都有正常與邊界案例的自動測試、判定邏輯必須有單元測試、跨角色的主要流程必須有端對端測試
（老師加至少兩組學生），所以本清單包含測試任務。同一個階段內，先寫測試並確認測試失敗，再寫實作。

**Organization**: 依 user story 分階段，順序同 spec 的優先順序（US1～US4 為 P1，US5、US6 為 P2）。提交的處理流程
（`ActivityService.transact()`、事件紀錄、廣播對象、依角色的版本號）放在 Foundational，每個 story 再加入自己的規則、
快照欄位與畫面。003 會修改 002 的程式（research R-14），每個 Phase 結束時 001、002 的測試都必須照常通過。

**Gate**：依憲章品質關卡 1（2026-10-22 修訂），`checklists/requirements-quality.md` 由非負責人的組員全部勾選、組員
Approve 之後，本子功能才可以合併到 main；implement 可以在勾選前開始，勾選時發現需求問題，先改文件再改程式與測試。
依開發路線圖，003 由 B 負責，G3（11/08，001、002 合併）之後開始、G4（11/13）合併；使用者在 2026-10-22 決定先繼續
開發，所以 Claude 可以在 002 合併前先在 `003-buzzing` 分支上實作。implement 一次只做一個 Phase，該 Phase 的測試
通過後才能進入下一個（品質關卡 3）。

## Format: `[ID] [P?] [Story] Description`

- **[P]**：可以平行進行（不同檔案、不依賴尚未完成的任務）
- **[Story]**：所屬的 user story（US1～US6）
- 路徑都相對於 repo 根目錄；指令以 Windows PowerShell 為準
- 「約定 N」指 001 plan 的「全專案共用約定」第 N 點；「R-xx」指本子功能的 research.md；「002 R-xx」指 002 的 research.md
- 「T2」指 `tests/fixtures/question-sets/T2-group.json`：第 1、2 題是有（1）（2）兩個小題的題組，第 3、4 題是單題

---

## Phase 1: Setup（基準確認與共用工具）

**Purpose**：確認 002 已合併進分支、準備分頁與提交共用的亂數編號、整理端對端測試的共用步驟。不新增套件（R-13）

- [X] T001 確認 `003-buzzing` 分支已合併 002（含 001）：`npm run typecheck`、`npm test`、`npm run build` 全部通過，把測試數量記在本 Phase 的 AI 對話紀錄中，作為「002 的測試照常通過」的基準（plan「實作順序建議」第 1 階段）
- [X] T002 [P] 把 `web/src/session/participant-id.ts` 改名為 `web/src/session/random-id.ts`，函式改名為 `newRandomId()`：「16 個隨機位元組的十六進位字串」，用 `crypto.getRandomValues`，不用 `crypto.randomUUID`（以區網 IP 開啟的 HTTP 頁面不能使用，R-05）；分頁代碼與提交編號共用；更新 `web/src/pages/student/StudentPage.tsx` 的引用；寫 `web/tests/random-id.test.ts`：結果是 32 個小寫十六進位字元、連續產生 100 次不重複、把 `crypto.randomUUID` 換成會丟出錯誤的函式時仍可產生
- [X] T003 [P] 把 `e2e/activity-session.spec.ts` 中的 `createActivity(page, name)` 與 `joinAsStudent(page, code, group)` 移到新的 `e2e/helpers/activity.ts` 並匯出，002 的端對端測試改用它們（行為不變），003 的 `e2e/buzzing.spec.ts` 共用

**Checkpoint**：`npm run typecheck`、`npm test` 通過，測試數量與 T001 相同（加上 T002 的新測試）

---

## Phase 2: Foundational（答案規則、事件紀錄、transact、廣播對象、依角色的版本號）

**Purpose**：所有 user story 都需要的共用規則與型別、事件紀錄的保存、在活動佇列內修改活動的 `transact()`、
只送給部分房間的廣播，以及不透露別組作答次數的版本號

**⚠️ CRITICAL**：這個階段完成前，不能開始任何 user story

### 共用的答案規則與事件格式（`shared/`）

- [X] T004 [P] 寫 `shared/tests/unit/answers.test.ts`（research「技術驗證」與 R-07）：`normalizeAnswer` 去掉前後的半形空白、全形空白（U+3000）、換行、Tab、不換行空白（U+00A0）與 BOM（U+FEFF）；答案中間的空白、換行與全形英數「ＣＰＵ」保持原樣；零寬空白（U+200B）不會被去掉。`countAnswerCharacters`：「中央處理器」5、「ＣＰＵ」3、組合字元「é」（`e` + U+0301）1、家庭表情符號 1、`\r\n` 1。`checkAnswers`：單題只有空白 → 一個 `empty`；題組（1）（2）都空白 → 依小題順序兩個 `empty`；沒有標籤的小題 `label` 為 `null`；去掉前後空白後剛好 200 字通過、201 字回傳 `too-long` 與 `length: 201`；答案數量和小題數不同時只回傳一個 `count-mismatch`；同時有空白與超過字數的小題時兩種都列出，空白在前；`normalized` 是每個答案正規化後的值
- [X] T005 [P] 建立 `shared/src/answers.ts`（R-07，畫面與伺服器共用）：`ANSWER_MAX_LENGTH = 200`；`normalizeAnswer(raw)` 為 `raw.trim()`，「只去掉前後的空白字元（包含全形空白與換行）」（FR-023）；`countAnswerCharacters(text)` 以 `new Intl.Segmenter(undefined, { granularity: 'grapheme' })` 計算字素數；`subQuestionDisplayLabel(label, index)`：有標籤時回傳標籤，沒有時回傳「第 n 小題」（R-10）；`checkAnswers(subQuestionLabels, rawAnswers) → { normalized: string[]; problems: AnswerProblem[] }`，`AnswerProblem` 為 `{ kind: 'count-mismatch', expected, actual }`、`{ kind: 'empty', index, label }` 或 `{ kind: 'too-long', index, label, length }`；字數以正規化後的答案計算（spec Assumptions）
- [X] T006 [P] 寫 `shared/tests/unit/buzzing.test.ts`：`SubmitAnswerRequestSchema` 的 `questionNumber` 為 0、1.5、字串時失敗；`answers` 0 個與 51 個失敗、1 個與 50 個通過；單一答案 1,000 個 UTF-16 字元通過、1,001 個失敗；`submissionId` 為 31、33 個字元、含大寫或非十六進位字元時失敗；data-model「SubmissionEvent」的兩行範例（`submissionId`、`participantId` 換成完整的 32 個字元）以 `ActivityEventSchema` 解析通過；`RejectReasonSchema` 恰好是 data-model「SubmissionOutcome」表的 8 種；`outcome` 為 `accepted` 卻帶 `reason` 時失敗；`SetQuestionTextRequestSchema` 的 `show` 不是 boolean 時失敗
- [X] T007 [P] 建立 `shared/src/buzzing.ts`（data-model）：`SubmissionIdSchema`（「32 個十六進位字元」，`/^[0-9a-f]{32}$/`）；`SubmittedAnswerSchema { raw, normalized }`，`raw`「最多 1,000 個 UTF-16 字元」；`RejectReasonSchema`（`SUBMISSION_NOT_OPEN`、`SUBMISSION_CLOSED`、`QUESTION_NOT_IN_ROUND`、`ALREADY_SUBMITTED`、`ANSWER_COUNT_MISMATCH`、`ANSWER_EMPTY`、`GROUP_INCOMPLETE`、`ANSWER_TOO_LONG`）；`SubmissionOutcomeSchema`（`{ kind: 'accepted' }` 或 `{ kind: 'rejected', reason }`，strict）；`SubmissionEventSchema`（`kind: 'submission'`、`seq` 正整數、`receivedAt` ISO 8601、`submissionId`、`groupId`、`participantId`、`questionNumber` 正整數、`answers`「1～50 個」、`outcome`）；`ActivityEventSchema`（以 `kind` 區分的 discriminated union，目前只有 `submission`，006 加入判錯事件）；`SubmitAnswerRequestSchema { questionNumber, answers: 1～50 個字串、各最多 1,000 個 UTF-16 字元, submissionId }`；`SetQuestionTextRequestSchema { activityId, show: boolean }`
- [X] T008 修改 `shared/src/activity.ts`（data-model「Activity」「QuestionTextToggle」）：`schemaVersion` 改為 `2`；新增 `QuestionTextToggleSchema { show: boolean, at: ISO 8601, by: TransitionBy }` 與 `Activity.questionTextToggles`，驗證規則「依時間排序，`show` 從 `true` 開始交替」；輸入是 `schemaVersion: 1` 且沒有 `questionTextToggles` 時，以 `z.preprocess` 補上 `questionTextToggles: []` 並改成 2 版（research R-14：讀到 1 版時自動補上，下次保存時寫成 2 版）；新增 `currentShowQuestionText(activity)`（最後一筆的 `show`，沒有紀錄時為 `false`，FR-002）；修改 `server/src/activities/activity-service.ts` 的 `create` 寫入 `schemaVersion: 2` 與 `questionTextToggles: []`，`server/tests/helpers/activity-sample.ts` 同步；在 `shared/tests/unit/activity.test.ts` 加入：1 版的活動解析為 2 版且切換紀錄為空、第一筆 `show` 為 `false` 時失敗、連續兩筆 `true` 時失敗、時間倒序時失敗
- [X] T009 修改 `shared/src/realtime.ts`（data-model「快照的修改」的共用部分）：`RoundQuestionViewSchema` 加入 `subQuestionLabels: (string | null)[]`，並驗證「長度等於 `subQuestionCount`」；新增 `MyAnswerSchema`（strict：`questionNumber`、`answers: string[]`（正規化後）、`submittedAt`），**沒有**序號、順位、成功與否（FR-020）；`ClientToServerEvents` 加入 `'student:submit'`（內容 `SubmitAnswerRequest`，回覆 `Ack<{ answer: MyAnswer }>`）與 `'teacher:set-question-text'`（內容 `SetQuestionTextRequest`，回覆 `Ack<{ snapshot: TeacherSnapshot }>`）；在 `shared/tests/unit/realtime.test.ts` 加入：`MyAnswer` 多出 `seq` 或 `position` 時解析失敗、`subQuestionLabels` 長度和 `subQuestionCount` 不同時失敗
- [X] T010 修改 `shared/src/api/errors.ts`：加入 contracts/realtime.md「新增的錯誤代碼」的 10 個代碼與 HTTP 狀態（`NOT_STUDENT` 403、`SUBMISSION_NOT_OPEN` 409、`SUBMISSION_CLOSED` 409、`QUESTION_NOT_IN_ROUND` 404、`ALREADY_SUBMITTED` 409、`ANSWER_COUNT_MISMATCH` 422、`ANSWER_EMPTY` 422、`GROUP_INCOMPLETE` 422、`ANSWER_TOO_LONG` 422、`ACTIVITY_ENDED` 409）；從 `shared/src/index.ts` 匯出 T005～T010 的全部型別與函式

### 事件紀錄的保存（research R-04、R-11）

- [X] T011 [P] 寫 `server/tests/unit/storage/jsonl-file.test.ts`：`appendJsonLine` 連續附加 3 筆後 `readJsonLines` 讀回相同內容，每行以 `\n` 結尾；附加第 4 筆後前 3 行的位元組完全相同（只增不改，FR-016）；檔案不存在時回傳空陣列；最後一行沒有換行結尾、或是寫到一半的 JSON 時，回傳 `tail: 'incomplete'` 與完整部分的位元組長度，`truncateFile` 截掉後再附加，檔案只剩完整的行；中間有無效 JSON 或不符合 schema 的行時回傳 `{ kind: 'invalid', line }`（行號從 1 起）
- [X] T012 [P] 建立 `server/src/storage/jsonl-file.ts`：`appendJsonLine(path, value)`（目錄不存在時建立；以附加模式 `'a'` 開啟、寫入一行 JSON 加 `\n`、`filehandle.sync()`、關閉）；`readJsonLines(path, schema) → { kind: 'ok', values, validBytes, tail: 'complete' | 'incomplete' } | { kind: 'invalid', line }`；`truncateFile(path, length)`；模組中沒有改寫或刪除單一行的函式（「只增不改」由檔案的寫法保證，R-04）
- [X] T013 在 `server/tests/unit/activities/json-file-activity-repository.test.ts` 加入：`appendEvent` 後 `loadAll` 讀回相同的事件；沒有事件檔的活動 `events` 為空陣列；事件檔「`seq` 不是從 1 開始連續」「`groupId` 不在活動的組別中」「`submissionId` 在活動內重複」時略過該活動並列在 `skippedFiles`，其他活動照常讀回；1 版的活動檔讀回為 2 版、`questionTextToggles` 為空（最後一行不完整與中間損壞的處理在 US6 的 T063）
- [X] T014 修改 `server/src/activities/activity-repository.ts`：`LoadedActivities.activities` 改為 `LoadedActivity[]`（`{ activity, events: ActivityEvent[] }`）；新增 `appendEvent(activityId, event): Promise<void>`，是寫入事件的唯一入口、只附加（data-model「事件紀錄」）；修改 `server/src/activities/json-file-activity-repository.ts`：`appendEvent` 以 `appendJsonLine` 寫到 `<DATA_DIR>/activities/<id>.events.jsonl`，`loadAll` 讀回每個活動同名的事件檔並做 T013 的驗證；修改 `server/tests/helpers/fake-activity-repository.ts`：記憶體中的 `events`、每次附加的 `appends` 與 `failNextAppend`（模擬寫入失敗）

### 活動服務的 transact 與廣播對象（research R-01、R-03、R-08、R-14）

- [X] T015 [P] 寫 `server/tests/unit/activities/activity-service-transact.test.ts`（`FakeActivityRepository`、`RecordingBroadcaster`）：`decide` 回傳 `change: null` 時不保存、不附加、不廣播，回傳 `result`；`change.event` 時先 `appendEvent` 再廣播（在廣播器的回呼中檢查儲存庫已有該事件），之後 `getState()` 的 `events` 包含新事件；新事件的 `seq` 不是上一筆 + 1、或不符合 `ActivityEventSchema` 時回覆 `INTERNAL_ERROR` 且沒有附加；`failNextAppend` 時回覆 `INTERNAL_ERROR`、記憶體不變，下一次 `transact` 看到的事件數不變；`change.activity` 時以 `ActivitySchema` 驗證後保存；同時有 `activity` 與 `event` 時視為程式錯誤（`INTERNAL_ERROR`，什麼都不寫）；`change.broadcast` 原樣傳給廣播器；`decide` 丟出 `ApiError` 時原樣傳出、什麼都不寫；不存在的活動回覆 `ACTIVITY_NOT_FOUND`；同一個活動的兩個 `transact` 依送入順序執行，第二個的 `decide` 看到第一個附加的事件；`load()` 讀回儲存庫中的事件
- [X] T016 [P] 寫 `server/tests/unit/realtime/broadcaster.test.ts`（以記錄 `to(room).emit` 的假 `io`）：`'everyone'` 時老師房間、每一組的房間與大螢幕房間各收到一次；`{ teacherAndGroup: 'g2' }` 時只有老師房間與 `g2` 的房間收到，其他組與大螢幕 0 次（R-08）；回傳的老師版快照與送到老師房間的內容相同
- [X] T017 修改 `server/src/realtime/broadcaster.ts`：`ActivityBroadcast.broadcast(state, audience)`，`state` 為 `ActivityState`，`BroadcastAudience = 'everyone' | { teacherAndGroup: string }`；修改 `server/tests/helpers/recording-broadcaster.ts`：記錄每次廣播的 `{ activity, events, audience }`
- [X] T018 修改 `server/src/activities/activity-service.ts`（data-model「記憶體中的活動狀態」）：記憶體改存 `ActivityState = { activity, events }`，`getById` 照舊回傳活動，新增 `getState(id)`；新增 `transact(activityId, decide)`：在 `KeyedSerialQueue` 內讀出狀態 → `decide(state)` 回傳 `{ change, result }` → 依 `change` 以 schema 驗證後保存活動檔或附加事件（附加前確認 `seq` = 上一筆 + 1，沒有事件時為 1）→ 更新記憶體 → `broadcast` 不是 `null` 時呼叫廣播器 → 回傳 `result`；保存失敗時記憶體不變、回覆 `INTERNAL_ERROR`；`transact` 必須同步呼叫 `queue.run()`，呼叫端收到事件後不經過 `await` 就進入佇列（R-03）；`changePhase` 改為透過 `transact`（廣播對象 `'everyone'`，回傳老師版快照的方式不變）；`load()` 讀回事件；002 的 `activity-service-phase.test.ts`、`activity-service-create.test.ts` 照常通過

### 依角色的快照與版本號（research R-08）

- [X] T019 在 `server/tests/unit/activities/snapshots.test.ts` 加入：沒有事件與題目敘述切換時，三種角色的 `revision` 都等於 `activity.revision`（002 相容）；老師版每多一筆事件（含被拒收的）加 1；第 1 組的學生版在第 2 組的提交被接受、任何提交被拒收時不變，在本組的提交被接受、階段切換、題目敘述切換時加 1；大螢幕版只隨階段切換遞增；T2 的 `round.questions[].subQuestionLabels` 第 1、2 題為 `['（1）', '（2）']`、第 3、4 題為 `[null]`
- [X] T020 修改 `server/src/activities/snapshots.ts`：三個快照函式改收 `ActivityState`（`toTeacherSnapshot(state, presence, serverTime)`、`toStudentSnapshot(state, groupId, serverTime)`、`toScreenSnapshot(state, serverTime)`）；新增 `teacherRevision(state)`、`studentRevision(state, groupId)`、`screenRevision(state)`，公式依 data-model「版本號」：老師「`activity.revision + events.length`」、學生「`1 + transitions.length + questionTextToggles.length + 該組被接受的提交數`」、大螢幕「`1 + transitions.length`」；`publicView` 依回合題目加上 `subQuestionLabels`；更新全部呼叫端：`broadcaster.ts`、`activity-channel.ts` 的 `teacher:watch`、`student:join`、`screen:watch` 改用 `activities.getState()`，以及 `recording-broadcaster.ts`

### 測試工具

- [X] T021 [P] 修改 `server/tests/helpers/realtime-harness.ts`：新增 `createActivity({ groups?, phase? })`（以 T2 建立活動，`phase: 'running'` 或 `'ended'` 時直接透過服務切換）、`joinStudent(code, groupId) → RecordedClient`、`submit(client, questionNumber, answers, submissionId?) → 回覆`（沒有給編號時以 `crypto.randomBytes(16)` 產生）、`eventLines(activityId)`（讀事件檔的行數與內容）；建立 `server/tests/helpers/event-sample.ts`：`submissionEvent({ seq, groupId, questionNumber, answers, outcome, receivedAt? })` 產生符合 schema 的事件，單元測試共用

**Checkpoint**：`npm test` 全部通過（001、002 的測試數量不變）；新建立的活動檔是 2 版；事件可以附加與讀回；
還沒有任何作答事件

---

## Phase 3: User Story 1 - 學生作答（Priority: P1）🎯 MVP

**Goal**：「搶答中」時學生頁每題一張作答卡片，送出後同組所有分頁 1 秒內顯示「已送出」與本組的答案；伺服器依固定順序
判斷接受或拒收並寫進事件紀錄；老師可以切換「顯示題目敘述」

**Independent Test**：建立一個用 T2 的活動，開兩個「第 1 組」分頁並開始搶答；在其中一個分頁送出第 3 題，另一個分頁
1 秒內顯示「已送出」與同樣的答案；只填第 2 題的（1）時不能送出（spec US1 的 Independent Test）

### Tests for User Story 1

- [X] T022 [P] [US1] 寫 `server/tests/unit/buzzing/submission-rules.test.ts`：`decideSubmission({ activity, events, groupId, questionNumber, answers })` 回傳 `{ outcome, answers: SubmittedAnswer[], rejection }`（`rejection` 為 `{ reason, details }`，接受時為 `null`）；準備中 → `SUBMISSION_NOT_OPEN`、已結束 → `SUBMISSION_CLOSED`；題號 5 → `QUESTION_NOT_IN_ROUND`（`details: { questionNumber: 5 }`）；本組這題已有被接受的提交 → `ALREADY_SUBMITTED`（`details.answer` 為被接受的 `MyAnswer`），其他組被接受或本組被拒收的紀錄不算；判斷順序（research R-02）：已結束且本組已送出 → `SUBMISSION_CLOSED`，本組已送出且答案空白 → `ALREADY_SUBMITTED`，數量不符且空白 → `ANSWER_COUNT_MISMATCH`（`{ expected: 2, actual: 1 }`）；單題「 　\n」→ `ANSWER_EMPTY`；題組（1）（2）都空白 → `GROUP_INCOMPLETE`（`missing: ['（1）', '（2）']`），只有（2）空白 → `['（2）']`，同時有空白與超過字數 → `GROUP_INCOMPLETE`；單題 201 字 → `ANSWER_TOO_LONG`（`{ max: 200, tooLong: [{ label: null, length: 201 }] }`），題組兩個小題都超過時兩個都列出，`label` 為小題標籤（沒有標籤時「第 n 小題」，單題才是 `null`）；去掉前後空白後剛好 200 字 → 接受；接受時 `raw` 保留原文、`normalized` 去掉前後空白；函式不修改輸入（輸入以 `Object.freeze` 凍結）
- [X] T023 [P] [US1] 寫 `server/tests/unit/buzzing/answer-views.test.ts`（本組作答狀態與題目敘述）：`myAnswers(state, groupId)` 只含該組 `accepted` 的提交、依回合題目順序、`answers` 是正規化後的值、`submittedAt` 是 `receivedAt`，結果以 `MyAnswerSchema`（strict）解析通過；其他組的提交與本組被拒收的提交都不出現；`questionTexts(activity)` 依回合題目順序回傳 T2 每題的題目敘述與各小題的敘述，題目敘述為空字串時是 `null`
- [X] T024 [P] [US1] 寫 `server/tests/unit/buzzing/buzzing-service.test.ts`（真的 `ActivityService` + `FakeActivityRepository` + `RecordingBroadcaster`）：`submit` 被接受時附加一筆 `seq` 為 1 的事件（`receivedAt` 是傳入的時間，`groupId`、`participantId` 取自加入資料），廣播對象 `{ teacherAndGroup: 'g1' }`，回傳 `MyAnswer`；被拒收時附加事件並丟出 `ApiError`（`code`、`message`、`hint`、`details` 依 contracts/realtime.md），不廣播；`failNextAppend` 時回覆 `INTERNAL_ERROR`，下一筆提交仍拿到同一個序號；以記錄輸出的 logger 確認 log 不含答案內容（憲章原則五）；`setQuestionText` 在準備中與搶答中成功（加入切換紀錄、`revision` + 1、廣播 `'everyone'`、回傳老師版快照）、與目前相同時不保存不廣播並回傳成功、已結束時回覆 `ACTIVITY_ENDED`
- [X] T025 [P] [US1] 寫 `server/tests/integration/buzzing-submit.test.ts`（realtime-harness，搶答中的活動）：第 1 組兩個連線 A、B，第 2 組一個；A 送出第 3 題「  0 」，回覆 `{ ok: true, answer: { questionNumber: 3, answers: ['0'], submittedAt } }`，1 秒內 A、B 都收到 `myAnswers` 含第 3 題的 `student:snapshot`，第 2 組收到 0 則（FR-018）；每種拒收：題號不在本回合、本組已送出（`details.answer` 是被接受的答案）、數量不符、單題空白、T2 第 2 題只填（1）（`missing: ['（2）']`，SC-005 的伺服器部分）、超過 200 字，拒收時任何連線都沒有收到新快照、事件檔多一行並記錄原因；老師連線、大螢幕連線與還沒加入的連線送出回覆 `NOT_STUDENT`，內容不符合 schema 回覆 `VALIDATION_ERROR`，這兩種都不寫進事件檔（行數不變）；新的連線以 `student:join` 加入第 1 組時，回覆的快照含本組已送出的第 3 題（FR-022）
- [X] T026 [P] [US1] 寫 `server/tests/integration/buzzing-question-text.test.ts`：老師打開「顯示題目敘述」後 1 秒內所有學生連線收到 `showQuestionText: true` 與 `questionTexts`，關閉後收到 `questionTexts: null`；大螢幕收到的快照不含題目敘述；學生與大螢幕連線送出回覆 `NOT_TEACHER`、沒有老師身分的連線回覆 `TEACHER_AUTH_REQUIRED`；已結束時回覆 `ACTIVITY_ENDED`；與目前相同時沒有任何連線收到新快照（FR-002、D8）
- [X] T027 [P] [US1] 在 `server/tests/unit/activities/snapshots.test.ts` 加入學生版的作答欄位：`myAnswers` 只有本組被接受的提交；開關關閉時 `questionTexts` 為 `null`、打開時有每題的敘述；老師版有 `showQuestionText`；學生版以 `StudentSnapshotSchema`（strict）解析通過；並在 `shared/tests/unit/realtime.test.ts` 加入：學生版多出 `answers`、`seq`、`position`、`winnerGroupId`、`entries` 任一欄位時解析失敗
- [X] T028 [P] [US1] 寫 `web/tests/answer-card.test.tsx`：單題一個輸入框；題組每個小題一個輸入框，標示「（1）」「（2）」，沒有標籤時標示「第 n 小題」；輸入框下方「已輸入 n / 200 字」（以 `countAnswerCharacters` 計算）；只填（1）時「送出」停用並顯示「（2）還沒填」；超過 200 字時停用並顯示目前字數；只有空白時停用；按鈕旁註明「送出後不能修改」；已送出時沒有輸入框，顯示「已送出」、送出時間（台北時間 `HH:mm:ss`）與本組答案（題組依小題標籤分行）；收到 `ALREADY_SUBMITTED` 時顯示「本組已送出，答案如下」與被接受的答案；連線中斷時停用並說明「連線中斷，恢復後再送出」；送出中按鈕停用；送出的結果以 `role="status"` 告知螢幕閱讀器
- [X] T029 [P] [US1] 寫 `web/tests/answer-sheet.test.tsx`：依回合題目順序每題一張卡片；`showQuestionText` 為 `false` 時沒有題目敘述，為 `true` 時顯示題目敘述與各小題的敘述（`null` 的不顯示）；收到切換開關的新快照後，已輸入但還沒送出的內容仍在（FR-002）；收到同組另一頁送出的新快照後，該題變成「已送出」，原本輸入到一半的內容被本組被接受的答案取代；在輸入框打字時假 socket 沒有送出任何事件（未送出的內容只留在這個頁面，FR-004）
- [X] T030 [P] [US1] 寫 `web/tests/use-submit-answer.test.tsx`（假的 socket）：以 `socket.timeout(5000).emitWithAck('student:submit', …)` 送出；沒有收到回覆而重試、答案沒改時沿用同一個 `submissionId`；收到接受或拒收的回覆後、或答案改變後產生新的編號（R-05）；未連線時不送出；逾時顯示「沒有收到回應，請再按一次送出」；錯誤回覆顯示伺服器的 `message` 與 `hint`
- [X] T031 [P] [US1] 寫 `web/tests/question-text-toggle.test.tsx`：準備中與搶答中顯示「顯示題目敘述」開關並反映 `showQuestionText`；按下立即送出 `teacher:set-question-text`，不需要確認（R-10）；已結束時不顯示；錯誤回覆以 `ErrorMessage` 顯示

### Implementation for User Story 1

- [X] T032 [P] [US1] 建立 `server/src/buzzing/messages.ts`：contracts/realtime.md「新增的錯誤代碼」表的 `message` 與 `hint`（憲章原則八）；`GROUP_INCOMPLETE` 依 `missing` 組成「（2）還沒填。」，多個小題以「、」連接；`ANSWER_TOO_LONG` 依 `tooLong` 組成「（1）目前 230 字，最多 200 字。」，單題（`label` 為 `null`）為「答案目前 230 字，最多 200 字。」
- [X] T033 [P] [US1] 建立 `server/src/buzzing/submission-rules.ts`：`decideSubmission`（純函式，T022）：判斷順序依 research R-02 第 3 步「階段 → 題號在本回合 → 本組已送出 → 答案數量 → 空白 → 字數」，答案檢查使用 `shared` 的 `checkAnswers`，第一個不符合的就是拒收原因；回傳的 `details` 依 contracts/realtime.md 的失敗表
- [X] T034 [P] [US1] 建立 `server/src/buzzing/answer-views.ts`（純函式）：`acceptedSubmission(events, groupId, questionNumber)`、`toMyAnswer(event)`（只取 `questionNumber`、正規化後的答案與 `receivedAt`，不帶序號）、`myAnswers(state, groupId)`、`questionTexts(activity)`；檔頭註明可見性規則：學生看得到的作答資料一律經過 `toMyAnswer` 產生（R-08）
- [X] T035 [US1] 修改 `shared/src/realtime.ts`：新增 `QuestionTextSchema`（strict：`number`、`description: string | null`、`subQuestions: (string | null)[]`）；`StudentSnapshotSchema` 加入 `myAnswers: MyAnswer[]`、`showQuestionText: boolean`、`questionTexts: QuestionText[] | null`，仍是 `z.strictObject`；`TeacherSnapshotSchema` 加入 `showQuestionText`；修改 `server/src/activities/snapshots.ts` 產生這些欄位（`showQuestionText` 用 `currentShowQuestionText`，學生版的作答與題目敘述用 T034 的函式）
- [X] T036 [US1] 建立 `server/src/buzzing/buzzing-service.ts`：`BuzzingService({ activities, presence, clock, logger })`；`submit(membership, request, receivedAt)` 同步呼叫 `activities.transact`（R-03），`decide` 內「序號 = 上一筆 + 1（沒有事件時為 1）→ `decideSubmission` → `change: { event, broadcast: 接受時 { teacherAndGroup: groupId }，拒收時 null }`」，接受時回傳 `toMyAnswer(event)`，拒收時在 `transact` 完成後丟出 `ApiError`（文字取自 T032）；log 只記錄活動、組別、題號、序號與結果，不記錄答案內容；`setQuestionText(activityId, show, teacher)` 在 `transact` 內：已結束 → `ACTIVITY_ENDED`（「活動已結束，不能再切換」）；與目前相同 → `change: null`，回傳目前的老師版快照；否則加入切換紀錄、`revision` + 1、廣播 `'everyone'`
- [X] T037 [US1] 建立 `server/src/buzzing/buzzing-handlers.ts`：`createBuzzingHandlers({ buzzing, clock })` 回傳兩個事件的處理：`student:submit`（以 `SubmitAnswerRequestSchema` 驗證；`socket.data.membership?.role !== 'student'` 時回覆 `NOT_STUDENT`；取得 `receivedAt = clock()` 後不經過 `await` 呼叫 `buzzing.submit`；成功回覆 `{ answer }`）與 `teacher:set-question-text`（角色檢查同 002 的 `teacher:change-phase`：學生或大螢幕連線回覆 `NOT_TEACHER`，沒有老師身分回覆 `TEACHER_AUTH_REQUIRED`；成功回覆 `{ snapshot }`）；修改 `server/src/server.ts`：組裝 `BuzzingService`，把兩個事件和 002 的事件一起交給 `registerActivityChannel`；更新 `server/src/realtime/activity-channel.ts` 中 `handlers` 的說明
- [X] T038 [P] [US1] 建立 `web/src/pages/student/useSubmitAnswer.ts`（T030）：以 `useActivityChannel` 提供的 `socket` 與連線狀態送出；提交編號用 `newRandomId()`，沒收到回覆而重試且答案沒改時沿用；只在連線中送出，斷線時清空 `socket.sendBuffer`，不讓 Socket.IO 在恢復後自動補送（R-05、spec Assumptions）
- [X] T039 [US1] 建立 `web/src/pages/student/AnswerCard.tsx`（T028）：單行 `<input>`；以 `checkAnswers` 即時提示沒填的小題與字數並停用「送出」，畫面的檢查只是提示（憲章原則三）；輸入框與按鈕的點擊區至少 44px 高、窄螢幕時一欄排列（學生可能用手機，D10）；文字放在 `web/src/pages/student/messages.ts`
- [X] T040 [US1] 建立 `web/src/pages/student/AnswerSheet.tsx`（T029）：未送出的輸入以題號為鍵存在元件狀態，快照更新不清除；本組已送出的題目顯示 `myAnswers` 的答案；修改 `StudentPhaseView.tsx`：「搶答中」顯示 `AnswerSheet`，移除「作答功能即將開放」與 `STUDENT_MESSAGES.answerComingSoon`；修改 `StudentPage.tsx` 把 `channel.socket` 與連線狀態傳下去；更新 `web/tests/student-page.test.tsx` 中 002 的題號列表測試
- [X] T041 [US1] 建立 `web/src/pages/teacher/QuestionTextToggle.tsx`（T031），放在 `web/src/pages/teacher/ActivityControlPage.tsx` 的階段按鈕旁；老師頁本身一律顯示題目敘述，不受開關影響（spec Assumptions）；文字放在 `web/src/pages/teacher/messages.ts`

**Checkpoint**：US1 的單元、整合、元件測試通過；在瀏覽器開兩個第 1 組分頁，送出一題後另一個分頁 1 秒內顯示「已送出」

---

## Phase 4: User Story 2 - 伺服器判定先後與成功組（Priority: P1）

**Goal**：先後只看伺服器序號；每題由序號最小的被接受提交成功（純速度規則，可以替換）；同組同時送出只接受一筆；
網路重送只算一次

**Independent Test**：以固定的事件序列（第 2 組先、第 1 組後送出第 1 題）重播給判定，成功組是第 2 組，重播 100 次結果都相同；
兩組在同一瞬間送出同一題，成功組是伺服器先收到（序號較小）的那一組

### Tests for User Story 2

- [X] T042 [P] [US2] 寫 `server/tests/unit/buzzing/speed-rule.test.ts`：第 1 題第 2 組 `seq` 41、第 1 組 `seq` 42 → `winner` 為 `{ groupId: 'g2', seq: 41 }`，`entries` 的 `position` 為 1、2；被拒收的提交不影響順位；沒有被接受提交的題目 `entries` 為空、`winner` 為 `null`（FR-013）；輸出依 `questionNumbers` 的順序每題一筆；輸入的事件順序打亂時仍依 `seq` 排序；同一個輸入重算 100 次結果完全相同（FR-015、SC-001 後半）；輸入以 `Object.freeze` 凍結時不出錯（不修改輸入）；`rankingRuleFor(activity)` 回傳 `id` 為 `'speed'` 的規則
- [X] T043 [P] [US2] 在 `server/tests/unit/buzzing/buzzing-service.test.ts` 加入重送：同一個 `submissionId` 第二次送達時，接受的回傳同一個 `MyAnswer`、拒收的丟出同一個代碼與 `details`，不給新序號、不附加、不廣播（FR-010）；重送時內容不同也回覆第一次的結果；同一組不同 `submissionId`、相同內容的第二筆是 `ALREADY_SUBMITTED`（有新的序號）
- [X] T044 [P] [US2] 寫 `server/tests/integration/buzzing-order.test.ts`：兩組在同一個事件迴圈內（不等回覆）送出同一題，兩筆在本機幾乎同時到達伺服器，間隔遠小於 SC-001 的 10 毫秒；重複 50 次（每次新的活動），成功組都是事件檔中序號較小的那一組（SC-001，以伺服器的序號客觀判斷先後；harness 使用假時鐘，所以不以 `receivedAt` 判斷先後或間隔）；同組兩個連線同時送出同一題的不同答案，重複 20 次，每次只有一筆被接受、另一筆是 `ALREADY_SUBMITTED` 且 `details.answer` 等於被接受的答案，兩個連線最後收到的 `myAnswers` 相同（SC-004）；同一個 `submissionId` 連續送出兩次，兩個回覆相同、事件檔只有一行（FR-010）

### Implementation for User Story 2

- [X] T045 [P] [US2] 建立 `server/src/buzzing/ranking/ranking-rule.ts`（data-model「RankingRule」：`RankingInput { events, questionNumbers, groups }`、`RankingEntry { groupId, seq, position }`、`QuestionRanking { questionNumber, entries, winner: { groupId, seq } | null }`、`RankingRule { id: 'speed'; rank(input) }`）、`server/src/buzzing/ranking/speed-rule.ts`（純函式，不讀時間、不讀檔、不修改輸入）與 `server/src/buzzing/ranking/index.ts`（`rankingRuleFor(activity)`，本次一律回傳純速度規則；005 在這裡加入「均分上限」，FR-014）
- [X] T046 [US2] 在 `server/src/buzzing/buzzing-service.ts` 的 `decide` 最前面加入重送辨識：在記憶體的事件紀錄中找相同 `submissionId` 的提交（data-model「衍生資料」，線性掃描），找到時 `change: null`，接受的回傳 `toMyAnswer`，拒收的以 `server/src/buzzing/submission-rules.ts` 的 `describeRejection(reason, input)` 由保存的事件重建同一個錯誤與 `details`（R-05；US1 的 T036 已一併實作）

**Checkpoint**：US2 的測試通過；`buzzing-order.test.ts` 連續執行 5 次都通過

---

## Phase 5: User Story 3 - 老師即時看到作答狀況（Priority: P1）

**Goal**：老師控制頁的「題 × 組」矩陣顯示每一格是否已送出、順位與答案，並標出每題目前的成功組，任何提交被接受後 1 秒內更新

**Independent Test**：4 組各開一個學生分頁，依序送出不同題目，老師矩陣每次都在 1 秒內出現新的答案、順位與成功組標記

### Tests for User Story 3

- [X] T047 [P] [US3] 在 `server/tests/unit/buzzing/answer-views.test.ts` 加入 `teacherAnswers(state)`：依回合題目順序每題一筆 `{ questionNumber, winnerGroupId, entries }`，`entries` 依 `position` 排序，每筆有 `groupId`、`position`、`seq`、正規化後的 `answers` 與 `submittedAt`；還沒送出的組別不在 `entries` 中；被拒收的提交不出現；`winnerGroupId` 與 `rankingRuleFor(activity).rank` 的結果相同；在 `server/tests/unit/activities/snapshots.test.ts` 加入老師版的 `answers`，以 `TeacherSnapshotSchema` 解析通過
- [X] T048 [P] [US3] 在 `server/tests/integration/buzzing-submit.test.ts` 加入「老師矩陣」：開兩個老師連線；第 2 組送出第 3 題後 1 秒內兩個老師連線都收到 `answers` 中第 3 題 `entries` 為 `[{ groupId: 'g2', position: 1, … }]`、`winnerGroupId: 'g2'` 的快照，內容相同；第 4 組再送出第 3 題後順位 2、成功組仍是第 2 組；第 1 組送出第 2 題後該筆的 `answers` 有兩個小題的答案；`teacher:watch` 的回覆快照含完整矩陣（FR-022）
- [X] T049 [P] [US3] 寫 `web/tests/answer-matrix.test.tsx`：列為題目、欄為組別；已送出的格子顯示「第 n 位」與答案，題組依小題標籤分行；成功組的格子有「成功」文字（不只靠顏色）；沒送出的格子顯示「—」；每題最右邊顯示成功組的組名，沒有成功組時顯示「—」；10 組時表格可以左右捲動、題號欄固定
- [X] T050 [P] [US3] 在 `web/tests/activity-control-page.test.tsx` 加入：「準備中」不顯示矩陣、「搶答中」與「已結束」顯示矩陣（已結束保留最後的內容，FR-019）；收到新的老師版快照後矩陣更新

### Implementation for User Story 3

- [X] T051 [US3] 修改 `shared/src/realtime.ts`：新增 `TeacherAnswerEntrySchema { groupId, position, seq, answers: string[], submittedAt }` 與 `TeacherQuestionAnswersSchema { questionNumber, winnerGroupId: string | null, entries }`，`TeacherSnapshotSchema` 加入 `answers`；在 `server/src/buzzing/answer-views.ts` 新增 `teacherAnswers(state)`（以 `rankingRuleFor(state.activity)` 計算，判定結果不保存，R-06）；`server/src/activities/snapshots.ts` 的老師版加入 `answers`
- [X] T052 [US3] 建立 `web/src/pages/teacher/AnswerMatrix.tsx`（T049）：適合教室投影，答案與順位至少 18px、成功組以底色加「成功」文字標示（憲章原則八）；組別多時表格左右捲動、題號欄固定
- [X] T053 [US3] 在 `web/src/pages/teacher/ActivityControlPage.tsx` 的「搶答中」與「已結束」顯示 `AnswerMatrix`（T050）；002 的題目清單保留在「準備中」

**Checkpoint**：三個 P1 的作答流程完成，可以展示「送出 → 判定 → 老師看到」

---

## Phase 6: User Story 4 - 結束前學生看不到別組（Priority: P1）

**Goal**：活動結束前，學生頁面收到的任何資料都不含其他組的作答資料，也不含本組的順位與成功與否；別組送出時，
其他組與大螢幕連一則訊息都收不到（R9、FR-020、FR-021）

**Independent Test**：用自動測試記錄一個學生分頁從加入到活動結束收到的全部資料，期間讓其他組送出多題答案，
確認其中沒有任何其他組的資料，也沒有本組的順位與成功與否

### Tests for User Story 4

- [X] T054 [P] [US4] 寫 `server/tests/integration/buzzing-visibility.test.ts`：4 組，第 1 組兩個連線、第 2～4 組各一個連線，加上大螢幕；從加入到活動結束記錄第 1 組連線與大螢幕收到的全部事件與回覆；期間第 2～4 組送出至少 10 筆被接受的提交與 2 筆被拒收的提交，答案使用可以辨識的字串（例如 `G2-Q1-<亂數>`）：所有學生快照與回覆以 strict schema 解析通過；其他組的答案字串出現 0 次；`seq`、`position`、`winnerGroupId`、`entries` 等欄位名稱出現 0 次（SC-002）；每次別組送出後等老師連線收到新快照再多等 200 毫秒，第 1 組連線與大螢幕收到的訊息數都不變；第 1 組快照的 `revision` 只在本組送出、階段切換與題目敘述切換時遞增
- [X] T055 [P] [US4] 在 `server/tests/unit/activities/snapshots.test.ts` 加入：同一個活動，事件紀錄中加入其他組被接受的提交與任何被拒收的提交後，第 1 組的學生版快照（不含 `serverTime`）與加入前完全相同；大螢幕版也相同（FR-020、FR-021）
- [X] T056 [P] [US4] 在 `web/tests/use-activity-channel.test.tsx` 加入：學生改加入另一組（key 改變）時先清掉快照與版本號，新組別的快照版本號比原本的小也會被採用（R-08）
- [X] T057 [P] [US4] 在 `web/tests/student-page.test.tsx` 加入：「搶答中」已送出的題目只顯示「已送出」、送出時間與本組答案，畫面上沒有「第 n 位」「成功」等字樣（US4 情境 2）

### Implementation for User Story 4

- [X] T058 [US4] 依 T054～T057 的結果補齊並記錄在程式註解中：學生收到的作答資料只經過 `toStudentSnapshot` 與 `toMyAnswer` 產生（`student:submit` 的成功回覆、`ALREADY_SUBMITTED` 的 `details.answer` 都用 `toMyAnswer`，不直接放入事件）；被接受的提交只以 `{ teacherAndGroup }` 廣播；`web/src/realtime/useActivityChannel.ts` 學生的 key 含 `groupId`（換組時清掉快照與版本號），測試失敗時修正

**Checkpoint**：四個 P1 的 user story 都可以獨立操作；R9 的伺服器端過濾有自動測試證明

---

## Phase 7: User Story 5 - 依階段收件（Priority: P2）

**Goal**：只有「搶答中」才收答案；「準備中」與「已結束」時一律拒收並說明原因；結束與送出同時發生時依伺服器處理的順序

**Independent Test**：老師按「結束」之後，從學生連線直接送出一筆答案（繞過畫面），伺服器拒收、老師矩陣沒有變化

### Tests for User Story 5

- [X] T059 [P] [US5] 在 `server/tests/integration/buzzing-submit.test.ts` 加入：「準備中」送出回覆 `SUBMISSION_NOT_OPEN`（「搶答還沒開始。」）、「已結束」送出回覆 `SUBMISSION_CLOSED`（「搶答已結束，不能再送出。」），兩種都寫進事件檔（有序號、記錄原因），任何連線都沒有收到新快照
- [X] T060 [P] [US5] 在 `server/tests/integration/buzzing-order.test.ts` 加入結束的邊界：老師的 `teacher:change-phase`（結束）與學生的 `student:submit` 在同一個事件迴圈內送出，兩種送出順序各重複 20 次；提交被接受時，結束的回覆快照 `answers` 含這筆提交；被拒收時原因是 `SUBMISSION_CLOSED` 且結束的回覆快照不含這筆（FR-005、US5 情境 3）；結束之後再送出 100 筆，100% 被拒收，老師矩陣不變（SC-006）
- [X] T061 [P] [US5] 在 `web/tests/student-page.test.tsx` 加入：「準備中」只有等待畫面、沒有作答區；「已結束」時作答區鎖住，顯示「搶答已結束」與本組已送出的題目與答案（結果由 004 補上）；送出途中活動結束、伺服器回覆 `SUBMISSION_CLOSED` 時顯示伺服器的訊息

### Implementation for User Story 5

- [X] T062 [US5] 修改 `web/src/pages/student/StudentPhaseView.tsx`：「已結束」顯示「搶答已結束」與本組已送出的題目和答案（唯讀清單，沒有輸入框與「送出」）；`AnswerCard.tsx` 收到 `SUBMISSION_NOT_OPEN`、`SUBMISSION_CLOSED` 時顯示伺服器的 `message` 與 `hint`，不清除輸入

**Checkpoint**：US5 測試通過；「結束」與送出同時發生時，結果與伺服器的處理順序一致

---

## Phase 8: User Story 6 - 事件紀錄與重新啟動後保留（Priority: P2）

**Goal**：每一次提交（含被拒收的）都留在只增不改的事件紀錄；伺服器重新啟動後提交、序號與判定結果都不變；
寫到一半當機的最後一行可以自動修復

**Independent Test**：送出幾筆答案（含一筆被拒收的）後讀取事件紀錄，每一筆都在且順序正確；重新啟動伺服器，
老師矩陣與重新啟動前相同，已送出的組不能再送同一題

### Tests for User Story 6

- [X] T063 [P] [US6] 在 `server/tests/unit/activities/json-file-activity-repository.test.ts` 加入紀錄修復（R-11）：最後一行沒有換行結尾或是寫到一半的 JSON 時，截掉這一行、前面的事件照常讀回、log 記下檔名，之後附加的事件接在完整的最後一行後面；中間有無效的行或不符合 schema 的行時，略過整個活動並列在 `skippedFiles`；只有事件檔、沒有活動檔時忽略並記錄 log
- [X] T064 [P] [US6] 寫 `server/tests/integration/buzzing-restart.test.ts`：搶答中的活動送出 5 筆被接受與 1 筆被拒收的提交 → 停止伺服器 → 以同一個資料目錄重新啟動：事件數、每筆的序號、老師版快照的 `answers`（成功組與順位）與重新啟動前完全相同；仍開著的學生連線自動重新加入後，`myAnswers` 含本組已送出的題目；已送出的組再送同一題回覆 `ALREADY_SUBMITTED`；下一筆提交的序號是 7；重新啟動前的 `submissionId` 再送一次，回覆與第一次相同（SC-007、FR-017）；事件檔每一行都有 `raw` 與 `normalized`，被拒收的那一行記錄原因（US6 情境 1）
- [X] T065 [P] [US6] 在 `web/tests/student-page.test.tsx` 加入：重新整理（以含 `myAnswers` 的快照重新掛載）後已送出的題目仍顯示「已送出」與答案、不能再送；連線中斷時顯示 002 的「連線中斷，正在重新連線」，「送出」停用並說明恢復後再送出，已輸入的內容保留

### Implementation for User Story 6

- [X] T066 [US6] 在 `server/src/activities/json-file-activity-repository.ts` 的 `loadAll` 加入紀錄修復：`readJsonLines` 回傳 `tail: 'incomplete'` 時以 `truncateFile` 截到 `validBytes` 並以 `logger.warn` 記錄檔名（不記錄內容）；回傳 `invalid` 時略過整個活動並把事件檔名加入 `skippedFiles`，`server/src/index.ts` 沿用 002 的啟動訊息在終端機列出略過的檔名

**Checkpoint**：六個 user story 都可以獨立操作

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**：規模測試、跨角色端對端測試、文件、追溯與人工驗證

- [X] T067 [P] 寫 `server/tests/integration/buzzing-scale.test.ts`：10 組各 5 個學生連線，加上老師連線；「同時作答」定義為 10 組各送出 1 題、在同一個事件迴圈內送出，共兩輪；從用戶端送出的那一刻開始計時，每筆被接受的提交在 1 秒內出現在老師連線與同組 5 個連線收到的快照中（SC-003）
- [X] T068 寫 `e2e/buzzing.spec.ts`（使用 T003 的 `e2e/helpers/activity.ts`）：老師建立 T2 活動，第 1 組開兩個頁面、第 2 組一個頁面，老師開始 → 第 2 組在第 2 題只填（1），「送出」停用並顯示「（2）還沒填」，填好（2）後送出成功（SC-005）→ 第 1 組頁面甲送出第 3 題，頁面乙 1 秒內顯示「已送出」與同樣的答案，第 2 組頁面的第 3 題仍可作答 → 老師矩陣顯示第 3 題 × 第 1 組「第 1 位」與「成功」→ 第 1 組兩個頁面同時送出第 1 題的不同答案，最後兩頁顯示同一個答案、老師矩陣該格只有一個答案（SC-004）→ 老師打開「顯示題目敘述」，學生頁出現題目敘述且輸入到一半的內容還在 → 老師結束，所有學生頁顯示「搶答已結束」、沒有「送出」按鈕（憲章原則六：老師加至少兩組學生）
- [X] T069 [P] 更新 `README.md` 的 `DATA_DIR` 說明：資料夾中有題目集、活動（`activities/<id>.json`）與作答事件紀錄（`activities/<id>.events.jsonl`）；事件紀錄只增不改，不要手動修改，否則重新啟動時該活動會被略過
- [X] T070 [P] 在 `docs/traceability.md` 填入 003 的對應：R1 的子功能欄加上「003（只有學生能送出）」，E4-3 加上「003（不送答案）」；R3（結束後拒收）、R4（搶答中）、R6（題目與輸入框）、R7、R9、R10、R11（重新整理後的作答狀態）、E1（送出）、D1（判定）、D3、D4、D8、D11（排名規則、事件紀錄、答案正規化）、D12（提交紀錄）各列的 FR 編號、程式位置、測試檔與人工測試項目；保留 001、002 與其他子功能已填的文字，避免合併衝突
- [X] T071 [P] 建立 `docs/manual-tests/003-buzzing.md`：依 `docs/manual-tests/README.md` 的範本，列出 quickstart 情境 A～I 的步驟與預期結果，包括 SC-008 的計時（事先告訴受測同學答案，從看到作答區到看到「已送出」不超過 30 秒），結果欄留給非負責人的組員填寫
- [X] T072 檢查機敏資料與答案的保護：`npm run check:secrets` 通過；`git grep -n "answers\|normalized" server/src` 中所有 `logger.*` 呼叫都沒有記錄答案內容（憲章原則五）；測試使用的老師 PIN 只在執行時產生
- [X] T073 依 quickstart.md 執行完整驗證：`npm run check:secrets`、`npm run typecheck`、`npm test`、`npm run build`、`npm run test:e2e`，並在瀏覽器依情境 A～H 操作一次；把指令與結果寫進 PR #9 的說明（憲章原則六）
- [X] T074 converge 時比對 `diagrams/003-buzz-*.puml` 三張圖與程式，寫成 `specs/003-buzzing/diagram-verification.md`（差異清單、處理方式、結論）；設計有調整時先改 .puml 再重新產生 PNG（憲章原則十）
- [X] T075 每個 implement Phase 與 converge 結束後，把該段 AI 對話匯出到 `docs/ai-logs/003/`（檔名含日期與步驟，例如 `2026-10-24-claude-implement-phase1-2.md`），提交前執行 `npm run check:secrets`（憲章附加限制、品質關卡 5）

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup（Phase 1）**：依賴 002 已合併進 `003-buzzing` 分支（ab06c70）
- **Foundational（Phase 2）**：依賴 Setup，完成前不能開始任何 user story
- **US1（Phase 3）**：依賴 Foundational
- **US2（Phase 4）**：依賴 US1（判定的對象是 US1 寫進事件紀錄的提交；重送辨識加在 US1 的提交流程中）
- **US3（Phase 5）**：依賴 US2（矩陣的順位與成功組來自排名規則）
- **US4（Phase 6）**：依賴 US1；T054 的「`seq`、`position` 出現 0 次」要在 US3 加入老師版矩陣後才有比較的意義，建議在 US3 之後
- **US5（Phase 7）**：依賴 US1；T060 的回覆快照比對依賴 US3
- **US6（Phase 8）**：依賴 US1；T064 的成功組與順位比對依賴 US3
- **Polish（Phase 9）**：依賴想要完成的 user story；T068 需要 US1～US5 全部完成

### User Story Dependencies

- **US1（P1）**：Foundational 完成後即可開始
- **US2（P1）**：需要 US1 的 `buzzing-service.submit`；`speed-rule` 的單元測試與實作（T042、T045）只依賴 Foundational 的事件格式，可以提早寫
- **US3（P1）**：需要 US2 的 `rankingRuleFor`
- **US4（P1）**：主要是測試；規則在 Foundational（廣播對象、版本號）與 US1（`toMyAnswer`）已實作
- **US5（P2）**：伺服器規則在 US1 的 `decideSubmission` 已實作；本階段補整合測試與「已結束」的學生畫面
- **US6（P2）**：事件紀錄的附加與讀回在 Foundational；本階段補紀錄修復與重新啟動測試

### Within Each User Story

- 測試先寫並確認失敗
- 共用型別與規則（`shared/`、純函式）→ 服務（`transact` 內的流程）→ 即時事件 → 畫面
- 該階段的測試全部通過、001 與 002 的測試照常通過後，再進入下一個階段

### Parallel Opportunities

- Setup 的 T002、T003 可以同時進行
- Foundational 的 T004～T007、T011、T012、T015、T016、T021 可以同時進行
- US1 的測試 T022～T031 可以同時撰寫；實作 T032～T034、T038 可以同時進行
- US2 的 T042、T045 不依賴 US1，可以在 US1 進行時先寫
- US4 的測試 T054～T057 可以同時撰寫；US5、US6 的測試也都是不同檔案或不同的 `describe`，可以和 US4 平行

---

## Parallel Example: User Story 1

```text
同時撰寫測試：
Task: "submission-rules.test.ts（T022）"
Task: "answer-views.test.ts（T023）"
Task: "buzzing-submit.test.ts（T025）"
Task: "answer-card.test.tsx（T028）"

同時撰寫獨立模組：
Task: "buzzing/messages.ts（T032）"
Task: "buzzing/submission-rules.ts（T033）"
Task: "buzzing/answer-views.ts（T034）"
Task: "student/useSubmitAnswer.ts（T038）"
```

## Parallel Example: User Story 2

```text
不依賴 US1，可以提早寫：
Task: "speed-rule.test.ts（T042）"
Task: "buzzing/ranking/ranking-rule.ts、speed-rule.ts、index.ts（T045）"
```

---

## Implementation Strategy

### MVP First

1. Phase 1 Setup、Phase 2 Foundational（002 的測試照常通過）
2. Phase 3 US1：學生可以送出、同組同步、題目敘述開關
3. **STOP and VALIDATE**：依 quickstart 情境 A～C 驗證
4. Phase 4 US2 + Phase 5 US3：判定與老師矩陣（可以展示「送出 → 判定 → 老師看到」，依 quickstart 情境 D、E 驗證）
5. Phase 6 US4：R9 的伺服器端過濾有自動測試證明後，才算完成 P1（情境 F）
6. Phase 7 US5、Phase 8 US6、Phase 9 收尾（G4：11/13 前）

### Incremental Delivery

1. Setup + Foundational → 活動檔 2 版、事件紀錄與 `transact()` 可用（005、006 也會使用）
2. US1 → 學生可以作答
3. US2 → 先後判定（005 可以開始寫「均分上限」規則）
4. US3 → 老師矩陣（004 的結果頁使用同一份「事件紀錄 + 排名規則」）
5. US4 → 證明學生看不到別組
6. US5 → 結束後拒收
7. US6 → 重新啟動與紀錄修復

### 每個 Phase 完成後

`npm test` 通過 → 在瀏覽器實際操作一次 → `git commit -m "feat(003): <階段內容>"` → 推送 → 匯出該段 AI 對話（T075）

---

## Notes

- [P] 任務 = 不同檔案、沒有相依
- [Story] 標籤對應 spec 的 user story，方便追溯
- 先確認測試失敗再實作
- 每個任務或一組相關任務完成後提交
- 發現 spec、plan 或圖表需要修改時，先停下來回寫文件（憲章原則二）
- 004 使用 `teacherAnswers` 與事件紀錄產生結果、005 在 `rankingRuleFor` 加入規則、006 在 `ActivityEvent` 加入判錯事件並透過
  `transact()` 寫入；本清單只建立這些擴充點，不實作它們

## Phase 10: Convergence

- [X] T076 在 `server/tests/integration/buzzing-submit.test.ts` 加入換組的測試：同一個連線先以第 1 組送出第 3 題，`student:leave` 後送出回覆 `NOT_STUDENT`，再加入第 2 組送出第 3 題：兩筆分別算在第 1 組與第 2 組（老師矩陣第 3 題有兩組），加入第 2 組的回覆快照只含第 2 組的作答，之後第 1 組送出時這個連線收不到任何訊息 per spec Edge Cases（換組）、FR-011、FR-020 (partial)

## 共同需求基準 v0.7 調整（2026-11-29）

- [X] T077 合併 002 的 v0.7 版本：移除 `.xlsx` 原始檔副本（E4-4 延期），事件紀錄與作答邏輯不變；spec、plan 與 requirements-quality checklist 的現行基準改為 v0.7，clarify 的歷史紀錄保留 v0.6
