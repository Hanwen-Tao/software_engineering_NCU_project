# Research：001 Guided Notes 匯入

> Phase 0 產出。記錄每項技術決策的理由與考慮過的替代方案。本子功能同時定下全專案共用的技術架構，
> 之後的子功能沿用這裡的決定；要更改時，先改這份文件與 plan.md。
>
> 套件版本於 2026-10-21 以 `npm view <套件> version` 查詢 npm registry 確認。

## 摘要

| # | 主題 | 決定 |
|---|---|---|
| R-01 | 執行環境與語言 | Node.js 22（≥ 22.22）、TypeScript 6.0，strict 模式 |
| R-02 | 專案結構 | npm workspaces：`shared/`、`server/`、`web/` |
| R-03 | 後端執行方式 | 以 tsx 直接執行 TypeScript；型別檢查用 `tsc --noEmit` |
| R-04 | HTTP 框架 | Express 5.3，REST + JSON，老師端 API 統一在 `/api/teacher` 之下 |
| R-05 | 即時同步 | Socket.IO 4.8，本子功能只建骨架 |
| R-06 | 前端 | React 19.3、Vite 8、Tailwind CSS 4.3、React Router 8 |
| R-07 | 共用型別與輸入驗證 | zod 4，schema 放在 `shared/` |
| R-08 | 讀取 Google 試算表 | @googleapis/sheets 18 + google-auth-library 11，唯讀權限，一次呼叫讀完整份試算表 |
| R-09 | 讀取 .xlsx | exceljs 4.4.0，合併範圍內非左上角的格子一律視為空值 |
| R-10 | 解析器 | 不依賴網路與檔案的純函式；以原型驗證 T1～T5 六份結果都與預期一致 |
| R-11 | 文字比對 | NFKC 正規化並去除空白後才比對；保存時保留原值 |
| R-12 | 標記模式 | 仍依 Q1 找表頭與題號欄，只有作答格改由 `{{答}}` 決定 |
| R-13 | 預覽暫存 | 伺服器記憶體保存預覽快照，30 分鐘到期；建立題目集時只傳預覽編號 |
| R-14 | 資料保存 | 每個題目集一個 JSON 檔（`data/question-sets/`），寫入時先寫暫存檔再改名 |
| R-15 | 檔案上傳 | `express.raw`，上限 5 MB，以檔頭判斷檔案類型 |
| R-16 | 設定 | `.env` 由 Node 內建的 `process.loadEnvFile` 讀取；相對路徑一律以 repo 根目錄為準 |
| R-17 | Logging | pino 10，JSON 格式，遮蔽憑證欄位，不記錄上傳內容 |
| R-18 | 測試 | Vitest 5（單元、整合、元件）、supertest、Playwright 1.64（端對端） |
| R-19 | 單一連接埠 | 正式執行時由後端提供 `web/dist`；開發時 Vite 代理 `/api` 與 `/socket.io` |
| R-20 | CI | GitHub Actions：型別檢查、測試、建置、端對端測試、機敏資料檢查 |
| R-21 | 機敏資料檢查 | 跨平台的 `npm run check:secrets`，Windows 上也能在提交 AI 對話紀錄前執行 |
| R-22 | 識別碼、時間與綁定位址 | `crypto.randomUUID()`；時間存 ISO 8601（UTC），畫面以台北時間顯示；預設只綁定 127.0.0.1 |

---

## R-01 執行環境與語言

- **Decision**：Node.js 22，最低 22.22；TypeScript 6.0（`~6.0.3`），開啟 `strict`、`noUncheckedIndexedAccess`、
  `exactOptionalPropertyTypes`、`verbatimModuleSyntax`，並開啟 `erasableSyntaxOnly`（不使用 `enum`、
  `namespace` 與建構子參數屬性）。
