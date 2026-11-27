# Vibe Coding 課堂搶答系統 Constitution

> SpecKit 小組的專案憲章。需求來源：`docs/共同需求基準.md`；時程、分工與命名：`docs/team/開發路線圖.md`。

## Core Principles

### 一、需求可追溯 (Requirement Traceability)

**規則**

- 每條功能需求 MUST 標註 `docs/共同需求基準.md` 的來源編號（R、E、Q、D 系列）；沒有來源編號的需求
  MUST NOT 寫進 spec。
- 本系統 MUST 與 OpenSpec 小組的系統功能一致。
- 任何需求變更 MUST 依序進行：先更新共同需求基準並經兩組同意，再修改 spec，最後才修改程式。

**理由**：兩個小組依同一份需求各自開發一套系統。來源編號是對照兩組行為、追溯文件與測試的共同語言；
先改基準才不會兩組各改各的，造成功能不一致。

### 二、文件先於程式 (Documentation Before Code)

**規則**

- 每一項程式變更 MUST 能追溯到 spec、plan、tasks 中的項目。
- 實作中發現的需求或設計變更，MUST 先回寫文件，再修改程式。
- 程式碼、文件、圖表三者不一致即視為缺陷，MUST 在合併前修正。

**理由**：文件是助教理解與評分系統的主要依據；文件與程式脫節時，審查與驗收都會失去基準。

### 三、伺服器為唯一事實來源 (Server-Authoritative State)

**規則**

- 活動階段、計時、搶答先後與成功判定 MUST 一律由伺服器決定，MUST NOT 採用客戶端時間。
- 學生端在活動結束前 MUST NOT 收到其他組別的任何作答資料。此限制 MUST 在伺服器端實施，
  不得只在畫面上隱藏。

**理由**：搶答是否公平，取決於單一且可信的先後順序。只在畫面上隱藏的資料，仍能從瀏覽器的開發者工具
讀到，不符合「結束前看不到其他組作答狀況」的要求。

### 四、不得以固定位置處理外部資料 (No Hard-Coded Cell Positions)

**規則**

- 匯入與匯出 Guided Notes 時 MUST NOT 寫死任何儲存格位置。
- 題號欄、題目欄與作答格 MUST 依表頭或標記動態定位。
- 解析與回寫 MUST 以多份不同版型的測試資料驗證，至少涵蓋官方範本與版型變形。

**理由**：課程規定不得以靜態方式匯入、匯出 Guided Notes，助教也會用另一份學習單測試；
寫死位置的做法在換表後必定失效。

### 五、機敏資料保護 (Secrets Protection)

**規則**

- 金鑰、憑證、密碼 MUST 只透過環境變數或 repo 以外的檔案提供；repo 只提供範例設定檔。
- 這類資料 MUST NOT 出現在程式碼、文件、測試資料、log、AI 對話紀錄或提交紀錄中。
- 提交 AI 對話紀錄前 MUST 先檢查其中沒有機敏資料。

**理由**：課程規定不得洩漏密碼、金鑰或任何機敏資料；外洩的服務帳號金鑰可被他人用來讀寫試算表。

### 六、測試與雙重驗證 (Testing and Dual Verification)

**規則**

- 每個功能 MUST 至少有一個正常案例與一個邊界案例的自動測試。
- 解析與判定邏輯 MUST 有單元測試。
- 跨角色的主要流程 MUST 有端對端測試（老師加至少兩組學生）。
- 每個子功能合併前 MUST 完成人工驗證，並把步驟、結果與截圖記錄在 `docs/manual-tests/`。
- 每次實作完成 MUST 回報執行的測試指令與結果。

**理由**：程式由 AI 代理產生。自動測試確保行為正確，人工驗證確保符合課堂的真實使用情境，
兩者都通過才能放心合併。

### 七、簡單、本機、可擴充 (Simple, Local, Extensible)

**規則**

- 系統 MUST 以單一程序在本機執行，一個指令即可啟動；MUST NOT 引入非必要的基礎設施。
- 設計 MUST 預留下列擴充點：可替換的排名規則、以「回合」組織題目、完整保存提交事件紀錄、
  統一的答案正規化。

**理由**：課程允許系統只在本機執行。保持簡單可以降低 Demo 與助教測試時出錯的機會；
預留擴充點則讓之後新增的功能只需加上新的實作，不必改動架構。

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
- commit 訊息 MUST 標明子功能編號，例如 `feat(001): ...`。
- 子功能的編號與名稱依 `docs/team/開發路線圖.md` 的固定名稱表，分支名稱與 specs 目錄名稱必須相同。

**理由**：拆分子功能讓兩位組員可以平行開發，並各自留下審查紀錄；固定名稱則避免平行開發時
子功能編號互相衝突。

### 十、圖表生成 (Diagram Generation)

