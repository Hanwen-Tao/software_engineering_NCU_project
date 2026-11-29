# Contract：學習單來源與儲存格網格

> 伺服器內部介面。產品匯入只讀取 Google 試算表；`.xlsx` 來源只供本機解析器測試 fixture 使用，不提供上傳 API（E4-4 延期）。
> 兩者的網格都交給同一個純解析器，讓 `.xlsx` fixture 可在不連網的情況下驗證解析規則。004 匯出前重新讀表（Q11）使用 Google 來源。

## 介面

```ts
interface GuidedNotesSource {
  /** 唯讀地讀出整份活頁簿：所有工作表的值與合併範圍。 */
  readWorkbook(): Promise<WorkbookSnapshot>;
}
```

| 實作 | 建立方式 | 位置 |
|---|---|---|
| `GoogleSheetsSource` | `new GoogleSheetsSource(sheetsClient, spreadsheetId)`；`sheetsClient` 可以換成測試用的假物件 | `server/src/guided-notes/google-sheets-source.ts` |
| `XlsxSource`（測試用途） | `new XlsxSource(fileName, buffer)` | `server/src/guided-notes/xlsx-source.ts` |

## Google 與測試 fixture 共用的網格規則

以下規則讓 Google API 假資料與離線 `.xlsx` fixture 可交由同一解析器處理；不代表 `.xlsx` 是產品匯入來源。

1. 列與欄從 1 起算；合併範圍的左上角與右下角都包含在範圍內。
2. 合併範圍內，只有左上角的格子有值，其餘格子一律是 `null`。
3. 空字串視為 `null`。
4. 數值保持數值（例如題號 `1` 不轉成文字 `"1"`），文字保持文字，不做任何修剪或正規化
   （正規化是解析器的工作）。
5. 公式取計算結果；豐富文字串接成一般文字；日期以序列數值表示。
6. `lastRow`、`lastColumn` 只計算有值的格子，不計算只有格式的格子。
7. 工作表依原本的順序列出，隱藏的工作表也要列出並標示 `hidden: true`。
8. Google 讀取使用唯讀權限；fixture 只在記憶體讀取，不會被產品流程寫回。

## 錯誤

來源讀不到時拋出 `SourceError`，由匯入服務轉成 API 錯誤代碼（[teacher-api.md](./teacher-api.md)）：

| `SourceError.kind` | 來源 | API 錯誤代碼 |
|---|---|---|
| `not-accessible` | Google 回傳 403 或 404 | `SPREADSHEET_NOT_ACCESSIBLE` |
| `timeout` | Google 超過 15 秒 | `GOOGLE_TIMEOUT` |
| `unavailable` | Google 其他錯誤 | `GOOGLE_UNAVAILABLE` |
| 測試 fixture 無法讀取 | fixture 檔案無效 | 只由測試捕捉，不是產品 API 錯誤 |

## Google 網址解析

`parseSpreadsheetUrl(url)` 是純函式，位於 `server/src/guided-notes/google-sheets-url.ts`。

| 輸入 | 結果 |
|---|---|
| `https://docs.google.com/spreadsheets/d/<ID>/edit#gid=123` | `{ spreadsheetId: <ID>, gid: 123 }` |
| `https://docs.google.com/spreadsheets/d/<ID>/edit?gid=123#gid=123` | `{ spreadsheetId: <ID>, gid: 123 }` |
| `https://docs.google.com/spreadsheets/u/1/d/<ID>/edit` | `{ spreadsheetId: <ID>, gid: null }` |
| `https://docs.google.com/spreadsheets/d/<ID>`（前後有空白） | `{ spreadsheetId: <ID>, gid: null }` |
| `https://docs.google.com/document/d/<ID>/edit`、`https://example.com`、空字串 | 無效（`INVALID_URL`） |

`<ID>` 只接受英文字母、數字、`-`、`_`。

## 測試替身

`tests/fixtures/google-sheets/T2-group.sheets.json` 是依 Sheets API v4 `spreadsheets.get` 回應格式手寫的 T2 資料
（含 `merges` 與 `effectiveValue`）。測試以假的 `sheetsClient` 回傳這份資料，驗證 `GoogleSheetsSource` 轉出的網格
經解析後，與 `XlsxSource` 讀 `T2-group.xlsx` 的解析結果完全相同。自動測試不連線到 Google（憲章附加限制）。
