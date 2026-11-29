# Data Model: 結果與匯出

> 沿用 001 的題目集（`QuestionSet`、`Question`、`SubQuestion`、`CellRef`）、002 的活動與快照、003 的事件紀錄與排名規則介面、
> 005 的最終順位與說明句子。這裡只列 004 新增或修改的部分。結果不保存（FR-003），只有匯出備份寫成檔案。

## 結果（不保存，research R-01）

由 `rankingRuleFor(activity).rank({ events, questionNumbers, groups })` 重算。004 不另外判定成功組。

### 老師版

沿用 003／005 的 `TeacherQuestionAnswers`（`winnerGroupId`、`noWinnerNote`、`entries[]`：`groupId`、`position`、`finalPosition`、
`skipped`、`note`、`answers`、`submittedAt`），不新增欄位。結果頁在「已結束」時直接使用老師快照的 `answers`。

### PublicQuestionResult（學生版與大螢幕版，`shared/src/results.ts`）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `questionNumber` | 正整數 | 依回合題目順序 |
| `winner` | `{ groupId, answers: string[] }` 或 `null` | 成功組與它正規化後的答案（依小題順序） |
| `ranking` | `{ groupId, position }[]` | 所有被接受提交的組（含成功組），依原始順位；**沒有答案** |
| `noWinnerNote` | `string` 或 `null` | 有提交但沒有成功組時的原因（005 的句子）；其他情況為 `null` |

- strict schema：多出任何欄位就解析失敗（SC-007）。
- 「沒有組別送出」⇔ `ranking` 是空陣列（畫面自己產生文字）。
- 不變條件：`winner` 不是 `null` 時，`winner.groupId` 出現在 `ranking`；`winner` 與 `noWinnerNote` 不會同時不是 `null`。

### SubmittedCount（大螢幕版，E4-3）

`{ questionNumber: 正整數, count: 非負整數 }`：該題被接受的提交數，依回合題目順序每題一筆。不含組名、答案與順位（FR-021）。

## 快照的修改（`shared/src/realtime.ts`）

| 快照 | 新欄位 | 內容 |
|---|---|---|
| `StudentSnapshot` | `results: PublicQuestionResult[] \| null` | 只有 `phase` 是 `ended` 時是陣列（FR-002、R9） |
| `ScreenSnapshot` | `submittedCounts: SubmittedCount[]` | 每個階段都有（準備中全部是 0） |
| `ScreenSnapshot` | `results: PublicQuestionResult[] \| null` | 只有 `phase` 是 `ended` 時是陣列（FR-022） |

大螢幕版本號：`1 + 階段切換數 + 規則更改數 + 被接受的提交數`（research R-03），只會遞增、重新啟動後重算出相同的值。
學生版與老師版的版本號不變。

## 寫回計畫 WritePlan（`server/src/export/write-plan.ts`，記憶體）

```ts
interface WritePlanCell {
  a1: string;                    // 作答格，例如 "H5"（工作表名稱在計畫上）
  questionNumber: number;
  subQuestionOrder: number;
  label: string | null;          // 001 的標籤原文，例如「（1）」
  current: CellValue;            // 重新讀取時的內容
  next: string;                  // 即將寫入的文字
  overwrites: boolean;           // current 不是空白且與 next 不同
}
interface WritePlan {
  sheetName: string;
  cells: WritePlanCell[];        // 依題號、小題
  skipped: { questionNumber: number; reason: string }[];   // Q13
}
```

`next` 的產生規則（research R-05）依序判斷：

1. 基準值（備份中有原值時用原值，否則用 `current`）是含有 `{{答}}` 的文字 → 以答案取代第一個標記、保留前後文字（Q8）。
2. 標籤格與作答格是同一格 → `${label}${answer}`（Q7）。
3. 其他 → 答案本身。

`skipped.reason`：沒有被接受的提交時為「沒有組別送出」，否則為 005 的 `noWinnerNote`。

## 定位比對結果 RelocationDifference（`shared/src/api/export.ts`）

| 欄位 | 說明 |
|---|---|
| `questionNumber` | 題號；工作表層級的差異為 `null` |
| `cell` | 相關的儲存格 A1；沒有時為 `null` |
| `message` | 繁體中文說明，例如「第 2 題（1）的作答格：匯入時是 H6，現在是 H7」 |

比對項目（research R-04）：工作表（以 gid 尋找、名稱相同）、解析是否成功、題號清單、每題的題號格、題型、小題數、
每個小題的標籤、標籤格、作答格。差異清單不是空的就回覆 `EXPORT_MISMATCH`，`details.differences` 是這個清單。

## 匯出備份 ExportRecord（`data/exports/<活動編號>.json`，research R-07）

```json
{
  "schemaVersion": 1,
  "activityId": "…",
  "spreadsheetId": "…",
  "sheetId": 0,
  "sheetName": "學習單",
  "originals": { "H5": null, "H6": "原本的文字" },
  "written": { "H5": "CPU", "H6": "作業系統" },
  "history": [ { "kind": "export", "at": "2026-11-29T08:00:00.000Z", "cellCount": 2 } ]
}
```

- `originals`：每個寫過的格子**第一次匯出前**的值（`CellValue`：文字、數字、布林或 `null`）。再次匯出只加入新的格子，不覆蓋（FR-011）。
- `written`：最後一次匯出寫入的內容；還原後為 `null`。
- `history`：每次匯出（`export`）與還原（`restore`）的時間與格數，依時間排序。
- 先寫暫存檔再改名（約定 4）；讀檔以 zod 驗證，格式不對時記錄 log 並視為沒有備份（不刪檔）。
- 確認匯出時，**先**更新 `originals` 並寫檔，**再**寫入試算表；成功後才更新 `written` 與 `history`（spec 邊界情況：寫入途中斷線仍可還原）。

## 還原計畫 RestorePlan（記憶體）

```ts
interface RestorePlanCell {
  a1: string;
  current: CellValue;            // 重新讀取時的內容
  written: string | null;        // 最後一次匯出寫入的內容
  original: CellValue;           // 第一次匯出前的值，還原時寫回
  modified: boolean;             // current 與 written 不同（匯出後被人工修改，Q12）
}
```

## PlanStore（`server/src/export/plan-store.ts`）

`{ id: randomUUID, kind: 'export' | 'restore', activityId, expiresAt, plan }`。有效 10 分鐘、確認時取出即刪除；找不到、過期、
屬於別的活動或種類不符 → `EXPORT_PLAN_NOT_FOUND`（research R-09）。

## 結果 CSV 列（`server/src/results/results-csv.ts`，research R-10）

| 欄 | 內容 |
|---|---|
| 題號 | 題號 |
| 小題 | 單題空白；題組為 001 的標籤原文，沒有標籤時「（n）」 |
| 組別 | 組名；沒有組別送出的列空白 |
| 答案 | 該小題正規化後的答案；以「=」「+」「-」「@」開頭時前面加 `'` |
| 原始順位 | `position` |
| 最終順位 | `finalPosition`；被跳過時空白 |
| 是否成功 | 「是」或「否」 |
| 送出時間 | `YYYY-MM-DDTHH:mm:ss+08:00`（`formatTaipeiIsoSeconds`） |
| 說明 | 005 的說明句子；沒有成功組時為 `noWinnerNote`；沒有組別送出的列為「沒有組別送出」 |

列的順序依 FR-015：題號（回合順序）→ 小題 → 原始順位。UTF-8 BOM、CRLF、RFC 4180 引號（含逗號、雙引號、換行時加引號，雙引號重複）。
