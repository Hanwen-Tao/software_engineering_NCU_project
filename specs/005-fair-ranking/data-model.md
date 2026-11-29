# Data Model：005 公平機制

> Phase 1 產出。實體與 spec 的 Key Entities、類別圖 `diagrams/005-fairness-class.puml` 一一對應。
> 型別以 zod schema 或 TypeScript 型別定義，以下欄位名稱就是程式中的名稱。時間一律是伺服器時間（ISO 8601、UTC），
> 由注入的 `clock` 取得（約定 3）。沿用 002、003 的 data-model（[002](../002-activity-session/data-model.md)、
> [003](../003-buzzing/data-model.md)），這裡只寫新增與修改的部分。

## 實體與類別圖對照

| spec 的實體 | 類別圖 | 程式型別 | 位置 | 保存在 |
|---|---|---|---|---|
| 排名規則選擇 | 活動的「目前規則」與「規則更改紀錄」 | `RankingRuleId`、`Activity.rankingRule`、`RankingRuleChange[]`（`Activity.rankingRuleChanges`） | `shared/src/fairness.ts`（`RankingRuleId`）、`shared/src/activity.ts` | 活動檔 |
| 均分上限規則 | 均分上限規則 CapRule | `capRule`（實作 003 的 `RankingRule`） | `server/src/buzzing/ranking/cap-rule.ts` | 不保存，每次重算 |
| 上限 | 均分上限規則的「上限」 | `capFor(questionCount, groupCount)` | `shared/src/fairness.ts` | 不保存，由題數與組數計算 |
| 提交的排名結果 | 提交的排名結果 RankingEntry | `RankingEntry`（003 的型別擴充） | `server/src/buzzing/ranking/ranking-rule.ts` | 不保存 |
| 跳過原因 | 說明 RankingNote（跳過、遞補）、沒有成功組的原因 NoWinnerReason | `RankingNote`、`NoWinnerReason` | `shared/src/fairness.ts` | 不保存 |
| （說明句子） | 說明文字 | `describeRankingNote`、`describeNoWinnerReason`、`describeRankingRule` | `shared/src/fairness.ts` | — |

## RankingRuleId（規則代碼）

```text
RankingRuleId = 'speed' | 'cap'
RANKING_RULE_LABELS = { speed: '純速度', cap: '均分上限' }
```

程式、活動檔、即時事件與 HTTP 請求一律使用代碼；畫面上的名稱一律由 `RANKING_RULE_LABELS` 產生（憲章原則八）。
方案三加入「時間窗內少勝優先」時，在這裡加一個代碼。

## RankingRuleChange（規則更改紀錄，保存在活動檔）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `from` | `RankingRuleId` | 更改前的規則 |
| `to` | `RankingRuleId` | 更改後的規則，與 `from` 不同 |
| `at` | string | 伺服器時間 |
| `by` | `TransitionBy` | 發出的老師頁面（與 002 的階段切換紀錄相同） |

建立活動時的選擇不寫紀錄（直接是 `rankingRule` 的初始值）；之後在「準備中」改成不同的規則時加一筆，改成相同的規則不寫
（research R-01）。

## Activity（活動檔，修改）

| 欄位 | 修改 |
|---|---|
| `schemaVersion` | `2` → `3`。讀到 1、2 版的檔案時補上 `rankingRule: 'speed'` 與 `rankingRuleChanges: []`（1 版另外補上 003 的 `questionTextToggles: []`），視為 3 版，下一次保存時寫成 3 版 |
| `rankingRule` | 新增，`RankingRuleId`：目前採用的規則（FR-001、FR-004） |
| `rankingRuleChanges` | 新增，`RankingRuleChange[]`，依時間排序 |
| `revision` | 意義不變：活動檔每保存一次遞增（階段切換、題目敘述切換、規則更改） |

**驗證規則**（加在 002、003 的規則之後）：

- `rankingRuleChanges` 前後相接：每筆的 `from` 不等於 `to`；第 2 筆起，`from` 等於前一筆的 `to`。
- 有紀錄時，最後一筆的 `to` 等於 `rankingRule`。
- 依時間排序；每一筆的 `at` 都不晚於第一筆階段切換的 `at`（規則只能在「準備中」更改，FR-002）。

升級沿用 003 的做法：`ActivitySchema` 的 `preprocess` 在驗證前補上欄位，升級只發生在讀檔時，寫檔一律寫 3 版。

## 上限

```text
capFor(questionCount, groupCount) = ⌈questionCount ÷ groupCount⌉
```

