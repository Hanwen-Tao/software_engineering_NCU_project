# Contract：老師端匯入 API

> 001 對外提供的 HTTP 介面。所有路徑都在 `/api/teacher` 之下，002 會在這個前綴加上老師 PIN 驗證（R1）。
> 請求與回應都是 JSON（上傳 .xlsx 除外）。型別與 zod schema 定義在 `shared/src/api/import.ts`、
> `shared/src/question-set.ts`，欄位說明見 [data-model.md](../data-model.md)。

## 共通規則

- 成功：`200`（讀取、預覽）、`201`（建立）、`204`（刪除、取消，無本文）。
- 錯誤一律回傳：

  ```json
  { "error": { "code": "SPREADSHEET_NOT_ACCESSIBLE", "message": "無法存取這份試算表。", "hint": "請把試算表共享給 quiz-import@example-project.iam.gserviceaccount.com（權限設為編輯者，之後匯出答案時需要寫入），再重新讀取。", "details": { "serviceAccountEmail": "quiz-import@example-project.iam.gserviceaccount.com" } } }
  ```

  `message` 說明發生什麼事，`hint` 說明下一步（憲章原則八、SC-005）；`details` 視錯誤種類而定，可省略。
- 「學習單本身的問題」（找不到表頭、0 題、題號重複）**不是** HTTP 錯誤：回應仍是 `200` 的預覽，
  `result.ok` 為 `false`，讓老師可以切換到其他工作表。只有「讀不到來源」才回傳 HTTP 錯誤。
- 回應與錯誤訊息都不含任何憑證內容（FR-006）。

## 錯誤代碼

| `code` | HTTP | 情況 | 對應 |
|---|---|---|---|
| `VALIDATION_ERROR` | 400 | 請求內容格式不對（例如缺少欄位） | — |
| `INVALID_URL` | 400 | 不是 Google 試算表網址；`hint` 附正確網址範例 | FR-017 |
| `GOOGLE_DISABLED` | 409 | 伺服器沒有設定 Google 憑證；`hint` 說明設定方式並建議改用 .xlsx | FR-006 |
| `SPREADSHEET_NOT_ACCESSIBLE` | 403 | 沒有權限或試算表不存在；`details.serviceAccountEmail` | FR-017 |
| `GOOGLE_TIMEOUT` | 504 | Google 超過 15 秒沒有回應 | spec 邊界情況 |
| `GOOGLE_UNAVAILABLE` | 502 | Google 回傳其他錯誤 | — |
| `FILE_TOO_LARGE` | 413 | 上傳檔案超過 5 MB | FR-003 |
| `FILE_NOT_XLSX` | 415 | 不是 .xlsx（舊版 .xls 會提示另存為 .xlsx） | FR-003 |
| `FILE_UNREADABLE` | 422 | .xlsx 損毀或無法解析 | FR-003、FR-017 |
| `PREVIEW_NOT_FOUND` | 404 | 預覽不存在或已過期（30 分鐘） | research R-13 |
| `PREVIEW_HAS_ERRORS` | 409 | 預覽的解析結果有錯誤，不能建立題目集 | FR-017 |
| `SHEET_NOT_FOUND` | 404 | 預覽中沒有這個工作表 | FR-002 |
| `QUESTION_SET_NOT_FOUND` | 404 | 題目集不存在 | FR-023 |
| `NOT_FOUND` | 404 | 沒有這個 API 路徑 | — |
| `INTERNAL_ERROR` | 500 | 未預期的錯誤；訊息只說「系統發生錯誤，請重新整理後再試」，細節只寫在伺服器 log | — |

## GET /api/health

基礎設施端點，不在 `/api/teacher` 之下，也不需要 PIN：回傳 `200 { "ok": true }`。供端對端測試與 CI 確認伺服器已啟動。

## GET /api/teacher/imports/capabilities

匯入頁面開啟時呼叫，決定 Google 匯入是否可用（FR-006、User Story 3 情境 1）。

回應 `200`：

```json
{
  "google": { "enabled": true, "serviceAccountEmail": "quiz-import@example-project.iam.gserviceaccount.com" },
  "xlsx": { "maxBytes": 5242880 }
}
```

Google 無法使用時：

```json
{
  "google": { "enabled": false, "reason": "NO_CREDENTIALS", "message": "尚未設定 Google 服務帳號，目前無法從 Google 試算表匯入。", "hint": "請依 README 的步驟設定 GOOGLE_APPLICATION_CREDENTIALS，或改用下方的 .xlsx 上傳。" },
  "xlsx": { "maxBytes": 5242880 }
}
```

`reason`：`NO_CREDENTIALS`（沒設定環境變數）、`CREDENTIALS_FILE_MISSING`（檔案不存在）、`CREDENTIALS_INVALID`（不是服務帳號金鑰檔）。