- **Rationale**：組員電腦已安裝 Node 22；Vite 8 與 Vitest 5 要求 Node ≥ 22.12，React Router 8（npm 上所有 8.x）
  要求 ≥ 22.22，所以下限取 22.22，quickstart 會請組員先執行 `node -v` 確認版本（2026-10-22 平行開發討論串交叉審查時發現）。TypeScript 6.0 是目前仍以 JavaScript 實作的最後一個主要版本，周邊工具相容性最好；
  只用「可直接移除型別」的語法，日後升級 TypeScript 7 或改用 Node 內建的型別移除都不必改程式。
- **Alternatives considered**：
  - TypeScript 7.0（2026-07 發布，原生編譯器，型別檢查快很多）：程式化 API 還在調整，部分工具尚未支援；
    本專題程式量小，速度不是瓶頸。
  - Node 24 LTS：組員要重新安裝，沒有必要。
  - 改用 React Router 7（支援 Node 20）以保留 22.12 下限：版本不夠的組員只要更新 Node 22 的小版本，不值得為此使用舊版。

## R-02 專案結構：npm workspaces

- **Decision**：根目錄 `package.json` 以 npm workspaces 管理 `shared/`（`@buzzer/shared`）、`server/`
  （`@buzzer/server`）、`web/`（`@buzzer/web`）三個套件，全部是 ES Module。`shared/` 的 `exports` 直接指向
  TypeScript 原始碼，由 tsx、Vite、Vitest 各自轉譯，不需要另外建置。
- **Rationale**：npm 隨 Node 安裝，不必再裝其他工具；三個套件的邊界對應組件圖的「老師端畫面」「伺服器」與
  前後端共用的型別。
- **Alternatives considered**：pnpm、Turborepo、Nx（多一套工具要學、要裝）；單一套件（前後端相依套件混在一起，
  shared 型別的邊界不清楚）。

## R-03 後端執行方式：tsx

- **Decision**：開發時 `tsx watch server/src/index.ts`；正式執行 `npm start` 也用 tsx 直接執行原始碼。
  `npm run typecheck` 以 `tsc --noEmit` 檢查三個套件，CI 必跑。
- **Rationale**：系統只在本機執行（D10），不需要部署用的建置產物；省去專案參照與輸出目錄的設定，
  也避免「改了 shared 卻忘了重新建置」的問題。tsx 以 esbuild 轉譯，啟動只需要幾百毫秒。
- **Alternatives considered**：
  - `tsc -b` 編譯成 JavaScript 再用 node 執行：要設定 composite 與 references，shared 也要先建置。
  - Node 內建的型別移除：Node 22.18 起才預設開啟，組員的小版本不一定夠新，也不支援省略副檔名的匯入。

## R-04 HTTP 框架：Express 5

- **Decision**：Express 5.3。所有 API 回傳 JSON；老師端 API 一律掛在 `/api/teacher` 之下，學生端與大螢幕
  之後分別使用 `/api/student`、`/api/screen`。錯誤統一由錯誤處理 middleware 轉成
  `{ "error": { "code", "message", "hint", "details" } }`。
- **Rationale**：Express 5 會自動把 async 處理函式拋出的錯誤交給錯誤處理 middleware，不需要額外套件；
  資料最多、組員也最熟悉。老師端 API 集中在同一個前綴，002 只要在這個前綴加上 PIN 驗證 middleware，
  就能保護全部老師功能（R1）。
- **Alternatives considered**：Fastify（效能更好，但本專題的負載很小）；Hono（較新，資料較少）。

## R-05 即時同步：Socket.IO 骨架

- **Decision**：Socket.IO 4.8 掛在同一個 HTTP 伺服器；事件型別定義在 `shared/src/realtime.ts`
  （`ServerToClientEvents`、`ClientToServerEvents`）。本子功能只建立連線與 log，不定義任何事件，002 起加入。
- **Rationale**：R11 要求 1 秒內同步所有頁面；Socket.IO 內建斷線重連與房間（room），適合「每個活動一個房間、
  每組一個房間」的設計。現在先接好，可以讓 002 只專心處理活動邏輯。
- **Alternatives considered**：原生 WebSocket（`ws`，重連與房間都要自己做）；Server-Sent Events（只能單向）。

## R-06 前端：React + Vite + Tailwind CSS

