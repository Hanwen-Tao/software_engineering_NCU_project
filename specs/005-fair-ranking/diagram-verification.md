# 005 公平機制：圖表一致性驗證

> 依憲章原則十與 tasks.md T041，在 implement Phase 1～6 完成後（2026-10-27，commit `308557a` 之後）逐一比對
> `diagrams/005-fairness-component.puml`、`005-fairness-class.puml`、`005-fairness-sequence.puml` 與目前的程式碼。
> 合理的設計變更先改 `.puml` 再以 `java -jar plantuml.jar -charset UTF-8 diagrams/005-fairness-*.puml` 重新產生 PNG；不合理的差異改程式。
> 圖與程式的對照表見 [plan.md「圖與程式的對照」](./plan.md#圖與程式的對照)。

## 比對方法

| 圖 | 比對項目 |
|---|---|
| 組件圖 | 每個組件都找得到對應的模組；相依方向與 import 方向一致；學生頁與大螢幕只收到規則名稱與上限 |
| 類別圖 | 每個類別都有對應的型別或模組；屬性在 `shared/src/activity.ts`、`shared/src/fairness.ts` 的 schema 或 `server/src/buzzing/ranking/ranking-rule.ts` 的型別中存在；關係與欄位一致 |
| 時序圖 | 依 `fairness-handlers.ts` → `FairnessService.setRankingRule` → `ActivityService.transact` → `JsonFileActivityRepository.save` → `ActivityBroadcaster.broadcast` → 回覆的呼叫順序，以及 `teacherAnswers` → `rankingRuleFor` → `capRule.rank` 的計算順序逐步對照 |

另外以測試確認圖上的保證：`fairness-rule.test.ts`（準備中更改後 1 秒內三種頁面更新、開始後與非老師的更改全部被拒、「開始」與「更改」依收到的順序處理）、
`cap-rule.test.ts`（時序圖的範例逐筆結果、跨題目依序號處理、200 個種子的性質測試）、
`fairness-judging.test.ts`（學生與大螢幕收到的全部內容沒有跳過與說明、結束與重新啟動後矩陣不變）。

## 差異清單與處理方式

| # | 圖 | 差異 | 判斷 | 處理 |
|---|---|---|---|---|
| 1 | 組件圖 | 只畫了建立活動頁使用上限計算；控制頁在「準備中」也以 `capFor(題數, 組數)` 產生「均分上限」選項的說明（目前是純速度時快照的 `cap` 為 `null`，所以要自己算） | 合理：兩個頁面共用 `RankingRuleOptions`，選項說明都要有上限 | 改圖：加上「控制頁的規則選擇 ..> 上限計算：選項說明的上限」 |
| 2 | 組件圖 | 學生頁與大螢幕只畫了「只有規則名稱與上限」的資料；畫面上的「排名規則：…」由 shared 的 `describeRankingRule` 產生 | 合理：與老師頁、004 的結果頁使用同一個函式，文字一定相同（FR-003） | 改圖：加上學生頁、大螢幕 ..> 說明文字 |
| 3 | 組件圖 | 作答矩陣的標籤沒有「沒有成功組的原因」；程式在成功組欄顯示「—」與原因（`noWinnerNote`，quickstart 情境 C 第 1 步） | 合理：FR-008 要求記錄原因，搶答中老師就需要看到 | 改圖：作答矩陣的標籤加上「沒有成功組的原因」 |
| 4 | 組件圖 | 圖上判定器向活動服務「讀取本次規則」；程式由可見性過濾把目前狀態（活動與事件紀錄）傳給 `teacherAnswers`，`rankingRuleFor(activity)` 直接讀活動的 `rankingRule`，不回頭呼叫活動服務 | 合理：與 003 的判定相同，讀到的就是產生快照當下的狀態 | 不改圖：箭頭表達「依活動的規則」，記錄在此（同 003 diagram-verification 第 6 項） |
| 5 | 類別圖 | 活動有「更改規則(老師)」操作；程式的活動是資料（`ActivitySchema`），更改由 `FairnessService.setRankingRule` 在活動的依序佇列內進行 | 合理：類別圖是領域概念，操作屬於「活動」這個概念；程式依 002、003 的分層把操作放在服務 | 不改圖：對照寫在 plan「圖與程式的對照」 |
| 6 | 類別圖 | 「判定結果」沒有對應的型別；`RankingRule.rank` 直接回傳 `QuestionRanking[]`（每題一筆） | 合理：判定結果就是每題判定的集合，多一層型別沒有用途 | 不改圖：概念上的「判定結果」對應回傳的陣列 |
| 7 | 時序圖 | 圖上只畫了「與目前規則不同」的更改；程式另有「與目前相同 → 不保存、不廣播，回覆目前的老師版快照」與「保存失敗 → `INTERNAL_ERROR`，記憶體不變」 | 合理：兩者都寫在 contracts/realtime.md，有單元測試 | 不改圖：時序圖只畫主要流程 |
| 8 | 時序圖 | 程式的均分上限規則只處理本回合題目的提交（`inRound`）；圖上沒有這一步 | 合理：003 會拒收不在本回合的題目，正常情況不會有這種提交；過濾只是讓成功題數一定只算本回合 | 不改圖：記錄在此 |

## 結論

- 改圖 3 項（第 1～3 項，都是組件圖），已重新產生 `diagrams/005-fairness-component.png`，並開啟 PNG 確認文字沒有重疊。
- 不改圖 5 項（第 4～8 項），都是圖的抽象程度與程式分層的差異，沒有需要修改的程式。
- 類別圖與時序圖不需要修改。
