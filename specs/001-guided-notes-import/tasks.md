---

description: "001 Guided Notes 匯入的實作任務清單"
---

# Tasks: Guided Notes 匯入

**Input**: Design documents from `/specs/001-guided-notes-import/`

**Prerequisites**: plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**Tests**: 憲章原則六要求每個功能都有正常與邊界案例的自動測試、解析邏輯必須有單元測試，所以本清單包含測試任務。
同一個階段內，先寫測試並確認測試失敗，再寫實作。`2026-11-29 v0.7 範圍修訂`：E4-4 上傳／下載延期；原 Phase 5 的產品上傳流程已從程式移除，原始開發紀錄保留在下列 tasks，修訂後不再算本次功能。Q8 改為共同需求並以 T6 fixture 驗證。

**Organization**: 依 user story 分階段。US2（解析器）是所有匯入情境的核心，可使用離線 `.xlsx` 測試資料，排在
同為 P1 的 US1 之前；其餘依優先順序排列。

**Gate**：依憲章品質關卡 1（2026-10-22 修訂），`checklists/requirements-quality.md` 由非負責人的組員全部勾選、組員 Approve 之後，本子功能才可以合併到 main；implement 可以在勾選前開始，勾選時發現需求問題，先改文件再改程式與測試。
implement 一次只做一個 Phase，該 Phase 的測試通過後才能進入下一個（品質關卡 3）。

## Format: `[ID] [P?] [Story] Description`

- **[P]**：可以平行進行（不同檔案、不依賴尚未完成的任務）
- **[Story]**：所屬的 user story（US1～US3）
- 路徑都相對於 repo 根目錄；指令以 Windows PowerShell 為準

---

## Phase 1: Setup（專案骨架與 CI，對應路線圖 G2）

**Purpose**：建立全專案共用的 npm workspaces、TypeScript、前後端骨架、測試工具與 CI（plan「全專案共用約定」）