- **Decision**：React 19.3、Vite 8（`@vitejs/plugin-react` 6）、Tailwind CSS 4.3（`@tailwindcss/vite`）、
  React Router 8（宣告式路由）。本子功能的頁面：`/teacher/import`（匯入）、`/teacher/question-sets`（題目集清單）。
  介面全部使用繁體中文，基本字級 18px 以上，適合投影（憲章原則八）。資料讀取直接用 `fetch`，不加入資料快取套件。
- **Rationale**：之後會有老師、學生、大螢幕三種頁面，需要路由；Tailwind 讓「大字、高對比」容易統一。
- **Alternatives considered**：Next.js（伺服器端算繪與檔案路由用不到，還會和 Express 搶同一個角色）；
  純 CSS 或 CSS Modules（版面一致性要自己維護）；TanStack Query（目前只有少數幾個 API 呼叫）。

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
    （從金鑰檔的 `client_email` 取得；email 不是機敏資料，但金鑰檔其他內容絕不顯示或記錄）；逾時顯示「讀取逾時」；
    其他錯誤顯示「Google 服務暫時無法使用」。
- **Rationale**：只有 `spreadsheets.get` 搭配 grid data 才拿得到合併範圍，而合併範圍是辨識題組（Q3）與作答格
  左上角（Q5）的關鍵。
- **Alternatives considered**：
  - `spreadsheets.values.get`：只有值，沒有合併範圍，無法辨識題組。
  - 完整的 `googleapis` 套件：包含所有 Google API，安裝體積大很多。
  - 用 Drive API 把試算表匯出成 .xlsx 再交給 xlsx 來源：解析結果一定相同，但需要另外啟用 Drive API，
    而且 Drive 的唯讀權限可以讀到服務帳號能看到的所有檔案，權限比需要的大。
  - 先列工作表、再逐一讀取：要呼叫多次，切換工作表時也要再連線。缺點是試算表裡如果有很大的其他工作表，
    單次回應會比較大；學習單通常只有幾個工作表，可以接受。

## R-09 讀取 .xlsx：exceljs

- **Decision**：exceljs 4.4.0。
- **Spike 結果**（2026-10-21，以 T2-group.xlsx 實測）：
  - 合併範圍內非左上角的格子，exceljs 的 `cell.value` 會回傳**左上角的值**（例如 B6 讀到 B5 的題號 1）。
    Google 則回傳空值。為了讓兩種來源結果相同（FR-004），xlsx 來源轉成儲存格網格時，非左上角的格子一律存成空值。
  - 合併範圍從 `worksheet.model.merges` 取得（例如 `"B5:B6"`）。
  - `worksheet.rowCount` 會把只有格式的列也算進去（T2 是 1000），所以「最後一列有內容的列」要自己從有值的格子計算。
  - 值的轉換：豐富文字（`richText`）串接成一般文字；公式取計算結果（`result`）；超連結取顯示文字；
    日期轉成與 Google 相同的序列數值。
- **Rationale**：可讀可寫，寫回時保留原本的字型、框線與合併，004 下載「已填入答案的 .xlsx」需要這點；MIT 授權。
- **Alternatives considered**：SheetJS（npm 上的版本已停止更新，新版改從官方網站發布；社群版寫檔不保留樣式）。
- **已知風險**：exceljs 最新版是 2023 年發布的 4.4.0，更新不頻繁，寫回時可能遺失圖片等特殊內容。官方範本只有文字、
  框線與合併，影響不大；004 的 plan 會再驗證。

## R-10 解析器設計

