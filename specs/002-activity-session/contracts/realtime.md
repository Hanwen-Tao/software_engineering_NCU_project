# Contract：002 的即時事件（Socket.IO）

> 老師、學生、大螢幕頁面與伺服器之間的即時通道（research R-03～R-05、R-09）。事件名稱與內容的 zod schema 定義在
> `shared/src/realtime.ts`（`ClientToServerEvents`、`ServerToClientEvents`，001 已建立空介面），伺服器與畫面共用。
> 快照欄位見 [data-model.md](../data-model.md#狀態快照)，錯誤代碼見 [http-api.md](./http-api.md#新增的錯誤代碼)。

## 連線

- 路徑 `/socket.io`，與 HTTP 同一個連接埠（001 R-19）；開發時由 Vite 代理。
- 老師頁面在握手時帶 `auth: { teacherToken }`；伺服器驗證後在 `socket.data.teacher` 記下老師頁面編號，
  無效時不拒絕連線，但之後的老師事件都回覆 `TEACHER_AUTH_REQUIRED`。學生與大螢幕頁面不帶 `auth`。
- 用戶端設定：`reconnectionDelay: 500`、`reconnectionDelayMax: 1500`、`randomizationFactor: 0.3`；
  伺服器設定：`pingInterval: 10000`、`pingTimeout: 5000`（research R-09）。
- **每次** `connect`（第一次連線、重新連線、伺服器重新啟動後）用戶端都重新送出自己角色的加入事件；
  伺服器在斷線時自動把連線移出所有房間。

## 房間

| 房間 | 成員 | 收到的事件 |
|---|---|---|
| `a:<activityId>:teacher` | 這個活動的老師頁面 | `teacher:snapshot`、`teacher:presence` |
| `a:<activityId>:g:<groupId>` | 這一組的學生頁面 | 這一組的 `student:snapshot` |
| `a:<activityId>:screen` | 這個活動的大螢幕頁面 | `screen:snapshot` |

一條連線同時只屬於一個活動、一種角色；送出新的加入事件時，伺服器先讓它離開原本的房間。沒有包含所有學生的房間
（research R-05）。

## 回覆格式（ack）

用戶端送出的每個事件都帶回覆函式。回覆為：

```text
成功：{ ok: true, ...（依事件而定） }
失敗：{ ok: false, error: { code, message, hint, details? } }
```

內容不符合 schema 時回覆 `VALIDATION_ERROR`；沒有附回覆函式的事件直接忽略，不改變任何狀態。

## 用戶端 → 伺服器

### `teacher:watch`

老師控制頁開啟或重新連線時送出，加入老師房間並取得完整狀態。

- 內容：`{ activityId: string }`
- 成功：`{ ok: true, snapshot: TeacherSnapshot }`；伺服器隨後送一次 `teacher:presence`。
- 失敗：`TEACHER_AUTH_REQUIRED`、`ACTIVITY_NOT_FOUND`。

### `teacher:change-phase`

老師按「開始」或「結束」並確認後送出（FR-020、FR-021）。

- 內容：`{ activityId: string, to: 'running' | 'ended' }`
- 處理（在該活動的 `KeyedSerialQueue` 內）：確認是老師 → `checkTransition(目前階段, to)` → 保存（含伺服器時間與
  `teacherSessionId`）→ 更新記憶體 → 廣播三種快照。
- 成功：`{ ok: true, snapshot: TeacherSnapshot }`（和廣播的內容相同）。
- 失敗：`NOT_TEACHER`（學生或大螢幕的連線）、`TEACHER_AUTH_REQUIRED`、`ACTIVITY_NOT_FOUND`、
  `PHASE_ALREADY_CURRENT`、`PHASE_SKIPPED`、`PHASE_BACKWARD`、`INTERNAL_ERROR`（保存失敗；階段不變）。
  失敗時不廣播，所有頁面的階段不變。

### `student:join`

學生選好組別時，以及之後每次連線時送出（research R-02）。

- 內容：`{ code: string, groupId: string, participantId: string }`；`code` 由伺服器正規化（R-07）；
  `participantId` 為 32 個十六進位字元。
- 成功：`{ ok: true, activityId, group: { id, name }, snapshot: StudentSnapshot }`；連線加入該組房間，
  老師房間收到更新後的 `teacher:presence`。
- 失敗：`ACTIVITY_CODE_NOT_FOUND`、`GROUP_NOT_FOUND`（前端清掉分頁中的身分，回到輸入代碼的畫面）。
- 任何階段都可以加入；已結束的活動直接顯示結果畫面（spec 假設）。

### `student:leave`

學生按「離開活動」（FR-015）。

- 內容：`{}`
- 成功：`{ ok: true }`；連線離開房間，老師房間收到更新後的 `teacher:presence`。前端清掉分頁中的身分。

### `screen:watch`

大螢幕輸入代碼或重新連線時送出（FR-029）。

- 內容：`{ code: string }`
- 成功：`{ ok: true, snapshot: ScreenSnapshot }`
- 失敗：`ACTIVITY_CODE_NOT_FOUND`。

### 其他

伺服器對 002 沒有定義的事件不做任何處理。學生與大螢幕的連線沒有任何可以改變活動狀態的事件；
即使送出 `teacher:change-phase`，也只會收到 `NOT_TEACHER`（SC-004）。

## 伺服器 → 用戶端

| 事件 | 內容 | 何時送出 |
|---|---|---|
| `teacher:snapshot` | `TeacherSnapshot` | 階段切換後；003 起每次作答被接受後 |
| `student:snapshot` | 該組的 `StudentSnapshot` | 同上，每組各產生一次，只送到該組的房間 |
| `screen:snapshot` | `ScreenSnapshot` | 同上 |
| `teacher:presence` | `{ activityId, online: Record<groupId, number> }` | 學生加入、離開、斷線時；老師 `teacher:watch` 成功後 |

用戶端規則：

- 收到快照時，`revision` 比目前保存的小就忽略，否則整份取代（research R-04）。換到另一個活動（例如學生離開後加入
  別的活動）時，先清掉目前保存的快照與版本號。
- 加入事件的回覆也帶快照，套用同一條規則。
- `connect_error` 或 `disconnect` 時顯示「連線中斷，正在重新連線」（FR-026）；重新連線並收到快照後隱藏。

## 廣播器（伺服器內部）

`ActivityBroadcaster.broadcast(activity)`：以 data-model 的三個快照函式產生老師版 1 份、每組學生版各 1 份、
大螢幕版 1 份，分別送到對應房間。所有改變活動狀態的服務（002 的階段切換；003～006 的作答、判定、倒數）都在保存成功後
呼叫它，不直接對房間送出資料。

## 測試對照

| 規則 | 測試 |
|---|---|
| 1 秒內同步（SC-001、SC-002） | `server/tests/integration/realtime-sync.test.ts`、`realtime-scale.test.ts` |
| 學生與大螢幕不能切換（SC-004） | `realtime-auth.test.ts` |
| 學生只收到自己組別的資料（SC-005） | `realtime-filtering.test.ts`（記錄每個學生連線收到的全部內容） |
| 重新連線與重新啟動（SC-007、SC-008） | `realtime-reconnect.test.ts`、`restart-recovery.test.ts` |
| 兩個老師同時開始只有一次生效 | `realtime-sync.test.ts` |
