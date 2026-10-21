# SpecKit 組提示詞草稿

> 用法：在 repo 根目錄開 Claude Code，複製對應區塊整段貼上執行。提示詞用**繁體中文**，這樣 AI 產出的文件也是繁體，方便助教閱讀。
> 每一步做完：先 `/export` 存對話紀錄，再 `/clear`，再進行下一步。
> `<尖括號>` 是要替換的地方。若你的 Claude Code 裡指令顯示為 `/speckit.xxx`，就把 `/speckit-xxx` 換成顯示的寫法。
> 配套：[SpecKit開發手冊.md](./SpecKit開發手冊.md)、[共同需求基準.md](../共同需求基準.md)

---

## 1. constitution（全專案一次）

> 儲存庫裡已經有 `docs/共同需求基準.md`（草稿）。建議大組確認改成 v1.0 後再跑這一步。

```text
/speckit-constitution
這是「軟體工程期末專題：Vibe Coding 課堂搶答系統」的 SpecKit 小組專案，採 AI 代理開發。需求來源是 docs/共同需求基準.md。所有文件以繁體中文撰寫（SpecKit 的結構標題與 MUST、SHOULD 等關鍵字保留英文）。請依下列原則建立憲章，每條原則都寫出「規則」與「理由」，版本設為 1.0.0。憲章只寫原則，不寫具體需求，也不指定程式框架。

原則一：需求可追溯。每條功能需求必須標註 docs/共同需求基準.md 的來源編號（R、E、Q、D 系列）。本系統必須與 OpenSpec 小組的系統功能一致；任何需求變更必須先更新共同需求基準並經兩組同意，再修改 spec，最後才修改程式。

原則二：文件先於程式。每一項程式變更都必須能追溯到 spec、plan、tasks 中的項目；實作中發現的需求或設計變更，必須先回寫文件。程式碼、文件、圖表三者不一致即視為缺陷。

原則三：伺服器為唯一事實來源。活動階段、計時、搶答先後與成功判定一律由伺服器決定，不採用客戶端時間。學生端在活動結束前不得收到其他組別的任何作答資料，此限制必須在伺服器端實施，而非僅在畫面上隱藏。

原則四：不得以固定位置處理外部資料。匯入與匯出 Guided Notes 時禁止寫死任何儲存格位置，必須依表頭或標記動態定位，並以多份不同版型的測試資料驗證。

原則五：機敏資料保護。金鑰、憑證、密碼只能透過環境變數或 repo 以外的檔案提供，不得出現在程式碼、文件、測試資料、log 或提交紀錄中；repo 只提供範例設定檔。

原則六：測試與雙重驗證。每個功能至少要有一個正常案例與一個邊界案例的自動測試；解析與判定邏輯必須有單元測試；跨角色的主要流程必須有端對端測試（老師加至少兩組學生）。每個子功能合併前必須完成人工驗證，並把步驟、結果與截圖記錄在 docs/manual-tests/。每次實作完成都要回報測試指令與結果。

原則七：簡單、本機、可擴充。系統以單一程序在本機執行，一個指令即可啟動，不引入非必要的基礎設施。設計上必須預留擴充點：可替換的排名規則、以「回合」組織題目、完整保存提交事件紀錄、統一的答案正規化。

原則八：使用者體驗。介面使用繁體中文；每個錯誤都要有清楚且可據以行動的訊息；老師與大螢幕畫面必須適合教室投影。

原則九：子功能與版本控制。系統拆分為多個子功能，每個子功能有獨立的 spec、plan、tasks，在獨立分支開發，經另一位組員審查 Pull Request 後才能合併到 main。commit 訊息必須標明子功能編號，例如 feat(001): ...。子功能的編號與名稱依 docs/team/開發路線圖.md 的固定名稱表，分支名稱與 specs 目錄名稱必須相同。

原則十：圖表生成 (Diagram Generation)
名稱：PlantUML 設計優先 (Design-First with PlantUML)
規則：
規格制定階段 (Specification Phase)：在 speckit.specify 階段，必須使用 PlantUML 語法生成組件圖 (Component diagram)、類別圖 (Class diagram) 和時序圖 (Sequence diagram)。這些圖表檔案 (.puml) 必須儲存在 ./diagrams/ 目錄中。
產物生成 (Artifact Generation)：檔案建立後，必須使用 PlantUML CLI (java -jar plantuml.jar "./diagrams/*.puml") 將所有 .puml 檔案轉換為 PNG 圖片，且輸出的圖片必須儲存在相同的目錄中。
規劃階段 (Planning Phase)：speckit.plan 階段必須將這些圖表作為主要藍圖，用以生成應用程式的架構與組件。
實作階段 (Implementation Phase)：在 speckit.implement 階段完成程式碼生成後，必須執行驗證步驟，以確保最終的程式碼與圖表完全一致。
補充：圖表檔名以子功能編號為前綴（例如 001-import-class.puml）；.puml 一律使用 UTF-8，並設定 skinparam defaultFontName "Microsoft JhengHei" 以正確顯示中文；圖表或程式需要調整時，先修改 .puml 並重新產生 PNG，驗證結果寫在該子功能目錄的 diagram-verification.md。

治理：本憲章優先於其他慣例。修改憲章須兩位組員同意，依語意化版本更新版本號，並記錄修改原因與日期。
```