- **Decision**：`parseGuidedNotes(grid, options)` 是純函式，輸入儲存格網格與解析設定，輸出解析結果；
  不讀檔、不連網、不讀時間，所以能用合成的網格逐條測試 Q1～Q10。演算法：
  1. **找表頭**（Q1、Q2）：在第 1～20 列（不超過最後一列有內容的列）中，找第一個同時有「題號」與「作答」關鍵字的列。
     題號欄、作答欄、題目欄各取第一個符合的欄，三者必須是不同的欄（同一格不會同時算成兩欄，所以「請依題號作答」這種
     標題格不會被當成表頭）；表頭格是合併儲存格時取左上角的欄。題目欄可以沒有。「作答」表頭格的合併範圍是作答範圍
     （官方範本 G4:H4 → G:H；沒有合併時只有一欄），作答欄是範圍的第一欄（基準 v0.4 的 Q2）。
  2. **偵測標記**（Q8）：表頭以下有任何格子含 `{{答}}`，就進入標記模式（見 R-12）。
  3. **逐列掃描**（Q3）：從表頭下一列掃到最後一列有內容的列，每列先找出題號格、題目格、作答格各自所屬的
     合併範圍左上角：
     - 題號格的左上角就在這一列且有值：正規化題號（R-11）。成功就開始新的一題，這一列的作答格是第一個小題；
       失敗就依 FR-019 進入「略過」狀態，直到下一個可辨識的題號。
     - 否則，只要「題號格屬於上一列開始的合併範圍」「題目格有內容」「作答格有內容」任一成立，而且作答格的
       左上角就在這一列（新的作答格），就加入上一題的下一個小題。作答格屬於上一列開始的合併範圍時，
       是同一個作答格，不加小題（兩列高的單題）。
     - 其餘情況（空白列、整列合併的空白格）略過。
     - 同一個作答格只能屬於一個小題；已用過的作答格會略過。
     - **標籤格與作答格**（基準 v0.4 的 Q7）：上面說的「作答格」先指作答欄的格子。它的內容以「（n）」開頭時是標籤格，
       真正的作答格改成同一列、標籤格（含其合併範圍）右邊、作答範圍內、左上角在這一列且還沒用過的格子中第一個空白格；
       都有內容時取第一個並警告；右邊沒有這樣的格子時，作答格就是標籤格。作答欄的格子不是標籤時，它就是作答格。
  4. **檢查**：題號重複就回傳錯誤，列出每個重複題號所在的儲存格；沒有任何題目也回傳錯誤；題號不連續、作答格
     已有內容（作答格就是標籤格時看標籤以外的內容）、題目敘述為空時加上警告（FR-018）。
- **Spike 結果**：用研究用原型（不進 repo）以 exceljs 讀入六份測試資料，執行上面的演算法，結果與
  `tests/fixtures/guided-notes/README.md` 的預期結果全部相同：T1 6 題、T2 與 T3 各 4 題（含 2 題題組）、
  T4 12 題共 15 個作答格、T5 分別回報「題號重複：第 3 題在 B9 與 B11」和「找不到表頭」。
  2026-10-22 共同需求基準改為 v0.4（Q7 的作答格改成標籤格右邊的空白格）後，以同一個原型加上「標籤格與作答格」規則
  重新執行，結果與更新後的 README 全部相同：T2 作答格 H5、H6、H8、H9（標籤格 G5、G6、G8、G9）、G11、G13；
  T3 作答格 I3、I4、I6、I7（標籤格 H3、H4、H6、H7）、H9、H11；T4 第 3 題 H7～H9、第 6 題 H12、H13，其餘不變；T1、T5 不變。
- **Rationale**：課程規定不得以固定位置匯入；把所有規則集中在一個純函式，兩種來源共用，也最容易測試。
- **Alternatives considered**：依官方範本寫死欄位（違反憲章原則四）；每種來源各寫一套解析（結果容易不一致）。

## R-11 文字正規化

- **Decision**：比對前對文字做 Unicode NFKC 正規化（全形轉半形，例如 `１` → `1`、`．` → `.`），再去除所有空白
  （含全形空白）。
  - 表頭關鍵字：正規化後「包含」關鍵字即符合。
  - 題號（Q4）：數值必須是正整數（`1.0` 可以，`1.5` 不行）；文字正規化後符合 `^\d+$`、`^\d+[.、]$`、
    `^[Qq]\d+$`、`^第\d+題$` 其中之一。結果必須大於 0。
  - 小題標籤（Q7）：作答欄的格子正規化後以 `(數字)` 開頭即為標籤格；保存時保留原本的寫法（例如全形的「（1）」）。
  - 作答格已有內容就警告（FR-018）；作答格就是標籤格或標記格時，去掉標籤與 `{{答}}` 後還有其他文字才警告。
