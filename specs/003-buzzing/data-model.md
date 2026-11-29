# Data Model：003 搶答作答與判定

> Phase 1 產出。實體與 spec 的 Key Entities、類別圖 `diagrams/003-buzz-class.puml` 一一對應。
> 型別以 zod schema 定義在 `shared/src/`，以下欄位名稱就是程式中的名稱。時間一律是伺服器時間（ISO 8601、UTC），
> 由注入的 `clock` 取得（約定 3）。沿用 002 的 [data-model](../002-activity-session/data-model.md)，這裡只寫新增與修改的部分。

## 實體與類別圖對照

| spec 的實體 | 類別圖 | 程式型別 | 位置 | 保存在 |
|---|---|---|---|---|
| 提交 | 提交 Submission、小題答案 SubAnswer | `SubmissionEvent`、`SubmittedAnswer` | `shared/src/buzzing.ts` | 事件紀錄檔的一行 |
| 事件紀錄 | 事件紀錄 EventLog | `ActivityEvent[]` | `shared/src/buzzing.ts`；讀寫在 `server/src/storage/jsonl-file.ts` 與 `server/src/activities/json-file-activity-repository.ts` | `<DATA_DIR>/activities/<id>.events.jsonl` |
| 序號 | 提交的「序號」 | `SubmissionEvent.seq` | 同上 | 事件紀錄 |
| （提交結果） | 提交結果 SubmissionOutcome | `SubmissionOutcome`、`RejectReason` | `shared/src/buzzing.ts` | 事件紀錄 |
| 作答狀態 | 作答狀態 GroupAnswerState | `MyAnswer`（學生）、`TeacherAnswerEntry`（老師） | `shared/src/realtime.ts`；由 `server/src/buzzing/answer-views.ts` 產生 | 不保存，由事件紀錄產生 |
| 排名規則 | 排名規則 RankingRule、純速度規則 SpeedRule | `RankingRule`、`speedRule` | `server/src/buzzing/ranking/` | 不保存（本次固定為純速度） |
| 判定結果 | 判定結果 JudgeResult、題目判定 QuestionResult | `QuestionRanking[]` | `server/src/buzzing/ranking/ranking-rule.ts` | 不保存，每次重算 |
| 答案正規化規則 | 答案正規化 AnswerNormalizer | `normalizeAnswer`、`countAnswerCharacters`、`checkAnswers` | `shared/src/answers.ts` | — |
| 題目敘述顯示設定 | 活動的「顯示題目敘述」 | `QuestionTextToggle[]`（`Activity.questionTextToggles`） | `shared/src/activity.ts` | 活動檔 |

## SubmittedAnswer（小題答案）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `raw` | string | 學生送出時的原文（FR-016、FR-023），最多 1,000 個 UTF-16 字元（research R-02 的格式限制） |
| `normalized` | string | `normalizeAnswer(raw)`：只去掉前後的空白字元（FR-023） |

單題 1 個；題組依小題順序每個小題 1 個。答案數量和小題數不同的提交（被拒收）仍依送出的內容保存。

## SubmissionOutcome（提交結果）

```text
{ kind: 'accepted' }
{ kind: 'rejected', reason: RejectReason }
```

| `RejectReason` | 何時 | 學生看到的訊息（伺服器 `messages.ts`） | 對應 |
|---|---|---|---|
| `SUBMISSION_NOT_OPEN` | 活動在「準備中」 | 搶答還沒開始。 | FR-005 |
| `SUBMISSION_CLOSED` | 活動已「已結束」 | 搶答已結束，不能再送出。 | FR-005、SC-006 |
| `QUESTION_NOT_IN_ROUND` | 題號不在本回合 | 這一題不在本次搶答中。 | FR-011 |
| `ALREADY_SUBMITTED` | 本組這題已有被接受的提交 | 本組已送出，答案如下。（附上本組被接受的答案） | FR-008、FR-009 |
| `ANSWER_COUNT_MISMATCH` | 答案數量和小題數不同 | 答案的數量和小題數不一致，請重新整理頁面後再送出。 | FR-003 |
| `ANSWER_EMPTY` | 單題的答案只有空白 | 答案不能空白。 | FR-006 |
| `GROUP_INCOMPLETE` | 題組有小題只有空白 | （2）還沒填。全部小題都填好才能送出。（列出全部沒填的小題） | FR-007、E1 |
| `ANSWER_TOO_LONG` | 正規化後超過 200 字 | （1）目前 230 字，最多 200 字。（列出每個超過的小題） | FR-006 |

判斷順序依上表由上往下，第一個符合的就是原因（research R-02）。被拒收的提交也有序號、也寫進事件紀錄（FR-012、FR-016）。