審查重點：十條原則都在；原則十和課程附錄一致；沒有出現 React、Express 等技術名稱。

---

## 2. 001 specify：Guided Notes 匯入

> 執行前：`git switch main` → `git pull`。提示詞開頭的兩行指定分支名與 specs 目錄名，git 擴充會照這個名稱建分支（原因見[開發路線圖](./開發路線圖.md)第 1 節）。

```text
/speckit-specify
GIT_BRANCH_NAME=001-guided-notes-import
SPECIFY_FEATURE_DIRECTORY=specs/001-guided-notes-import
建立子功能「001 Guided Notes 匯入」，對應 docs/共同需求基準.md 的 R2、E1、E4-4、Q1～Q10。

背景：老師用 Google 試算表製作填空式學習單 (Guided Notes)，在課堂搶答活動前要把題目匯入系統。系統只需要題號與每個填空格的位置，題目敘述可以順便擷取給老師參考。助教會用另一份版型不同的學習單測試，所以不能假設題目在固定的儲存格。

使用者故事：
1.（P1）老師貼上 Google 試算表網址（可選擇工作表），系統讀取後顯示預覽：總題數、每題是單題或題組（含幾個小題）、每個小題的作答格位置、題目敘述摘要與警告。老師確認後建立「題目集」，供之後的搶答活動使用。
2.（P1）系統依表頭關鍵字自動定位：找出同時包含「題號」與「作答」的表頭列，得到題號欄、題目欄與作答欄。表頭以下逐列判斷：題號欄有值是新的一題；題號欄空但同列題目欄或作答欄有內容，是上一題的下一個小題；整列空白則略過。一題有兩個以上作答格即為題組；作答格原有的「（1）」「（2）」標籤視為小題編號並保留。
3.（P2）沒有 Google 憑證時，老師可以上傳 .xlsx 檔匯入，解析規則與結果必須和 Google 試算表完全相同。
4.（P3）若作答格含有 {{答}} 標記，則以含標記的格子作為作答格，題號歸屬規則不變。

邊界與錯誤情境：
- 題號寫成 1、1.、１、Q1、第1題都要能辨識並正規化為整數。
- 作答格是合併儲存格時，以左上角為作答格位置。
- 表頭可能在任何一列，作答欄可能在任何一欄；題與題之間可能沒有空白列。
- 網址無效、沒有存取權限（訊息要顯示需要共享給哪個服務帳號 email）、找不到表頭、0 題、題號重複時，都要顯示清楚的錯誤訊息，且不建立題目集。
- 匯入只讀取試算表，絕不修改它。

驗收：以下測試資料都必須得到正確的題數與作答格位置：
- T1 官方單題範本：6 題，表頭在第 4 列，作答在 G 欄。
- T2 官方題組範本：4 題，第 1、2 題各有 2 個小題，作答格預填（1）（2）。
- T3 變形版：表頭移到第 2 列，作答欄移到 H 欄。
- T4 變形版：12 題，含一個有 3 個小題的題組，題與題之間沒有空白列。
- T5 錯誤版：缺少表頭；另一份題號重複。

非功能需求：100 題以內的學習單在 3 秒內完成匯入；預覽畫面為繁體中文。

依憲章原則十，請同時在 ./diagrams/ 產生本子功能的組件圖、類別圖、時序圖，檔名為 001-import-component.puml、001-import-class.puml、001-import-sequence.puml。圖只描述邏輯組件與領域概念，不寫框架名稱。產生後執行 java -jar plantuml.jar "./diagrams/*.puml" 轉成 PNG，並確認 PNG 都已產生。
```