- [X] T001 建立根目錄 `package.json`：`"private": true`、`"type": "module"`、`workspaces: ["shared", "server", "web"]`、`engines.node: ">=22.22"`；scripts：`dev`（concurrently 同時執行 server 與 web 的 dev）、`build`（`npm run typecheck` 後 `npm run build -w web`）、`start`（`npm run start -w server`）、`test`（`vitest run`）、`test:e2e`（`playwright test`）、`typecheck`（三個套件各自 `tsc --noEmit`）、`check:secrets`（`node scripts/check-secrets.mjs`）；devDependencies：typescript `~6.0.3`、vitest `^5`、@playwright/test `^1.64`、concurrently `^10`、@types/node `^22`
- [X] T002 建立 `tsconfig.base.json`：`strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`、`verbatimModuleSyntax`、`erasableSyntaxOnly`、`module: "ESNext"`、`moduleResolution: "bundler"`、`target: "ES2023"`、`skipLibCheck`、`noEmit`（research R-01）
- [X] T003 [P] 建立 `shared/package.json`（名稱 `@buzzer/shared`，`exports: { ".": "./src/index.ts" }`，dependencies：zod `^4`）、`shared/tsconfig.json`（繼承 base）、`shared/src/index.ts`
- [X] T004 [P] 建立 `server/package.json`（名稱 `@buzzer/server`；dependencies：@buzzer/shared、express `^5.3`、socket.io `^4.8`、@googleapis/sheets `^18`、google-auth-library `^11`、exceljs `4.4.0`、zod `^4`、pino `^10`、tsx `^4`；devDependencies：@types/express `^5`、supertest `^7`、@types/supertest；scripts：`dev` 為 `tsx watch src/index.ts`、`start` 為 `tsx src/index.ts`）與 `server/tsconfig.json`
- [X] T005 [P] 建立 `web/package.json`（名稱 `@buzzer/web`；dependencies：@buzzer/shared、react `^19.3`、react-dom `^19.3`、react-router `^8`；devDependencies：vite `^8`、@vitejs/plugin-react `^6`、tailwindcss `^4.3`、@tailwindcss/vite `^4.3`、@types/react、@types/react-dom、@testing-library/react `^16`、jsdom；scripts：`dev`、`build`）、`web/tsconfig.json`、`web/index.html`（`lang="zh-Hant-TW"`，標題「課堂搶答系統」）
- [X] T006 [P] 建立 `web/vite.config.ts`：React 與 Tailwind 外掛；開發伺服器 5173，把 `/api` 與 `/socket.io`（`ws: true`）代理到 `http://127.0.0.1:3000`（research R-19）
- [X] T007 [P] 建立 `web/src/main.tsx`、`web/src/App.tsx`（React Router：`/` 首頁連結、`/teacher/import`、`/teacher/question-sets` 先放佔位頁）、`web/src/styles.css`（`@import "tailwindcss"`，基本字級 18px 以上、高對比配色，憲章原則八）
- [X] T008 [P] 建立 `vitest.config.ts`：`projects` 包含 shared、server（node 環境）、web（jsdom 環境，setup 檔 `web/tests/setup.ts`）
- [X] T009 [P] 建立 `playwright.config.ts`：只用 Chromium；測試目錄 `e2e/`；`webServer` 執行 `npm run build` 後 `npm start`，`env` 設定 `DATA_DIR=.e2e-data`、`PORT=3100`，以 `http://127.0.0.1:3100/api/health` 判斷啟動完成
- [X] T010 [P] 建立 `.env.example`：`PORT=3000`、`HOST=127.0.0.1`、`DATA_DIR=data`、`LOG_LEVEL=info`、`GOOGLE_APPLICATION_CREDENTIALS=`（留空，註解說明金鑰檔放在 repo 以外並舉 `C:\Users\<你>\.secrets\buzzer-sa.json` 為例）、`GN_NUMBER_KEYWORDS=題號`、`GN_QUESTION_KEYWORDS=題目`、`GN_ANSWER_KEYWORDS=作答`，每項附繁體中文註解；不得含任何真實值
- [X] T011 [P] 建立 `scripts/check-secrets.mjs`：以 `git ls-files --cached --others --exclude-standard` 取得檔案，略過二進位檔與 `node_modules`，搜尋 `-----BEGIN [A-Z ]*PRIVATE KEY-----`、`"private_key"\s*:\s*"-----BEGIN`、`ghp_[A-Za-z0-9]{36}`、`github_pat_[A-Za-z0-9_]{22,}`、`sk-ant-[A-Za-z0-9_-]{20,}`、`AIza[0-9A-Za-z_-]{35}`（樣式要求後面接著真正的金鑰字元，避免 AI 對話紀錄中出現的檢查指令本身被誤判）；找到就印出檔名、行號與樣式名稱（不印出內容）並以代碼 1 結束，否則印出「沒有發現機敏資料」（research R-21）
- [X] T012 [P] 建立 `.github/workflows/ci.yml`：在 `pull_request` 與推送到 `main` 時執行；`actions/setup-node` Node 22 並啟用 npm 快取；`npm ci` → `npm run check:secrets` → `npm run typecheck` → `npm test` → `npm run build` → `npx playwright install --with-deps chromium` → `npm run test:e2e`；不設定任何 Google 憑證（research R-20）
- [X] T013 檢查並更新 `.gitignore`：確認已排除 `node_modules/`、`dist/`（含 `web/dist/`）、`coverage/`、`test-results/`、`playwright-report/`、`.env`、金鑰檔、`data/`、`plantuml*.jar`，新增 `.e2e-data/`；確認沒有排除 `specs/`、`diagrams/`、`tests/fixtures/`
- [X] T014 [P] 建立 `shared/src/realtime.ts`：空的 `ServerToClientEvents`、`ClientToServerEvents` 介面，註解說明 002 起加入事件（research R-05）
- [X] T015 建立伺服器骨架：`server/src/app.ts`（`createApp(deps)` 組裝 Express、JSON 本文上限 100 KB、`GET /api/health` 回傳 `{ ok: true }`、未知的 `/api` 路徑回傳 `NOT_FOUND` 錯誤格式）、`server/src/http/static-web.ts`（`web/dist` 存在時提供靜態檔，非 `/api`、`/socket.io` 的路徑回傳 `index.html`）、`server/src/realtime/socket.ts`（以 shared 的事件型別建立 Socket.IO 伺服器，連線與斷線只寫 log）、`server/src/index.ts`（讀設定、組裝、在 `HOST:PORT` 啟動並印出網址）
- [X] T016 寫 `server/tests/integration/app.test.ts`：`/api/health` 回傳 200；未知 `/api/xxx` 回傳 404 與 `{ error: { code: "NOT_FOUND" } }`；有 `web/dist` 時 `/teacher/import` 回傳 `index.html`
- [X] T017 執行 `npm install`、`npm run typecheck`、`npm test`、`npm run dev`，確認 <http://localhost:5173> 顯示首頁、`/api/health` 經代理可以存取；提交 `package-lock.json`

**Checkpoint**：骨架完成，CI 在 PR 上綠燈（G2）

**Phase 1 實作備註（2026-10-22）**：

- jsdom 使用 29 版：30 版要求 Node 22.22.2 以上，比專案下限 22.22 高（research R-18）。
- 另加兩個冒煙測試，確認測試工具本身可用：`web/tests/app.test.tsx`（jsdom 與路由）、`e2e/smoke.spec.ts`（單一連接埠提供前端與 API；Playwright 沒有任何測試時會以失敗結束，CI 需要至少一個情境）。
- 根目錄另有 `tsconfig.json`，讓 `vitest.config.ts`、`playwright.config.ts`、`e2e/` 也納入 `npm run typecheck`。
- `.gitignore` 的 `data/` 改為 `/data/`，只排除根目錄的資料夾。
- 交叉審查後的修正（2026-10-22）：
  - 根目錄 `package.json` 加上 `overrides`，把 exceljs 帶進來的 uuid 升到 11.1.1，`npm audit --omit=dev` 為 0 個弱點（GHSA-w5hq-g745-h8pq）。
  - `check-secrets.mjs` 的 private_key 樣式改成值必須是 PEM 私鑰，測試用的假金鑰檔不會被誤判。
  - e2e 啟動伺服器前先執行 `scripts/clean-e2e-data.mjs` 清空 `.e2e-data`，本機重跑結果不受上一次留下的資料影響。
  - 有副檔名但找不到的檔案回傳 404，不再回傳 index.html。

---

## Phase 2: Foundational（共用型別、儲存格網格、xlsx 來源）

**Purpose**：所有 user story 都需要的型別、設定、錯誤處理，以及讓自動測試能讀測試資料的 xlsx 來源

