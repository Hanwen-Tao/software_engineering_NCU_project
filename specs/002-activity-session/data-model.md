# Data Model：002 活動與即時同步

> Phase 1 產出。實體與 spec 的 Key Entities、類別圖 `diagrams/002-session-class.puml` 一一對應。
> 型別以 zod schema 定義在 `shared/src/`，以下欄位名稱就是程式中的名稱。時間一律是伺服器時間，以 ISO 8601（UTC）保存
> （001 R-22），由注入的 `clock` 取得（約定 3）。

## 實體與類別圖對照

| spec 的實體 | 類別圖 | 程式型別 | 位置 | 保存在 |
|---|---|---|---|---|
| 活動 | 活動 Activity | `Activity` | `shared/src/activity.ts` | `data/activities/<id>.json` |
| 活動代碼 | 活動代碼 ActivityCode | `ActivityCode`（字串） | `shared/src/activity.ts`、`server/src/activities/activity-code.ts` | 活動檔案 |
| 回合 | 回合 Round | `Round` | `shared/src/activity.ts` | 活動檔案 |
| （回合中的題目） | 回合題目 RoundQuestion | `RoundQuestionView` | `shared/src/activity.ts` | 不保存，由題目集副本產生 |
| （建立時複製的題目集） | 題目集副本 QuestionSetCopy | `ActivityQuestionSet` | `shared/src/activity.ts` | 活動檔案 |
| 階段 | 階段 Phase | `Phase` | `shared/src/activity.ts` | 活動檔案 |
| 階段切換紀錄 | 階段切換紀錄 PhaseTransition | `PhaseTransition` | `shared/src/activity.ts` | 活動檔案 |
| 組別 | 組別 Group | `Group` | `shared/src/activity.ts` | 活動檔案 |
| 參與者（老師） | 老師 TeacherParticipant | `TeacherSession` | `server/src/teacher-auth/teacher-auth.ts` | 伺服器記憶體 |
| 參與者（學生） | 學生 StudentParticipant | `StudentIdentity`（分頁）、`socket.data` | `shared/src/realtime.ts`、`web/src/session/tab-storage.ts` | 分頁的 sessionStorage |
| 參與者（大螢幕） | 大螢幕 ScreenParticipant | `socket.data` | `server/src/realtime/activity-channel.ts` | 不保存 |
| 狀態快照 | 狀態快照 StateSnapshot 與三種角色版本 | `TeacherSnapshot`、`StudentSnapshot`、`ScreenSnapshot` | `shared/src/realtime.ts` | 不保存，每次產生 |
| （各組線上人數） | 老師版快照的「各組線上人數」 | `Presence` | `shared/src/realtime.ts` | 伺服器記憶體 |

## Phase（階段）

`'preparing' | 'running' | 'ended'`，畫面分別顯示「準備中」「搶答中」「已結束」。

```text
準備中 ──老師「開始」──► 搶答中 ──老師「結束」──► 已結束
                                   （006：時間到自動結束；E4-2 依 v0.7 延期，本次不實作）
```

| 從 \ 到 | 準備中 | 搶答中 | 已結束 |
|---|---|---|---|
| 準備中 | `PHASE_ALREADY_CURRENT` | ✓ | `PHASE_SKIPPED` |
| 搶答中 | `PHASE_BACKWARD` | `PHASE_ALREADY_CURRENT` | ✓ |
| 已結束 | `PHASE_BACKWARD` | `PHASE_BACKWARD`（「活動已結束，不能重新開始」） | `PHASE_ALREADY_CURRENT` |

只有老師可以發出切換（FR-020）；`teacher:change-phase` 的 `to` 只接受 `'running'`、`'ended'`，送出 `'preparing'`
同樣由上表回傳錯誤。

## Group（組別）

| 欄位 | 型別 | 驗證／說明 |
|---|---|---|
| `id` | string | `g1`～`g10`，依順序產生；建立後不變 |
| `order` | number | 1～10 |
| `name` | string | 去除前後空白後 1～20 字；同一活動內不重複（比較去除前後空白後的文字，FR-007） |

**組數**：2～10 組（FR-006、D6），由伺服器檢查。預設 4 組：「第 1 組」～「第 4 組」（畫面預先填入）。

