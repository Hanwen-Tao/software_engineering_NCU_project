# 001 implement：Phase 4 Google 匯入、Phase 5 .xlsx 上傳與畫面（2026-10-22，Claude）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：本檔涵蓋 tasks.md 的 Phase 4（T046～T066：Google 試算表網址、服務帳號、預覽暫存、題目集儲存、7 個 API、匯入與題目集畫面）、Phase 5（T067～T071：.xlsx 上傳）與 Phase 7 的 T075（端對端測試）。每個 Phase 結束時執行 typecheck、npm test 與機敏資料檢查，並以真實瀏覽器截圖檢查畫面；截圖只用於檢查，沒有提交。中間因對話過長由系統自動摘要一次，摘要不列出。

### 執行指令：Show Phase 4 task list　2026-10-22 12:46:34

```bash
git checkout -q 001-guided-notes-import && sed -n '/^## Phase 4/,/^## Phase 5/p' specs/001-guided-notes-import/tasks.md
```

結果：
```
## Phase 4: User Story 1 - 從 Google 試算表匯入並確認題目集（Priority: P1）

**Goal**：老師貼上 Google 試算表網址 → 預覽（可切換工作表）→ 建立題目集或取消；題目集保存並列在清單（R2、FR-001、FR-002、FR-005、FR-006、FR-016、FR-017、FR-020～FR-023）

**Independent Test**：整合測試以假的 Google 用戶端回傳 T2 資料，走完預覽、切換、建立、清單；人工以 quickstart 情境 E 驗證真實試算表

### Tests for User Story 1 ⚠️

- [ ] T046 [P] [US1] 寫 `server/tests/unit/guided-notes/google-sheets-url.test.ts`：contracts/guided-notes-source.md 網址表的每一列
- [ ] T047 [P] [US1] 建立 `tests/fixtures/google-sheets/T2-group.sheets.json`：依 Sheets API v4 `spreadsheets.get` 回應格式（`properties.title`、`sheets[].properties`、`merges` 為從 0 起算且結束不含的 `GridRange`、`data[].rowData[].values[].effectiveValue`），內容與 `T2-group.xlsx` 相同
- [ ] T048 [P] [US1] 寫 `server/tests/unit/guided-notes/google-sheets-source.test.ts`：以假的 sheets 用戶端回傳 T2 資料，轉出的網格與 `XlsxSource` 讀 `T2-group.xlsx` 的網格一致、兩者解析結果完全相同（FR-004）；請求帶有 `includeGridData` 與 fields 遮罩；403 與 404 → `not-accessible`、逾時 → `timeout`、其他 → `unavailable`
- [ ] T049 [P] [US1] 寫 `server/tests/unit/guided-notes/google-auth.test.ts`：沒設定環境變數 → `NO_CREDENTIALS`；檔案不存在 → `CREDENTIALS_FILE_MISSING`；不是服務帳號金鑰 → `CREDENTIALS_INVALID`；正常時只取出 `client_email`，回傳的物件與 log 都不含 `private_key`（以暫存目錄中的假金鑰檔測試，假金鑰不得是真實金鑰）
- [ ] T050 [P] [US1] 寫 `server/tests/unit/import/preview-store.test.ts`：以注入的 clock 驗證 30 分鐘到期、最多 20 份時移除最舊的、移除後取不到
- [ ] T051 [P] [US1] 寫 `server/tests/unit/question-sets/json-file-question-set-repository.test.ts`：使用暫存目錄；儲存後可列出（依匯入時間由新到舊）與取得；寫入經由 `.tmp` 再改名；損毀的 JSON 檔被略過並記 log，清單其他項目正常
- [ ] T
…（以下省略 3766 字元）
```

### 執行指令：Inspect googleapis sheets package exports　2026-10-22 12:46:40

```bash
ls node_modules/@googleapis/sheets/build/ 2>/dev/null; cat node_modules/@googleapis/sheets/package.json | grep -E '"(main|types|version)"'; grep -n 'export' node_modules/@googleapis/sheets/build/index.d.ts | head -20; cat node_modules/google-auth-library/package.json | grep '"version"'
```

結果：
```
index.d.ts
index.js
index.js.map
tsconfig.tsbuildinfo
v4.d.ts
v4.js
v4.js.map
  "version": "18.1.1",
  "main": "build/index.js",
  "types": "build/index.d.ts",
4:export declare const VERSIONS: {
7:export declare function sheets(version: 'v4'): sheets_v4.Sheets;
8:export declare function sheets(options: sheets_v4.Options): sheets_v4.Sheets;
10:export { auth };
11:export { sheets_v4 };
12:export { AuthPlus, GlobalOptions, APIRequestContext, GoogleConfigurable, StreamMethodOptions, MethodOptions, BodyResponseCallback, } from 'googleapis-common';
  "version": "11.3.1",
```

### 執行指令：Inspect spreadsheets.get params and schema types　2026-10-22 12:46:44

```bash
D=node_modules/@googleapis/sheets/build/v4.d.ts; grep -n 'interface Params\$Resource\$Spreadsheets\$Get ' -A 22 $D | grep -v '^\-\-' | grep -vE '^\s*[0-9]+-\s*\*' | head -20; grep -n 'get(params: Params\$Resource\$Spreadsheets\$Get' $D | head -5; grep -n 'interface Schema\$ExtendedValue ' -A 30 $D | grep -E 'Value\?' ; grep -n 'interface Schema\$GridRange ' -A 25 $D | grep -E 'Index\?|sheetId\?'
```

結果：
```
5792:    export interface Params$Resource$Spreadsheets$Get extends StandardParameters {
5793-        /**
5796-        commentsViewMode?: string;
5797-        /**
5800-        excludeTablesInBandedRanges?: boolean;
5801-        /**
5804-        includeGridData?: boolean;
5805-        /**
5808-        ranges?: string[];
5809-        /**
5812-        spreadsheetId?: string;
5813-    }
5814-    export interface Params$Resource$Spreadsheets$Getbydatafilter extends StandardParameters {
5685:        get(params: Params$Resource$Spreadsheets$Get, options: StreamMethodOptions): Promise<GaxiosResponseWithHTTP2<Readable>>;
5687:        get(params: Params$Resource$Spreadsheets$Get, options: StreamMethodOptions | BodyResponseCallback<Readable>, callback: BodyResponseCallback<Readable>): void;
5688:        get(params: Params$Resource$Spreadsheets$Get, options: MethodOptions | BodyResponseCallback<Schema$Spreadsheet>, callback: BodyResponseCallback<Schema$Spreadsheet>): void;
5689:        get(params: Params$Resource$Spreadsheets$Get, callback: BodyResponseCallback<Schema$Spreadsheet>): void;
2538-        boolValue?: boolean | null;
2542-        errorValue?: Schema$ErrorValue;
2546-        formulaValue?: string | null;
2550-        numberValue?: number | null;
2554-        stringValue?: string | null;
2827-        endColumnIndex?: number | null;
2831-        endRowIndex?: number | null;
2835-        sheetId?: number | null;
2839-        startColumnIndex?: number | null;
2843-        startRowI
…（以下省略 21 字元）
```

### 執行指令：Inspect method options and gaxios timeout type　2026-10-22 12:46:54

```bash
D=node_modules/@googleapis/sheets/build/v4.d.ts; sed -n '5680,5690p' $D; grep -n 'fields?:' node_modules/googleapis-common/build/src/api.d.ts | head -3; grep -n 'interface MethodOptions' -A 12 node_modules/googleapis-common/build/src/api.d.ts | head -16; grep -n 'interface GaxiosOptions' -A 3 node_modules/gaxios/build/cjs/src/common.d.ts 2>/dev/null | head; ls node_modules/gaxios/build 2>/dev/null; grep -rn 'timeout?:' node_modules/gaxios/build/*/src/common.d.ts 2>/dev/null | head -3
```

結果：
```
* @param params - Parameters for request
         * @param options - Optionally override request options, such as `url`, `method`, and `encoding`.
         * @param callback - Optional callback that handles the response.
         * @returns A promise if used with async/await, or void if used with a callback.
         */
        get(params: Params$Resource$Spreadsheets$Get, options: StreamMethodOptions): Promise<GaxiosResponseWithHTTP2<Readable>>;
        get(params?: Params$Resource$Spreadsheets$Get, options?: MethodOptions): Promise<GaxiosResponseWithHTTP2<Schema$Spreadsheet>>;
        get(params: Params$Resource$Spreadsheets$Get, options: StreamMethodOptions | BodyResponseCallback<Readable>, callback: BodyResponseCallback<Readable>): void;
        get(params: Params$Resource$Spreadsheets$Get, options: MethodOptions | BodyResponseCallback<Schema$Spreadsheet>, callback: BodyResponseCallback<Schema$Spreadsheet>): void;
        get(params: Params$Resource$Spreadsheets$Get, callback: BodyResponseCallback<Schema$Spreadsheet>): void;
        get(callback: BodyResponseCallback<Schema$Spreadsheet>): void;
29:export interface MethodOptions extends GaxiosOptions {
30-    apiVersion?: string;
31-    rootUrl?: string;
32-    http2?: boolean;
33-    userAgentDirectives?: UserAgentDirective[];
34-}
35-export interface StreamMethodOptions extends MethodOptions {
36-    responseType: 'stream';
37-}
38-/**
39- * An additional directive to add to the user agent header.
40- * Directives come i
…（以下省略 521 字元）
```

### 執行指令：Check dependency versions and web skeleton　2026-10-22 12:47:09

```bash
npm ls google-auth-library gaxios 2>/dev/null | head -12; ls web/src web/tests; cat web/src/App.tsx web/src/main.tsx web/tests/app.test.tsx web/package.json | head -120
```

結果：
```
classroom-buzzer@0.1.0 /home/claude/software_engineering_ncu_project
`-- @buzzer/server@0.1.0 -> ./server
  +-- @googleapis/sheets@18.1.1
  | `-- googleapis-common@9.3.1
  |   +-- gaxios@8.3.1 deduped
  |   `-- google-auth-library@11.3.1 deduped
  `-- google-auth-library@11.3.1
    +-- gaxios@8.3.1
    `-- gcp-metadata@9.2.2
      `-- gaxios@8.3.1 deduped

web/src:
App.tsx
main.tsx
styles.css

web/tests:
app.test.tsx
setup.ts
import { Link, Route, Routes } from 'react-router';

/** 001 之後的 Phase 會把佔位頁換成真正的頁面（web/src/pages/teacher/）。 */
export function App() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b-2 border-slate-900 px-6 py-4">
        <Link to="/" className="text-2xl font-bold no-underline">
          課堂搶答系統
        </Link>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/teacher/import" element={<PlaceholderPage title="匯入學習單" />} />
          <Route path="/teacher/question-sets" element={<PlaceholderPage title="題目集" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  );
}

function HomePage() {
  return (
    <section>
      <h1 className="mb-6 text-3xl font-bold">老師功能</h1>
      <ul className="space-y-3">
        <li>
          <Link to="/teacher/import">匯入學習單</Link>
        </li>
        <li>
          <Link to="/teacher/question-sets">題目集</L
…（以下省略 2143 字元）
```

### 執行指令：Peek Phase 5 tasks and timezone notes　2026-10-22 12:48:18

```bash
sed -n '/^## Phase 5/,/^## Phase 6/p' specs/001-guided-notes-import/tasks.md | grep -E '^- \['; grep -n 'Asia/Taipei\|台北時間' specs/001-guided-notes-import/*.md | head -5
```

結果：
```
- [ ] T067 [P] [US3] 寫 `server/tests/integration/import-xlsx-api.test.ts`：上傳 T2 預覽成功且結果與 Google 假資料的結果相同；超過 5 MB 為 `FILE_TOO_LARGE`；PNG 為 `FILE_NOT_XLSX`；舊版 .xls 為 `FILE_NOT_XLSX` 且 hint 提示另存為 .xlsx；損毀的 ZIP 為 `FILE_UNREADABLE`；缺少 `fileName` 為 `VALIDATION_ERROR`；建立後保存的 `.source.xlsx` 與上傳內容逐位元組相同（FR-022）；上傳的原始內容在匯入前後雜湊相同（FR-005）
- [ ] T068 [P] [US3] 寫 `web/tests/ImportPage.test.tsx`：Google 停用時顯示原因與設定方式，且 .xlsx 上傳可用；選擇超過 5 MB 的檔案時直接顯示「檔案太大」
- [ ] T069 [US3] 在 `server/src/import/import-service.ts` 加入 `previewXlsx(fileName, buffer)`：以 `XlsxSource` 讀取，其餘與 Google 共用同一段流程；預覽保存原始檔案，`createQuestionSet` 時透過儲存庫寫成 `<id>.source.xlsx`
- [ ] T070 [US3] 在 `server/src/import/import-routes.ts` 加入 `POST /api/teacher/imports/xlsx?fileName=`：`express.raw({ limit: '5mb', type: () => true })` 接收本文，`fileName` 必填（research R-15）
- [ ] T071 [US3] 在 `web/src/pages/teacher/ImportPage.tsx` 加入 .xlsx 上傳區（`accept=".xlsx"`、前端先檢查 5 MB 上限、以 `encodeURIComponent` 傳送檔名），Google 停用時把 .xlsx 上傳放在最上方
specs/001-guided-notes-import/research.md:33:| R-22 | 識別碼、時間與綁定位址 | `crypto.randomUUID()`；時間存 ISO 8601（UTC），畫面以台北時間顯示；預設只綁定 127.0.0.1 |
specs/001-guided-notes-import/research.md:308:- **Decision**：題目集與預覽的編號用 `crypto.randomUUID()`；時間以 ISO 8601（UTC）保存，畫面以台北時間顯示。
specs/001-guided-notes-import/tasks.md:148:- [ ] T059 [US1] 建立 `server/src/import/import-service.ts` 與 `server/src/import/messages.ts`：`previewGoogle(url)`（解析網址 → 讀活頁簿 → 每個工作表 `detectHeader` → 選預設工作表：gid 優先、否則第一個有表頭的、否則第一個 → 解析 → 存入暫存）、`selectSheet(previewId, sheetNam
…（以下省略 359 字元）
```

### 執行指令：Create Phase 4 directories　2026-10-22 12:48:24

```bash
mkdir -p /home/claude/software_engineering_ncu_project/tests/fixtures/google-sheets /home/claude/software_engineering_ncu_project/server/tests/unit/import /home/claude/software_engineering_ncu_project/server/tests/unit/question-sets /home/claude/software_engineering_ncu_project/server/src/import /home/claude/software_engineering_ncu_project/server/src/question-sets
```

結果：
```
(Bash completed with no output)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/google-sheets-url.test.ts`　2026-10-22 12:48:30

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/google-sheets-url.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Generate Sheets API fixture from T2 xlsx　2026-10-22 12:48:40

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad && cat > $SP/gen-sheets-json.mts <<'EOF'
import { readFile, writeFile } from 'node:fs/promises';
import { XlsxSource } from '/home/claude/software_engineering_ncu_project/server/src/guided-notes/xlsx-source.ts';
const root = '/home/claude/software_engineering_ncu_project/tests/fixtures/';
const wb = await new XlsxSource('T2-group.xlsx', await readFile(root + 'guided-notes/T2-group.xlsx')).readWorkbook();
const grid = wb.sheets[0]!.grid;
const rowData = [];
for (let r = 1; r <= grid.lastRow; r++) {
  const values = [];
  let lastNonEmpty = 0;
  for (let c = 1; c <= grid.lastColumn; c++) if (grid.value(r, c) !== null) lastNonEmpty = c;
  for (let c = 1; c <= lastNonEmpty; c++) {
    const v = grid.value(r, c);
    if (v === null) { values.push({}); continue; }
    if (typeof v === 'number') values.push({ effectiveValue: { numberValue: v }, formattedValue: String(v) });
    else if (typeof v === 'boolean') values.push({ effectiveValue: { boolValue: v }, formattedValue: v ? 'TRUE' : 'FALSE' });
    else values.push({ effectiveValue: { stringValue: v }, formattedValue: v });
  }
  rowData.push(values.length ? { values } : {});
}
const merges = [...grid.merges]
  .sort((a, b) => a.top - b.top || a.left - b.left)
  .map((m) => ({ sheetId: 0, startRowIndex: m.top - 1, endRowIndex: m.bottom, startColumnIndex: m.left - 1, endColumnIndex: m.right }));
const doc = {
  properties: { title: '計算機概論基礎 學習單' },
  sheets: [{ properties: { sheetId: 0, title: '學習單', index: 0 }, merges, data: [{ rowData }] }],
};
await writeFile(root + 'google-sheets/T2-group.sheets.json', JSON.stringify(doc, null, 2) + '\n');
console.log(rowData.length, merges.length);
EOF
npx tsx $SP/gen-sheets-json.mts && head -30 tests/fixtures/google-sheets/T2-group.sheets.json && wc -l tests/fixtures/google-sheets/T2-group.sheets.json
```

結果：
```
13 13
{
  "properties": {
    "title": "計算機概論基礎 學習單"
  },
  "sheets": [
    {
      "properties": {
        "sheetId": 0,
        "title": "學習單",
        "index": 0
      },
      "merges": [
        {
          "sheetId": 0,
          "startRowIndex": 1,
          "endRowIndex": 2,
          "startColumnIndex": 1,
          "endColumnIndex": 8
        },
        {
          "sheetId": 0,
          "startRowIndex": 3,
          "endRowIndex": 4,
          "startColumnIndex": 2,
          "endColumnIndex": 6
        },
        {
          "sheetId": 0,
          "startRowIndex": 3,
          "endRowIndex": 4,
283 tests/fixtures/google-sheets/T2-group.sheets.json
```

### Write：`/home/claude/software_engineering_ncu_project/tests/fixtures/google-sheets/README.md`　2026-10-22 12:48:53

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/tests/fixtures/google-sheets/README.md (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/helpers/google-fake.ts`　2026-10-22 12:48:58

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/helpers/google-fake.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/google-sheets-source.test.ts`　2026-10-22 12:49:19

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/google-sheets-source.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/google-auth.test.ts`　2026-10-22 12:49:31

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/guided-notes/google-auth.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/import/preview-store.test.ts`　2026-10-22 12:49:43

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/import/preview-store.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/helpers/question-set-sample.ts`　2026-10-22 12:49:51

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/helpers/question-set-sample.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/question-sets/json-file-question-set-repository.test.ts`　2026-10-22 12:50:08

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/question-sets/json-file-question-set-repository.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/helpers/test-app.ts`　2026-10-22 12:50:35

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/helpers/test-app.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/import-google-api.test.ts`　2026-10-22 12:51:19

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/import-google-api.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/question-sets-api.test.ts`　2026-10-22 12:51:24

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/question-sets-api.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Check CI results for PR #6 and #8　2026-10-22 12:51:27

```bash
for sha in 5c75d52 46282b0; do gh api "repos/asdf243/software_engineering_NCU_project/commits/$sha/check-runs" --jq '.check_runs[] | [.name, .status, .conclusion] | @tsv'; done
```

### 進度清單　2026-10-22 12:51:30

```
001 程序开发（第 2 阶段起）

✓ 宪章关卡 1 改为「合并前勾完」（PR #4）
✓ 003 FR-023 澄清写进 spec（PR #9）
✓ 001 第 2 阶段：共用型别、设定、log、错误处理、储存格网格、xlsx 来源、预期结果档
✓ 001 第 3 阶段：解析器，T1～T5 与预期结果完全相同（240 个测试，PR #6 CI 通过）
✓ 002 plan 的关卡文字跟着宪章修改，并带进 001 的新程序（PR #8）
✓ 更新项目记忆
✱ 001 第 4 阶段（伺服器）：网址解析、Google 来源、服务帐号检查、预览暂存、题目集储存、汇入 API；测试已写好，正在写实作
○ 001 第 4 阶段（画面）：汇入页、预览、题目集清单
○ 001 第 5 阶段：.xlsx 上传
```

結果：
```
檢查與測試	in_progress	
檢查與測試	completed	success
```

結果：
```
Status updated.
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/google-sheets-url.ts`　2026-10-22 12:51:38

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/google-sheets-url.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/google-sheets-source.ts`　2026-10-22 12:51:57

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/google-sheets-source.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/guided-notes/google-auth.ts`　2026-10-22 12:52:08

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/guided-notes/google-auth.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Typecheck Google modules　2026-10-22 12:52:09

```bash
npx tsc --noEmit -p server/tsconfig.json 2>&1 | grep -E 'src/guided-notes/google' | head -20
```

結果：
```
(Bash completed with no output)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/import/preview-store.ts`　2026-10-22 12:52:25

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/import/preview-store.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/question-sets/question-set-repository.ts`　2026-10-22 12:52:29

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/question-sets/question-set-repository.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/question-sets/json-file-question-set-repository.ts`　2026-10-22 12:52:40

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/question-sets/json-file-question-set-repository.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/import/messages.ts`　2026-10-22 12:52:52

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/import/messages.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/import/import-service.ts`　2026-10-22 12:53:44

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/import/import-service.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/import/import-routes.ts`　2026-10-22 12:53:47

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/import/import-routes.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/src/question-sets/question-set-routes.ts`　2026-10-22 12:53:51

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/src/question-sets/question-set-routes.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Wire import and question-set routes into app　2026-10-22 12:53:54

```bash
python3 - <<'EOF'
p='server/src/app.ts'
s=open(p,encoding='utf-8').read()
s=s.replace("""import { serveWeb } from './http/static-web';
import type { Logger } from './logger';
""","""import { serveWeb } from './http/static-web';
import { importRoutes } from './import/import-routes';
import type { ImportService } from './import/import-service';
import type { Logger } from './logger';
import type { QuestionSetRepository } from './question-sets/question-set-repository';
import { questionSetRoutes } from './question-sets/question-set-routes';
""")
s=s.replace("""  webDistDir: string | null;
  logger: Logger;
}""","""  webDistDir: string | null;
  logger: Logger;
  importService: ImportService;
  questionSets: QuestionSetRepository;
}""")
s=s.replace("""  app.use('/api', () => {""","""  app.use('/api/teacher', importRoutes(deps.importService), questionSetRoutes(deps.importService, deps.questionSets));

  app.use('/api', () => {""")
open(p,'w',encoding='utf-8').write(s)
EOF
cat server/src/app.ts | sed -n '20,50p'
```

結果：
```
/**
 * 組裝 Express 應用程式。所有相依物件都由參數傳入，測試可以替換（plan「全專案共用約定」第 2 點）。
 * 002 起各領域的路由在這裡掛上 /api/teacher、/api/student、/api/screen。
 */
export function createApp(deps: AppDeps): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestLog(deps.logger));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/teacher', importRoutes(deps.importService), questionSetRoutes(deps.importService, deps.questionSets));

  app.use('/api', () => {
    throw new ApiError('NOT_FOUND', HTTP_MESSAGES.notFound.message, { hint: HTTP_MESSAGES.notFound.hint });
  });

  serveWeb(app, deps.webDistDir);
  app.use(createErrorHandler(deps.logger));
  return app;
}
```

> （2026-10-22 12:55:32：對話過長，之前的內容由系統自動摘要後接續，摘要不列出。）

### 執行指令：Show working tree status and key server files　2026-10-22 12:55:35

```bash
git status --short && cat server/src/index.ts && cat server/tests/integration/app.test.ts && cat server/tests/helpers/test-app.ts && sed -n 1,80p server/src/app.ts
```

結果：
```
M server/src/app.ts
?? server/src/guided-notes/google-auth.ts
?? server/src/guided-notes/google-sheets-source.ts
?? server/src/guided-notes/google-sheets-url.ts
?? server/src/import/
?? server/src/question-sets/
?? server/tests/helpers/google-fake.ts
?? server/tests/helpers/question-set-sample.ts
?? server/tests/helpers/test-app.ts
?? server/tests/integration/import-google-api.test.ts
?? server/tests/integration/question-sets-api.test.ts
?? server/tests/unit/guided-notes/google-auth.test.ts
?? server/tests/unit/guided-notes/google-sheets-source.test.ts
?? server/tests/unit/guided-notes/google-sheets-url.test.ts
?? server/tests/unit/import/
?? server/tests/unit/question-sets/
?? tests/fixtures/google-sheets/
import { createServer } from 'node:http';
import { join } from 'node:path';
import { createApp } from './app';
import { type Config, ConfigError, REPO_ROOT, loadConfig } from './config';
import { createLogger } from './logger';
import { attachRealtime } from './realtime/socket';

const config = loadConfigOrExit();

const logger = createLogger(config.logLevel);
const webDistDir = join(REPO_ROOT, 'web', 'dist');

const httpServer = createServer(createApp({ webDistDir, logger }));
attachRealtime(httpServer, (message) => {
  logger.info(message);
});

httpServer.listen(config.port, config.host, () => {
  logger.info({ dataDir: config.dataDir, googleImport: config.googleCredentialsPath !== null }, '設定已載入');
  console.log(`課堂搶答系統已啟動：http://${config.host}:${config.port}`);
});

