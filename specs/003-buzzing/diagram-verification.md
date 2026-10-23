# 003 搶答作答與判定：圖表一致性驗證

> 依憲章原則十與 tasks.md T074，在 implement Phase 1～9 完成後（2026-10-23，commit `ab10c02` 之後）逐一比對
> `diagrams/003-buzz-component.puml`、`003-buzz-class.puml`、`003-buzz-sequence.puml` 與目前的程式碼。
> 合理的設計變更先改 `.puml` 再以 `java -jar plantuml.jar -charset UTF-8 diagrams/003-buzz-*.puml` 重新產生 PNG；不合理的差異改程式。
> 圖與程式的對照表見 [plan.md「圖與程式的對照」](./plan.md#圖與程式的對照)。

## 比對方法

| 圖 | 比對項目 |
|---|---|
| 組件圖 | 每個組件都找得到對應的模組；相依方向與 import 方向一致；學生與老師畫面只經由即時通道送出作答與開關 |
| 類別圖 | 每個類別都有對應的型別或模組；屬性在 `shared/src/buzzing.ts`、`shared/src/realtime.ts`、`shared/src/activity.ts` 的 schema 或 `server/src/buzzing/ranking/ranking-rule.ts` 的型別中存在；關係與欄位一致 |
| 時序圖 | 依 `buzzing-handlers.ts` → `BuzzingService.submit` → `ActivityService.transact` → `JsonFileActivityRepository.appendEvent` → `ActivityBroadcaster.broadcast` → 回覆的呼叫順序逐步對照 |

另外以測試確認圖上的保證：`buzzing-order.test.ts`（先後只看序號、結束與送出同時發生時依收到的順序處理）、
`buzzing-visibility.test.ts`（別組送出時第 1 組與大螢幕收到 0 則，收到的內容沒有別組的答案、`seq`、`position`）、
`buzzing-restart.test.ts`（重新啟動前後事件與老師矩陣相同）。

## 差異清單與處理方式

| # | 圖 | 差異 | 判斷 | 處理 |
|---|---|---|---|---|
| 1 | 組件圖 | 「顯示題目敘述」開關只畫到即時通道；程式由 `teacher:set-question-text`（`buzzing-handlers.ts`）確認是老師連線後呼叫 `BuzzingService.setQuestionText`，在活動的依序佇列內保存切換紀錄，再廣播給老師、各組與大螢幕 | 合理：FR-002 的開關也要在佇列內保存，才能和「結束」依收到的順序處理（research R-01） | 改圖：加上「即時通道 → 活動服務：切換題目敘述（只接受老師連線；保存切換紀錄後廣播給所有人）」 |
| 2 | 組件圖 | 提交驗證的項目少了「答案數量」；程式在題組完整之前先檢查答案數量是否等於小題數（`ANSWER_COUNT_MISMATCH`） | 合理：類別圖與 contracts/realtime.md 都有這個拒收原因 | 改圖：提交驗證加上「答案數量」 |
| 3 | 組件圖 | US6 加入的紀錄修復：事件紀錄最後一行寫到一半時截掉這一行並記錄檔名（`truncateFile`），中間有無效的行時略過整個活動（research R-11、tasks T066）；圖上只寫「重新啟動後恢復」 | 合理：寫入時當機的那一筆還沒有回覆給任何人，截掉不影響判定 | 改圖：本機資料的註解加上兩種情況的處理 |
| 4 | 類別圖 | 「小題答案」有「小題標籤」屬性；程式的 `SubmittedAnswerSchema` 只有 `raw` 與 `normalized`，依陣列順序對應回合題目的 `subQuestionLabels` | 合理：標籤屬於題目，不必在每筆提交重複保存；顯示時由 `subQuestionDisplayLabel` 依順序取用 | 改圖：拿掉「小題標籤」，註明「依順序對應回合題目的小題標籤」 |
| 5 | 類別圖 | 「提交結果」的拒收原因順序和程式的檢查順序不同；程式依 `RejectReasonSchema` 的順序檢查（階段 → 題號 → 本組已送出 → 答案數量 → 空白／題組沒填完 → 字數），只記錄第一個原因 | 合理：同一筆提交可能同時有多個問題，固定順序才能保證重算結果相同（FR-015） | 改圖：依檢查順序排列，並註明只記錄第一個 |
| 6 | 組件圖 | 圖上提交驗證向活動服務查詢「是否搶答中」；程式由 `ActivityService.transact` 把目前狀態（活動與事件）交給 `decide`，`decideSubmission` 直接讀狀態中的階段，不回頭呼叫活動服務 | 合理：佇列內讀到的狀態就是當下的階段，不會和「結束」交錯 | 不改圖：箭頭表達「依活動的階段判斷」，記錄在此 |
| 7 | 組件圖、時序圖 | 圖上是提交管線附加事件紀錄；程式由 `BuzzingService` 決定要附加的事件，`ActivityService.transact` 檢查序號連續、以 `ActivityEventSchema` 驗證後呼叫 `appendEvent`，寫入磁碟後才更新記憶體與廣播 | 合理：保存與廣播的順序由 002 的活動服務統一負責（「先保存再更新記憶體」） | 不改圖：時序圖的「提交管線（活動的依序佇列內）」涵蓋兩者 |
| 8 | 組件圖 | 「可見性過濾」在程式中分成 `answer-views.ts`（老師矩陣、本組作答狀態、題目敘述）、`snapshots.ts`（依角色的快照與版本號）與 `broadcaster.ts`（廣播對象 `teacherAndGroup`、`everyone`） | 合理：純函式容易測試；與 002 的分法相同 | 不改圖，plan.md 的對照表已列出 |
| 9 | 時序圖 | 另一組用了相同的提交編號時回覆 `VALIDATION_ERROR`「這次送出的編號重複。」，不給序號、不寫紀錄；圖上沒有這條路 | 合理：編號由各分頁隨機產生，實際上不會碰撞（contracts/realtime.md） | 不改圖：屬於錯誤處理的細節，由 `buzzing-service.test.ts` 確認 |
| 10 | 類別圖 | 「作答狀態」的「已送出：是／否」在程式中以「本組被接受的提交是否出現在 `myAnswers`」表示，沒有獨立的布林欄位 | 合理：由事件紀錄產生，不另外保存 | 不改圖 |
| 11 | 類別圖 | 「回合題目」的題目敘述在程式中來自活動的題目集副本（`questionTexts`、`questionDescription`），回合題目的檢視（`RoundQuestionView`）只有題號、類型、小題數與標籤 | 合理：題目敘述只在開關打開時送給學生（D8） | 不改圖 |

## 已確認一致的部分

- 組件圖：作答頁只經由即時通道送出 `student:submit`（附 32 個十六進位字元的提交編號）；只有學生連線可以送出，老師、大螢幕與
  還沒加入的連線回覆 `NOT_STUDENT`。提交管線依「重送辨識 → 給序號 → 判斷結果 → 附加紀錄」處理，與階段切換共用 002 的依序佇列。
  答案在檢查前先以 `normalizeAnswer` 正規化（只去掉前後空白，FR-023）。被接受的提交只廣播給老師與該組；判定器在產生老師版快照時
  以 `rankingRuleFor(activity)` 取得排名規則（目前是 `speedRule`），判定結果不保存。
- 類別圖：提交（`SubmissionEvent`：序號、收到時間、題號、提交編號、組別、分頁代碼、答案、結果）、小題答案、提交結果、
  事件紀錄、活動的題目敘述切換紀錄（`questionTextToggles`）、排名規則（`rank({ events, questionNumbers, groups })`，純函式）、
  題目判定（`QuestionRanking`：題號、依順位排列的提交、成功組或 `null`）都有對應的 schema 或型別。
- 時序圖：兩組同時送出時先進入佇列的先拿到序號並成功；第 1 組在第 2 組送出時收不到任何訊息；網路重送回覆與第一次相同
  （不給新序號、不寫紀錄、不廣播）；同組另一分頁再送同一題拿到新序號、記錄 `ALREADY_SUBMITTED` 並回覆被接受的答案；
  結束後送出拿到序號、記錄 `SUBMISSION_CLOSED`。順序都和程式相同。

## 結論

11 項差異中，5 項（第 1～5 項）是實作時合理的設計細化，已先修改組件圖與類別圖的 `.puml` 並重新產生 PNG（時序圖不需修改）；
6 項（第 6～11 項）是圖的抽象層級，記錄在此不改圖。沒有需要修改程式的差異。三張圖與程式**一致**。
converge 加入的 Phase 10（T076 換組的整合測試）只新增測試，不影響三張圖。之後若程式再有變動，需重新比對並更新本檔。