## PhaseTransition（階段切換紀錄）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `from` | `Phase` | |
| `to` | `Phase` | |
| `at` | string | 伺服器時間（FR-023） |
| `by` | `{ kind: 'teacher', teacherSessionId: string }` | 由哪個老師頁面發出（spec Key Entities）；006 會加入 `{ kind: 'system', reason: 'timer' }` |

一個活動最多兩筆（開始、結束）；003 以「開始」的 `at` 為搶答開始時間，004、006 以「結束」的 `at` 為結束時間。

## ActivityQuestionSet（題目集副本）

建立活動時從 001 的 `QuestionSet` 複製（spec 假設：之後題目集被修改或刪除都不影響活動）。

| 欄位 | 型別 | 說明 |
|---|---|---|
| `id` | string | 原題目集編號，只供查閱 |
| `name` | string | 題目集名稱 |
| `importedAt` | string | 題目集的匯入時間 |
| `source` | `SourceInfo` | 001 的來源資訊（004 匯出時重新讀表使用） |
| `layout` | `HeaderLayout` | 001 的表頭定位 |
| `questions` | `Question[]` | 001 的題目（含題號格、小題、作答格、原值），順序與題目集相同 |

## Round（回合）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `id` | string | `r1` |
| `order` | number | 1 |
| `questionNumbers` | number[] | 本回合包含的題號，依題目集順序；本次為全部題目（D1、FR-008） |

以「回合」組織題目是擴充點（D11、憲章原則七）：活動的 `rounds` 是陣列，本次只有一個元素。

`RoundQuestionView`（快照中的回合題目，不保存）：`number`、`type`（`'single' | 'group'`）、`subQuestionCount`；
老師版另外有 `description`（題目敘述）。作答格資訊留在題目集副本，供 004 使用，不送到畫面。

## Activity（活動，保存的檔案）

`<DATA_DIR>/activities/<id>.json`。E4-4 `.xlsx` 備援依共同需求基準 v0.7 延期：不再複製原始檔，`sourceFile` 一律為 `null`（欄位保留給舊資料）。

| 欄位 | 型別 | 說明 |
|---|---|---|
| `schemaVersion` | `1` | 檔案格式版本 |
| `id` | string | UUID |
| `code` | string | 6 個字元的活動代碼，大寫，所有活動中不重複（FR-009、research R-07） |
| `name` | string | 去除前後空白後 1～100 字；預設為題目集名稱（FR-005） |
| `createdAt` | string | 伺服器時間 |
| `revision` | number | 正整數，建立時為 1，每次保存遞增；重新啟動後延續（research R-04） |
| `phase` | `Phase` | 目前階段；建立時為 `'preparing'`（FR-010） |
| `transitions` | `PhaseTransition[]` | 依時間排序 |
| `groups` | `Group[]` | 2～10 個，依 `order` 排序 |
| `rounds` | `Round[]` | 本次 1 個 |
| `questionSet` | `ActivityQuestionSet` | 題目集副本 |
| `sourceFile` | string \| null | 原始 .xlsx 副本的檔名；來源是 Google 試算表，或原始檔已不存在時為 `null`（research R-08） |

**驗證規則**：讀檔時以 zod 驗證；`phase` 必須等於最後一筆切換紀錄的 `to`（沒有紀錄時為 `'preparing'`）；
`rounds[].questionNumbers` 都必須存在於 `questionSet.questions`；組別編號與組名不重複。驗證失敗的檔案略過並記錄 log。

範例（節錄）：

```json
{
  "schemaVersion": 1,
  "id": "7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d",
  "code": "K7M2QX",
  "name": "計算機概論學習單",
  "createdAt": "2026-11-03T06:00:00.000Z",
  "revision": 2,
  "phase": "running",
  "transitions": [
    { "from": "preparing", "to": "running", "at": "2026-11-03T06:05:12.345Z", "by": { "kind": "teacher", "teacherSessionId": "b3c4…" } }
  ],
  "groups": [
    { "id": "g1", "order": 1, "name": "第 1 組" },
    { "id": "g2", "order": 2, "name": "第 2 組" }
  ],
  "rounds": [{ "id": "r1", "order": 1, "questionNumbers": [1, 2, 3, 4] }],
  "questionSet": { "id": "0f6c1d2e-…", "name": "T2-group - 學習單", "importedAt": "…", "source": { "kind": "xlsx", "…": "…" }, "layout": { "…": "…" }, "questions": [] },
  "sourceFile": null
}
```