**⚠️ CRITICAL**：這個階段完成前，不能開始任何 user story

- [X] T018 [P] 建立 `shared/src/cell-ref.ts`：`CellRef` schema（`sheet` 非空字串；`row`、`column` 為正整數；`a1` 由 `column`、`row` 產生，例如 `G5`）、`cellRef(sheet, row, column)`、`columnToLetters`、`lettersToColumn`、`parseA1`；並寫 `shared/tests/unit/cell-ref.test.ts`（1→A、26→Z、27→AA、702→ZZ、703→AAA，以及往返轉換）
- [X] T019 [P] 建立 `shared/src/guided-notes.ts`：依 data-model.md 定義 `CellValue`、`HeaderLayout`（`mode: 'header' | 'marker'`、`questionColumn: number | null`、`answerColumnEnd ≥ answerColumn`）、`QuestionType`（`'single' | 'group'`）、`SubQuestion`（`order` 從 1 起算、`label: string | null`、`labelNumber: number | null`、`labelCell: CellRef | null`（有標籤時必填）、`description: string | null`）、`Question`（`number` 正整數、`subQuestions` 至少一個）、`IssueCode`（data-model 表格的 11 種）、`ParseIssue`（`severity: 'error' | 'warning'`）、`ParseStats`、`ParseResult`（以 `ok` 區分成功與失敗）的 zod schema 與型別
- [X] T020 [P] 建立 `shared/src/question-set.ts`：`SourceInfo`（`kind: 'google'` 含 `spreadsheetId`、`spreadsheetTitle`、`sheetName`、`sheetId`；`kind: 'xlsx'` 含 `fileName`、`sheetName`、`storedFile`）、`QuestionSet`（`schemaVersion: 1`；`name` 去除前後空白後 1～100 字；`questions` 至少一題且題號不可重複；每個 `answerCell.sheet` 等於 `source.sheetName`）、`QuestionSetSummary`（`id`、`name`、`importedAt`、`sourceKind`、`sourceTitle`、`sheetName`、`questionCount`、`groupCount`）
- [X] T021 [P] 建立 `shared/src/api/errors.ts`（contracts/teacher-api.md 錯誤代碼表的全部代碼，以及 `{ error: { code, message, hint?, details? } }` schema）與 `shared/src/api/import.ts`（`ImportCapabilities`、`GooglePreviewRequest`、`SelectSheetRequest`、`CreateQuestionSetRequest`（`name` 可省略，提供時去除前後空白後 1～100 字）、`ImportPreview`）；從 `shared/src/index.ts` 匯出
- [X] T022 建立 `server/src/config.ts`：以 repo 根目錄為基準（由 `import.meta.url` 往上兩層）讀取 `.env`（存在時呼叫 `process.loadEnvFile`），解析 `PORT`、`HOST`、`DATA_DIR`、`LOG_LEVEL`、`GOOGLE_APPLICATION_CREDENTIALS`、`GN_*_KEYWORDS`（逗號分隔、去除空白、空值用預設），相對路徑一律以 repo 根目錄解析（research R-16）；並寫 `server/tests/unit/config.test.ts`
- [X] T023 [P] 建立 `server/src/logger.ts`：pino，`redact` 遮蔽 `*.private_key`、`*.client_secret`、`credentials`、`req.headers.authorization`、`req.headers.cookie`；並寫 `server/tests/unit/logger.test.ts` 驗證遮蔽（research R-17）
- [X] T024 [P] 建立 `server/src/http/api-error.ts`（`ApiError` 類別：code、HTTP 狀態、message、hint、details）、`server/src/http/error-handler.ts`（`ApiError` 轉成錯誤格式；zod 錯誤轉 `VALIDATION_ERROR`；本文過大轉 `FILE_TOO_LARGE`；其他轉 `INTERNAL_ERROR`，細節只寫 log）、`server/src/http/request-log.ts`（只記方法、路徑、狀態碼、耗時）
- [X] T025 建立 `server/src/guided-notes/cell-grid.ts`：`CellGrid`（`sheetName`、`lastRow`、`lastColumn`、`merges`、`value(row, column)`、`topLeft(row, column)`、`mergeAt(row, column)`；座標從 1 起算、超出範圍回傳 `null`；重疊的合併範圍以先出現的為準並記 log）；並寫 `server/tests/unit/guided-notes/cell-grid.test.ts`
- [X] T026 [P] 建立 `server/tests/helpers/grid-builder.ts`：以「每列一個陣列」加上 A1 合併範圍字串（例如 `"B5:B6"`）建立 `CellGrid`，自動把合併範圍內非左上角的格子設為 `null`，供解析器測試合成各種版型
- [X] T027 建立 `server/src/guided-notes/source.ts`：`GuidedNotesSource`（`readWorkbook(): Promise<WorkbookSnapshot>`）、`WorkbookSnapshot`、`SheetSnapshot`（`name`、`sheetId: number | null`、`hidden`、`grid`）、`SourceError`（`kind`：`not-accessible`、`timeout`、`unavailable`、`not-xlsx`、`unreadable`）（contracts/guided-notes-source.md）
- [X] T028 寫 `server/tests/unit/guided-notes/xlsx-source.test.ts`：讀 `tests/fixtures/guided-notes/T2-group.xlsx`，B5 為數值 1、B6 為 `null`（合併範圍內非左上角）、合併範圍含 B5:B6 與 G11:H11、`lastRow` 為 13 而不是 1000、工作表名稱「學習單」；PNG 檔頭 → `not-xlsx`；OLE 檔頭（舊版 .xls）→ `not-xlsx` 並標示為舊版格式；ZIP 檔頭但內容損毀 → `unreadable`
- [X] T029 建立 `server/src/guided-notes/xlsx-source.ts`：檢查檔頭（ZIP `PK\x03\x04`、OLE `D0 CF 11 E0`）、以 exceljs 讀入記憶體中的檔案，依 contracts/guided-notes-source.md 的 8 條規則轉成網格（非左上角為 `null`、豐富文字串接、公式取結果、超連結取文字、日期轉序列數值、空字串為 `null`、`lastRow` 由有值的格子計算、`worksheet.state` 為 hidden 時標示隱藏）；標題為檔名去掉副檔名
- [X] T030 [P] 建立 `tests/fixtures/guided-notes/expected.json`：把 `tests/fixtures/guided-notes/README.md`「預期解析結果」的 T1～T6 寫成機器可讀格式（每份：表頭列、題號欄、作答範圍、每題的題號、類型、作答格 A1、標籤與標籤格 A1；T5 的錯誤代碼與相關儲存格），並在 README 加一段說明兩組都以此檔做自動比對