/
…（以下省略 7408 字元）
```

### 執行指令：Inspect config keywords and parser options　2026-10-22 12:55:37

```bash
grep -n "headerKeywords\|DEFAULT_HEADER_KEYWORDS" -A4 server/src/config.ts | head -40 && grep -n "export" server/src/guided-notes/google-auth.ts server/src/guided-notes/parser/options.ts && sed -n 1,40p server/src/guided-notes/parser/options.ts
```

結果：
```
29:  headerKeywords: HeaderKeywords;
30-}
31-
32:export const DEFAULT_HEADER_KEYWORDS: Readonly<HeaderKeywords> = Object.freeze({
33-  number: ['題號'],
34-  question: ['題目'],
35-  answer: ['作答'],
36-});
--
71:    headerKeywords: {
72:      number: parseKeywords(read('GN_NUMBER_KEYWORDS'), DEFAULT_HEADER_KEYWORDS.number),
73:      question: parseKeywords(read('GN_QUESTION_KEYWORDS'), DEFAULT_HEADER_KEYWORDS.question),
74:      answer: parseKeywords(read('GN_ANSWER_KEYWORDS'), DEFAULT_HEADER_KEYWORDS.answer),
75-    },
76-  };
77-}
78-
server/src/guided-notes/google-auth.ts:10:export const SHEETS_READONLY_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
server/src/guided-notes/google-auth.ts:12:export type GoogleImportStatus =
server/src/guided-notes/google-auth.ts:17:export interface GoogleImport {
server/src/guided-notes/google-auth.ts:27:export function inspectGoogleCredentials(credentialsPath: string | null): GoogleImportStatus {
server/src/guided-notes/google-auth.ts:63:export function createGoogleImport(credentialsPath: string | null, logger: Logger): GoogleImport {
server/src/guided-notes/parser/options.ts:2:export interface ParseOptions {
server/src/guided-notes/parser/options.ts:12:export const DEFAULT_PARSE_OPTIONS: Readonly<ParseOptions> = Object.freeze({
server/src/guided-notes/parser/options.ts:21:export function resolveParseOptions(options: Partial<ParseOptions> = {}): ParseOptions {
/** 解析設定（data-model.md 的 ParseOptions）。關鍵字由 `config.ts` 的 `GN_*_KE
…（以下省略 1236 字元）
```

### 執行指令：Show createGoogleImport　2026-10-22 12:55:39

```bash
sed -n 55,100p server/src/guided-notes/google-auth.ts
```

結果：
```
typeof parsed.private_key !== 'string'
  ) {
    return { enabled: false, reason: 'CREDENTIALS_INVALID' };
  }
  return { enabled: true, serviceAccountEmail: parsed.client_email, credentialsPath };
}

/** 依設定建立 Google 匯入；啟動時記錄是否啟用與服務帳號 email（或停用原因）。 */
export function createGoogleImport(credentialsPath: string | null, logger: Logger): GoogleImport {
  const status = inspectGoogleCredentials(credentialsPath);
  if (status.enabled) {
    logger.info({ serviceAccountEmail: status.serviceAccountEmail }, 'Google 試算表匯入已啟用');
  } else {
    logger.warn({ reason: status.reason }, 'Google 試算表匯入停用，仍可上傳 .xlsx');
  }

  let client: SheetsClient | null = null;
  return {
    status,
    source(spreadsheetId) {
      if (!status.enabled) {
        throw new Error('Google 試算表匯入停用');
      }
      client ??= sheets({ version: 'v4', auth: new GoogleAuth({ keyFile: status.credentialsPath, scopes: [SHEETS_READONLY_SCOPE] }) });
      return new GoogleSheetsSource(client, spreadsheetId);
    },
  };
}
```

### 執行指令：Wire server entry and update app test, then typecheck　2026-10-22 12:55:50

```bash
cat > server/src/index.ts <<'EOF'
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { createApp } from './app';
import { type Config, ConfigError, REPO_ROOT, loadConfig } from './config';
import { createGoogleImport } from './guided-notes/google-auth';
import { ImportService } from './import/import-service';
import { PreviewStore } from './import/preview-store';
import { createLogger } from './logger';
import { JsonFileQuestionSetRepository } from './question-sets/json-file-question-set-repository';
import { attachRealtime } from './realtime/socket';

const config = loadConfigOrExit();

const logger = createLogger(config.logLevel);
const webDistDir = join(REPO_ROOT, 'web', 'dist');
const clock = () => new Date();

const google = createGoogleImport(config.googleCredentialsPath, logger);
const questionSets = new JsonFileQuestionSetRepository(config.dataDir, logger);
const importService = new ImportService({
  previews: new PreviewStore(clock),
  questionSets,
  google,
  parseOptions: {
    numberKeywords: config.headerKeywords.number,
    questionKeywords: config.headerKeywords.question,
    answerKeywords: config.headerKeywords.answer,
  },
  clock,
  newId: randomUUID,
  logger,
});

const httpServer = createServer(createApp({ webDistDir, logger, importService, questionSets }));
attachRealtime(httpServer, (message) => {
  logger.info(message);
});

httpServer.listen(config.port, config.host, () => {
  logger.info({ dataDir: config.dataDir }, '設定已載入');
  console.log(`課堂搶答系統已啟動：http://${config.host}:${config.port}`);
  console.log(
    google.status.enabled
      ? `Google 試算表匯入：已啟用，請把試算表共用給 ${google.status.serviceAccountEmail}`
      : `Google 試算表匯入：停用（${google.status.reason}），仍可上傳 .xlsx`,
  );
});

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
EOF
python3 - <<'EOF'
import re
p='server/tests/integration/app.test.ts'
s=open(p).read()
s=s.replace("""import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createLogger } from '../../src/logger';

const logger = createLogger('silent');

describe('伺服器骨架', () => {
  const api = createApp({ webDistDir: null, logger });
""","""import type { Express } from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from '../helpers/test-app';

describe('伺服器骨架', () => {
  let api: Express;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ app: api, cleanup } = await createTestApp());
  });

  afterAll(async () => {
    await cleanup();
  });
""")
s=s.replace("""    let distDir: string;
    let app: ReturnType<typeof createApp>;
""","""    let distDir: string;
    let app: Express;
    let cleanupApp: () => Promise<void>;
""")
s=s.replace("""      app = createApp({ webDistDir: distDir, logger });
    });

    afterAll(async () => {
      await rm(distDir, { recursive: true, force: true });
""","""      ({ app, cleanup: cleanupApp } = await createTestApp({ webDistDir: distDir }));
    });

    afterAll(async () => {
      await cleanupApp();
      await rm(distDir, { recursive: true, force: true });
""")
open(p,'w').write(s)
EOF
npm run typecheck 2>&1 | tail -20
```

結果：
```
> classroom-buzzer@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json && npm run typecheck --workspaces


> @buzzer/shared@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json


> @buzzer/server@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json


> @buzzer/web@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json
```

### 執行指令：Run server test suite　2026-10-22 12:56:02

```bash
npx vitest run --project server 2>&1 | tail -60
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  21 passed (21)
      Tests  262 passed (262)
   Start at  12:56:05
   Duration  3.57s (import 54%, tests 29%, transform 15%, worker 2%)

     Import  |server| 78 modules were evaluated 174 times · 3.78s total, 54% of tracked time
             ~384ms faster with isolate: false — shared modules are evaluated once per worker instead of once per file
             learn more: https://vitest.dev/guide/improving-performance#test-isolation
```

### 執行指令：List server test files and counts　2026-10-22 12:56:13

```bash
npx vitest run --project server --reporter=verbose 2>&1 | grep -E "✓|✗|×|FAIL" | sed -E 's/ > .*//' | sort | uniq -c | sort -rn | head -40; find server/tests -name "*.test.ts" | sort
```

結果：
```
33  ✓ |server| tests/unit/guided-notes/question-number.test.ts
     23  ✓ |server| tests/unit/guided-notes/parser-scan.test.ts
     22  ✓ |server| tests/integration/import-google-api.test.ts
     18  ✓ |server| tests/unit/guided-notes/text.test.ts
     17  ✓ |server| tests/unit/guided-notes/parser-checks.test.ts
     16  ✓ |server| tests/unit/guided-notes/google-sheets-url.test.ts
     15  ✓ |server| tests/unit/guided-notes/parser-header.test.ts
     15  ✓ |server| tests/unit/guided-notes/fixtures-expected.test.ts
     15  ✓ |server| tests/unit/config.test.ts
     11  ✓ |server| tests/unit/guided-notes/cell-grid.test.ts
     10  ✓ |server| tests/unit/guided-notes/google-sheets-source.test.ts
     10  ✓ |server| tests/unit/guided-notes/google-auth.test.ts
      9  ✓ |server| tests/unit/question-sets/json-file-question-set-repository.test.ts
      9  ✓ |server| tests/unit/guided-notes/xlsx-source.test.ts
      8  ✓ |server| tests/unit/http/error-handler.test.ts
      8  ✓ |server| tests/integration/app.test.ts
      7  ✓ |server| tests/integration/guided-notes-fixtures.test.ts
      6  ✓ |server| tests/unit/import/preview-store.test.ts
      5  ✓ |server| tests/unit/logger.test.ts
      4  ✓ |server| tests/integration/question-sets-api.test.ts
      1  ✓ |server| tests/unit/guided-notes/parser-performance.test.ts
server/tests/integration/app.test.ts
server/tests/integration/guided-notes-fixtures.test.ts
server/tests/integration/import-google-api.test.ts
server/tests/integration
…（以下省略 897 字元）
```

### 執行指令：Show npm scripts and Phase 4-5 tasks　2026-10-22 12:56:22

```bash
grep -n '"scripts"' -A20 package.json && awk '/^## Phase 4/,/^## Phase 6/' specs/001-guided-notes-import/tasks.md
```

結果：
```
15:  "scripts": {
16-    "dev": "concurrently --kill-others-on-fail --names server,web --prefix-colors blue,green \"npm run dev -w server\" \"npm run dev -w web\"",
17-    "build": "npm run typecheck && npm run build -w web",
18-    "start": "npm run start -w server",
19-    "test": "vitest run",
20-    "test:e2e": "playwright test",
21-    "typecheck": "tsc --noEmit -p tsconfig.json && npm run typecheck --workspaces",
22-    "check:secrets": "node scripts/check-secrets.mjs"
23-  },
24-  "devDependencies": {
25-    "@playwright/test": "^1.64.1",
26-    "@types/node": "^22.20.5",
27-    "concurrently": "^10.0.6",
28-    "typescript": "~6.0.3",
29-    "vitest": "^5.0.5"
30-  },
31-  "overrides": {
32-    "exceljs": {
33-      "uuid": "^11.1.1"
34-    }
35-  }
## Phase 4: User Story 1 - 從 Google 試算表匯入並確認題目集（Priority: P1）

**Goal**：老師貼上 Google 試算表網址 → 預覽（可切換工作表）→ 建立題目集或取消；題目集保存並列在清單（R2、FR-001、FR-002、FR-005、FR-006、FR-016、FR-017、FR-020～FR-023）

**Independent Test**：整合測試以假的 Google 用戶端回傳 T2 資料，走完預覽、切換、建立、清單；人工以 quickstart 情境 E 驗證真實試算表

### Tests for User Story 1 ⚠️

- [ ] T046 [P] [US1] 寫 `server/tests/unit/guided-notes/google-sheets-url.test.ts`：contracts/guided-notes-source.md 網址表的每一列
- [ ] T047 [P] [US1] 建立 `tests/fixtures/google-sheets/T2-group.sheets.json`：依 Sheets API v4 `spreadsheets.get` 回應格式（`properties.title`、`sheets[].properties`、`merges` 為從 0 起算且結束不含的 `GridRange`、`data[].rowData[].values[].effectiveValue`），內容與 `T2-group.xlsx` 相同
- [ ] T048 [P] [US1] 寫 `server/tests/unit/g
…（以下省略 5872 字元）
```

### 執行指令：List integration test case names　2026-10-22 12:56:29

```bash
grep -n "it(" server/tests/integration/import-google-api.test.ts server/tests/integration/question-sets-api.test.ts
```

結果：
```
server/tests/integration/import-google-api.test.ts:60:    it('啟用時回傳服務帳號 email 與 .xlsx 上限', async () => {
server/tests/integration/import-google-api.test.ts:67:    it('停用時說明原因與下一步', async () => {
server/tests/integration/import-google-api.test.ts:77:    it('T2 預覽成功：4 題、預設工作表「學習單」、建議名稱', async () => {
server/tests/integration/import-google-api.test.ts:91:    it('沒有 gid 時預選第一個找得到表頭的工作表', async () => {
server/tests/integration/import-google-api.test.ts:102:    it('網址帶 gid 時預選該工作表；找不到該 gid 時改選第一個有表頭的', async () => {
server/tests/integration/import-google-api.test.ts:108:    it('所有工作表都找不到表頭：選第一個，預覽顯示錯誤（不是 HTTP 錯誤）', async () => {
server/tests/integration/import-google-api.test.ts:116:    it('INVALID_URL：附正確網址範例', async () => {
server/tests/integration/import-google-api.test.ts:125:    it('缺少 url → VALIDATION_ERROR', async () => {
server/tests/integration/import-google-api.test.ts:132:    it('GOOGLE_DISABLED', async () => {
server/tests/integration/import-google-api.test.ts:140:    it('SPREADSHEET_NOT_ACCESSIBLE：details 與 hint 含服務帳號 email', async () => {
server/tests/integration/import-google-api.test.ts:152:    it('GOOGLE_TIMEOUT', async () => {
server/tests/integration/import-google-api.test.ts:159:    it('GOOGLE_UNAVAILABLE', async () => {
server/tests/integration/import-google-api.test.ts:172:    it('切換工作表以快照重新解析，不再呼叫 Google；到期時間重新計算', async () => {
server/tests/integration/import-google-api.test.ts:185:    it('SHEET_NOT_FOUND 與 PREVIEW_NOT_FOUND', async () => {
server/tests/int
…（以下省略 996 字元）
```

### 執行指令：Mark Phase 4 server tasks done, run all tests, secret scan, check CI　2026-10-22 12:56:33

```bash
sed -i -E 's/^- \[ \] (T0(4[6-9]|5[0-9]|60) )/- [X] \1/' specs/001-guided-notes-import/tasks.md && grep -c "^- \[X\] T0\(4[6-9]\|5[0-9]\|60\)" specs/001-guided-notes-import/tasks.md && npm test 2>&1 | grep -E "Test Files|Tests " && npm run check:secrets 2>&1 | tail -3 && gh api repos/asdf243/software_engineering_NCU_project/commits/5c75d52/check-runs --jq '.check_runs[] | "\(.name) \(.status) \(.conclusion)"'
```

結果：
```
15
 Test Files  24 passed (24)
      Tests  317 passed (317)
> node scripts/check-secrets.mjs

已檢查 204 個檔案，沒有發現機敏資料。
檢查與測試 completed success
```

### 進度清單　2026-10-22 12:56:46

```
001 开发（门禁改为合并前勾选，先继续实作）

✓ 003 FR-023 澄清（只去掉前后空白）
✓ 001 Phase 2 基础模块（shared schema、设定、log、错误格式、.xlsx 读取）
✓ 001 Phase 3 学习单解析器（T1～T5 与预期结果一致）
✓ PR #6 CI 通过（head 5c75d52）
✓ 001 Phase 4 服务端：Google 网址解析、服务账号、预览暂存、题目集保存、7 个 API（317 个测试通过）
✱ 提交并推送 Phase 4 服务端
○ 001 Phase 4 网页端：API client、汇入页、预览、题目集清单
○ 001 Phase 5 .xlsx 上传
○ 导出 AI 记录、更新 PR #6 说明
```

結果：
```
Status updated.
```

### 執行指令：Commit and push Phase 4 server work　2026-10-22 12:56:52

```bash
git add -A && git status --short | head -40 && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(001): Phase 4 從 Google 試算表匯入（伺服器）

- Google 試算表網址解析（含 /u/n/ 與 gid）、服務帳號狀態判斷（只取 client_email，不記錄金鑰）
- GoogleSheetsSource：一次 spreadsheets.get、15 秒逾時、GridRange 轉換、錯誤分類
- 預覽暫存（30 分鐘、最多 20 份）、JSON 檔題目集儲存庫（.tmp 再改名）
- ImportService 與 7 個老師端 API；index.ts 組裝並顯示 Google 匯入狀態
- 測試：Google 假用戶端回傳 T2，與 .xlsx 解析結果相同；伺服器 21 個檔案 262 個測試通過

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git log --oneline -1 && git push -q origin 001-guided-notes-import 2>&1 | tail -2
```

結果：
```
M  server/src/app.ts
A  server/src/guided-notes/google-auth.ts
A  server/src/guided-notes/google-sheets-source.ts
A  server/src/guided-notes/google-sheets-url.ts
A  server/src/import/import-routes.ts
A  server/src/import/import-service.ts
A  server/src/import/messages.ts
A  server/src/import/preview-store.ts
M  server/src/index.ts
A  server/src/question-sets/json-file-question-set-repository.ts
A  server/src/question-sets/question-set-repository.ts
A  server/src/question-sets/question-set-routes.ts
A  server/tests/helpers/google-fake.ts
A  server/tests/helpers/question-set-sample.ts
A  server/tests/helpers/test-app.ts
M  server/tests/integration/app.test.ts
A  server/tests/integration/import-google-api.test.ts
A  server/tests/integration/question-sets-api.test.ts
A  server/tests/unit/guided-notes/google-auth.test.ts
A  server/tests/unit/guided-notes/google-sheets-source.test.ts
A  server/tests/unit/guided-notes/google-sheets-url.test.ts
A  server/tests/unit/import/preview-store.test.ts
A  server/tests/unit/question-sets/json-file-question-set-repository.test.ts
M  specs/001-guided-notes-import/tasks.md
A  tests/fixtures/google-sheets/README.md
A  tests/fixtures/google-sheets/T2-group.sheets.json
4407b7a feat(001): Phase 4 從 Google 試算表匯入（伺服器）
remote: This repository moved. Please use the new location:        
remote:   https://github.com/asdf243/software_engineering_NCU_project.git
```

### 執行指令：Inspect existing web package structure　2026-10-22 12:56:59

```bash
find web -path web/node_modules -prune -o -path web/dist -prune -o -type f -print | sort && cat web/package.json && cat web/src/App.tsx web/src/main.tsx 2>/dev/null; ls web/tests; cat web/tests/*.tsx | head -60; cat web/vite.config.ts web/tsconfig.json
```

結果：
```
web/index.html
web/package.json
web/src/App.tsx
web/src/main.tsx
web/src/styles.css
web/tests/app.test.tsx
web/tests/setup.ts
web/tsconfig.json
web/vite.config.ts
{
  "name": "@buzzer/web",
  "version": "0.1.0",
  "private": true,
  "description": "課堂搶答系統的老師、學生與大螢幕畫面（React）",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "typecheck": "tsc --noEmit -p tsconfig.json"
  },
  "dependencies": {
    "@buzzer/shared": "*",
    "react": "^19.3.1",
    "react-dom": "^19.3.1",
    "react-router": "^8.5.0"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.3.3",
    "@testing-library/dom": "^10.4.2",
    "@testing-library/react": "^16.3.3",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.1.2",
    "jsdom": "^29.1.1",
    "tailwindcss": "^4.3.3",
    "vite": "^8.3.5"
  }
}
import { Link, Route, Routes } from 'react-router';

/** 001 之後的 Phase 會把佔位頁換成真正的頁面（web/src/pages/teacher/）。 */
export function App() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b-2 border-slate-900 px-6 py-4">
        <Link to="/" className="text-2xl font-bold no-underline">
          課堂搶答系統
        </Link>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/teacher/import" element={<PlaceholderPage title="匯入學習單" />} />
          <Route path="/teacher/questi
…（以下省略 3038 字元）
```

### 執行指令：Read shared import API schema and web styles　2026-10-22 12:57:02

```bash
cat shared/src/api/import.ts && cat web/src/styles.css web/tests/setup.ts && ls specs/001-guided-notes-import/ specs/001-guided-notes-import/contracts
```

結果：
```
import { z } from 'zod';
import { ParseResultSchema } from '../guided-notes';
import { QuestionSetNameSchema } from '../question-set';

/** 匯入 API 的請求與回應（contracts/teacher-api.md）。 */

/** 上傳 .xlsx 的大小上限：5 MB（FR-003）。 */
export const XLSX_MAX_BYTES = 5 * 1024 * 1024;

/** 匯入預覽保留的時間：30 分鐘（research R-13）。 */
export const PREVIEW_TTL_MS = 30 * 60 * 1000;

export const GoogleDisabledReasonSchema = z.enum(['NO_CREDENTIALS', 'CREDENTIALS_FILE_MISSING', 'CREDENTIALS_INVALID']);
export type GoogleDisabledReason = z.infer<typeof GoogleDisabledReasonSchema>;

/** GET /api/teacher/imports/capabilities */
export const ImportCapabilitiesSchema = z.object({
  google: z.discriminatedUnion('enabled', [
    z.object({ enabled: z.literal(true), serviceAccountEmail: z.string().min(1) }),
    z.object({
      enabled: z.literal(false),
      reason: GoogleDisabledReasonSchema,
      message: z.string().min(1),
      hint: z.string().min(1),
    }),
  ]),
  xlsx: z.object({ maxBytes: z.number().int().positive() }),
});
export type ImportCapabilities = z.infer<typeof ImportCapabilitiesSchema>;

/** POST /api/teacher/imports/google。網址格式由伺服器檢查（INVALID_URL），這裡只要求是文字。 */
export const GooglePreviewRequestSchema = z.object({ url: z.string() });
export type GooglePreviewRequest = z.infer<typeof GooglePreviewRequestSchema>;

/** PUT /api/teacher/imports/{previewId}/selected-sheet */
export const SelectSheetRequestSchema = z.object({ sheetName: z.string().min(1) });
export type SelectSheetRequest = z.infer
…（以下省略 1823 字元）
```

### 執行指令：Read teacher API contract　2026-10-22 12:57:04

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

### 執行指令：Read spec FRs and plan UI notes　2026-10-22 12:57:05

```bash
grep -n "FR-020\|FR-017\|FR-016\|FR-021\|使用者故事 1\|User Story 1" -A3 specs/001-guided-notes-import/spec.md | head -80; grep -n "畫面\|UI\|前端\|web/" specs/001-guided-notes-import/plan.md | head -40
```

結果：
```
24:### User Story 1 - 從 Google 試算表匯入並確認題目集 (Priority: P1)
25-
26-老師在匯入頁面貼上 Google 試算表的網址。系統讀取試算表後列出工作表，預設選好第一個找得到表頭的工作表，
27-接著顯示預覽：總題數、每題是單題還是題組（含幾個小題）、每個小題的作答格位置、題目敘述摘要，以及警告。
--
83:**Independent Test**: 上傳 T1～T4 的 .xlsx，預覽結果與 User Story 1、2 的預期結果相同；同一份學習單分別用
84-Google 試算表與 .xlsx 匯入，兩份題目集的題號、類型、作答格位置與標籤完全一致。
85-
86-**Acceptance Scenarios**:
--
90:2. **Given** 老師上傳 T2-group.xlsx，**When** 系統解析完成，**Then** 預覽內容與 User Story 1 情境 2 相同。
91-3. **Given** 老師上傳的不是 .xlsx 或檔案損毀，**When** 系統讀取，**Then** 顯示「無法讀取檔案」與原因，且不建立
92-   題目集。
93-
--
163:- **FR-016**（Q9）：解析完成後 MUST 先顯示預覽：來源名稱與工作表、表頭位置、總題數、單題與題組數量、每題的類型與小題數、每個小題的作答格位置、標籤與標籤格位置、題目摘要、所有警告；題目依試算表由上到下的順序列出。老師按「建立題目集」後才建立題目集，按「取消」則不留下任何資料。預覽 MUST 保留 30 分鐘（同時最多保留 20 份，超過時最舊的先失效）；過期或系統重新啟動後，老師要重新讀取，畫面 MUST 說明原因。
164:- **FR-017**（Q10）：下列情況 MUST 顯示清楚、可據以行動的錯誤訊息，且 MUST NOT 建立題目集：網址格式不正確、無法存取試算表（同時顯示需要共享的服務帳號 email）、找不到表頭、沒有偵測到題目、題號重複（列出重複題號所在的儲存格）、檔案無法讀取。
165-- **FR-018**（Q9）：下列情況 MUST 在預覽顯示警告但仍允許建立：題號不連續（最小與最大題號之間缺少題號，警告列出缺少的題號；只看缺號，不看排列順序）、作答格原本已有內容（作答格就是標籤格或標記格時，指去掉標籤與標記後的內容）、題目敘述為空。
166-- **FR-019**（Q3、Q9）：題號欄有值但無法辨識為題號時，系統 MUST 略過該列，並在預覽顯示警告（列出儲存格位置與原值）；從該列到下一個可辨識題號之前、原本會被當成小題的列，也一併略過並列入同一則警告；其餘題目照常匯入。
167:- **FR-020**（Q9）：預覽中老師只能「建立題目集」或「取消」，系統 MUST NOT 提供修改辨識結果的功能；預覽 MUST 提示：結果有誤時，請修改試算表後重新讀取，或改用 `{{答}}` 標記（FR-014）。
168-
169-**題目集**
170-
171:- **FR-021**（R2、R5）：題目集 MUST 保存：名稱（預設為「試算表或檔案名稱 - 工作表名稱」，與既有題目集同名時，後面附上匯入時間；老師可在建立前修改，去除前後空白後 1～100 字）、來源類型與識別（試算表 ID 或檔名）、工作表名稱、表頭列與各欄位置、匯入時間，以及每題的題號、類型、題目敘述、每個小題的作答格位置、標籤與匯入時的原值，足以讓 004 在匯出前重新讀表比對（Q1
…（以下省略 1006 字元）
```

### 執行指令：Read US1 scenarios, web structure, quickstart　2026-10-22 12:57:08

```bash
sed -n 24,80p specs/001-guided-notes-import/spec.md && sed -n 190,225p specs/001-guided-notes-import/plan.md && grep -n "情境\|Scenario" specs/001-guided-notes-import/quickstart.md | head -30
```

結果：
```
### User Story 1 - 從 Google 試算表匯入並確認題目集 (Priority: P1)

老師在匯入頁面貼上 Google 試算表的網址。系統讀取試算表後列出工作表，預設選好第一個找得到表頭的工作表，
接著顯示預覽：總題數、每題是單題還是題組（含幾個小題）、每個小題的作答格位置、題目敘述摘要，以及警告。
老師確認無誤後按「建立題目集」，系統保存題目集，之後建立搶答活動時可以選用；老師也可以取消，不留下任何資料。

**Why this priority**: 匯入是整個搶答流程的起點（R2），沒有題目集就無法開始活動；Google 試算表是課程指定的
學習單來源。

**Independent Test**: 把官方範本 T1、T2 的副本共享給系統的服務帳號，貼上網址後檢查預覽的題數與作答格位置
是否與 `tests/fixtures/guided-notes/README.md` 的預期結果相同，再確認建立的題目集在重新啟動系統後仍然存在。

**Acceptance Scenarios**:

1. **Given** T1（官方單題範本）已共享給服務帳號，**When** 老師貼上網址並讀取，**Then** 預覽顯示 6 題、全部是
   單題，作答格依序為 G5、G7、G9、G11、G13、G15，工作表為「學習單」。
2. **Given** T2（官方題組範本）已共享給服務帳號，**When** 老師貼上網址並讀取，**Then** 預覽顯示 4 題：第 1、2 題
   各為 2 個小題的題組（作答格 H5、H6，標籤格 G5「（1）」、G6「（2）」；作答格 H8、H9，標籤格 G8、G9），
   第 3、4 題為單題（G11、G13）。
3. **Given** 預覽已顯示，**When** 老師按「建立題目集」，**Then** 系統保存題目集並顯示成功訊息，題目集出現在
   題目集清單中。
4. **Given** 預覽已顯示，**When** 老師按「取消」，**Then** 系統不建立題目集，題目集清單不變。
5. **Given** 網址含有特定工作表（例如網址帶有工作表代碼），**When** 老師讀取，**Then** 系統預選該工作表。
6. **Given** 試算表有多個工作表，**When** 老師改選另一個工作表，**Then** 預覽改為顯示該工作表的解析結果。

---

### User Story 2 - 版型不同的學習單也能正確辨識 (Priority: P1)

助教或老師使用的學習單，表頭可能不在第 4 列、作答欄可能不在 G 欄、題與題之間可能沒有空白列，題號也可能
寫成文字。系統依表頭關鍵字找出題號欄、題目欄與作答欄，再逐列判斷新題目、題組小題與空白列，正確辨識每一題。

**Why this priority**: 課程規定不得以靜態方式匯入（憲章原則四），助教會換一份學習單測試；辨識錯誤會讓後續
搶答與匯出全部出錯。

**Independent Test**: 以 .xlsx 測試資料 T3、T4 匯入（不需要網路與憑證），比對預覽與預期結果。

**Acceptance Scenarios**:

1. **Given** T3（表頭在第 2 列，題號在 C 欄、作答在 H:I 欄），**When** 匯入，**Then** 辨識出 4 題：第 1、2 題為
   2 個小題的題組（作答格 I3、I4，標籤格 H3、H4；作答格 I6、I7，標籤格 
…（以下省略 2792 字元）
```

### 執行指令：Read quickstart scenarios and guided-notes types　2026-10-22 12:57:11

```bash
sed -n 76,135p specs/001-guided-notes-import/quickstart.md && grep -n "export\|z.object\|: z\." shared/src/guided-notes.ts | head -80
```

結果：
```
## 5. 人工驗證情境

每個情境記下實際結果與截圖。座標與題數以 `tests/fixtures/guided-notes/README.md` 為準。

### 情境 A：.xlsx 匯入 T1～T4（User Story 2、3；SC-001）

1. 在匯入頁選「上傳 .xlsx」，依序上傳 `tests/fixtures/guided-notes/` 的 T1、T2、T3、T4。
2. 每份都檢查預覽：表頭位置、總題數、單題與題組數、每個小題的作答格、標籤與標籤格。
3. 預期：
   - T1：表頭第 4 列；6 題單題，G5、G7、G9、G11、G13、G15。
   - T2：4 題；第 1 題作答格 H5、H6（標籤格 G5「（1）」、G6「（2）」），第 2 題 H8、H9（標籤格 G8、G9），第 3 題 G11，第 4 題 G13。
   - T3：表頭第 2 列；作答格 I3、I4、I6、I7（標籤格 H3、H4、H6、H7）、H9、H11。
   - T4：12 題、15 個作答格；第 3 題 H7～H9（標籤格 G7～G9），第 6 題 H12、H13（標籤格 G12、G13）；題號 1～12。
4. 按「建立題目集」，題目集清單出現對應的項目。

### 情境 B：錯誤訊息（SC-002、SC-005）

| 操作 | 預期 |
|---|---|
| 上傳 `T5-errors-no-header.xlsx` | 「找不到表頭」，說明需要「題號」「作答」關鍵字；「建立題目集」按鈕不能按 |
| 上傳 `T5-errors-duplicate.xlsx` | 「題號重複」，指出第 3 題在 B9 與 B11；不能建立 |
| 上傳一個 .txt 或 .png 檔 | 「這不是 .xlsx 檔」 |
| 上傳超過 5 MB 的檔案 | 「檔案太大」，說明上限 5 MB |
| 貼上 `https://example.com` | 「網址格式不正確」，附正確網址範例 |

每則訊息都要說明原因與下一步怎麼做。

### 情境 C：取消與重新啟動（User Story 1 情境 3、4；FR-023）

1. 上傳 T1，看到預覽後按「取消」：回到匯入頁，題目集清單沒有新增。
2. 上傳 T2 並建立題目集；在終端機按 Ctrl+C 停止系統，再 `npm start` 重新啟動。
3. 預期：題目集清單仍有 T2；`data/question-sets/` 中有對應的 `.json` 與 `.source.xlsx`。

### 情境 D：沒有 Google 憑證（User Story 3 情境 1；FR-006）

1. 把 `.env` 的 `GOOGLE_APPLICATION_CREDENTIALS` 那一行刪掉或在前面加 `#`，重新啟動。
2. 預期：匯入頁說明 Google 匯入目前無法使用、原因與設定方式，.xlsx 上傳照常可用；畫面與終端機都沒有出現任何金鑰內容。

### 情境 E：Google 試算表匯入（User Story 1；SC-001、SC-004）

前置：依路線圖 0.7，把 T1、T2（官方範本副本）與 T3～T5（上傳後「儲存為 Google 試算表」）共享給服務帳號 email，
權限設為編輯者。

1. 碼錶計時，貼上 T1 的網址 → 讀取 → 看預覽 → 建立題目集。預期結果與情境 A 的 T1 相同，全程 2 分鐘內完成。
2. 依序匯入 T2～T4，結果與情境 A
…（以下省略 2739 字元）
```

### 執行指令：Read guided-notes and cell-ref shared types　2026-10-22 12:57:13

```bash
sed -n 1,131p shared/src/guided-notes.ts && cat shared/src/cell-ref.ts | head -40 && sed -n 1,60p shared/src/question-set.ts
```

結果：
```
import { z } from 'zod';
import { CellRefSchema } from './cell-ref';

/**
 * 學習單解析的共用型別（data-model.md）。伺服器的解析器產生這些資料，
 * 匯入預覽 API 與題目集檔案也直接使用，前後端共用同一份定義（research R-07）。
 */

const PositiveInt = z.number().int().positive();
const NonNegativeInt = z.number().int().nonnegative();

/** 儲存格的值。空字串一律存成 `null`；日期為序列數值；公式取計算結果。 */
export const CellValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
export type CellValue = z.infer<typeof CellValueSchema>;

/** 表頭定位：表頭模式，或 `{{答}}` 標記模式（FR-014）。 */
export const HeaderLayoutSchema = z
  .object({
    mode: z.enum(['header', 'marker']),
    headerRow: PositiveInt,
    numberColumn: PositiveInt,
    questionColumn: PositiveInt.nullable(),
    answerColumn: PositiveInt,
    answerColumnEnd: PositiveInt,
  })
  .refine((layout) => layout.answerColumnEnd >= layout.answerColumn, {
    message: 'answerColumnEnd 不可小於 answerColumn',
    path: ['answerColumnEnd'],
  });
export type HeaderLayout = z.infer<typeof HeaderLayoutSchema>;

/** 題型：單題只有一個小題，題組有兩個以上（Q6、FR-012）。 */
export const QuestionTypeSchema = z.enum(['single', 'group']);
export type QuestionType = z.infer<typeof QuestionTypeSchema>;

export const SubQuestionSchema = z
  .object({
    order: PositiveInt,
    label: z.string().nullable(),
    labelNumber: z.number().nullable(),
    labelCell: CellRefSchema.nullable(),
    answerCell: CellRefSchema,
    originalValue: CellValueSchema,
    description: z.string().nullable(),
  })
  .refine((sub) => (sub.label === null) =
…（以下省略 5811 字元）
```

### 執行指令：Read CellRef schema, API errors, constitution principle 8　2026-10-22 12:57:57

```bash
sed -n 40,80p shared/src/cell-ref.ts && cat shared/src/api/errors.ts | sed -n 1,60p && grep -n "原則八" -A12 .specify/memory/constitution.md | head -30 && cat shared/package.json | head -20
```

結果：
```
throw new RangeError(`不是有效的儲存格位置：${a1}`);
  }
  const [, letters = '', digits = ''] = match;
  return { row: Number(digits), column: lettersToColumn(letters) };
}

/** 由列、欄產生 A1 表示法，例如 (5, 7) → `G5`。 */
export function toA1(row: number, column: number): string {
  if (!Number.isInteger(row) || row < 1) {
    throw new RangeError(`列號必須是正整數：${row}`);
  }
  return `${columnToLetters(column)}${row}`;
}

export const CellRefSchema = z
  .object({
    sheet: z.string().min(1),
    row: z.number().int().positive(),
    column: z.number().int().positive(),
    a1: z.string(),
  })
  // zod 4 在欄位檢查失敗後仍會執行 refine，所以列欄無效時直接略過，交給欄位本身的錯誤。
  .refine((ref) => !isPositiveInt(ref.row) || !isPositiveInt(ref.column) || ref.a1 === toA1(ref.row, ref.column), {
    message: 'a1 必須和 row、column 一致',
    path: ['a1'],
  });

export type CellRef = z.infer<typeof CellRefSchema>;

function isPositiveInt(value: number): boolean {
  return Number.isInteger(value) && value >= 1;
}

export function cellRef(sheet: string, row: number, column: number): CellRef {
  if (sheet === '') {
    throw new RangeError('工作表名稱不可為空');
  }
  return { sheet, row, column, a1: toA1(row, column) };
}
import { z } from 'zod';

/**
 * API 錯誤代碼與錯誤格式（contracts/teacher-api.md、plan「全專案共用約定」第 1 點）。
 * 002 起新增的錯誤代碼也加在這裡，並在 `API_ERROR_STATUS` 指定 HTTP 狀態碼。
 */

export const API_ERROR_STATUS = {
  VALIDATION_ERROR: 400,
  INVALID_URL: 400,
  GOOGLE_DISABLED: 409,
  SPREADSHEET_NOT_ACCESSIBLE: 403,
  GOOGLE_TIMEOUT: 504,
  GOOGLE_UNAVAILA
…（以下省略 1087 字元）
```

### 執行指令：Find constitution UI principles　2026-10-22 12:58:00

```bash
ls .specify/memory/ 2>/dev/null; grep -rn "八" .specify/memory/constitution.md | head -10; grep -n "可及\|無障礙\|字級\|投影\|對比" .specify/memory/constitution.md docs/*.md 2>/dev/null | head -20
```

結果：
```
constitution.md
85:### 八、使用者體驗 (User Experience)
.specify/memory/constitution.md:91:- 老師畫面與大螢幕畫面 MUST 適合教室投影：字級夠大、對比清楚。
docs/共同需求基準.md:15:| 大螢幕 | 唯讀畫面，給教室投影用，不需登入 |
docs/共同需求基準.md:46:| E4-3 | 大螢幕結果頁 | 唯讀頁面，適合投影：搶答中顯示倒數與「已送出組數」（不顯示答案），結束後顯示每題成功組與答案 |
```

### 執行指令：Read UX principle, summary schema, vitest config　2026-10-22 12:58:02

```bash
sed -n 85,100p .specify/memory/constitution.md && grep -n "QuestionSetSummarySchema" -A12 shared/src/question-set.ts && cat vitest.config.ts 2>/dev/null || ls vitest*
```

結果：
```
### 八、使用者體驗 (User Experience)

**規則**

- 介面 MUST 使用繁體中文。
- 每個錯誤 MUST 有清楚且可據以行動的訊息，說明發生了什麼事，以及使用者下一步該怎麼做。
- 老師畫面與大螢幕畫面 MUST 適合教室投影：字級夠大、對比清楚。

**理由**：使用者是課堂中的老師與學生，錯誤訊息不清楚會打斷上課；Demo 影片也以這些畫面呈現。

### 九、子功能與版本控制 (Sub-features and Version Control)

**規則**

- 系統 MUST 拆分為多個子功能，每個子功能有獨立的 spec、plan、tasks，並在獨立分支開發。
- 每個子功能 MUST 經另一位組員審查 Pull Request 後，才能合併到 `main`。
77:export const QuestionSetSummarySchema = z.object({
78-  id: z.uuid(),
79-  name: z.string(),
80-  importedAt: z.iso.datetime(),
81-  sourceKind: z.enum(['google', 'xlsx']),
82-  sourceTitle: z.string(),
83-  sheetName: z.string(),
84-  questionCount: z.number().int().nonnegative(),
85-  groupCount: z.number().int().nonnegative(),
86-});
87:export type QuestionSetSummary = z.infer<typeof QuestionSetSummarySchema>;
import { defineConfig } from 'vitest/config';

// 一次執行三個套件的測試（research R-18）。自動測試一律不連線到 Google。
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'shared',
          root: './shared',
          environment: 'node',
          include: ['tests/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'server',
          root: './server',
          environment: 'node',
          include: ['tests/**/*.test.ts'],
        },
      },
      {
        extends: './web/vite.config.ts',
        test: {
          name: 'web',
          root: './web',
          environment: 'jsdom',
          include: ['tests/**/*.test.{ts,tsx}'],
          setupFiles: ['./tests
…（以下省略 48 字元）
```

### 執行指令：Check web dependency versions and router exports　2026-10-22 12:59:31

```bash
node -e "for (const p of ['react-router','react','@testing-library/react','@testing-library/dom','jsdom','vite','zod']) { try { console.log(p, require(require.resolve(p + '/package.json', {paths:['web']})).version) } catch (e) { console.log(p, 'ERR', e.message) } }" && node -e "const rr=require(require.resolve('react-router',{paths:['web']})); console.log(['Routes','Route','NavLink','Outlet','Link','useNavigate','useLocation','MemoryRouter','BrowserRouter'].map(k=>k+':'+typeof rr[k]).join(' '))"
```

結果：
```
react-router 8.5.0
react 19.3.1
@testing-library/react 16.3.3
@testing-library/dom 10.4.2
jsdom 29.1.1
vite 8.3.5
zod 4.6.7
Routes:function Route:function NavLink:object Outlet:function Link:object useNavigate:function useLocation:function MemoryRouter:function BrowserRouter:function
```

### 執行指令：Inspect shared index and tests　2026-10-22 12:59:35

```bash
cat shared/src/index.ts && ls shared/tests && sed -n 1,30p shared/tests/*.test.ts | head -40
```

結果：
```
export type { ClientToServerEvents, ServerToClientEvents } from './realtime';
export * from './cell-ref';
export * from './guided-notes';
export * from './question-set';
export * from './api/errors';
export * from './api/import';
unit
sed: can't read shared/tests/*.test.ts: No such file or directory
```

### 執行指令：Inspect shared unit tests　2026-10-22 12:59:39

```bash
ls shared/tests/unit && sed -n 1,25p shared/tests/unit/$(ls shared/tests/unit | head -1)
```

結果：
```
cell-ref.test.ts
schemas.test.ts
import { describe, expect, it } from 'vitest';
import { CellRefSchema, cellRef, columnToLetters, lettersToColumn, parseA1, toA1 } from '../../src/cell-ref';

describe('欄號與欄字母', () => {
  it.each([
    [1, 'A'],
    [7, 'G'],
    [26, 'Z'],
    [27, 'AA'],
    [52, 'AZ'],
    [53, 'BA'],
    [702, 'ZZ'],
    [703, 'AAA'],
    [16384, 'XFD'],
  ])('%i ↔ %s', (column, letters) => {
    expect(columnToLetters(column)).toBe(letters);
    expect(lettersToColumn(letters)).toBe(column);
  });

  it('1～2000 往返轉換結果不變', () => {
    for (let column = 1; column <= 2000; column++) {
      expect(lettersToColumn(columnToLetters(column))).toBe(column);
    }
  });
```

## Claude　2026-10-22 12:59:42

Now the shared additions: Taipei-time formatting (moved out of the server so the web can reuse it) and the list response schema.

### 執行指令：Add shared Taipei time and list schema, reuse in server　2026-10-22 12:59:55

```bash
cat > shared/src/taipei-time.ts <<'EOF'
/**
 * 台北時間的顯示格式（R-22）。課堂在台灣，伺服器與瀏覽器的時區設定可能不同，
 * 所以畫面與預設名稱一律指定 Asia/Taipei，不依賴執行環境的時區。
 */

const TAIPEI_MINUTE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function taipeiParts(date: Date): Record<string, string> {
  return Object.fromEntries(TAIPEI_MINUTE.formatToParts(date).map((part) => [part.type, part.value]));
}

/** `YYYY-MM-DD HH:mm`，例如 2026-10-22 14:00。 */
export function formatTaipeiMinute(date: Date): string {
  const parts = taipeiParts(date);
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

/** `HH:mm`，例如 14:30。 */
export function formatTaipeiTime(date: Date): string {
  const parts = taipeiParts(date);
  return `${parts.hour}:${parts.minute}`;
}
EOF
cat > shared/src/api/question-sets.ts <<'EOF'
import { z } from 'zod';
import { QuestionSetSummarySchema } from '../question-set';

/** 題目集 API 的回應（contracts/teacher-api.md）。 */

/** GET /api/teacher/question-sets */
export const QuestionSetListResponseSchema = z.object({ items: z.array(QuestionSetSummarySchema) });
export type QuestionSetListResponse = z.infer<typeof QuestionSetListResponseSchema>;
EOF
cat > shared/src/index.ts <<'EOF'
export type { ClientToServerEvents, ServerToClientEvents } from './realtime';
export * from './cell-ref';
export * from './guided-notes';
export * from './question-set';
export * from './taipei-time';
export * from './api/errors';
export * from './api/import';
export * from './api/question-sets';
EOF
cat > shared/tests/unit/taipei-time.test.ts <<'EOF'
import { describe, expect, it } from 'vitest';
import { formatTaipeiMinute, formatTaipeiTime } from '../../src/taipei-time';

describe('台北時間', () => {
  it('UTC 06:00 是台北 14:00', () => {
    const date = new Date('2026-10-22T06:00:00.000Z');
    expect(formatTaipeiMinute(date)).toBe('2026-10-22 14:00');
    expect(formatTaipeiTime(date)).toBe('14:00');
  });

  it('跨日：UTC 16:30 已是台北隔天 00:30（不是 24:30）', () => {
    const date = new Date('2026-10-22T16:30:00.000Z');
    expect(formatTaipeiMinute(date)).toBe('2026-10-23 00:30');
    expect(formatTaipeiTime(date)).toBe('00:30');
  });

  it('秒數直接捨去', () => {
    expect(formatTaipeiMinute(new Date('2026-12-31T15:59:59.999Z'))).toBe('2026-12-31 23:59');
  });
});
EOF
python3 - <<'EOF'
p='server/src/import/import-service.ts'
s=open(p).read()
s=s.replace("""  type SourceInfo,
  XLSX_MAX_BYTES,
} from '@buzzer/shared';""","""  type SourceInfo,
  XLSX_MAX_BYTES,
  formatTaipeiMinute,
} from '@buzzer/shared';""")
i=s.index("const TAIPEI_MINUTE")
s=s[:i].rstrip()+"\n"
open(p,'w').write(s)
p='server/src/question-sets/question-set-routes.ts'
s=open(p).read()
s=s.replace("import { CreateQuestionSetRequestSchema } from '@buzzer/shared';","import { CreateQuestionSetRequestSchema, type QuestionSetListResponse } from '@buzzer/shared';")
s=s.replace("    res.json({ items: await questionSets.list() });","    res.json({ items: await questionSets.list() } satisfies QuestionSetListResponse);")
open(p,'w').write(s)
EOF
tail -8 server/src/import/import-service.ts
```

結果：
```
}

/** 名稱超過 100 字時截短前段，保留後綴（例如匯入時間）。 */
function fitName(base: string, suffix: string): string {
  const chars = Array.from(base);
  const room = NAME_MAX_LENGTH - Array.from(suffix).length;
  return chars.length > room ? `${chars.slice(0, room - 1).join('')}…${suffix}` : `${base}${suffix}`;
}
```

### 執行指令：Write web API client, load hook, and format helpers　2026-10-22 13:00:22

```bash
mkdir -p /home/claude/software_engineering_ncu_project/web/src/{api,components,pages/teacher} /home/claude/software_engineering_ncu_project/web/tests/helpers && cd /home/claude/software_engineering_ncu_project && cat > web/src/api/messages.ts <<'EOF'
/** 前端自己產生的錯誤訊息（連不到伺服器、回應格式不對）。伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const CLIENT_MESSAGES = {
  network: {
    message: '無法連線到系統，請確認系統仍在執行。',
    hint: '請確認執行系統的電腦沒有關機、終端機裡的 npm start 沒有被關掉，然後重新整理頁面。',
  },
  badStatus: (status: number) => ({
    message: `系統沒有正常回應（HTTP ${status}）。`,
    hint: '請確認系統仍在執行，然後重新整理頁面再試一次。',
  }),
  badResponse: {
    message: '系統回傳的資料格式不正確。',
    hint: '請重新整理頁面；如果一直發生，請把這個畫面截圖給開發組員。',
  },
};
EOF
cat > web/src/api/client.ts <<'EOF'
import {
  type ApiErrorCode,
  ApiErrorBodySchema,
  type CreateQuestionSetRequest,
  type GooglePreviewRequest,
  type ImportCapabilities,
  ImportCapabilitiesSchema,
  type ImportPreview,
  ImportPreviewSchema,
  QuestionSetListResponseSchema,
  type QuestionSetSummary,
  QuestionSetSummarySchema,
  type SelectSheetRequest,
} from '@buzzer/shared';
import { CLIENT_MESSAGES } from './messages';

/** 伺服器的錯誤代碼，加上前端自己判斷的兩種：連不到伺服器、回應格式不對。 */
export type ClientErrorCode = ApiErrorCode | 'NETWORK_ERROR' | 'BAD_RESPONSE';

/** API 呼叫失敗。`message` 說明發生什麼事，`hint` 說明下一步（憲章原則八）。 */
export class ApiRequestError extends Error {
  readonly code: ClientErrorCode;
  readonly hint: string | null;
  /** HTTP 狀態碼；連不到伺服器時為 null。 */
  readonly status: number | null;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(code: ClientErrorCode, message: string, options: { hint?: string | undefined; status?: number | null; details?: Record<string, unknown> | undefined } = {}) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.hint = options.hint ?? null;
    this.status = options.status ?? null;
    this.details = options.details ?? {};
  }
}

/** 回應以 shared 的 zod schema 驗證，前後端約定不一致時立刻發現。 */
interface ResponseSchema<T> {
  parse(data: unknown): T;
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(path, init);
  } catch {
    throw new ApiRequestError('NETWORK_ERROR', CLIENT_MESSAGES.network.message, { hint: CLIENT_MESSAGES.network.hint });
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text().catch(() => '');
  if (text === '') return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function toRequestError(status: number, body: unknown): ApiRequestError {
  const parsed = ApiErrorBodySchema.safeParse(body);
  if (!parsed.success) {
    const { message, hint } = CLIENT_MESSAGES.badStatus(status);
    return new ApiRequestError('BAD_RESPONSE', message, { hint, status });
  }
  const { code, message, hint, details } = parsed.data.error;
  return new ApiRequestError(code, message, { hint, status, details });
}

async function request<T>(path: string, init: RequestInit, schema: ResponseSchema<T>): Promise<T> {
  const response = await send(path, init);
  const body = await readBody(response);
  if (!response.ok) {
    throw toRequestError(response.status, body);
  }
  try {
    return schema.parse(body);
  } catch {
    throw new ApiRequestError('BAD_RESPONSE', CLIENT_MESSAGES.badResponse.message, { hint: CLIENT_MESSAGES.badResponse.hint, status: response.status });
  }
}

async function requestNoContent(path: string, init: RequestInit): Promise<void> {
  const response = await send(path, init);
  if (!response.ok) {
    throw toRequestError(response.status, await readBody(response));
  }
}

function json(method: 'POST' | 'PUT', body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

const TEACHER = '/api/teacher';

export function getImportCapabilities(): Promise<ImportCapabilities> {
  return request(`${TEACHER}/imports/capabilities`, { method: 'GET' }, ImportCapabilitiesSchema);
}

export function previewGoogle(url: string): Promise<ImportPreview> {
  return request(`${TEACHER}/imports/google`, json('POST', { url } satisfies GooglePreviewRequest), ImportPreviewSchema);
}

export function selectSheet(previewId: string, sheetName: string): Promise<ImportPreview> {
  return request(`${TEACHER}/imports/${encodeURIComponent(previewId)}/selected-sheet`, json('PUT', { sheetName } satisfies SelectSheetRequest), ImportPreviewSchema);
}

export function cancelPreview(previewId: string): Promise<void> {
  return requestNoContent(`${TEACHER}/imports/${encodeURIComponent(previewId)}`, { method: 'DELETE' });
}

/** `name` 省略時由伺服器使用預設名稱（與既有題目集同名時會附上匯入時間）。 */
export function createQuestionSet(previewId: string, name?: string): Promise<QuestionSetSummary> {
  const body: CreateQuestionSetRequest = name === undefined ? { previewId } : { previewId, name };
  return request(`${TEACHER}/question-sets`, json('POST', body), QuestionSetSummarySchema);
}

export async function listQuestionSets(): Promise<QuestionSetSummary[]> {
  return (await request(`${TEACHER}/question-sets`, { method: 'GET' }, QuestionSetListResponseSchema)).items;
}
EOF
cat > web/src/api/use-load.ts <<'EOF'
import { useCallback, useEffect, useState } from 'react';
import { type DisplayError, toDisplayError } from '../components/ErrorMessage';

export type LoadState<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: DisplayError };

/** 頁面開啟時載入資料；`reload` 用於「重新載入」按鈕。離開頁面後才回來的結果直接丟棄。 */
export function useLoad<T>(load: () => Promise<T>): { state: LoadState<T>; reload: () => void } {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    load().then(
      (data) => {
        if (active) setState({ status: 'ready', data });
      },
      (error: unknown) => {
        if (active) setState({ status: 'error', error: toDisplayError(error) });
      },
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);

  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);
  return { state, reload };
}
EOF
cat > web/src/format.ts <<'EOF'
import { type HeaderLayout, columnToLetters } from '@buzzer/shared';

/** 題目摘要：連續空白（含換行）合併成一個空格，超過 `maxChars` 字時截斷並加上「…」。以字元計算，不會切壞中文或表情符號。 */
export function summarize(text: string, maxChars = 50): string {
  const chars = Array.from(text.replace(/\s+/gu, ' ').trim());
  return chars.length > maxChars ? `${chars.slice(0, maxChars).join('')}…` : chars.join('');
}

/** 欄範圍，例如 `G`、`G～H`。 */
export function formatColumns(start: number, end: number): string {
  return start === end ? columnToLetters(start) : `${columnToLetters(start)}～${columnToLetters(end)}`;
}

/** 表頭位置：「第 4 列：題號 B 欄、題目 C 欄、作答 G～H 欄」。 */
export function describeLayout(layout: HeaderLayout): string {
  const question = layout.questionColumn === null ? '題目欄沒有找到' : `題目 ${columnToLetters(layout.questionColumn)} 欄`;
  return `第 ${layout.headerRow} 列：題號 ${columnToLetters(layout.numberColumn)} 欄、${question}、作答 ${formatColumns(layout.answerColumn, layout.answerColumnEnd)} 欄`;
}
EOF

```

結果：
```
(Bash completed with no output)
```

### 執行指令：Write ErrorMessage, Notice, and Layout components　2026-10-22 13:00:36

```bash
cat > web/src/components/ErrorMessage.tsx <<'EOF'
import { ApiRequestError } from '../api/client';

/** 畫面上顯示的錯誤：發生什麼事與下一步（憲章原則八）。 */
export interface DisplayError {
  message: string;
  hint: string | null;
}

/** 把任何例外轉成可以顯示的錯誤；不是 API 錯誤的例外只顯示通用訊息，細節留在瀏覽器主控台。 */
export function toDisplayError(error: unknown): DisplayError {
  if (error instanceof ApiRequestError) {
    return { message: error.message, hint: error.hint };
  }
  console.error(error);
  return { message: '畫面發生未預期的錯誤。', hint: '請重新整理頁面再試一次；如果一直發生，請把這個畫面截圖給開發組員。' };
}

/** 紅色高對比的錯誤框，投影時也看得清楚。`role="alert"` 讓螢幕閱讀器立即唸出。 */
export function ErrorMessage({ error, title }: { error: DisplayError; title?: string }) {
  return (
    <div role="alert" className="rounded-md border-2 border-red-800 bg-red-50 p-4 text-red-950">
      {title === undefined ? null : <p className="mb-1 text-lg font-bold">{title}</p>}
      <p className="font-bold">{error.message}</p>
      {error.hint === null ? null : <p className="mt-2">{error.hint}</p>}
    </div>
  );
}
EOF
cat > web/src/components/Notice.tsx <<'EOF'
import type { ReactNode } from 'react';

const TONES = {
  success: 'border-green-800 bg-green-50 text-green-950',
  info: 'border-blue-800 bg-blue-50 text-blue-950',
  warning: 'border-amber-700 bg-amber-50 text-amber-950',
} as const;

/** 成功、提示與注意訊息（錯誤請用 ErrorMessage）。 */
export function Notice({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <div role="status" className={`rounded-md border-2 p-4 ${TONES[tone]}`}>
      {children}
    </div>
  );
}
EOF
cat > web/src/components/Layout.tsx <<'EOF'
import { Link, NavLink, Outlet } from 'react-router';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded px-3 py-1 font-bold ${isActive ? 'bg-slate-900 text-white no-underline hover:text-white' : 'text-blue-800'}`;

/** 老師端版面：標題與導覽（匯入學習單、題目集）。002 起的學生與大螢幕畫面另有自己的版面。 */
export function Layout() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b-2 border-slate-900 bg-slate-50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-6 py-4">
          <Link to="/" className="text-2xl font-bold text-slate-900 no-underline hover:text-slate-900">
            課堂搶答系統
          </Link>
          <nav aria-label="老師功能">
            <ul className="flex flex-wrap gap-3">
              <li>
                <NavLink to="/teacher/import" className={navClass}>
                  匯入學習單
                </NavLink>
              </li>
              <li>
                <NavLink to="/teacher/question-sets" className={navClass}>
                  題目集
                </NavLink>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
EOF

```

結果：
```
(Bash completed with no output)
```

### 執行指令：Write ImportPreview component　2026-10-22 13:01:06

```bash
cat > web/src/components/styles.ts <<'EOF'
/** 共用的按鈕與輸入框樣式：字級大、對比高、停用時明顯（憲章原則八）。 */
export const primaryButton =
  'rounded-md border-2 border-blue-900 bg-blue-800 px-5 py-2 font-bold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:border-slate-400 disabled:bg-slate-300 disabled:text-slate-600';

export const secondaryButton =
  'rounded-md border-2 border-slate-900 bg-white px-5 py-2 font-bold text-slate-900 hover:bg-slate-100 disabled:cursor-not-allowed disabled:border-slate-400 disabled:text-slate-500';

export const textInput = 'w-full rounded-md border-2 border-slate-700 px-3 py-2 aria-[invalid=true]:border-red-800';
EOF
cat > web/src/pages/teacher/ImportPreview.tsx <<'EOF'
import { type ImportPreview as Preview, type ParseIssue, type Question, QuestionSetNameSchema, formatTaipeiTime } from '@buzzer/shared';
import { type FormEvent, useId, useState } from 'react';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { primaryButton, secondaryButton, textInput } from '../../components/styles';
import { describeLayout, summarize } from '../../format';

export interface ImportPreviewProps {
  preview: Preview;
  /** 有請求進行中（切換工作表、建立、取消）時，所有按鈕停用，避免重複送出。 */
  busy: boolean;
  /** 切換工作表或建立題目集失敗的錯誤。 */
  error: DisplayError | null;
  onSelectSheet: (sheetName: string) => void;
  /** `name` 為 undefined 表示沿用預設名稱，交給伺服器決定（同名時附上匯入時間）。 */
  onCreate: (name: string | undefined) => void;
  onCancel: () => void;
}

/**
 * 匯入預覽（FR-016、FR-020）：老師只能「建立題目集」或「取消」，不能修改辨識結果。
 * 換了工作表時，父元件以 `key` 重新建立這個元件，名稱欄位回到新的建議名稱。
 */
export function ImportPreview({ preview, busy, error, onSelectSheet, onCreate, onCancel }: ImportPreviewProps) {
  const { result } = preview;
  const [name, setName] = useState(preview.defaultName);
  const nameCheck = QuestionSetNameSchema.safeParse(name);
  const nameError = nameCheck.success ? null : (nameCheck.error.issues[0]?.message ?? '名稱不正確');
  const ids = { sheet: useId(), name: useId(), nameError: useId() };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!nameCheck.success || !result.ok || busy) return;
    onCreate(nameCheck.data === preview.defaultName ? undefined : nameCheck.data);
  }

  return (
    <section aria-labelledby={`${ids.sheet}-title`} className="space-y-6">
      <h2 id={`${ids.sheet}-title`} className="text-2xl font-bold">
        預覽辨識結果
      </h2>

      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
        <dt className="font-bold">來源</dt>
        <dd>{preview.source.kind === 'google' ? `Google 試算表「${preview.source.title}」` : `.xlsx 檔案「${preview.source.fileName}」`}</dd>
        <dt className="font-bold">
          <label htmlFor={ids.sheet}>工作表</label>
        </dt>
        <dd>
          <select
            id={ids.sheet}
            value={preview.selectedSheet}
            disabled={busy}
            onChange={(event) => onSelectSheet(event.target.value)}
            className="rounded-md border-2 border-slate-700 px-3 py-1"
          >
            {preview.sheets.map((sheet) => (
              <option key={sheet.name} value={sheet.name}>
                {sheet.name}
                {sheet.hasHeader ? '（找得到表頭）' : '（找不到表頭）'}
                {sheet.hidden ? '（隱藏）' : ''}
              </option>
            ))}
          </select>
        </dd>
        <dt className="font-bold">辨識方式</dt>
        <dd>{result.layout?.mode === 'marker' ? '{{答}} 標記' : '表頭關鍵字'}</dd>
        <dt className="font-bold">表頭位置</dt>
        <dd>{result.layout === null ? '沒有找到表頭' : describeLayout(result.layout)}</dd>
        {result.ok ? (
          <>
            <dt className="font-bold">題數</dt>
            <dd>
              共 {result.stats.questionCount} 題（單題 {result.stats.singleCount} 題、題組 {result.stats.groupCount} 題），作答格{' '}
              {result.stats.answerCellCount} 格
            </dd>
          </>
        ) : null}
      </dl>

      {result.ok ? null : <IssueList title={`有 ${result.errors.length} 個錯誤，不能建立題目集`} issues={result.errors} tone="error" />}
      {result.warnings.length > 0 ? <IssueList title={`有 ${result.warnings.length} 則警告（仍可建立題目集）`} issues={result.warnings} tone="warning" /> : null}

      {result.ok ? <QuestionTable questions={result.questions} /> : null}

      <p className="rounded-md border-2 border-slate-300 bg-slate-50 p-4">
        辨識結果不能在這裡修改。結果有誤時，請修改試算表後重新讀取，或在作答格填入「{'{{答}}'}」標記後重新讀取。
      </p>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor={ids.name} className="mb-1 block font-bold">
            題目集名稱
          </label>
          <input
            id={ids.name}
            type="text"
            value={name}
            disabled={busy || !result.ok}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={nameError !== null}
            aria-describedby={nameError === null ? undefined : ids.nameError}
            className={textInput}
          />
          {nameError === null ? null : (
            <p id={ids.nameError} className="mt-1 font-bold text-red-800">
              {nameError}
            </p>
          )}
        </div>
        {error === null ? null : <ErrorMessage error={error} />}
        <p>這份預覽保留到 {formatTaipeiTime(new Date(preview.expiresAt))}，超過時間請重新讀取。</p>
        <div className="flex flex-wrap gap-4">
          <button type="submit" disabled={busy || !result.ok || nameError !== null} className={primaryButton}>
            建立題目集
          </button>
          <button type="button" disabled={busy} onClick={onCancel} className={secondaryButton}>
            取消
          </button>
        </div>
      </form>
    </section>
  );
}

function IssueList({ title, issues, tone }: { title: string; issues: ParseIssue[]; tone: 'error' | 'warning' }) {
  const style = tone === 'error' ? 'border-red-800 bg-red-50 text-red-950' : 'border-amber-700 bg-amber-50 text-amber-950';
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={`rounded-md border-2 p-4 ${style}`}>
      <h3 className="mb-2 text-lg font-bold">{title}</h3>
      <ul className="list-disc space-y-2 pl-6">
        {issues.map((issue, index) => (
          <li key={`${issue.code}-${index}`}>
            {issue.message}
            {issue.cells.length > 0 ? <span className="ml-2 font-bold">（位置：{issue.cells.map((cell) => cell.a1).join('、')}）</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function QuestionTable({ questions }: { questions: Question[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <caption className="mb-2 text-left text-lg font-bold">題目（依試算表由上到下）</caption>
        <thead>
          <tr className="border-b-2 border-slate-900">
            <th scope="col" className="px-3 py-2">
              題號
            </th>
            <th scope="col" className="px-3 py-2">
              類型
            </th>
            <th scope="col" className="px-3 py-2">
              小題數
            </th>
            <th scope="col" className="px-3 py-2">
              作答格
            </th>
            <th scope="col" className="px-3 py-2">
              題目摘要
            </th>
          </tr>
        </thead>
        <tbody>
          {questions.map((question) => (
            <tr key={question.number} className="border-b border-slate-300 align-top">
              <td className="px-3 py-2">
                <span className="font-bold">{question.number}</span>
                {String(question.rawNumber) === String(question.number) ? null : (
                  <span className="block text-sm text-slate-700">原文「{String(question.rawNumber)}」</span>
                )}
                <span className="block text-sm text-slate-700">{question.numberCell.a1}</span>
              </td>
              <td className="px-3 py-2">{question.type === 'group' ? '題組' : '單題'}</td>
              <td className="px-3 py-2">{question.subQuestions.length}</td>
              <td className="px-3 py-2">
                <ul className="space-y-1">
                  {question.subQuestions.map((sub) => (
                    <li key={sub.order}>
                      {sub.label === null ? '' : `${sub.label} `}
                      <span className="font-bold">{sub.answerCell.a1}</span>
                      {sub.labelCell === null ? null : <span className="text-slate-700">（標籤格 {sub.labelCell.a1}）</span>}
                    </li>
                  ))}
                </ul>
              </td>
              <td className="px-3 py-2">{question.description.trim() === '' ? <span className="text-slate-700">（沒有題目敘述）</span> : summarize(question.description)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
EOF

```

結果：
```
(Bash completed with no output)
```

### 執行指令：Write ImportPage component　2026-10-22 13:01:33

```bash
python3 - <<'EOF'
p='web/src/pages/teacher/ImportPreview.tsx'
s=open(p).read()
s=s.replace("const ids = { sheet: useId(), name: useId(), nameError: useId() };","const ids = { title: useId(), sheet: useId(), name: useId(), nameError: useId() };")
s=s.replace("<section aria-labelledby={`${ids.sheet}-title`} className=\"space-y-6\">\n      <h2 id={`${ids.sheet}-title`} className=\"text-2xl font-bold\">","<section aria-labelledby={ids.title} className=\"space-y-6\">\n      <h2 id={ids.title} className=\"text-2xl font-bold\">")
open(p,'w').write(s)
EOF
grep -n "ids.title" web/src/pages/teacher/ImportPreview.tsx
cat > web/src/pages/teacher/ImportPage.tsx <<'EOF'
import type { ImportCapabilities, ImportPreview as Preview } from '@buzzer/shared';
import { type FormEvent, useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { ApiRequestError, cancelPreview, createQuestionSet, getImportCapabilities, previewGoogle, selectSheet } from '../../api/client';
import { useLoad } from '../../api/use-load';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { primaryButton, secondaryButton, textInput } from '../../components/styles';
import { ImportPreview } from './ImportPreview';

/** 建立成功後帶到題目集清單的導覽狀態（QuestionSetsPage 讀取並顯示成功訊息）。 */
export const CREATED_STATE_KEY = 'createdQuestionSet';

type Busy = 'reading' | 'switching' | 'creating' | 'cancelling' | null;

/**
 * 匯入學習單（User Story 1）：貼上 Google 試算表網址 → 預覽（可切換工作表）→ 建立題目集或取消。
 * 預覽過期（30 分鐘或系統重新啟動）時回到輸入畫面並說明原因（FR-016）。
 */
export function ImportPage() {
  const navigate = useNavigate();
  const { state: capabilities, reload } = useLoad(getImportCapabilities);
  const [url, setUrl] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [sourceError, setSourceError] = useState<DisplayError | null>(null);
  const [previewError, setPreviewError] = useState<DisplayError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function run(kind: Exclude<Busy, null>, action: () => Promise<void>, onError: (error: unknown) => void) {
    setBusy(kind);
    try {
      await action();
    } catch (error) {
      onError(error);
    } finally {
      setBusy(null);
    }
  }

  /** 預覽已不存在：回到輸入畫面，請老師重新讀取。 */
  function handlePreviewError(error: unknown) {
    if (error instanceof ApiRequestError && error.code === 'PREVIEW_NOT_FOUND') {
      setPreview(null);
      setPreviewError(null);
      setSourceError({ message: '預覽已過期，請重新讀取。', hint: error.hint });
      return;
    }
    setPreviewError(toDisplayError(error));
  }

  function readGoogle(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    setSourceError(null);
    void run(
      'reading',
      async () => {
        setPreview(await previewGoogle(url.trim()));
        setPreviewError(null);
      },
      (error) => setSourceError(toDisplayError(error)),
    );
  }

  function changeSheet(sheetName: string) {
    if (preview === null) return;
    const { previewId } = preview;
    setPreviewError(null);
    void run('switching', async () => setPreview(await selectSheet(previewId, sheetName)), handlePreviewError);
  }

  function create(name: string | undefined) {
    if (preview === null) return;
    const { previewId } = preview;
    setPreviewError(null);
    void run(
      'creating',
      async () => {
        const created = await createQuestionSet(previewId, name);
        navigate('/teacher/question-sets', { state: { [CREATED_STATE_KEY]: created } });
      },
      handlePreviewError,
    );
  }

  function cancel() {
    if (preview === null) return;
    const { previewId } = preview;
    void run(
      'cancelling',
      async () => {
        // 取消失敗（例如網路中斷）也不影響老師：預覽 30 分鐘後會自動清除，所以照樣回到輸入畫面。
        await cancelPreview(previewId).catch(() => undefined);
        setPreview(null);
        setPreviewError(null);
        setNotice('已取消匯入，沒有建立題目集。');
      },
      handlePreviewError,
    );
  }

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold">匯入學習單</h1>
      {notice === null ? null : <Notice tone="info">{notice}</Notice>}

      {preview === null ? (
        <SourceForm capabilities={capabilities} reload={reload} url={url} setUrl={setUrl} reading={busy === 'reading'} error={sourceError} onSubmit={readGoogle} />
      ) : (
        <ImportPreview
          key={`${preview.previewId}:${preview.selectedSheet}`}
          preview={preview}
          busy={busy !== null}
          error={previewError}
          onSelectSheet={changeSheet}
          onCreate={create}
          onCancel={cancel}
        />
      )}
    </section>
  );
}

interface SourceFormProps {
  capabilities: ReturnType<typeof useLoad<ImportCapabilities>>['state'];
  reload: () => void;
  url: string;
  setUrl: (url: string) => void;
  reading: boolean;
  error: DisplayError | null;
  onSubmit: (event: FormEvent) => void;
}

function SourceForm({ capabilities, reload, url, setUrl, reading, error, onSubmit }: SourceFormProps) {
  const ids = { url: useId(), help: useId() };

  if (capabilities.status === 'loading') {
    return <p role="status">正在載入匯入設定…</p>;
  }
  if (capabilities.status === 'error') {
    return (
      <div className="space-y-4">
        <ErrorMessage error={capabilities.error} />
        <button type="button" onClick={reload} className={secondaryButton}>
          重新載入
        </button>
      </div>
    );
  }

  const { google } = capabilities.data;
  return (
    <div className="space-y-6">
      {error === null ? null : <ErrorMessage error={error} />}
      <section className="space-y-4 rounded-md border-2 border-slate-300 p-6">
        <h2 className="text-2xl font-bold">從 Google 試算表匯入</h2>
        {google.enabled ? (
          <form onSubmit={onSubmit} className="space-y-4">
            <p id={ids.help}>
              請先在 Google 試算表按「共用」，把試算表共用給 <strong className="break-all select-all">{google.serviceAccountEmail}</strong>
              （權限設為編輯者，之後匯出答案時需要寫入），再貼上試算表的網址。
            </p>
            <div>
              <label htmlFor={ids.url} className="mb-1 block font-bold">
                Google 試算表網址
              </label>
              <input
                id={ids.url}
                type="url"
                required
                value={url}
                disabled={reading}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/…/edit#gid=0"
                aria-describedby={ids.help}
                className={textInput}
              />
            </div>
            <button type="submit" disabled={reading || url.trim() === ''} className={primaryButton}>
              {reading ? '讀取中…' : '讀取'}
            </button>
            {reading ? <p role="status">正在讀取試算表，最多需要 15 秒…</p> : null}
          </form>
        ) : (
          <Notice tone="warning">
            <p className="font-bold">{google.message}</p>
            <p className="mt-2">{google.hint}</p>
          </Notice>
        )}
      </section>
    </div>
  );
}
EOF

```

結果：
```
37:    <section aria-labelledby={ids.title} className="space-y-6">
38:      <h2 id={ids.title} className="text-2xl font-bold">
```

### 執行指令：Write QuestionSetsPage and App routes, typecheck web　2026-10-22 13:02:00

```bash
python3 - <<'EOF'
p='web/src/pages/teacher/ImportPage.tsx'
s=open(p).read()
s=s.replace("import { useLoad } from '../../api/use-load';","import { type LoadState, useLoad } from '../../api/use-load';")
s=s.replace("  capabilities: ReturnType<typeof useLoad<ImportCapabilities>>['state'];","  capabilities: LoadState<ImportCapabilities>;")
s=s.replace("""                type="url"
                required
                value={url}""","""                type="text"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                value={url}""")
open(p,'w').write(s)
EOF
cat > web/src/pages/teacher/QuestionSetsPage.tsx <<'EOF'
import { type QuestionSetSummary, QuestionSetSummarySchema, formatTaipeiMinute } from '@buzzer/shared';
import { Link, useLocation } from 'react-router';
import { listQuestionSets } from '../../api/client';
import { useLoad } from '../../api/use-load';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { secondaryButton } from '../../components/styles';
import { CREATED_STATE_KEY } from './ImportPage';

/** 從匯入頁帶過來的「剛建立的題目集」；網址直接開啟或狀態格式不對時為 null。 */
function readCreated(state: unknown): QuestionSetSummary | null {
  if (typeof state !== 'object' || state === null || !(CREATED_STATE_KEY in state)) return null;
  const parsed = QuestionSetSummarySchema.safeParse((state as Record<string, unknown>)[CREATED_STATE_KEY]);
  return parsed.success ? parsed.data : null;
}

/** 題目集清單（FR-023）：依匯入時間由新到舊，002 建立活動時從這裡選用。 */
export function QuestionSetsPage() {
  const created = readCreated(useLocation().state);
  const { state, reload } = useLoad(listQuestionSets);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">題目集</h1>
        <Link to="/teacher/import" className="font-bold">
          匯入學習單
        </Link>
      </div>

      {created === null ? null : (
        <Notice tone="success">
          已建立題目集「{created.name}」，共 {created.questionCount} 題。
        </Notice>
      )}

      {state.status === 'loading' ? <p role="status">正在載入題目集…</p> : null}
      {state.status === 'error' ? (
        <div className="space-y-4">
          <ErrorMessage error={state.error} />
          <button type="button" onClick={reload} className={secondaryButton}>
            重新載入
          </button>
        </div>
      ) : null}
      {state.status === 'ready' ? <QuestionSetTable items={state.data} /> : null}
    </section>
  );
}

function QuestionSetTable({ items }: { items: QuestionSetSummary[] }) {
  if (items.length === 0) {
    return (
      <p>
        還沒有題目集。<Link to="/teacher/import">前往匯入學習單</Link>
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">題目集清單，依匯入時間由新到舊</caption>
        <thead>
          <tr className="border-b-2 border-slate-900">
            {['名稱', '題數', '題組數', '來源', '工作表', '匯入時間'].map((heading) => (
              <th key={heading} scope="col" className="px-3 py-2">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-b border-slate-300 align-top">
              <th scope="row" className="px-3 py-2 font-bold">
                {item.name}
              </th>
              <td className="px-3 py-2">{item.questionCount}</td>
              <td className="px-3 py-2">{item.groupCount}</td>
              <td className="px-3 py-2">{item.sourceKind === 'google' ? `Google 試算表「${item.sourceTitle}」` : `.xlsx「${item.sourceTitle}」`}</td>
              <td className="px-3 py-2">{item.sheetName}</td>
              <td className="px-3 py-2 whitespace-nowrap">{formatTaipeiMinute(new Date(item.importedAt))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
EOF
cat > web/src/App.tsx <<'EOF'
import { Link, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { ImportPage } from './pages/teacher/ImportPage';
import { QuestionSetsPage } from './pages/teacher/QuestionSetsPage';

/** 路由：老師端頁面共用 Layout；002 起的學生與大螢幕畫面另外加在 Layout 之外。 */
export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="teacher/import" element={<ImportPage />} />
        <Route path="teacher/question-sets" element={<QuestionSetsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

function HomePage() {
  return (
    <section>
      <h1 className="mb-6 text-3xl font-bold">老師功能</h1>
      <ul className="space-y-3">
        <li>
          <Link to="/teacher/import">匯入學習單</Link>：貼上 Google 試算表網址，或上傳 .xlsx，辨識題目與作答格。
        </li>
        <li>
          <Link to="/teacher/question-sets">題目集</Link>：已匯入的學習單，建立搶答活動時從這裡選用。
        </li>
      </ul>
    </section>
  );
}

function NotFoundPage() {
  return (
    <section>
      <h1 className="mb-4 text-3xl font-bold">找不到這個頁面</h1>
      <p>請確認網址是否正確。</p>
      <p className="mt-6">
        <Link to="/">回到首頁</Link>
      </p>
    </section>
  );
}
EOF
npm run typecheck -w web 2>&1 | tail -20
```

結果：
```
> @buzzer/web@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json
```

### 進度清單　2026-10-22 13:02:12

```
001 开发（门禁改为合并前勾选，先继续实作）

✓ 003 FR-023 澄清（只去掉前后空白）
✓ 001 Phase 2 基础模块（shared schema、设定、log、错误格式、.xlsx 读取）
✓ 001 Phase 3 学习单解析器（T1～T5 与预期结果一致）
✓ PR #6 CI 通过（head 5c75d52）
✓ 001 Phase 4 服务端：Google 网址解析、服务账号、预览暂存、题目集保存、7 个 API（已推送 4407b7a）
✱ 001 Phase 4 网页端：API client、汇入页、预览、题目集清单已写好，正在写测试
○ 001 Phase 5 .xlsx 上传
○ 导出 AI 记录、更新 PR #6 说明
```

結果：
```
Status updated.
```

### 執行指令：Dump parsed T2 questions for web test sample　2026-10-22 13:02:20

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad && cat > $SP/t2dump.mts <<'EOF'
import { readFile } from 'node:fs/promises';
import { XlsxSource } from '/home/claude/software_engineering_ncu_project/server/src/guided-notes/xlsx-source.ts';
import { parseGuidedNotes } from '/home/claude/software_engineering_ncu_project/server/src/guided-notes/parser/index.ts';
const data = await readFile('/home/claude/software_engineering_ncu_project/tests/fixtures/guided-notes/T2-group.xlsx');
const wb = await new XlsxSource('T2-group.xlsx', data).readWorkbook();
console.log(wb.title, wb.sheets.map((s) => s.name));
const r = parseGuidedNotes(wb.sheets[0]!.grid, {});
if (r.ok) for (const q of r.questions) console.log(JSON.stringify({ n: q.number, raw: q.rawNumber, d: q.description, subs: q.subQuestions.map((s) => [s.label, s.answerCell.a1, s.labelCell?.a1, s.originalValue, s.description]) }));
EOF
cd server && npx tsx $SP/t2dump.mts
```

結果：
```
T2-group [ '學習單' ]
{"n":1,"raw":1,"d":"根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？","subs":[["（1）","H5","G5",null,"根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？"],["（2）","H6","G6",null,"而他安裝的 Windows 負責管理電腦的軟硬體資源，這種系統軟體統稱為什麼？"]]}
{"n":2,"raw":2,"d":"為了處理角色移動，小明設計了步驟明確的邏輯，這在程式設計中稱為什麼？","subs":[["（1）","H8","G8",null,"為了處理角色移動，小明設計了步驟明確的邏輯，這在程式設計中稱為什麼？"],["（2）","H9","G9",null,"而他用來實作「上一步／復原」功能，採用了「後進先出」機制的資料結構，中文稱為什麼？"]]}
{"n":3,"raw":3,"d":"無論小明寫的高階語言多麼複雜，最終都會被轉換成由數字 1 和哪一個數字構成的二進位訊號？","subs":[[null,"G11",null,null,"無論小明寫的高階語言多麼複雜，最終都會被轉換成由數字 1 和哪一個數字構成的二進位訊號？"]]}
{"n":4,"raw":4,"d":"專案最後的連線失敗，是因為小明的筆電沒有成功取得一組在網路世界中用來辨識身分的獨一無二之編碼，這個號碼被稱為什麼位址？","subs":[[null,"G13",null,null,"專案最後的連線失敗，是因為小明的筆電沒有成功取得一組在網路世界中用來辨識身分的獨一無二之編碼，這個號碼被稱為什麼位址？"]]}
```

### 執行指令：Write web test helpers for sample data and fetch stub　2026-10-22 13:02:44

```bash
cd /home/claude/software_engineering_ncu_project && cat > web/tests/helpers/preview-sample.ts <<'EOF'
import { type ImportPreview, ImportPreviewSchema, type Question, type QuestionSetSummary, QuestionSetSummarySchema, cellRef } from '@buzzer/shared';

const SHEET = '學習單';

/** T2 官方題組範本的第 4 題敘述（58 字），用來測摘要截斷。 */
export const T2_Q4 = '專案最後的連線失敗，是因為小明的筆電沒有成功取得一組在網路世界中用來辨識身分的獨一無二之編碼，這個號碼被稱為什麼位址？';

function group(number: number, row: number, descriptions: [string, string]): Question {
  return {
    number,
    rawNumber: number,
    numberCell: cellRef(SHEET, row, 2),
    type: 'group',
    description: descriptions[0],
    subQuestions: descriptions.map((description, index) => ({
      order: index + 1,
      label: `（${index + 1}）`,
      labelNumber: index + 1,
      labelCell: cellRef(SHEET, row + index, 7),
      answerCell: cellRef(SHEET, row + index, 8),
      originalValue: null,
      description,
    })),
  };
}

function single(number: number, row: number, description: string): Question {
  return {
    number,
    rawNumber: number,
    numberCell: cellRef(SHEET, row, 2),
    type: 'single',
    description,
    subQuestions: [{ order: 1, label: null, labelNumber: null, labelCell: null, answerCell: cellRef(SHEET, row, 7), originalValue: null, description }],
  };
}

/** 與伺服器解析 T2-group.xlsx 的結果相同（4 題：兩個題組、兩個單題），以 shared 的 schema 驗證。 */
export function t2Preview(overrides: Partial<ImportPreview> = {}): ImportPreview {
  return ImportPreviewSchema.parse({
    previewId: '00000000-0000-4000-8000-000000000001',
    expiresAt: '2026-10-22T06:30:00.000Z',
    source: { kind: 'google', spreadsheetId: '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789', title: '計算機概論基礎 學習單' },
    sheets: [
      { name: '學習單', hidden: false, hasHeader: true },
      { name: '說明', hidden: false, hasHeader: false },
    ],
    selectedSheet: '學習單',
    defaultName: '計算機概論基礎 學習單 - 學習單',
    result: {
      ok: true,
      layout: { mode: 'header', headerRow: 4, numberColumn: 2, questionColumn: 3, answerColumn: 7, answerColumnEnd: 8 },
      questions: [
        group(1, 5, ['根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？', '而他安裝的 Windows 負責管理電腦的軟硬體資源，這種系統軟體統稱為什麼？']),
        group(2, 8, ['為了處理角色移動，小明設計了步驟明確的邏輯，這在程式設計中稱為什麼？', '而他用來實作「上一步／復原」功能，採用了「後進先出」機制的資料結構，中文稱為什麼？']),
        single(3, 11, '無論小明寫的高階語言多麼複雜，最終都會被轉換成由數字 1 和哪一個數字構成的二進位訊號？'),
        single(4, 13, T2_Q4),
      ],
      warnings: [],
      stats: { questionCount: 4, singleCount: 2, groupCount: 2, answerCellCount: 6 },
    },
    ...overrides,
  });
}

/** 「說明」工作表：找不到表頭的失敗結果。 */
export function noHeaderPreview(): ImportPreview {
  return t2Preview({
    selectedSheet: '說明',
    defaultName: '計算機概論基礎 學習單 - 說明',
    result: {
      ok: false,
      layout: null,
      errors: [{ code: 'HEADER_NOT_FOUND', severity: 'error', message: '在工作表「說明」的前 20 列找不到表頭。請確認表頭有「題號」與「作答」。', cells: [] }],
      warnings: [],
    },
  });
}

export function summarySample(overrides: Partial<QuestionSetSummary> = {}): QuestionSetSummary {
  return QuestionSetSummarySchema.parse({
    id: '00000000-0000-4000-8000-000000000002',
    name: '計算機概論基礎 學習單 - 學習單',
    importedAt: '2026-10-22T06:00:00.000Z',
    sourceKind: 'google',
    sourceTitle: '計算機概論基礎 學習單',
    sheetName: '學習單',
    questionCount: 4,
    groupCount: 2,
    ...overrides,
  });
}
EOF
cat > web/tests/helpers/fetch-stub.ts <<'EOF'
import { vi } from 'vitest';

export interface StubRequest {
  method: string;
  /** 路徑加查詢字串，例如 `/api/teacher/imports/xlsx?fileName=T2.xlsx`。 */
  path: string;
  /** JSON 本文已解析；其他本文（例如上傳的檔案）原樣保留；沒有本文為 null。 */
  body: unknown;
}

export type StubResponse = { status: number; body?: unknown } | 'network-error';

/**
 * 以假的 fetch 取代瀏覽器的 fetch，前端測試不需要啟動伺服器。
 * `handler` 依請求回傳狀態碼與 JSON 本文；回傳 `'network-error'` 模擬連不到伺服器。
 */
export function stubFetch(handler: (request: StubRequest) => StubResponse | Promise<StubResponse>) {
  const requests: StubRequest[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const isJson = typeof init.body === 'string';
    const request: StubRequest = {
      method: init.method ?? 'GET',
      path: `${url.pathname}${url.search}`,
      body: isJson ? JSON.parse(init.body as string) : (init.body ?? null),
    };
    requests.push(request);
    const response = await handler(request);
    if (response === 'network-error') {
      throw new TypeError('Failed to fetch');
    }
    const body = response.body === undefined ? null : JSON.stringify(response.body);
    return new Response(body, { status: response.status, headers: body === null ? {} : { 'Content-Type': 'application/json' } });
  });
  return { requests };
}

/** 伺服器錯誤格式（contracts/teacher-api.md）。 */
export function apiError(status: number, code: string, message: string, hint?: string, details?: Record<string, unknown>): StubResponse {
  return { status, body: { error: { code, message, ...(hint === undefined ? {} : { hint }), ...(details === undefined ? {} : { details }) } } };
}
EOF
cat > web/tests/setup.ts <<'EOF'
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// 沒有開啟 Vitest 的 globals，Testing Library 不會自動清除畫面，要在每個測試後手動清除。
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
EOF

```

結果：
```
(Bash completed with no output)
```

### 執行指令：Write and run ImportPreview tests　2026-10-22 13:03:09

```bash
cat > web/tests/ImportPreview.test.tsx <<'EOF'
import type { ImportPreview as Preview } from '@buzzer/shared';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ImportPreview, type ImportPreviewProps } from '../src/pages/teacher/ImportPreview';
import { T2_Q4, noHeaderPreview, t2Preview } from './helpers/preview-sample';

function renderPreview(preview: Preview, props: Partial<ImportPreviewProps> = {}) {
  const handlers = { onSelectSheet: vi.fn(), onCreate: vi.fn(), onCancel: vi.fn() };
  render(<ImportPreview preview={preview} busy={false} error={null} {...handlers} {...props} />);
  return handlers;
}

const createButton = () => screen.getByRole('button', { name: '建立題目集' });

describe('ImportPreview', () => {
  it('顯示來源、表頭位置與統計數字', () => {
    renderPreview(t2Preview());
    expect(screen.getByText('Google 試算表「計算機概論基礎 學習單」')).toBeTruthy();
    expect(screen.getByText('第 4 列：題號 B 欄、題目 C 欄、作答 G～H 欄')).toBeTruthy();
    expect(screen.getByText(/共 4 題（單題 2 題、題組 2 題），作答格\s*6 格/)).toBeTruthy();
    expect((screen.getByRole('combobox', { name: '工作表' }) as HTMLSelectElement).value).toBe('學習單');
  });

  it('題目表格依序列出題號、類型、小題數、作答格與標籤格', () => {
    renderPreview(t2Preview());
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(4);
    const first = rows[0]!;
    expect(within(first).getByText('題組')).toBeTruthy();
    expect(first.textContent).toContain('（1） H5（標籤格 G5）');
    expect(first.textContent).toContain('（2） H6（標籤格 G6）');
    expect(rows[2]!.textContent).toContain('單題');
    expect(rows[2]!.textContent).toContain('G11');
    expect(rows[2]!.textContent).not.toContain('標籤格');
  });

  it('題目摘要截到 50 字並加上「…」', () => {
    renderPreview(t2Preview());
    const expected = `${Array.from(T2_Q4).slice(0, 50).join('')}…`;
    expect(screen.getByText(expected)).toBeTruthy();
    expect(screen.queryByText(T2_Q4)).toBeNull();
  });

  it('顯示警告，仍可建立題目集', () => {
    const preview = t2Preview();
    if (!preview.result.ok) throw new Error('樣本應為成功結果');
    preview.result.warnings = [
      { code: 'NUMBER_GAP', severity: 'warning', message: '題號不連續，缺少第 5 題。', cells: [] },
      { code: 'ANSWER_HAS_CONTENT', severity: 'warning', message: '第 3 題的作答格原本已有內容。', cells: [preview.result.questions[2]!.subQuestions[0]!.answerCell] },
    ];
    renderPreview(preview);
    expect(screen.getByText('有 2 則警告（仍可建立題目集）')).toBeTruthy();
    expect(screen.getByText('題號不連續，缺少第 5 題。')).toBeTruthy();
    expect(screen.getByText('（位置：G11）')).toBeTruthy();
    expect((createButton() as HTMLButtonElement).disabled).toBe(false);
  });

  it('解析失敗時顯示錯誤，「建立題目集」停用，仍可取消與切換工作表', () => {
    const handlers = renderPreview(noHeaderPreview());
    expect(screen.getByRole('alert').textContent).toContain('找不到表頭');
    expect((createButton() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('沒有找到表頭')).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox', { name: '工作表' }), { target: { value: '學習單' } });
    expect(handlers.onSelectSheet).toHaveBeenCalledWith('學習單');
    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(handlers.onCancel).toHaveBeenCalledOnce();
  });

  it('工作表選單標示找得到表頭的工作表', () => {
    renderPreview(t2Preview());
    const options = within(screen.getByRole('combobox', { name: '工作表' })).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['學習單（找得到表頭）', '說明（找不到表頭）']);
  });

  it('提示辨識結果不能修改（FR-020）', () => {
    renderPreview(t2Preview());
    expect(screen.getByText(/辨識結果不能在這裡修改。結果有誤時，請修改試算表後重新讀取，或在作答格填入「\{\{答\}\}」標記/)).toBeTruthy();
  });

  it('沿用建議名稱時不送名稱；修改後送出去除前後空白的名稱', () => {
    const handlers = renderPreview(t2Preview());
    const input = screen.getByRole('textbox', { name: '題目集名稱' }) as HTMLInputElement;
    expect(input.value).toBe('計算機概論基礎 學習單 - 學習單');

    fireEvent.click(createButton());
    expect(handlers.onCreate).toHaveBeenLastCalledWith(undefined);

    fireEvent.change(input, { target: { value: '  第三週學習單  ' } });
    fireEvent.click(createButton());
    expect(handlers.onCreate).toHaveBeenLastCalledWith('第三週學習單');
  });

  it('名稱空白或超過 100 字時顯示原因並停用建立', () => {
    const handlers = renderPreview(t2Preview());
    const input = screen.getByRole('textbox', { name: '題目集名稱' });

    fireEvent.change(input, { target: { value: '   ' } });
    expect(screen.getByText('名稱不可空白')).toBeTruthy();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect((createButton() as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(input, { target: { value: '題'.repeat(101) } });
    expect(screen.getByText('名稱最多 100 字')).toBeTruthy();

    fireEvent.change(input, { target: { value: '題'.repeat(100) } });
    expect((createButton() as HTMLButtonElement).disabled).toBe(false);
    expect(handlers.onCreate).not.toHaveBeenCalled();
  });

  it('處理中時所有按鈕與選單停用；顯示父元件傳入的錯誤', () => {
    renderPreview(t2Preview(), { busy: true, error: { message: '系統沒有正常回應（HTTP 502）。', hint: '請確認系統仍在執行。' } });
    expect((createButton() as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: '取消' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('combobox', { name: '工作表' }) as HTMLSelectElement).disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain('請確認系統仍在執行。');
  });

  it('顯示預覽保留到的台北時間', () => {
    renderPreview(t2Preview());
    expect(screen.getByText('這份預覽保留到 14:30，超過時間請重新讀取。')).toBeTruthy();
  });

  it('題號原文與正規化結果不同時一併顯示', () => {
    const preview = t2Preview();
    if (!preview.result.ok) throw new Error('樣本應為成功結果');
    preview.result.questions[3]!.rawNumber = '第4題';
    renderPreview(preview);
    expect(screen.getByText('原文「第4題」')).toBeTruthy();
  });
});
EOF
npx vitest run --project web tests/ImportPreview.test.tsx 2>&1 | tail -40
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  13:03:17
   Duration  1.88s (environment 41%, tests 30%, transform 17%, setup 6%, import 5%)
```

### 執行指令：Write ImportPage, QuestionSetsPage, client tests; run web tests　2026-10-22 13:04:10

```bash
cat > web/tests/ImportPage.test.tsx <<'EOF'
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { type StubRequest, type StubResponse, apiError, stubFetch } from './helpers/fetch-stub';
import { noHeaderPreview, summarySample, t2Preview } from './helpers/preview-sample';

const EMAIL = 'quiz-import@example-project.iam.gserviceaccount.com';
const T2_URL = 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#gid=0';
const PREVIEW_PATH = `/api/teacher/imports/${t2Preview().previewId}`;

const googleEnabled: StubResponse = { status: 200, body: { google: { enabled: true, serviceAccountEmail: EMAIL }, xlsx: { maxBytes: 5 * 1024 * 1024 } } };

/** 模擬伺服器：capabilities 之外的請求交給 `routes`。 */
function server(routes: (request: StubRequest) => StubResponse | undefined) {
  return stubFetch((request) => {
    if (request.path === '/api/teacher/imports/capabilities') return googleEnabled;
    if (request.method === 'GET' && request.path === '/api/teacher/question-sets') return { status: 200, body: { items: [] } };
    return routes(request) ?? apiError(404, 'NOT_FOUND', `測試沒有處理 ${request.method} ${request.path}`);
  });
}

function renderImportPage() {
  render(
    <MemoryRouter initialEntries={['/teacher/import']}>
      <App />
    </MemoryRouter>,
  );
}

async function readSpreadsheet(url = T2_URL) {
  fireEvent.change(await screen.findByRole('textbox', { name: 'Google 試算表網址' }), { target: { value: url } });
  fireEvent.click(screen.getByRole('button', { name: '讀取' }));
}

describe('ImportPage：從 Google 試算表匯入', () => {
  it('Google 可用時顯示要共用的服務帳號 email', async () => {
    server(() => undefined);
    renderImportPage();
    expect(await screen.findByText(EMAIL)).toBeTruthy();
    expect((screen.getByRole('button', { name: '讀取' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('Google 停用時說明原因與設定方式', async () => {
    stubFetch(() => ({
      status: 200,
      body: {
        google: { enabled: false, reason: 'NO_CREDENTIALS', message: '尚未設定 Google 服務帳號，目前無法從 Google 試算表匯入。', hint: '請依 README 的步驟設定 GOOGLE_APPLICATION_CREDENTIALS，或改用下方的 .xlsx 上傳。' },
        xlsx: { maxBytes: 5 * 1024 * 1024 },
      },
    }));
    renderImportPage();
    expect(await screen.findByText('尚未設定 Google 服務帳號，目前無法從 Google 試算表匯入。')).toBeTruthy();
    expect(screen.getByText(/GOOGLE_APPLICATION_CREDENTIALS/)).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Google 試算表網址' })).toBeNull();
  });

  it('讀取 → 切換工作表 → 建立題目集 → 導向清單並顯示成功訊息', async () => {
    const { requests } = server((request) => {
      if (request.method === 'POST' && request.path === '/api/teacher/imports/google') return { status: 200, body: t2Preview() };
      if (request.method === 'PUT' && request.path === `${PREVIEW_PATH}/selected-sheet`) {
        return { status: 200, body: (request.body as { sheetName: string }).sheetName === '說明' ? noHeaderPreview() : t2Preview() };
      }
      if (request.method === 'POST' && request.path === '/api/teacher/question-sets') return { status: 201, body: summarySample() };
      return undefined;
    });
    renderImportPage();

    await readSpreadsheet(`  ${T2_URL}  `);
    expect(await screen.findByRole('heading', { name: '預覽辨識結果' })).toBeTruthy();
    expect(requests.find((request) => request.path === '/api/teacher/imports/google')?.body).toEqual({ url: T2_URL });

    fireEvent.change(screen.getByRole('combobox', { name: '工作表' }), { target: { value: '說明' } });
    expect(await screen.findByText('沒有找到表頭')).toBeTruthy();
    expect((screen.getByRole('button', { name: '建立題目集' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByRole('combobox', { name: '工作表' }), { target: { value: '學習單' } });
    expect(await screen.findByText(/共 4 題/)).toBeTruthy();
    expect((screen.getByRole('textbox', { name: '題目集名稱' }) as HTMLInputElement).value).toBe('計算機概論基礎 學習單 - 學習單');

    fireEvent.click(screen.getByRole('button', { name: '建立題目集' }));
    expect(await screen.findByRole('heading', { level: 1, name: '題目集' })).toBeTruthy();
    expect(screen.getByText('已建立題目集「計算機概論基礎 學習單 - 學習單」，共 4 題。')).toBeTruthy();
    expect(requests.find((request) => request.path === '/api/teacher/question-sets' && request.method === 'POST')?.body).toEqual({ previewId: t2Preview().previewId });
  });

  it('網址錯誤時顯示伺服器的訊息與下一步，網址保留在輸入框', async () => {
    server(() => apiError(400, 'INVALID_URL', '這不是 Google 試算表的網址。', '請在 Google 試算表的網址列複製完整網址。'));
    renderImportPage();
    await readSpreadsheet('https://example.com');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('這不是 Google 試算表的網址。');
    expect(alert.textContent).toContain('請在 Google 試算表的網址列複製完整網址。');
    expect((screen.getByRole('textbox', { name: 'Google 試算表網址' }) as HTMLInputElement).value).toBe('https://example.com');
  });

  it('沒有共用時顯示要共用的服務帳號', async () => {
    server(() =>
      apiError(403, 'SPREADSHEET_NOT_ACCESSIBLE', '無法存取這份試算表（沒有權限或試算表不存在）。', `請在 Google 試算表按「共用」，把試算表共用給 ${EMAIL}。`, { serviceAccountEmail: EMAIL }),
    );
    renderImportPage();
    await readSpreadsheet();
    expect((await screen.findByRole('alert')).textContent).toContain(`共用給 ${EMAIL}`);
  });

  it('取消：送出 DELETE，回到輸入畫面並說明沒有建立題目集', async () => {
    const { requests } = server((request) => {
      if (request.path === '/api/teacher/imports/google') return { status: 200, body: t2Preview() };
      if (request.method === 'DELETE' && request.path === PREVIEW_PATH) return { status: 204 };
      return undefined;
    });
    renderImportPage();
    await readSpreadsheet();
    fireEvent.click(await screen.findByRole('button', { name: '取消' }));
    expect(await screen.findByText('已取消匯入，沒有建立題目集。')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Google 試算表網址' })).toBeTruthy();
    expect(requests.some((request) => request.method === 'DELETE' && request.path === PREVIEW_PATH)).toBe(true);
    expect(requests.some((request) => request.path === '/api/teacher/question-sets' && request.method === 'POST')).toBe(false);
  });

  it('預覽過期時回到輸入畫面，說明要重新讀取', async () => {
    server((request) => {
      if (request.path === '/api/teacher/imports/google') return { status: 200, body: t2Preview() };
      if (request.path === '/api/teacher/question-sets') return apiError(404, 'PREVIEW_NOT_FOUND', '預覽已過期或不存在。', '預覽只保留 30 分鐘，系統重新啟動後也會清除；請重新讀取學習單。');
      return undefined;
    });
    renderImportPage();
    await readSpreadsheet();
    fireEvent.click(await screen.findByRole('button', { name: '建立題目集' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('預覽已過期，請重新讀取。');
    expect(alert.textContent).toContain('預覽只保留 30 分鐘');
    expect((screen.getByRole('textbox', { name: 'Google 試算表網址' }) as HTMLInputElement).value).toBe(T2_URL);
  });

  it('建立失敗（不是過期）時留在預覽並顯示錯誤', async () => {
    server((request) => {
      if (request.path === '/api/teacher/imports/google') return { status: 200, body: t2Preview() };
      if (request.path === '/api/teacher/question-sets') return 'network-error';
      return undefined;
    });
    renderImportPage();
    await readSpreadsheet();
    fireEvent.click(await screen.findByRole('button', { name: '建立題目集' }));
    expect((await screen.findByRole('alert')).textContent).toContain('無法連線到系統，請確認系統仍在執行。');
    expect(screen.getByRole('heading', { name: '預覽辨識結果' })).toBeTruthy();
  });

  it('連不到伺服器時說明原因，可以重新載入', async () => {
    let online = false;
    stubFetch(() => (online ? googleEnabled : 'network-error'));
    renderImportPage();
    expect((await screen.findByRole('alert')).textContent).toContain('無法連線到系統，請確認系統仍在執行。');
    online = true;
    fireEvent.click(screen.getByRole('button', { name: '重新載入' }));
    expect(await screen.findByText(EMAIL)).toBeTruthy();
  });
});
EOF
cat > web/tests/QuestionSetsPage.test.tsx <<'EOF'
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { stubFetch } from './helpers/fetch-stub';
import { summarySample } from './helpers/preview-sample';

function renderList(state?: unknown) {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/teacher/question-sets', state }]}>
      <App />
    </MemoryRouter>,
  );
}

describe('QuestionSetsPage', () => {
  it('列出名稱、題數、題組數、來源、工作表與台北時間的匯入時間', async () => {
    stubFetch(() => ({
      status: 200,
      body: {
        items: [
          summarySample(),
          summarySample({ id: '00000000-0000-4000-8000-000000000003', name: 'T3 學習單', sourceKind: 'xlsx', sourceTitle: 'T3-layout.xlsx', questionCount: 4, groupCount: 2, importedAt: '2026-10-21T16:05:00.000Z' }),
        ],
      },
    }));
    renderList();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows.map((row) => Array.from(row.children, (cell) => cell.textContent))).toEqual([
      ['名稱', '題數', '題組數', '來源', '工作表', '匯入時間'],
      ['計算機概論基礎 學習單 - 學習單', '4', '2', 'Google 試算表「計算機概論基礎 學習單」', '學習單', '2026-10-22 14:00'],
      ['T3 學習單', '4', '2', '.xlsx「T3-layout.xlsx」', '學習單', '2026-10-22 00:05'],
    ]);
  });

  it('沒有題目集時提供前往匯入的連結', async () => {
    stubFetch(() => ({ status: 200, body: { items: [] } }));
    renderList();
    expect(await screen.findByText(/還沒有題目集/)).toBeTruthy();
    expect(screen.getByRole('link', { name: '前往匯入學習單' }).getAttribute('href')).toBe('/teacher/import');
  });

  it('從匯入頁建立後顯示成功訊息；狀態格式不對時不顯示', async () => {
    stubFetch(() => ({ status: 200, body: { items: [summarySample()] } }));
    renderList({ createdQuestionSet: summarySample() });
    expect(await screen.findByText('已建立題目集「計算機概論基礎 學習單 - 學習單」，共 4 題。')).toBeTruthy();
  });

  it('導覽狀態不是題目集摘要時不顯示成功訊息', async () => {
    stubFetch(() => ({ status: 200, body: { items: [] } }));
    renderList({ createdQuestionSet: { name: 'x' } });
    await screen.findByText(/還沒有題目集/);
    expect(screen.queryByText(/已建立題目集/)).toBeNull();
  });

  it('載入失敗時顯示錯誤與下一步', async () => {
    stubFetch(() => ({ status: 500, body: { error: { code: 'INTERNAL_ERROR', message: '系統發生錯誤，請重新整理後再試。' } } }));
    renderList();
    expect((await screen.findByRole('alert')).textContent).toContain('系統發生錯誤，請重新整理後再試。');
    expect(screen.getByRole('button', { name: '重新載入' })).toBeTruthy();
  });
});
EOF
cat > web/tests/api-client.test.ts <<'EOF'
import { describe, expect, it } from 'vitest';
import { ApiRequestError, cancelPreview, createQuestionSet, getImportCapabilities, listQuestionSets } from '../src/api/client';
import { apiError, stubFetch } from './helpers/fetch-stub';
import { summarySample } from './helpers/preview-sample';

async function caught(promise: Promise<unknown>): Promise<ApiRequestError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiRequestError) return error;
    throw error;
  }
  throw new Error('預期要失敗');
}

describe('API client', () => {
  it('伺服器錯誤轉成 code、message、hint、details', async () => {
    stubFetch(() => apiError(403, 'SPREADSHEET_NOT_ACCESSIBLE', '無法存取這份試算表。', '請共用給服務帳號。', { serviceAccountEmail: 'a@b.iam.gserviceaccount.com' }));
    const error = await caught(getImportCapabilities());
    expect(error).toMatchObject({ code: 'SPREADSHEET_NOT_ACCESSIBLE', message: '無法存取這份試算表。', hint: '請共用給服務帳號。', status: 403 });
    expect(error.details).toEqual({ serviceAccountEmail: 'a@b.iam.gserviceaccount.com' });
  });

  it('連不到伺服器 → NETWORK_ERROR，說明系統可能沒在執行', async () => {
    stubFetch(() => 'network-error');
    const error = await caught(listQuestionSets());
    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.message).toBe('無法連線到系統，請確認系統仍在執行。');
    expect(error.status).toBeNull();
  });

  it('錯誤本文不是約定的格式（例如代理伺服器的錯誤頁）→ BAD_RESPONSE 並附上狀態碼', async () => {
    stubFetch(() => ({ status: 502, body: 'Bad Gateway' }));
    const error = await caught(listQuestionSets());
    expect(error).toMatchObject({ code: 'BAD_RESPONSE', status: 502 });
    expect(error.message).toContain('HTTP 502');
    expect(error.hint).not.toBeNull();
  });

  it('成功回應不符合 schema → BAD_RESPONSE', async () => {
    stubFetch(() => ({ status: 200, body: { items: [{ id: 'not-a-uuid' }] } }));
    expect((await caught(listQuestionSets())).code).toBe('BAD_RESPONSE');
  });

  it('取消預覽接受 204 無本文；預覽編號經過網址編碼', async () => {
    const { requests } = stubFetch(() => ({ status: 204 }));
    await expect(cancelPreview('a/b')).resolves.toBeUndefined();
    expect(requests[0]).toMatchObject({ method: 'DELETE', path: '/api/teacher/imports/a%2Fb' });
  });

  it('建立題目集：沒有名稱時本文不含 name', async () => {
    const { requests } = stubFetch(() => ({ status: 201, body: summarySample() }));
    await createQuestionSet('p1');
    await createQuestionSet('p1', '第三週');
    expect(requests.map((request) => request.body)).toEqual([{ previewId: 'p1' }, { previewId: 'p1', name: '第三週' }]);
  });
});
EOF
python3 - <<'EOF'
p='web/tests/app.test.tsx'
s=open(p).read()
s=s.replace("import { render, screen } from '@testing-library/react';","import { render, screen, within } from '@testing-library/react';")
s=s.replace("import { describe, expect, it } from 'vitest';\nimport { App } from '../src/App';","import { describe, expect, it } from 'vitest';\nimport { App } from '../src/App';\nimport { stubFetch } from './helpers/fetch-stub';")
s=s.replace("""  it('首頁有匯入學習單與題目集的連結', () => {
    renderAt('/');
    expect(screen.getByRole('link', { name: '匯入學習單' }).getAttribute('href')).toBe('/teacher/import');
    expect(screen.getByRole('link', { name: '題目集' }).getAttribute('href')).toBe('/teacher/question-sets');
  });

  it('/teacher/import 顯示匯入頁', () => {
    renderAt('/teacher/import');
    expect(screen.getByRole('heading', { level: 1, name: '匯入學習單' })).toBeTruthy();
  });""","""  it('首頁有匯入學習單與題目集的連結', () => {
    renderAt('/');
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('link', { name: '匯入學習單' }).getAttribute('href')).toBe('/teacher/import');
    expect(main.getByRole('link', { name: '題目集' }).getAttribute('href')).toBe('/teacher/question-sets');
  });

  it('每一頁都有老師功能導覽，目前頁面標示為 current', () => {
    stubFetch(() => ({ status: 200, body: { items: [] } }));
    renderAt('/teacher/question-sets');
    const nav = within(screen.getByRole('navigation', { name: '老師功能' }));
    expect(nav.getByRole('link', { name: '題目集' }).getAttribute('aria-current')).toBe('page');
    expect(nav.getByRole('link', { name: '匯入學習單' }).getAttribute('aria-current')).toBeNull();
  });

  it('/teacher/import 顯示匯入頁', () => {
    stubFetch(() => 'network-error');
    renderAt('/teacher/import');
    expect(screen.getByRole('heading', { level: 1, name: '匯入學習單' })).toBeTruthy();
  });""")
open(p,'w').write(s)
EOF
npx vitest run --project web 2>&1 | tail -60
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  5 passed (5)
      Tests  36 passed (36)
   Start at  13:04:13
   Duration  3.97s (environment 47%, tests 31%, import 8%, setup 7%, transform 7%)

Environment  |web| jsdom was created 5 times · 4.51s total, 47% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments
```

### 執行指令：Check web test warnings and full typecheck　2026-10-22 13:04:21

```bash
npx vitest run --project web 2>&1 | grep -iE "warn|act\(|error" | head -20; npm run typecheck 2>&1 | grep -E "error|TS[0-9]" | head -20; echo typecheck-done
```

結果：
```
typecheck-done
```

### 執行指令：Mutation check that truncation test catches changes　2026-10-22 13:04:40

```bash
cp web/src/format.ts /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/format.bak && sed -i 's/maxChars = 50/maxChars = 60/' web/src/format.ts && npx vitest run --project web 2>&1 | grep -E "✗|×|FAIL|Tests " | head -5; cp /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/format.bak web/src/format.ts && git diff --stat web/src/format.ts
```

結果：
```
× 題目摘要截到 50 字並加上「…」 39ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |web| tests/ImportPreview.test.tsx > ImportPreview > 題目摘要截到 50 字並加上「…」
      Tests  1 failed | 35 passed (36)
```

### 執行指令：Mark web tasks done, test, commit and push　2026-10-22 13:04:56

```bash
sed -i -E 's/^- \[ \] (T06[1-6] )/- [X] \1/' specs/001-guided-notes-import/tasks.md && grep -c "^- \[X\] T06[1-6]" specs/001-guided-notes-import/tasks.md && npm test 2>&1 | grep -E "Test Files|Tests " && npm run check:secrets 2>&1 | tail -1 && git add -A && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(001): Phase 4 匯入與題目集畫面（前端）

- api/client.ts：型別化的 fetch 包裝，回應以 shared schema 驗證；錯誤轉成 code、message、hint，連不到系統時說明原因
- Layout（老師端導覽）、ErrorMessage、Notice
- ImportPreview：工作表選單、表頭位置、統計、題目表格（作答格、標籤格、摘要 50 字）、警告與錯誤、FR-020 提示、名稱欄位
- ImportPage：Google 網址讀取、切換工作表、建立、取消、預覽過期處理
- QuestionSetsPage：題目集清單（台北時間），建立後顯示成功訊息
- 台北時間格式移到 shared，伺服器與前端共用；新增題目集清單回應 schema
- 測試：前端 5 個檔案 36 個測試；全部 25 個檔案通過

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git log --oneline -1 && git push -q origin 001-guided-notes-import 2>&1 | grep -v "moved\|new location\|software_engineering_NCU_project.git" | tail -2
```

結果：
```
6
 Test Files  29 passed (29)
      Tests  353 passed (353)
已檢查 224 個檔案，沒有發現機敏資料。
2d516c5 feat(001): Phase 4 匯入與題目集畫面（前端）
```

### 執行指令：Fix test count in commit message and push　2026-10-22 13:05:14

```bash
git log -1 --format=%B > /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/msg.txt && sed -i 's/全部 25 個檔案通過/全部 29 個檔案 353 個測試通過/' /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/msg.txt && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q --amend -F /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/msg.txt && git push -q --force-with-lease origin 001-guided-notes-import 2>&1 | grep -v "moved\|new location\|NCU_project.git"; git log --oneline -2
```

結果：
```
397989e feat(001): Phase 4 匯入與題目集畫面（前端）
4407b7a feat(001): Phase 4 從 Google 試算表匯入（伺服器）
```

### 進度清單　2026-10-22 13:05:23

```
001 开发（门禁改为合并前勾选，先继续实作）

✓ 003 FR-023 澄清（只去掉前后空白）
✓ 001 Phase 2 基础模块（shared schema、设定、log、错误格式、.xlsx 读取）
✓ 001 Phase 3 学习单解析器（T1～T5 与预期结果一致）
✓ 001 Phase 4 服务端：Google 汇入、预览暂存、题目集保存、7 个 API
✓ 001 Phase 4 网页端：汇入页、预览、题目集清单（全部 353 个测试通过，已推送）
✱ 001 Phase 5 .xlsx 上传（服务端 + 网页端）
○ 在真实浏览器跑一次 T1～T4 上传并截图检查
○ 导出 AI 记录、更新 PR #6 说明
```

結果：
```
Status updated.
```

### 執行指令：Inspect source errors and HTTP messages　2026-10-22 13:05:37

```bash
cat server/src/guided-notes/source.ts && grep -n "SourceError\|legacyFormat" server/src/guided-notes/xlsx-source.ts && cat server/src/http/messages.ts && grep -n "too.large\|FILE_TOO_LARGE\|tooLarge" -B2 -A4 server/src/http/error-handler.ts
```

結果：
```
import type { CellGrid } from './cell-grid';

/**
 * 學習單來源（contracts/guided-notes-source.md）。Google 試算表與 .xlsx 都實作這個介面，
 * 輸出相同格式的儲存格網格，再交給同一個解析器（FR-004、E4-4）。004 匯出前重新讀表時也使用。
 */
export interface GuidedNotesSource {
  /** 唯讀地讀出整份活頁簿：所有工作表的值與合併範圍。讀不到時拋出 `SourceError`。 */
  readWorkbook(): Promise<WorkbookSnapshot>;
}

export interface WorkbookSnapshot {
  /** 試算表名稱，或上傳檔案的檔名（不含副檔名）。 */
  title: string;
  /** 依原本的順序；隱藏的工作表也列出。 */
  sheets: SheetSnapshot[];
}

export interface SheetSnapshot {
  name: string;
  /** Google 的工作表代碼（gid）；.xlsx 為 `null`。 */
  sheetId: number | null;
  hidden: boolean;
  grid: CellGrid;
}

/** 由匯入服務轉成 API 錯誤代碼（`not-accessible` → `SPREADSHEET_NOT_ACCESSIBLE`，依此類推）。 */
export type SourceErrorKind = 'not-accessible' | 'timeout' | 'unavailable' | 'not-xlsx' | 'unreadable';

export interface SourceErrorOptions {
  cause?: unknown;
  /** `not-xlsx` 且檔頭是舊版 Office 格式（.xls，或加密的活頁簿），畫面提示另存為 .xlsx。 */
  legacyFormat?: boolean;
}

export class SourceError extends Error {
  readonly kind: SourceErrorKind;
  readonly legacyFormat: boolean;

  constructor(kind: SourceErrorKind, message: string, options: SourceErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = 'SourceError';
    this.kind = kind;
    this.legacyFormat = options.legacyFormat ?? false;
  }
}
4:import { type GuidedNotesSource, type SheetSnapshot, SourceError, type WorkbookSnapshot } from './source';
38:      throw new SourceError('not-xlsx', '檔案是舊版 Office 格式（.xls）或加了密碼', {
…（以下省略 1169 字元）
```

### 執行指令：Check tooLarge tests and XlsxSource code　2026-10-22 13:06:05

```bash
grep -rn "上傳的內容太大\|tooLarge" server/tests | head; sed -n 1,60p server/src/guided-notes/xlsx-source.ts
```

結果：
```
import type { CellValue } from '@buzzer/shared';
import ExcelJS from 'exceljs';
import { CellGrid, type MergedRange, formatRange, parseRange } from './cell-grid';
import { type GuidedNotesSource, type SheetSnapshot, SourceError, type WorkbookSnapshot } from './source';

const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];
/** 舊版 Office 檔（.xls，或加了密碼的 .xlsx）的 OLE 檔頭。 */
const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

const MS_PER_DAY = 24 * 60 * 60 * 1000;
/** 1970-01-01 在試算表日期序列中的值（1900 日期系統，與 Google 試算表相同）。 */
const UNIX_EPOCH_SERIAL = 25569;
/** 1904 日期系統比 1900 系統少的天數。 */
const DATE1904_OFFSET = 1462;

export interface XlsxSourceOptions {
  /** 合併範圍重疊等不影響讀取的狀況，由呼叫端記錄 log。 */
  onWarning?: (message: string) => void;
}

/**
 * 讀取上傳的 .xlsx（research R-09、R-15）。只讀取記憶體中的檔案內容，不寫回（規則 8）。
 * 判斷檔案類型時看檔頭，不信任副檔名。
 */
export class XlsxSource implements GuidedNotesSource {
  private readonly fileName: string;
  private readonly data: Buffer;
  private readonly onWarning: (message: string) => void;

  constructor(fileName: string, data: Buffer, options: XlsxSourceOptions = {}) {
    this.fileName = fileName;
    this.data = data;
    this.onWarning = options.onWarning ?? (() => {});
  }

  async readWorkbook(): Promise<WorkbookSnapshot> {
    if (startsWith(this.data, OLE_SIGNATURE)) {
      throw new SourceError('not-xlsx', '檔案是舊版 Office 格式（.xls）或加了密碼', { legacyFormat: true });
    }
    if (!startsWith(this.data, ZIP_SIGNATURE)) {
      throw new SourceError('not-xlsx
…（以下省略 650 字元）
```

### 執行指令：Read Google API test setup for patterns　2026-10-22 13:06:08

```bash
sed -n 1,60p server/tests/integration/import-google-api.test.ts && cat server/tests/helpers/fixtures.ts | head -30
```

結果：
```
import { ImportPreviewSchema, QuestionSetSchema, QuestionSetSummarySchema } from '@buzzer/shared';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import type { SpreadsheetData } from '../../src/guided-notes/google-sheets-source';
import { httpError, t2SheetsResponse } from '../helpers/google-fake';
import { TEST_SERVICE_ACCOUNT, createTestApp } from '../helpers/test-app';

const SPREADSHEET_ID = '1AbC-xyz_0123456789';
const URL_BASE = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/edit`;
const MINUTE = 60 * 1000;

/** 三張工作表：沒有表頭的「說明」、T2 的「學習單」（gid 0）、T2 的副本「第二單元」（gid 123）。 */
function threeSheets(): SpreadsheetData {
  const t2 = t2SheetsResponse();
  const sheet = t2.sheets?.[0];
  if (sheet === undefined) throw new Error('T2 測試資料缺少工作表');
  return {
    properties: { title: '計算機概論基礎 學習單' },
    sheets: [
      { properties: { sheetId: 5, title: '說明', index: 0 }, data: [{ rowData: [{ values: [{ effectiveValue: { stringValue: '請先閱讀課文' }, formattedValue: '請先閱讀課文' }] }] }] },
      { ...sheet, properties: { sheetId: 0, title: '學習單', index: 1 } },
      { ...structuredClone(sheet), properties: { sheetId: 123, title: '第二單元', index: 2 } },
    ],
  };
}

function noHeaderSheets(): SpreadsheetData {
  return {
    properties: { title: '沒有表頭' },
    sheets: [{ properties: { sheetId: 0, title: '工作表1', index: 0 }, data: [{ rowData: [{ values: [{ effectiveValue: { stringValue: '只有標題' } }] }] }] }],
  };
}

describe('Google 匯入 API（co
…（以下省略 2012 字元）
```

### 執行指令：Write .xlsx import API integration tests　2026-10-22 13:06:33

```bash
cat > server/tests/integration/import-xlsx-api.test.ts <<'EOF'
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImportPreviewSchema, QuestionSetSchema, XLSX_CONTENT_TYPE, XLSX_MAX_BYTES } from '@buzzer/shared';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { fixturePath } from '../helpers/fixtures';
import { createTestApp } from '../helpers/test-app';

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex');
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const OLE = Buffer.from('d0cf11e0a1b11ae1', 'hex');
/** ZIP 檔頭後面接亂碼：看起來像 .xlsx，實際上無法解析。 */
const BROKEN_ZIP = Buffer.concat([Buffer.from('504b0304', 'hex'), Buffer.from('這不是真的壓縮檔內容'.repeat(20))]);

describe('.xlsx 匯入 API（contracts/teacher-api.md、User Story 3）', () => {
  let cleanup: (() => Promise<void>) | null = null;

  /** 預設沒有設定 Google 憑證：User Story 3 的情境。 */
  async function setup(options: Parameters<typeof createTestApp>[0] = { googleStatus: { enabled: false, reason: 'NO_CREDENTIALS' } }) {
    const testApp = await createTestApp(options);
    cleanup = testApp.cleanup;
    const upload = (data: Buffer, fileName: string | null = 'T2-group.xlsx') => {
      const path = fileName === null ? '/api/teacher/imports/xlsx' : `/api/teacher/imports/xlsx?fileName=${encodeURIComponent(fileName)}`;
      return request(testApp.app).post(path).set('Content-Type', XLSX_CONTENT_TYPE).send(data);
    };
    return { ...testApp, upload };
  }

  afterEach(async () => {
    await cleanup?.();
    cleanup = null;
  });

  it('沒有 Google 憑證也能上傳 T2：預覽與 Google 假資料的解析結果完全相同（FR-004）', async () => {
    const t2 = await readFile(fixturePath('T2-group.xlsx'));
    const { upload } = await setup();
    const res = await upload(t2);
    expect(res.status).toBe(200);
    const preview = ImportPreviewSchema.parse(res.body);
    expect(preview.source).toEqual({ kind: 'xlsx', fileName: 'T2-group.xlsx', title: 'T2-group' });
    expect(preview.selectedSheet).toBe('學習單');
    expect(preview.defaultName).toBe('T2-group - 學習單');

    const google = await createTestApp();
    try {
      const fromGoogle = await request(google.app).post('/api/teacher/imports/google').send({ url: 'https://docs.google.com/spreadsheets/d/abc123/edit' });
      expect(fromGoogle.status).toBe(200);
      expect(preview.result).toEqual(fromGoogle.body.result);
    } finally {
      await google.cleanup();
    }
  });

  it('檔名含中文與空白時照樣保存', async () => {
    const t2 = await readFile(fixturePath('T2-group.xlsx'));
    const { upload } = await setup();
    const res = await upload(t2, '第三週 學習單.xlsx');
    expect(res.status).toBe(200);
    expect(res.body.source).toEqual({ kind: 'xlsx', fileName: '第三週 學習單.xlsx', title: '第三週 學習單' });
  });

  it('超過 5 MB → FILE_TOO_LARGE', async () => {
    const { upload } = await setup();
    const res = await upload(Buffer.alloc(XLSX_MAX_BYTES + 1));
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
    expect(res.body.error.hint).toContain('5 MB');
  });

  it('剛好 5 MB 不算太大（交給檔頭判斷）', async () => {
    const { upload } = await setup();
    const res = await upload(Buffer.alloc(XLSX_MAX_BYTES));
    expect(res.body.error.code).toBe('FILE_NOT_XLSX');
  });

  it('PNG → FILE_NOT_XLSX，說明要上傳 .xlsx', async () => {
    const { upload } = await setup();
    const res = await upload(PNG, 'photo.xlsx');
    expect(res.status).toBe(415);
    expect(res.body.error).toMatchObject({ code: 'FILE_NOT_XLSX', message: '這不是 .xlsx 檔。' });
    expect(res.body.error.hint).toContain('.xlsx');
  });

  it('舊版 .xls → FILE_NOT_XLSX，提示另存為 .xlsx', async () => {
    const { upload } = await setup();
    const res = await upload(OLE, 'old.xls');
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('FILE_NOT_XLSX');
    expect(res.body.error.hint).toContain('另存新檔');
  });

  it('損毀的 ZIP → FILE_UNREADABLE', async () => {
    const { upload } = await setup();
    const res = await upload(BROKEN_ZIP);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('FILE_UNREADABLE');
    expect(res.body.error.hint).toBeTruthy();
  });

  it('沒有上傳內容 → FILE_NOT_XLSX', async () => {
    const { upload } = await setup();
    const res = await upload(Buffer.alloc(0));
    expect(res.status).toBe(415);
  });

  it('缺少 fileName 或空白 → VALIDATION_ERROR', async () => {
    const t2 = await readFile(fixturePath('T2-group.xlsx'));
    const { upload } = await setup();
    expect((await upload(t2, null)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await upload(t2, '   ')).body.error.code).toBe('VALIDATION_ERROR');
  });

  it('建立後保存的 .source.xlsx 與上傳內容逐位元組相同（FR-022）；上傳的檔案前後雜湊相同（FR-005）', async () => {
    const path = fixturePath('T2-group.xlsx');
    const before = sha256(await readFile(path));
    const t2 = await readFile(path);
    const sent = sha256(t2);
    const { app, upload, dataDir, questionSets } = await setup();

    const preview = ImportPreviewSchema.parse((await upload(t2)).body);
    const created = await request(app).post('/api/teacher/question-sets').send({ previewId: preview.previewId });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ sourceKind: 'xlsx', sourceTitle: 'T2-group.xlsx', questionCount: 4, groupCount: 2 });

    const set = QuestionSetSchema.parse((await request(app).get(`/api/teacher/question-sets/${created.body.id}`)).body);
    expect(set.source).toEqual({ kind: 'xlsx', fileName: 'T2-group.xlsx', sheetName: '學習單', storedFile: `${set.id}.source.xlsx` });
    const stored = await readFile(join(dataDir, 'question-sets', `${set.id}.source.xlsx`));
    expect(stored.equals(t2)).toBe(true);
    expect((await questionSets.getSourceFile(set.id))?.equals(t2)).toBe(true);

    expect(sha256(t2)).toBe(sent);
    expect(sha256(await readFile(path))).toBe(before);
  });

  it('取消 .xlsx 預覽後不留下任何檔案', async () => {
    const t2 = await readFile(fixturePath('T2-group.xlsx'));
    const { app, upload, questionSets } = await setup();
    const preview = ImportPreviewSchema.parse((await upload(t2)).body);
    expect((await request(app).delete(`/api/teacher/imports/${preview.previewId}`)).status).toBe(204);
    expect((await request(app).post('/api/teacher/question-sets').send({ previewId: preview.previewId })).body.error.code).toBe('PREVIEW_NOT_FOUND');
    expect(await questionSets.list()).toEqual([]);
  });

  it.each([
    ['T1-single.xlsx', 6, 0],
    ['T3-layout.xlsx', 4, 2],
    ['T4-mixed.xlsx', 12, 2],
  ])('%s 預覽成功：%i 題、%i 個題組', async (fileName, questionCount, groupCount) => {
    const { upload } = await setup();
    const res = await upload(await readFile(fixturePath(fileName)), fileName);
    const preview = ImportPreviewSchema.parse(res.body);
    expect(preview.result.ok).toBe(true);
    if (preview.result.ok) {
      expect(preview.result.stats).toMatchObject({ questionCount, groupCount });
    }
  });
});
EOF
ls tests/fixtures/guided-notes/
```

結果：
```
README.md
T1-single.xlsx
T2-group.xlsx
T3-shifted.xlsx
T4-large.xlsx
T5-errors-duplicate.xlsx
T5-errors-no-header.xlsx
expected.json
```

### 執行指令：Fix fixture names, add shared schema and xlsx messages　2026-10-22 13:06:48

```bash
python3 - <<'EOF'
p='server/tests/integration/import-xlsx-api.test.ts'
s=open(p).read()
s=s.replace("""    ['T3-layout.xlsx', 4, 2],
    ['T4-mixed.xlsx', 12, 2],""","""    ['T3-shifted.xlsx', 4, 2],
    ['T4-large.xlsx', 12, 2],""")
s=s.rstrip()
assert s.endswith("});")
s=s[:-3]+"""
  it('T5 題號重複：仍回傳 200 的預覽，結果為錯誤，不能建立（PREVIEW_HAS_ERRORS）', async () => {
    const { app, upload } = await setup();
    const preview = ImportPreviewSchema.parse((await upload(await readFile(fixturePath('T5-errors-duplicate.xlsx')), 'T5-errors-duplicate.xlsx')).body);
    expect(preview.result.ok).toBe(false);
    if (!preview.result.ok) {
      expect(preview.result.errors.map((error) => error.code)).toContain('DUPLICATE_NUMBER');
    }
    const res = await request(app).post('/api/teacher/question-sets').send({ previewId: preview.previewId });
    expect(res.body.error.code).toBe('PREVIEW_HAS_ERRORS');
  });
});
"""
open(p,'w').write(s)

# shared: content type + query schema
p='shared/src/api/import.ts'
s=open(p).read()
s=s.replace("""/** 匯入預覽保留的時間：30 分鐘（research R-13）。 */""","""/** 上傳 .xlsx 時的 Content-Type。伺服器不依賴它判斷類型，而是看檔頭（research R-15）。 */
export const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** 匯入預覽保留的時間：30 分鐘（research R-13）。 */""")
s=s.replace("""/** PUT /api/teacher/imports/{previewId}/selected-sheet */""","""/** POST /api/teacher/imports/xlsx?fileName= 的查詢參數。檔名只用於顯示與預設名稱，保存的檔名由伺服器決定。 */
export const XlsxUploadQuerySchema = z.object({ fileName: z.string().trim().min(1).max(255) });
export type XlsxUploadQuery = z.infer<typeof XlsxUploadQuerySchema>;

/** PUT /api/teacher/imports/{previewId}/selected-sheet */""")
open(p,'w').write(s)

# messages
p='server/src/import/messages.ts'
s=open(p).read()
s=s.replace("""  previewNotFound: {""","""  fileNotXlsx: {
    message: '這不是 .xlsx 檔。',
    hint: '請上傳 Excel 活頁簿（.xlsx）；Google 試算表可以選「檔案 → 下載 → Microsoft Excel (.xlsx)」取得。',
  },
  legacyXls: {
    message: '這是舊版 Excel 檔（.xls）或加了密碼的檔案，系統無法讀取。',
    hint: '請用 Excel 開啟後選「另存新檔」，存成「Excel 活頁簿 (.xlsx)」並移除密碼，再重新上傳。',
  },
  fileUnreadable: {
    message: '無法讀取這個 .xlsx 檔，檔案可能已損毀。',
    hint: '請用 Excel 或 Google 試算表開啟，確認內容正常後重新存檔，再上傳一次。',
  },
  previewNotFound: {""")
open(p,'w').write(s)
EOF
grep -n "XlsxUploadQuerySchema\|XLSX_CONTENT_TYPE" shared/src/api/import.ts
```

結果：
```
11:export const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
39:export const XlsxUploadQuerySchema = z.object({ fileName: z.string().trim().min(1).max(255) });
40:export type XlsxUploadQuery = z.infer<typeof XlsxUploadQuerySchema>;
```

## Claude　2026-10-22 13:06:51

Now the service method and route.

### 執行指令：Implement previewXlsx and upload route, run xlsx tests　2026-10-22 13:07:01

```bash
python3 - <<'EOF'
p='server/src/import/import-service.ts'
s=open(p).read()
s=s.replace("""import { SourceError, type WorkbookSnapshot } from '../guided-notes/source';""","""import { SourceError, type WorkbookSnapshot } from '../guided-notes/source';
import { XlsxSource } from '../guided-notes/xlsx-source';""")
s=s.replace("""  async selectSheet(previewId: string, sheetName: string): Promise<ImportPreview> {""","""  /** 上傳的 .xlsx（User Story 3）：與 Google 共用同一段流程；預覽保留原始檔案，建立題目集時一併保存（FR-022）。 */
  async previewXlsx(fileName: string, data: Buffer): Promise<ImportPreview> {
    let workbook: WorkbookSnapshot;
    try {
      workbook = await new XlsxSource(fileName, data, { onWarning: (message) => this.deps.logger.warn({ fileName }, message) }).readWorkbook();
    } catch (error) {
      throw this.xlsxError(error);
    }
    return this.createPreview({ kind: 'xlsx', fileName, title: workbook.title, data }, workbook);
  }

  async selectSheet(previewId: string, sheetName: string): Promise<ImportPreview> {""")
s=s.replace("""  private googleError(error: unknown, serviceAccountEmail: string): Error {""","""  private xlsxError(error: unknown): Error {
    if (!(error instanceof SourceError)) {
      return error instanceof Error ? error : new Error(String(error));
    }
    this.deps.logger.warn({ kind: error.kind, reason: error.message }, '讀取上傳的 .xlsx 失敗');
    if (error.kind === 'not-xlsx') {
      const { message, hint } = error.legacyFormat ? IMPORT_MESSAGES.legacyXls : IMPORT_MESSAGES.fileNotXlsx;
      return new ApiError('FILE_NOT_XLSX', message, { hint, cause: error });
    }
    return new ApiError('FILE_UNREADABLE', IMPORT_MESSAGES.fileUnreadable.message, { hint: IMPORT_MESSAGES.fileUnreadable.hint, cause: error });
  }

  private googleError(error: unknown, serviceAccountEmail: string): Error {""")
open(p,'w').write(s)

p='server/src/import/import-routes.ts'
s=open(p).read()
s=s.replace("""import { GooglePreviewRequestSchema, SelectSheetRequestSchema } from '@buzzer/shared';
import { Router } from 'express';""","""import { GooglePreviewRequestSchema, SelectSheetRequestSchema, XLSX_MAX_BYTES, XlsxUploadQuerySchema } from '@buzzer/shared';
import express, { Router } from 'express';""")
s=s.replace("""  router.put('/imports/:previewId/selected-sheet',""","""  // 上傳本文就是檔案內容（research R-15）：不看 Content-Type，一律讀成 Buffer，類型由檔頭判斷；超過上限為 FILE_TOO_LARGE。
  router.post('/imports/xlsx', express.raw({ limit: XLSX_MAX_BYTES, type: () => true }), async (req, res) => {
    const { fileName } = XlsxUploadQuerySchema.parse(req.query);
    const data: Buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    res.json(await service.previewXlsx(fileName, data));
  });

  router.put('/imports/:previewId/selected-sheet',""")
open(p,'w').write(s)
EOF
npx vitest run --project server tests/integration/import-xlsx-api.test.ts 2>&1 | tail -40
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  1 passed (1)
      Tests  15 passed (15)
   Start at  13:07:04
   Duration  1.32s (import 43%, tests 36%, transform 20%)
```

### 執行指令：Add previewXlsx to the web API client　2026-10-22 13:07:11

```bash
python3 - <<'EOF'
p='web/src/api/client.ts'
s=open(p).read()
s=s.replace("""  type SelectSheetRequest,
} from '@buzzer/shared';""","""  type SelectSheetRequest,
  XLSX_CONTENT_TYPE,
} from '@buzzer/shared';""")
s=s.replace("""export function selectSheet(""","""/** 上傳 .xlsx：本文直接是檔案內容，檔名放在查詢參數（research R-15）。 */
export function previewXlsx(file: File): Promise<ImportPreview> {
  return request(
    `${TEACHER}/imports/xlsx?fileName=${encodeURIComponent(file.name)}`,
    { method: 'POST', headers: { 'Content-Type': XLSX_CONTENT_TYPE }, body: file },
    ImportPreviewSchema,
  );
}

export function selectSheet(""")
open(p,'w').write(s)
EOF
grep -n "previewXlsx" web/src/api/client.ts
```

結果：
```
107:export function previewXlsx(file: File): Promise<ImportPreview> {
```

### 執行指令：Add .xlsx upload form to ImportPage and typecheck　2026-10-22 13:07:44

```bash
cat > web/src/pages/teacher/messages.ts <<'EOF'
const toMb = (bytes: number) => {
  const mb = bytes / 1024 / 1024;
  return Number.isInteger(mb) ? `${mb} MB` : `${mb.toFixed(1)} MB`;
};

/** 匯入頁自己顯示的訊息；伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const IMPORT_PAGE_MESSAGES = {
  fileTooLarge: (fileName: string, size: number, maxBytes: number) => ({
    message: `檔案太大：「${fileName}」有 ${toMb(size)}，上限是 ${toMb(maxBytes)}。`,
    hint: '請刪掉不需要的工作表或圖片後另存新檔，再重新上傳。',
  }),
  previewExpired: '預覽已過期，請重新讀取。',
  cancelled: '已取消匯入，沒有建立題目集。',
};
EOF
python3 - <<'EOF'
p='web/src/pages/teacher/ImportPage.tsx'
s=open(p).read()
start=s.index("interface SourceFormProps")
s=s[:start]
s=s.replace("""import { ApiRequestError, cancelPreview, createQuestionSet, getImportCapabilities, previewGoogle, selectSheet } from '../../api/client';""","""import { ApiRequestError, cancelPreview, createQuestionSet, getImportCapabilities, previewGoogle, previewXlsx, selectSheet } from '../../api/client';""")
s=s.replace("""import { ImportPreview } from './ImportPreview';""","""import { ImportPreview } from './ImportPreview';
import { IMPORT_PAGE_MESSAGES } from './messages';""")
s=s.replace("""type Busy = 'reading' | 'switching' | 'creating' | 'cancelling' | null;""","""type Busy = 'reading-google' | 'reading-xlsx' | 'switching' | 'creating' | 'cancelling' | null;""")
s=s.replace("""/**
 * 匯入學習單（User Story 1）：貼上 Google 試算表網址 → 預覽（可切換工作表）→ 建立題目集或取消。""","""/**
 * 匯入學習單（User Story 1、3）：貼上 Google 試算表網址或上傳 .xlsx → 預覽（可切換工作表）→ 建立題目集或取消。""")
s=s.replace("""  const [url, setUrl] = useState('');""","""  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);""")
s=s.replace("""      setSourceError({ message: '預覽已過期，請重新讀取。', hint: error.hint });""","""      setSourceError({ message: IMPORT_PAGE_MESSAGES.previewExpired, hint: error.hint });""")
s=s.replace("""  function readGoogle(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    setSourceError(null);
    void run(
      'reading',
      async () => {
        setPreview(await previewGoogle(url.trim()));
        setPreviewError(null);
      },
      (error) => setSourceError(toDisplayError(error)),
    );
  }
""","""  function read(kind: 'reading-google' | 'reading-xlsx', load: () => Promise<Preview>) {
    setNotice(null);
    setSourceError(null);
    void run(
      kind,
      async () => {
        setPreview(await load());
        setPreviewError(null);
        // 選檔欄位會隨預覽畫面一起清空，所以這裡也清掉；取消後要重新選檔。
        setFile(null);
      },
      (error) => setSourceError(toDisplayError(error)),
    );
  }

  function readGoogle(event: FormEvent) {
    event.preventDefault();
    read('reading-google', () => previewGoogle(url.trim()));
  }

  /** 選檔時先在瀏覽器檢查大小，太大就不上傳（FR-003）。 */
  function chooseFile(chosen: File | null, maxBytes: number) {
    setNotice(null);
    setSourceError(null);
    if (chosen !== null && chosen.size > maxBytes) {
      setFile(null);
      setSourceError(IMPORT_PAGE_MESSAGES.fileTooLarge(chosen.name, chosen.size, maxBytes));
      return;
    }
    setFile(chosen);
  }

  function readXlsx(event: FormEvent) {
    event.preventDefault();
    if (file === null) return;
    read('reading-xlsx', () => previewXlsx(file));
  }
""")
s=s.replace("""        setNotice('已取消匯入，沒有建立題目集。');""","""        setNotice(IMPORT_PAGE_MESSAGES.cancelled);""")
s=s.replace("""        <SourceForm capabilities={capabilities} reload={reload} url={url} setUrl={setUrl} reading={busy === 'reading'} error={sourceError} onSubmit={readGoogle} />""","""        <SourceForms
          capabilities={capabilities}
          reload={reload}
          error={sourceError}
          google={{ url, setUrl, reading: busy === 'reading-google', disabled: busy !== null, onSubmit: readGoogle }}
          xlsx={{ file, chooseFile, reading: busy === 'reading-xlsx', disabled: busy !== null, onSubmit: readXlsx }}
        />""")
s+='''interface SourceFormsProps {
  capabilities: LoadState<ImportCapabilities>;
  reload: () => void;
  error: DisplayError | null;
  google: Omit<GoogleFormProps, 'serviceAccountEmail'>;
  xlsx: Omit<XlsxFormProps, 'maxBytes' | 'primary'>;
}

/** 兩種來源。Google 停用時把 .xlsx 上傳放在最上方（User Story 3 情境 1）。 */
function SourceForms({ capabilities, reload, error, google, xlsx }: SourceFormsProps) {
  if (capabilities.status === 'loading') {
    return <p role="status">正在載入匯入設定…</p>;
  }
  if (capabilities.status === 'error') {
    return (
      <div className="space-y-4">
        <ErrorMessage error={capabilities.error} />
        <button type="button" onClick={reload} className={secondaryButton}>
          重新載入
        </button>
      </div>
    );
  }

  const { google: status, xlsx: limits } = capabilities.data;
  const xlsxForm = <XlsxForm {...xlsx} maxBytes={limits.maxBytes} primary={!status.enabled} />;
  return (
    <div className="space-y-6">
      {error === null ? null : <ErrorMessage error={error} />}
      {status.enabled ? null : xlsxForm}
      <section className="space-y-4 rounded-md border-2 border-slate-300 p-6">
        <h2 className="text-2xl font-bold">從 Google 試算表匯入</h2>
        {status.enabled ? (
          <GoogleForm {...google} serviceAccountEmail={status.serviceAccountEmail} />
        ) : (
          <Notice tone="warning">
            <p className="font-bold">{status.message}</p>
            <p className="mt-2">{status.hint}</p>
          </Notice>
        )}
      </section>
      {status.enabled ? xlsxForm : null}
    </div>
  );
}

interface GoogleFormProps {
  serviceAccountEmail: string;
  url: string;
  setUrl: (url: string) => void;
  reading: boolean;
  disabled: boolean;
  onSubmit: (event: FormEvent) => void;
}

function GoogleForm({ serviceAccountEmail, url, setUrl, reading, disabled, onSubmit }: GoogleFormProps) {
  const ids = { url: useId(), help: useId() };
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p id={ids.help}>
        請先在 Google 試算表按「共用」，把試算表共用給 <strong className="break-all select-all">{serviceAccountEmail}</strong>
        （權限設為編輯者，之後匯出答案時需要寫入），再貼上試算表的網址。
      </p>
      <div>
        <label htmlFor={ids.url} className="mb-1 block font-bold">
          Google 試算表網址
        </label>
        <input
          id={ids.url}
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          value={url}
          disabled={disabled}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://docs.google.com/spreadsheets/d/…/edit#gid=0"
          aria-describedby={ids.help}
          className={textInput}
        />
      </div>
      <button type="submit" disabled={disabled || url.trim() === ''} className={primaryButton}>
        {reading ? '讀取中…' : '讀取'}
      </button>
      {reading ? <p role="status">正在讀取試算表，最多需要 15 秒…</p> : null}
    </form>
  );
}

interface XlsxFormProps {
  maxBytes: number;
  /** Google 停用時 .xlsx 是唯一的方式，標題改為主要說法。 */
  primary: boolean;
  file: File | null;
  chooseFile: (file: File | null, maxBytes: number) => void;
  reading: boolean;
  disabled: boolean;
  onSubmit: (event: FormEvent) => void;
}

function XlsxForm({ maxBytes, primary, file, chooseFile, reading, disabled, onSubmit }: XlsxFormProps) {
  const ids = { file: useId(), help: useId() };
  return (
    <section className="space-y-4 rounded-md border-2 border-slate-300 p-6">
      <h2 className="text-2xl font-bold">{primary ? '上傳 .xlsx 檔案匯入' : '或上傳 .xlsx 檔案'}</h2>
      <form onSubmit={onSubmit} className="space-y-4">
        <p id={ids.help}>檔案最大 {maxBytes / 1024 / 1024} MB。Google 試算表可以選「檔案 → 下載 → Microsoft Excel (.xlsx)」取得 .xlsx。</p>
        <div>
          <label htmlFor={ids.file} className="mb-1 block font-bold">
            選擇 .xlsx 檔案
          </label>
          <input
            id={ids.file}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            disabled={disabled}
            onChange={(event) => chooseFile(event.target.files?.[0] ?? null, maxBytes)}
            aria-describedby={ids.help}
            className="block w-full rounded-md border-2 border-slate-700 p-2 file:mr-4 file:rounded file:border-0 file:bg-slate-200 file:px-3 file:py-1 file:font-bold"
          />
        </div>
        <button type="submit" disabled={disabled || file === null} className={primaryButton}>
          {reading ? '讀取中…' : '上傳並讀取'}
        </button>
        {reading ? <p role="status">正在讀取檔案…</p> : null}
      </form>
    </section>
  );
}
'''
open(p,'w').write(s)
EOF
npm run typecheck -w web 2>&1 | grep -E "error" | head
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Review ImportPage after edits　2026-10-22 13:07:52

```bash
sed -n 1,160p web/src/pages/teacher/ImportPage.tsx
```

結果：
```
import type { ImportCapabilities, ImportPreview as Preview } from '@buzzer/shared';
import { type FormEvent, useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { ApiRequestError, cancelPreview, createQuestionSet, getImportCapabilities, previewGoogle, previewXlsx, selectSheet } from '../../api/client';
import { type LoadState, useLoad } from '../../api/use-load';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { primaryButton, secondaryButton, textInput } from '../../components/styles';
import { ImportPreview } from './ImportPreview';
import { IMPORT_PAGE_MESSAGES } from './messages';

/** 建立成功後帶到題目集清單的導覽狀態（QuestionSetsPage 讀取並顯示成功訊息）。 */
export const CREATED_STATE_KEY = 'createdQuestionSet';

type Busy = 'reading-google' | 'reading-xlsx' | 'switching' | 'creating' | 'cancelling' | null;

/**
 * 匯入學習單（User Story 1、3）：貼上 Google 試算表網址或上傳 .xlsx → 預覽（可切換工作表）→ 建立題目集或取消。
 * 預覽過期（30 分鐘或系統重新啟動）時回到輸入畫面並說明原因（FR-016）。
 */
export function ImportPage() {
  const navigate = useNavigate();
  const { state: capabilities, reload } = useLoad(getImportCapabilities);
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [sourceError, setSourceError] = useState<DisplayError | null>(null);
  const [previewE
…（以下省略 3884 字元）
```

### 執行指令：Add .xlsx upload page tests and run web tests　2026-10-22 13:08:10

```bash
cat >> web/tests/ImportPage.test.tsx <<'EOF'

describe('ImportPage：上傳 .xlsx', () => {
  const googleDisabled: StubResponse = {
    status: 200,
    body: {
      google: { enabled: false, reason: 'NO_CREDENTIALS', message: '尚未設定 Google 服務帳號，目前無法從 Google 試算表匯入。', hint: '請依 README 的步驟設定 GOOGLE_APPLICATION_CREDENTIALS，或改用下方的 .xlsx 上傳。' },
      xlsx: { maxBytes: 5 * 1024 * 1024 },
    },
  };
  const xlsxPreview = () => t2Preview({ source: { kind: 'xlsx', fileName: '第三週 學習單.xlsx', title: '第三週 學習單' }, defaultName: '第三週 學習單 - 學習單' });

  function chooseFile(file: File) {
    fireEvent.change(screen.getByLabelText('選擇 .xlsx 檔案'), { target: { files: [file] } });
  }

  it('Google 停用時說明原因，.xlsx 上傳放在最上方且可以使用', async () => {
    stubFetch(() => googleDisabled);
    renderImportPage();
    const headings = (await screen.findAllByRole('heading', { level: 2 })).map((heading) => heading.textContent);
    expect(headings).toEqual(['上傳 .xlsx 檔案匯入', '從 Google 試算表匯入']);
    expect(screen.getByText('尚未設定 Google 服務帳號，目前無法從 Google 試算表匯入。')).toBeTruthy();
    expect((screen.getByLabelText('選擇 .xlsx 檔案') as HTMLInputElement).disabled).toBe(false);
    expect((screen.getByLabelText('選擇 .xlsx 檔案') as HTMLInputElement).accept).toContain('.xlsx');
  });

  it('Google 可用時 .xlsx 上傳放在 Google 之後', async () => {
    server(() => undefined);
    renderImportPage();
    const headings = (await screen.findAllByRole('heading', { level: 2 })).map((heading) => heading.textContent);
    expect(headings).toEqual(['從 Google 試算表匯入', '或上傳 .xlsx 檔案']);
  });

  it('選擇超過 5 MB 的檔案時直接顯示「檔案太大」，不上傳', async () => {
    const { requests } = stubFetch(() => googleDisabled);
    renderImportPage();
    await screen.findByLabelText('選擇 .xlsx 檔案');
    chooseFile(new File([new Uint8Array(5 * 1024 * 1024 + 1)], '很大的學習單.xlsx'));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('檔案太大：「很大的學習單.xlsx」有 5.0 MB，上限是 5 MB。');
    expect(alert.textContent).toContain('另存新檔');
    expect((screen.getByRole('button', { name: '上傳並讀取' }) as HTMLButtonElement).disabled).toBe(true);
    expect(requests.filter((request) => request.method === 'POST')).toEqual([]);
  });

  it('上傳 → 預覽 → 建立：檔名經過網址編碼，本文是檔案本身', async () => {
    const { requests } = stubFetch((request) => {
      if (request.path === '/api/teacher/imports/capabilities') return googleDisabled;
      if (request.method === 'POST' && request.path.startsWith('/api/teacher/imports/xlsx?')) return { status: 200, body: xlsxPreview() };
      if (request.method === 'POST' && request.path === '/api/teacher/question-sets') {
        return { status: 201, body: summarySample({ name: '第三週 學習單 - 學習單', sourceKind: 'xlsx', sourceTitle: '第三週 學習單.xlsx' }) };
      }
      return { status: 200, body: { items: [] } };
    });
    renderImportPage();
    await screen.findByLabelText('選擇 .xlsx 檔案');
    const file = new File(['PK'], '第三週 學習單.xlsx');
    chooseFile(file);
    fireEvent.click(screen.getByRole('button', { name: '上傳並讀取' }));

    expect(await screen.findByText('.xlsx 檔案「第三週 學習單.xlsx」')).toBeTruthy();
    const upload = requests.find((request) => request.path.startsWith('/api/teacher/imports/xlsx'));
    expect(upload?.path).toBe(`/api/teacher/imports/xlsx?fileName=${encodeURIComponent('第三週 學習單.xlsx')}`);
    expect(upload?.body).toBe(file);

    fireEvent.click(screen.getByRole('button', { name: '建立題目集' }));
    expect(await screen.findByText('已建立題目集「第三週 學習單 - 學習單」，共 4 題。')).toBeTruthy();
  });

  it('伺服器判斷不是 .xlsx 時顯示原因與下一步，可以重新選檔', async () => {
    stubFetch((request) => {
      if (request.path === '/api/teacher/imports/capabilities') return googleDisabled;
      return apiError(415, 'FILE_NOT_XLSX', '這是舊版 Excel 檔（.xls）或加了密碼的檔案，系統無法讀取。', '請用 Excel 開啟後選「另存新檔」，存成「Excel 活頁簿 (.xlsx)」並移除密碼，再重新上傳。');
    });
    renderImportPage();
    await screen.findByLabelText('選擇 .xlsx 檔案');
    chooseFile(new File(['old'], 'old.xls'));
    fireEvent.click(screen.getByRole('button', { name: '上傳並讀取' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('舊版 Excel 檔（.xls）');
    expect(alert.textContent).toContain('Excel 活頁簿 (.xlsx)');
    expect((screen.getByLabelText('選擇 .xlsx 檔案') as HTMLInputElement).disabled).toBe(false);
  });
});
EOF
npx vitest run --project web 2>&1 | tail -30
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  5 passed (5)
      Tests  41 passed (41)
   Start at  13:08:14
   Duration  3.55s (environment 51%, tests 28%, import 8%, setup 7%, transform 6%)

Environment  |web| jsdom was created 5 times · 4.57s total, 51% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments
```

### 執行指令：Round MB display up, mark Phase 5 done, run all checks, show remaining tasks　2026-10-22 13:08:28

```bash
python3 - <<'EOF'
p='web/src/pages/teacher/messages.ts'
s=open(p).read()
s=s.replace("""const toMb = (bytes: number) => {
  const mb = bytes / 1024 / 1024;
  return Number.isInteger(mb) ? `${mb} MB` : `${mb.toFixed(1)} MB`;
};""","""/** 以 MB 顯示；不是整數時無條件進位到小數一位，避免 5 MB 多一點的檔案顯示成「5.0 MB」。 */
const toMb = (bytes: number) => {
  const mb = bytes / 1024 / 1024;
  return Number.isInteger(mb) ? `${mb} MB` : `${(Math.ceil(mb * 10) / 10).toFixed(1)} MB`;
};""")
open(p,'w').write(s)
p='web/tests/ImportPage.test.tsx'
s=open(p).read()
s=s.replace("有 5.0 MB，上限是 5 MB。","有 5.1 MB，上限是 5 MB。")
open(p,'w').write(s)
EOF
sed -i -E 's/^- \[ \] (T0(6[7-9]|7[01]) )/- [X] \1/' specs/001-guided-notes-import/tasks.md && grep -c "^- \[X\] T0\(6[7-9]\|7[01]\)" specs/001-guided-notes-import/tasks.md && npm run typecheck 2>&1 | grep -cE "error TS"; npm test 2>&1 | grep -E "Test Files|Tests |FAIL|×" && awk '/^## Phase 6/,0' specs/001-guided-notes-import/tasks.md
```

結果：
```
5
0
 Test Files  30 passed (30)
      Tests  373 passed (373)
## Phase 6: User Story 4 - 以 {{答}} 標記指定作答格（Priority: P3）

**Goal**：學習單中有 `{{答}}` 時改以標記格為作答格，題號仍依表頭歸屬（Q8、FR-014、research R-12）

**Independent Test**：以 grid-builder 合成「T2 的作答格改成 `（1）{{答}}` 等」的網格，解析結果的題數與作答格位置與 T2 相同

### Tests for User Story 4 ⚠️

- [ ] T072 [P] [US4] 寫 `server/tests/unit/guided-notes/parser-marker.test.ts`：T2 標記版（H5、H6、H8、H9、G11、G13 填標記）與 T2 結果相同，標籤取自同一列的標籤格；標記格寫成 `（1）{{答}}` 時標籤取自標記格；標記在合併儲存格時取左上角；同一題內依列再依欄排序；第一個題號之前的標記為 `ORPHAN_MARKER`；沒有標記的題目不匯入並有 `QUESTION_WITHOUT_MARKER`；沒有表頭時即使有標記也是 `HEADER_NOT_FOUND`；沒有任何標記時使用表頭模式

### Implementation for User Story 4

- [ ] T073 [US4] 建立 `server/src/guided-notes/parser/marker.ts`，並在 `server/src/guided-notes/parser/index.ts` 中於找到表頭後偵測表頭以下是否有標記；有標記時 `layout.mode` 為 `marker`，作答格改由標記決定
- [ ] T074 [P] [US4] 在 `web/src/pages/teacher/ImportPreview.tsx` 顯示「標記模式」標籤與說明

**Checkpoint**：四個 user story 全部完成

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**：端對端測試、文件、追溯與人工驗證

- [ ] T075 [P] 寫 `e2e/import-xlsx.spec.ts`：開啟 `/teacher/import` → 上傳 `tests/fixtures/guided-notes/T2-group.xlsx` → 預覽顯示 4 題、2 題題組 → 按「建立題目集」→ 題目集清單出現該項目
- [ ] T076 ⚠️ **待大組會議決策單 2-12 同意並寫進共同需求基準 v1.0 後才執行**：刪除題目集（FR-025）：儲存庫加上 `delete(id)`（同時刪除 `.json` 與 `.source.xlsx`）、`DELETE /api/teacher/question-sets/{id}`、`web/src/components/ConfirmDialog.tsx`、題目集清單的刪除按鈕（刪除前再次確認），並在 `server/tests/integration/question-sets-api.test.ts` 加入刪除成功與 `QUESTION_SET_NOT_FOUND` 的案例；完成後把 spec 的 FR-025 移回功能需求並改標基準的正
…（以下省略 3206 字元）
```

### 執行指令：Inspect existing e2e setup and env example　2026-10-22 13:08:50

```bash
ls e2e; cat playwright.config.ts; cat e2e/*.ts | head -60; cat .env.example
```

結果：
```
smoke.spec.ts
import { defineConfig, devices } from '@playwright/test';

// 端對端測試：先清空 .e2e-data，再建置前端，以正式模式在 3100 啟動；資料放在 .e2e-data（不進版控）。
const port = 3100;
const baseURL = `http://127.0.0.1:${port}`;
const isCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: './e2e',
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  workers: 1,
  reporter: isCi ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node scripts/clean-e2e-data.mjs && npm run build && npm start',
    url: `${baseURL}/api/health`,
    reuseExistingServer: !isCi,
    timeout: 180_000,
    env: {
      DATA_DIR: '.e2e-data',
      PORT: String(port),
      HOST: '127.0.0.1',
    },
  },
});
import { expect, test } from '@playwright/test';

// 骨架的冒煙測試：單一連接埠同時提供前端與 API。001 的匯入情境在 US1 加入 e2e/import-xlsx.spec.ts。
test('首頁可以開啟，並能前往匯入頁', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('課堂搶答系統');
  await page.getByRole('link', { name: '匯入學習單' }).click();
  await expect(page).toHaveURL(/\/teacher\/import$/);
  await expect(page.getByRole('heading', { level: 1, name: '匯入學習單' })).toBeVisible();
});

test('直接開啟前端路由的網址也能顯示頁面', async ({ page }) => {
  await page.goto('/teacher/question-sets');
  await expect(page.getByRole('heading', { level: 1, name: '題目集' })).toBeVis
…（以下省略 832 字元）
```

### 執行指令：Check module type, e2e cleanup script, ignore rules　2026-10-22 13:09:01

```bash
grep -n '"type"' package.json; cat scripts/clean-e2e-data.mjs | head -20; ls .env 2>&1; git check-ignore -v .e2e-data playwright.local.config.ts 2>&1
```

結果：
```
Exit code 1
6:  "type": "module",
#!/usr/bin/env node
// 端對端測試啟動伺服器前，先清掉上一次留下的 .e2e-data，讓每次測試都從空的資料開始，結果不受執行順序影響。
// 由 playwright.config.ts 的 webServer 指令在伺服器啟動前呼叫，所以不會刪到執行中伺服器的資料。

import { rmSync } from 'node:fs';

rmSync(new URL('../.e2e-data/', import.meta.url), { recursive: true, force: true });
ls: cannot access '.env': No such file or directory
```

### 執行指令：Check gitignore for e2e data　2026-10-22 13:09:05

```bash
git check-ignore -v .e2e-data/ ; grep -n "e2e\|playwright" .gitignore
```

結果：
```
.gitignore:26:.e2e-data/	.e2e-data/
10:playwright-report/
26:.e2e-data/
```

### 執行指令：Write e2e upload spec and run e2e tests locally　2026-10-22 13:09:19

```bash
cat > e2e/import-xlsx.spec.ts <<'EOF'
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

// User Story 3 的完整流程（quickstart 情境 A 的 T2）：不需要 Google 憑證，CI 也能執行。
const T2 = fileURLToPath(new URL('../tests/fixtures/guided-notes/T2-group.xlsx', import.meta.url));

test('上傳 T2 → 預覽 4 題、2 題題組 → 建立題目集 → 題目集清單出現該項目', async ({ page }) => {
  // 名稱加上時間，重複執行（沿用已啟動的伺服器）時也不會和上一次的題目集混淆。
  const name = `E2E T2 學習單 ${Date.now()}`;

  await page.goto('/teacher/import');
  await page.getByLabel('選擇 .xlsx 檔案').setInputFiles(T2);
  await page.getByRole('button', { name: '上傳並讀取' }).click();

  await expect(page.getByRole('heading', { name: '預覽辨識結果' })).toBeVisible();
  await expect(page.getByText('.xlsx 檔案「T2-group.xlsx」')).toBeVisible();
  await expect(page.getByText(/共 4 題（單題 2 題、題組 2 題）/)).toBeVisible();
  const rows = page.getByRole('table').getByRole('row');
  await expect(rows).toHaveCount(5);
  await expect(rows.nth(1)).toContainText('（1） H5（標籤格 G5）');
  await expect(rows.nth(1)).toContainText('（2） H6（標籤格 G6）');
  await expect(rows.nth(3)).toContainText('G11');
  await expect(rows.nth(4)).toContainText('G13');

  await page.getByLabel('題目集名稱').fill(name);
  await page.getByRole('button', { name: '建立題目集' }).click();

  await expect(page).toHaveURL(/\/teacher\/question-sets$/);
  await expect(page.getByText(`已建立題目集「${name}」，共 4 題。`)).toBeVisible();
  const row = page.getByRole('row', { name: new RegExp(name) });
  await expect(row).toContainText('.xlsx「T2-group.xlsx」');
  await expect(row).toContainText('學習單');
});

test('取消預覽後回到匯入頁，不建立題目集', async ({ page }) => {
  await page.goto('/teacher/import');
  await page.getByLabel('選擇 .xlsx 檔案').setInputFiles(T2);
  await page.getByRole('button', { name: '上傳並讀取' }).click();
  await expect(page.getByRole('heading', { name: '預覽辨識結果' })).toBeVisible();
  const before = await page.request.get('/api/teacher/question-sets').then((res) => res.json());

  await page.getByRole('button', { name: '取消' }).click();
  await expect(page.getByText('已取消匯入，沒有建立題目集。')).toBeVisible();
  const after = await page.request.get('/api/teacher/question-sets').then((res) => res.json());
  expect(after.items).toHaveLength(before.items.length);
});
EOF
cat > playwright.local.config.ts <<'EOF'
import base from './playwright.config';
import { defineConfig } from '@playwright/test';
export default defineConfig({
  ...base,
  use: { ...base.use, launchOptions: { executablePath: '/opt/pw-browsers/chromium' } },
  projects: [{ name: 'chromium', use: { ...(base.projects?.[0]?.use ?? {}), launchOptions: { executablePath: '/opt/pw-browsers/chromium' } } }],
});
EOF
ls /opt/pw-browsers/ && timeout 500 npx playwright test -c playwright.local.config.ts 2>&1 | tail -30
```

結果：
```
chromium
chromium-1194
chromium_headless_shell-1194
ffmpeg-1011
    Error: locator.click: Error: strict mode violation: getByRole('link', { name: '匯入學習單' }) resolved to 2 elements:
        1) <a data-discover="true" href="/teacher/import" class="rounded px-3 py-1 font-bold text-blue-800">匯入學習單</a> aka getByRole('navigation', { name: '老師功能' }).getByRole('link', { name: '匯入學習單' })
        2) <a data-discover="true" href="/teacher/import">匯入學習單</a> aka getByRole('main').getByRole('link', { name: '匯入學習單' })

    Call log:
      - waiting for getByRole('link', { name: '匯入學習單' })


       5 |   await page.goto('/');
       6 |   await expect(page).toHaveTitle('課堂搶答系統');
    >  7 |   await page.getByRole('link', { name: '匯入學習單' }).click();
         |                                                   ^
       8 |   await expect(page).toHaveURL(/\/teacher\/import$/);
       9 |   await expect(page.getByRole('heading', { level: 1, name: '匯入學習單' })).toBeVisible();
      10 | });
        at /home/claude/software_engineering_ncu_project/e2e/smoke.spec.ts:7:51

    Error Context: test-results/smoke-首頁可以開啟，並能前往匯入頁-chromium/error-context.md

    attachment #2: trace (application/zip) ─────────────────────────────────────────────────────────
    test-results/smoke-首頁可以開啟，並能前往匯入頁-chromium/trace.zip
    Usage:

        npx playwright show-trace test-results/smoke-首頁可以開啟，並能前往匯入頁-chromium/trace.zip

    ──────────────────────────────────────────────────────────────────────────────────────────────
…（以下省略 134 字元）
```

### 執行指令：Fix smoke test link scope and rerun e2e　2026-10-22 13:09:42

```bash
sed -i "s|  await page.getByRole('link', { name: '匯入學習單' }).click();|  await page.getByRole('main').getByRole('link', { name: '匯入學習單' }).click();|" e2e/smoke.spec.ts && sed -i "s|// 骨架的冒煙測試：單一連接埠同時提供前端與 API。001 的匯入情境在 US1 加入 e2e/import-xlsx.spec.ts。|// 骨架的冒煙測試：單一連接埠同時提供前端與 API。匯入情境見 e2e/import-xlsx.spec.ts。|" e2e/smoke.spec.ts && head -8 e2e/smoke.spec.ts && timeout 500 npx playwright test -c playwright.local.config.ts 2>&1 | tail -8
```

結果：
```
import { expect, test } from '@playwright/test';

// 骨架的冒煙測試：單一連接埠同時提供前端與 API。匯入情境見 e2e/import-xlsx.spec.ts。
test('首頁可以開啟，並能前往匯入頁', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('課堂搶答系統');
  await page.getByRole('main').getByRole('link', { name: '匯入學習單' }).click();
  await expect(page).toHaveURL(/\/teacher\/import$/);

  ✓  1 [chromium] › e2e/import-xlsx.spec.ts:7:1 › 上傳 T2 → 預覽 4 題、2 題題組 → 建立題目集 → 題目集清單出現該項目 (770ms)
  ✓  2 [chromium] › e2e/import-xlsx.spec.ts:35:1 › 取消預覽後回到匯入頁，不建立題目集 (490ms)
  ✓  3 [chromium] › e2e/smoke.spec.ts:4:1 › 首頁可以開啟，並能前往匯入頁 (340ms)
  ✓  4 [chromium] › e2e/smoke.spec.ts:12:1 › 直接開啟前端路由的網址也能顯示頁面 (279ms)
  ✓  5 [chromium] › e2e/smoke.spec.ts:17:1 › 健康檢查 API 回傳 ok (20ms)

  5 passed (14.4s)
```

### 執行指令：Start server on port 3200 for screenshots　2026-10-22 13:10:04

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad && rm -rf $SP/shots-data && (DATA_DIR=$SP/shots-data PORT=3200 HOST=127.0.0.1 LOG_LEVEL=warn nohup npm start > $SP/server.log 2>&1 &) && sleep 0; for i in $(seq 1 30); do curl -sf http://127.0.0.1:3200/api/health >/dev/null && break; done; curl -s http://127.0.0.1:3200/api/health; cat $SP/server.log | head
```

結果：
```
> classroom-buzzer@0.1.0 start
> npm run start -w server
```

### 執行指令：Wait for server health and show log　2026-10-22 13:10:09

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; for i in $(seq 1 20); do curl -sf http://127.0.0.1:3200/api/health && break; python3 -c "import time; time.sleep(0.5)"; done; echo; cat $SP/server.log
```

結果：
```
{"ok":true}

> classroom-buzzer@0.1.0 start
> npm run start -w server


> @buzzer/server@0.1.0 start
> tsx src/index.ts

{"level":40,"time":1792674607727,"pid":8409,"hostname":"vm","reason":"NO_CREDENTIALS","msg":"Google 試算表匯入停用，仍可上傳 .xlsx"}
課堂搶答系統已啟動：http://127.0.0.1:3200
Google 試算表匯入：停用（NO_CREDENTIALS），仍可上傳 .xlsx
```

### 執行指令：Take screenshots of the import flow　2026-10-22 13:10:24

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; mkdir -p $SP/shots && cat > $SP/shots.cjs <<'EOF'
const { chromium } = require('/home/claude/software_engineering_ncu_project/node_modules/@playwright/test');
const FIX = '/home/claude/software_engineering_ncu_project/tests/fixtures/guided-notes/';
const OUT = process.argv[2];
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
  const base = 'http://127.0.0.1:3200';
  await page.goto(base + '/teacher/import');
  await page.getByLabel('選擇 .xlsx 檔案').waitFor();
  await page.screenshot({ path: OUT + '/1-import.png', fullPage: true });
  for (const f of ['T2-group', 'T4-large', 'T5-errors-duplicate', 'T5-errors-no-header']) {
    await page.goto(base + '/teacher/import');
    await page.getByLabel('選擇 .xlsx 檔案').setInputFiles(FIX + f + '.xlsx');
    await page.getByRole('button', { name: '上傳並讀取' }).click();
    await page.getByRole('heading', { name: '預覽辨識結果' }).waitFor();
    await page.screenshot({ path: OUT + `/2-${f}.png`, fullPage: true });
    if (f === 'T2-group') {
      await page.getByRole('button', { name: '建立題目集' }).click();
      await page.getByRole('heading', { level: 1, name: '題目集' }).waitFor();
      await page.getByRole('table').waitFor();
      await page.screenshot({ path: OUT + '/3-list.png', fullPage: true });
    }
  }
  // 太大的檔案
  await page.goto(base + '/teacher/import');
  await page.getByLabel('選擇 .xlsx 檔案').setInputFiles({ name: 'big.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.alloc(6 * 1024 * 1024) });
  await page.screenshot({ path: OUT + '/4-too-big.png', fullPage: true });
  // 不是 xlsx
  await page.getByLabel('選擇 .xlsx 檔案').setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await page.getByRole('button', { name: '上傳並讀取' }).click();
  await page.getByRole('alert').waitFor();
  await page.screenshot({ path: OUT + '/5-not-xlsx.png', fullPage: true });
  // 手機寬度
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(base + '/teacher/import');
  await page.getByLabel('選擇 .xlsx 檔案').setInputFiles(FIX + 'T2-group.xlsx');
  await page.getByRole('button', { name: '上傳並讀取' }).click();
  await page.getByRole('heading', { name: '預覽辨識結果' }).waitFor();
  await page.screenshot({ path: OUT + '/6-narrow.png', fullPage: true });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
EOF
cd /home/claude/software_engineering_ncu_project && node $SP/shots.cjs $SP/shots && ls $SP/shots
```

結果：
```
1-import.png
2-T2-group.png
2-T4-large.png
2-T5-errors-duplicate.png
2-T5-errors-no-header.png
3-list.png
4-too-big.png
5-not-xlsx.png
6-narrow.png
```

### 進度清單　2026-10-22 13:10:35

```
001 开发（门禁改为合并前勾选，先继续实作）

✓ 003 FR-023 澄清（只去掉前后空白）
✓ 001 Phase 2 基础模块（shared schema、设定、log、错误格式、.xlsx 读取）
✓ 001 Phase 3 学习单解析器（T1～T5 与预期结果一致）
✓ 001 Phase 4 服务端 + 网页端：Google 汇入、预览、题目集清单（已推送）
✓ 001 Phase 5 .xlsx 上传（服务端 + 网页端，373 个测试通过）
✓ 端对端测试：真实浏览器上传 T2 → 预览 → 建立 → 清单（5 个情境通过）
✱ 看截图检查画面（T2、T4、T5 错误、档案太大、窄屏）
○ 提交 Phase 5、导出 AI 记录、更新 PR #6 说明
```

結果：
```
Status updated.
```

### 工具：Read　2026-10-22 13:10:36

```json
{
 "file_path": "/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shots/1-import.png"
}
```

### 工具：Read　2026-10-22 13:10:37

```json
{
 "file_path": "/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shots/2-T2-group.png"
}
```

### 工具：Read　2026-10-22 13:10:41

```json
{
 "file_path": "/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shots/2-T5-errors-duplicate.png"
}
```

### 工具：Read　2026-10-22 13:10:42

```json
{
 "file_path": "/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shots/3-list.png"
}
```

### 工具：Read　2026-10-22 13:10:47

```json
{
 "file_path": "/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shots/5-not-xlsx.png"
}
```

### 工具：Read　2026-10-22 13:10:48

```json
{
 "file_path": "/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shots/6-narrow.png"
}
```

### 執行指令：Keep short table columns on one line, rebuild, retake screenshots　2026-10-22 13:10:58

```bash
python3 - <<'EOF'
p='web/src/pages/teacher/ImportPreview.tsx'
s=open(p).read()
old_head=s[s.index("        <thead>"):s.index("        </thead>")]
new_head='''        <thead>
          <tr className="border-b-2 border-slate-900">
            {['題號', '類型', '小題數', '作答格', '題目摘要'].map((heading) => (
              <th key={heading} scope="col" className="px-3 py-2 whitespace-nowrap">
                {heading}
              </th>
            ))}
          </tr>
'''
s=s.replace(old_head,new_head)
s=s.replace("""              <td className="px-3 py-2">
                <span className="font-bold">{question.number}</span>""","""              <td className="px-3 py-2 whitespace-nowrap">
                <span className="font-bold">{question.number}</span>""")
s=s.replace("""              <td className="px-3 py-2">{question.type === 'group' ? '題組' : '單題'}</td>
              <td className="px-3 py-2">{question.subQuestions.length}</td>
              <td className="px-3 py-2">
                <ul className="space-y-1">""","""              <td className="px-3 py-2 whitespace-nowrap">{question.type === 'group' ? '題組' : '單題'}</td>
              <td className="px-3 py-2">{question.subQuestions.length}</td>
              <td className="px-3 py-2 whitespace-nowrap">
                <ul className="space-y-1">""")
s=s.replace("""              <td className="px-3 py-2">{question.description.trim() === ''""","""              <td className="min-w-64 px-3 py-2">{question.description.trim() === ''""")
open(p,'w').write(s)
EOF
grep -n "whitespace-nowrap\|min-w-64" web/src/pages/teacher/ImportPreview.tsx && npx vitest run --project web 2>&1 | grep -E "Tests |FAIL" && npm run build -w web 2>&1 | tail -3 && node /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shots.cjs /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shots
```

結果：
```
150:              <th key={heading} scope="col" className="px-3 py-2 whitespace-nowrap">
159:              <td className="px-3 py-2 whitespace-nowrap">
166:              <td className="px-3 py-2 whitespace-nowrap">{question.type === 'group' ? '題組' : '單題'}</td>
168:              <td className="px-3 py-2 whitespace-nowrap">
179:              <td className="min-w-64 px-3 py-2">{question.description.trim() === '' ? <span className="text-slate-700">（沒有題目敘述）</span> : summarize(question.description)}</td>
      Tests  41 passed (41)
dist/assets/index-m69AMtqh.js   373.94 kB │ gzip: 115.66 kB

✓ built in 639ms
```

### 工具：Read　2026-10-22 13:11:12

```json
{
 "file_path": "/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shots/2-T4-large.png"
}
```

### 執行指令：Stop the server, remove local config, show status　2026-10-22 13:11:15

```bash
pkill -f "tsx src/index.ts" ; rm -f playwright.local.config.ts && git status --short
```

結果：
```
Exit code 144
```

### 執行指令：Confirm cleanup and server stopped　2026-10-22 13:11:21

```bash
ls playwright.local.config.ts 2>&1; rm -f playwright.local.config.ts; git status --short; curl -s -m 2 http://127.0.0.1:3200/api/health || echo stopped
```

結果：
```
playwright.local.config.ts
 M e2e/smoke.spec.ts
 M server/src/import/import-routes.ts
 M server/src/import/import-service.ts
 M server/src/import/messages.ts
 M shared/src/api/import.ts
 M specs/001-guided-notes-import/tasks.md
 M web/src/api/client.ts
 M web/src/pages/teacher/ImportPage.tsx
 M web/src/pages/teacher/ImportPreview.tsx
 M web/tests/ImportPage.test.tsx
?? e2e/import-xlsx.spec.ts
?? server/tests/integration/import-xlsx-api.test.ts
?? web/src/pages/teacher/messages.ts
stopped
```

### 執行指令：Run checks, commit and push Phase 5　2026-10-22 13:11:34

```bash
sed -i -E 's/^- \[ \] (T075 )/- [X] \1/' specs/001-guided-notes-import/tasks.md && npm run typecheck 2>&1 | grep -c "error TS"; npm test 2>&1 | grep -E "Test Files|Tests " && npm run check:secrets 2>&1 | tail -1 && git add -A && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(001): Phase 5 上傳 .xlsx 匯入與端對端測試

- POST /api/teacher/imports/xlsx?fileName=：express.raw 5 MB 上限，類型看檔頭；
  非 .xlsx、舊版 .xls（提示另存新檔）、損毀檔案各有說明與下一步
- ImportService.previewXlsx 與 Google 共用同一段流程，建立時保存原始檔案（FR-022）
- 匯入頁加入 .xlsx 上傳：選檔時先檢查 5 MB，Google 停用時上傳區放在最上方
- 題目表格短欄位不換行，窄螢幕改為水平捲動
- e2e/import-xlsx.spec.ts（T075）：上傳 T2 → 預覽 → 建立 → 清單；取消不建立；冒煙測試改為點首頁內容的連結
- 測試：30 個檔案 373 個測試通過；e2e 5 個情境通過

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git log --oneline -1 && git push -q origin 001-guided-notes-import 2>&1 | grep -v "moved\|new location\|NCU_project.git"; echo pushed
```

結果：
```
0
 Test Files  30 passed (30)
      Tests  373 passed (373)
已檢查 227 個檔案，沒有發現機敏資料。
4c10bbf feat(001): Phase 5 上傳 .xlsx 匯入與端對端測試
pushed
```

### 執行指令：Inspect log export tooling and previous log　2026-10-22 13:12:04

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad && ls $SP/tools $SP/*.py && sed -n 1,40p $SP/tools/export_log.py && ls docs/ai-logs/001/ && tail -30 docs/ai-logs/001/2026-10-22-claude-implement-phase2-3.md && grep -n "e2e\|playwright" .github/workflows/*.yml | head
```

結果：
```
/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/postproc.py

/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/tools:
export_log.py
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
    for m in re.finditer(r'<cited [^>]*name="([^"]+)"[^>]*>(.*?
…（以下省略 3354 字元）
```

### 執行指令：Locate previous log commit and compaction rows in transcript　2026-10-22 13:12:11

```bash
J=/root/.claude/projects/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214.jsonl; python3 -I - "$J" <<'EOF'
import json,sys
rows=[json.loads(l) for l in open(sys.argv[1],encoding='utf-8')]
print(len(rows))
for i,r in enumerate(rows):
    s=json.dumps(r,ensure_ascii=False)
    if r.get('type')=='assistant' and ('implement-phase2-3.md' in s and 'commit' in s):
        print('commit-log', i+1, r.get('timestamp','')[:19])
    if r.get('isCompactSummary'): print('compact', i+1, r.get('timestamp','')[:19])
EOF
```

結果：
```
5725
compact 2 2026-10-21T13:41:39
compact 787 2026-10-21T14:59:36
compact 1569 2026-10-22T05:29:39
compact 2611 2026-10-22T07:09:10
compact 3573 2026-10-22T10:18:04
compact 4343 2026-10-22T12:21:31
commit-log 4964 2026-10-22T12:44:16
commit-log 5026 2026-10-22T12:46:17
compact 5210 2026-10-22T12:55:32
commit-log 5725 2026-10-22T13:12:11
```

### 執行指令：Inspect transcript rows after the previous log commit　2026-10-22 13:12:16

```bash
J=/root/.claude/projects/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214.jsonl; python3 -I - "$J" <<'EOF'
import json,sys
rows=[json.loads(l) for l in open(sys.argv[1],encoding='utf-8')]
for i in range(4960,5060):
    r=rows[i]; t=r.get('type'); m=r.get('message') or {}
    c=m.get('content')
    if t not in ('user','assistant'): continue
    s=json.dumps(c,ensure_ascii=False)[:200]
    print(i+1,t,r.get('timestamp','')[:19],s)
EOF
```

結果：
```
4963 assistant 2026-10-22T12:44:12 [{"type": "thinking", "thinking": "", "signature": "CAQS5QgKEAgTGAI4AUIIdGhpbmtpbmcSDP5zt5w8C40q24mYoRoMqsBER0UuwUmZ4ZSOIjDWwPdsSYUcfl1oK4s+Ey8Z/CnEJiyD5EJG0YACj4u0jukPicgF1lhfKnEqbdv7spgqgghoASbdFfBC
4964 assistant 2026-10-22T12:44:16 [{"type": "tool_use", "id": "toolu_018Bm9SiLPskE7P56S7t8cqH", "name": "Bash", "input": {"command": "git add docs/ai-logs/001/2026-10-22-claude-implement-phase2-3.md && git -c user.name=Claude -c user.
4965 user 2026-10-22T12:44:21 [{"tool_use_id": "toolu_018Bm9SiLPskE7P56S7t8cqH", "type": "tool_result", "content": "remote:   https://github.com/asdf243/software_engineering_NCU_project.git        \n5c75d52 docs(001): 加入 Phase 2、3
4972 assistant 2026-10-22T12:44:25 [{"type": "thinking", "thinking": "", "signature": "CAQSmgsKEAgTGAI4AUIIdGhpbmtpbmcSDAz2uJCy3e9QWAQn+BoMVvN5vdWAXtmHaFrnIjBA3MZ29BJ6POVtFQFmZRmAm3GMkBqx+QUdyYZr6V1CMeybWfCKcT/r+HuEzZJpfkQqtwrEYQCaSQxm
4973 assistant 2026-10-22T12:44:26 [{"type": "tool_use", "id": "toolu_016myfopS213bn7BC8J67LAy", "name": "Bash", "input": {"command": "for p in shared server web; do npx vitest run --project $p 2>&1 | grep -E 'Test Files|Tests ' | tr -
4974 user 2026-10-22T12:44:35 [{"tool_use_id": "toolu_016myfopS213bn7BC8J67LAy", "type": "tool_result", "content": " Test Files 2 passed (2)  Tests 52 passed (52)  <- shared\n Test Files 14 passed (14)  Tests 185 passed (185)  <- 
4977 assistant 2026-10-22T12:45:01 [{"type": "tool_use", "id": "toolu_01UB13f9qDrzdxk8icPMsTYF
…（以下省略 8464 字元）
```

### 執行指令：Read postproc script and previous log header　2026-10-22 13:12:33

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; sed -n 1,200p $SP/postproc.py | head -60; head -12 /home/claude/software_engineering_ncu_project/docs/ai-logs/001/2026-10-22-claude-implement-phase2-3.md
```

結果：
```
import sys, re, pathlib
p = pathlib.Path(sys.argv[1]); note = sys.argv[2]
s = p.read_text(encoding='utf-8')
s = re.sub(r'^Picked up JAVA_TOOL_OPTIONS:.*$', 'Picked up JAVA_TOOL_OPTIONS: （雲端環境的 Java 代理設定，已省略）', s, flags=re.M)
s = s.replace('「（PEM 格式私鑰的開頭標記，為避免誤觸機敏資料掃描而改寫）」', '「（PEM 格式私鑰的開頭標記，為避免誤觸機敏資料掃描而改寫）」')
lines = s.split('\n')
idx = next(i for i,l in enumerate(lines) if l.startswith('> 本檔由'))
lines[idx+1:idx+1] = ['>', '> 說明：' + note]
p.write_text('\n'.join(lines), encoding='utf-8')
# 001 implement：Phase 2 Foundational 與 Phase 3 解析器（2026-10-22，Claude）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：依使用者 10/22 選擇的「改成合併前勾完」（憲章品質關卡 1 修訂），在組員勾選 checklist 之前先實作 001。本檔涵蓋 tasks.md 的 Phase 2（T018～T030）與 Phase 3（T031～T045）：先寫測試、確認失敗，再寫實作；每個 Phase 結束時執行 typecheck、npm test 與機敏資料檢查。中間因對話過長由系統自動摘要一次，摘要不列出。

### 執行指令：Run implement prerequisites and checklist status　2026-10-22 12:19:49

'''bash
pwsh -NoProfile -File .specify/scripts/powershell/check-prerequisites.ps1 -Json -RequireTasks -IncludeTasks && for f in specs/001-guided-notes-import/checklists/*.md; do t=$(grep -cE '^\s*- \[( |x|X)\]' $f); c=$(grep -cE '^\s*- \[(x|X)\]' $f); echo "$f total=$t checked=$c unchecked=$((t-c))"; done; grep -n "before_implement" -A8 .specify/extensions.yml | head -12
'''
```