- **Rationale**：老師手打的題號與表頭常混用全形、半形與空白；保留標籤格位置與作答格原值，讓 004 只寫作答格、在作答格就是標籤格時寫成「（1）答案」，並在匯出前比對。
- **Alternatives considered**：只做 `trim`（`１`、`第 1 題` 等寫法會辨識失敗）。

## R-12 標記模式的表頭

- **Decision**：標記模式仍依 Q1 找表頭列與題號欄，只有作答格改成「含 `{{答}}` 的格子」；標籤取自標記格本身，沒有時取自同一列的標籤格（R-10 的標籤格規則），所以在官方題組範本的作答框填標記，結果和表頭模式相同。每個標記格屬於所在列
  或上方最近一個有題號的列那一題；同一題內依列、再依欄排序成小題。第一個題號之前的標記、沒有任何標記的題目，
  都不匯入並在預覽顯示警告。spec 的 FR-014 已依此補充說明。
- **Rationale**：Q8 明訂「題號仍依 Q3 歸屬」，而 Q3 依賴 Q1 找到的題號欄。兩種模式共用同一套找表頭規則，
  也不會和 OpenSpec 組的系統產生差異。
- **Alternatives considered**：標記模式不需要表頭（但這樣就不知道哪一欄是題號）；只需要「題號」關鍵字
  （和 Q1 不一致，要先改共同需求基準）。
- **對圖表的影響**：原本的時序圖寫成「有標記就進入標記模式，否則才找表頭」，已改成先找表頭再偵測標記（見 plan.md）。

## R-13 預覽暫存

- **Decision**：伺服器在記憶體保存「匯入預覽」：預覽編號、到期時間、來源資訊、所有工作表的儲存格網格快照、
  選定的工作表、解析結果；.xlsx 來源另外保存上傳的原始檔案。預覽 30 分鐘後到期，最多同時保存 20 份（超過時移除最舊的）。
  老師按「建立題目集」時，前端只送出預覽編號與名稱，伺服器從暫存取出快照建立題目集；按「取消」則刪除暫存。
- **Rationale**：題目集內容由伺服器產生，前端無法竄改（與憲章原則三的精神一致）；快照也讓「預覽後才修改試算表」
  的情況有明確答案：題目集以預覽當下的內容為準。
- **Alternatives considered**：前端把整份解析結果送回來（可以被竄改，也要重新驗證）；把預覽寫到硬碟（重新啟動後
  還留著沒有意義，也違反「取消不留下任何資料」）。
- **影響**：伺服器重新啟動後，尚未確認的預覽會消失，老師要重新讀取一次；畫面會顯示「預覽已過期，請重新讀取」。

## R-14 資料保存：JSON 檔

- **Decision**：
  - 每個題目集一個檔案：`<DATA_DIR>/question-sets/<編號>.json`；來源是 .xlsx 時，原始檔存成同目錄的
    `<編號>.source.xlsx`（FR-022）。`DATA_DIR` 預設為 repo 根目錄的 `data/`，不進版控。
  - 寫入時先寫 `<檔名>.tmp` 再改名，避免寫到一半當機留下壞檔。
  - 檔案含 `schemaVersion: 1`；讀取時以 zod 驗證，驗證失敗的檔案略過並記錄 log，不讓整個清單壞掉。
  - 透過 `QuestionSetRepository` 介面存取；之後要換成資料庫，只需要新增一個實作。
- **Rationale**：題目集數量很少（幾十份以內）；JSON 檔可以直接打開檢查，方便助教理解與人工測試。
- **Alternatives considered**：SQLite（`better-sqlite3` 在 Windows 需要編譯原生模組，安裝容易失敗；
  `node:sqlite` 在 Node 22 仍是實驗功能）；lowdb（多一個相依套件，功能差不多）。

## R-15 檔案上傳