**Checkpoint**：共用型別、設定與 fixture reader 就緒，可以開始 user story

---

## Phase 3: User Story 2 - 版型不同的學習單也能正確辨識（Priority: P1）🎯 核心

**Goal**：完成純函式解析器，依表頭定位並逐列辨識單題、題組與空白列，所有規則都不寫死位置（Q1～Q7、Q9、Q10）

**Independent Test**：`npm test` 中 T1～T6 經離線 fixture reader 與解析器的結果，與 `expected.json` 完全相同（不需要網路與憑證）

### Tests for User Story 2 ⚠️

> 先寫測試並確認失敗，再寫實作

- [X] T031 [P] [US2] 寫 `server/tests/unit/guided-notes/question-number.test.ts`：接受 `1`、`1.0`、`"1"`、`"1."`、`"１"`、`"５．"`、`"Q1"`、`"q1"`、`"第1題"`、`" 第 1 題 "`；拒絕 `1.5`、`0`、`-1`、`"說明"`、`""`、`null`、`true`（FR-010）
- [X] T032 [P] [US2] 寫 `server/tests/unit/guided-notes/text.test.ts`：NFKC 加去除空白（含全形空白）；標籤 `（1）`、`(2)`、`（ 3 ）` 擷取原寫法與數字；`（1）已填` 有額外內容；`{{答}}` 偵測（FR-013、research R-11）
- [X] T033 [P] [US2] 寫 `server/tests/unit/guided-notes/parser-header.test.ts`：contracts/parser.md 的 Q1、Q2 案例（表頭在第 2、4 列；第 21 列找不到；含空白的關鍵字；自訂關鍵字「答案」；「請依題號作答」單一格不算表頭；表頭格合併取左上角；「作答」表頭 G4:H4 合併 → 作答範圍 G:H、沒有合併 → 只有一欄；沒有題目欄可匯入並有 `NO_QUESTION_COLUMN`）
- [X] T034 [P] [US2] 寫 `server/tests/unit/guided-notes/parser-scan.test.ts`：Q3、Q5、Q6、Q7 與 FR-019 的案例（題號格合併的題組、標籤格 G5「（1）」與右邊空白的作答格 H5、作答範圍只有一欄時作答格就是標籤格、標籤格右邊已有內容時取該格、單題的 G:H 合併作答格沒有標籤、無空白列、整列合併的空白列、兩列高單題、作答格跨兩列但題號格沒有合併只算一個作答格、同一作答格不重複、第一題之前的說明列產生 `ORPHAN_ROW`、無法辨識的題號略過該列與其後的小題列並產生 `UNRECOGNIZED_NUMBER`）
- [X] T035 [P] [US2] 寫 `server/tests/unit/guided-notes/parser-checks.test.ts`：題號重複（每個重複題號一則錯誤並列出所有題號格）、表頭以下全空為 `NO_QUESTIONS`、題號 1、2、4 的 `NUMBER_GAP` 列出 3、作答格已有內容的 `ANSWER_HAS_CONTENT`（作答格就是標籤格時只看標籤以外的內容）、`EMPTY_DESCRIPTION`、統計數字（FR-017、FR-018）
- [X] T036 [P] [US2] 寫 `server/tests/integration/guided-notes-fixtures.test.ts`：以 `XlsxSource` 讀 T1～T6 並解析，與 `tests/fixtures/guided-notes/expected.json` 逐項比對（SC-001、SC-002）
- [X] T037 [P] [US2] 寫 `server/tests/unit/guided-notes/parser-performance.test.ts`：以 grid-builder 產生 100 題（含 20 題三個小題的題組）的網格，解析時間小於 1 秒（SC-003）

### Implementation for User Story 2