- `questionCount` 是本回合的題數（本次只有一個回合，等於題目集的總題數；題組算一題，沒有人作答的也算），
  `groupCount` 是活動的組數（FR-005）。兩者建立活動後都不會改變，所以每個活動只有一個上限。
- 範例：T2（4 題）配 2 組 → 2；5 題 2 組 → 3；3 題 3 組 → 1；3 題 4 組 → 1。

## RankingRule（003 的型別，擴充）

```text
RankingInput    = { events: readonly ActivityEvent[]; questionNumbers: readonly number[]; groups: readonly Group[] }   // 不變
RankingEntry    = { groupId; seq; position; finalPosition: number | null; success: boolean; note: RankingNote | null }
QuestionRanking = { questionNumber; entries: RankingEntry[]; winner: { groupId; seq } | null; noWinnerReason: NoWinnerReason | null }
RankingRule     = { id: RankingRuleId; rank(input: RankingInput): QuestionRanking[] }
```

| 欄位 | 說明 |
|---|---|
| `position` | 原始順位：該題被接受的提交依 `seq` 的順位，從 1 起（等於純速度下的順位） |
| `finalPosition` | 最終順位：該題中沒有被跳過的提交依 `seq` 的順位；被跳過的提交為 `null`（FR-010） |
| `success` | 是否為該題的成功組；每題最多一筆為 `true`，且等於 `winner` |
| `note` | 說明：跳過原因、遞補原因，或 `null`（FR-011） |
| `noWinnerReason` | 該題有被接受的提交、但全部被跳過時的原因；其他情況為 `null`（FR-008） |

- `entries` 依 `position` 排序；沒有被接受的提交時為空，`winner` 與 `noWinnerReason` 都是 `null`。
- **純速度規則**：`finalPosition = position`、`success = (position === 1)`、`note = null`、`noWinnerReason = null`。
- **均分上限規則**：演算法見 research R-03。不變的性質（性質測試逐項確認，research R-12）：
  1. 每組 `success` 的題數不超過上限；每題最多一筆 `success`。
  2. `success` 的那一筆 `finalPosition` 是 1；被跳過的那一筆 `finalPosition` 是 `null`，`note.kind` 是 `'skipped'`。
  3. 成功的那一筆 `position` 大於 1 時，`note.kind` 是 `'substitute'`，`skippedGroupIds` 是排在它前面的組（全部都被跳過）。
  4. 沒有任何組達到上限時，結果與純速度相同（`note` 全為 `null`）。
  5. 只依賴輸入：同一個輸入重算任意次，結果完全相同（FR-014）。

## RankingNote、NoWinnerReason（說明，結構化）

```text
RankingNote    = { kind: 'skipped'; groupId; cap }               // 這一筆被跳過：送出的組已達上限
               | { kind: 'substitute'; skippedGroupIds: string[] } // 這一筆遞補成功：排在前面的組都被跳過（依 seq 排列）
NoWinnerReason = { kind: 'all-skipped'; groupIds: string[]; cap } // 這一題送出的組都已達上限（依 seq 排列）
```

規則只輸出組別編號與數字，不輸出句子（research R-05）。

## 說明句子（`shared/src/fairness.ts`）

| 函式 | 輸入 | 句子（組名為「第 1 組」「第 2 組」時） |
|---|---|---|
| `describeRankingNote` | `{ kind: 'skipped', groupId: 'g1', cap: 2 }` | 「第 1 組已達上限 2 題」 |
| `describeRankingNote` | `{ kind: 'substitute', skippedGroupIds: ['g1'] }` | 「遞補：第 1 組已達上限」 |
| `describeRankingNote` | `{ kind: 'substitute', skippedGroupIds: ['g1', 'g3'] }` | 「遞補：第 1 組、第 3 組已達上限」 |
| `describeNoWinnerReason` | `{ kind: 'all-skipped', groupIds: ['g1'], cap: 1 }` | 「唯一送出的第 1 組已達上限 1 題」 |
| `describeNoWinnerReason` | `{ kind: 'all-skipped', groupIds: ['g1', 'g2'], cap: 1 }` | 「送出的第 1 組、第 2 組都已達上限 1 題」 |
| `describeRankingRule` | `{ id: 'speed', cap: null }` | 「純速度」 |
| `describeRankingRule` | `{ id: 'cap', cap: 2 }` | 「均分上限（每組最多成功 2 題）」 |

- 第二個參數是 `groupName: (groupId) => string`，由呼叫端依活動的組別提供（組名是老師建立活動時設定的名稱，例如「紅隊」）；
  找不到組別時使用編號本身，不會丟出例外。
