# 001 implement：Phase 2 Foundational 與 Phase 3 解析器（2026-10-22，Claude）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：依使用者 10/22 選擇的「改成合併前勾完」（憲章品質關卡 1 修訂），在組員勾選 checklist 之前先實作 001。本檔涵蓋 tasks.md 的 Phase 2（T018～T030）與 Phase 3（T031～T045）：先寫測試、確認失敗，再寫實作；每個 Phase 結束時執行 typecheck、npm test 與機敏資料檢查。中間因對話過長由系統自動摘要一次，摘要不列出。

### 執行指令：Run implement prerequisites and checklist status　2026-10-22 12:19:49

```bash
pwsh -NoProfile -File .specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks && for f in specs/001-guided-notes-import/checklists/*.md; do t=$(grep -cE '^\s*- \[( |x|X)\]' $f); c=$(grep -cE '^\s*- \[(x|X)\]' $f); echo "$f total=$t checked=$c unchecked=$((t-c))"; done; grep -n "before_implement" -A8 .specify/extensions.yml | head -12
```

結果：
```
{"FEATURE_DIR":"/home/claude/software_engineering_ncu_project/specs/001-guided-notes-import","AVAILABLE_DOCS":["research.md","data-model.md","contracts/","quickstart.md","tasks.md"]}
specs/001-guided-notes-import/checklists/requirements-quality.md total=44 checked=0 unchecked=44
specs/001-guided-notes-import/checklists/requirements.md total=16 checked=16 unchecked=0
51:  before_implement:
52-  - extension: git
53-    command: speckit.git.commit
54-    enabled: true
55-    optional: true
56-    priority: 10
57-    prompt: Commit outstanding changes before implementation?
58-    description: Auto-commit before implementation
59-    condition: null
```

### 執行指令：Commit the gate update, push, and read Phase 1-2 tasks　2026-10-22 12:19:58

```bash
git add specs/001-guided-notes-import/tasks.md && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -m "docs(001): tasks 的 Gate 依修訂後的憲章品質關卡 1 改寫

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe" && git push -q origin 001-guided-notes-import 2>&1 | grep -v "moved\|new location\|^remote: *$"; sed -n '29,92p' specs/001-guided-notes-import/tasks.md
```

結果：
```
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
## Phase 1: Setup（專案骨架與 CI，對應路線圖 G2）

**Purpose**：建立全專案共用的 npm workspaces、TypeScript、前後端骨架、測試工具與 CI（plan「全專案共用約定」）

- [X] T001 建立根目錄 `package.json`：`"private": true`、`"type": "module"`、`workspaces: ["shared", "server", "web"]`、`engines.node: ">=22.22"`；scripts：`dev`（concurrently 同時執行 server 與 web 的 dev）、`build`（`npm run typecheck` 後 `npm run build -w web`）、`start`（`npm run start -w server`）、`test`（`vitest run`）、`test:e2e`（`playwright test`）、`typecheck`（三個套件各自 `tsc --noEmit`）、`check:secrets`（`node scripts/check-secrets.mjs`）；devDependencies：typescript `~6.0.3`、vitest `^5`、@playwright/test `^1.64`、concurrently `^10`、@types/node `^22`
- [X] T002 建立 `tsconfig.base.json`：`strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`、`verbatimModuleSyntax`、`erasableSyntaxOnly`、`module: "ESNext"`、`moduleResolution: "bundler"`、`target: "ES2023"`、`skipLibCheck`、`noEmit`（research R-01）
- [X] T003 [P] 建立 `shared/package.json`（名稱 `@buzzer/shared`，`exports: { ".": "./src/index.ts" }`，dependencies：zod `^4`）、`shared/tsconfig.json`（繼承 base）、`shared/src/index.ts`
- [X] T004 [P] 建立 `server/package.json`（名稱 `@buzzer/server`；dependencies：@buzzer/shared、express `^5.3`、socket.io `^4.8`、@googleapis/sheets `^18`、google-auth-library `^11`、exceljs `4.4.0`、zod `^4`、pino `^10`、tsx `^4`；devDependencies：@types/express `^5`、supertest `^7`、@types/supertest；scripts：`dev` 為 `tsx watch src/index.ts`、`start` 為 `tsx src/index.ts`
…（以下省略 8057 字元）
```

### 執行指令：Read the source contract, TS configs and fixtures list　2026-10-22 12:20:06

```bash
cat specs/001-guided-notes-import/contracts/guided-notes-source.md && cat tsconfig.base.json shared/tsconfig.json server/tsconfig.json tsconfig.json vitest.config.ts && ls tests/fixtures/guided-notes/
```

結果：
```
# Contract：學習單來源與儲存格網格

> 伺服器內部介面。Google 試算表與 .xlsx 兩種來源都實作 `GuidedNotesSource`，輸出相同格式的儲存格網格，
> 再交給同一個解析器（組件圖的「學習單來源」介面；FR-004、E4-4）。004 匯出前重新讀表（Q11）時也使用這個介面。

## 介面

'''ts
interface GuidedNotesSource {
  /** 唯讀地讀出整份活頁簿：所有工作表的值與合併範圍。 */
  readWorkbook(): Promise<WorkbookSnapshot>;
}
'''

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
…（以下省略 2641 字元）
```

> （2026-10-22 12:21:31：對話過長，之前的內容由系統自動摘要後接續，摘要不列出。）

### 執行指令：Check repo state and existing files　2026-10-22 12:21:34

```bash
git status --short | head; git branch --show-current; git log --oneline -3; ls shared/src server/src server/tests 2>/dev/null; ls specs/001-guided-notes-import specs/001-guided-notes-import/contracts
```

結果：
```
001-guided-notes-import
1e1946b docs(001): tasks 的 Gate 依修訂後的憲章品質關卡 1 改寫
d22cb90 merge: 把修訂後的憲章（品質關卡 1 改為勾選完畢才可以合併）帶進 001
8fa0bbf docs(000): 加入憲章修訂的 AI 對話紀錄
server/src:
app.ts
http
index.ts
realtime

server/tests:
integration

shared/src:
index.ts
realtime.ts
specs/001-guided-notes-import:
checklists
contracts
data-model.md
plan.md
quickstart.md
research.md
spec.md
tasks.md

specs/001-guided-notes-import/contracts:
guided-notes-source.md
parser.md
teacher-api.md
```

### 執行指令：Show Phase 2 task list　2026-10-22 12:21:36

```bash
sed -n '/Phase 2/,/Phase 3/p' specs/001-guided-notes-import/tasks.md
```

結果：
```
## Phase 2: Foundational（共用型別、儲存格網格、xlsx 來源）

**Purpose**：所有 user story 都需要的型別、設定、錯誤處理，以及讓自動測試能讀測試資料的 xlsx 來源

**⚠️ CRITICAL**：這個階段完成前，不能開始任何 user story

- [ ] T018 [P] 建立 `shared/src/cell-ref.ts`：`CellRef` schema（`sheet` 非空字串；`row`、`column` 為正整數；`a1` 由 `column`、`row` 產生，例如 `G5`）、`cellRef(sheet, row, column)`、`columnToLetters`、`lettersToColumn`、`parseA1`；並寫 `shared/tests/unit/cell-ref.test.ts`（1→A、26→Z、27→AA、702→ZZ、703→AAA，以及往返轉換）
- [ ] T019 [P] 建立 `shared/src/guided-notes.ts`：依 data-model.md 定義 `CellValue`、`HeaderLayout`（`mode: 'header' | 'marker'`、`questionColumn: number | null`、`answerColumnEnd ≥ answerColumn`）、`QuestionType`（`'single' | 'group'`）、`SubQuestion`（`order` 從 1 起算、`label: string | null`、`labelNumber: number | null`、`labelCell: CellRef | null`（有標籤時必填）、`description: string | null`）、`Question`（`number` 正整數、`subQuestions` 至少一個）、`IssueCode`（data-model 表格的 11 種）、`ParseIssue`（`severity: 'error' | 'warning'`）、`ParseStats`、`ParseResult`（以 `ok` 區分成功與失敗）的 zod schema 與型別
- [ ] T020 [P] 建立 `shared/src/question-set.ts`：`SourceInfo`（`kind: 'google'` 含 `spreadsheetId`、`spreadsheetTitle`、`sheetName`、`sheetId`；`kind: 'xlsx'` 含 `fileName`、`sheetName`、`storedFile`）、`QuestionSet`（`schemaVersion: 1`；`name` 去除前後空白後 1～100 字；`questions` 至少一題且題號不可重複；每個 `answerCell.sheet` 等於 `source.sheetName`）、`QuestionSetSummary`（`id`、`name`、`importedAt`、`sourceKind`、`sourceTitle`、`sheetName`、`questionCount`、`groupCount`）
- [ ] T021 [P] 建立 `shared/src/api/errors.ts`（contracts/teacher-api.md 錯誤代碼表的全部代碼，
…（以下省略 2814 字元）
```

### 執行指令：Read 001 data model　2026-10-22 12:21:40

```bash
cat specs/001-guided-notes-import/data-model.md
```

結果：
```
# Data Model：001 Guided Notes 匯入

> Phase 1 產出。實體與 spec 的 Key Entities、類別圖 `diagrams/001-import-class.puml` 一一對應。
> 型別以 zod schema 定義在 `shared/src/`，以下欄位名稱就是程式中的名稱。座標一律從 1 起算。

## 實體與類別圖對照

| spec 的實體 | 類別圖 | 程式型別 | 位置 |
|---|---|---|---|
| 學習單來源 | 學習單來源 GuidedNotesSource | `GuidedNotesSource` | `server/src/guided-notes/source.ts` |
| （來源的讀取結果） | 活頁簿快照 WorkbookSnapshot、工作表快照 SheetSnapshot | `WorkbookSnapshot`、`SheetSnapshot` | `server/src/guided-notes/source.ts` |
| 工作表內容（儲存格網格） | 儲存格網格 CellGrid、合併範圍 MergedRange | `CellGrid`、`MergedRange`、`CellValue` | `server/src/guided-notes/cell-grid.ts` |
| 儲存格位置 | 儲存格位置 CellRef | `CellRef` | `shared/src/guided-notes.ts` |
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

`string
…（以下省略 8307 字元）
```

### 執行指令：Read teacher API contract　2026-10-22 12:21:40

```bash
cat specs/001-guided-notes-import/contracts/teacher-api.md
```

結果：
```
# Contract：老師端匯入 API

> 001 對外提供的 HTTP 介面。所有路徑都在 `/api/teacher` 之下，002 會在這個前綴加上老師 PIN 驗證（R1）。
> 請求與回應都是 JSON（上傳 .xlsx 除外）。型別與 zod schema 定義在 `shared/src/api/import.ts`、
> `shared/src/question-set.ts`，欄位說明見 [data-model.md](../data-model.md)。

## 共通規則

- 成功：`200`（讀取、預覽）、`201`（建立）、`204`（刪除、取消，無本文）。
- 錯誤一律回傳：

  '''json
  { "error": { "code": "SPREADSHEET_NOT_ACCESSIBLE", "message": "無法存取這份試算表。", "hint": "請把試算表共享給 quiz-import@example-project.iam.gserviceaccount.com（權限設為編輯者，之後匯出答案時需要寫入），再重新讀取。", "details": { "serviceAccountEmail": "quiz-import@example-project.iam.gserviceaccount.com" } } }
  '''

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
| `PREVIEW_NOT_FOUND` | 404 | 預覽不存在或已過期（30 分鐘） 
…（以下省略 3830 字元）
```

### 執行指令：Read source contract and fixtures README　2026-10-22 12:21:42

```bash
cat specs/001-guided-notes-import/contracts/guided-notes-source.md; cat tests/fixtures/guided-notes/README.md
```

結果：
```
# Contract：學習單來源與儲存格網格

> 伺服器內部介面。Google 試算表與 .xlsx 兩種來源都實作 `GuidedNotesSource`，輸出相同格式的儲存格網格，
> 再交給同一個解析器（組件圖的「學習單來源」介面；FR-004、E4-4）。004 匯出前重新讀表（Q11）時也使用這個介面。

## 介面