- **Decision**：`POST /api/teacher/imports/xlsx?fileName=<URL 編碼的檔名>`，請求本文直接是檔案內容，
  以 `express.raw({ limit: '5mb' })` 接收。判斷檔案類型時看檔頭，不信任副檔名：ZIP 檔頭（`PK\x03\x04`）
  才交給 exceljs；舊版 .xls 的 OLE 檔頭會提示「請另存為 .xlsx」；其他一律「無法讀取檔案」。超過 5 MB 回傳
  「檔案太大」。
- **Rationale**：只需要上傳單一檔案，不需要 multipart 表單；少一個相依套件。
- **Alternatives considered**：multer（標準做法，但多一個相依套件，功能用不到）；Base64 包在 JSON 裡（檔案變大三分之一）。

## R-16 設定

- **Decision**：
  - 伺服器啟動時，若 repo 根目錄有 `.env`，以 Node 內建的 `process.loadEnvFile()` 讀入；repo 只提供 `.env.example`。
  - 設定項目：`PORT`（預設 3000）、`HOST`（預設 127.0.0.1）、`DATA_DIR`（預設 `data`）、`LOG_LEVEL`（預設 info）、
    `GOOGLE_APPLICATION_CREDENTIALS`（金鑰檔路徑，放在 repo 以外）、`GN_NUMBER_KEYWORDS`、`GN_QUESTION_KEYWORDS`、
    `GN_ANSWER_KEYWORDS`（以逗號分隔的表頭關鍵字，預設「題號」「題目」「作答」，FR-007）。
  - 相對路徑一律以 repo 根目錄為準：npm workspaces 執行子套件的指令時，工作目錄會變成子套件目錄，
    以目前目錄為準會讓 `data/` 跑到 `server/data/`。
  - `GOOGLE_APPLICATION_CREDENTIALS` 沒設定、檔案不存在或格式不對時，Google 匯入停用，畫面說明原因與設定方式
    （FR-006），.xlsx 匯入照常可用。
- **Rationale**：不加入 dotenv；Windows 上也不需要在指令裡設定環境變數。
- **Alternatives considered**：dotenv（功能相同，多一個相依套件）；設定檔 JSON（金鑰路徑與其他設定混在一起，容易被提交）。

## R-17 Logging

- **Decision**：pino 10，輸出 JSON 到標準輸出。設定 `redact` 遮蔽 `*.private_key`、`*.client_secret`、
  `credentials`、`req.headers.authorization`、`req.headers.cookie`。請求 log 只記方法、路徑、狀態碼與耗時，
  不記請求本文與上傳的檔案。Google 匯入啟用時只記錄服務帳號 email。
- **Rationale**：結構化 log 方便測試時搜尋；集中遮蔽規則，避免金鑰意外出現在 log（憲章原則五）。
- **Alternatives considered**：`console.log`（沒有等級與遮蔽）；winston（設定較繁瑣）。

## R-18 測試

- **Decision**：
  - Vitest 5，以根目錄的 `vitest.config.ts` 設定 `projects`，一次執行 shared、server、web 的測試。
  - 單元測試：解析器以「網格建立器」合成小網格，Q1～Q10 每條規則至少一個正常案例與一個邊界案例；題號正規化、
    網址解析、A1 表示法以表格式測試逐一列出。
  - 測試資料測試：xlsx 來源 + 解析器讀 T1～T5，與 `tests/fixtures/guided-notes/expected.json` 比對。
    `expected.json` 是 README 預期結果的機器可讀版本，兩組共用；README 同步說明。
  - Google 來源：不連網。`tests/fixtures/google-sheets/` 放一份依 Sheets API v4 回應格式手寫的 T2 資料，
    測試 Google 來源轉出的網格經解析後，與 T2-group.xlsx 的結果完全相同（自動驗證 FR-004、E4-4）。
    真實試算表只用於人工測試（憲章附加限制）。
  - 整合測試：supertest 呼叫 Express app，資料目錄使用每個測試各自的暫存目錄，Google 來源以假物件取代。
  - 元件測試：@testing-library/react + jsdom，測試預覽表格與錯誤訊息的顯示。jsdom 使用 29 版（30 版要求 Node 22.22.2 以上，比專案下限高）。
  - 端對端測試：Playwright 1.64，只用 Chromium，本子功能一個情境：上傳 T2 → 預覽 → 建立 → 清單出現。
    003 起加入「老師 + 兩組學生」的跨角色測試。
  - 效能：以程式產生 100 題的網格，解析時間要遠低於 SC-003 的 3 秒（測試門檻設 1 秒，避免 CI 機器忙碌時誤判）。
