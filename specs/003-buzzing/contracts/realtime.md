# Contract：003 的即時事件（Socket.IO）

> 作答、題目敘述開關與快照的變化（research R-02～R-09）。沿用 002 的 [contracts/realtime.md](../../002-activity-session/contracts/realtime.md)：
> 連線、房間、回覆格式、用戶端的版本號規則都不變，這裡只寫新增與修改的部分。事件內容的 zod schema 定義在
> `shared/src/buzzing.ts`，快照在 `shared/src/realtime.ts`，欄位見 [data-model.md](../data-model.md)。
> 003 沒有新增 HTTP API。

## 用戶端 → 伺服器

### `student:submit`

學生在作答卡片按「送出」時送出（FR-003～FR-011）。只有以 `student:join` 加入某一組的連線可以送出；
答案算在連線加入的組別與活動，內容裡沒有活動或組別。

- 內容：`{ questionNumber: number, answers: string[], submissionId: string }`
  - `answers` 依小題順序，單題 1 個；1～50 個，各最多 1,000 個 UTF-16 字元。
  - `submissionId` 為 32 個十六進位字元，按「送出」時產生，沒收到回覆而重試時沿用（research R-05）。
- 處理：見 research R-02。schema 與角色檢查在佇列外；其餘在該活動的佇列內，與 `teacher:change-phase` 依收到的順序處理。
- 成功：`{ ok: true, answer: MyAnswer }`（本組這題的作答狀態，與廣播給本組的快照中的內容相同，沒有序號與順位）。
  被接受後，老師房間與本組房間收到新的快照（見下方「廣播」）。
- 失敗：

| `code` | 情況 | `details` | 寫進事件紀錄 |
|---|---|---|---|
| `VALIDATION_ERROR` | 內容不符合 schema | zod 的錯誤摘要 | 否 |
| `NOT_STUDENT` | 老師頁面、大螢幕或還沒加入任何組的連線 | — | 否 |
| `SUBMISSION_NOT_OPEN` | 活動在「準備中」 | — | 是 |
| `SUBMISSION_CLOSED` | 活動「已結束」 | — | 是 |
| `QUESTION_NOT_IN_ROUND` | 題號不在本回合 | `{ questionNumber }` | 是 |
| `ALREADY_SUBMITTED` | 本組這題已經有被接受的提交 | `{ answer: MyAnswer }`（本組被接受的答案） | 是 |
| `ANSWER_COUNT_MISMATCH` | 答案數量和小題數不同 | `{ expected, actual }` | 是 |
| `ANSWER_EMPTY` | 單題的答案只有空白字元 | — | 是 |
| `GROUP_INCOMPLETE` | 題組有小題只有空白字元 | `{ missing: string[] }`（小題標籤，沒有標籤時為「第 n 小題」） | 是 |
| `ANSWER_TOO_LONG` | 正規化後超過 200 字 | `{ max: 200, tooLong: { label: string \| null, length: number }[] }`（題組為小題標籤，沒有標籤時為「第 n 小題」；單題為 `null`） | 是 |
| `INTERNAL_ERROR` | 保存失敗 | — | 否（記憶體與檔案都不變） |

- 重送：`submissionId` 已出現過時，不論內容為何，回覆與第一次相同的結果（接受或同一個錯誤），不給新序號、不寫紀錄、不廣播
  （FR-010）。編號已被**其他組**使用時（編號是 16 個隨機位元組，正常情況不會發生）回覆 `VALIDATION_ERROR`
  （「這次送出的編號重複。」），不回覆別組的答案、不寫紀錄（R9）。
- 拒收時不廣播，任何頁面看到的內容都不變。

### `teacher:set-question-text`

老師控制頁的「顯示題目敘述」開關（FR-002、D8）。

- 內容：`{ activityId: string, show: boolean }`
- 處理（在該活動的佇列內）：確認是老師連線（同 002 的 `teacher:change-phase`）→ 活動不是「已結束」→ 與目前的設定不同時
  加入一筆切換紀錄、保存活動檔 → 廣播給所有人。與目前相同時不寫紀錄、不廣播，直接回覆成功。
