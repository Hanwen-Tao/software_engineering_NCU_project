# Data Model：001 Guided Notes 匯入

> Phase 1 產出。實體與 spec 的 Key Entities、類別圖 `diagrams/001-import-class.puml` 一一對應。
> 型別以 zod schema 定義在 `shared/src/`，以下欄位名稱就是程式中的名稱。座標一律從 1 起算。

## 實體與類別圖對照

| spec 的實體 | 類別圖 | 程式型別 | 位置 |
|---|---|---|---|
| 學習單來源 | 學習單來源 GuidedNotesSource | `GuidedNotesSource` | `server/src/guided-notes/source.ts` |
| （來源的讀取結果） | 活頁簿快照 WorkbookSnapshot、工作表快照 SheetSnapshot | `WorkbookSnapshot`、`SheetSnapshot` | `server/src/guided-notes/source.ts` |
| 工作表內容（儲存格網格） | 儲存格網格 CellGrid、合併範圍 MergedRange | `CellGrid`、`MergedRange`；`CellValue` | `server/src/guided-notes/cell-grid.ts`；`CellValue` 在 `shared/src/guided-notes.ts` |
| 儲存格位置 | 儲存格位置 CellRef | `CellRef` | `shared/src/cell-ref.ts`（tasks T018） |
| 表頭定位 | 表頭定位 HeaderLayout | `HeaderLayout` | `shared/src/guided-notes.ts` |
| 題目 | 題目 Question | `Question` | `shared/src/guided-notes.ts` |
| 小題 | 小題 SubQuestion | `SubQuestion` | `shared/src/guided-notes.ts` |
| （題型） | 題型 QuestionType | `QuestionType` | `shared/src/guided-notes.ts` |
| 解析結果 | 解析結果 ParseResult | `ParseResult` | `shared/src/guided-notes.ts` |
| 解析警告／錯誤 | 解析訊息 ParseIssue | `ParseIssue` | `shared/src/guided-notes.ts` |
| （解析設定） | 解析設定 ParseOptions | `ParseOptions` | `server/src/guided-notes/parser/options.ts` |
| （預覽） | 匯入預覽 ImportPreview | `ImportPreview`（API 回應）、`PendingPreview`（伺服器內部） | `shared/src/api/import.ts`、`server/src/import/preview-store.ts` |
| 題目集 | 題目集 QuestionSet、來源資訊 SourceInfo | `QuestionSet`、`SourceInfo`、`QuestionSetSummary` | `shared/src/question-set.ts` |

## CellValue（儲存格的值）

`string | number | boolean | null`。

- 空字串一律存成 `null`。
- 合併範圍內非左上角的格子一律是 `null`（兩種來源一致，見 research R-08、R-09）。
- 日期以試算表的序列數值表示；公式取計算結果。

## CellGrid（儲存格網格）

伺服器內部物件，不保存、不經 API 傳送。

| 欄位／方法 | 型別 | 說明 |
|---|---|---|
| `sheetName` | string | 工作表名稱 |
| `lastRow` | number | 最後一列有內容的列；整張表空白時為 0 |
| `lastColumn` | number | 最後一欄有內容的欄 |
| `merges` | `MergedRange[]` | 所有合併範圍 |
| `value(row, column)` | `CellValue` | 讀取值；超出範圍回傳 `null` |
| `topLeft(row, column)` | `{ row, column }` | 所屬合併範圍的左上角；不在合併範圍內就是自己 |
| `mergeAt(row, column)` | `MergedRange \| null` | 所屬的合併範圍 |

**驗證規則**：`row`、`column` ≥ 1；合併範圍不可重疊（來源轉換時檢查，重疊時以先出現的為準並記錄 log）。

## MergedRange（合併範圍）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `top`、`left` | number | 左上角（包含） |
| `bottom`、`right` | number | 右下角（包含） |

## WorkbookSnapshot、SheetSnapshot（來源的讀取結果）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `title` | string | 試算表名稱，或上傳檔案的檔名（不含副檔名） |
| `sheets` | `SheetSnapshot[]` | 依原本的順序 |
| `sheets[].name` | string | 工作表名稱 |
| `sheets[].sheetId` | number \| null | Google 的工作表代碼（gid）；.xlsx 為 `null` |
| `sheets[].hidden` | boolean | 是否為隱藏的工作表（仍可選擇） |
| `sheets[].grid` | `CellGrid` | 儲存格網格 |

