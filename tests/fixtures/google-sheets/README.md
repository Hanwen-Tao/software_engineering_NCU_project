# Google 試算表的測試替身資料

自動測試不連線到 Google（憲章附加限制），改用這裡的檔案模擬 Sheets API v4 `spreadsheets.get` 的回應。

| 檔名 | 內容 |
|---|---|
| `T2-group.sheets.json` | `tests/fixtures/guided-notes/T2-group.xlsx` 的內容，格式與 `spreadsheets.get`（`includeGridData: true`）的回應相同 |

## 格式

只包含 SpecKit 組 `research.md` R-08 的 fields 遮罩會回傳的欄位：

- `properties.title`：試算表名稱。
- `sheets[].properties`：`sheetId`（gid）、`title`、`index`；隱藏的工作表另有 `hidden: true`。
- `sheets[].merges`：合併範圍，列與欄**從 0 起算、結束位置不包含**（Google 的 `GridRange`）。
- `sheets[].data[].rowData[].values[]`：每一格的 `effectiveValue`（`numberValue`、`stringValue`、`boolValue` 或 `errorValue`）與 `formattedValue`。
  空白的格子與空白的列是 `{}`；`startRow`、`startColumn` 為 0 時省略（與 Google 的回應相同）。
- 合併範圍內非左上角的格子是空的（Google 原本就這樣回傳）。

## 來源

2026-10-22 由 Claude 以程式讀取 `T2-group.xlsx`（經過 `XlsxSource`）後依上面的格式產生，試算表名稱設為「計算機概論基礎 學習單」。
`server/tests/unit/guided-notes/google-sheets-source.test.ts` 會檢查這份資料轉出的儲存格網格與 `T2-group.xlsx` 完全相同，
兩者的解析結果也完全相同（FR-004、E4-4）。修改 `T2-group.xlsx` 時請一併重新產生這個檔案。