`ActivitySummary`（活動清單用，FR-011）：`id`、`name`、`code`、`phase`、`createdAt`、`groupCount`、`questionCount`。
清單依 `createdAt` 由新到舊排序。

## TeacherSession（老師憑證，伺服器記憶體）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `token` | string | 32 個隨機位元組的 base64url；只回傳給通過 PIN 的分頁一次 |
| `sessionId` | string | UUID；寫進切換紀錄的 `by.teacherSessionId`，不是憑證本身 |
| `createdAt` | string | |

伺服器重新啟動後全部失效（research R-01）。老師 PIN 本身只存在設定（`TEACHER_PIN` 或啟動時產生），不保存到任何檔案。

## StudentIdentity（學生身分，分頁的 sessionStorage）

鍵 `buzzer.student`，內容：

| 欄位 | 型別 | 說明 |
|---|---|---|
| `code` | string | 活動代碼（正規化後） |
| `activityId` | string | 活動編號，用來確認重新加入的是同一個活動 |
| `groupId` | string | 組別編號 |
| `participantId` | string | 分頁代碼：16 個隨機位元組的十六進位字串（research R-02） |

老師憑證存在同一個 sessionStorage 的 `buzzer.teacherToken`。伺服器端只在連線上記錄角色、活動、組別與分頁代碼
（`socket.data`），不保存到檔案。

## Presence（各組線上人數，伺服器記憶體）

`{ activityId, online: Record<組別編號, number> }`：每一組目前在房間內的學生連線數（FR-016），由
`student:join`、`student:leave` 與斷線事件更新，變動時以 `teacher:presence` 送給老師房間。重新啟動後從 0 開始，
隨學生頁面重新連線恢復。

## 狀態快照

三種快照都含 `revision` 與 `serverTime`（產生快照時的伺服器時間）。用戶端收到 `revision` 比目前小的快照就忽略。

**公開資訊**（三種角色都有）：

| 欄位 | 說明 |
|---|---|
| `activityId`、`code`、`name`、`phase` | |
| `groups` | `{ id, order, name }[]` |
| `round` | `{ id, questions: { number, type, subQuestionCount }[] }` |

| 快照 | 在公開資訊之外 | 送往 |
|---|---|---|
| `TeacherSnapshot` | `createdAt`、`transitions`、`questionSetName`、`round.questions[].description`、`presence` | 老師房間 |
| `StudentSnapshot` | `myGroup: { id, name }`（003 起加入本組的作答狀態） | 該組的房間 |
| `ScreenSnapshot` | 無（003 加入「已送出組數」，004 加入結果，006 加入倒數） | 大螢幕房間 |

學生版與大螢幕版以 `z.strictObject` 定義，不允許多出的欄位（research R-05）。學生版**不含**其他組別的任何資料，
也不含題目敘述（D8 的顯示切換由 003 加入）。

## 與其他子功能的關係

| 子功能 | 使用方式 |
|---|---|
| 001 匯入 | 讀取 `QuestionSetRepository.list()`、`get(id)`、`getSourceFile(id)`；建立活動時複製；老師 PIN 保護 001 的 API 與頁面 |
| 003 搶答 | 以 `phase === 'running'` 判斷是否收件；在 `KeyedSerialQueue` 內處理作答；在 `StudentSnapshot.myGroup` 與 `TeacherSnapshot` 加入作答資料；呼叫廣播器 |
| 004 結果 | 以 `phase === 'ended'` 產生結果；使用 `questionSet`（題目、作答格、來源）與 `sourceFile`；在快照加入結果 |
| 005 公平 | 在活動加入排名規則設定（準備中才能修改） |
| 006 判錯與倒數 | 以 `transitions` 的開始時間與 `serverTime` 計算倒數；以 `by: { kind: 'system' }` 自動結束 |