## CellRef（儲存格位置）

| 欄位 | 型別 | 驗證 |
|---|---|---|
| `sheet` | string | 非空 |
| `row` | number | 正整數 |
| `column` | number | 正整數 |
| `a1` | string | 由 `column`、`row` 產生，例如 `G5`；只供顯示與閱讀，程式比對位置時用 `row`、`column` |

建立方式一律透過 `cellRef(sheet, row, column)`，確保 `a1` 與數字一致。

## HeaderLayout（表頭定位）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `mode` | `'header' \| 'marker'` | 表頭模式，或 `{{答}}` 標記模式（FR-014） |
| `headerRow` | number | 表頭列（兩種模式都有，research R-12） |
| `numberColumn` | number | 題號欄 |
| `questionColumn` | number \| null | 題目欄；沒有題目欄時為 `null` |
| `answerColumn` | number | 作答欄：作答範圍的第一欄，也就是「作答」表頭格左上角所在的欄 |
| `answerColumnEnd` | number | 作答範圍的最後一欄：表頭格是合併儲存格時為合併範圍的最後一欄，否則等於 `answerColumn`（Q2、FR-008）。標記模式下兩欄只用來找同一列的標籤格 |

## QuestionType（題型）

`'single'`（單題：只有一個小題）或 `'group'`（題組：兩個以上的小題），由小題數量決定（Q6、FR-012）。
畫面上分別顯示「單題」「題組」。

## Question（題目）

| 欄位 | 型別 | 驗證／說明 |
|---|---|---|
| `number` | number | 正整數；同一題目集內不可重複（FR-010、FR-017） |
| `rawNumber` | `CellValue` | 題號格的原值（例如 `1`、`"Q7"`），供預覽與除錯 |
| `numberCell` | `CellRef` | 題號格位置（合併時取左上角） |
| `type` | `QuestionType` | `subQuestions.length === 1` 為 `'single'`，否則 `'group'` |
| `description` | string | 題號那一列的題目欄文字；沒有時為空字串（FR-015） |
| `subQuestions` | `SubQuestion[]` | 至少一個；依列、再依欄排序 |

## SubQuestion（小題）

| 欄位 | 型別 | 驗證／說明 |
|---|---|---|
| `order` | number | 在題內的順序，從 1 起算 |
| `label` | string \| null | 小題標籤，保留原本寫法（例如 `（1）`）；沒有標籤時為 `null`（Q7、FR-013） |
| `labelNumber` | number \| null | 標籤中的數字 |
| `labelCell` | `CellRef` \| null | 標籤所在的格子；沒有標籤時為 `null`。和 `answerCell` 相同時，表示作答格就是標籤格（標籤格右邊沒有作答格，或標記格本身帶標籤） |
| `answerCell` | `CellRef` | 作答格位置（合併時取左上角，Q5、FR-011）。官方題組範本是標籤格右邊的空白格（例如標籤格 G5、作答格 H5） |
| `originalValue` | `CellValue` | 匯入時作答格的原值，004 匯出前比對（Q11）與還原（Q12）時使用 |
| `description` | string \| null | 這一列的題目欄文字；沒有時為 `null` |

## ParseIssue（解析訊息）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `code` | `IssueCode` | 見下表 |
| `severity` | `'error' \| 'warning'` | 錯誤會讓解析失敗；警告只提示 |
| `message` | string | 給老師看的繁體中文訊息，說明發生什麼事與下一步（憲章原則八） |
| `cells` | `CellRef[]` | 相關的儲存格，可以是空陣列 |