## SubmissionEvent（提交，事件紀錄的一行）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `kind` | `'submission'` | 事件種類；006 會加入判錯事件，共用序號 |
| `seq` | number | 活動內的序號，從 1 開始、連續、不重複（FR-012） |
| `receivedAt` | string | 伺服器收到時間（收到事件、進入佇列前取得；research R-03） |
| `submissionId` | string | 分頁產生的提交編號，32 個十六進位字元，用來辨識網路重送（FR-010、research R-05） |
| `groupId` | string | 送出的頁面所屬的組別（取自連線的加入資料，不由送出內容指定） |
| `participantId` | string | 送出的頁面（002 的分頁代碼） |
| `questionNumber` | number | 題號 |
| `answers` | `SubmittedAnswer[]` | 1～50 個 |
| `outcome` | `SubmissionOutcome` | 接受，或拒收與原因 |

範例（事件紀錄檔的兩行，實際檔案一行一筆、沒有換行縮排）：

```json
{"kind":"submission","seq":41,"receivedAt":"2026-11-03T06:07:01.120Z","submissionId":"5f0c…","groupId":"g2","participantId":"9a1b…","questionNumber":1,"answers":[{"raw":" CPU","normalized":"CPU"},{"raw":"作業系統","normalized":"作業系統"}],"outcome":{"kind":"accepted"}}
{"kind":"submission","seq":43,"receivedAt":"2026-11-03T06:07:02.004Z","submissionId":"7c3d…","groupId":"g1","participantId":"2e4f…","questionNumber":1,"answers":[{"raw":"GPU","normalized":"GPU"},{"raw":"OS","normalized":"OS"}],"outcome":{"kind":"rejected","reason":"ALREADY_SUBMITTED"}}
```

## 事件紀錄（EventLog）

- `ActivityEvent` 目前只有 `SubmissionEvent` 一種（以 `kind` 區分的 discriminated union），006 加入判錯事件。
- 保存：`<DATA_DIR>/activities/<活動編號>.events.jsonl`，每行一筆、以 `\n` 結尾，依 `seq` 由小到大；只以附加模式寫入，
  每筆寫入後 sync（research R-04）。活動剛建立時沒有這個檔案（等於沒有事件）。
- **驗證規則**（讀回時與附加前）：每行符合 `ActivityEventSchema`；`seq` 從 1 開始連續；`groupId` 存在於活動的組別；
  `submissionId` 在活動內不重複。讀回時最後一行不完整就截掉，中間有無效的行就略過整個活動（research R-11）。
- **只增不改**：寫入事件只有 `ActivityRepository.appendEvent()` 一個入口，它只附加；`ActivityService.transact()`
  在附加前確認新事件的 `seq` 是上一筆 + 1。
- **衍生資料**（不保存，需要時從事件紀錄計算；事件數在千筆以內，線性掃描即可）：
  - 某組某題被接受的提交：該組該題 `outcome.kind === 'accepted'` 的那一筆（最多一筆，FR-008）。
  - 提交編號是否出現過（重送辨識）。
  - 每題的順位與成功組（排名規則）。

## QuestionTextToggle（題目敘述的切換紀錄，保存在活動檔）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `show` | boolean | 切換後是否顯示 |
| `at` | string | 伺服器時間 |
| `by` | `TransitionBy` | 發出的老師頁面（與 002 的階段切換紀錄相同） |

目前的設定 = 最後一筆的 `show`，沒有紀錄時為 `false`（FR-002）。與目前相同的要求不寫紀錄，所以 `show` 依序是
`true, false, true, …`；只能在「準備中」與「搶答中」切換。

## Activity（活動檔，修改）

| 欄位 | 修改 |
|---|---|
| `schemaVersion` | `1` → `2`。讀到 1 版的檔案時補上 `questionTextToggles: []` 並視為 2 版，下一次保存時寫成 2 版 |
| `questionTextToggles` | 新增，`QuestionTextToggle[]`，依時間排序 |
| `revision` | 意義不變：活動檔每保存一次遞增（階段切換、題目敘述切換）。提交寫在事件紀錄，不改變 `revision` |

**驗證規則**（加在 002 的規則之後）：`questionTextToggles` 依時間排序，`show` 從 `true` 開始交替。

## 記憶體中的活動狀態（伺服器）

`ActivityService` 為每個活動保存 `ActivityState = { activity: Activity; events: readonly ActivityEvent[] }`。
`transact(activityId, decide)` 讓 `decide(state)` 回傳 `{ change, result }`，`change` 為：

| 欄位 | 說明 |
|---|---|
| `activity?` | 新版本的活動（以 `ActivitySchema` 驗證後保存活動檔） |
| `event?` | 要附加的一筆事件（驗證後附加到事件紀錄） |
| `broadcast` | `null`（不廣播）、`'everyone'`、`{ teacherAndGroup: groupId }` |

`change` 為 `null` 時什麼都不寫。一次只會有 `activity` 或 `event` 其中一個（每個操作只寫一個檔案，research R-04）。

`transact` 回傳 `{ result, state, broadcast }`：`decide` 的結果、處理完之後的狀態，以及廣播器回傳的老師版快照（沒有廣播時為 `null`）。
伺服器自己組成的活動或事件不符合 schema 時視為程式錯誤，回覆 `INTERNAL_ERROR`，什麼都不寫。