- [X] T038 [P] [US2] 建立 `server/src/guided-notes/parser/options.ts`：`ParseOptions` 預設值（`numberKeywords: ["題號"]`、`questionKeywords: ["題目"]`、`answerKeywords: ["作答"]`、`headerScanRows: 20`、`marker: "{{答}}"`）與合併部分設定的函式
- [X] T039 [P] [US2] 建立 `server/src/guided-notes/parser/text.ts`：`normalizeForMatch`（NFKC 並去除所有空白）、`extractLabel`（回傳原寫法、數字與其餘文字）、`containsMarker`
- [X] T040 [P] [US2] 建立 `server/src/guided-notes/parser/question-number.ts`：`normalizeQuestionNumber`（數值須為正整數；文字正規化後符合 `^\d+$`、`^\d+[.、]$`、`^[Qq]\d+$`、`^第\d+題$`；結果須大於 0）
- [X] T041 [P] [US2] 建立 `server/src/guided-notes/parser/messages.ts`：每種 `IssueCode` 的繁體中文 `message` 與下一步說明（例如找不到表頭時列出需要的關鍵字；題號重複時列出儲存格），文字集中在此檔
- [X] T042 [US2] 建立 `server/src/guided-notes/parser/header.ts`：`detectHeader`（第 1 列到 `min(headerScanRows, lastRow)`；依題號、作答、題目的順序比對，三欄必須不同；合併的表頭格取左上角的欄；「作答」表頭格的合併範圍定出 `answerColumnEnd`；題號與作答都找到才算表頭）
- [X] T043 [US2] 建立 `server/src/guided-notes/parser/scan.ts`：表頭模式的逐列掃描（research R-10 第 3 步：新題目、小題、空白列、兩列高單題、作答格不重複、標籤格與作答格、FR-019 略過狀態、`ORPHAN_ROW`），題目敘述取題號列的題目欄、小題敘述取各列的題目欄
- [X] T044 [US2] 建立 `server/src/guided-notes/parser/checks.ts`：題號重複與 0 題的錯誤、`NUMBER_GAP`（只檢查最小到最大題號之間）、`ANSWER_HAS_CONTENT`、`EMPTY_DESCRIPTION`、`NO_QUESTION_COLUMN`、`ParseStats`
- [X] T045 [US2] 建立 `server/src/guided-notes/parser/index.ts`：`parseGuidedNotes(grid, options)` 依序執行找表頭 → 偵測標記 → 掃描 → 檢查，由小題數決定題型（一個為 `single`，兩個以上為 `group`），並匯出 `detectHeader`、`normalizeQuestionNumber`；執行 `npm test` 確認 T031～T037 全部通過

**Checkpoint（v0.7 更新）**：解析器完成，T1～T6 結果與預期完全相同

---

## Phase 4: User Story 1 - 從 Google 試算表匯入並確認題目集（Priority: P1）

**Goal**：老師貼上 Google 試算表網址 → 預覽（可切換工作表）→ 建立題目集或取消；題目集保存並列在清單（R2、FR-001、FR-002、FR-005、FR-006、FR-016、FR-017、FR-020～FR-023）

**Independent Test**：整合測試以假的 Google 用戶端回傳 T2 資料，走完預覽、切換、建立、清單；人工以 quickstart 情境 E 驗證真實試算表

### Tests for User Story 1 ⚠️

- [X] T046 [P] [US1] 寫 `server/tests/unit/guided-notes/google-sheets-url.test.ts`：contracts/guided-notes-source.md 網址表的每一列
- [X] T047 [P] [US1] 建立 `tests/fixtures/google-sheets/T2-group.sheets.json`：依 Sheets API v4 `spreadsheets.get` 回應格式（`properties.title`、`sheets[].properties`、`merges` 為從 0 起算且結束不含的 `GridRange`、`data[].rowData[].values[].effectiveValue`），內容與 `T2-group.xlsx` 相同
- [X] T048 [P] [US1] 寫 `server/tests/unit/guided-notes/google-sheets-source.test.ts`：以假的 sheets 用戶端回傳 T2 資料，轉出的網格可供共用解析器使用，且與 `XlsxSource` 讀 `T2-group.xlsx` fixture 的結果一致；請求帶有 `includeGridData` 與 fields 遮罩；403 與 404 → `not-accessible`、逾時 → `timeout`、其他 → `unavailable`
- [X] T049 [P] [US1] 寫 `server/tests/unit/guided-notes/google-auth.test.ts`：沒設定環境變數 → `NO_CREDENTIALS`；檔案不存在 → `CREDENTIALS_FILE_MISSING`；不是服務帳號金鑰 → `CREDENTIALS_INVALID`；正常時只取出 `client_email`，回傳的物件與 log 都不含 `private_key`（以暫存目錄中的假金鑰檔測試，假金鑰不得是真實金鑰）
- [X] T050 [P] [US1] 寫 `server/tests/unit/import/preview-store.test.ts`：以注入的 clock 驗證 30 分鐘到期、最多 20 份時移除最舊的、移除後取不到
- [X] T051 [P] [US1] 寫 `server/tests/unit/question-sets/json-file-question-set-repository.test.ts`：使用暫存目錄；儲存後可列出（依匯入時間由新到舊）與取得；寫入經由 `.tmp` 再改名；損毀的 JSON 檔被略過並記 log，清單其他項目正常
- [X] T052 [US1] 寫 `server/tests/integration/import-google-api.test.ts`（supertest，Google 以假物件取代）：capabilities 啟用與停用兩種；T2 預覽成功（4 題、預設工作表「學習單」、網址帶 gid 時預選該工作表）；`INVALID_URL`；`GOOGLE_DISABLED`；`SPREADSHEET_NOT_ACCESSIBLE` 的 `details` 含服務帳號 email；`GOOGLE_TIMEOUT`；切換工作表不再呼叫 Google；`SHEET_NOT_FOUND`；取消回傳 204 且重複取消也是 204；建立回傳 201 並出現在清單；同一預覽第二次建立為 `PREVIEW_NOT_FOUND`；解析失敗的預覽建立時為 `PREVIEW_HAS_ERRORS`；同名題目集的預設名稱加上匯入時間；所有回應都不含 `private_key`
- [X] T053 [P] [US1] 寫 `server/tests/integration/question-sets-api.test.ts`：清單、取得完整內容、不存在時 `QUESTION_SET_NOT_FOUND`

