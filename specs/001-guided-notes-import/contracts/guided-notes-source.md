# Contract：學習單來源與儲存格網格

> 伺服器內部介面。Google 試算表與 .xlsx 兩種來源都實作 `GuidedNotesSource`，輸出相同格式的儲存格網格，
> 再交給同一個解析器（組件圖的「學習單來源」介面；FR-004、E4-4）。004 匯出前重新讀表（Q11）時也使用這個介面。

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
| `XlsxSource` | `new XlsxSource(fileName, buffer)` | `server/src/guided-notes/xlsx-source.ts` |

## 兩種來源都必須遵守的規則

這些規則是「兩種來源結果完全相同」的前提，兩個實作各有測試逐條驗證。

1. 列與欄從 1 起算；合併範圍的左上角與右下角都包含在範圍內。
2. 合併範圍內，只有左上角的格子有值，其餘格子一律是 `null`。
3. 空字串視為 `null`。
4. 數值保持數值（例如題號 `1` 不轉成文字 `"1"`），文字保持文字，不做任何修剪或正規化
   （正規化是解析器的工作）。
5. 公式取計算結果；豐富文字串接成一般文字；日期以序列數值表示。
6. `lastRow`、`lastColumn` 只計算有值的格子，不計算只有格式的格子。
7. 工作表依原本的順序列出，隱藏的工作表也要列出並標示 `hidden: true`。
8. 讀取過程不得修改來源：Google 使用唯讀權限；xlsx 只讀取記憶體中的檔案內容，不寫回。

## 錯誤

來源讀不到時拋出 `SourceError`，由匯入服務轉成 API 錯誤代碼（[teacher-api.md](./teacher-api.md)）：

| `SourceError.kind` | 來源 | API 錯誤代碼 |
|---|---|---|
| `not-accessible` | Google 回傳 403 或 404 | `SPREADSHEET_NOT_ACCESSIBLE` |
| `timeout` | Google 超過 15 秒 | `GOOGLE_TIMEOUT` |
| `unavailable` | Google 其他錯誤 | `GOOGLE_UNAVAILABLE` |
| `not-xlsx` | 檔頭不是 ZIP（含舊版 .xls） | `FILE_NOT_XLSX` |
| `unreadable` | exceljs 無法解析 | `FILE_UNREADABLE` |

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
經解析後，與 `XlsxSource` 讀 `T2-group.xlsx` 的結果完全相同。自動測試不連線到 Google（憲章附加限制）。