'''ts
interface GuidedNotesSource {
  /** 唯讀地讀出整份活頁簿：所有工作表的值與合併範圍。 */
  readWorkbook(): Promise<WorkbookSnapshot>;
}
'''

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
…（以下省略 3959 字元）
```

### 執行指令：Show package manifests and skeleton sources　2026-10-22 12:21:45

```bash
cat package.json shared/package.json server/package.json; cat server/src/app.ts server/src/index.ts shared/src/index.ts; ls server/src/http server/src/realtime; ls server/tests/integration; cat vitest.config.ts
```

結果：
```
{
  "name": "classroom-buzzer",
  "version": "0.1.0",
  "private": true,
  "description": "Vibe Coding 課堂搶答系統（SpecKit 組）",
  "type": "module",
  "workspaces": [
    "shared",
    "server",
    "web"
  ],
  "engines": {
    "node": ">=22.22"
  },
  "scripts": {
    "dev": "concurrently --kill-others-on-fail --names server,web --prefix-colors blue,green \"npm run dev -w server\" \"npm run dev -w web\"",
    "build": "npm run typecheck && npm run build -w web",
    "start": "npm run start -w server",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "typecheck": "tsc --noEmit -p tsconfig.json && npm run typecheck --workspaces",
    "check:secrets": "node scripts/check-secrets.mjs"
  },
  "devDependencies": {
    "@playwright/test": "^1.64.1",
    "@types/node": "^22.20.5",
    "concurrently": "^10.0.6",
    "typescript": "~6.0.3",
    "vitest": "^5.0.5"
  },
  "overrides": {
    "exceljs": {
      "uuid": "^11.1.1"
    }
  }
}
{
  "name": "@buzzer/shared",
  "version": "0.1.0",
  "private": true,
  "description": "前後端共用的型別與 zod schema",
  "type": "module",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "typecheck": "tsc --noEmit -p tsconfig.json"
  },
  "dependencies": {
    "zod": "^4.6.7"
  }
}
{
  "name": "@buzzer/server",
  "version": "0.1.0",
  "private": true,
  "description": "課堂搶答系統的伺服器（Express + Socket.IO）",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "start": "tsx src/index.ts",
    "typecheck": "tsc --no
…（以下省略 2771 字元）
```

### 執行指令：List research section headings　2026-10-22 12:21:47

```bash
grep -n '^## \|^### ' specs/001-guided-notes-import/research.md | head -40
```

結果：
```
8:## 摘要
37:## R-01 執行環境與語言
51:## R-02 專案結構：npm workspaces
61:## R-03 後端執行方式：tsx
71:## R-04 HTTP 框架：Express 5
81:## R-05 即時同步：Socket.IO 骨架
89:## R-06 前端：React + Vite + Tailwind CSS
98:## R-07 共用型別與輸入驗證：zod
105:## R-08 讀取 Google 試算表
134:## R-09 讀取 .xlsx：exceljs
149:## R-10 解析器設計
181:## R-11 文字正規化
193:## R-12 標記模式的表頭
204:## R-13 預覽暫存
215:## R-14 資料保存：JSON 檔
227:## R-15 檔案上傳
236:## R-16 設定
250:## R-17 Logging
258:## R-18 測試
277:## R-19 單一連接埠
286:## R-20 CI
295:## R-21 機敏資料檢查
306:## R-22 識別碼、時間與綁定位址
```

### 執行指令：Read research R-07..R-09, R-15..R-17, R-22　2026-10-22 12:21:49

```bash
sed -n '98,148p;227,258p;306,330p' specs/001-guided-notes-import/research.md
```

結果：
```
## R-07 共用型別與輸入驗證：zod

- **Decision**：zod 4。`shared/` 定義 API 請求與回應、題目集檔案的 schema，型別以 `z.infer` 產生，
  前後端共用同一份定義。伺服器用 schema 驗證所有請求內容，以及從 `data/` 讀回的題目集檔案。
- **Rationale**：型別與執行期驗證只寫一次；`data/` 的檔案可能被手動改壞，讀取時驗證可以給出清楚的錯誤。
- **Alternatives considered**：手寫型別守衛（容易和型別定義不一致）；JSON Schema + ajv（要另外產生 TypeScript 型別）。

## R-08 讀取 Google 試算表

- **Decision**：
  - 套件：`@googleapis/sheets` 18（只含 Sheets API 的子套件）與 `google-auth-library` 11。
  - 驗證：`new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] })`。金鑰檔路徑
    由 `GOOGLE_APPLICATION_CREDENTIALS` 指定，google-auth-library 會自動讀取。本子功能只要求唯讀權限，
    從權限層面保證不會修改試算表（FR-005）；004 需要寫入時再另外建立具寫入權限的用戶端。
  - 讀取：一次呼叫 `spreadsheets.get`，設定 `includeGridData: true`，並用 `fields` 只取需要的欄位：
    `properties.title,sheets(properties(sheetId,title,index,hidden),merges,data(startRow,startColumn,rowData(values(effectiveValue,formattedValue))))`。
    一次就拿到所有工作表的值與合併範圍，可以：(1) 找出「第一個偵測得到表頭的工作表」作為預設（FR-002）；
    (2) 老師切換工作表時不必再連線；(3) 預覽內容是同一個時間點的快照。
  - 轉換：Google 的合併範圍（`GridRange`）是從 0 起算、結束位置不含；轉成儲存格網格時改成從 1 起算、
    結束位置包含。`effectiveValue` 的 `numberValue`、`stringValue`、`boolValue` 直接對應數值、文字、布林值；
    `errorValue` 改用 `formattedValue`（例如 `#REF!`）當作文字。合併範圍內非左上角的格子，Google 原本就回傳空值。
  - 網址：接受 `https://docs.google.com/spreadsheets/d/<ID>/...`，以及帳號切換時出現的 `/spreadsheets/u/<n>/d/<ID>/...`；
    從 `#gid=` 或 `?gid=` 取出工作表代碼，用來預選工作表（FR-001）。
  - 逾時與錯誤：每次呼叫設定 15 秒逾時。403、404 一律顯示「無法存取試算表」並附上服務帳號 email
    （從金鑰檔的 `client_email` 取得；email 不是機敏資料，但金鑰檔其他內容絕不顯示或記錄）；逾時顯
…（以下省略 2992 字元）
```

### 執行指令：Check installed deps and shared conventions　2026-10-22 12:21:51

```bash
ls node_modules | head -3; node -e "for (const p of ['exceljs','pino','zod','express']) console.log(p, require('./node_modules/'+p+'/package.json').version)"; node --version; grep -n '全專案共用約定' -A 30 specs/001-guided-notes-import/plan.md | head -60
```

結果：
```
@asamuzakjp
@babel
@bramus
exceljs 4.4.0
pino 10.4.0
zod 4.6.7
express 5.3.0
v22.22.0
7:**Note**: 這是整個系統的第一個子功能，本 plan 同時定下全專案共用的技術架構與目錄結構（見「全專案共用約定」），
8-002～006 沿用。以 `diagrams/001-import-*.puml` 三張圖作為主要藍圖（憲章原則十）。
9-
10-## Summary
11-
12-老師貼上 Google 試算表網址或上傳 .xlsx，系統讀出整份活頁簿的值與合併範圍，轉成相同格式的「儲存格網格」，
13-交給一個不依賴網路的純函式解析器：依表頭關鍵字（或 `{{答}}` 標記）找出題號欄與作答格，逐列辨識單題、題組與
14-空白列，產生預覽。老師確認後，伺服器依預覽快照建立題目集，保存成本機 JSON 檔（.xlsx 另存原始檔），供 002 選用、
15-004 匯出。技術上採 TypeScript + npm workspaces（`shared/`、`server/`、`web/`）、Express 5 + Socket.IO 骨架、
16-React 19 + Vite + Tailwind CSS；研究用原型已確認解析演算法對 T1～T5 六份測試資料的結果與預期完全相同
17-（[research.md](./research.md) R-10）。
18-
19-## Technical Context
20-
21-**Language/Version**: TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.22 以上
22-
23-**Primary Dependencies**：
24-
25-- 後端：express 5.3、socket.io 4.8、@googleapis/sheets 18、google-auth-library 11、exceljs 4.4.0、zod 4、pino 10、tsx 4
26-- 前端：react 19.3、react-dom 19.3、react-router 8、vite 8、@vitejs/plugin-react 6、tailwindcss 4.3、@tailwindcss/vite 4.3
27-- 共用：zod 4（`shared/` 的 schema 與型別）
28-- 開發：typescript 6.0、vitest 5、supertest 7、@testing-library/react 16、jsdom、@playwright/test 1.64、concurrently 10、@types/node 22
29-
30-**Storage**：本機 JSON 檔，`data/question-sets/<編號>.json`，.xlsx 來源另存 `<編號>.source.xlsx`（`data/` 不進版控）；
31-未確認的匯入預覽只存在伺服器記憶體（30 分鐘到期）
32-
33-**Testing**：Vitest（單元、測試資料比對、整合、元件）、supertest（HTTP）、@testing-library/react + jsdom（元件）、
34-Playwright（端對端，Chromium）；測試資料 `tests/fixtures/`，自動測試不連線到 Google
35-
36-**Target
…（以下省略 1394 字元）
```

### 執行指令：Check schema naming conventions and tsconfigs　2026-10-22 12:22:04

```bash
grep -rhoE '[A-Z][A-Za-z]+Schema\b' specs/ docs/ | sort | uniq -c | sort -rn | head -20; cat shared/src/realtime.ts; cat shared/tsconfig.json server/tsconfig.json tsconfig.json; ls shared server; cat .env.example 2>/dev/null
```

結果：
```
/**
 * Socket.IO 事件型別，伺服器與各種畫面共用（research R-05）。
 *
 * 001 只建立連線，還沒有任何事件；002 起在這兩個介面加入活動、搶答等事件。
 */

/** 伺服器送給畫面的事件。 */
export interface ServerToClientEvents {}

/** 畫面送給伺服器的事件。 */
export interface ClientToServerEvents {}
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "types": []
  },
  "include": ["src", "tests"]
}
{
  "extends": "../tsconfig.base.json",
  "compilerOptions": {
    "types": ["node"]
  },
  "include": ["src", "tests"]
}
{
  "extends": "./tsconfig.base.json",
  "compilerOptions": {
    "types": ["node"]
  },
  "include": ["vitest.config.ts", "playwright.config.ts", "e2e"]
}
server:
package.json
src
tests
tsconfig.json

shared:
package.json
src
tsconfig.json
# 課堂搶答系統的設定範本。
# 使用方式：複製一份並改名為 .env（PowerShell：Copy-Item .env.example .env），再依需要修改。
# .env 不會被提交到 Git（已列在 .gitignore）。這個範本只能放預設值，不得放任何真實的金鑰或密碼。

# 伺服器的連接埠
PORT=3000

# 伺服器綁定的位址。預設只允許本機連線；要讓同一網路的其他電腦連線時才改成 0.0.0.0
HOST=127.0.0.1

# 題目集等資料的存放資料夾，相對路徑以 repo 根目錄為準
DATA_DIR=data

# 記錄等級：fatal、error、warn、info、debug、trace
LOG_LEVEL=info

# Google 服務帳號金鑰檔（JSON）的完整路徑。只匯入 .xlsx 時可以留空。
# 金鑰檔必須放在 repo 以外，例如 C:\Users\<你的帳號>\.secrets\buzzer-sa.json
# 不要把金鑰檔放進這個資料夾，也不要把金鑰內容貼到任何對話、文件或群組。
GOOGLE_APPLICATION_CREDENTIALS=

# 辨識學習單表頭的關鍵字，多個關鍵字用逗號分隔（FR-007）
# 題號欄
GN_NUMBER_KEYWORDS=題號
# 題目欄（找不到時仍可匯入）
GN_QUESTION_KEYWORDS=題目
# 作答欄
GN_ANSWER_KEYWORDS=作答
```

### 執行指令：Read static-web, socket, app test, base tsconfig　2026-10-22 12:23:04

```bash
cat server/src/http/static-web.ts server/src/realtime/socket.ts server/tests/integration/app.test.ts tsconfig.base.json; ls web/tests web/src; cat .gitignore | head -40
```

結果：
```
import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import express from 'express';

/**
 * 正式執行時由同一個連接埠提供前端（research R-19）。
 * 非 /api、/socket.io、沒有副檔名的 GET 請求都回傳 index.html，交給前端路由處理；
 * 有副檔名但找不到的檔案（例如舊版的 /assets/x.js）回傳 404，不回傳 index.html。
 */
export function serveWeb(app: express.Express, distDir: string | null): void {
  const indexFile = distDir === null ? null : join(distDir, 'index.html');

  if (distDir !== null && indexFile !== null && existsSync(indexFile)) {
    app.use(express.static(distDir, { index: false }));
    app.use((req, res, next) => {
      if (!isPageRequest(req)) {
        next();
        return;
      }
      res.sendFile(indexFile);
    });
    return;
  }

  app.use((req, res, next) => {
    if (!isPageRequest(req)) {
      next();
      return;
    }
    res
      .status(404)
      .type('text/plain; charset=utf-8')
      .send('前端還沒有建置。開發時請打開 http://localhost:5173；正式執行請先執行 npm run build，再執行 npm start。');
  });
}

function isPageRequest(req: express.Request): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return false;
  }
  const path = req.path;
  if (path === '/api' || path.startsWith('/api/') || path.startsWith('/socket.io/')) {
    return false;
  }
  return extname(path) === '';
}
import type { Server as HttpServer } from 'node:http';
import type { ClientToServerEvents, ServerToClientEvents } from '@buzzer/shared';
import { Server } from 'socket.io';

export type RealtimeServer = Server<Clien
…（以下省略 4012 字元）
```

### 執行指令：Check loadEnvFile precedence over existing env　2026-10-22 12:23:09

```bash
cd /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad && mkdir -p envtest && printf 'FOO=fromfile\nBAR=fromfile\n' > envtest/.env && FOO=fromenv node -e "process.loadEnvFile('envtest/.env'); console.log(process.env.FOO, process.env.BAR)"
```

結果：
```
fromenv fromfile
Shell cwd was reset to /home/claude/software_engineering_ncu_project
```

### Write：`/home/claude/software_engineering_ncu_project/shared/src/cell-ref.ts`　2026-10-22 12:23:21

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/shared/src/cell-ref.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/shared/src/guided-notes.ts`　2026-10-22 12:23:36

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/shared/src/guided-notes.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/shared/src/question-set.ts`　2026-10-22 12:23:45

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/shared/src/question-set.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Check constitution testing principle wording　2026-10-22 12:23:50

```bash
grep -n '測試\|TDD' .specify/memory/constitution.md | head -20
```

結果：
```
16:**理由**：兩個小組依同一份需求各自開發一套系統。來源編號是對照兩組行為、追溯文件與測試的共同語言；
46:- 解析與回寫 MUST 以多份不同版型的測試資料驗證，至少涵蓋官方範本與版型變形。
48:**理由**：課程規定不得以靜態方式匯入、匯出 Guided Notes，助教也會用另一份學習單測試；
56:- 這類資料 MUST NOT 出現在程式碼、文件、測試資料、log、AI 對話紀錄或提交紀錄中。
61:### 六、測試與雙重驗證 (Testing and Dual Verification)
65:- 每個功能 MUST 至少有一個正常案例與一個邊界案例的自動測試。
66:- 解析與判定邏輯 MUST 有單元測試。
67:- 跨角色的主要流程 MUST 有端對端測試（老師加至少兩組學生）。
69:- 每次實作完成 MUST 回報執行的測試指令與結果。
71:**理由**：程式由 AI 代理產生。自動測試確保行為正確，人工驗證確保符合課堂的真實使用情境，
82:**理由**：課程允許系統只在本機執行。保持簡單可以降低 Demo 與助教測試時出錯的機會；
133:  組員負責審查、決策與人工測試。
138:- **自動測試不連外部服務**：自動測試與 CI MUST NOT 連線到真實的 Google 服務，改用
139:  `tests/fixtures/` 中的測試資料；真實的試算表只用於人工測試。
148:     implement 可以在勾選前開始；勾選時發現的需求問題，依原則二先修改文件，再修改程式與測試。
150:  3. implement 一次只做一個 Phase，該 Phase 的測試通過後才能進入下一個。
152:  5. 人工測試紀錄、AI 對話紀錄與需求追溯表 MUST 在合併前更新。
```

### 執行指令：Create source and test directories　2026-10-22 12:23:53

```bash
mkdir -p /home/claude/software_engineering_ncu_project/shared/src/api /home/claude/software_engineering_ncu_project/shared/tests/unit /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes /home/claude/software_engineering_ncu_project/server/tests/helpers /home/claude/software_engineering_ncu_project/server/src/guided-notes
```

結果：
```
(Bash completed with no output)
```

### Write：`/home/claude/software_engineering_ncu_project/shared/src/api/errors.ts`　2026-10-22 12:23:58

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/shared/src/api/errors.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/shared/src/api/import.ts`　2026-10-22 12:24:07

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/shared/src/api/import.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/shared/src/index.ts`　2026-10-22 12:24:08

結果：
```
The file /home/claude/software_engineering_ncu_project/shared/src/index.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/shared/tests/unit/cell-ref.test.ts`　2026-10-22 12:24:19

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/shared/tests/unit/cell-ref.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/shared/tests/unit/schemas.test.ts`　2026-10-22 12:24:50

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/shared/tests/unit/schemas.test.ts (file state is current in your context — no need to Read it back)
```

### 進度清單　2026-10-22 12:24:54

```
001 程序开发（第 2 阶段起）