### Implementation for User Story 1

- [X] T054 [P] [US1] 建立 `server/src/guided-notes/google-sheets-url.ts`：`parseSpreadsheetUrl`（接受 `/spreadsheets/d/<ID>` 與 `/spreadsheets/u/<n>/d/<ID>`；ID 只允許英數、`-`、`_`；從 `#gid=` 或 `?gid=` 取工作表代碼）
- [X] T055 [P] [US1] 建立 `server/src/guided-notes/google-auth.ts`：依 `GOOGLE_APPLICATION_CREDENTIALS` 判斷 Google 匯入狀態、只讀取金鑰檔的 `client_email`、以 `spreadsheets.readonly` 權限建立 `GoogleAuth` 與 sheets 用戶端；任何情況都不記錄或回傳金鑰內容（FR-005、FR-006）
- [X] T056 [US1] 建立 `server/src/guided-notes/google-sheets-source.ts`：一次呼叫 `spreadsheets.get`（`includeGridData: true`、research R-08 的 fields 遮罩、15 秒逾時），依 `data[].startRow`、`startColumn` 位移轉成網格，`GridRange` 轉成從 1 起算且包含結束位置，`effectiveValue` 對應數值、文字、布林，`errorValue` 改用 `formattedValue`；錯誤轉成 `SourceError`
- [X] T057 [P] [US1] 建立 `server/src/import/preview-store.ts`：目前只保存 Google 試算表快照、選定工作表、解析結果與匯入時間；E4-4 延期，不保留上傳檔案
- [X] T058 [P] [US1] 建立 `server/src/question-sets/question-set-repository.ts`（介面：`save(set)`、`list()`、`get(id)`）與 JSON 檔案儲存庫；新建立的題目集只保存 JSON。舊 `.xlsx` source schema 僅供相容既有資料
- [X] T059 [US1] 建立 `server/src/import/import-service.ts` 與 `server/src/import/messages.ts`：`previewGoogle(url)`（解析網址 → 讀活頁簿 → 每個工作表 `detectHeader` → 選預設工作表：gid 優先、否則第一個有表頭的、否則第一個 → 解析 → 存入暫存）、`selectSheet(previewId, sheetName)`、`createQuestionSet(previewId, name?)`（解析失敗時拒絕；預設名稱「來源名稱 - 工作表名稱」，與既有題目集同名時附加台北時間「（YYYY-MM-DD HH:mm）」；建立後移除預覽）、`cancel(previewId)`；時間與編號由注入的 clock 與 `crypto.randomUUID()` 取得；錯誤訊息與下一步說明集中在 messages.ts
- [X] T060 [US1] 建立 `server/src/import/import-routes.ts` 與 `server/src/question-sets/question-set-routes.ts`：依 contracts/teacher-api.md 實作 `GET /api/teacher/imports/capabilities`、`POST /api/teacher/imports/google`、`PUT /api/teacher/imports/{previewId}/selected-sheet`、`DELETE /api/teacher/imports/{previewId}`、`POST /api/teacher/question-sets`、`GET /api/teacher/question-sets`、`GET /api/teacher/question-sets/{id}`，請求以 shared 的 zod schema 驗證；在 `server/src/app.ts` 與 `server/src/index.ts` 組裝，啟動時在終端機顯示 Google 匯入是否啟用與服務帳號 email
- [X] T061 [P] [US1] 建立 `web/src/api/client.ts`：型別化的 fetch 包裝，解析錯誤格式為 `{ code, message, hint }`；網路中斷時顯示「無法連線到系統，請確認系統仍在執行」
- [X] T062 [P] [US1] 建立 `web/src/components/Layout.tsx`（老師端導覽：匯入、題目集）與 `web/src/components/ErrorMessage.tsx`（顯示 message 與 hint，紅色高對比）
- [X] T063 [US1] 建立 `web/src/pages/teacher/ImportPreview.tsx`：工作表選單（標示找得到表頭的工作表）、來源與表頭位置、總題數與單題／題組數、題目表格（題號、類型、小題數、每個小題的作答格 A1、標籤與標籤格 A1、題目摘要前 50 字）、警告清單、錯誤清單、FR-020 的提示文字、題目集名稱欄位（預填建議名稱）、「建立題目集」（解析失敗時停用）與「取消」按鈕；`mode` 為 `marker` 時先保留顯示位置
- [X] T064 [US1] 建立 `web/src/pages/teacher/ImportPage.tsx`：載入 capabilities；Google 可用時顯示網址輸入與服務帳號 email（提醒先共享給它）；不可用時顯示原因與設定方式；讀取中顯示進度；取得預覽後顯示 ImportPreview；建立成功後導向題目集清單並顯示成功訊息；預覽過期時顯示「預覽已過期，請重新讀取」
- [X] T065 [US1] 建立 `web/src/pages/teacher/QuestionSetsPage.tsx`：清單欄位為名稱、題數、題組數、來源、工作表、匯入時間（台北時間）；沒有題目集時顯示前往匯入的連結
- [X] T066 [P] [US1] 寫 `web/tests/ImportPreview.test.tsx`：顯示統計數字與警告；解析失敗時「建立題目集」停用並顯示錯誤；題目摘要截到 50 字