| `code` | 等級 | 情況 | 來源 |
|---|---|---|---|
| `HEADER_NOT_FOUND` | 錯誤 | 前 20 列沒有同時包含題號與作答關鍵字的列 | FR-007、FR-017 |
| `NO_QUESTIONS` | 錯誤 | 找到表頭，但沒有任何題目 | FR-017 |
| `DUPLICATE_NUMBER` | 錯誤 | 同一個題號出現兩次以上；`cells` 列出每個題號格 | FR-017 |
| `NUMBER_GAP` | 警告 | 題號不連續，訊息列出缺少的題號 | FR-018 |
| `ANSWER_HAS_CONTENT` | 警告 | 作答格已有內容；作答格就是標籤格或標記格時，指去掉標籤與標記後還有其他內容 | FR-018 |
| `EMPTY_DESCRIPTION` | 警告 | 有題目欄，但這一題沒有題目敘述 | FR-018 |
| `NO_QUESTION_COLUMN` | 警告 | 表頭沒有題目欄，所有題目敘述都會是空的（整份只出現一次） | FR-008 |
| `UNRECOGNIZED_NUMBER` | 警告 | 題號欄有值但無法辨識；`cells` 列出該格與一併略過的列 | FR-019 |
| `ORPHAN_ROW` | 警告 | 第一題之前、表頭之下有內容但不屬於任何題目的列 | FR-009 |
| `ORPHAN_MARKER` | 警告 | 標記模式下，位於第一個題號之前的標記 | FR-014 |
| `QUESTION_WITHOUT_MARKER` | 警告 | 標記模式下，沒有任何標記的題目（不匯入） | FR-014 |

## ParseResult（解析結果）

成功與失敗兩種形式，以 `ok` 區分（FR-016、spec「錯誤時沒有題目清單」）：

```text
成功：{ ok: true,  layout: HeaderLayout, questions: Question[], warnings: ParseIssue[], stats: ParseStats }
失敗：{ ok: false, layout: HeaderLayout | null, errors: ParseIssue[], warnings: ParseIssue[] }
```

`ParseStats`：`questionCount`（總題數）、`singleCount`（單題數）、`groupCount`（題組數）、`answerCellCount`（作答格總數）。

## ParseOptions（解析設定）

| 欄位 | 預設值 | 說明 |
|---|---|---|
| `numberKeywords` | `["題號"]` | 由 `GN_NUMBER_KEYWORDS` 覆寫（FR-007） |
| `questionKeywords` | `["題目"]` | 由 `GN_QUESTION_KEYWORDS` 覆寫 |
| `answerKeywords` | `["作答"]` | 由 `GN_ANSWER_KEYWORDS` 覆寫 |
| `headerScanRows` | 20 | Q1 固定為 20，只在測試中調整 |
| `marker` | `{{答}}` | Q8 |

## SourceInfo（來源資訊）

依 `kind` 區分：

| `kind` | 欄位 |
|---|---|
| `'google'` | `spreadsheetId`、`spreadsheetTitle`、`sheetName`、`sheetId`（gid） |
| `'xlsx'` | `fileName`（上傳時的檔名）、`sheetName`、`storedFile`（保存的原始檔名，例如 `<編號>.source.xlsx`） |

## ImportPreview（匯入預覽，API 回應）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `previewId` | string | 預覽編號（UUID） |
| `expiresAt` | string | 到期時間（ISO 8601） |
| `source` | `{ kind: 'google', spreadsheetId, title } \| { kind: 'xlsx', fileName, title }` | 來源 |
| `sheets` | `{ name, hidden, hasHeader }[]` | 所有工作表，`hasHeader` 表示前 20 列找得到表頭 |
| `selectedSheet` | string | 目前解析的工作表 |
| `defaultName` | string | 建議的題目集名稱：「來源名稱 - 工作表名稱」，與既有題目集同名時加上匯入時間 |
| `result` | `ParseResult` | 選定工作表的解析結果 |

伺服器內部的 `PendingPreview` 另外保存 `WorkbookSnapshot`、匯入時間，以及 .xlsx 的原始檔案內容（`Buffer`）。

**預設工作表**（FR-001、FR-002）：網址帶有 gid 且找得到對應工作表時選它；否則選第一個 `hasHeader` 為真的工作表；
都沒有就選第一個工作表（預覽會顯示「找不到表頭」）。

## QuestionSet（題目集，保存的檔案）

`<DATA_DIR>/question-sets/<id>.json`，供 002 選用、004 匯出（FR-021～FR-023）。