- 多個組別以「、」連接，依輸入的順序（即序號順序）。
- 老師矩陣（005）、004 的結果頁與 CSV 都用這兩個函式，文字一定相同（FR-012）。

## 快照的修改（`shared/src/realtime.ts`）

### 公開資訊（三種角色共用）

| 新增欄位 | 型別 | 說明 |
|---|---|---|
| `rankingRule` | `RankingRuleView` | `{ id: RankingRuleId, cap: number \| null }`；純速度時 `cap` 為 `null`，均分上限時是 `capFor` 的結果（FR-003） |

`RankingRuleView` 是 strict schema，並檢查「`id` 為 `'cap'` ⇔ `cap` 不是 `null`」。學生版與大螢幕版仍是 strict schema。

### 老師版 `TeacherSnapshot`

`TeacherAnswerEntry`（矩陣的一格）新增：

| 新增欄位 | 型別 | 說明 |
|---|---|---|
| `finalPosition` | number \| null | 最終順位；被跳過時為 `null` |
| `skipped` | boolean | 是否被跳過（`note.kind === 'skipped'`） |
| `note` | string \| null | 說明句子（`describeRankingNote`），沒有說明時為 `null` |

`TeacherQuestionAnswers`（矩陣的一列）新增 `noWinnerNote: string | null`（`describeNoWinnerReason` 的句子）。
`winnerGroupId` 改由活動選定的規則計算（`rankingRuleFor(activity)`），欄位本身不變。

範例：T2、2 組、均分上限，依 spec US2 的順序送出後，第 3 題的一列：

```json
{
  "questionNumber": 3,
  "winnerGroupId": "g2",
  "noWinnerNote": null,
  "entries": [
    { "groupId": "g1", "position": 1, "finalPosition": null, "skipped": true, "note": "第 1 組已達上限 2 題", "seq": 5, "answers": ["…"], "submittedAt": "…" },
    { "groupId": "g2", "position": 2, "finalPosition": 1, "skipped": false, "note": "遞補：第 1 組已達上限", "seq": 6, "answers": ["…"], "submittedAt": "…" }
  ]
}
```

### 學生版 `StudentSnapshot`、大螢幕版 `ScreenSnapshot`

只多了公開資訊的 `rankingRule`。**沒有**最終順位、跳過、成功與否與說明（FR-013、003 FR-020、R9）；`MyAnswer` 不變。

### 版本號（research R-08）

| 角色 | 計算方式 | 與 003 的差別 |
|---|---|---|
| 老師 | `activity.revision + events.length` | 不變（更改規則會保存活動，`activity.revision` 加 1） |
| 學生（第 g 組） | `1 + transitions.length + questionTextToggles.length + rankingRuleChanges.length + 第 g 組被接受的提交數` | 加上規則更改數 |
| 大螢幕 | `1 + transitions.length + rankingRuleChanges.length` | 加上規則更改數 |

沒有提交時，三者仍都等於 `activity.revision`。

## 請求的修改

| 型別 | 位置 | 修改 |
|---|---|---|
| `CreateActivityRequest` | `shared/src/api/activities.ts` | 新增選填的 `rankingRule: RankingRuleId`；沒有帶時為 `'speed'`（FR-001） |
| `SetRankingRuleRequest` | `shared/src/fairness.ts` | 新增：`{ activityId: string（1～64 字）, rule: RankingRuleId }` |

事件與錯誤的完整說明見 [contracts/realtime.md](./contracts/realtime.md) 與 [contracts/http-api.md](./contracts/http-api.md)。

## 與其他子功能的關係

| 子功能 | 使用方式 |
|---|---|
| 002 活動 | 活動檔加入規則欄位與 3 版；建立活動的請求與畫面加入規則；控制頁、學生頁、大螢幕顯示規則；階段切換不修改 |
| 003 搶答 | 新增 `capRule`、擴充排名的型別、`rankingRuleFor` 依活動選擇；老師矩陣顯示新欄位；提交、序號、事件紀錄不修改（FR-009） |
| 004 結果與匯出 | 以 `rankingRuleFor(activity).rank(...)` 取得原始順位、最終順位、是否成功與說明，以 `describeRankingNote`、`describeNoWinnerReason` 產生說明欄（004 FR-016、本 spec FR-012） |
| 006 判錯與倒數 | 判錯事件加入事件紀錄後，規則重新執行即可（spec Assumptions）；判錯後怎麼遞補由 006 決定，`capRule` 只保證是純計算 |