**名稱**：PlantUML 設計優先 (Design-First with PlantUML)

**規則**

- 規格制定階段 (Specification Phase)：在 speckit.specify 階段，必須使用 PlantUML 語法生成
  組件圖 (Component diagram)、類別圖 (Class diagram) 和時序圖 (Sequence diagram)。
  這些圖表檔案 (.puml) 必須儲存在 ./diagrams/ 目錄中。
- 產物生成 (Artifact Generation)：檔案建立後，必須使用 PlantUML CLI
  (java -jar plantuml.jar "./diagrams/*.puml") 將所有 .puml 檔案轉換為 PNG 圖片，
  且輸出的圖片必須儲存在相同的目錄中。
- 規劃階段 (Planning Phase)：speckit.plan 階段必須將這些圖表作為主要藍圖，
  用以生成應用程式的架構與組件。
- 實作階段 (Implementation Phase)：在 speckit.implement 階段完成程式碼生成後，
  必須執行驗證步驟，以確保最終的程式碼與圖表完全一致。
- 補充：圖表檔名以子功能編號為前綴（例如 `001-import-class.puml`）；.puml 一律使用 UTF-8，
  並設定 `skinparam defaultFontName "Microsoft JhengHei"` 以正確顯示中文；圖表或程式需要調整時，
  先修改 .puml 並重新產生 PNG，驗證結果寫在該子功能目錄的 `diagram-verification.md`。

**理由**：課程要求 SpecKit 小組導入 Diagram First。以圖為藍圖，能在寫程式前先釐清組件、類別與
互動流程；實作後的驗證步驟則確保圖與程式不會脫節。

## Additional Constraints

- **開發方式**：課程規定採 AI 代理開發，組員不手寫程式碼。程式與文件的修改由 AI 代理執行，
  組員負責審查、決策與人工測試。
- **文件語言**：推送到 GitHub 的文件、規格、commit 訊息與 Pull Request 說明 MUST 使用繁體中文
  （台灣用語）；SpecKit 的結構標題與 MUST、SHOULD 等關鍵字保留英文。
- **開發環境**：組員使用 Windows，文件中的指令 MUST 能在 Windows PowerShell 執行。產生圖表需要
  Java 17 以上，以及放在 repo 根目錄、不進版控的 `plantuml.jar`。
- **自動測試不連外部服務**：自動測試與 CI MUST NOT 連線到真實的 Google 服務，改用
  `tests/fixtures/` 中的測試資料；真實的試算表只用於人工測試。
- **AI 對話紀錄**：每個 SpecKit 步驟的 AI 對話 MUST 匯出到 `docs/ai-logs/<子功能編號>/`，
  作為繳交的開發紀錄。

## Development Workflow

- 每個子功能依序執行 specify → clarify → plan → checklist → tasks → analyze → implement → converge。
- 品質關卡：
  1. checklist MUST 由非負責人的組員逐項勾選完畢，該子功能才可以合併到 main。
     implement 可以在勾選前開始；勾選時發現的需求問題，依原則二先修改文件，再修改程式與測試。
  2. analyze MUST 沒有 CRITICAL 等級的問題。
  3. implement 一次只做一個 Phase，該 Phase 的測試通過後才能進入下一個。
  4. converge MUST 回報 Converged，且已完成圖表一致性驗證並寫成 `diagram-verification.md`。
  5. 人工測試紀錄、AI 對話紀錄與需求追溯表 MUST 在合併前更新。
- 合併：Pull Request 經另一位組員 Approve 後，以 merge commit 合併，不使用 squash。

## Governance

- 本憲章優先於其他慣例；與其他文件衝突時，以本憲章為準。
- 修改憲章 MUST 經兩位組員同意，並依語意化版本更新版本號：移除或重新定義原則為 MAJOR，
  新增原則或大幅擴充為 MINOR，文字修正為 PATCH。每次修改都要記錄原因與日期。
- 每次 `/speckit-plan` 的 Constitution Check 與每次 Pull Request 審查，MUST 檢查是否符合本憲章。
  違反原則時，必須在 plan 的 Complexity Tracking 說明理由並經組員同意，否則不得合併。

**修訂紀錄**（憲章合併生效前的修訂，版本維持 1.0.0）：

- 2026-10-22：品質關卡 1 加入 Setup Phase 例外，組員勾選 checklist 之前可以先建立專案骨架與 CI。
- 2026-10-22：品質關卡 1 改為「勾選完畢才可以合併」。組員暫時沒有時間勾選，為了不讓實作停擺，
  勾選移到合併前；非負責人組員的文件審查仍是合併的必要條件，Setup Phase 例外因此不再需要。

**Version**: 1.0.0 | **Ratified**: 2026-10-21 | **Last Amended**: 2026-10-22
