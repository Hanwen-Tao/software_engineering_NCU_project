# Research：005 公平機制

> Phase 0 產出。沿用 [001 的 research](../001-guided-notes-import/research.md)、
> [001 plan 的「全專案共用約定」](../001-guided-notes-import/plan.md#全專案共用約定002006-沿用)、
> [002 的 research](../002-activity-session/research.md) 與 [003 的 research](../003-buzzing/research.md)，這裡只記錄 005 新增或調整的決定。
> 文中「003 R-06」指 003 research 的 R-06，「約定 3」指全專案共用約定第 3 點；沒有標示子功能的 R-xx 指本文件。
>
> spec 沒有待澄清的項目（2026-10-23 的 clarify 只把 FR-006 的讀法寫清楚，見 spec 的 Clarifications）；
> Technical Context 沒有 NEEDS CLARIFICATION。

## 摘要

| # | 主題 | 決定 |
|---|---|---|
| R-01 | 規則的保存 | 活動檔加入目前的規則 `rankingRule` 與準備中的更改紀錄 `rankingRuleChanges`，`schemaVersion` 3；1、2 版讀回時補上「純速度」與空的紀錄 |
| R-02 | 選擇與更改規則的管道 | 建立活動時由 HTTP 請求帶入（預設純速度）；準備中由老師的 `teacher:set-ranking-rule` 更改，在活動的依序佇列內處理，與「開始」依收到的順序判斷 |
| R-03 | 均分上限的計算 | 純函式：被接受的提交依序號由小到大逐筆處理（跨題目）；已達上限 → 跳過；否則該題沒有成功組 → 成功；最後依「沒有被跳過」計算最終順位 |
| R-04 | 排名結果的形狀 | 擴充 003 的 `RankingEntry`：最終順位、是否成功、說明（結構化）；`QuestionRanking` 加上沒有成功組的原因；純速度規則也填這些欄位 |
| R-05 | 說明文字 | 伺服器只產生結構化的說明；繁體中文的句子由 `shared/` 的一個函式依組名產生，老師矩陣、004 的結果頁與 CSV 共用 |
| R-06 | 上限 | ⌈本回合題數 ÷ 組數⌉，由 `shared/` 的 `capFor` 計算；規則與畫面使用同一個函式 |
| R-07 | 快照 | 三種快照的公開資訊加上 `rankingRule`（規則與上限）；只有老師版的矩陣帶最終順位、跳過與說明；學生版與大螢幕版不帶（R9） |
| R-08 | 版本號 | 更改規則會保存活動，老師版版本號照常遞增；學生版與大螢幕版的公式加上規則更改次數 |
| R-09 | 錯誤 | 新增 `RANKING_RULE_LOCKED`（搶答開始後不能更改規則）；不是老師沿用 `NOT_TEACHER`、`TEACHER_AUTH_REQUIRED`；規則代碼不正確是 `VALIDATION_ERROR` |
| R-10 | 前端畫面 | 建立活動頁與控制頁（準備中）加入規則選擇；學生頁與大螢幕顯示規則名稱與上限；老師矩陣標示「已達上限」與遞補 |
| R-11 | 與 004 的銜接 | 005 交付排名結果的欄位與說明文字函式；結果頁與 CSV 的版面、欄位排列由 004 實作（FR-012），US3 的頁面與 CSV 驗收在 004 進行 |
| R-12 | 測試策略 | 規則的純函式測試（spec 的 6 個情境、100 次重算、隨機事件序列的性質測試）；即時事件與重新啟動的整合測試；學生收到內容的完整檢查；Playwright |
| R-13 | 新增的套件 | 無 |
| R-14 | 對 003、002 的修改範圍 | 只改排名規則的型別與選擇、老師矩陣與快照的欄位、版本號公式、活動檔版本；003 的提交判斷、序號、事件紀錄與 002 的階段切換都不修改（FR-009） |

---

## R-01 規則的保存

- **Decision**：
  - `Activity` 加入 `rankingRule: 'speed' | 'cap'`（目前採用的規則）與
    `rankingRuleChanges: { from, to, at, by }[]`（準備中更改的紀錄，依時間排序）。建立活動時寫入選擇的規則，紀錄為空；
    之後每次在準備中改成不同的規則，加一筆紀錄並更新 `rankingRule`；改成相同的規則不寫紀錄（與 003 的題目敘述開關相同）。
  - schema 檢查：紀錄前後相接（每筆的 `from` 等於前一筆的 `to`，第一筆的 `from` 是建立時的規則）、最後一筆的 `to` 等於
    `rankingRule`、每一筆的時間都不晚於第一筆階段切換（只有準備中能改）。
  - `schemaVersion` 從 2 改成 3。讀到 1、2 版的檔案時補上 `rankingRule: 'speed'` 與空的 `rankingRuleChanges`
    （1 版另外補上 003 的 `questionTextToggles`），下一次保存時寫成 3 版（與 003 R-14 的升級方式相同）。
- **Rationale**：規則要與活動一起保存，重新啟動後不變（FR-004）。保留更改紀錄有兩個用途：學生版與大螢幕版的版本號需要一個
  只增不減的計數（R-08）；老師與助教可以從活動檔看出規則是否在開始前改過。紀錄只會在準備中增加，數量很少。
- **Alternatives considered**：只存目前的規則（版本號無法反映更改，畫面可能忽略新的快照）；只存紀錄、由最後一筆推算目前規則
  （每個讀取的地方都要推算，建立時的選擇也要另外存）；把規則存在 `rounds` 上（本次只有一個回合，006 與方案三也不需要依回合換規則）。

## R-02 選擇與更改規則的管道

- **Decision**：
  - **建立活動**：002 的 `POST /api/teacher/activities` 請求加入選填的 `rankingRule`（`'speed'` 或 `'cap'`），沒有帶時是純速度
    （FR-001、US1 情境 1）。
  - **準備中更改**：新的用戶端事件 `teacher:set-ranking-rule { activityId, rule }`。伺服器先確認是老師連線（學生與大螢幕回覆
    `NOT_TEACHER`，沒有憑證回覆 `TEACHER_AUTH_REQUIRED`），再透過 003 的 `ActivityService.transact()` 在該活動的依序佇列內：
    活動不在「準備中」→ 回覆 `RANKING_RULE_LOCKED`、不保存、不廣播；規則與目前相同 → 回覆目前的老師版快照、不寫紀錄；
    否則保存活動（加一筆紀錄）→ 廣播給所有人（老師、各組、大螢幕）→ 回覆老師版快照。
  - 老師的「開始」與「更改規則」同時送出時，依伺服器收到的順序處理：先處理開始，更改就被拒絕；先處理更改，就以新規則開始
    （與 003 R-03 的提交與結束相同）。
- **Rationale**：更改規則與階段切換、題目敘述開關都是「老師在控制頁改活動的設定」，走同一條即時通道與同一個佇列，
  「搶答開始後不能改」就不會有空檔（FR-002、SC-004）；廣播給所有人才能在 1 秒內更新三種頁面（FR-003）。
  建立活動本來就是 HTTP，多一個選填欄位即可，舊的呼叫端不用改。
- **Alternatives considered**：用 HTTP `PATCH` 更改（要另外確保與即時通道的「開始」依序處理，也要另外觸發廣播）；
  開始時才鎖定、由畫面阻止更改（不符合憲章原則三）。

## R-03 均分上限的計算

- **Decision**：`server/src/buzzing/ranking/cap-rule.ts` 實作 003 的 `RankingRule` 介面，純函式：

  ```text
  cap ← ⌈題數 ÷ 組數⌉（R-06）
  accepted ← 事件紀錄中被接受的提交，依序號由小到大（跨所有題目）
  wins[組] ← 0；winner[題] ← 無
  逐筆處理 accepted 的每一筆 e：
    若 wins[e.組] ≥ cap → e 跳過，說明 = { skipped, 組 = e.組, cap }
    否則若 winner[e.題] 是無 → winner[e.題] ← e，wins[e.組] += 1，e 成功；
         該題在 e 之前的提交都已跳過時，說明 = { substitute, 被跳過的組 }
    否則 → e 不成功，沒有說明
  每題：原始順位 = 該題被接受的提交依序號的順位；最終順位 = 沒有被跳過的提交依序號的順位，被跳過的沒有最終順位
  每題：有被接受的提交、但全部被跳過時，沒有成功組的原因 = { all-skipped, 組別, cap }
  ```

  - 「已達上限」看的是處理到這一筆時該組已經成功的題數，所以組別達到上限之前送出的提交照常排最終順位；達到上限之後的每一筆
    都跳過，不論該題是否已有成功組（spec Clarifications、FR-006）。
  - 題組成功只加 1（每題只有一個 `winner`，FR-007）；沒有人作答的題目也算在題數內（R-06）。
  - 被拒收的提交不在 `accepted` 中（FR-006）；被接受的提交每組每題最多一筆（003 FR-008），所以每題每組最多一列。
- **Rationale**：spec US2 情境 6 說明了逐題處理會得到錯誤的結果，所以一定要跨題目依序號；每一筆的結果只依賴序號比它小的提交，
  搶答中老師矩陣的成功組不會因為後面的提交而改變（後來的提交只會加在後面），與純速度規則一樣穩定（FR-015）。
  演算法只有一次排序與一次掃描，數百筆提交在 1 毫秒內完成，每次產生老師版快照時重算不影響 1 秒的同步要求。
- **Alternatives considered**：逐題處理（US2 情境 6 的錯誤結果）；把成功題數保存在活動上，每次提交時更新（多一份要維持一致的
  資料，規則改變或 006 判錯時要回溯修正；003 R-06 已決定判定結果不保存）。

## R-04 排名結果的形狀

- **Decision**：擴充 003 `ranking-rule.ts` 的型別（003 在型別註解中已預留）：

  ```text
  RankingEntry { groupId; seq; position（原始順位）; finalPosition: number | null; success: boolean; note: RankingNote | null }
  QuestionRanking { questionNumber; entries（依原始順位）; winner: { groupId, seq } | null; noWinnerReason: NoWinnerReason | null }
  RankingRule.id: 'speed' | 'cap'
  ```

  純速度規則同時填上這些欄位：`finalPosition` 等於 `position`、第一筆 `success` 為 true、`note` 與 `noWinnerReason` 都是 null
  （FR-010、US3 情境 3）。老師矩陣、004 的結果與 CSV、006 的判錯都讀同一個形狀，不需要判斷是哪一個規則。
- **Rationale**：FR-010 要求每一筆被接受的提交都有原始順位、最終順位、是否成功與說明；放在規則的輸出裡，所有讀取結果的地方
  用同一份資料（FR-012）。
- **Alternatives considered**：均分上限另外輸出一種型別（老師矩陣與 004 都要分兩種情況處理）；把說明直接做成中文字串
  （伺服器的規則要知道組名與用語，測試也要比對字串；改成結構化後，規則只處理組別編號）。

## R-05 說明文字

- **Decision**：
  - 規則輸出結構化的說明：`{ kind: 'skipped', groupId, cap }`、`{ kind: 'substitute', skippedGroupIds }`；
    沒有成功組的原因：`{ kind: 'all-skipped', groupIds, cap }`。
  - `shared/src/fairness.ts` 的 `describeRankingNote(note, groupName)` 與 `describeNoWinnerReason(reason, groupName)` 依組名產生句子：

    | 說明 | 句子（組名為「第 1 組」時） |
    |---|---|
    | 跳過 | 「第 1 組已達上限 2 題」 |
    | 遞補（一組） | 「遞補：第 1 組已達上限」 |
    | 遞補（多組） | 「遞補：第 1 組、第 3 組已達上限」 |
    | 沒有成功組（一組） | 「唯一送出的第 1 組已達上限 1 題」 |
    | 沒有成功組（多組） | 「送出的第 1 組、第 2 組都已達上限 1 題」 |

  - 組名使用老師建立活動時設定的名稱（002 D6），例如組名是「紅隊」時是「紅隊已達上限 2 題」。
- **Rationale**：FR-011 與 SC-005 要求說明出現在結果頁與 CSV，兩邊的文字必須一致（FR-012）；同一個函式產生就不會不一致。
  句子與 spec 的例子相同，學生看得懂（憲章原則八、SC-006）。
- **Alternatives considered**：說明只寫組別編號（`g1`）（學生看不懂）；由畫面各自組字串（老師矩陣、結果頁、CSV 三處可能不同）。

## R-06 上限

- **Decision**：`shared/src/fairness.ts` 的 `capFor(questionCount, groupCount) = Math.ceil(questionCount / groupCount)`；
  題數是本回合的題數（本次只有一個回合，等於題目集的總題數，題組算一題，沒有人作答的也算），組數是活動的組數（FR-005）。
  規則以 `RankingInput` 的 `questionNumbers.length` 與 `groups.length` 計算；畫面在建立活動時依選擇的題目集與目前的組數即時顯示。
- **Rationale**：規則、快照與建立活動頁使用同一個函式，顯示的上限與判定用的上限一定相同。T2（4 題）配 2 組時上限是 2，
  正好是 spec US2 的範例，可以直接用在人工測試。
- **Alternatives considered**：上限保存在活動上（組數與題數建立後不會改，保存反而多一份要維持一致的資料）。

## R-07 快照

- **Decision**：
  - 003 的 `publicView`（三種角色共用的公開資訊）加上 `rankingRule: { id: 'speed' | 'cap', cap: number | null }`，
    純速度時 `cap` 為 null（FR-003）。規則名稱「純速度」「均分上限」由 `shared/` 的 `RANKING_RULE_LABELS` 提供。
  - 老師版矩陣的每一格加上 `finalPosition`、`skipped`、`note`（說明文字，R-05），每題加上 `noWinnerNote`（FR-010、FR-011、FR-015）；
    `winnerGroupId` 改由活動選定的規則計算（`rankingRuleFor(activity)`，003 已經這樣寫）。
  - 學生版與大螢幕版只多了規則名稱與上限（公開資訊，不含任何組的作答狀況）；跳過、最終順位、成敗都不會出現在學生版與大螢幕版
    （FR-013、003 FR-020、R9）。兩者仍是 strict schema，多出任何欄位都會驗證失敗。
- **Rationale**：規則與上限是開始前就公布的遊戲規則，學生需要知道（FR-003）；跳過與遞補會透露別組的成功題數，只能在結束後由 004
  的結果畫面公布。
- **Alternatives considered**：只在老師頁顯示規則（不符合 FR-003）；學生版也帶本組是否已達上限（會透露順位與成敗，違反 R9）。

## R-08 版本號

- **Decision**：更改規則會保存活動（`activity.revision` 加 1），老師版版本號（003：`activity.revision + 事件數`）照常遞增。
  學生版改為 `1 + 階段切換數 + 題目敘述切換數 + 規則更改數 + 本組被接受的提交數`，大螢幕版改為 `1 + 階段切換數 + 規則更改數`。
- **Rationale**：003 R-08 的版本號規則：只隨該角色看得到的變化遞增、只增不減、重新啟動後由保存的資料算出相同的值。規則更改是
  三種角色都看得到的變化。
- **Alternatives considered**：學生版與大螢幕版直接用 `activity.revision`（會反映別組的作答次數，003 R-08 已排除）。

## R-09 錯誤

- **Decision**：新增一個錯誤代碼（只出現在 Socket.IO 回覆，HTTP 狀態只用於分類）：

  | 代碼 | 情況 | message | hint |
  |---|---|---|---|
  | `RANKING_RULE_LOCKED` | 活動在「搶答中」或「已結束」時更改規則 | 搶答開始後不能更改規則。 | 規則只能在「準備中」更改，這次活動會繼續使用目前的規則。 |

  學生與大螢幕連線送出 `teacher:set-ranking-rule` 回覆 `NOT_TEACHER`，沒有老師憑證回覆 `TEACHER_AUTH_REQUIRED`（002）；
  規則代碼不是 `speed`、`cap` 時回覆 `VALIDATION_ERROR`（002 的事件 schema 驗證）；活動不存在回覆 `ACTIVITY_NOT_FOUND`。
  建立活動時規則代碼不正確，HTTP 回覆 400 `VALIDATION_ERROR`（002 的請求驗證）。
- **Rationale**：spec FR-002 指定的訊息；hint 說明下一步（憲章原則八）。
- **Alternatives considered**：沿用 002 的 `PHASE_*` 代碼（意思不同，畫面無法顯示正確的說明）。

## R-10 前端畫面

- **Decision**：
  - **建立活動頁**（002 `ActivityCreatePage`）：在組別設定下方加入「排名規則」單選：「純速度（預設）：每題最先送出的組成功」與
    「均分上限：每組最多成功 N 題，已達上限的組由後面的組遞補」，N 依選擇的題目集題數與目前組數即時計算（`capFor`）。
  - **控制頁**（002 `ActivityControlPage`）：「準備中」顯示同樣的單選，選了就送出 `teacher:set-ranking-rule`（不需要確認，
    開始前可以隨時改回來，與題目敘述開關相同）；送出中與斷線時停用；「搶答中」與「已結束」改為唯讀文字「排名規則：均分上限
    （每組最多成功 2 題）」。
  - **學生頁、大螢幕**：在活動名稱下方顯示同一段唯讀文字（FR-003）。大螢幕字級沿用 002 的大字。
  - **老師矩陣**（003 `AnswerMatrix`）：被跳過的格子顯示「已達上限（跳過）」標籤與說明，不是只靠顏色；遞補成功的格子在「成功」
    旁顯示說明「遞補：第 1 組已達上限」；最終順位與原始順位不同時，在「第 n 位」後面加上「最終第 m 位」；沒有成功組但有原因時，
    成功組欄顯示「—」與原因。純速度時最終順位一定等於原始順位、沒有說明，畫面與 003 相同。
  - 全部文字放在各頁的 `messages.ts`，規則名稱與說明句子來自 `shared/src/fairness.ts`。
- **Rationale**：FR-002、FR-003、FR-015；選擇在開始前、看得到上限，老師才知道選了什麼（憲章原則八）。
- **Alternatives considered**：把規則放在進階設定裡收起來（老師看不到預設是什麼）；更改時跳出確認對話方塊（開始前可以改回來，
  不需要確認，002 的確認對話方塊只用在不能復原的階段切換）。

## R-11 與 004 的銜接

- **Decision**：
  - 005 交付：`RankingRule` 輸出的最終順位、是否成功與結構化說明（R-04）、說明句子的函式（R-05）、老師矩陣的顯示（R-10）。
  - 004 實作結果頁與 CSV 時，以 `rankingRuleFor(activity).rank(...)` 取得結果，用 `describeRankingNote` 產生說明欄
    （004 FR-016：「005 完成後，最終順位與說明由 005 的規則提供」）。
  - spec US3 的「結果頁與 CSV」驗收（情境 1、2，SC-005 的頁面與 CSV 部分）在 004 的測試中進行；005 以單元測試確認每一筆被跳過的
    提交都有跳過原因、每一筆遞補成功的提交都有遞補說明（SC-005 的資料部分），並以老師矩陣在結束後顯示同樣的說明作為人工測試。
- **Rationale**：spec Assumptions 已寫明結果頁與 CSV 的版面屬於 004；004 還沒有實作，005 不能先做 004 的頁面。資料與文字由 005
  負責，004 只負責排版，兩者的界線清楚。
- **Alternatives considered**：005 先做一個簡化的結果頁（會與 004 重複，合併時要刪掉）；等 004 完成再做 005（會拖延 005，
  而且 004 也需要 005 的欄位才能完成 FR-016）。

## R-12 測試策略

- **單元測試（server）**：
  - `cap-rule.test.ts`：spec US2 情境 1～6 的固定事件序列（含純速度的對照）；題組只加 1；被拒收的提交不參與；沒有人作答的題目
    算在題數內；組數多於題數時上限為 1；同一份紀錄重算 100 次結果相同（SC-001、SC-002、SC-003）。
  - 性質測試：以固定亂數種子產生 200 組隨機事件序列（2～10 組、1～20 題），確認「每組成功題數不超過上限」「每題最多一個成功組」
    「成功組的最終順位是 1」「被跳過的提交沒有最終順位且有跳過原因」「遞補成功的提交有遞補說明」「純速度與均分上限在沒有任何組
    達到上限時結果相同」。不新增套件，用簡單的線性同餘亂數。
  - `speed-rule.test.ts`：新欄位（最終順位等於原始順位、沒有說明）。
  - `server/tests/unit/fairness/fairness-service.test.ts`：準備中更改、相同規則不寫紀錄、開始後拒絕、紀錄與版本號。
  - `snapshots.test.ts`：三種快照的 `rankingRule`；學生版與大螢幕版沒有跳過與說明；版本號公式。
- **單元測試（shared）**：`fairness.test.ts`：`capFor`、說明句子；`activity.test.ts`：1、2 版升級為 3 版、規則更改紀錄的檢查。
- **整合測試（真實 Socket.IO）**：`fairness-rule.test.ts`：建立時選規則、準備中更改後 1 秒內三種連線都收到新快照、開始後與非老師
  的更改 100% 被拒絕（SC-004）、「開始」與「更改」同時送出依收到順序；`fairness-judging.test.ts`：以 T2 與 2 組照 spec 範例的順序
  送出，老師矩陣的成功組、跳過與遞補與範例相同；學生連線收到的全部內容沒有跳過、最終順位與說明（FR-013）；重新啟動後規則與結果
  相同（US4 情境 2、SC-003）。
- **元件測試（web）**：建立活動頁的規則選擇與上限；控制頁的規則選擇（準備中可改、之後唯讀）；學生頁與大螢幕顯示規則；老師矩陣的
  跳過與遞補標示。
- **Playwright**：老師建立均分上限的活動（T2、2 組），兩組照範例順序送出，老師矩陣的第 3 題顯示第 1 組「已達上限」、第 2 組「成功」
  與遞補說明；學生頁與大螢幕顯示「均分上限（每組最多成功 2 題）」。
- **Rationale**：規則的正確性全部由純函式測試涵蓋（含 spec 的每個情境與隨機序列）；整合測試只確認接線、權限、同步與可見性。

## R-13 新增的套件

- **Decision**：無。
- **Rationale**：均分上限只需要排序與計數；性質測試的亂數用簡單的線性同餘函式即可。

## R-14 對 003、002 的修改範圍

- **Decision**：只修改下列地方，其餘 003 與 002 的程式不動：
  - 003 `ranking/ranking-rule.ts` 的型別（R-04）、`speed-rule.ts` 填上新欄位、`ranking/index.ts` 的 `rankingRuleFor` 依活動的規則選擇；
  - 003 `answer-views.ts` 的 `teacherAnswers` 帶出新欄位與說明文字；003 `AnswerMatrix` 的顯示；
  - 002／003 `snapshots.ts` 的公開資訊與版本號公式；`shared/src/activity.ts` 的規則欄位與 3 版；`shared/src/realtime.ts` 的快照欄位；
  - 002 的建立活動請求、`ActivityService.create`、建立活動頁、控制頁、學生頁與大螢幕的顯示。
  003 的提交判斷（`submission-rules.ts`）、序號、事件紀錄（schema 與檔案）、`BuzzingService.submit`，以及 002 的階段切換都不修改（FR-009）。
- **Rationale**：003 已把排名規則設計成可以替換（003 R-06），005 只需要「新增一個規則 + 選擇規則 + 顯示結果」。
  003、002 的測試必須照常通過；純速度規則的成功組與順位不變。
- **Alternatives considered**：在 003 的提交流程中即時計算上限並拒收已達上限的組（違反 FR-009 與 spec「提交照常被接受」）。
