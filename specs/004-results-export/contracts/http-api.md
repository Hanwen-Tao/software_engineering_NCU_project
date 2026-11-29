# Contract：004 的 HTTP API

> 沿用 002 的 [contracts/http-api.md](../../002-activity-session/contracts/http-api.md)：全部掛在 `/api/teacher` 之下，
> 需要 `Authorization: Bearer <老師憑證>`（沒有時 `401 TEACHER_AUTH_REQUIRED`）；錯誤格式為 `{ error: { code, message, hint?, details? } }`（約定 1）。
> 型別在 `shared/src/api/export.ts`。`:id` 是活動編號；找不到活動時一律 `404 ACTIVITY_NOT_FOUND`。

## GET /activities/:id/results.csv（FR-014～FR-017）

- 活動不是「已結束」→ `409 ACTIVITY_NOT_ENDED`。
- 成功：`200`，`Content-Type: text/csv; charset=utf-8`，
  `Content-Disposition: attachment; filename="results.csv"; filename*=UTF-8''<活動名稱-結果.csv 的百分比編碼>`。
- 內容見 [data-model「結果 CSV 列」](../data-model.md#結果-csv-列serversrcresultsresults-csvtsresearch-r-10)。

## GET /activities/:id/export（匯出區的狀態）

```json
{ "status": {
    "available": false,
    "reason": "NOT_ENDED",
    "message": "活動結束後才能匯出到試算表。",
    "serviceAccountEmail": "quiz@….iam.gserviceaccount.com",
    "spreadsheetTitle": "計算機概論基礎 學習單",
    "sheetName": "學習單",
    "canRestore": false,
    "history": [ { "kind": "export", "at": "…", "cellCount": 6 } ]
} }
```

- `reason`：`null`（可以匯出）、`NOT_ENDED`、`NOT_GOOGLE`（題目集來自 `.xlsx`，E4-4 延期）、`GOOGLE_DISABLED`（伺服器沒有可用的服務帳號金鑰）。
- `canRestore`：有備份而且最後一次是匯出（`written` 不是 `null`）。
- `serviceAccountEmail`：Google 停用時為 `null`；`spreadsheetTitle`、`sheetName`：不是 Google 題目集時為 `null`。

## POST /activities/:id/export/preview（FR-004～FR-008、Q11）

請求內容：`{}`。

1. 檢查：未結束 → `409 ACTIVITY_NOT_ENDED`；不是 Google 題目集 → `409 EXPORT_NOT_GOOGLE`；Google 停用 → `409 GOOGLE_DISABLED`。
2. 重新讀取試算表：讀不到 → `403 SPREADSHEET_NOT_ACCESSIBLE`（`details.serviceAccountEmail`）、`504 GOOGLE_TIMEOUT`、`502 GOOGLE_UNAVAILABLE`（與 001 相同）。
3. 定位比對（含覆蓋層）：不一致 → `409 EXPORT_MISMATCH`，`details.differences: RelocationDifference[]`；**沒有任何寫入**。
4. 成功：`200`

```json
{ "preview": {
    "planId": "5f0c…",
    "expiresAt": "2026-11-29T08:10:00.000Z",
    "spreadsheetTitle": "計算機概論基礎 學習單",
    "sheetName": "學習單",
    "cells": [ { "a1": "H5", "questionNumber": 1, "subQuestionOrder": 1, "label": "（1）", "current": null, "next": "CPU", "overwrites": false } ],
    "skipped": [ { "questionNumber": 4, "reason": "沒有組別送出" } ]
} }
```

- `current` 以文字顯示（數字、布林轉成文字），空白為 `null`。
- `cells` 是空的（沒有任何成功組）時 `planId` 為 `null`，畫面說明沒有要寫入的格子（spec 邊界情況）。

## POST /activities/:id/export/confirm（FR-009～FR-011）

請求：`{ "planId": "5f0c…" }`。

- 找不到、過期、已用過或屬於別的活動 → `404 EXPORT_PLAN_NOT_FOUND`（提示重新產生預覽）。
- 確認時再讀一次試算表並做定位比對：預覽之後版面被改動 → `409 EXPORT_MISMATCH`（不寫入）；讀取錯誤與匯入相同。
  備份的原值取自確認當下的內容（預覽後才被人工修改的格子，還原時回到修改後的內容）。
- 先保存備份與即將寫入的內容（`written`），再以 `values.batchUpdate`（`RAW`）一次寫入。Google 回 403 → `403 EXPORT_PERMISSION_DENIED`
  （`details.serviceAccountEmail`，提示共享為「編輯者」；`written` 回到寫入前）；其他失敗 → `502 EXPORT_WRITE_FAILED`
  （可能只寫了一部分；`written` 保留，所以可以按「還原」回到寫入前，或重新匯出）。
- 成功：`200`，`{ "result": { "cellCount": 6, "at": "…" } }`。

## POST /activities/:id/restore/preview（FR-012、Q12）

請求內容：`{}`。

- 沒有備份或已經還原 → `409 NOTHING_TO_RESTORE`。
- 與匯出相同的檢查、重新讀取與定位比對（錯誤代碼相同）。
- 成功：`200`

```json
{ "preview": {
    "planId": "9a1b…",
    "expiresAt": "…",
    "cells": [ { "a1": "H5", "current": "CPU（老師改過）", "written": "CPU", "original": null, "modified": true } ],
    "modifiedCount": 1
} }
```

## POST /activities/:id/restore/confirm（FR-012、FR-013）

請求：`{ "planId": "9a1b…" }`。錯誤同 export/confirm。成功：`200`，`{ "result": { "cellCount": 6, "at": "…" } }`；
備份的 `written` 改為 `null`，`history` 加一筆 `restore`。

## 新增的錯誤代碼（`shared/src/api/errors.ts`）

| 代碼 | HTTP | 情況 |
|---|---|---|
| `ACTIVITY_NOT_ENDED` | 409 | 活動還沒結束就要求 CSV、匯出或還原 |
| `EXPORT_NOT_GOOGLE` | 409 | 題目集不是來自 Google 試算表 |
| `EXPORT_MISMATCH` | 409 | 定位比對不一致（Q11） |
| `EXPORT_PERMISSION_DENIED` | 403 | 服務帳號沒有編輯權限 |
| `EXPORT_PLAN_NOT_FOUND` | 404 | 預覽不存在、過期或已用過 |
| `EXPORT_WRITE_FAILED` | 502 | Google 寫入失敗（不是權限問題） |
| `NOTHING_TO_RESTORE` | 409 | 沒有可以還原的匯出 |

## 測試對照

| 規則 | 測試 |
|---|---|
| CSV 格式、列數、防公式、時間格式、檔名 | `server/tests/unit/results/results-csv.test.ts`、`server/tests/integration/results-csv-api.test.ts` |
| 預覽、確認、不一致不寫入、權限錯誤、重複匯出、還原 | `server/tests/integration/export-api.test.ts` |
| 定位比對（插入列、刪除列、改題號、改名、覆蓋層） | `server/tests/unit/export/relocate.test.ts` |
| 寫回計畫（T1～T4、T6、Q7、Q8、Q13） | `server/tests/unit/export/write-plan.test.ts` |
| 備份檔 | `server/tests/unit/export/export-store.test.ts` |