審查重點：spec 裡每條需求都標了 R/E/Q 編號；T1～T5 都寫成驗收情境；三張 PNG 都打得開、中文正常。

---

## 3. 001 plan：同時定下全專案架構

```text
/speckit-plan
這是整個系統的第一個子功能，請在 plan 中同時定下全專案共用的技術架構與目錄結構，之後的子功能都會沿用。請以 ./diagrams/ 中 001 的三張圖作為主要藍圖。

技術棧：
- 語言：TypeScript（strict 模式），Node.js 22；以 npm workspaces 管理 server/、web/、shared/ 三個套件。
- 後端：Express 5 與 Socket.IO 4（即時同步在 002 才使用，本子功能先建好骨架）。
- 前端：React 19、Vite、Tailwind CSS 4，介面為繁體中文。
- shared/：前後端共用的型別與即時事件定義。
- Google 試算表：@googleapis/sheets 與 google-auth-library，以服務帳號驗證；金鑰檔路徑由環境變數 GOOGLE_APPLICATION_CREDENTIALS 指定，金鑰檔放在 repo 以外；只使用 Sheets API。
- .xlsx：exceljs。
- 資料保存：本機 JSON 檔（data/ 目錄，不進版控），透過 repository 介面存取，日後可替換。
- 測試：Vitest（單元與整合測試）、Playwright（端對端測試，後續子功能使用）；測試資料放在 tests/fixtures/guided-notes/。
- 指令：npm run dev 同時啟動前後端；npm run build 後 npm start，由後端在單一連接埠提供前端頁面；npm test 執行全部測試。
- CI：GitHub Actions，在每個 Pull Request 上安裝相依套件並執行 npm test。
- Logging：結構化 log，不得輸出金鑰或憑證內容。

架構要求：
- 讀取來源做成介面 GuidedNotesSource，Google 試算表與 .xlsx 各一個實作；兩者都先轉成相同的「儲存格網格」，再交給同一個解析器。
- 解析器是不依賴網路的純函式，Q1～Q10 每條規則都在這裡實作，並用 T1～T5 測試資料逐條測試。
- 為 004 的匯出預留：每個小題保存工作表名稱、列、欄，以及原有標籤。
- 設定：提供 .env.example；.gitignore 必須排除 .env、金鑰檔、data/、plantuml.jar、node_modules 與測試報告，但不得排除 specs/ 與 diagrams/。
- 若 plan 需要調整圖表，先修改 .puml 並重新產生 PNG，並在 plan.md 說明差異。
```

審查重點：plan 的模組能對應到圖；research.md 記錄了為什麼選這些套件；.gitignore 規則寫進 tasks。

---

## 4. implement：一次一個階段

```text
/speckit-implement
請只完成 tasks.md 中的 <Phase 編號與名稱>。完成後執行 npm test 並回報指令與結果；測試通過後停下來等我確認，不要進入下一個 Phase。過程中若發現 spec、plan 或圖表需要修改，先停下來告訴我，不要自行改需求。
```

每個階段做完：看測試結果 → 在瀏覽器實際點一下 → `git commit -m "feat(00N): <階段內容>"` → `git push`。

---

## 5. 圖表一致性驗證（implement 全部完成後）

```text
請依憲章原則十執行圖表一致性驗證：逐一比對 ./diagrams/<00N>-*.puml 與目前的程式碼，包含組件圖的組件與相依方向、類別圖的類別／介面／屬性／關係、時序圖的訊息順序，列出所有差異。合理的設計變更請更新 .puml 並重新執行 java -jar plantuml.jar "./diagrams/*.puml"；不合理的差異請修改程式並補測試。最後把驗證結果寫成 specs/<00N-子功能名稱>/diagram-verification.md，包含差異清單、處理方式與結論。
```

---

## 6. 其他步驟（不需額外提示詞）