## RankingRule（排名規則）

```text
RankingInput   = { events: readonly ActivityEvent[]; questionNumbers: number[]; groups: Group[] }
RankingEntry   = { groupId: string; seq: number; position: number }       // position 從 1 起
QuestionRanking = { questionNumber: number; entries: RankingEntry[]; winner: { groupId: string; seq: number } | null }
RankingRule    = { id: 'speed'; rank(input: RankingInput): QuestionRanking[] }
```

- 輸出依 `questionNumbers` 的順序，每題一筆；`entries` 是該題被接受的提交依 `seq` 由小到大。
- **純速度規則**：`winner` = `entries[0]`；沒有被接受的提交時 `entries` 為空、`winner` 為 `null`（FR-013）。
- 純函式：不讀時間、不讀檔、不修改輸入；同一個輸入永遠得到同一個輸出（FR-015）。
- 005 加入 `'cap'` 規則（`id` 改為 union），可在 `QuestionRanking` 加入跳過的組與原因。

## 快照的修改（`shared/src/realtime.ts`）

### 回合題目（三種角色共用）

`RoundQuestionView` 加入 `subQuestionLabels: (string | null)[]`：長度等於 `subQuestionCount`，依小題順序，
值為 001 擷取的小題標籤（例如「（1）」），沒有標籤時為 `null`（畫面顯示「第 n 小題」）。小題標籤是公開資訊，不是答案。

### 老師版 `TeacherSnapshot`

| 新增欄位 | 型別 | 說明 |
|---|---|---|
| `showQuestionText` | boolean | 目前的開關（老師頁一律顯示題目敘述） |
| `answers` | `TeacherQuestionAnswers[]` | 依回合題目順序，每題一筆 |

`TeacherQuestionAnswers`：`{ questionNumber, winnerGroupId: string | null, entries: TeacherAnswerEntry[] }`；
`TeacherAnswerEntry`：`{ groupId, position, seq, answers: string[]（正規化後）, submittedAt }`，依 `position` 排序。
沒有出現在 `entries` 的組別就是還沒送出（FR-019）。

### 學生版 `StudentSnapshot`（仍是 strict schema）

| 新增欄位 | 型別 | 說明 |
|---|---|---|
| `myAnswers` | `MyAnswer[]` | **只有本組**被接受的提交，依回合題目順序 |
| `showQuestionText` | boolean | 目前的開關 |
| `questionTexts` | `QuestionText[]` \| `null` | 開關關閉時為 `null`；開啟時每題一筆 |

`MyAnswer`：`{ questionNumber, answers: string[]（正規化後）, submittedAt }`，**沒有**序號、順位、成功與否（FR-020）。
`QuestionText`：`{ number, description: string | null, subQuestions: (string | null)[] }`（題組的各小題敘述；
001 沒有擷取到的為 `null`；001 的題目敘述是字串，沒有擷取到時為空字串，這裡轉成 `null`）。

### 大螢幕版 `ScreenSnapshot`

不變（FR-021）。只多了回合題目的 `subQuestionLabels`。

### 版本號（`revision`，research R-08）

| 角色 | 計算方式 | 什麼時候遞增 |
|---|---|---|
| 老師 | `activity.revision + events.length` | 階段切換、題目敘述切換、任何一筆提交（含拒收） |
| 學生（第 g 組） | `1 + transitions.length + questionTextToggles.length + 第 g 組被接受的提交數` | 只有這一組看得到的變化 |
| 大螢幕 | `1 + transitions.length` | 階段切換（004 加入已送出組數時調整） |

沒有提交與題目敘述切換時，三者都等於 002 的 `activity.revision`。

## 即時事件的內容（`shared/src/buzzing.ts`）

| 型別 | 欄位 |
|---|---|
| `SubmitAnswerRequest` | `questionNumber`（正整數）、`answers`（1～50 個字串，各最多 1,000 個 UTF-16 字元）、`submissionId`（32 個十六進位字元） |
| `SubmitAnswerResult`（成功的回覆） | `answer: MyAnswer` |
| `SetQuestionTextRequest` | `activityId`、`show`（boolean） |

錯誤代碼與事件的完整說明見 [contracts/realtime.md](./contracts/realtime.md)。

## 與其他子功能的關係

| 子功能 | 使用方式 |
|---|---|
| 002 活動 | 沿用活動、組別、回合、階段、依序佇列、快照與廣播器；003 新增 `transact()`、事件紀錄與依角色的版本號（research R-14） |
| 004 結果與匯出 | 結束後以「事件紀錄 + 排名規則」得到每題成功組與答案（`normalized`）；CSV 列出事件紀錄；大螢幕的已送出組數由事件紀錄計算 |
| 005 公平 | 新增排名規則並在 `rankingRuleFor` 選擇；不修改提交與判定流程 |
| 006 判錯與倒數 | 判錯寫成事件紀錄的新種類（共用序號）；排名規則讀到判錯事件後遞補 |