- 成功：`{ ok: true, snapshot: TeacherSnapshot }`
- 失敗：`NOT_TEACHER`、`TEACHER_AUTH_REQUIRED`、`ACTIVITY_NOT_FOUND`、`ACTIVITY_ENDED`（「活動已結束，不能再切換」）、
  `INTERNAL_ERROR`。

### 002 的事件

`student:join` 的回覆快照包含本組已送出的題目（FR-022）；`teacher:watch` 的回覆快照包含完整矩陣。其餘不變。

## 伺服器 → 用戶端

事件名稱不變，快照內容依 data-model「快照的修改」擴充。

### 廣播

| 觸發 | 老師房間 | 該組房間 | 其他組房間 | 大螢幕房間 |
|---|---|---|---|---|
| 階段切換（002） | ✓ | ✓ | ✓ | ✓ |
| 題目敘述切換 | ✓ | ✓ | ✓ | ✓ |
| 提交被接受 | ✓ | ✓（送出的那一組） | **不送** | **不送** |
| 提交被拒收、重送 | — | — | — | — |

「不送」是 R9 的要求：別組送出時，其他組與大螢幕收不到任何訊息，連「有人送出了」都不知道（US4 情境 1、research R-08）。

### 版本號

各角色的 `revision` 依 data-model「版本號」計算：學生版只隨本組看得到的變化遞增，不透露別組的作答次數。
用戶端規則同 002（比目前小就忽略）；學生換組時先清掉目前的快照與版本號。

## 新增的錯誤代碼

加入 `shared/src/api/errors.ts`。全部只出現在 Socket.IO 回覆，HTTP 狀態只用於統一分類（同 002 的 `PHASE_*`）。
每個錯誤都有繁體中文的 `message` 與 `hint`（憲章原則八），文字放在 `server/src/buzzing/messages.ts`。

| `code` | HTTP | `message` | `hint` |
|---|---|---|---|
| `NOT_STUDENT` | 403 | 只有學生頁面可以送出答案。 | 請從首頁選「學生」，輸入活動代碼並選擇組別。 |
| `SUBMISSION_NOT_OPEN` | 409 | 搶答還沒開始。 | 請等老師按「開始」後再送出。 |
| `SUBMISSION_CLOSED` | 409 | 搶答已結束，不能再送出。 | 結果會由老師公布。 |
| `QUESTION_NOT_IN_ROUND` | 404 | 這一題不在本次搶答中。 | 請重新整理頁面，從列出的題目中作答。 |
| `ALREADY_SUBMITTED` | 409 | 本組已送出，答案如下。 | 送出後不能修改，可以繼續作答其他題目。 |
| `ANSWER_COUNT_MISMATCH` | 422 | 答案的數量和小題數不一致。 | 請重新整理頁面後再送出。 |
| `ANSWER_EMPTY` | 422 | 答案不能空白。 | 請輸入答案後再送出。 |
| `GROUP_INCOMPLETE` | 422 | （依 `missing`）例如「（2）還沒填。」 | 全部小題都填好才能一起送出。 |
| `ANSWER_TOO_LONG` | 422 | （依 `tooLong`）例如「（1）目前 230 字，最多 200 字。」 | 請縮短答案後再送出。 |
| `ACTIVITY_ENDED` | 409 | 活動已結束，不能再切換。 | — |

畫面在送出前就用 `shared/src/answers.ts` 的同一份規則檢查空白、沒填的小題與字數，並停用「送出」；
伺服器的檢查是最後一道（憲章原則三）。

## 測試對照

| 規則 | 測試 |
|---|---|
| 接受、每種拒收、同組 1 秒內同步、重送只算一次、非學生被拒（FR-005～FR-011、FR-018） | `server/tests/integration/buzzing-submit.test.ts` |
| 先後只看序號、同組同時送出只接受一筆、結束邊界（SC-001、SC-004、SC-006） | `buzzing-order.test.ts` |
| 學生只收到本組資料、別組送出時收不到訊息（SC-002） | `buzzing-visibility.test.ts` |
| 10 組 50 頁 1 秒內（SC-003） | `buzzing-scale.test.ts` |
| 重新啟動後結果相同（SC-007） | `buzzing-restart.test.ts` |
| 題目敘述開關（FR-002） | `buzzing-question-text.test.ts` |
