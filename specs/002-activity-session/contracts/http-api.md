# Contract：002 的 HTTP API

> 002 新增的 HTTP 介面，延續 [001 的老師端 API](../../001-guided-notes-import/contracts/teacher-api.md) 的共通規則：
> 請求與回應都是 JSON，錯誤一律為 `{ "error": { "code", "message", "hint", "details" } }`，`message` 說明發生什麼事、
> `hint` 說明下一步（憲章原則八）。型別與 zod schema 定義在 `shared/src/api/teacher-session.ts`、
> `shared/src/api/activities.ts`，欄位說明見 [data-model.md](../data-model.md)。即時事件見 [realtime.md](./realtime.md)。

## 老師驗證（適用 `/api/teacher` 之下的所有路由）

- 除了 `POST /api/teacher/session`，`/api/teacher` 之下的每個請求（包括 001 的匯入與題目集 API）都必須帶
  `Authorization: Bearer <老師憑證>`。
- 沒有憑證、憑證格式不對，或憑證已失效（例如伺服器重新啟動後），一律回 `401 TEACHER_AUTH_REQUIRED`，
  前端清掉分頁中的憑證並回到 PIN 畫面。
- 檢查在伺服器端的 middleware 實施（FR-003）；`/api/student`、`/api/screen` 與 `/api/health` 不需要憑證。

## 新增的錯誤代碼

加入 `shared/src/api/errors.ts`（001 的代碼保留不變）：

| `code` | HTTP | 情況 | 對應 |
|---|---|---|---|
| `TEACHER_AUTH_REQUIRED` | 401 | 沒有老師憑證或已失效；`message`「需要老師 PIN」，`hint`「請重新輸入老師 PIN」 | FR-001、FR-003 |
| `PIN_INCORRECT` | 401 | PIN 不正確；`message`「PIN 不正確」，`hint` 說明 PIN 在 `.env` 的 `TEACHER_PIN` 或啟動訊息中，不含 PIN 的任何部分 | FR-002 |
| `NOT_TEACHER` | — | 只出現在 Socket.IO 回覆：不是老師的連線送出老師操作 | FR-003、SC-004 |
| `ACTIVITY_NOT_FOUND` | 404 | 活動編號不存在 | — |
| `ACTIVITY_CODE_NOT_FOUND` | 404 | 活動代碼不存在；`message`「找不到這個活動代碼」，`hint`「請向老師確認代碼後重新輸入」 | FR-014 |
| `GROUP_NOT_FOUND` | 404 | 活動沒有這個組別 | FR-012 |
| `INVALID_GROUP_COUNT` | 422 | 組數不在 2～10 組之間；`details: { min: 2, max: 10, actual }` | FR-006 |
| `INVALID_GROUP_NAME` | 422 | 組名空白、超過 20 字或重複；`details: { groupIndex, reason: 'empty' \| 'too-long' \| 'duplicate', duplicateOfIndex? }`，`message` 指出是第幾組 | FR-007 |
| `INVALID_ACTIVITY_NAME` | 422 | 活動名稱去除前後空白後是空的或超過 100 字 | FR-005 |
| `PHASE_ALREADY_CURRENT` | 409 | 已經是目標階段（例如已在搶答中又按開始） | FR-020 |
| `PHASE_SKIPPED` | 409 | 準備中直接要求結束；`message`「要先開始搶答，才能結束」 | FR-020 |
| `PHASE_BACKWARD` | 409 | 倒退；已結束 → 搶答中的 `message` 為「活動已結束，不能重新開始」 | FR-020 |

`PHASE_*` 只出現在 Socket.IO 回覆（階段切換走 `teacher:change-phase`），表中的 HTTP 狀態只用於統一分類。
`QUESTION_SET_NOT_FOUND`（001）在建立活動時沿用。

## POST /api/teacher/session

驗證老師 PIN，發給這個分頁一張老師憑證（research R-01）。不需要 `Authorization`。

請求：`{ "pin": "string" }`（去除前後空白後比對；1～64 字，超過視為格式錯誤）

回應 `201`：

```json
{ "token": "q8Zr…（43 個字元）" }
```

錯誤：`400 VALIDATION_ERROR`、`401 PIN_INCORRECT`。

## GET /api/teacher/session

確認分頁中保存的憑證仍然有效（`TeacherGate` 開啟時呼叫）。回應 `204`；無效時 `401 TEACHER_AUTH_REQUIRED`。

## GET /api/teacher/activities

活動清單（FR-011）。回應 `200`：

```json
{
  "activities": [
    { "id": "7d1f…", "name": "計算機概論學習單", "code": "K7M2QX", "phase": "running", "createdAt": "2026-11-03T06:00:00.000Z", "groupCount": 4, "questionCount": 4 }
  ]
}
```

依 `createdAt` 由新到舊排序；沒有活動時為空陣列。

## POST /api/teacher/activities

建立活動（FR-005～FR-010）。

請求：

```json
{ "questionSetId": "0f6c1d2e-…", "name": "計算機概論學習單", "groups": ["第 1 組", "第 2 組", "第 3 組", "第 4 組"] }
```

- `name` 可以省略，省略時使用題目集名稱。
- `groups` 是各組名稱，依順序；schema 只限制為字串陣列、最多 50 個元素（避免過大的請求），組數與組名的規則由活動服務
  檢查，才能回傳指出是哪一組的訊息（FR-006、FR-007）。

回應 `201`：`{ "activity": ActivitySummary }`，`phase` 為 `"preparing"`。前端接著進入
`/teacher/activities/:activityId`，以 `teacher:watch` 取得完整狀態。

錯誤：`400 VALIDATION_ERROR`、`404 QUESTION_SET_NOT_FOUND`、`422 INVALID_GROUP_COUNT`、`422 INVALID_GROUP_NAME`、
`422 INVALID_ACTIVITY_NAME`。

錯誤範例：

```json
{ "error": { "code": "INVALID_GROUP_NAME", "message": "第 3 組的名稱和第 1 組重複。", "hint": "請把每一組的名稱改成不同的文字。", "details": { "groupIndex": 2, "reason": "duplicate", "duplicateOfIndex": 0 } } }
```

## GET /api/student/activities/{code}

學生輸入代碼後查詢活動的公開資訊與組別清單（FR-012、FR-014）。`code` 在伺服器端先做 NFKC、去除前後空白、轉大寫
（research R-07）。不需要任何憑證。

回應 `200`：

```json
{ "activityId": "7d1f…", "code": "K7M2QX", "name": "計算機概論學習單", "phase": "preparing", "groups": [{ "id": "g1", "order": 1, "name": "第 1 組" }] }
```

錯誤：`404 ACTIVITY_CODE_NOT_FOUND`。

## 大螢幕

大螢幕直接以 Socket.IO 的 `screen:watch` 加入（見 realtime.md），002 沒有 `/api/screen` 的 HTTP 路由；
這個前綴保留給之後的子功能（約定 1）。