**Checkpoint**：Google 匯入流程完成（自動測試以假物件驗證；真實試算表待服務帳號建立後依 quickstart 情境 E 驗證）

---

## Phase 5（歷史任務）：E4-4 .xlsx 上傳／下載（v0.7 延期，產品流程已移除）

**v0.7 修訂**：以下 T067～T071 為原始開發任務；E4-4 延期後，老師端上傳介面、API 與原始檔保存已移除，保留 XlsxSource 僅供離線 parser fixtures。

**目前驗收**：匯入頁不出現檔案上傳控制項，`POST /api/teacher/imports/xlsx` 不存在；`.xlsx` fixture 由 parser 測試讀取。

### Historical tests for deferred E4-4

- [X] T067 [DEFERRED] v0.7 延期處理：移除原 `import-xlsx-api.test.ts` 上傳流程驗收；改以同名測試檔確認該 API 回傳 404。
- [X] T068 [P] [DEFERRED] 更新 `web/tests/ImportPage.test.tsx`：Google 停用時只顯示設定方式，移除 `.xlsx` 上傳 UI 測試。

### Historical implementation replaced by v0.7 scope update

- [X] T069 [DEFERRED] v0.7 延期處理：從 `ImportService` 移除 `previewXlsx` 與原始檔保存；保留 `XlsxSource` 作測試 fixture reader。
- [X] T070 [DEFERRED] v0.7 延期處理：從 `import-routes.ts` 移除 `.xlsx` 上傳路由。
- [X] T071 [DEFERRED] v0.7 延期處理：從 `ImportPage.tsx` 移除上傳控制項；無 Google 憑證時顯示設定指引。

**Checkpoint（v0.7 更新）**：E4-4 延期；Google 匯入依 `docs/manual-tests/001-guided-notes-import.md` 驗證

---

## Phase 6: User Story 3 - 以 {{答}} 標記指定作答格（Priority: P2）

**Goal**：學習單中有 `{{答}}` 時改以標記格為作答格，題號仍依表頭歸屬（Q8、FR-014、research R-12）

**Independent Test**：以 grid-builder 合成「T2 的作答格改成 `（1）{{答}}` 等」的網格，解析結果的題數與作答格位置與 T2 相同

### Tests for User Story 3 ⚠️

- [X] T072 [P] [US3] 寫 `server/tests/unit/guided-notes/parser-marker.test.ts`：T2 標記版（H5、H6、H8、H9、G11、G13 填標記）與 T2 結果相同，標籤取自同一列的標籤格；標記格寫成 `（1）{{答}}` 時標籤取自標記格；標記在合併儲存格時取左上角；同一題內依列再依欄排序；第一個題號之前的標記為 `ORPHAN_MARKER`；沒有標記的題目不匯入並有 `QUESTION_WITHOUT_MARKER`；沒有表頭時即使有標記也是 `HEADER_NOT_FOUND`；沒有任何標記時使用表頭模式

### Implementation for User Story 3

- [X] T073 [US3] 建立 `server/src/guided-notes/parser/marker.ts`，並在 `server/src/guided-notes/parser/index.ts` 中於找到表頭後偵測表頭以下是否有標記；有標記時 `layout.mode` 為 `marker`，作答格改由標記決定
- [X] T074 [P] [US3] 在 `web/src/pages/teacher/ImportPreview.tsx` 顯示「標記模式」標籤與說明

**Checkpoint**：三個 user story 全部完成；v0.7 後須完成 T6 與圖表重驗

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**：端對端測試、文件、追溯與人工驗證

