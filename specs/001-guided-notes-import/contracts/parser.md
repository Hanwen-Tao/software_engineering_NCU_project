# Contract：Guided Notes 解析器

> 伺服器內部的純函式，所有解析規則（Q1～Q10）都在這裡實作。位於 `server/src/guided-notes/parser/`。
> 不讀檔、不連網、不讀取時間；同樣的輸入一定得到同樣的輸出。

## 函式

```ts
function parseGuidedNotes(grid: CellGrid, options?: Partial<ParseOptions>): ParseResult;
function detectHeader(grid: CellGrid, options?: Partial<ParseOptions>): HeaderLayout | null; // 供「預設工作表」使用
function normalizeQuestionNumber(raw: CellValue): number | null;
```

輸入輸出的欄位見 [data-model.md](../data-model.md) 的 CellGrid、ParseOptions、ParseResult。

## 規則與測試對照

每條規則至少一個正常案例與一個邊界案例（憲章原則六）。測試檔位於 `server/tests/unit/guided-notes/`。

| 規則 | 行為 | 正常案例 | 邊界案例 |
|---|---|---|---|
| Q1 找表頭（FR-007） | 前 20 列中第一個同時有題號與作答關鍵字的列；比對前 NFKC 正規化並去除空白；關鍵字可設定。題號欄、作答欄、題目欄必須是不同的欄：依題號、作答、題目的順序比對，已被認定為某一欄的儲存格不再比對其他關鍵字 | 表頭在第 4 列、第 2 列 | 表頭在第 21 列 → `HEADER_NOT_FOUND`；「題 號」「作　答」含空白仍找得到；自訂關鍵字「答案」；標題列「請依題號作答」只有一格，不算表頭 |
| Q2 欄位（FR-008） | 題號欄、作答範圍必要，題目欄可無；作答範圍是「作答」表頭格的合併範圍，其餘表頭格合併時取左上角的欄 | T1：B、C、G:H | 沒有題目欄 → 可匯入並有 `NO_QUESTION_COLUMN` 警告；「作答」表頭沒有合併 → 作答範圍只有一欄 |
| Q3 逐列掃描（FR-009） | 新題目、小題、空白列的判斷，見 research R-10 | T2 的題組（題號格 B5:B6 合併） | 題與題之間沒有空白列（T4）；兩列高單題仍是單題；整列合併的空白列略過 |
| Q4 題號正規化（FR-010） | 數值、`1`、`1.`、`１`、`Q1`、`第1題` → 整數 | T4 的 `4`、`5.`、`６`、`Q7`、`第8題` | `1.5`、`0`、`-1`、`說明` → 無法辨識 |
| Q5 作答格（FR-011） | 記錄工作表名稱與座標；合併時取左上角；有標籤時同時記錄標籤格 | G5:H5 → G5 | 作答格合併跨兩列 → 只算一個作答格 |
| Q6 題型（FR-012） | 一個作答格為單題，兩個以上為題組 | T2 第 1 題為題組 | 三個小題的題組（T4 第 3 題） |
| Q7 標籤與作答格（FR-013） | 作答欄的格子以「（n）」開頭是標籤格，保留原寫法；作答格是標籤格右邊、作答範圍內第一個空白格 | T2 第 1 題：標籤格 G5「（1）」、作答格 H5 | 半形 `(2)`；作答範圍只有一欄 → 作答格就是標籤格；`（1）已填` 且只有一欄 → `ANSWER_HAS_CONTENT`；標籤格右邊的格子已有內容 → 取該格並有 `ANSWER_HAS_CONTENT`；單題的作答格 G11:H11 合併 → 沒有標籤、作答格 G11 |
| Q8 標記（FR-014） | 有 `{{答}}` 就以標記格為作答格，題號仍依表頭；標籤取自標記格本身，沒有時取自同一列的標籤格 | T2 副本在 H5、H6、H8、H9、G11、G13 填 `{{答}}` → 作答格、標籤與 T2 相同 | 標記寫成 `（1）{{答}}` → 標籤取自標記格、`labelCell` 等於 `answerCell`；標記在第一題之前 → `ORPHAN_MARKER`；某題沒有標記 → `QUESTION_WITHOUT_MARKER` |
| Q9 預覽資訊（FR-016、FR-018） | 統計數字與警告 | T1：6 題、6 單題 | 題號 1、2、4 → `NUMBER_GAP` 列出 3；題目欄為空 → `EMPTY_DESCRIPTION` |
| Q10 錯誤（FR-017） | 找不到表頭、0 題、題號重複 → `ok: false` | T5 兩份 | 表頭以下全空 → `NO_QUESTIONS`；三個題號重複 → 每個重複題號一則錯誤 |
| FR-019 無法辨識的題號 | 略過該列與其後的小題列，直到下一個可辨識題號；警告列出儲存格與原值 | 「說明」列與它下面的兩列被略過，其餘題目照常 | 最後一題之後的「（以下空白）」 |

## 測試資料比對

`server/tests/integration/guided-notes-fixtures.test.ts` 以測試專用 `XlsxSource` 讀 `tests/fixtures/guided-notes/` 的 T1～T6（含 Q8 標記 fixture），
比對 `tests/fixtures/guided-notes/expected.json`（README 預期結果的機器可讀版本）：題數、題型、每個小題的作答格
A1 座標、標籤格 A1 座標與標籤、錯誤代碼與相關儲存格必須完全相同（SC-001、SC-002）。

## 效能

以程式產生 100 題（含 20 題三個小題的題組）的網格，`parseGuidedNotes` 必須在 1 秒內完成（SC-003 的 3 秒包含
讀取來源與網路，解析本身要遠低於此）。
