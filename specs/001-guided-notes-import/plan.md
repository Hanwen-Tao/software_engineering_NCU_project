# Implementation Plan: Guided Notes 匯入

**Branch**: `001-guided-notes-import` | **Date**: 2026-10-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-guided-notes-import/spec.md`

**Note**: 這是整個系統的第一個子功能，本 plan 同時定下全專案共用的技術架構與目錄結構（見「全專案共用約定」），
002～006 沿用。以 `diagrams/001-import-*.puml` 三張圖作為主要藍圖（憲章原則十）。

## Summary

老師貼上 Google 試算表網址或上傳 .xlsx，系統讀出整份活頁簿的值與合併範圍，轉成相同格式的「儲存格網格」，
交給一個不依賴網路的純函式解析器：依表頭關鍵字（或 `{{答}}` 標記）找出題號欄與作答格，逐列辨識單題、題組與
空白列，產生預覽。老師確認後，伺服器依預覽快照建立題目集，保存成本機 JSON 檔（.xlsx 另存原始檔），供 002 選用、
004 匯出。技術上採 TypeScript + npm workspaces（`shared/`、`server/`、`web/`）、Express 5 + Socket.IO 骨架、
React 19 + Vite + Tailwind CSS；研究用原型已確認解析演算法對 T1～T5 六份測試資料的結果與預期完全相同
（[research.md](./research.md) R-10）。

## Technical Context

**Language/Version**: TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.12 以上

**Primary Dependencies**：

- 後端：express 5.3、socket.io 4.8、@googleapis/sheets 18、google-auth-library 11、exceljs 4.4.0、zod 4、pino 10、tsx 4
- 前端：react 19.3、react-dom 19.3、react-router 8、vite 8、@vitejs/plugin-react 6、tailwindcss 4.3、@tailwindcss/vite 4.3
- 共用：zod 4（`shared/` 的 schema 與型別）
- 開發：typescript 6.0、vitest 5、supertest 7、@testing-library/react 16、jsdom、@playwright/test 1.64、concurrently 10、@types/node 22

**Storage**：本機 JSON 檔，`data/question-sets/<編號>.json`，.xlsx 來源另存 `<編號>.source.xlsx`（`data/` 不進版控）；
未確認的匯入預覽只存在伺服器記憶體（30 分鐘到期）

**Testing**：Vitest（單元、測試資料比對、整合、元件）、supertest（HTTP）、@testing-library/react + jsdom（元件）、
Playwright（端對端，Chromium）；測試資料 `tests/fixtures/`，自動測試不連線到 Google

**Target Platform**：Windows 10/11 本機（macOS、Linux 也可執行；CI 為 ubuntu-latest）；瀏覽器為最新版 Chrome 或 Edge

**Project Type**：Web 應用程式（後端 + 前端 + 共用型別，npm workspaces）

**Performance Goals**：100 題以內的學習單，送出到看到預覽 ≤ 3 秒（SC-003）；解析本身 ≤ 1 秒（測試門檻）

**Constraints**：只讀取來源（FR-005，Google 使用唯讀權限）；不寫死儲存格位置（憲章原則四）；上傳上限 5 MB；
Google 逾時 15 秒；金鑰不進 repo、不進 log；單一程序、單一連接埠；預設只綁定 127.0.0.1

**Scale/Scope**：一位老師；題目集數十份以內；每份學習單約 100 題以內；本子功能新增 2 個頁面、9 個 API

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| 原則 | 本子功能的做法 | 結果 |
|---|---|---|
| 一、需求可追溯 | FR-001～FR-024 都有來源編號（FR-024 引用憲章原則八）。plan 檢查時發現 FR-018～FR-020 漏標，已補上 Q9、Q3；FR-025（刪除題目集）在共同需求基準沒有對應條目，已列入大組會議決策單 2-12 | ⚠ 見 Complexity Tracking |
| 二、文件先於程式 | 研究中確定的標記模式細節先回寫 spec 的 FR-014；plan 對設計的調整先改 .puml 並重新產生 PNG | 通過 |
| 三、伺服器為唯一事實來源 | 題目集由伺服器從預覽快照產生，前端只送預覽編號與名稱，無法竄改內容；本子功能沒有計時與搶答 | 通過 |
| 四、不得以固定位置處理外部資料 | 解析器只依表頭關鍵字與 `{{答}}` 標記定位；以 T1～T5 驗證，含表頭位移（T3）、無空白列與文字題號（T4）、錯誤資料（T5） | 通過 |
| 五、機敏資料保護 | 金鑰路徑由 `GOOGLE_APPLICATION_CREDENTIALS` 指定、放在 repo 以外；`.gitignore` 已排除 `.env` 與金鑰檔；pino 遮蔽憑證欄位；`npm run check:secrets` 在本機與 CI 執行 | 通過 |
| 六、測試與雙重驗證 | Q1～Q10 每條規則正常與邊界案例；T1～T5 比對；兩種來源結果相同的自動測試；API 整合測試；1 個端對端情境；quickstart 情境 A～H 人工驗證。跨角色端對端測試（老師 + 兩組）不適用：001 只有老師，003 起加入 | 通過 |
| 七、簡單、本機、可擴充 | `npm start` 單一程序；不使用資料庫；來源與儲存庫都是介面，可新增實作；預留的四個擴充點不在 001 範圍，模組邊界不妨礙 002～005 加入 | 通過 |
| 八、使用者體驗 | 全部繁體中文；每個錯誤都有 `message`（發生什麼事）與 `hint`（下一步）；基本字級 18px 以上 | 通過 |
| 九、子功能與版本控制 | 分支與 specs 目錄同名 `001-guided-notes-import`；commit 以 `feat(001)`、`docs(001)` 等開頭；PR 經另一位組員 Approve 後以 merge commit 合併 | 通過 |
| 十、圖表生成 | 三張圖為藍圖，下方列出圖與程式模組的對照；調整已反映到 .puml 與 PNG；converge 時寫 `diagram-verification.md` | 通過 |
| 附加限制 | 指令以 Windows PowerShell 為準；CI 與自動測試不連 Google；AI 對話紀錄放 `docs/ai-logs/001/` | 通過 |

**Phase 0 前**：除 FR-025 外全部通過；FR-025 已在 Complexity Tracking 說明並列入決策單，不影響其他設計。

**Phase 1 後重新檢查**：data-model、contracts、quickstart 沒有引入新的違反；全部 API 與畫面訊息都有繁體中文
`message` 與 `hint`；Google 來源只要求 `spreadsheets.readonly` 權限。結果同上。

## 以圖表為藍圖

### 圖與程式的對照

| 圖中元素 | 程式位置 |
|---|---|
| 匯入畫面（組件圖、時序圖） | `web/src/pages/teacher/ImportPage.tsx`、`ImportPreview.tsx`；題目集清單 `QuestionSetsPage.tsx` |
| 老師 API（組件圖，本次新增） | `server/src/import/import-routes.ts`、`server/src/question-sets/question-set-routes.ts` |
| 匯入服務 ImportService | `server/src/import/import-service.ts` |
| 預覽暫存 PreviewStore（本次新增） | `server/src/import/preview-store.ts` |
| 學習單來源 GuidedNotesSource、活頁簿快照 | `server/src/guided-notes/source.ts` |
| Google 試算表來源 GoogleSheetsSource | `server/src/guided-notes/google-sheets-source.ts`（網址解析 `google-sheets-url.ts`、憑證 `google-auth.ts`） |
| xlsx 來源 XlsxSource | `server/src/guided-notes/xlsx-source.ts` |
| 儲存格網格 CellGrid、合併範圍 MergedRange | `server/src/guided-notes/cell-grid.ts` |
| 儲存格位置 CellRef | `shared/src/cell-ref.ts` |
| Guided Notes 解析器 GuidedNotesParser | `server/src/guided-notes/parser/`（`index.ts` 的 `parseGuidedNotes`） |
| 題號正規化 QuestionNumberNormalizer | `server/src/guided-notes/parser/question-number.ts` |
| 解析設定 ParseOptions；設定（組件圖） | `server/src/guided-notes/parser/options.ts`；`server/src/config.ts` |
| 表頭定位、題目、小題、題型、解析結果、解析訊息 | `shared/src/guided-notes.ts` |
| 題目集 QuestionSet、來源資訊 SourceInfo | `shared/src/question-set.ts` |
| 題目集儲存庫 QuestionSetRepository | `server/src/question-sets/question-set-repository.ts`；實作 `json-file-question-set-repository.ts` |
| 本機資料 | `data/question-sets/` |
| 活動服務（002）、匯出服務（004） | 不在本子功能實作；透過 `QuestionSetRepository` 與 `GuidedNotesSource` 銜接 |

類別圖使用中文名稱並附英文別名，程式一律使用英文別名。

### 本次 plan 對圖表的調整

依憲章原則十的補充規定，先修改 .puml 再重新產生 PNG：

1. **一次讀取整份活頁簿**（類別圖、時序圖）：「學習單來源」的兩個方法「列出工作表()」「讀取工作表(名稱)」改為
   一個「讀取活頁簿()」，回傳所有工作表的網格。原因：要找出「第一個偵測得到表頭的工作表」（FR-002）本來就要讀每個
   工作表；一次讀取也讓切換工作表不必再連線，並確保預覽是同一時間點的快照（research R-08、R-13）。
2. **先找表頭再偵測標記**（時序圖）：原圖寫成「有標記就進入標記模式，否則才找表頭」，改為兩種模式都先找表頭，
   標記只決定作答格（research R-12；spec FR-014 已補充）。
3. **加入預覽暫存與老師 API**（三張圖）：預覽保存在伺服器，建立題目集時只傳預覽編號；新增「切換工作表」與
   「取消時移除暫存」的流程；老師 API 是 002 加上 PIN 驗證的位置。
4. **補上 FR-025 與 004 需要的資訊**（類別圖）：儲存庫加上「刪除」「取得原始檔案」；題目加上「題號格」；
   表頭定位的「標記模式」改成「模式：表頭／標記」；加上 JSON 檔案儲存庫實作。

## 全專案共用約定（002～006 沿用）

1. **API 前綴**：老師端 `/api/teacher`、學生端 `/api/student`、大螢幕 `/api/screen`。錯誤格式統一為
   `{ error: { code, message, hint, details } }`，錯誤代碼定義在 `shared/src/api/errors.ts`。
2. **模組結構**：每個領域一個資料夾 `server/src/<領域>/`，內含服務、路由與儲存庫介面；服務透過建構子取得相依物件，
   `server/src/app.ts` 的 `createApp(deps)` 負責組裝，測試可以替換任何相依物件。
3. **時間與識別碼**：服務一律透過注入的 `clock`（`() => Date`）取得時間，不直接呼叫 `new Date()`，讓計時與排序
   可以測試（002、006 的計時依賴這點，也符合憲章原則三）；編號用 `crypto.randomUUID()`。
4. **資料保存**：`<DATA_DIR>/<集合>/<編號>.json`，含 `schemaVersion`，以 zod 驗證，先寫暫存檔再改名。
5. **共用型別**：API 請求與回應、Socket.IO 事件型別都定義在 `shared/`，以 zod schema 為準。
6. **文字**：所有給使用者看的文字使用繁體中文；伺服器端的訊息集中在各模組的 `messages.ts`。
7. **設定**：新增環境變數時，同時修改 `server/src/config.ts` 與 `.env.example`，並在 README 說明。
8. **測試位置**：單元測試 `<套件>/tests/unit/`、整合測試 `server/tests/integration/`、端對端測試 `e2e/`、
   測試資料 `tests/fixtures/`；外部服務一律以假物件取代。

## Project Structure

### Documentation (this feature)

```text
specs/001-guided-notes-import/
├── spec.md
├── plan.md                    # 本檔
├── research.md                # Phase 0
├── data-model.md              # Phase 1
├── quickstart.md              # Phase 1：驗證指南
├── contracts/
│   ├── teacher-api.md         # 老師端匯入 API
│   ├── guided-notes-source.md # 學習單來源與儲存格網格
│   └── parser.md              # 解析器規則與測試對照
├── checklists/
│   └── requirements.md
├── tasks.md                   # /speckit-tasks 產生
└── diagram-verification.md    # converge 時產生
```

### Source Code (repository root)

```text
package.json                    # workspaces 與共用指令：dev、build、start、test、typecheck、test:e2e、check:secrets
package-lock.json
tsconfig.base.json              # 共用的 strict 設定
vitest.config.ts                # projects：shared、server、web
playwright.config.ts
.env.example
.github/workflows/ci.yml
scripts/check-secrets.mjs