## POST /api/teacher/imports/google

讀取 Google 試算表並建立預覽（FR-001、FR-002、FR-016）。只讀取，不修改試算表（FR-005）。

請求：

```json
{ "url": "https://docs.google.com/spreadsheets/d/1AbC...xyz/edit#gid=0" }
```

回應 `200`：`ImportPreview`。

```json
{
  "previewId": "6b1f...",
  "expiresAt": "2026-10-21T07:00:00.000Z",
  "source": { "kind": "google", "spreadsheetId": "1AbC...xyz", "title": "計算機概論基礎 學習單" },
  "sheets": [ { "name": "學習單", "hidden": false, "hasHeader": true } ],
  "selectedSheet": "學習單",
  "defaultName": "計算機概論基礎 學習單 - 學習單",
  "result": {
    "ok": true,
    "layout": { "mode": "header", "headerRow": 4, "numberColumn": 2, "questionColumn": 3, "answerColumn": 7, "answerColumnEnd": 8 },
    "questions": [ "…見 data-model.md 的 Question…" ],
    "warnings": [],
    "stats": { "questionCount": 4, "singleCount": 2, "groupCount": 2, "answerCellCount": 6 }
  }
}
```

錯誤：`VALIDATION_ERROR`、`INVALID_URL`、`GOOGLE_DISABLED`、`SPREADSHEET_NOT_ACCESSIBLE`、`GOOGLE_TIMEOUT`、`GOOGLE_UNAVAILABLE`。

## POST /api/teacher/imports/xlsx?fileName=<URL 編碼的檔名>

上傳 .xlsx 並建立預覽（FR-003、User Story 3）。

- 請求標頭：`Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
  （伺服器不依賴這個值判斷類型，而是看檔頭，見 research R-15）。
- 請求本文：檔案內容，最大 5 MB。
- `fileName` 必填，用於預設名稱與保存的 `source.fileName`。

回應 `200`：`ImportPreview`，其中 `source` 為 `{ "kind": "xlsx", "fileName": "T2-group.xlsx", "title": "T2-group" }`。

錯誤：`VALIDATION_ERROR`、`FILE_TOO_LARGE`、`FILE_NOT_XLSX`、`FILE_UNREADABLE`。

## PUT /api/teacher/imports/{previewId}/selected-sheet

改選工作表（User Story 1 情境 6）。以預覽的快照重新解析，不再連線讀取來源。

請求：`{ "sheetName": "第二單元" }`

回應 `200`：更新後的 `ImportPreview`（`previewId` 不變，到期時間重新計算）。

錯誤：`VALIDATION_ERROR`、`PREVIEW_NOT_FOUND`、`SHEET_NOT_FOUND`。

## DELETE /api/teacher/imports/{previewId}

老師按「取消」（FR-016）。移除預覽與暫存的上傳檔案，不留下任何資料。

回應 `204`。預覽不存在時也回傳 `204`（重複取消不算錯誤）。

## POST /api/teacher/question-sets

老師按「建立題目集」（FR-016、FR-021、FR-022）。

請求：

```json
{ "previewId": "6b1f...", "name": "第三週學習單" }
```

`name` 可省略，省略時使用預覽的 `defaultName`；有提供時去除前後空白後須為 1～100 字。

回應 `201`：`QuestionSetSummary`。

```json
{ "id": "0f6c...", "name": "第三週學習單", "importedAt": "2026-10-21T06:30:00.000Z", "sourceKind": "google", "sourceTitle": "計算機概論基礎 學習單", "sheetName": "學習單", "questionCount": 4, "groupCount": 2 }
```

建立成功後預覽即移除；同一個預覽不能建立兩次（第二次回傳 `PREVIEW_NOT_FOUND`）。

錯誤：`VALIDATION_ERROR`、`PREVIEW_NOT_FOUND`、`PREVIEW_HAS_ERRORS`。

## GET /api/teacher/question-sets

題目集清單，依匯入時間由新到舊（FR-023）。

回應 `200`：`{ "items": [QuestionSetSummary, …] }`

## GET /api/teacher/question-sets/{id}

題目集完整內容（`QuestionSet`，見 data-model.md），供題目集詳細頁、002、004 使用。

錯誤：`QUESTION_SET_NOT_FOUND`。

## DELETE /api/teacher/question-sets/{id}

刪除題目集與保存的原始 .xlsx（FR-025，待大組確認後才實作）。刪除前的再次確認由前端負責。

回應 `204`。錯誤：`QUESTION_SET_NOT_FOUND`。002 會在這裡加上「已被活動使用」的檢查（`409 QUESTION_SET_IN_USE`）。