- **Rationale**：符合憲章原則六；全部自動測試都不需要網路與憑證。
- **Alternatives considered**：Jest（ESM 與 TypeScript 設定較麻煩）；Cypress（較重，平行開多個瀏覽器情境不如 Playwright 方便）。

## R-19 單一連接埠

- **Decision**：`npm run build` 執行型別檢查並以 Vite 建置前端到 `web/dist/`。後端啟動時若 `web/dist/` 存在，
  就以靜態檔案提供，非 `/api`、`/socket.io` 的路徑一律回傳 `index.html`（讓前端路由處理）。開發時
  `npm run dev` 以 concurrently 同時啟動後端（3000）與 Vite（5173），Vite 把 `/api` 與 `/socket.io`（含 WebSocket）
  代理到後端。
- **Rationale**：符合憲章原則七「一個指令即可啟動」；不需要在指令中設定環境變數，Windows 也能直接執行。
- **Alternatives considered**：前後端分開兩個連接埠（要處理跨來源請求，Demo 時也多一個網址）。

## R-20 CI

- **Decision**：`.github/workflows/ci.yml`，在 Pull Request 與推送到 `main` 時執行：`npm ci` →
  `npm run check:secrets` → `npm run typecheck` → `npm test` → `npm run build` →
  `npx playwright install --with-deps chromium` → `npm run test:e2e`。使用 `actions/setup-node` 與 npm 快取，
  Node 版本 22。CI 不設定任何 Google 憑證。
- **Rationale**：每個 PR 都自動驗證；審查者看得到測試結果，不必在本機重跑。
- **Alternatives considered**：只在本機測試（審查時無法確認）。

## R-21 機敏資料檢查

- **Decision**：`scripts/check-secrets.mjs`，以 `git ls-files` 列出要檢查的檔案（含已暫存的新檔），搜尋私鑰開頭
  （`-----BEGIN ... PRIVATE KEY-----`）、金鑰檔的 private_key 欄位（值必須是 PEM 私鑰，測試用的假金鑰檔不會被誤判）、
  GitHub 權杖（`ghp_`、`github_pat_`）、Anthropic 金鑰（`sk-ant-`）、Google API 金鑰（`AIza` 開頭）等樣式。權杖類樣式的
  前綴後面必須接著足夠長度的金鑰字元，避免 AI 對話紀錄中出現的檢查指令本身被誤判；PEM 的本體在標記的下一行，
  所以標記本身就算命中，文件需要提到時改寫成文字說明。找到就列出檔名與行號並以非 0 結束。
  `npm run check:secrets` 在 Windows、macOS、Linux 都能執行。
- **Rationale**：憲章原則五要求提交 AI 對話紀錄前先檢查；組員用 Windows，沒有 grep，需要跨平台的指令。
- **Alternatives considered**：gitleaks（要另外安裝執行檔）；GitHub secret scanning（私有儲存庫需要付費方案）。

## R-22 識別碼、時間與綁定位址

- **Decision**：題目集與預覽的編號用 `crypto.randomUUID()`；時間以 ISO 8601（UTC）保存，畫面以台北時間顯示。
  同名題目集的名稱後面加上匯入時間，例如「計算機概論學習單 - 學習單（2026-10-21 14:30）」。伺服器預設只綁定
  `127.0.0.1`，其他電腦無法連線（D10、共同需求基準第 6 節）；需要時可用 `HOST` 調整。
- **Rationale**：不需要額外套件；只在本機開放，降低課堂網路上的風險。
- **Alternatives considered**：遞增編號（多個檔案同時寫入時需要鎖定）；綁定 `0.0.0.0`（同一網路的人都能連線）。