| 欄位 | 型別 | 說明 |
|---|---|---|
| `schemaVersion` | `1` | 檔案格式版本；格式改變時遞增並寫轉換程式 |
| `id` | string | UUID |
| `name` | string | 1～100 字，去除前後空白 |
| `importedAt` | string | ISO 8601（UTC） |
| `source` | `SourceInfo` | |
| `layout` | `HeaderLayout` | |
| `questions` | `Question[]` | 至少一題 |
| `stats` | `ParseStats` | |
| `warnings` | `ParseIssue[]` | 匯入當時的警告，保留供查閱 |

**驗證規則**：讀檔時以 zod 驗證；`questions` 至少一題、題號不可重複、每個 `answerCell.sheet` 與 `labelCell.sheet` 等於 `source.sheetName`。

`QuestionSetSummary`（清單用，FR-023）：`id`、`name`、`importedAt`、`sourceKind`、`sourceTitle`、`sheetName`、
`questionCount`、`groupCount`。

範例（T2 的前兩題，節錄）：

```json
{
  "schemaVersion": 1,
  "id": "0f6c1d2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f",
  "name": "T2-group - 學習單",
  "importedAt": "2026-10-21T06:30:00.000Z",
  "source": { "kind": "xlsx", "fileName": "T2-group.xlsx", "sheetName": "學習單", "storedFile": "0f6c1d2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f.source.xlsx" },
  "layout": { "mode": "header", "headerRow": 4, "numberColumn": 2, "questionColumn": 3, "answerColumn": 7, "answerColumnEnd": 8 },
  "questions": [
    {
      "number": 1, "rawNumber": 1, "type": "group",
      "numberCell": { "sheet": "學習單", "row": 5, "column": 2, "a1": "B5" },
      "description": "根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？",
      "subQuestions": [
        { "order": 1, "label": "（1）", "labelNumber": 1, "labelCell": { "sheet": "學習單", "row": 5, "column": 7, "a1": "G5" }, "answerCell": { "sheet": "學習單", "row": 5, "column": 8, "a1": "H5" }, "originalValue": null, "description": "根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？" },
        { "order": 2, "label": "（2）", "labelNumber": 2, "labelCell": { "sheet": "學習單", "row": 6, "column": 7, "a1": "G6" }, "answerCell": { "sheet": "學習單", "row": 6, "column": 8, "a1": "H6" }, "originalValue": null, "description": "而他安裝的 Windows 負責管理電腦的軟硬體資源，這種系統軟體統稱為什麼？" }
      ]
    }
  ],
  "stats": { "questionCount": 4, "singleCount": 2, "groupCount": 2, "answerCellCount": 6 },
  "warnings": []
}
```

## 狀態轉換

**匯入預覽**（只存在伺服器記憶體）：

```text
（讀取來源並解析）──► 預覽中 ──切換工作表──► 預覽中（以快照重新解析，不再連線）
                       │
                       ├──建立題目集（解析成功時）──► 已建立：產生題目集，移除預覽
                       ├──取消──────────────────────► 已移除：不留下任何資料
                       └──超過 30 分鐘或伺服器重新啟動──► 已過期
```

解析失敗（`result.ok === false`）的預覽不能建立題目集，但可以切換到其他工作表。

**題目集**：建立後內容不再改變（FR-020 不提供修改）。刪除時移除 JSON 檔與原始 .xlsx 檔（FR-025）。
002 會加入「已被活動使用」的狀態，並決定這種題目集能否刪除。

## 與其他子功能的關係

| 子功能 | 使用方式 |
|---|---|
| 002 活動同步 | 透過 `QuestionSetRepository.list()`、`get()` 選用題目集；活動保存題目集編號 |
| 003 搶答判定 | 以 `Question.number` 與 `SubQuestion.order` 識別作答單位（E1：題組的小題一起送出） |
| 004 結果與匯出 | 依 `source` 重新讀表，比對 `numberCell`、`answerCell` 與 `originalValue`（Q11）；寫入 `answerCell`：`labelCell` 與 `answerCell` 相同時寫成「標籤＋答案」，否則只寫答案、標籤格不動（Q7）；.xlsx 來源讀取 `storedFile` |