```text
/speckit-clarify
```
```text
/speckit-checklist 請產生「需求品質」檢查表，涵蓋：完整性、可測試性、邊界情境、與 docs/共同需求基準.md 編號的對應。
```
```text
/speckit-tasks
```
```text
/speckit-analyze
```
```text
/speckit-converge
```
- clarify：AI 會問最多 5 個問題，照共同需求基準回答；基準裡沒有的，先和組員（必要時和 OpenSpec 組）討論再答。
- checklist：產出後由**另一位組員**逐項勾選。
- analyze：有嚴重問題就請 AI 修正對應文件，再跑一次。
- converge：有追加任務就再跑 implement，直到回報 Converged。

---

## 7. 後續子功能的要點（到時再寫成完整提示詞）

> 每個子功能的 specify 提示詞開頭都要寫上 `GIT_BRANCH_NAME=<名稱>` 與 `SPECIFY_FEATURE_DIRECTORY=specs/<名稱>`，名稱見[開發路線圖](./開發路線圖.md)的固定名稱表。

**後續子功能的 plan 共用開頭：**
```text
/speckit-plan
沿用 specs/001-guided-notes-import/plan.md 定下的技術架構與目錄結構；除非有明確理由並在 research.md 說明，否則不新增框架或套件。請以 ./diagrams/ 中 <00N> 的三張圖作為主要藍圖。<本子功能的技術重點>
```

| 子功能 | specify 要寫進去的重點 | plan 的技術重點 |
|---|---|---|
| 002 活動與即時同步 | 老師用題目集建立活動、設定組數與組名、取得活動程式碼；老師 PIN；學生輸入程式碼選組加入，同組可多人；三個階段與切換規則（D2）；所有頁面 1 秒內同步；重新整理、中途加入、斷線重連都回到正確階段；同一瀏覽器多分頁可以是不同組 | Socket.IO 分老師、各組、大螢幕房間；連線先送完整快照；身分存 sessionStorage；老師 PIN 由環境變數提供，未設定時啟動時隨機產生並印在終端機 |
| 003 搶答作答與判定 | 搶答中顯示題號（老師可開啟題目敘述）；題組須全部填完一起送出；每組每題只收第一筆、送出後不能改；空白拒收、上限 200 字；同組成員同步看到「已送出」；老師即時看到「題 × 組」矩陣（是否送出、順位、答案）；學生看不到別組任何資料；先後以伺服器順序判定 | 伺服器遞增序號；只增不改的事件紀錄；排名規則介面（先做「純速度」）；按角色過濾後才推送；測試要驗證學生端收到的訊息裡沒有別組資料 |
| 004 結果與匯出 | 結束後老師、學生、大螢幕顯示結果；每題成功組、答案、全部順位；匯出到原試算表（預覽 → 確認 → 寫入 → 可還原）；題組保留「（1）」標籤；匯出前重新定位比對；沒人成功的題不寫；xlsx 下載；CSV 匯出（欄位見 E2） | `values.batchUpdate` 批次寫入；回寫介面（試算表 / xlsx 各一個實作）；本機備份原值；CSV 加 BOM；大螢幕頁面 |
| 005 公平機制 | 開始前選擇「純速度」或「均分上限」；均分上限的規則（D7）；結果顯示原始順位、最終順位與跳過原因；CSV 同步輸出 | 新增排名規則實作，不改動判定流程本身；用固定的提交序列做單元測試 |
| 006 判錯遞補與倒數計時 | 結束後老師可判某題成功組為錯、可復原，系統自動遞補下一順位（仍套用 005 的規則）；開始時可設定時限，所有畫面同步倒數，歸零自動結束 | 判錯後重新計算並廣播；伺服器記錄結束時間點並自動結束；客戶端用伺服器時間差計算剩餘秒數 |

---

## 8. Pull Request 說明範本

> 可以請 Claude 在 001 的 Setup 階段建成 `.github/pull_request_template.md`。

```markdown
## 子功能
00N-<名稱>

## 對應需求
R?, E?, Q?, D?（docs/共同需求基準.md）

## 變更摘要
-

## 文件
- [ ] spec.md / plan.md / tasks.md 已更新
- [ ] 圖表已更新並重新產生 PNG
- [ ] diagram-verification.md 已完成
- [ ] analyze 無嚴重問題、converge 回報 Converged

## 測試
- 自動測試指令與結果：
- 人工測試紀錄：docs/manual-tests/00N.md

## AI 對話紀錄
docs/ai-logs/00N/

## 是否影響 OpenSpec 組
- [ ] 否
- [ ] 是，已在共同需求基準記錄並通知
```
