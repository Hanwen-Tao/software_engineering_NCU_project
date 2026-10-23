# Contract：005 的即時事件（Socket.IO）

> 更改排名規則與快照的變化（research R-02、R-07～R-09）。沿用 002、003 的 contracts/realtime.md
> （[002](../../002-activity-session/contracts/realtime.md)、[003](../../003-buzzing/contracts/realtime.md)）：
> 連線、房間、回覆格式、用戶端的版本號規則都不變，這裡只寫新增與修改的部分。事件內容的 zod schema 定義在
> `shared/src/fairness.ts`，快照在 `shared/src/realtime.ts`，欄位見 [data-model.md](../data-model.md)。
> 建立活動時選擇規則是 HTTP，見 [http-api.md](./http-api.md)。

## 用戶端 → 伺服器

### `teacher:set-ranking-rule`

老師在控制頁、活動「準備中」時更改排名規則（FR-002、US1 情境 2）。

- 內容：`{ activityId: string, rule: 'speed' | 'cap' }`
- 處理：
  1. schema 驗證（佇列外）：不符合 → `VALIDATION_ERROR`。
  2. 角色檢查（佇列外，同 002 的 `teacher:change-phase`）：學生與大螢幕連線 → `NOT_TEACHER`；沒有老師憑證 → `TEACHER_AUTH_REQUIRED`。
  3. 在該活動的依序佇列內（`ActivityService.transact()`，與 `teacher:change-phase`、`student:submit` 依收到的順序處理）：
     - 活動不存在 → `ACTIVITY_NOT_FOUND`；
     - 活動不在「準備中」→ `RANKING_RULE_LOCKED`，不保存、不廣播；
     - `rule` 與目前的規則相同 → 不寫紀錄、不廣播，回覆目前的老師版快照；
     - 否則加入一筆 `RankingRuleChange`、`rankingRule` 改成 `rule`、保存活動檔 → 廣播給所有人 → 回覆。
- 成功：`{ ok: true, snapshot: TeacherSnapshot }`
- 失敗：

| `code` | 情況 | 活動與紀錄 |
|---|---|---|
| `VALIDATION_ERROR` | 內容不符合 schema（例如 `rule` 不是 `speed`、`cap`） | 不變 |
| `NOT_TEACHER` | 學生頁面或大螢幕送出 | 不變 |
| `TEACHER_AUTH_REQUIRED` | 沒有老師憑證或憑證過期 | 不變 |
| `ACTIVITY_NOT_FOUND` | 活動不存在 | 不變 |
| `RANKING_RULE_LOCKED` | 活動在「搶答中」或「已結束」 | 不變 |
| `INTERNAL_ERROR` | 保存失敗 | 不變（記憶體與檔案都不變） |

- 「開始」與「更改規則」同時送出時，先處理的先生效：先處理「開始」，更改就被拒絕（`RANKING_RULE_LOCKED`）；先處理更改，
  活動就以新規則開始（research R-02）。

### 002、003 的事件

不修改。`teacher:watch`、`student:join`、`screen:watch` 的回覆快照帶有 `rankingRule`（見下方「快照」）。

## 伺服器 → 用戶端

事件名稱不變，快照內容依 data-model「快照的修改」擴充。

### 廣播

| 觸發 | 老師房間 | 各組房間 | 大螢幕房間 |
|---|---|---|---|
| 規則更改（準備中） | ✓ | ✓ | ✓ |
| 更改被拒絕、與目前相同 | — | — | — |

003 的廣播對象不變：被接受的提交仍只送給老師與送出的那一組。均分上限下，某一組的提交可能讓**別組**的格子在老師矩陣中
改變（例如遞補），但老師房間每次收到的都是完整的矩陣，所以不需要另外廣播；學生版與大螢幕版看不到這些變化，也不會收到訊息（R9）。

### 快照

| 角色 | 新增的內容 |
|---|---|
| 老師 | `rankingRule`；矩陣每格的 `finalPosition`、`skipped`、`note`；每題的 `noWinnerNote` |
| 學生 | `rankingRule`（只有規則與上限） |
| 大螢幕 | `rankingRule`（只有規則與上限） |

學生版與大螢幕版在活動結束前**不含**最終順位、跳過、成功與否與說明（FR-013、R9）；兩者是 strict schema，多出任何欄位都會
驗證失敗。結束後的結果由 004 加入。

### 版本號

學生版與大螢幕版的版本號加上規則更改數（data-model「版本號」）：準備中更改規則時，三種頁面都收到版本號較大的快照並更新畫面；
用戶端規則同 002（比目前小就忽略）。

## 新增的錯誤代碼

加入 `shared/src/api/errors.ts`。只出現在 Socket.IO 回覆，HTTP 狀態只用於統一分類（同 002 的 `PHASE_*`）。
文字放在 `server/src/fairness/messages.ts`（憲章原則八）。

| `code` | HTTP | `message` | `hint` |
|---|---|---|---|
| `RANKING_RULE_LOCKED` | 409 | 搶答開始後不能更改規則。 | 規則只能在「準備中」更改，這次活動會繼續使用目前的規則。 |

畫面在「搶答中」與「已結束」時不顯示規則的選項（只顯示唯讀文字），伺服器的檢查是最後一道（憲章原則三）。

## 測試對照

| 規則 | 測試 |
|---|---|
| 準備中更改後三種連線 1 秒內收到新規則；相同規則不寫紀錄；開始後與已結束時拒絕；學生與大螢幕被拒；「開始」與「更改」同時送出（FR-002、FR-003、SC-004） | `server/tests/integration/fairness-rule.test.ts` |
| 均分上限的老師矩陣與 spec 範例相同；學生連線收到的全部內容沒有跳過、最終順位與說明；重新啟動後規則與結果相同（FR-013、FR-015、US4） | `server/tests/integration/fairness-judging.test.ts` |
| 三種快照的 `rankingRule`、版本號公式、學生版與大螢幕版沒有排名欄位 | `server/tests/unit/activities/snapshots.test.ts` |
