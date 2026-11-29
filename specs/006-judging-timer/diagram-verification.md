# 006 判錯遞補與倒數計時：圖表一致性驗證

> 依憲章原則十與 tasks.md T018，在 implement Phase 1～4 完成後（2026-11-29，commit `80ee568` 之後）逐一比對
> `diagrams/006-judge-component.puml`、`006-judge-class.puml`、`006-judge-sequence.puml` 與目前的程式碼。
> 合理的設計變更先改 `.puml` 再以 `java -jar plantuml.jar -charset UTF-8 diagrams/006-judge-*.puml` 重新產生 PNG；不合理的差異改程式。

## 比對方法

| 圖 | 比對項目 |
|---|---|
| 組件圖 | 每個組件都找得到對應的模組（`server/src/judging/`、`server/src/timer/`、`server/src/buzzing/ranking/judgments.ts`、`web/src/components/Countdown.tsx` 等）；相依方向與 import、呼叫方向一致 |
| 類別圖 | 每個概念都有對應的 schema 或型別（`shared/src/activity.ts` 的 `TimerSchema`、`shared/src/buzzing.ts` 的 `JudgmentEventSchema`、`shared/src/judging-timer.ts` 的 `activeJudgments`）；關係與欄位一致 |
| 時序圖 | 依 `judging-handlers.ts` → `JudgingService.judge` → `ActivityService.transact` → `questionResults` → `appendEvent` → `ActivityBroadcaster.broadcast` 的順序，以及 `teacher:change-phase` → `ActivityService.changePhase` → `TimerService.sync`、`teacher:extend-timer` → `TimerService.extend`、計時器 → `ActivityService.endByTimer` 的順序逐步對照 |

另外以測試確認圖上的保證：`judgments.test.ts`（遞補、取消、均分上限下跳過、重算 100 次相同）、
`judging.test.ts`（真實 Socket.IO：只限已結束與老師、三種快照更新、學生與大螢幕沒有非成功組的答案、並行判錯只成功一個、重新啟動後相同）、
`timer.test.ts`（計時器跟著假時鐘：到點自動結束、晚到的提交 TIME_UP、延長與上限、重新啟動恢復）、`e2e/judging-timer.spec.ts`（30 秒時限到判錯的完整流程）。

## 差異清單與處理方式

| # | 圖 | 差異 | 判斷 | 處理 |
|---|---|---|---|---|
| 1 | 組件圖 | 圖上延長由活動服務處理、再通知計時器；程式的 `teacher:extend-timer` 交給 `TimerService.extend`，由它在 `ActivityService.transact` 的依序佇列內檢查並保存，保存後重新排程 | 合理：延長的規則（還沒到點、總時限）屬於計時器，保存仍經過活動服務，與其他修改依序處理 | 改圖：「倒數延長 → 計時器」「計時器 → 活動服務：在活動的依序佇列內保存」，開始後由活動服務交給計時器排程 |
| 2 | 組件圖 | 圖上判錯服務去查「是否已匯出過」；程式的提醒由 004 的匯出服務在讀取狀態時計算（最後一次匯出之後有沒有判錯事件，research R-09），判錯服務不碰匯出紀錄 | 合理：判錯不需要知道匯出狀態；結果頁在版本號改變時重新讀取匯出狀態即可 | 改圖：拿掉「判錯服務 → 匯出紀錄」，加上「結果頁 → 匯出紀錄：版本號改變時重新讀取」與「匯出紀錄 ..> 事件紀錄」 |
| 3 | 時序圖 | 程式在附加判錯紀錄之前先以判定器確認「該組是目前的成功組」（`JUDGE_NOT_WINNER`），圖上沒有這一步；另外提醒重新匯出的來源同第 2 項 | 合理：只能判錯目前的成功組（research R-03），兩個老師分頁同時判錯時第二個被拒 | 改圖：加上「第 1 題目前的成功組？」與匯出服務重新讀取狀態的三個步驟 |
| 4 | 時序圖 | 延長的呼叫對象同第 1 項；程式延長後重新排程 | 合理 | 改圖：延長由計時器在佇列內檢查保存，之後「依新的結束時間點重新排程」 |
| 5 | 時序圖 | 圖上「晚到的提交」畫在「已結束」之後並回覆「時間到」；程式在已結束之後回覆 003 的 `SUBMISSION_CLOSED`（搶答已結束），`TIME_UP` 只發生在「收到時間不早於結束時間點、但自動結束還沒處理」的那一段（research R-07） | 合理：已結束的拒收原因沿用 003；TIME_UP 處理的是計時器稍晚觸發的空檔 | 改圖：把 TIME_UP 的提交移到自動結束之前，並標出切換紀錄的時間是結束時間點、發出者是時間到 |
| 6 | 組件圖 | 圖上判定器「排除被判錯的提交後依規則找下一個」；程式是 `applyJudgments` 包在原規則外：先用原規則算出每題結果，再只重新決定有判錯的題目（FR-006 採「只改被判錯的那一題」） | 合理：箭頭描述的是同一件事，處理順序寫在 research R-02 | 不改圖：記錄在此 |
| 7 | 組件圖 | 提交管線向計時器詢問「收到時間是否晚於結束時間點」；程式的 `decideSubmission` 直接讀活動的 `timer.endsAt`，不呼叫 `TimerService` | 合理：計時器在圖上是邏輯組件（時限資料 + 排程），資料在活動檔 | 不改圖：記錄在此 |
| 8 | 類別圖 | 判錯紀錄指向「某組某題被接受的提交」；程式的 `JudgmentEvent` 記錄題號與組別，沒有提交的序號 | 合理：每組每題只有一筆被接受的提交（003 FR-008），題號 + 組別就能找到它 | 不改圖 |
| 9 | 類別圖 | 計時設定的「時限（不限時時為空）」；程式在不限時時沒有 `timer` 欄位（選填），不是 `null` | 合理：選填欄位讓 002～005 的活動檔與快照完全不變（research R-04） | 不改圖 |
| 10 | 類別圖 | 「自動結束」在程式沒有獨立型別，是一筆 `PhaseTransition`（`by: { kind: 'system', reason: 'timer' }`、`at` = 結束時間點） | 合理：自動結束就是一次階段切換 | 不改圖 |
| 11 | 時序圖 | 圖上判錯服務向活動服務確認「是否為老師」；程式的角色與老師憑證檢查在 `judging-handlers.ts`（同 002 的 `teacher:change-phase`），服務只檢查階段 | 合理：與 003、005 相同的分層 | 不改圖：時序圖已改成「在活動的依序佇列內：是否已結束」 |

## 結論

- 改圖 5 項（第 1～5 項：組件圖 2 項、時序圖 3 項），已重新產生 `diagrams/006-judge-component.png` 與 `006-judge-sequence.png`，並開啟 PNG 確認文字沒有重疊。
- 不改圖 6 項（第 6～11 項），都是圖的抽象程度與程式分層的差異，沒有需要修改的程式。
- 類別圖不需要修改。