✓ 宪章关卡 1 改为「合并前勾完」（PR #4）
✓ 003 FR-023 澄清写进 spec（PR #9）
✱ 001 第 2 阶段：共用型别与 schema 已写好，正在写伺服器的设定、log、错误处理
○ 001 第 2 阶段：储存格网格与 xlsx 来源、测试资料的预期结果档
○ 跑 typecheck、测试、机敏资料检查，提交并推送 PR #6
○ 002 plan 的关卡文字跟着宪章修改（PR #8）
○ 001 第 3 阶段：解析器（T1～T5 全部通过）
```

結果：
```
Status updated.
```

### 執行指令：Run shared tests and typecheck　2026-10-22 12:24:55

```bash
npx vitest run --project shared 2>&1 | tail -25; npx tsc --noEmit -p shared/tsconfig.json 2>&1 | head -30
```

結果：
```
FAIL  |shared| tests/unit/cell-ref.test.ts > cellRef > schema 拒絕從 0 起算的座標
RangeError: 列號必須是正整數：0
 ❯ toA1 src/cell-ref.ts:49:11
     47| export function toA1(row: number, column: number): string {
     48|   if (!Number.isInteger(row) || row < 1) {
     49|     throw new RangeError(`列號必須是正整數：${row}`);
       |           ^
     50|   }
     51|   return `${columnToLetters(column)}${row}`;
 ❯ Object.z.object.refine.message [as fn] src/cell-ref.ts:61:31
 ❯ inst._zod.check ../node_modules/zod/v4/core/schemas.js:2614:23
 ❯ runChecks ../node_modules/zod/v4/core/schemas.js:51:35
 ❯ inst._zod.run ../node_modules/zod/v4/core/schemas.js:118:20
 ❯ Module.<anonymous> ../node_modules/zod/v4/core/parse.js:43:32
 ❯ _.safeParse ../node_modules/zod/v4/classic/schemas.js:141:22
 ❯ tests/unit/cell-ref.test.ts:74:26

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed | 1 passed (2)
      Tests  1 failed | 51 passed (52)
   Start at  12:25:01
   Duration  676ms (transform 42%, import 41%, tests 15%, worker 2%)
```

### Edit：`/home/claude/software_engineering_ncu_project/shared/src/cell-ref.ts`　2026-10-22 12:25:08

結果：
```
The file /home/claude/software_engineering_ncu_project/shared/src/cell-ref.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

### Edit：`/home/claude/software_engineering_ncu_project/shared/src/cell-ref.ts`　2026-10-22 12:25:09

結果：
```
The file /home/claude/software_engineering_ncu_project/shared/src/cell-ref.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

### 執行指令：Rerun shared tests and typecheck　2026-10-22 12:25:14

```bash
npx vitest run --project shared 2>&1 | tail -6; npx tsc --noEmit -p shared/tsconfig.json 2>&1 | head -30
```

結果：
```
Test Files  2 passed (2)
      Tests  52 passed (52)
   Start at  12:25:22
   Duration  374ms (import 46%, transform 28%, tests 23%, worker 3%)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/config.test.ts`　2026-10-22 12:27:28

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/config.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/logger.test.ts`　2026-10-22 12:27:34

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/logger.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Read secret-check script patterns　2026-10-22 12:27:37

```bash
sed -n '1,80p' scripts/check-secrets.mjs
```

結果：
```
#!/usr/bin/env node
// 提交前檢查機敏資料（憲章原則五、research R-21）。用法：npm run check:secrets
//
// 檢查範圍是 Git 會追蹤的檔案：已提交、已暫存，以及還沒加入但沒有被 .gitignore 排除的新檔。
// 權杖類樣式要求前綴後面接著真正的金鑰字元，避免文件或 AI 對話紀錄裡出現的檢查指令本身被誤判。
// PEM 私鑰的本體在標記的下一行，逐行檢查看不到，所以標記本身就算命中；文件需要提到時請改寫成文字說明。
// private_key 欄位要求值是 PEM 私鑰，測試用的假金鑰檔（值不是私鑰）不會被誤判。
// 找到時只印出檔名、行號與樣式名稱，不印出內容，避免金鑰再被複製到終端機或 CI 紀錄。

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PATTERNS = [
  { name: '私鑰（PEM）', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: '服務帳號金鑰檔的 private_key 欄位', regex: /"private_key"\s*:\s*"-----BEGIN/ },
  { name: 'GitHub 權杖（ghp_）', regex: /ghp_[A-Za-z0-9]{36}/ },
  { name: 'GitHub 權杖（github_pat_）', regex: /github_pat_[A-Za-z0-9_]{22,}/ },
  { name: 'Anthropic API 金鑰', regex: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { name: 'Google API 金鑰', regex: /AIza[0-9A-Za-z_-]{35}/ },
];

const BINARY_PROBE_BYTES = 8000;

function listFiles() {
  try {
    const output = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    return output.split('\0').filter((file) => file !== '' && !file.split('/').includes('node_modules'));
  } catch {
    console.error('無法列出檔案：請在 Git 儲存庫的根目錄執行，並確認已安裝 Git。');
    process.exit(2);
  }
}

function readTextFile(file) {
  let buffer;
  try {
    buffer = readFileSync(file);
  } catch {
    // 已從磁碟刪除但還在索引中的檔案，沒有內容可以檢查。
    return null;
  }
  if (buffer.subarray(0, BINA
…（以下省略 816 字元）
```

### 執行指令：Create http unit test directory　2026-10-22 12:27:39

```bash
mkdir -p /home/claude/software_engineering_ncu_project/server/tests/unit/http
```

結果：
```
(Bash completed with no output)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/http/error-handler.test.ts`　2026-10-22 12:27:55

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/http/error-handler.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/cell-grid.test.ts`　2026-10-22 12:28:10

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/cell-grid.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/xlsx-source.test.ts`　2026-10-22 12:28:30

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/xlsx-source.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/helpers/grid-builder.ts`　2026-10-22 12:28:36

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/helpers/grid-builder.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/helpers/fixtures.ts`　2026-10-22 12:28:37

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/helpers/fixtures.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Run server tests to confirm they fail first　2026-10-22 12:28:38

```bash
npx vitest run --project server 2>&1 | grep -E 'FAIL|✓|passed|failed|Error' | head -20
```

結果：
```
FAIL  |server| tests/unit/config.test.ts [ server/tests/unit/config.test.ts ]
Error: Cannot find module '../../src/config' imported from /home/claude/software_engineering_ncu_project/server/tests/unit/config.test.ts
      5| import { ConfigError, DEFAULT_HEADER_KEYWORDS, REPO_ROOT, loadConfig, …
 FAIL  |server| tests/unit/logger.test.ts [ server/tests/unit/logger.test.ts ]
Error: Cannot find module '../../src/logger' imported from /home/claude/software_engineering_ncu_project/server/tests/unit/logger.test.ts
 FAIL  |server| tests/unit/guided-notes/cell-grid.test.ts [ server/tests/unit/guided-notes/cell-grid.test.ts ]
Error: Cannot find module '../../../src/guided-notes/cell-grid' imported from /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/cell-grid.test.ts
 FAIL  |server| tests/unit/guided-notes/xlsx-source.test.ts [ server/tests/unit/guided-notes/xlsx-source.test.ts ]
Error: Cannot find module '../../../src/guided-notes/cell-grid' imported from /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/xlsx-source.test.ts
      5| import { SourceError } from '../../../src/guided-notes/source';
 FAIL  |server| tests/unit/http/error-handler.test.ts [ server/tests/unit/http/error-handler.test.ts ]
Error: Cannot find module '../../../src/http/api-error' imported from /home/claude/software_engineering_ncu_project/server/tests/unit/http/error-handler.test.ts
      5| import { ApiError } from '../../../src/http/api-error';
      6| i
…（以下省略 131 字元）
```

## Claude　2026-10-22 12:28:45

Red as expected. Now the implementations.

### Write：`/home/claude/software_engineering_ncu_project/server/src/config.ts`　2026-10-22 12:28:58

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/config.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/logger.ts`　2026-10-22 12:29:01

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/logger.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/http/messages.ts`　2026-10-22 12:29:04

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/http/messages.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/http/api-error.ts`　2026-10-22 12:29:08

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/http/api-error.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/http/error-handler.ts`　2026-10-22 12:29:16

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/http/error-handler.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/http/request-log.ts`　2026-10-22 12:29:18

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/http/request-log.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/cell-grid.ts`　2026-10-22 12:29:33

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/cell-grid.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/source.ts`　2026-10-22 12:29:39

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/source.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Inspect exceljs type definitions　2026-10-22 12:29:44

```bash
D=node_modules/exceljs/index.d.ts; grep -n 'export type CellValue\|interface CellRichTextValue\|interface CellHyperlinkValue\|interface CellFormulaValue\|interface CellSharedFormulaValue\|interface CellErrorValue\|date1904\|state: WorksheetState\|type WorksheetState\|merges\|load(buffer\|load(data' $D | head -30; sed -n "$(grep -n 'export type CellValue' $D | cut -d: -f1),+8p" $D
```

結果：
```
332:export interface CellErrorValue {
341:export interface CellRichTextValue {
345:export interface CellHyperlinkValue {
351:export interface CellFormulaValue {
354:	date1904?: boolean;
357:export interface CellSharedFormulaValue {
361:	date1904?: boolean;
384:export type CellValue =
995:	merges: Range['range'][];
997:export type WorksheetState = 'visible' | 'hidden' | 'veryHidden';
1114:	state: WorksheetState;
1437:	state: WorksheetState;
1444:	date1904: boolean;
1490:	load(buffer: Buffer, options?: Partial<XlsxReadOptions>): Promise<Workbook>;
export type CellValue =
	| null | number | string | boolean | Date | undefined
	| CellErrorValue
	| CellRichTextValue | CellHyperlinkValue
	| CellFormulaValue | CellSharedFormulaValue;


	export interface CommentMargins {
		insetmode: 'auto' | 'custom';
```

### 執行指令：Inspect exceljs cell value and workbook types　2026-10-22 12:29:50

```bash
D=node_modules/exceljs/index.d.ts; sed -n '330,365p;985,998p;1435,1450p' $D; grep -n 'interface Worksheet\b\|readonly model\|model: ' $D | head; grep -rn 'date1904' node_modules/exceljs/lib/xlsx/xform/sheet/cell-xform.js node_modules/exceljs/lib/doc/workbook.js 2>/dev/null | head
```

結果：
```
}

export interface CellErrorValue {
	error: '#N/A' | '#REF!' | '#NAME?' | '#DIV/0!' | '#NULL!' | '#VALUE!' | '#NUM!';
}

export interface RichText {
	text: string;
	font?: Partial<Font>;
}

export interface CellRichTextValue {
	richText: RichText[];
}

export interface CellHyperlinkValue {
	text: string;
	hyperlink: string;
	tooltip?: string;
}

export interface CellFormulaValue {
	formula: string;
	result?: number | string | boolean | Date | CellErrorValue;
	date1904?: boolean;
}

export interface CellSharedFormulaValue {
	sharedFormula: string;
	readonly formula?: string;
	result?: number | string | boolean | Date | CellErrorValue;
	date1904?: boolean;
}

export declare enum ValueType {
	Null = 0,
	id: number;
	name: string;
	// dataValidations: this.dataValidations.model,
	properties: WorksheetProperties;
	pageSetup: Partial<PageSetup>;
	headerFooter: Partial<HeaderFooter>;
	rowBreaks: RowBreak[];
	views: WorksheetView[];
	autoFilter: AutoFilter;
	media: Media[];
	merges: Range['range'][];
}
export type WorksheetState = 'visible' | 'hidden' | 'veryHidden';

	headerFooter: Partial<HeaderFooter>;
	views: Array<Partial<WorksheetView>>;
	state: WorksheetState;
}

export interface WorkbookProperties {
	/**
	 * Set workbook dates to 1904 date system
	 */
	date1904: boolean;
}

export interface JSZipGeneratorOptions {
	/**
	 * @default DEFLATE
	 */
440:	model: CellModel;
527:	model: Partial<RowModel> | null;
1094:export interface Worksheet {
1350:	model: WorksheetModel;
1679:	mo
…（以下省略 982 字元）
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/xlsx-source.ts`　2026-10-22 12:30:12

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/xlsx-source.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Run server tests after implementation　2026-10-22 12:30:13

```bash
npx vitest run --project server 2>&1 | grep -E 'FAIL|×|passed|failed|Error|expected' | head -40
```

結果：
```
❯ |server| tests/unit/http/error-handler.test.ts (8 tests | 1 failed) 5116ms
     × 只記方法、路徑、狀態碼與耗時，不記查詢字串與本文 5003ms
 FAIL  |server| tests/unit/http/error-handler.test.ts > 請求 log（research R-17） > 只記方法、路徑、狀態碼與耗時，不記查詢字串與本文
Error: Test timed out in 5000ms.
 Test Files  1 failed | 5 passed (6)
      Tests  1 failed | 54 passed (55)
```

### 執行指令：Fix hanging test route and rerun server tests　2026-10-22 12:30:27

```bash
python3 - <<'EOF'
p='server/tests/unit/http/error-handler.test.ts'
s=open(p,encoding='utf-8').read()
s=s.replace("""  app.post('/zod', (req) => {
    z.object({ url: z.string() }).parse(req.body);
  });""","""  app.post('/zod', (req, res) => {
    z.object({ url: z.string() }).parse(req.body);
    res.status(204).end();
  });""")
s=s.replace("expect(entry).toMatchObject({ method: 'POST', path: '/zod', status: 400 });","expect(entry).toMatchObject({ method: 'POST', path: '/zod', status: 204 });")
open(p,'w',encoding='utf-8').write(s)
EOF
npx vitest run --project server 2>&1 | grep -E 'FAIL|×|passed|failed|Error' | head -20
```

### 進度清單　2026-10-22 12:30:29

```
001 程序开发（第 2 阶段起）

✓ 宪章关卡 1 改为「合并前勾完」（PR #4）
✓ 003 FR-023 澄清写进 spec（PR #9）
✱ 001 第 2 阶段：共用型别、设定、log、错误处理、储存格网格、xlsx 来源都写好，测试通过；正在接上伺服器启动程序、写测试资料的预期结果档
○ 跑 typecheck、全部测试、机敏资料检查，提交并推送 PR #6
○ 002 plan 的关卡文字跟着宪章修改（PR #8）
○ 001 第 3 阶段：解析器（T1～T5 全部通过）
```

結果：
```
Test Files  6 passed (6)
      Tests  55 passed (55)
```

結果：
```
Status updated.
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/app.ts`　2026-10-22 12:30:36

結果：
```
The file /home/claude/software_engineering_ncu_project/server/src/app.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/index.ts`　2026-10-22 12:30:39

結果：
```
The file /home/claude/software_engineering_ncu_project/server/src/index.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

### 執行指令：Pass logger to createApp in integration tests　2026-10-22 12:30:43

```bash
python3 - <<'EOF'
p='server/tests/integration/app.test.ts'
s=open(p,encoding='utf-8').read()
s=s.replace("import { createApp } from '../../src/app';","import { createApp } from '../../src/app';\nimport { createLogger } from '../../src/logger';\n\nconst logger = createLogger('silent');")
s=s.replace("createApp({ webDistDir: null })","createApp({ webDistDir: null, logger })")
s=s.replace("createApp({ webDistDir: distDir })","createApp({ webDistDir: distDir, logger })")
s=s.replace("""    expect(typeof res.body.error.message).toBe('string');
  });""","""    expect(typeof res.body.error.message).toBe('string');
    expect(typeof res.body.error.hint).toBe('string');
  });

  it('請求本文不是 JSON 時回傳 400 VALIDATION_ERROR', async () => {
    const res = await request(api).post('/api/xxx').set('Content-Type', 'application/json').send('{');
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });""",1)
open(p,'w',encoding='utf-8').write(s)
EOF
grep -n 'logger\|VALIDATION' server/tests/integration/app.test.ts
```

結果：
```
7:import { createLogger } from '../../src/logger';
9:const logger = createLogger('silent');
12:  const api = createApp({ webDistDir: null, logger });
28:  it('請求本文不是 JSON 時回傳 400 VALIDATION_ERROR', async () => {
31:    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
48:      app = createApp({ webDistDir: distDir, logger });
```

### 執行指令：Restructure config loading and run typecheck　2026-10-22 12:30:51

```bash
python3 - <<'EOF'
p='server/src/index.ts'
s=open(p,encoding='utf-8').read()
s=s.replace("""import { ConfigError, REPO_ROOT, loadConfig } from './config';""","""import { type Config, ConfigError, REPO_ROOT, loadConfig } from './config';""")
s=s.replace("""let config;
try {
  config = loadConfig();
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(`設定錯誤：${error.message}`);
    process.exit(1);
  }
  throw error;
}
""","""const config = loadConfigOrExit();
""")
s+="""
/** 設定有誤時只印出說明並結束，不印出堆疊。 */
function loadConfigOrExit(): Config {
  try {
    return loadConfig();
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(`設定錯誤：${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}
"""
open(p,'w',encoding='utf-8').write(s)
EOF
npm run typecheck 2>&1 | tail -20
```

結果：
```
> @buzzer/server@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json

src/guided-notes/xlsx-source.ts(46,32): error TS2345: Argument of type 'Buffer<ArrayBufferLike>' is not assignable to parameter of type 'Buffer'.
  The types of 'slice(...)[Symbol.toStringTag]' are incompatible between these types.
    Type '"Uint8Array"' is not assignable to type '"ArrayBuffer"'.
npm error Lifecycle script `typecheck` failed with error:
npm error code 2
npm error path /home/claude/software_engineering_ncu_project/server
npm error workspace @buzzer/server@0.1.0
npm error location /home/claude/software_engineering_ncu_project/server
npm error command failed
npm error command sh -c tsc --noEmit -p tsconfig.json


> @buzzer/web@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json
```

### 執行指令：Check exceljs Buffer declaration　2026-10-22 12:31:03

```bash
grep -n 'interface Buffer\|declare.*Buffer' node_modules/exceljs/index.d.ts | head
```

結果：
```
1:declare interface Buffer extends ArrayBuffer { }
```

### 執行指令：Pass ArrayBuffer copy to exceljs, typecheck and test　2026-10-22 12:31:12

```bash
python3 - <<'EOF'
p='server/src/guided-notes/xlsx-source.ts'
s=open(p,encoding='utf-8').read()
s=s.replace("""    try {
      await workbook.xlsx.load(this.data);""","""    try {
      // 交給 exceljs 一份複本：保證不改到呼叫端的內容，也符合 exceljs 型別宣告的 ArrayBuffer。
      await workbook.xlsx.load(new Uint8Array(this.data).buffer);""")
open(p,'w',encoding='utf-8').write(s)
EOF
npm run typecheck 2>&1 | grep -E 'error|TS' | head; npx vitest run 2>&1 | tail -5
```

結果：
```
Duration  3.06s (environment 35%, import 28%, tests 18%, transform 9%, setup 9%, worker 1%)

    Isolate  9 workers spawned · ~264ms startup each (spawn + environment, per file)
             at least ~528ms faster with isolate: false — reuses workers across files instead of one per file
```

### 執行指令：Show full test summary　2026-10-22 12:31:25

```bash
npx vitest run 2>&1 | grep -E 'Test Files|Tests|FAIL'
```

結果：
```
Test Files  9 passed (9)
      Tests  111 passed (111)
```

### 執行指令：Dump fixture cell values via XlsxSource　2026-10-22 12:31:38

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad && cat > $SP/dump-fixtures.ts <<'EOF'
import { readFile } from 'node:fs/promises';
import { XlsxSource } from '/home/claude/software_engineering_ncu_project/server/src/guided-notes/xlsx-source.ts';
import { formatRange } from '/home/claude/software_engineering_ncu_project/server/src/guided-notes/cell-grid.ts';
import { toA1 } from '/home/claude/software_engineering_ncu_project/shared/src/cell-ref.ts';
const dir = '/home/claude/software_engineering_ncu_project/tests/fixtures/guided-notes/';
for (const f of ['T1-single.xlsx','T2-group.xlsx','T3-shifted.xlsx','T4-large.xlsx','T5-errors-no-header.xlsx','T5-errors-duplicate.xlsx']) {
  const wb = await new XlsxSource(f, await readFile(dir + f)).readWorkbook();
  console.log('==', f, wb.title, wb.sheets.map(s => `${s.name}${s.hidden?'(hidden)':''}`).join(','));
  const g = wb.sheets[0]!.grid;
  console.log('last', g.lastRow, g.lastColumn, 'merges', g.merges.map(formatRange).join(' '));
  for (let r = 1; r <= g.lastRow; r++) {
    const cells = [];
    for (let c = 1; c <= g.lastColumn; c++) { const v = g.value(r, c); if (v !== null) cells.push(`${toA1(r,c)}=${JSON.stringify(typeof v === 'string' && v.length > 12 ? v.slice(0,12)+'…' : v)}`); }
    if (cells.length) console.log('  ', cells.join('  '));
  }
}
EOF
npx tsx $SP/dump-fixtures.ts
```

結果：
```
Exit code 1
node:internal/modules/run_main:123
    triggerUncaughtException(
    ^

Error: Transform failed with 2 errors:
/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/dump-fixtures.ts:7:13: ERROR: Top-level await is currently not supported with the "cjs" output format
/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/dump-fixtures.ts:7:37: ERROR: Top-level await is currently not supported with the "cjs" output format
    at failureErrorWithLog (/home/claude/software_engineering_ncu_project/node_modules/esbuild/lib/main.js:1752:15)
    at /home/claude/software_engineering_ncu_project/node_modules/esbuild/lib/main.js:1019:50
    at responseCallbacks.<computed> (/home/claude/software_engineering_ncu_project/node_modules/esbuild/lib/main.js:886:9)
    at handleIncomingPacket (/home/claude/software_engineering_ncu_project/node_modules/esbuild/lib/main.js:941:12)
    at Socket.readFromStdout (/home/claude/software_engineering_ncu_project/node_modules/esbuild/lib/main.js:864:7)
    at Socket.emit (node:events:519:28)
    at addChunk (node:internal/streams/readable:561:12)
    at readableAddChunkPushByteMode (node:internal/streams/readable:512:3)
    at Readable.push (node:internal/streams/readable:392:5)
    at Pipe.onStreamRead (node:internal/stream_base_commons:189:23) {
  name: 'TransformError',
  code: 'ERR_REQUIRE_ASYNC_MODULE'
}

Node.js v22.22.0
```

### 執行指令：Run fixture dump as ESM　2026-10-22 12:31:44

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad && mv $SP/dump-fixtures.ts $SP/dump-fixtures.mts && npx tsx $SP/dump-fixtures.mts
```

結果：
```
== T1-single.xlsx T1-single 學習單
last 15 7 merges B2:H2 B3:H3 C4:F4 G4:H4 C5:F5 G5:H5 B6:H6 C11:F11 B12:H12 C13:F13 G13:H13 B14:H14 C15:F15 G15:H15 C7:F7 G7:H7 B8:H8 C9:F9 G9:H9 B10:H10 G11:H11
   B2="計算機概論基礎 學習單"
   B4="題號"  C4="題目"  G4="作答"
   B5=1  C5="電腦系統中負責執行程式指…"
   B7=2  C7="電腦底層處理的所有資料與…"
   B9=3  C9="在網際網路中，每一台連上…"
   B11=4  C11="負責管理電腦硬體資源並提…"
   B13=5  C13="有一種資料結構的特性是「…"
   B15=6  C15="在撰寫程式時，解決特定問…"
== T2-group.xlsx T2-group 學習單
last 13 7 merges C8:F8 C9:F9 C11:F11 G11:H11 C13:F13 G13:H13 B2:H2 C4:F4 G4:H4 B5:B6 C5:F5 C6:F6 B8:B9
   B2="計算機概論基礎 學習單"
   B4="題號"  C4="題目"  G4="作答"
   B5=1  C5="根據文章第一段，小明升級…"  G5="（1）"
   C6="而他安裝的 Window…"  G6="（2）"
   B8=2  C8="為了處理角色移動，小明設…"  G8="（1）"
   C9="而他用來實作「上一步／復…"  G9="（2）"
   B11=3  C11="無論小明寫的高階語言多麼…"
   B13=4  C13="專案最後的連線失敗，是因…"
== T3-shifted.xlsx T3-shifted 學習單
last 11 8 merges H11:I11 H2:I2 D9:G9 D3:G3 C3:C4 D6:G6 D7:G7 D11:G11 C6:C7 C1:I1 D2:G2 H9:I9 D4:G4
   C1="計算機概論基礎 學習單"
   C2="題號"  D2="題目"  H2="作答"
   C3=1  D3="根據文章第一段，小明升級…"  H3="（1）"
   D4="而他安裝的 Window…"  H4="（2）"
   C6=2  D6="為了處理角色移動，小明設…"  H6="（1）"
   D7="而他用來實作「上一步／復…"  H7="（2）"
   C9=3  D9="無論小明寫的高階語言多麼…"
   C11=4  D11="專案最後的連線失敗，是因…"
== T4-large.xlsx T4-large 學習單
last 19 7 merges C17:F17 C8:F8 B12:B13 G11:H11 C7:F7 C19:F19 G17:H17 C13:F13 C18:F18 G10:H10 C6:F6 G19:H19 B7:B9 C15:F15 G6:H6 C5:F5 G18:H18 C14:F14 C4:F4 G15:H15 G5:H5 C16:F16 B2:H2 G14:H14 C10:F10 G4:H4 C9:F9 G16:H16 C12:F12 C11:F11
   B2="計算機概論基礎 學習單"
   B4="題號"  C4="題目"  G4="作答"
   B5=1 
…（以下省略 1324 字元）
```

### 執行指令：Generate expected.json from README expectations　2026-10-22 12:32:10

```bash
python3 - <<'EOF'
import json
def single(n, row, ncol='B', acol='G', raw=None):
    return {"number": n, "rawNumber": n if raw is None else raw, "numberCell": f"{ncol}{row}", "type": "single",
            "subQuestions": [{"label": None, "labelCell": None, "answerCell": f"{acol}{row}"}]}
def group(n, rows, ncol='B', lcol='G', acol='H', raw=None):
    return {"number": n, "rawNumber": n if raw is None else raw, "numberCell": f"{ncol}{rows[0]}", "type": "group",
            "subQuestions": [{"label": f"（{i+1}）", "labelCell": f"{lcol}{r}", "answerCell": f"{acol}{r}"} for i, r in enumerate(rows)]}
def stats(qs):
    s = sum(1 for q in qs if q["type"] == "single")
    return {"questionCount": len(qs), "singleCount": s, "groupCount": len(qs) - s, "answerCellCount": sum(len(q["subQuestions"]) for q in qs)}
def layout(row, n, q, a, ae):
    return {"mode": "header", "headerRow": row, "numberColumn": n, "questionColumn": q, "answerColumn": a, "answerColumnEnd": ae}

t1 = [single(i+1, 5 + 2*i) for i in range(6)]
t2 = [group(1, [5, 6]), group(2, [8, 9]), single(3, 11), single(4, 13)]
t3 = [group(1, [3, 4], 'C', 'H', 'I'), group(2, [6, 7], 'C', 'H', 'I'), single(3, 9, 'C', 'H'), single(4, 11, 'C', 'H')]
t4 = [single(1, 5), single(2, 6), group(3, [7, 8, 9]), single(4, 10, raw="4"), single(5, 11, raw="5."),
      group(6, [12, 13], raw="６"), single(7, 14, raw="Q7"), single(8, 15, raw="第8題"),
      single(9, 16), single(10, 17), single(11, 18), single(12, 19)]
doc = {
  "version": 1,
  "description": "tests/fixtures/guided-notes 六份測試資料的預期解析結果，內容與同資料夾 README.md 的「預期解析結果」相同。儲存格用 A1 表示法，欄用欄字母。SpecKit 組與 OpenSpec 組都以這個檔案做自動比對；警告（warnings）目前不比對。",
  "fixtures": [
    {"file": "T1-single.xlsx", "sheet": "學習單", "ok": True, "layout": layout(4, "B", "C", "G", "H"), "stats": stats(t1), "questions": t1},
    {"file": "T2-group.xlsx", "sheet": "學習單", "ok": True, "layout": layout(4, "B", "C", "G", "H"), "stats": stats(t2), "questions": t2},
    {"file": "T3-shifted.xlsx", "sheet": "學習單", "ok": True, "layout": layout(2, "C", "D", "H", "I"), "stats": stats(t3), "questions": t3},
    {"file": "T4-large.xlsx", "sheet": "學習單", "ok": True, "layout": layout(4, "B", "C", "G", "H"), "stats": stats(t4), "questions": t4},
    {"file": "T5-errors-no-header.xlsx", "sheet": "學習單", "ok": False, "layout": None,
     "errors": [{"code": "HEADER_NOT_FOUND", "cells": []}]},
    {"file": "T5-errors-duplicate.xlsx", "sheet": "學習單", "ok": False, "layout": layout(4, "B", "C", "G", "H"),
     "errors": [{"code": "DUPLICATE_NUMBER", "cells": ["B9", "B11"]}]},
  ],
}
assert stats(t4) == {"questionCount": 12, "singleCount": 10, "groupCount": 2, "answerCellCount": 15}, stats(t4)
assert stats(t2) == {"questionCount": 4, "singleCount": 2, "groupCount": 2, "answerCellCount": 6}
# 緊湊但可讀：每個小題一行
text = json.dumps(doc, ensure_ascii=False, indent=2)
open('tests/fixtures/guided-notes/expected.json', 'w', encoding='utf-8').write(text + "\n")
print(len(text.splitlines()))
EOF
```

結果：
```
497
```

### 執行指令：Compact leaf objects in expected.json　2026-10-22 12:32:18

```bash
python3 - <<'EOF'
import json, re
p='tests/fixtures/guided-notes/expected.json'
doc=json.load(open(p,encoding='utf-8'))
text=json.dumps(doc, ensure_ascii=False, indent=2)
# 把不含巢狀結構的物件與陣列收成一行，方便閱讀與比對差異
pattern=re.compile(r'([\{\[])\n\s+([^\{\}\[\]]*?)\n\s*([\}\]])')
while True:
    new=pattern.sub(lambda m: m.group(1)+' '.join(x.strip() for x in m.group(2).split('\n'))+m.group(3) if m.group(1)=='[' else '{ '+' '.join(x.strip() for x in m.group(2).split('\n'))+' }', text)
    if new==text: break
    text=new
assert json.loads(text)==doc
open(p,'w',encoding='utf-8').write(text+"\n")
print(len(text.splitlines()))
EOF
sed -n '1,40p' tests/fixtures/guided-notes/expected.json; tail -25 tests/fixtures/guided-notes/expected.json
```

結果：
```
307
{
  "version": 1,
  "description": "tests/fixtures/guided-notes 六份測試資料的預期解析結果，內容與同資料夾 README.md 的「預期解析結果」相同。儲存格用 A1 表示法，欄用欄字母。SpecKit 組與 OpenSpec 組都以這個檔案做自動比對；警告（warnings）目前不比對。",
  "fixtures": [
    {
      "file": "T1-single.xlsx",
      "sheet": "學習單",
      "ok": true,
      "layout": { "mode": "header", "headerRow": 4, "numberColumn": "B", "questionColumn": "C", "answerColumn": "G", "answerColumnEnd": "H" },
      "stats": { "questionCount": 6, "singleCount": 6, "groupCount": 0, "answerCellCount": 6 },
      "questions": [
        {
          "number": 1,
          "rawNumber": 1,
          "numberCell": "B5",
          "type": "single",
          "subQuestions": [
            { "label": null, "labelCell": null, "answerCell": "G5" }
          ]
        },
        {
          "number": 2,
          "rawNumber": 2,
          "numberCell": "B7",
          "type": "single",
          "subQuestions": [
            { "label": null, "labelCell": null, "answerCell": "G7" }
          ]
        },
        {
          "number": 3,
          "rawNumber": 3,
          "numberCell": "B9",
          "type": "single",
          "subQuestions": [
            { "label": null, "labelCell": null, "answerCell": "G9" }
          ]
        },
        {
          "number": 4,
      "file": "T5-errors-no-header.xlsx",
      "sheet": "學習單",
      "ok": false,
      "layout": null,
      "errors": [
        {
          "code": "HEADER_NOT_FOUND",
          "cells": []
        }
      ]
    },

…（以下省略 360 字元）
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/helpers/fixtures.ts`　2026-10-22 12:32:29

結果：
```
The file /home/claude/software_engineering_ncu_project/server/tests/helpers/fixtures.ts has been updated successfully. (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/fixtures-expected.test.ts`　2026-10-22 12:32:46

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/fixtures-expected.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Run server tests and typecheck　2026-10-22 12:32:47

```bash
npx vitest run --project server 2>&1 | grep -E 'FAIL|×|Test Files|Tests|Error' | head -20; npm run typecheck 2>&1 | grep -E 'error' | head
```

結果：
```
Test Files  7 passed (7)
      Tests  71 passed (71)
```

### 執行指令：Mutation check that fixture test catches typos　2026-10-22 12:33:02

```bash
cp tests/fixtures/guided-notes/expected.json /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/expected.bak && sed -i '0,/"rawNumber": "Q7"/s//"rawNumber": "Q 7"/' tests/fixtures/guided-notes/expected.json && npx vitest run --project server tests/unit/guided-notes/fixtures-expected.test.ts 2>&1 | grep -E 'Tests|×' | head -5; cp /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/expected.bak tests/fixtures/guided-notes/expected.json && git diff --stat tests/fixtures/guided-notes/expected.json
```

結果：
```
× 題號格的原值、標籤格的標籤與作答格的位置都和檔案一致 14ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
      Tests  1 failed | 14 passed (15)
```

### Edit：`/home/claude/software_engineering_ncu_project/tests/fixtures/guided-notes/README.md`　2026-10-22 12:33:11

結果：
```
The file /home/claude/software_engineering_ncu_project/tests/fixtures/guided-notes/README.md has been updated successfully. (file state is current in your context — no need to Read it back)
```

### 執行指令：Align data-model file locations with tasks　2026-10-22 12:33:19

```bash
python3 - <<'EOF'
p='specs/001-guided-notes-import/data-model.md'
s=open(p,encoding='utf-8').read()
old1="| 工作表內容（儲存格網格） | 儲存格網格 CellGrid、合併範圍 MergedRange | `CellGrid`、`MergedRange`、`CellValue` | `server/src/guided-notes/cell-grid.ts` |"
new1="| 工作表內容（儲存格網格） | 儲存格網格 CellGrid、合併範圍 MergedRange | `CellGrid`、`MergedRange`；`CellValue` | `server/src/guided-notes/cell-grid.ts`；`CellValue` 在 `shared/src/guided-notes.ts` |"
old2="| 儲存格位置 | 儲存格位置 CellRef | `CellRef` | `shared/src/guided-notes.ts` |"
new2="| 儲存格位置 | 儲存格位置 CellRef | `CellRef` | `shared/src/cell-ref.ts`（tasks T018） |"
assert old1 in s and old2 in s
s=s.replace(old1,new1).replace(old2,new2)
open(p,'w',encoding='utf-8').write(s)
EOF
git diff --stat
```

結果：
```
server/src/app.ts                           | 18 ++++++++-------
 server/src/index.ts                         | 34 +++++++++++++++++++++--------
 server/tests/integration/app.test.ts        | 14 ++++++++++--
 shared/src/index.ts                         |  5 +++++
 specs/001-guided-notes-import/data-model.md |  4 ++--
 tests/fixtures/guided-notes/README.md       |  9 ++++++++
 6 files changed, 63 insertions(+), 21 deletions(-)
```

### 執行指令：Mark Phase 2 tasks done and smoke-test server start　2026-10-22 12:33:28

```bash
for t in T018 T019 T020 T021 T022 T023 T024 T025 T026 T027 T028 T029 T030; do sed -i "s/^- \[ \] $t /- [X] $t /" specs/001-guided-notes-import/tasks.md; done; grep -c '^- \[X\] T0[123]' specs/001-guided-notes-import/tasks.md; grep -n '^- \[X\] T030\|^- \[ \] T031' specs/001-guided-notes-import/tasks.md | cut -c1-60
(PORT=3456 timeout 8 npm start > /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/start.log 2>&1 &) ; sleep 5; curl -s localhost:3456/api/health; echo; curl -s localhost:3456/api/nope; echo; sleep 4; cat /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/start.log | tail -6; PORT=abc timeout 5 npm start 2>&1 | tail -2
```

結果：
```
21
85:- [X] T030 [P] 建立 `tests/fixtures/guided-notes/expect
101:- [ ] T031 [P] [US2] 寫 `server/tests/unit/guided-notes
{"ok":true}
{"error":{"code":"NOT_FOUND","message":"找不到這個 API。","hint":"請確認網址是否正確。"}}
> tsx src/index.ts

{"level":30,"time":1792672411684,"pid":1920,"hostname":"vm","dataDir":"/home/claude/software_engineering_ncu_project/data","googleImport":false,"msg":"設定已載入"}
課堂搶答系統已啟動：http://127.0.0.1:3456
{"level":30,"time":1792672415887,"pid":1920,"hostname":"vm","method":"GET","path":"/api/health","status":200,"durationMs":4,"msg":"請求完成"}
{"level":30,"time":1792672415894,"pid":1920,"hostname":"vm","method":"GET","path":"/api/nope","status":404,"durationMs":1,"msg":"請求完成"}
npm error command failed
npm error command sh -c tsx src/index.ts
```

### 執行指令：Run full verification and show changed files　2026-10-22 12:33:42

```bash
PORT=abc timeout 5 npm start 2>&1 | grep 設定; npm run typecheck 2>&1 | grep -cE 'error TS'; npm test 2>&1 | grep -E 'Test Files|Tests '; npm run check:secrets 2>&1 | tail -1; git status --short
```

結果：
```
設定錯誤：PORT 必須是 0～65535 的整數，目前是「abc」。請修改 .env 的 PORT。
0
 Test Files  10 passed (10)
      Tests  126 passed (126)
已檢查 164 個檔案，沒有發現機敏資料。
 M server/src/app.ts
 M server/src/index.ts
 M server/tests/integration/app.test.ts
 M shared/src/index.ts
 M specs/001-guided-notes-import/data-model.md
 M specs/001-guided-notes-import/tasks.md
 M tests/fixtures/guided-notes/README.md
?? server/src/config.ts
?? server/src/guided-notes/
?? server/src/http/api-error.ts
?? server/src/http/error-handler.ts
?? server/src/http/messages.ts
?? server/src/http/request-log.ts
?? server/src/logger.ts
?? server/tests/helpers/
?? server/tests/unit/
?? shared/src/api/
?? shared/src/cell-ref.ts
?? shared/src/guided-notes.ts
?? shared/src/question-set.ts
?? shared/tests/
?? tests/fixtures/guided-notes/expected.json
```

### 執行指令：Inspect e2e setup　2026-10-22 12:33:58

```bash
ls e2e; SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; ls $SP/*.config.* 2>/dev/null; grep -n 'webServer\|command\|executablePath' playwright.config.ts
```

結果：
```
smoke.spec.ts
21:  webServer: {
22:    command: 'node scripts/clean-e2e-data.mjs && npm run build && npm start',
```

### 執行指令：Run e2e smoke test with local Chromium　2026-10-22 12:34:03

```bash
cat > playwright.local.config.ts <<'EOF'
import base from './playwright.config';
export default { ...base, projects: [{ name: 'chromium', use: { browserName: 'chromium', launchOptions: { executablePath: '/opt/pw-browsers/chromium' } } }] };
EOF
timeout 300 npx playwright test -c playwright.local.config.ts 2>&1 | tail -6; rm -f playwright.local.config.ts
```

結果：
```
✓  1 [chromium] › e2e/smoke.spec.ts:4:1 › 首頁可以開啟，並能前往匯入頁 (951ms)
  ✓  2 [chromium] › e2e/smoke.spec.ts:12:1 › 直接開啟前端路由的網址也能顯示頁面 (229ms)
  ✓  3 [chromium] › e2e/smoke.spec.ts:17:1 › 健康檢查 API 回傳 ok (23ms)

  3 passed (14.2s)
```

### 執行指令：Commit Phase 2 implementation　2026-10-22 12:34:31

```bash
git status --short | grep -v '^??' ; git add -A && git status --short | head -40 && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(001): Phase 2 Foundational：共用型別、設定、log、錯誤處理、儲存格網格與 xlsx 來源

完成 tasks.md 的 T018～T030：
- shared：CellRef 與欄字母轉換、學習單解析型別（HeaderLayout、Question、SubQuestion、
  ParseIssue、ParseResult）、題目集與來源資訊、API 錯誤代碼與 HTTP 狀態碼、匯入 API 型別，
  全部以 zod schema 定義。
- server：config.ts（讀 repo 根目錄的 .env，相對路徑以 repo 根目錄為準）、logger.ts（pino，
  遮蔽金鑰欄位與授權標頭）、ApiError、錯誤處理與請求 log；createApp 改為注入 logger，
  index.ts 改由 config 讀取設定，設定錯誤時只印出說明。
- guided-notes：CellGrid 統一套用來源規則 2、3、6（合併範圍內非左上角為 null、空字串為 null、
  lastRow 只算有值的格子）；GuidedNotesSource 介面與 SourceError；XlsxSource 依檔頭判斷格式，
  舊版 .xls 另外標示。
- 測試資料：tests/fixtures/guided-notes/expected.json（T1～T5 的機器可讀預期結果），
  並以測試直接讀 .xlsx 檢查這份預期結果和檔案一致。
- data-model.md 的檔案位置對照改成與 tasks 一致（CellRef 在 shared/src/cell-ref.ts）。

測試：npm run typecheck 通過；npm test 10 個檔案 126 個測試通過；npm run check:secrets 通過；
端對端煙霧測試 3 個通過。

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git log --oneline -1
```

結果：
```
M server/src/app.ts
 M server/src/index.ts
 M server/tests/integration/app.test.ts
 M shared/src/index.ts
 M specs/001-guided-notes-import/data-model.md
 M specs/001-guided-notes-import/tasks.md
 M tests/fixtures/guided-notes/README.md
M  server/src/app.ts
A  server/src/config.ts
A  server/src/guided-notes/cell-grid.ts
A  server/src/guided-notes/source.ts
A  server/src/guided-notes/xlsx-source.ts
A  server/src/http/api-error.ts
A  server/src/http/error-handler.ts
A  server/src/http/messages.ts
A  server/src/http/request-log.ts
M  server/src/index.ts
A  server/src/logger.ts
A  server/tests/helpers/fixtures.ts
A  server/tests/helpers/grid-builder.ts
M  server/tests/integration/app.test.ts
A  server/tests/unit/config.test.ts
A  server/tests/unit/guided-notes/cell-grid.test.ts
A  server/tests/unit/guided-notes/fixtures-expected.test.ts
A  server/tests/unit/guided-notes/xlsx-source.test.ts
A  server/tests/unit/http/error-handler.test.ts
A  server/tests/unit/logger.test.ts
A  shared/src/api/errors.ts
A  shared/src/api/import.ts
A  shared/src/cell-ref.ts
A  shared/src/guided-notes.ts
M  shared/src/index.ts
A  shared/src/question-set.ts
A  shared/tests/unit/cell-ref.test.ts
A  shared/tests/unit/schemas.test.ts
M  specs/001-guided-notes-import/data-model.md
M  specs/001-guided-notes-import/tasks.md
M  tests/fixtures/guided-notes/README.md
A  tests/fixtures/guided-notes/expected.json
b9076c8 feat(001): Phase 2 Foundational：共用型別、設定、log、錯誤處理、儲存格網格與 xlsx 來源
```

### 執行指令：Push branch and show Phase 3 tasks　2026-10-22 12:34:37

```bash
git push -q origin 001-guided-notes-import 2>&1 | tail -2; git log --oneline -1 origin/001-guided-notes-import; sed -n '/Phase 3: User Story 2/,/Phase 4/p' specs/001-guided-notes-import/tasks.md
```

結果：
```
remote: This repository moved. Please use the new location:        
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
b9076c8 feat(001): Phase 2 Foundational：共用型別、設定、log、錯誤處理、儲存格網格與 xlsx 來源
## Phase 3: User Story 2 - 版型不同的學習單也能正確辨識（Priority: P1）🎯 核心

**Goal**：完成純函式解析器，依表頭定位並逐列辨識單題、題組與空白列，所有規則都不寫死位置（Q1～Q7、Q9、Q10）

**Independent Test**：`npm test` 中 T1～T5 經 xlsx 來源與解析器的結果，與 `expected.json` 完全相同（不需要網路與憑證）

### Tests for User Story 2 ⚠️

> 先寫測試並確認失敗，再寫實作

- [ ] T031 [P] [US2] 寫 `server/tests/unit/guided-notes/question-number.test.ts`：接受 `1`、`1.0`、`"1"`、`"1."`、`"１"`、`"５．"`、`"Q1"`、`"q1"`、`"第1題"`、`" 第 1 題 "`；拒絕 `1.5`、`0`、`-1`、`"說明"`、`""`、`null`、`true`（FR-010）
- [ ] T032 [P] [US2] 寫 `server/tests/unit/guided-notes/text.test.ts`：NFKC 加去除空白（含全形空白）；標籤 `（1）`、`(2)`、`（ 3 ）` 擷取原寫法與數字；`（1）已填` 有額外內容；`{{答}}` 偵測（FR-013、research R-11）
- [ ] T033 [P] [US2] 寫 `server/tests/unit/guided-notes/parser-header.test.ts`：contracts/parser.md 的 Q1、Q2 案例（表頭在第 2、4 列；第 21 列找不到；含空白的關鍵字；自訂關鍵字「答案」；「請依題號作答」單一格不算表頭；表頭格合併取左上角；「作答」表頭 G4:H4 合併 → 作答範圍 G:H、沒有合併 → 只有一欄；沒有題目欄可匯入並有 `NO_QUESTION_COLUMN`）
- [ ] T034 [P] [US2] 寫 `server/tests/unit/guided-notes/parser-scan.test.ts`：Q3、Q5、Q6、Q7 與 FR-019 的案例（題號格合併的題組、標籤格 G5「（1）」與右邊空白的作答格 H5、作答範圍只有一欄時作答格就是標籤格、標籤格右邊已有內容時取該格、單題的 G:H 合併作答格沒有標籤、無空白列、整列合併的空白列、兩列高單題、作答格跨兩列但題號格沒有合併只算一個作答格、同一作答格不重複、第一題之前的說明列產生 `ORPHAN_ROW`、無法辨識的題號略過該列與其後的小題列並產生 `UNRECOGNIZED_NUMBER`）
- [ ] T035 [P] [US2] 寫 `server/tests/unit/guided-notes/parser-checks.test.ts`：題號重複（每個重複題號一則
…（以下省略 2073 字元）
```

### 執行指令：Read parser contract and research R-10..R-12　2026-10-22 12:34:51

```bash
cat specs/001-guided-notes-import/contracts/parser.md; sed -n '149,204p' specs/001-guided-notes-import/research.md
```

結果：
```
# Contract：Guided Notes 解析器

> 伺服器內部的純函式，所有解析規則（Q1～Q10）都在這裡實作。位於 `server/src/guided-notes/parser/`。
> 不讀檔、不連網、不讀取時間；同樣的輸入一定得到同樣的輸出。

## 函式

'''ts
function parseGuidedNotes(grid: CellGrid, options?: Partial<ParseOptions>): ParseResult;
function detectHeader(grid: CellGrid, options?: Partial<ParseOptions>): HeaderLayout | null; // 供「預設工作表」使用
function normalizeQuestionNumber(raw: CellValue): number | null;
'''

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
| Q7 標籤與作答格（FR-013） | 作答欄的格子以「（n）」開頭是標籤格，保留原寫法；作答格是標籤格右邊、作答範圍內第一個空白格 | T2 第 1 題：標籤格 G5「（1）」、作答格 H5 | 半形 `(2)`；作答範圍只有一欄 → 作答格就是標
…（以下省略 3738 字元）
```

### 執行指令：Find marker-mode tasks and phase list　2026-10-22 12:34:54

```bash
grep -n '標記\|marker' specs/001-guided-notes-import/tasks.md | cut -c1-220; grep -n '^## Phase' specs/001-guided-notes-import/tasks.md
```

結果：
```
74:- [X] T019 [P] 建立 `shared/src/guided-notes.ts`：依 data-model.md 定義 `CellValue`、`HeaderLayout`（`mode: 'header' | 'marker'`、`questionColumn: number | null`、`answerColumnEnd ≥ answerColumn`）、`Que
111:- [ ] T038 [P] [US2] 建立 `server/src/guided-notes/parser/options.ts`：`ParseOptions` 預設值（`numberKeywords: ["題號"]`、`questionKeywords: ["題目"]`、`answerKeywords: ["作答"]`、`headerScanRows: 20`
118:- [ ] T045 [US2] 建立 `server/src/guided-notes/parser/index.ts`：`parseGuidedNotes(grid, options)` 依序執行找表頭 → 偵測標記 → 掃描 → 檢查，由小題數決定題型（一個為 `single`，兩
152:- [ ] T063 [US1] 建立 `web/src/pages/teacher/ImportPreview.tsx`：工作表選單（標示找得到表頭的工作表）、來源與表頭位置、總題數與單題／題組數、題目表格（題號、類型、�
182:## Phase 6: User Story 4 - 以 {{答}} 標記指定作答格（Priority: P3）
184:**Goal**：學習單中有 `{{答}}` 時改以標記格為作答格，題號仍依表頭歸屬（Q8、FR-014、research R-12）
190:- [ ] T072 [P] [US4] 寫 `server/tests/unit/guided-notes/parser-marker.test.ts`：T2 標記版（H5、H6、H8、H9、G11、G13 填標記）與 T2 結果相同，標籤取自同一列的標籤格；標記格寫成 `�
194:- [ ] T073 [US4] 建立 `server/src/guided-notes/parser/marker.ts`，並在 `server/src/guided-notes/parser/index.ts` 中於找到表頭後偵測表頭以下是否有標記；有標記時 `layout.mode` 為 `marker`�
195:- [ ] T074 [P] [US4] 在 `web/src/pages/teacher/ImportPreview.tsx` 顯示「標記模式」標籤與說明
287:5. US4 → 標記模式（決策單 2-9 若決定刪除 Q8，跳過這個階段並同步修改 spec）
29:## Phase 1: Setup（專案骨架與 CI，對應路線圖 G2）
67:## Phase 2: Foundational（共用型別、儲存格網格、xlsx 來源）
91:## Phase 3: User Story 2 - 版型不同的學習單也能正確辨識（Priority: P1）🎯 核心
124:## Phase 4: User Story 1 - 從 Google 試算表匯入並確認題目集（Priority: P1）
161:## Phase 5: User Story 3 - 沒有 Google 憑證時改用 .xlsx 匯入（Pr
…（以下省略 120 字元）
```

### 執行指令：Read parser-related functional requirements　2026-10-22 12:35:30

```bash
grep -n 'FR-00[7-9]\|FR-01[0-9]\b\|FR-019' specs/001-guided-notes-import/spec.md | cut -c1-600 | head -30
```

結果：
```
20:- Q: 題組小題的答案要寫在哪一格？官方題組範本的「（1）」標籤格很窄，右邊較寬的空白格才是作答框。 → A: 「作答」表頭格涵蓋的欄是作答範圍；範圍第一欄的格子是「（n）」時為標籤格，作答格是同一列、標籤格右邊、仍在作答範圍內的第一個空白格；匯出只寫作答格，標籤格不動。標籤格右邊沒有格子時，才把答案寫進標籤格（「（1）答案」）。（asdf243 於大組會議決策單 2-8 選 (b)；FR-008、FR-011、FR-013、FR-014、FR-018 已依此修改）
122:- 題號欄有值但無法辨識為題號（例如「說明」「（以下空白）」）：處理方式見 FR-019。
131:- 題號格、題目格、作答格都上下合併成兩列高的一題：仍算單題，不會變成兩個小題（FR-009）。
133:- 題目敘述寫成兩列、作答格沒有上下合併時，第二列會依 FR-009 被當成同一題的小題；需要兩列敘述的單題，請把作答格上下合併。
151:- **FR-007**（Q1）：系統 MUST 在工作表前 20 列中，找出同時包含「題號」與「作答」關鍵字的第一列作為表頭列，兩個關鍵字 MUST 位於不同的儲存格（例如標題格「請依題號作答」不算表頭）；儲存格文字包含關鍵字即符合（例如「題號（必填）」）；比對前 MUST 去除空白並統一全形與半形；關鍵字清單 MUST 可以由設定調整。
152:- **FR-008**（Q2）：系統 MUST 由表頭列得到題號欄、作答範圍，以及選用的題目欄（含「題目」關鍵字的欄；沒有也可以匯入）。作答範圍是「作答」表頭格涵蓋的欄，表頭格是合併儲存格時包含整個合併範圍（官方範本為 G:H），範圍的第一欄稱為作答欄；題號欄、題目欄取表頭格左上角所在的欄。題號欄、題目欄、作答欄 MUST 是不同的欄。
153:- **FR-009**（Q3）：系統 MUST 從表頭下一列逐列掃描到工作表最後一列有內容的列：題號欄有值，是新的一題；題號欄為空、但題目欄或作答欄有內容，或該列與上一列的題號格屬於同一個合併儲存格，是上一題的下一個小題；整列空白（或整列合併且為空）則略過。同一個作答格（合併範圍的左上角相同）只算一個小題，所以題號格、題目格、作答格都上下合併的「兩列高單題」仍是單題。
154:- **FR-010**（Q4）：系統 MUST 把題號正規化為整數，至少接受：數值（例如 `1.0`）、`1`、`1.`、全形 `１`、`Q1`、`第1題`；結果 MUST 是正整數。其他寫法（例如 `1.5`、`0`、中文數字「第一題」）視為無法辨識，依 FR-019 處理。
155:- **FR-011**（Q5）：每個小題 MUST 記錄作答格位置（工作表名稱與儲存格座標）；作答格是合併儲存格時取左上角；有標籤時 MUST 同時記錄標籤格位置（FR-013）。
156:- **FR-012**（Q6）：一題只有一個作答格為「單題」，兩個以上為「題組」（E1 的作答單位）。
157:- **FR-013**（Q7）：一列中作答欄的格子（合併時取左上角）內容以「（n）」標籤開頭時（全形或半形括號，括號內可有空白，n 可為全形數字），該格是標籤格，n MUST 視為小題編號，標籤以原本的寫法保存。作答格是同一列、標籤格右邊、仍在作答範圍內、尚未被其他小題使用的格子中第一個空白格（合併時取左上角）；這些格子都有內容時取第一個。標籤格右邊沒有這樣的格子時（例如作答範圍只有一欄），作答格就是標籤格。之後匯出只寫作�
158:- **FR-014**（Q8）：只要工作表表
…（以下省略 1027 字元）
```

### 執行指令：Read spec edge cases and FR-013 fully　2026-10-22 12:35:32

```bash
sed -n '110,140p' specs/001-guided-notes-import/spec.md; sed -n '157p' specs/001-guided-notes-import/spec.md
```

結果：
```
組成題目與小題。
2. **Given** 學習單中沒有任何 `{{答}}`，**When** 匯入，**Then** 系統使用表頭規則（User Story 2）。

---

### Edge Cases

- 前 20 列都找不到同時包含「題號」與「作答」的列：顯示「找不到表頭」，說明需要的關鍵字，不建立題目集（T5-errors-no-header）。
- 題號重複：顯示「題號重複」並列出重複題號所在的儲存格（例如第 3 題出現在 B9 與 B11），不建立題目集（T5-errors-duplicate）。
- 找到表頭但表頭以下沒有任何題目：顯示「沒有偵測到題目」，不建立題目集。
- 網址不是 Google 試算表網址：顯示「網址格式不正確」與正確網址的範例。
- 服務帳號沒有存取權限，或試算表不存在：顯示「無法存取試算表」，並顯示需要共享的服務帳號 email 與共享步驟。
- 題號欄有值但無法辨識為題號（例如「說明」「（以下空白）」）：處理方式見 FR-019。
- 題號不連續（例如 1、2、4）：可以匯入，但預覽顯示警告。
- 作答格原本已有內容（作答格就是標籤格時，指標籤以外的內容）：可以匯入，但預覽顯示警告（之後匯出會寫入這個格子）。
- 「作答」表頭沒有合併、作答範圍只有一欄，題組小題的標籤格右邊沒有格子：作答格就是標籤格，之後匯出寫成「（1）答案」（Q7）。
- 標籤格右邊、作答範圍內的格子都已有內容：取第一個當作答格，並顯示「作答格已有內容」的警告。
- 題目欄不存在或某題沒有題目敘述：可以匯入，題目摘要留空。
- 學習單有 100 題：3 秒內顯示預覽。
- Google 服務超過 15 秒沒有回應：顯示「讀取逾時」，建議稍後再試或改用 .xlsx，不建立題目集。
- 老師看完預覽後才修改試算表：建立的題目集以預覽當下讀到的內容為準；匯出前由 004 重新讀表比對（Q11）。
- 題號格、題目格、作答格都上下合併成兩列高的一題：仍算單題，不會變成兩個小題（FR-009）。
- 同一份學習單匯入兩次：建立兩個獨立的題目集；後建立的那一份預設名稱與既有題目集相同，名稱後面附上匯入時間以便區分。
- 題目敘述寫成兩列、作答格沒有上下合併時，第二列會依 FR-009 被當成同一題的小題；需要兩列敘述的單題，請把作答格上下合併。
- 匯入過程只讀取來源，任何情況下都不修改 Google 試算表或上傳的檔案。

## Requirements *(mandatory)*

### Functional Requirements

**來源與讀取**
- **FR-013**（Q7）：一列中作答欄的格子（合併時取左上角）內容以「（n）」標籤開頭時（全形或半形括號，括號內可有空白，n 可為全形數字），該格是標籤格，n MUST 視為小題編號，標籤以原本的寫法保存。作答格是同一列、標籤格右邊、仍在作答範圍內、尚未被其他小題使用的格子中第一個空白格（合併時取左上角）；這些格子都有內容時取第一個。標籤格右邊沒有這樣的格子時（例如作答範圍只有一欄），作答格就是標籤格。之後匯出只寫作答格、標籤格不動；作答格就是標籤格時才寫成「（1）答案」。作答欄的格子不是標籤時，它就是作答格。
```

### 進度清單　2026-10-22 12:35:36

```
001 程序开发（第 2 阶段起）

✓ 宪章关卡 1 改为「合并前勾完」（PR #4）
✓ 003 FR-023 澄清写进 spec（PR #9）
✓ 001 第 2 阶段：共用型别、设定、log、错误处理、储存格网格、xlsx 来源、预期结果档（126 个测试通过，已推送 PR #6）
✱ 001 第 3 阶段：解析器（找表头、逐列扫描、题号正规化、检查与警告），先写测试
○ 跑全部测试、导出 AI 对话纪录，推送并更新 PR #6 说明
○ 002 plan 的关卡文字跟着宪章修改（PR #8）
```

結果：
```
Status updated.
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/question-number.test.ts`　2026-10-22 12:37:28

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/question-number.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/text.test.ts`　2026-10-22 12:37:36

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/text.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/helpers/guided-notes-sheet.ts`　2026-10-22 12:37:48

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/helpers/guided-notes-sheet.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/parser-header.test.ts`　2026-10-22 12:38:09

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/parser-header.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/parser-scan.test.ts`　2026-10-22 12:38:49

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/parser-scan.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/parser-checks.test.ts`　2026-10-22 12:39:19

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/parser-checks.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Adjust expected warning order in test　2026-10-22 12:39:27

```bash
sed -i "s/expect(codes(result.warnings)).toEqual(\['ORPHAN_ROW', 'NUMBER_GAP', 'ANSWER_HAS_CONTENT', 'EMPTY_DESCRIPTION'\]);/expect(codes(result.warnings)).toEqual(['ORPHAN_ROW', 'NUMBER_GAP', 'EMPTY_DESCRIPTION', 'ANSWER_HAS_CONTENT']);/" server/tests/unit/guided-notes/parser-checks.test.ts && grep -n "ORPHAN_ROW', 'NUMBER_GAP'" server/tests/unit/guided-notes/parser-checks.test.ts
```

結果：
```
109:    expect(codes(result.warnings)).toEqual(['ORPHAN_ROW', 'NUMBER_GAP', 'EMPTY_DESCRIPTION', 'ANSWER_HAS_CONTENT']);
```

## Claude　2026-10-22 12:39:30

Now the fixtures integration test (T036) and performance test (T037).

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/guided-notes-fixtures.test.ts`　2026-10-22 12:39:41

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/guided-notes-fixtures.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/parser-performance.test.ts`　2026-10-22 12:39:47

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/parser-performance.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Confirm parser tests fail before implementation　2026-10-22 12:39:51

```bash
npx vitest run --project server 2>&1 | grep -E 'FAIL|Test Files|Tests ' | head -12
```

結果：
```
FAIL  |server| tests/integration/guided-notes-fixtures.test.ts [ server/tests/integration/guided-notes-fixtures.test.ts ]
 FAIL  |server| tests/unit/guided-notes/parser-checks.test.ts [ server/tests/unit/guided-notes/parser-checks.test.ts ]
 FAIL  |server| tests/unit/guided-notes/parser-header.test.ts [ server/tests/unit/guided-notes/parser-header.test.ts ]
 FAIL  |server| tests/unit/guided-notes/parser-performance.test.ts [ server/tests/unit/guided-notes/parser-performance.test.ts ]
 FAIL  |server| tests/unit/guided-notes/parser-scan.test.ts [ server/tests/unit/guided-notes/parser-scan.test.ts ]
 FAIL  |server| tests/unit/guided-notes/question-number.test.ts [ server/tests/unit/guided-notes/question-number.test.ts ]
 FAIL  |server| tests/unit/guided-notes/text.test.ts [ server/tests/unit/guided-notes/text.test.ts ]
 Test Files  7 failed | 7 passed (14)
      Tests  71 passed (71)
```

### 執行指令：Create parser source directory　2026-10-22 12:39:58

```bash
mkdir -p /home/claude/software_engineering_ncu_project/server/src/guided-notes/parser
```

結果：
```
(Bash completed with no output)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/options.ts`　2026-10-22 12:40:03

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/options.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/text.ts`　2026-10-22 12:40:10

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/text.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/question-number.ts`　2026-10-22 12:40:14

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/question-number.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/messages.ts`　2026-10-22 12:40:31

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/messages.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/header.ts`　2026-10-22 12:40:42

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/header.ts (file state is current in your context — no need to Read it back)
```

### 進度清單　2026-10-22 12:40:46

```
001 程序开发（第 2 阶段起）

✓ 宪章关卡 1 改为「合并前勾完」（PR #4）
✓ 003 FR-023 澄清写进 spec（PR #9）
✓ 001 第 2 阶段：共用型别、设定、log、错误处理、储存格网格、xlsx 来源、预期结果档（126 个测试通过，已推送 PR #6）
✱ 001 第 3 阶段：解析器测试已写好（表头、扫描、检查、T1～T5 比对、100 题效能）；正在写扫描与检查的实作
○ 跑全部测试、导出 AI 对话纪录，推送并更新 PR #6 说明
○ 002 plan 的关卡文字跟着宪章修改（PR #8）
```

結果：
```
Status updated.
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/scan.ts`　2026-10-22 12:41:44

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/scan.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/checks.ts`　2026-10-22 12:41:57

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/checks.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/index.ts`　2026-10-22 12:42:04

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/index.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Run server tests against parser implementation　2026-10-22 12:42:05

```bash
npx vitest run --project server 2>&1 | grep -E 'FAIL|×|Test Files|Tests |AssertionError|Expected|Received|^\s+[-+] ' | head -60
```

結果：
```
Test Files  14 passed (14)
      Tests  185 passed (185)
```

### 執行指令：Verify fixture tests, typecheck, and eyeball T2 output　2026-10-22 12:42:19

```bash
npx vitest run --project server tests/integration/guided-notes-fixtures.test.ts --reporter=verbose 2>&1 | grep -E '✓|×' ; npm run typecheck 2>&1 | grep -E 'error TS' | head; SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; cat > $SP/parse-t2.mts <<'EOF'
import { readFile } from 'node:fs/promises';
import { XlsxSource } from '/home/claude/software_engineering_ncu_project/server/src/guided-notes/xlsx-source.ts';
import { parseGuidedNotes } from '/home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/index.ts';
const dir = '/home/claude/software_engineering_ncu_project/tests/fixtures/guided-notes/';
for (const f of ['T2-group.xlsx', 'T5-errors-duplicate.xlsx', 'T5-errors-no-header.xlsx']) {
  const wb = await new XlsxSource(f, await readFile(dir + f)).readWorkbook();
  const r = parseGuidedNotes(wb.sheets[0]!.grid);
  if (r.ok) console.log(JSON.stringify(r.questions[0], null, 1).slice(0, 1500), r.stats);
  else console.log(f, r.errors.map(e => e.message));
}
EOF
npx tsx $SP/parse-t2.mts
```

結果：
```
✓ |server| tests/integration/guided-notes-fixtures.test.ts > 測試資料 T1～T5 的解析結果與 expected.json 完全相同 > T1-single.xlsx 65ms
 ✓ |server| tests/integration/guided-notes-fixtures.test.ts > 測試資料 T1～T5 的解析結果與 expected.json 完全相同 > T2-group.xlsx 20ms
 ✓ |server| tests/integration/guided-notes-fixtures.test.ts > 測試資料 T1～T5 的解析結果與 expected.json 完全相同 > T3-shifted.xlsx 10ms
 ✓ |server| tests/integration/guided-notes-fixtures.test.ts > 測試資料 T1～T5 的解析結果與 expected.json 完全相同 > T4-large.xlsx 11ms
 ✓ |server| tests/integration/guided-notes-fixtures.test.ts > 測試資料 T1～T5 的解析結果與 expected.json 完全相同 > T5-errors-no-header.xlsx 21ms
 ✓ |server| tests/integration/guided-notes-fixtures.test.ts > 測試資料 T1～T5 的解析結果與 expected.json 完全相同 > T5-errors-duplicate.xlsx 30ms
 ✓ |server| tests/integration/guided-notes-fixtures.test.ts > 測試資料 T1～T5 的解析結果與 expected.json 完全相同 > T1～T4 沒有錯誤也沒有警告 35ms
src/guided-notes/parser/index.ts(43,33): error TS2322: Type '{ code: "HEADER_NOT_FOUND" | "NO_QUESTIONS" | "DUPLICATE_NUMBER" | "NUMBER_GAP" | "ANSWER_HAS_CONTENT" | "EMPTY_DESCRIPTION" | "NO_QUESTION_COLUMN" | "UNRECOGNIZED_NUMBER" | "ORPHAN_ROW" | "ORPHAN_MARKER" | "QUESTION_WITHOUT_MARKER"; severity: "error" | "warning"; message: string; cells: { ...; }[]; }[]' is not assignable to type '{ code: "HEADER_NOT_FOUND" | "NO_QUESTIONS" | "DUPLICATE_NUMBER" | "NUMBER_GAP" | "ANSWER_HAS_CONTENT" | "EMPTY_DESCRIPTION" | "NO_QUESTION_COLUMN" | "UNRECOGNIZED_NUMBER" | "ORPHAN_ROW" | "ORPHAN_MARKER" | "QUESTION_WITHOUT_MARKER"; messag
…（以下省略 2534 字元）
```

### 執行指令：Type parse issues by severity and rerun checks　2026-10-22 12:42:53

```bash
python3 - <<'EOF'
import re
def sub(path, old, new, count=1):
    s=open(path,encoding='utf-8').read()
    assert old in s, (path, old)
    s=s.replace(old,new,count)
    open(path,'w',encoding='utf-8').write(s)

p='shared/src/guided-notes.ts'
sub(p,"""const ParseErrorSchema = ParseIssueSchema.extend({ severity: z.literal('error') });
export const ParseWarningSchema = ParseIssueSchema.extend({ severity: z.literal('warning') });""",
"""export const ParseErrorSchema = ParseIssueSchema.extend({ severity: z.literal('error') });
export type ParseError = z.infer<typeof ParseErrorSchema>;
export const ParseWarningSchema = ParseIssueSchema.extend({ severity: z.literal('warning') });
export type ParseWarning = z.infer<typeof ParseWarningSchema>;""")

open('server/src/guided-notes/parser/issues.ts','w',encoding='utf-8').write("""import type { CellRef, IssueCode, ParseError, ParseWarning } from '@buzzer/shared';

/** 建立解析錯誤：會讓解析失敗、不能建立題目集（FR-017）。 */
export function parseError(code: IssueCode, message: string, cells: CellRef[] = []): ParseError {
  return { code, severity: 'error', message, cells };
}

/** 建立解析警告：只提示，仍可建立題目集（FR-018）。 */
export function parseWarning(code: IssueCode, message: string, cells: CellRef[] = []): ParseWarning {
  return { code, severity: 'warning', message, cells };
}
""")

p='server/src/guided-notes/parser/checks.ts'
s=open(p,encoding='utf-8').read()
s=s.replace("import { type CellRef, type HeaderLayout, type ParseIssue, type ParseStats, type Question, cellRef, columnToLetters } from '@buzzer/shared';\nimport { PARSER_MESSAGES } from './messages';",
"import { type CellRef, type HeaderLayout, type ParseError, type ParseStats, type ParseWarning, type Question, cellRef, columnToLetters } from '@buzzer/shared';\nimport { parseError, parseWarning } from './issues';\nimport { PARSER_MESSAGES } from './messages';")
s=s.replace("""  errors: ParseIssue[];
  warnings: ParseIssue[];
  stats: ParseStats;""","""  errors: ParseError[];
  warnings: ParseWarning[];
  stats: ParseStats;""")
s=s.replace("""  const errors: ParseIssue[] = [];
  const warnings: ParseIssue[] = [];""","""  const errors: ParseError[] = [];
  const warnings: ParseWarning[] = [];""")
s=s.replace("errors.push(issue('NO_QUESTIONS', 'error', ","errors.push(parseError('NO_QUESTIONS', ")
s=s.replace("errors.push(issue('DUPLICATE_NUMBER', 'error', ","errors.push(parseError('DUPLICATE_NUMBER', ")
s=s.replace("warnings.push(issue('NUMBER_GAP', 'warning', PARSER_MESSAGES.numberGap(missing), []));","warnings.push(parseWarning('NUMBER_GAP', PARSER_MESSAGES.numberGap(missing)));")
s=s.replace("warnings.push(issue('EMPTY_DESCRIPTION', 'warning', ","warnings.push(parseWarning('EMPTY_DESCRIPTION', ")
s=s.replace("warnings.push(issue('ANSWER_HAS_CONTENT', 'warning', ","warnings.push(parseWarning('ANSWER_HAS_CONTENT', ")
s=s.replace("""
function issue(code: ParseIssue['code'], severity: ParseIssue['severity'], message: string, cells: CellRef[]): ParseIssue {
  return { code, severity, message, cells };
}
""","")
s=s.replace("PARSER_MESSAGES.noQuestions(layout.headerRow, columnToLetters(layout.numberColumn)), []));","PARSER_MESSAGES.noQuestions(layout.headerRow, columnToLetters(layout.numberColumn))));")
open(p,'w',encoding='utf-8').write(s)

p='server/src/guided-notes/parser/scan.ts'
s=open(p,encoding='utf-8').read()
s=s.replace("import { type CellRef, type CellValue, type HeaderLayout, type ParseIssue, type SubQuestion, cellRef } from '@buzzer/shared';\nimport type { CellGrid } from '../cell-grid';\n",
"import { type CellRef, type CellValue, type HeaderLayout, type ParseWarning, type SubQuestion, cellRef } from '@buzzer/shared';\nimport type { CellGrid } from '../cell-grid';\nimport { parseWarning } from './issues';\n")
s=s.replace("  warnings: ParseIssue[];\n}","  warnings: ParseWarning[];\n}")
s=s.replace("  const warnings: ParseIssue[] = [];","  const warnings: ParseWarning[] = [];")
s=s.replace("""    warnings.push({
      code: 'UNRECOGNIZED_NUMBER',
      severity: 'warning',
      message: PARSER_MESSAGES.unrecognizedNumber(skipping.numberCell, skipping.raw, skipping.skipped),
      cells: [skipping.numberCell, ...skipping.skipped],
    });""","""    warnings.push(
      parseWarning('UNRECOGNIZED_NUMBER', PARSER_MESSAGES.unrecognizedNumber(skipping.numberCell, skipping.raw, skipping.skipped), [
        skipping.numberCell,
        ...skipping.skipped,
      ]),
    );""")
s=s.replace("""    warnings.unshift({
      code: 'ORPHAN_ROW',
      severity: 'warning',
      message: PARSER_MESSAGES.orphanRows(orphanRows.map((orphan) => orphan.row)),
      cells: orphanRows.map((orphan) => orphan.cell),
    });""","""    warnings.unshift(
      parseWarning(
        'ORPHAN_ROW',
        PARSER_MESSAGES.orphanRows(orphanRows.map((orphan) => orphan.row)),
        orphanRows.map((orphan) => orphan.cell),
      ),
    );""")
open(p,'w',encoding='utf-8').write(s)

p='server/src/guided-notes/parser/index.ts'
s=open(p,encoding='utf-8').read()
s=s.replace("import type { ParseIssue, ParseResult, Question } from '@buzzer/shared';","import type { ParseResult, ParseWarning, Question } from '@buzzer/shared';")
s=s.replace("import { detectHeader } from './header';\n","import { detectHeader } from './header';\nimport { parseError, parseWarning } from './issues';\n")
s=s.replace("""    return { ok: false, layout: null, errors: [{ code: 'HEADER_NOT_FOUND', severity: 'error', message, cells: [] }], warnings: [] };""","""    return { ok: false, layout: null, errors: [parseError('HEADER_NOT_FOUND', message)], warnings: [] };""")
s=s.replace("""  const headerWarnings: ParseIssue[] =
    layout.questionColumn === null
      ? [{ code: 'NO_QUESTION_COLUMN', severity: 'warning', message: PARSER_MESSAGES.noQuestionColumn(resolved.questionKeywords), cells: [] }]
      : [];""","""  const headerWarnings: ParseWarning[] =
    layout.questionColumn === null ? [parseWarning('NO_QUESTION_COLUMN', PARSER_MESSAGES.noQuestionColumn(resolved.questionKeywords))] : [];""")
open(p,'w',encoding='utf-8').write(s)
EOF
grep -n 'ParseIssue\|issue(' server/src/guided-notes/parser/*.ts; npm run typecheck 2>&1 | grep -E 'error TS' | head; npx vitest run 2>&1 | grep -E 'Test Files|Tests '
```

結果：
```
Test Files  17 passed (17)
      Tests  240 passed (240)
```

### 執行指令：Mark Phase 3 tasks done and check secrets　2026-10-22 12:43:18

```bash
for t in T031 T032 T033 T034 T035 T036 T037 T038 T039 T040 T041 T042 T043 T044 T045; do sed -i "s/^- \[ \] $t /- [X] $t /" specs/001-guided-notes-import/tasks.md; done; grep -c '^- \[X\]' specs/001-guided-notes-import/tasks.md; grep -c '^- \[ \]' specs/001-guided-notes-import/tasks.md; npm run check:secrets 2>&1 | tail -1; git status --short
```

結果：
```
45
39
已檢查 181 個檔案，沒有發現機敏資料。
 M shared/src/guided-notes.ts
 M specs/001-guided-notes-import/tasks.md
?? server/src/guided-notes/parser/
?? server/tests/helpers/guided-notes-sheet.ts
?? server/tests/integration/guided-notes-fixtures.test.ts
?? server/tests/unit/guided-notes/parser-checks.test.ts
?? server/tests/unit/guided-notes/parser-header.test.ts
?? server/tests/unit/guided-notes/parser-performance.test.ts
?? server/tests/unit/guided-notes/parser-scan.test.ts
?? server/tests/unit/guided-notes/question-number.test.ts
?? server/tests/unit/guided-notes/text.test.ts
```

### 執行指令：Commit Phase 3 parser　2026-10-22 12:43:29

```bash
git add -A && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(001): Phase 3 US2：純函式解析器，T1～T5 結果與預期完全相同

完成 tasks.md 的 T031～T045（先寫測試、確認失敗，再寫實作）：
- parser/options.ts：解析設定的預設值；關鍵字清單是空的時候使用預設值。
- parser/text.ts：NFKC 加去除空白的比對文字、「（n）」標籤擷取（保留原寫法）、{{答}} 偵測。
- parser/question-number.ts：題號正規化（數值正整數；1、1.、１、Q1、第1題）。
- parser/messages.ts：每種解析訊息的繁體中文說明與下一步；缺號以「7～9」範圍表示。
- parser/header.ts：前 20 列找表頭，依題號、作答、題目的順序比對，三欄不同；
  「作答」表頭格的合併範圍是作答範圍。
- parser/scan.ts：逐列掃描（新題目、小題、空白列、兩列高單題、作答格不重複、
  標籤格右邊的作答格、FR-019 略過、ORPHAN_ROW）。
- parser/checks.ts：0 題、題號重複（每個題號一則錯誤）、題號不連續、題目敘述為空、
  作答格已有內容（作答格就是標籤格時只看標籤以外的內容）、統計數字。
- parser/index.ts：parseGuidedNotes 依序找表頭、掃描、檢查；標記模式留到 Phase 6。
- shared：另外匯出 ParseError、ParseWarning 型別。

測試：npm run typecheck 通過；npm test 17 個檔案 240 個測試通過（T1～T5 與 expected.json
逐項相同、T1～T4 沒有警告、100 題解析小於 1 秒）；npm run check:secrets 通過。

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git log --oneline -3
```

結果：
```
6248325 feat(001): Phase 3 US2：純函式解析器，T1～T5 結果與預期完全相同
b9076c8 feat(001): Phase 2 Foundational：共用型別、設定、log、錯誤處理、儲存格網格與 xlsx 來源
1e1946b docs(001): tasks 的 Gate 依修訂後的憲章品質關卡 1 改寫
```

### 執行指令：Review export tool and existing 001 logs　2026-10-22 12:43:37

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; sed -n '1,60p' $SP/tools/export_log.py; ls $SP; ls /home/claude/software_engineering_ncu_project/docs/ai-logs/001/
```

結果：
```
import json, re, sys
src, dst, start_marker, title = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
rows = [json.loads(l) for l in open(src, encoding='utf-8')]
start = next(i for i, r in enumerate(rows) if r.get('type') in ('user', 'assistant', 'attachment') and start_marker in json.dumps(r, ensure_ascii=False))
end_marker = sys.argv[5] if len(sys.argv) > 5 else None
end = next((i for i, r in enumerate(rows) if i > start and r.get('type') in ('user', 'assistant') and end_marker and end_marker in json.dumps(r, ensure_ascii=False)), len(rows))
def trunc(s, n=1500):
    s = s.strip()
    return s if len(s) <= n else s[:n] + f'\n…（以下省略 {len(s)-n} 字元）'
def fence(s, lang=''):
    s = s.replace(''''', "'''")
    return f''''{lang}\n{s}\n''''
out = [f'# {title}', '',
       '> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。', '']
SEEN = set()
def relay_parts(txt, ts):
    out = []
    key = txt.strip()
    if key in SEEN:
        return out
    SEEN.add(key)
    for m in re.finditer(r'<message [^>]*author="([^"]+)"[^>]*>(.*?)</message>', txt, re.S):
        out += [f'## 使用者（{m.group(1)}）　{ts}', '', m.group(2).strip(), '']
    for m in re.finditer(r'<cited [^>]*name="([^"]+)"[^>]*>(.*?)</cited>', txt, re.S):
        out += [f'## 使用者（{m.group(1)}，經其他討論串轉達）　{ts}', '', m.group(2).strip(), '']
    for m in re.finditer(r'<note>(.*?)</note>', txt, re.S):
        out += [f'### 其他 Claude 工作階段的附註　{ts}', '', trunc(m.group(1), 1500), '']
   
…（以下省略 2114 字元）
```

### 執行指令：Locate the Phase 2 start marker in transcript　2026-10-22 12:43:41

```bash
J=/root/.claude/projects/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214.jsonl; grep -n '001 第 2 阶段（共用型别' $J | cut -c1-80 | head; grep -n 'RequireTasks' $J | cut -c1-60 | tail -3; wc -l $J
```

結果：
```
4276:{"parentUuid":"5f4c097b-a178-45bf-b76d-bbf0d70b7981","isSidechain":false,"m
4343:{"parentUuid":"be5afdbf-6142-4ab6-b3c6-1c8bb2e9b4a1","isSidechain":false,"p
4937:{"parentUuid":"c642454d-734c-46d1-8121-051dc6765789","isSidechain":false,"m
4321:{"parentUuid":"2f822753-6809-47c7-98d8-df37eb552677","i
4343:{"parentUuid":"be5afdbf-6142-4ab6-b3c6-1c8bb2e9b4a1","i
4937:{"parentUuid":"c642454d-734c-46d1-8121-051dc6765789","i
4937 /root/.claude/projects/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214.jsonl
```

### 執行指令：Inspect transcript rows around Phase 2 start　2026-10-22 12:43:47

```bash
J=/root/.claude/projects/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214.jsonl; python3 -I - "$J" <<'EOF'
import json,sys
rows=[json.loads(l) for l in open(sys.argv[1],encoding='utf-8')]
for i in range(4268,4330):
    r=rows[i]; t=r.get('type'); m=r.get('message') or {}
    c=m.get('content')
    s=json.dumps(c,ensure_ascii=False)[:160] if c else json.dumps(r,ensure_ascii=False)[:120]
    print(i+1,t,r.get('timestamp','')[:19],s)
EOF
```

結果：
```
4269 attachment 2026-10-22T11:27:01 {"parentUuid": "fca9fd17-d8e7-4e0f-81e6-ae64f6e82d35", "isSidechain": false, "attachment": {"type": "total_tokens_remind
4270 attachment 2026-10-22T11:27:16 {"parentUuid": "39ea0603-f8ab-492b-ae25-0b99e4cf560c", "isSidechain": false, "attachment": {"type": "deferred_tools_reco
4271 assistant 2026-10-22T11:27:16 [{"type": "tool_use", "id": "toolu_01MrL5McDTaRL9CkmW3SR45C", "name": "Bash", "input": {"command": "S=/tmp/claude-0/-home-claude-software-engineering-ncu-projec
4272 user 2026-10-22T11:27:19 [{"tool_use_id": "toolu_01MrL5McDTaRL9CkmW3SR45C", "type": "tool_result", "content": "9", "is_error": false}]
4273 attachment 2026-10-22T11:27:19 {"parentUuid": "cb45aca0-07a0-48f2-8d16-826bbb9713ef", "isSidechain": false, "attachment": {"type": "total_tokens_remind
4274 attachment 2026-10-22T11:27:22 {"parentUuid": "2699059f-dff4-4824-b4be-e5b419065a78", "isSidechain": false, "attachment": {"type": "deferred_tools_reco
4275 assistant 2026-10-22T11:27:22 [{"type": "thinking", "thinking": "", "signature": "CAQS2wgKEAgTGAI4AUIIdGhpbmtpbmcSDGF5QTvH9G7EUHzx5BoMnh8ty/OgD6ee3chLIjCz7BQYXodh+SBnyQbfytKJZHuppRTK58tOsTZR
4276 assistant 2026-10-22T11:27:25 [{"type": "tool_use", "id": "toolu_01C1q8yV1LC3a64vjnkUhZF2", "name": "mcp__hearthbot__update_progress_checklist", "input": {"text": "先继续开发，不等寄信和开会（10/22 晚）\n\n
4277 user 2026-10-22T11:27:25 [{"tool_use_id": "toolu_01C1q8yV1LC3a64vjnkUhZF2", "type": "tool_result", "content": [{"type": "text", "text": "St
…（以下省略 8368 字元）
```