- [X] T075 [P] 寫 `e2e/import-scope.spec.ts`：確認匯入頁提供 Google 試算表網址欄且沒有 `.xlsx` 上傳控制項。
- [ ] T076 ⚠️ **待大組會議決策單 2-12 同意並寫進共同需求基準 v1.0 後才執行**：刪除題目集（FR-025）：儲存庫加上 `delete(id)`（刪除 `.json`）、`DELETE /api/teacher/question-sets/{id}`、`web/src/components/ConfirmDialog.tsx`、題目集清單的刪除按鈕（刪除前再次確認），並在 `server/tests/integration/question-sets-api.test.ts` 加入刪除成功與 `QUESTION_SET_NOT_FOUND` 的案例；完成後把 spec 的 FR-025 移回功能需求並改標基準的正式編號；大組不同意則刪除 FR-025 與本任務
- [X] T077 [P] 更新 `README.md`「開發環境」：`npm install`、`Copy-Item .env.example .env`、`npm run dev`、`npm run build` 與 `npm start`、`npm test`、`npm run check:secrets`，以及 Google 服務帳號設定的連結（手冊 3.4）；說明新增的環境變數
- [X] T078 [P] 更新 `docs/traceability.md`：對應 R2、E1、Q1～Q11；E4-4 標記延期
- [X] T079 [P] 更新 `docs/manual-tests/001-guided-notes-import.md`：列出 v0.7 範圍的 Google 匯入、Q8 與錯誤情境，留給非負責人填寫實際結果與截圖
- [ ] T080 [P] （服務帳號建立後）建立 `scripts/capture-sheets-fixture.mjs`：以真實的 `spreadsheets.get` 回應（只含 fields 遮罩內的欄位）取代 `tests/fixtures/google-sheets/T2-group.sheets.json`；執行 `npm run check:secrets` 後才提交
- [X] T081 檢查 `server/src/guided-notes/` 中沒有任何寫死的儲存格座標或欄位字母（憲章原則四）；T3 測試資料通過即為證明
- [ ] T082 v0.7 範圍修訂後由組員重跑 `npm run check:secrets`、`npm run typecheck`、`npm test`、`npm run build`、`npm run test:e2e`，把結果寫進 PR 說明（憲章原則六）
- [X] T083 v0.7 範圍修訂後重產三張 PNG，人工比對圖與程式並更新 `diagram-verification.md`；PlantUML 未安裝時先依開發手冊安裝
- [X] T084 每個 implement Phase 與 converge 結束後，把該段 AI 對話匯出到 `docs/ai-logs/001/`（檔名含日期與步驟，例如 `2026-11-01-claude-implement-phase1.md`），提交前執行 `npm run check:secrets`（憲章附加限制、品質關卡 5）

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup（Phase 1）**：沒有相依，可以立即開始
- **Foundational（Phase 2）**：依賴 Setup，完成前不能開始任何 user story
- **US2（Phase 3）**：依賴 Foundational
- **US1（Phase 4）**：依賴 US2（需要解析器）
- **US3（Q8 標記，Phase 6）**：依賴 US2 解析器與 US1 Google 匯入流程
- **Polish（Phase 7）**：依賴想要完成的 user story；T076 另外依賴大組會議決策單 2-12

### User Story Dependencies

- **US2（P1）**：Foundational 完成後即可開始，不依賴其他 story
- **US1（P1）**：需要 US2 的 `parseGuidedNotes` 與 `detectHeader`
- **US3（P2，Q8）**：需要 US1 的匯入服務與畫面；使用 `{{答}}` 指定作答格

### Within Each User Story

- 測試先寫並確認失敗
- 共用型別 → 來源與解析 → 服務 → API → 畫面
- 該階段的測試全部通過後，再進入下一個階段

### Parallel Opportunities

- Setup 中標 [P] 的 T003～T012、T014 可以同時進行
- Foundational 中 T018～T021、T023、T024、T026、T030 可以同時進行
- US2 的測試 T031～T037 可以同時撰寫；實作 T038～T041 可以同時進行
- US1 的測試 T046～T051、T053 與實作 T054、T055、T057、T058、T061、T062 可以同時進行
- US3 依賴 US1、US2 完成後進行

---

## Parallel Example: User Story 2

```text
同時撰寫測試：
Task: "question-number.test.ts（T031）"
Task: "text.test.ts（T032）"
Task: "parser-header.test.ts（T033）"
Task: "parser-scan.test.ts（T034）"

同時撰寫獨立模組：
Task: "parser/options.ts（T038）"
Task: "parser/text.ts（T039）"
Task: "parser/question-number.ts（T040）"
Task: "parser/messages.ts（T041）"
```

---

## Implementation Strategy

### MVP First

1. Phase 1 Setup（G2：11/01 前，CI 綠燈）
2. Phase 2 Foundational
3. Phase 3 US2：解析器通過 T1～T6
4. Phase 4 US1：完整的 Google 試算表匯入流程（E4-4 延期）
5. **STOP and VALIDATE**：依 quickstart 情境 A～D 驗證（G3：11/08 前）

### Incremental Delivery

1. Setup + Foundational → 骨架與 CI
2. US2 → 解析器可用（可以先給 OpenSpec 組對照結果）
3. US1 → Google 匯入
4. US3 → Q8 `{{答}}` 標記


### 每個 Phase 完成後

`npm test` 通過 → 在瀏覽器實際操作一次 → `git commit -m "feat(001): <階段內容>"` → 推送（提示詞草稿第 4 節）

---

## Notes

- [P] 任務 = 不同檔案、沒有相依
- [Story] 標籤對應 spec 的 user story，方便追溯
- 先確認測試失敗再實作
- 每個任務或一組相關任務完成後提交
- 發現 spec、plan 或圖表需要修改時，先停下來回寫文件（憲章原則二）

## Phase 8: Convergence

- [X] T085 更新端對端測試預期：目前 4 個情境（首頁與前往匯入頁、直接開啟前端路由、健康檢查 API、確認不提供 `.xlsx` 上傳）
- [X] T086 更新 quickstart 與人工測試訊息，納入 v0.7 Google 匯入範圍及 Q8 T6 標記案例
- [X] T087 依 v0.7 更新匯入能力 schema、端點與 UI，移除 `.xlsx` 產品上傳及原始檔保存，保留舊資料讀取相容性
- [X] T088 新增 T6 `{{答}}` fixture，更新 expected.json、自動測試案例清單、traceability 與人工測試步驟
- [X] T089 安裝 Java 與 PlantUML 後重產三張 PNG，目視確認中文字與圖面可讀，並完成人工圖表驗證（詳見 `diagram-verification.md`）
