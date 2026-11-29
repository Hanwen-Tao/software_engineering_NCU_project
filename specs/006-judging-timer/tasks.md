---
description: "006 判錯遞補與倒數計時的實作任務清單"
---

# Tasks: 判錯遞補與倒數計時

**Input**: Design documents from `/specs/006-judging-timer/`

**Prerequisites**: plan.md、spec.md、research.md、data-model.md、contracts/realtime.md、quickstart.md

**Tests**: 憲章原則六要求正常與邊界案例的自動測試；同一個 Phase 內先寫測試並確認失敗，再寫實作。
每個 Phase 結束時 001～005 的既有測試都必須照常通過（新欄位都是選填，所以既有快照不變）。

**範圍**：本分支不合併到 main（共同需求基準 v0.7 把 E4-1、E4-2 延期，使用者 2026-11-29 決定在分支上實作）。

## Format: `[ID] [P?] [Story] Description`

- **[P]**：可以平行進行（不同檔案、不依賴尚未完成的任務）
- **[Story]**：US1 判錯遞補、US2 復原判錯、US3 倒數計時、US4 剩餘時間以伺服器為準
- 「R-xx」指本子功能的 research.md

---

## Phase 1: Setup

- [X] T001 確認 `006-judging-timer` 已合併 main（001～005 為 v0.7）：`npm run typecheck`、`npm test` 通過，記錄測試數量

## Phase 2: Foundational（共用型別與錯誤代碼）

- [X] T002 [P] 寫 `shared/tests/unit/judging-timer.test.ts`：時限檢查（30、3600 可以；0、15、45、3630 不行）、延長的上限計算、
  `activeJudgments` 依序處理判錯與取消、`formatRemaining`（65 秒 → `1:05`、負數 → `0:00`）、`JudgmentEventSchema` 與 `TimerSchema` 的驗證
- [X] T003 建立 `shared/src/judging-timer.ts`；`buzzing.ts` 加入 `JudgmentEvent` 與 `TIME_UP`；`activity.ts` 加入選填 `timer` 與
  `TransitionBy` 的 `system`；`fairness.ts` 的說明句子；`results.ts`、`realtime.ts` 的選填欄位與兩個新事件；`api/errors.ts` 的錯誤代碼；從 `index.ts` 匯出

## Phase 3: US1 + US2 判錯遞補與復原（P1）

- [X] T004 [P] [US1] 寫 `server/tests/unit/ranking/judgments.test.ts`：純速度判錯後由第 2 名遞補、再判錯由第 3 名遞補、
  只有一組時沒有成功組、取消後回到原本、均分上限下跳過已達上限的組且其他題目不變（quickstart 情境 C）、同一份紀錄重算 100 次結果相同
- [X] T005 [US1] 實作 `server/src/buzzing/ranking/judgments.ts`（R-02），`rankingRuleFor` 包上判錯；`activity-results.ts`、
  `answer-views.ts` 帶出 `judgedWrong`；`json-file-activity-repository.ts` 讀回判錯事件的檢查
- [X] T006 [P] [US1] 寫 `server/tests/integration/judging.test.ts`（真實 Socket.IO）：結束前判錯被拒、學生與大螢幕不能判錯、
  判錯後三種快照的結果改變且學生版仍沒有非成功組的答案、重複判錯與無效取消被拒、事件紀錄有判錯與取消、重新啟動後結果相同
- [X] T007 [US1] 實作 `server/src/judging/`（service、handlers、messages），接到 `server.ts`；快照版本號計入判錯事件
- [X] T008 [US2] 004 的匯出狀態加上 `resultsChangedSinceExport`（R-09），在 `export-api.test.ts` 加測試
- [X] T009 [P] [US1] 寫 `web/tests/results-judging.test.tsx`：結果區每題成功組有「判錯」按鈕、確認後送出 `teacher:judge`、
  被判錯的組有「取消判錯」；`PublicResultList` 顯示「判錯」標示
- [X] T010 [US1] 實作 `ResultsPanel` 的判錯與取消判錯（確認對話方塊）、`PublicResultList` 的標示、`ExportPanel` 的提醒

## Phase 4: US3 + US4 倒數計時（P1、P2）

- [X] T011 [P] [US3] 寫 `server/tests/unit/timer/timer-rules.test.ts` 與 `submission-rules` 的 `TIME_UP` 測試（收到時間等於結束時間點也拒收）
- [X] T012 [US3] 實作 `server/src/timer/timer-rules.ts`；`decideSubmission` 加上 `receivedAt`
- [X] T013 [P] [US3] 寫 `server/tests/integration/timer.test.ts`（假計時器）：開始時設定時限、三種快照都有 `timer`、
  到點自動結束（切換紀錄的時間是結束時間點、發出者是時間到）、晚到的提交被拒、延長與超過上限、不限時不能延長、
  重新啟動時已過結束時間點直接結束、還沒到的重新排程
- [X] T014 [US3] 實作 `server/src/timer/timer-service.ts` 與 `ActivityService.changePhase` 的時限、`endByTimer`；接到 `server.ts` 與 `index.ts`
- [X] T015 [P] [US4] 寫 `web/tests/countdown.test.tsx`：以快照的 `serverTime` 計算時間差（本機時鐘快 5 分鐘仍正確）、最後 10 秒的樣式、歸零顯示「時間到」；
  `PhaseControls` 的開始對話框可以選時限並送出 `timeLimitSeconds`、延長控制
- [X] T016 [US3] 實作 `web/src/components/Countdown.tsx`，加到老師、學生、大螢幕頁；`PhaseControls` 的時限選擇與延長

## Phase 5: Polish

- [X] T017 端對端：`e2e/judging-timer.spec.ts`（30 秒時限開始 → 學生送出 → 自動結束 → 判錯 → 學生頁更新）
- [X] T018 `diagram-verification.md`：比對三張 006 圖與程式，合理的差異先改圖再重新產生 PNG
- [X] T019 `docs/manual-tests/006-judging-timer.md`、`docs/traceability.md` 的 E4-1、E4-2 列、README 的狀態
- [X] T020 全部測試、型別檢查、lint、build 通過；匯出 AI 對話紀錄到 `docs/ai-logs/006/`