shared/
├── package.json                # @buzzer/shared，exports 指向 src/index.ts
├── src/
│   ├── index.ts
│   ├── cell-ref.ts             # CellRef、cellRef()、A1 表示法轉換
│   ├── guided-notes.ts         # HeaderLayout、Question、SubQuestion、ParseIssue、ParseResult
│   ├── question-set.ts         # SourceInfo、QuestionSet、QuestionSetSummary
│   ├── api/
│   │   ├── errors.ts           # 錯誤代碼與錯誤回應格式
│   │   └── import.ts           # 匯入 API 的請求與回應
│   └── realtime.ts             # Socket.IO 事件型別（002 起填入）
└── tests/unit/

server/
├── package.json                # @buzzer/server
├── src/
│   ├── index.ts                # 進入點：讀設定、組裝服務、啟動 HTTP 與 Socket.IO
│   ├── app.ts                  # createApp(deps)
│   ├── config.ts               # 環境變數、.env、以 repo 根目錄解析路徑
│   ├── logger.ts               # pino 與遮蔽規則
│   ├── http/                   # 錯誤處理、請求 log、提供 web/dist
│   ├── realtime/socket.ts      # Socket.IO 骨架
│   ├── guided-notes/
│   │   ├── cell-grid.ts
│   │   ├── source.ts
│   │   ├── google-auth.ts
│   │   ├── google-sheets-url.ts
│   │   ├── google-sheets-source.ts
│   │   ├── xlsx-source.ts
│   │   └── parser/             # index、options、text、question-number、header、scan、marker、checks、messages
│   ├── import/                 # import-service、preview-store、import-routes、messages
│   └── question-sets/          # question-set-repository、json-file-question-set-repository、question-set-routes
└── tests/
    ├── helpers/grid-builder.ts # 合成儲存格網格
    ├── unit/
    └── integration/            # guided-notes-fixtures、import-api、question-sets-api

