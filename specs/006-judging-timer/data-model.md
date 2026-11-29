# Data Model: 判錯遞補與倒數計時

> 沿用 002～005 的 data-model。本子功能新增的欄位都是**選填**：沒有使用判錯或倒數時不會出現，
> 所以 002～005 的活動檔、事件紀錄與快照內容完全不變（research R-04）。

## JudgmentEvent（事件紀錄的新種類）

`data/activities/<id>.events.jsonl` 的一行，與 003 的 `SubmissionEvent` 共用序號（D11、FR-008）。

| 欄位 | 型別 | 說明 |
|---|---|---|
| `kind` | `'judgment'` | |
| `seq` | 正整數 | 活動內的序號，接在最後一筆事件之後 |
| `at` | ISO 時間 | 伺服器時間 |
| `questionNumber` | 正整數 | 本回合的題號 |
| `groupId` | `g1`～`g10` | 被判錯（或取消判錯）的組 |
| `action` | `'mark-wrong'` \| `'undo'` | 判錯或取消判錯 |
| `by` | `{ kind: 'teacher', teacherSessionId }` | 發出的老師頁面 |

讀回時檢查：組別存在於活動、題號在本回合（與提交相同的檢查方式）。

**目前被判錯的組**：依序號處理所有 `judgment` 事件，`mark-wrong` 加入、`undo` 移除，得到「題號 × 組別」的集合（`activeJudgments`）。

## Timer（活動檔的 `timer` 欄位，選填）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `limitSeconds` | 30～3600、30 的倍數 | 開始時設定的時限 |
| `startedAt` | ISO 時間 | 開始時間（等於「準備中 → 搶答中」切換紀錄的時間） |
| `endsAt` | ISO 時間 | 結束時間點 = `startedAt` + `limitSeconds` + 所有延長 |
| `extensions[]` | `{ at, addSeconds, by }` | 每次延長；`addSeconds` 為 30 的倍數 |

驗證：`endsAt - startedAt` 等於時限加上延長的總和，且不超過 3600 秒；延長紀錄依時間排序。
不限時的活動沒有 `timer`。延長也會遞增活動的 `revision`。

## TransitionBy

加入 `{ kind: 'system', reason: 'timer' }`：時間到由伺服器自動結束，切換時間 = `endsAt`（FR-013、FR-018）。

## 拒收原因

`RejectReason` 加入 `TIME_UP`：「搶答中」、有時限、伺服器收到時間 ≥ `endsAt`（排在 `SUBMISSION_CLOSED` 之後）。

## 排名結果的修改

- `RankingEntry`、老師矩陣的 `TeacherAnswerEntry`、004 的 `ResultEntry`：選填 `judgedWrong: true`，被判錯時才有；
  被判錯的提交 `success = false`、`finalPosition = null`、說明「老師判錯」。
- `RankingNote`：加入 `{ kind: 'judged-wrong' }`；`substitute` 加入選填 `judgedWrongGroupIds`，句子為「遞補：第 2 組被判錯」
  或「遞補：第 2 組被判錯；第 1 組已達上限」。
- `NoWinnerReason`：加入 `{ kind: 'excluded', judgedWrongGroupIds, skippedGroupIds, cap }`，句子為「所有送出的組都被判錯」
  或「送出的組都被判錯或已達上限：第 2 組被判錯；第 1 組已達上限 1 題」。
- 公開結果 `PublicQuestionResult.ranking[]`：選填 `judgedWrong: true`（學生頁與大螢幕顯示「判錯」標示，仍沒有答案）。

## 快照的修改

- 三種快照的公開資訊：選填 `timer: { endsAt, totalSeconds }`（有時限時才有；`totalSeconds` = 時限 + 延長）。頁面以 `serverTime` 計算時間差。
- 學生版版本號：再加上 `timer.extensions` 的筆數與判錯事件數；大螢幕版同樣加上這兩者（老師版本來就是 `revision + events.length`）。

## ExportStatus（004）

選填 `resultsChangedSinceExport: true`：有匯出紀錄，而且最後一筆判錯事件的時間晚於最後一次匯出（FR-010）。