web/
├── package.json                # @buzzer/web
├── index.html
├── vite.config.ts              # React、Tailwind、/api 與 /socket.io 代理
├── src/
│   ├── main.tsx
│   ├── App.tsx                 # 路由：/teacher/import、/teacher/question-sets
│   ├── styles.css
│   ├── api/client.ts           # fetch 包裝與錯誤轉換
│   ├── components/             # 版面、錯誤訊息、確認對話框
│   └── pages/teacher/          # ImportPage、ImportPreview、QuestionSetsPage
└── tests/

e2e/
└── import-xlsx.spec.ts         # 上傳 T2 → 預覽 → 建立 → 清單

tests/fixtures/
├── guided-notes/               # T1～T5（已存在）＋ expected.json（新增，README 同步說明）
└── google-sheets/
    └── T2-group.sheets.json    # 依 Sheets API v4 回應格式手寫的 T2

docs/
├── traceability.md             # 需求追溯表（新增：需求 → spec → 程式 → 測試）
└── manual-tests/001-guided-notes-import.md
```

**Structure Decision**：採 npm workspaces 的三個套件。`server/` 與 `web/` 分別對應組件圖的「伺服器」與「老師端畫面」，
`shared/` 放兩邊共用的型別與 schema。端對端測試放在根目錄的 `e2e/`（與開發手冊第 8 節一致），因為它同時啟動前後端。
`.gitignore` 已排除 `node_modules/`、`dist/`、`coverage/`、測試報告、`.env`、金鑰檔、`data/` 與 `plantuml*.jar`，
沒有排除 `specs/` 與 `diagrams/`；tasks 要加入一項檢查，確認新增的建置產物（例如 `web/dist/`）都被排除。

## 實作順序建議（供 /speckit-tasks 參考）

| 階段 | 內容 | 對應關卡 |
|---|---|---|
| 1. 專案骨架 | workspaces、TypeScript 設定、Express + Socket.IO + Vite 骨架、`npm run dev`／`build`／`start`、`.env.example`、`check:secrets`、CI | G2（11/01） |
| 2. 共用基礎 | `shared/` 型別與 schema、CellGrid、`grid-builder` 測試工具、設定與 log | G2 |
| 3. 解析器（US2） | 文字正規化、題號正規化、找表頭、逐列掃描、檢查與警告、`expected.json` 比對 | G3（11/08） |
| 4. .xlsx 匯入（US3） | XlsxSource、預覽暫存、匯入服務、匯入 API、題目集儲存庫、匯入頁面與清單 | G3 |
| 5. Google 匯入（US1） | 網址解析、憑證與唯讀用戶端、GoogleSheetsSource、兩種來源一致測試、工作表切換 | G3 |
| 6. 標記模式（US4） | 標記偵測與歸屬、警告 | G3 |
| 7. 收尾 | 端對端測試、刪除題目集（FR-025，決策單同意後）、需求追溯表、人工測試、diagram-verification | G3 |

US2 排在 US1 之前：解析器是所有情境的核心，而且不需要網路與憑證，可以最早用 T1～T5 驗證；US3 的 .xlsx 匯入
也排在 US1 之前，讓整條流程在還沒有 Google 服務帳號時就能完整測試。

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| FR-025（刪除題目集）沒有共同需求基準的來源編號（原則一） | 匯入測試會累積很多題目集，老師需要整理清單 | 只能手動刪 `data/` 的檔案，對老師不友善。處理方式：已列入大組會議決策單 2-12；同意後寫進共同需求基準 v1.0 並補上 FR-025 的來源編號；**未同意前，tasks 中的刪除任務不得實作**。需要組員在審查本 PR 時同意這個處理方式 |
