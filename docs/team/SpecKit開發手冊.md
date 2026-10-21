# SpecKit 組開發手冊：課堂搶答系統

> 撰寫日期：2026-10-21　｜　適用：SpecKit 小組（2 人），方案二，Claude Code + SpecKit（specify 1.2.1）
> 配套文件：[共同需求基準.md](../共同需求基準.md)（兩組共用的需求編號）、[SpecKit提示詞草稿.md](./SpecKit提示詞草稿.md)（每一步可複製的提示詞）、[期末專題研究與方案建議.md](./期末專題研究與方案建議.md)（整體研究）

---

## 0. 結論：怎麼開發最好

1. **每個子功能都走 SpecKit 的完整路徑**：specify → clarify → plan → checklist → tasks → analyze → implement → converge。文件佔 30%，完整路徑產出的文件最齊，而且 checklist 是現成的「人工審查證據」。
2. **拆成 6 個子功能，先做最容易出錯的「匯入」**。匯入是助教一定會換表測試的地方，越早做、測得越久越好；它的 plan 同時定下全專案的技術架構。
3. **兩個人按領域分工，平行開發**：A 負責「試算表進出」（匯入、結果與匯出、判錯與計時），B 負責「即時互動」（活動同步、搶答判定、公平機制）。
4. **Diagram First 當成真正的設計工具來用**：specify 時畫邏輯圖，plan 以圖為藍圖，implement 後做一次「圖與程式是否一致」的驗證並寫成文件。這正是 SpecKit 組被檢查的「圖表」。
5. **每一步都留下證據**：文件審查（checklist 勾選）、人工測試紀錄、AI 對話紀錄、PR review。這些同時支撐文件分、組員貢獻分和 GitHub 協作加分。

---

## 1. 現在的 SpecKit 和教材有哪些不同（已查證）

| 項目 | 現況 | 對我們的影響 |
|---|---|---|
| Claude Code 指令名稱 | 安裝成技能，放在 `.claude/skills/speckit-<指令>/SKILL.md`，在 Claude Code 裡用 `/speckit-specify` 這種**連字號**形式呼叫 | 教材裡 Codex 的 `$speckit-specify`，換成 `/speckit-specify`。若你的 Claude Code 顯示的是 `/speckit.specify`，就用顯示的那個 |
| 初始化 | `specify init --here --integration claude --script ps` | 與教材相同，只是把 `codex` 換成 `claude` |
| 完整路徑 | constitution、specify、clarify、plan、**checklist**、tasks、analyze、implement、converge | checklist 是教材沒講的一步：產生「需求品質檢查表」，**由審查人勾選**，勾選代表「需求寫得夠好」，不代表「做完了」 |
| specify | 自動建 `specs/NNN-簡短名稱/`，寫 `spec.md` 和 `checklists/requirements.md`；最多保留 3 個 `[NEEDS CLARIFICATION]` | 我們的提示詞要把需求寫清楚，減少待澄清項 |
| plan | 產出 `plan.md`、`research.md`、`data-model.md`、`contracts/`、`quickstart.md`，並做 constitution 檢查，違反原則會報錯 | constitution 寫得好，plan 會自動幫我們守規矩 |
| analyze | 只讀，不改檔，列出 spec / plan / tasks 之間的衝突與缺漏 | 修正後再跑一次，直到沒有嚴重問題 |
| converge | 比對程式與文件，只會在 `tasks.md` 末尾追加「補漏任務」；已一致時檔案完全不動，回報 Converged | implement 與 converge 交替跑，直到 Converged |
| **目前在做哪個子功能** | 由 `.specify/feature.json` 決定（或環境變數 `SPECIFY_FEATURE_DIRECTORY`），**不看 Git 分支** | 切換分支後，feature.json 不會自己跟著變。每次下指令前先確認它指向對的子功能（教材也特別提醒過）。它是每台電腦自己的狀態，已被 `.specify/.gitignore` 排除、不會提交，所以兩個人的 feature.json 不會互相衝突 |
| Git 分支 | 內建的 git 擴充需要在 init 時用 `--extension git` 加裝；裝了之後每次 specify 前會自動建 `NNN-xxx` 分支，編號會參考遠端已有的分支 | 我們的 repo 已裝好 git 擴充；自動 commit 預設關閉，commit 由我們自己做 |
| specs 目錄 | SpecKit 官方自己的 repo 會把 `specs/` 排除在版控外 | **我們一定要把 `specs/` 提交上去**，那是被評分的文件 |

---

## 2. 開發路線總覽

```
Phase 0  環境與儲存庫（一起做，10/21–10/25）
   └─ Java + PlantUML、GCP 服務帳號、測試表、GitHub repo、specify init
Phase 1  constitution（一起做，10/25 前合併）
Phase 2  六個子功能，每個都跑一輪完整流程（10/26–11/22）
   001 匯入 ──┐
   002 活動同步 ┴─► 003 搶答判定 ─► 004 結果與匯出 ─► 005 公平機制
                                              └──────► 006 判錯與計時
Phase 3  整合、端對端測試、兩組對照、11/20 檢查點
Phase 4  方案三（若檢查點通過）、11/25 凍結、影片、繳交（11/28 前）
```

---

## 3. Phase 0：環境與儲存庫

以下指令在 **PowerShell** 裡執行。

### 3.1 確認已有工具
```powershell
claude --version
specify version
git --version
node --version
```

### 3.2 安裝 Java（Diagram First 必需）
```powershell
winget install -e --id EclipseAdoptium.Temurin.21.JRE
# 裝完重開 PowerShell
java -version
```
電腦上已經有 Java 17 以上就不必另裝（PlantUML 最低建議 Java 11）。Java 17 在中文版 Windows 的預設編碼不是 UTF-8（簡體中文版是 GBK、繁體中文版是 Big5），目前測試 UTF-8 的 .puml 中文顯示正常；萬一 PNG 出現亂碼，改用 `java -jar plantuml.jar -charset UTF-8 "./diagrams/*.puml"`。

### 3.3 下載 PlantUML
到 PlantUML 的 GitHub Releases 頁面（github.com/plantuml/plantuml/releases）下載最新版 `plantuml-1.2026.x.jar`，改名為 `plantuml.jar`，放在 repo 根目錄（會被 .gitignore 排除，每個組員各自下載）。

Windows 版 plantuml.jar 內含精簡版 Graphviz，組件圖、類別圖需要時會自動解壓，通常不必另裝。時序圖本來就不需要 Graphviz。

### 3.4 Google Cloud 服務帳號（大組只需一個人做）
1. 用**個人 Gmail** 登入 Google Cloud Console，新建一個專案。學校帳號所屬的組織可能禁止建立服務帳號金鑰。
2. 啟用 **Google Sheets API**（我們用試算表 ID 讀寫，不需要 Drive API）。
3. 建立服務帳號，新增 JSON 金鑰並下載，存到 repo 以外，例如 `C:\Users\asd\.secrets\buzzer-sa.json`。
4. 記下服務帳號的 email（`xxx@xxx.iam.gserviceaccount.com`），把每份測試表都「共享」給它，權限設為編輯者。
5. 金鑰私下傳給需要的組員，**不要放進 repo、不要貼進 Claude 對話、不要傳到群組**。

### 3.5 測試用 Guided Notes
按[共同需求基準](../共同需求基準.md)第 7 節做 T1～T5 五份表：先「建立副本」複製兩份官方範本，再改出三份變形版。每份都「下載 → Microsoft Excel (.xlsx)」一份，之後放進 repo 的 `tests/fixtures/guided-notes/`。

### 3.6 儲存庫（已建好）
儲存庫：<https://github.com/asdf243/software_engineering_NCU_project>

2026-10-21 已完成：
- 原本的 OpenSpec 午餐投票器練習備份到分支 `archive/practice-lunch-poll`，`main` 覆蓋成新的 SpecKit 專案；
- 用 specify-cli 1.2.1 執行過 `specify init --here --integration claude --script ps --ignore-agent-tools --extension git`；
- 加好 `.gitignore`、`.gitattributes`、README、PR 範本、`docs/共同需求基準.md`、`docs/team/`（本手冊與提示詞）和空的 `diagrams/`、`docs/manual-tests/`、`docs/ai-logs/`、`tests/fixtures/guided-notes/`。

**組員第一次取得專案**（PowerShell）：
```powershell
cd "C:\Users\<你的使用者名稱>\Desktop"
git clone https://github.com/asdf243/software_engineering_NCU_project.git
cd software_engineering_NCU_project
# 確認 SpecKit 技能都在
Get-ChildItem .claude\skills -Directory | Select-Object Name
```
然後按 3.3 下載 `plantuml.jar` 放到這個目錄。

**儲存庫擁有者要在 GitHub 網頁上做的設定**：
1. Settings → Collaborators：邀請組員（至少 SpecKit 組的另一位）。
2. 儲存庫目前維持**私有**（2026-10-21 決定）。免費方案的私有儲存庫不能設分支保護，所以「main 一律經 PR、組員核准後才合併」是組內約定，靠大家自律。
3. 繳交前要讓助教看得到：改成公開，或把助教加為 Collaborator（之後再決定）。

### 3.7 先測一次 PlantUML
在 repo 根目錄建 `diagrams\test.puml`，內容：
```
@startuml
skinparam defaultFontName "Microsoft JhengHei"
class 老師
class 學生
老師 --> 學生 : 測試中文
@enduml
```
然後執行：
```powershell
java -jar plantuml.jar "./diagrams/*.puml"
```
`diagrams\test.png` 出現且中文正常顯示就成功。若組件圖、類別圖報 Graphviz 錯誤，在 `@startuml` 下一行加 `!pragma layout smetana`。測試完把這兩個檔刪掉，不要提交。

> 路徑提醒：repo 放在含中文的路徑下通常沒問題。萬一某個工具因為路徑報錯，把 repo 移到純英文路徑（例如 `C:\dev\software_engineering_NCU_project`）再試。

---

## 4. Phase 1：constitution

- 用[提示詞草稿](./SpecKit提示詞草稿.md)第 1 節，在 Claude Code 裡執行 `/speckit-constitution`。
- 內容只寫「大原則」，**不寫需求細節，也不寫 React 之類的技術棧**（那是 plan 的事）。唯一例外是課程要求的 PlantUML 原則，要照附錄原文放進去。
- 產出：`.specify/memory/constitution.md`。兩個人一起審，確認十條原則都在、Diagram First 原則與附錄一致。
- 提交方式：開分支 `000-constitution` → PR → 另一人核准 → 合併。這是第一個 PR，也順便演練流程。

---

## 5. 子功能拆分與分工

| 編號 | 子功能 | 對應需求 | 負責 | 依賴 |
|---|---|---|---|---|
| 001 | Guided Notes 匯入 | R2、E1、E4-4、Q1～Q10 | A | — |
| 002 | 活動與即時同步 | R1、R3、R6、R11、D2、D5、D6 | B | 001 的技術架構 |
| 003 | 搶答作答與判定 | R4（作答狀況）、R7、R9、R10、E1、D1、D3、D4 | B | 001、002 |
| 004 | 結果與匯出 | R4（結果）、R5、R8、E2、E4-3、E4-4、Q11～Q13 | A | 001、003 |
| 005 | 公平機制 | E3、D7 | B | 003 |
| 006 | 判錯遞補與倒數計時 | E4-1、E4-2 | A | 003、004 |

> 這裡取代研究報告第 7.2 節的 5 個子功能：把原來的「公平機制與判錯遞補」拆成 005、006，讓兩個人都能平行，也多一個子功能。OpenSpec 組建議按同樣順序拆 change，方便兩組逐項對照。

**為什麼 001 先做匯入**
- 助教會換一份表測試，匯入/匯出最容易被判不合格，越早做測試越充分；
- 它是不依賴即時互動的純邏輯，適合當第一個 SpecKit 循環，熟悉流程；
- 會逼我們第一週就把 Google 服務帳號弄好，憑證問題早暴露。

**兩個人如何平行而不打架**
1. 001 的 plan 定下全專案的技術架構。A 先把 001 跑到 plan，文件 PR 儘快合併（目標 10/29）。
2. B 同時跑 002 的 specify 與 clarify（不涉及技術棧），等 001 的 plan 合併後再跑 002 的 plan，提示詞寫明「沿用 001 的架構」。
3. A 實作 001 的 Setup 與 Foundational 兩個階段（專案骨架）後先合併一次（目標 11/01），B 再開始實作 002，避免兩人各自建一套骨架。
4. **編號不要撞**：兩人不要同時執行 `/speckit-specify`。開新子功能前先 `git pull` main，執行完馬上把分支推上去。必要時用 `SPECIFY_FEATURE_DIRECTORY` 指定 `specs/00N-xxx`。

---

## 6. 每個子功能的標準流程

| 步 | 做什麼 | 誰 | 人工檢查點 |
|---|---|---|---|
| 0 | `git switch main` → `git pull`；確認 `.specify/feature.json` | 負責人 | |
| 1 | `/speckit-specify <提示詞>`：寫 spec，並畫 3 張圖、轉 PNG | 負責人 | ① 讀 spec.md 與 PNG，對照共同需求基準，看有沒有漏寫、寫錯 |
| 2 | `/speckit-clarify`：回答問題，重複到沒有疑問 | 負責人 | |
| 3 | `/speckit-plan <提示詞>` | 負責人 | ② 讀 plan.md、data-model.md、contracts/，確認沒違反 constitution、和圖一致 |
| 4 | `/speckit-checklist`：產生需求品質檢查表 | 負責人 | ③ **另一位組員**逐項勾選，這是「人工審查文件」的證據 |
| 5 | `/speckit-tasks` | 負責人 | |
| 6 | `/speckit-analyze` → 修正 → 再跑，直到沒有嚴重問題 | 負責人 | |
| 7 | commit `docs(00N): ...`，推上去，開 **Draft PR** | 負責人 | 組員可以開始看文件 |
| 8 | `/speckit-implement`，**一次只做一個 Phase**，每個 Phase 測試通過才繼續 | 負責人 | |
| 9 | 圖表一致性驗證（提示詞第 5 節），結果寫進 `specs/00N-xxx/diagram-verification.md` | 負責人 | ④ 看差異處理是否合理 |
| 10 | `/speckit-converge` → `/speckit-implement`，重複到 Converged | 負責人 | |
| 11 | 人工測試，紀錄寫進 `docs/manual-tests/00N.md`（步驟、結果、截圖） | **另一位組員** | ⑤ 實際操作一遍 |
| 12 | 用 `/export` 存對話紀錄到 `docs/ai-logs/00N/` | 負責人 | 先檢查有沒有金鑰等機密 |
| 13 | PR 改為 Ready → 組員 review → 合併；有需求變更就通知 OpenSpec 組 | 兩人 | ⑥ PR review |

---

## 7. Diagram First 怎麼落地

- **檔名**：`diagrams/00N-<簡稱>-component.puml`、`-class.puml`、`-sequence.puml`，PNG 同名同目錄。
- **specify 階段畫「邏輯圖」**：只畫領域概念與邏輯組件（例如「解析器」「題目集」「作答格」），不寫框架名稱，符合 specify 只寫「做什麼」的精神。
- **plan 階段「以圖為藍圖」**：plan 裡的模組劃分要能一一對應到圖；需要加技術細節時，先改 .puml、重新產生 PNG，並在 plan 裡寫明改了什麼。
- **implement 之後驗證**：逐項比對組件與相依方向、類別與介面、時序的訊息順序；合理的設計變更改圖，不合理的改程式；結論寫成 `diagram-verification.md`。
- **中文顯示**：每張圖加 `skinparam defaultFontName "Microsoft JhengHei"`。
- **每個子功能的圖應該畫什麼**（供審查時對照）：

| 子功能 | 組件圖重點 | 類別圖重點 | 時序圖重點 |
|---|---|---|---|
| 001 | 老師畫面 → 匯入服務 → 來源介面（試算表 / xlsx）→ 解析器 → 題目集 | 學習單、題目、小題（作答格）、儲存格位置、解析結果、解析錯誤 | 貼網址 → 讀取 → 找表頭 → 解析 → 預覽 → 確認 |
| 002 | 老師 / 學生 / 大螢幕畫面 ↔ 即時通道 ↔ 活動服務 ↔ 儲存 | 活動、階段、組別、參與者、狀態快照 | 建立活動 → 學生加入 → 開始 → 廣播 → 結束 |
| 003 | 作答畫面 → 提交管線 → 判定器 → 可見性過濾 → 推送 | 提交、事件紀錄、排名規則介面、純速度規則 | 兩組幾乎同時送出 → 伺服器排序 → 判定 → 老師矩陣更新、學生只收到自己的 |
| 004 | 結果服務 → 回寫介面（試算表 / xlsx）、CSV 匯出、大螢幕結果 | 結果、回寫計劃、備份 | 匯出 → 重新定位比對 → 預覽 → 批次寫入 → 備份 |
| 005 | 判定器 ← 可替換的排名規則 | 排名規則介面、純速度、均分上限 | 某組達上限 → 下一順位遞補 |
| 006 | 判錯服務、計時器 | 判錯紀錄、計時設定 | 老師判錯 → 重新判定 → 廣播；倒數歸零 → 自動結束 |

---

## 8. 技術架構（寫進 001 的 plan）

| 層 | 選擇 | 說明 |
|---|---|---|
| 語言 | TypeScript（strict）+ Node.js 22 | 前後端同語言 |
| 結構 | npm workspaces：`server/`、`web/`、`shared/` | shared 放前後端共用的型別與事件定義 |
| 後端 | Express 5 + Socket.IO 4 | Socket.IO 的「房間」很適合按角色推送 |
| 前端 | React 19 + Vite + Tailwind CSS 4 | 和 SpecKit 教材一致 |
| 試算表 | `@googleapis/sheets` + `google-auth-library` | 官方分拆套件，比完整的 `googleapis` 輕 |
| xlsx | `exceljs` | 讀寫 xlsx 並保留格式 |
| 資料 | 本機 JSON 檔（`data/`，不進版控） | 資料量很小，避免 Windows 上安裝原生模組的問題 |
| 測試 | Vitest + Playwright | Playwright 可開 3 個瀏覽器情境模擬老師 + 2 組 |

**建議的目錄結構**（實際以 plan 產出為準）：
```
software_engineering_NCU_project/
├─ .claude/skills/speckit-*/     ← specify init 產生，不要手改
├─ .specify/                     ← constitution、範本、腳本、git 擴充（feature.json 是本機狀態，不提交）
├─ specs/00N-xxx/                ← 每個子功能的 spec、plan、tasks……（必須提交）
├─ diagrams/                     ← .puml + .png
├─ server/  web/  shared/
├─ tests/fixtures/guided-notes/  ← T1～T5 的 .xlsx
├─ e2e/                          ← Playwright
├─ docs/共同需求基準.md  docs/team/（手冊、提示詞）
├─ docs/manual-tests/  docs/ai-logs/  docs/traceability.md
├─ .github/pull_request_template.md  .github/workflows/ci.yml
├─ .env.example  .gitignore  README.md  package.json
└─ plantuml.jar                  ← 不進版控
```

**幾個關鍵機制**（分散寫進各子功能的 plan）
1. **按角色過濾後才推送**：Socket.IO 分成老師房間、每組一個房間、大螢幕房間；伺服器為每個房間產生各自的狀態快照，學生房間在結束前不含別組資料（R9）。
2. **連線即同步**：任何頁面連上或重連時，伺服器先送一份完整快照，所以重新整理、中途加入都不會錯亂（R11）。
3. **每個分頁一個身分**：同一個瀏覽器的分頁共用 cookie，所以身分程式碼存在各分頁自己的 sessionStorage，這樣一台電腦開幾個分頁就能模擬幾個組（D5）。
4. **判定先後**：伺服器收到提交時給遞增序號並記下時間，寫進只增不改的事件紀錄，再交給排名規則計算（R10、D4、D11）。
5. **計時**：伺服器記錄結束時間點，客戶端用伺服器時間差計算剩餘秒數，歸零由伺服器自動結束（E4-2）。
6. **回寫**：用 Sheets API 的 `values.batchUpdate` 一次寫入；寫入前重新讀表、重新定位比對，並備份原值（Q11、Q12）。
7. **CSV**：UTF-8 加 BOM，Excel 開啟中文才不會亂碼（E2）。
8. **單一連接埠**：`npm run build` 後 `npm start`，後端同時提供頁面，Demo 與助教測試只要開一個網址。

---

## 9. GitHub 協作（加分項）

- **分支**：每個子功能一個分支（`001-guided-notes-import`……），constitution 用 `000-constitution`。
- **PR**：每個子功能一個 PR，先開 Draft 放文件，實作完成再改 Ready；PR 說明用提示詞草稿第 8 節的範本。
- **Review**：另一位組員核准才能合併（分支保護強制）。review 時留真實意見，修改紀錄本身就是「人工檢查 AI 文件」的證據。
- **CI**：001 的 Setup 階段加 GitHub Actions，在每個 PR 上跑安裝與單元測試；設為合併前必須通過。
- **Issue**（選用）：每個子功能開一個 Issue，PR 用 `Closes #n` 關聯。
- **commit 訊息**：`docs(001): ...`、`feat(001): ...`、`test(001): ...`、`fix(003): ...`。
- **每個人都用自己的 GitHub 帳號提交**，組員貢獻看得出來。

---

## 10. 測試與人工驗證

| 層級 | 內容 | 由誰 |
|---|---|---|
| 單元測試 | 解析器（T1～T5 逐條對 Q 規則）、階段狀態機、排名規則、回寫座標、CSV 格式 | AI 產生，CI 執行 |
| 整合測試 | API + Socket.IO：含「搶答中學生收不到別組資料」的斷言 | AI 產生，CI 執行 |
| 端對端 | Playwright：老師 + 2 組跑完整流程（用 xlsx 來源，不需要網路憑證） | AI 產生，本機執行 |
| Google 實測 | 用真的試算表跑匯入與回寫 | 人工，每個相關子功能至少一次 |
| 人工測試 | 照 `docs/manual-tests/00N.md` 的步驟操作並截圖 | 非負責人的組員 |
| 文件審查 | checklist 勾選、PR review 意見 | 非負責人的組員 |
| 跨組對照 | 同一份測試表在兩個系統各跑一次，結果應一致 | 大組，11/15 與 11/20 各一次 |

`docs/traceability.md`（需求追溯表）在每個子功能合併時更新一列：`需求編號 → spec 條目 → 程式模組 → 測試 → 人工測試紀錄 → 影片時間點（最後補）`。

---

## 11. AI 用量與對話紀錄

- **模型**：課程要求不要一開始用最高階模型。平時用 `/model` 選 Sonnet 跑 specify、plan、tasks、implement；analyze 或 converge 一直抓不到問題、或遇到難纏的 bug 時，再換 Opus。
- **一個對話只做一步**：每步做完先 `/export` 存檔，再 `/clear` 清空上下文，下一步重新開始。SpecKit 的文件本身就是跨對話的記憶，不需要靠長對話。
- **紀錄存放**：`docs/ai-logs/00N/<日期>-<成員>-<步驟>.md`。提交前搜一下有沒有 `private_key`、`BEGIN PRIVATE KEY` 之類的字樣。
- **不要自己改程式**：課程規定「無須自己撰寫程式碼」。發現問題就請 Claude 修，這樣紀錄裡也看得到。
- **權限提示**：Claude Code 會詢問是否允許執行指令。像 `npm test`、`java -jar plantuml.jar ...` 這類安全指令可以選「總是允許」，減少打斷。

---

## 12. SpecKit 組時程（兩人平行）

| 週 | 日期 | A（試算表進出） | B（即時互動） |
|---|---|---|---|
| W0 | 10/21–10/25 | 環境、GCP、測試表 | 環境、repo、init |
| | | 一起：共同需求基準 v1.0、constitution 合併 | |
| W1 | 10/26–11/01 | 001：specify→analyze（plan 10/29 前合併）；實作骨架階段並合併 | 002：specify、clarify；10/29 後 plan→analyze |
| W2 | 11/02–11/08 | 001：實作剩餘階段、converge、人工測試、合併 | 002：實作、converge、人工測試、合併 |
| W3 | 11/09–11/15 | 004：specify→analyze；回寫與 CSV 先做 | 003：完整一輪並合併（目標 11/13） |
| | | 004：003 合併後補完結果頁、converge、合併 | 11/15 第一次跨組對照 |
| W4 | 11/16–11/22 | 006：完整一輪 | 005：完整一輪 |
| | | 一起：端對端測試、人工驗證、**11/20 檢查點** | |
| W5 | 11/23–11/29 | 方案三項目（若通過檢查點）→ **11/25 凍結** → 錄影、README、追溯表、對話紀錄、心得、分工表 → **11/28 前送出表單** | |

---

## 13. 常見坑

| 坑 | 後果 | 預防 |
|---|---|---|
| 切了分支卻沒改 feature.json | AI 把文件寫進別的子功能 | 每次下指令前看一眼 `.specify/feature.json` |
| 兩人同時 specify | 子功能編號重複 | 先 pull、馬上 push，或用 `SPECIFY_FEATURE_DIRECTORY` |
| specs/ 被排除在版控外 | 被評分的文件沒上傳 | 檢查 .gitignore，合併前在 GitHub 網頁確認 |
| 金鑰被提交 | 違反規定 | 第一個 commit 之前就寫好 .gitignore；開啟 GitHub 的 push protection |
| 一次 implement 全部任務 | 品質差、難排錯 | 一次一個 Phase |
| 長對話做到底 | 額度用完、AI 開始忘記前面的事 | 每步 `/export` 後 `/clear` |
| 先 `/clear` 才想到要存紀錄 | 對話紀錄遺失 | 養成「先 export 再 clear」的習慣 |
| 手動修改 `.claude/skills/` 裡的 SpecKit 技能 | 之後升級會被覆蓋 | 不要改；要調整流程就寫進 constitution 或提示詞 |
| PNG 中文變方塊 | 圖表難以審查 | 設定 `defaultFontName` |
| Excel 開啟 CSV 亂碼 | Demo 難看 | CSV 加 BOM |
| 同一瀏覽器分頁互相頂掉身分 | 無法模擬多組 | 身分存在 sessionStorage |
| 兩組各改各的需求 | 功能不一致扣分 | 一律先改共同需求基準並通知對方 |

---

## 14. 你現在要做的事

1. 和組員確認：SpecKit 組的另一位是誰、TypeScript 技術棧、[共同需求基準草稿](../共同需求基準.md)（大組 4 人一起看，改成 v1.0）。
2. 按第 3 節裝 Java、下載 plantuml.jar、建 GCP 服務帳號、做 T1～T5 測試表。
3. ~~建 GitHub repo、specify init、裝 Java 與 PlantUML~~（已完成，見 3.6）。在 GitHub 網頁上完成 3.6 裡「儲存庫擁有者要做的設定」。
4. 用提示詞草稿第 1 節跑 `/speckit-constitution`。

做完第 4 步把 `.specify/memory/constitution.md` 給我看，我幫你審，然後開始 001。

---

## 參考來源

- Spec Kit 快速入門（指令順序、checklist、converge、feature.json）：https://github.github.io/spec-kit/quickstart.html
- Spec Kit Claude Code 整合（技能路徑與呼叫方式）：https://github.github.io/spec-kit/integrations/claude.html
- Spec Kit 指令參考：https://github.github.io/spec-kit/reference/agentic-sdd.html
- Spec Kit 擴充與 hooks（git 擴充）：https://github.github.io/spec-kit/reference/extensions.html
- Spec Kit 原始碼中的 specify / plan 指令範本：https://github.com/github/spec-kit/tree/main/templates/commands
- Spec Kit 的 Agentic SDLC 實踐：https://github.github.io/spec-kit/guides/agentic-sdlc.html
- AWS AI-DLC（課程 AIDLC 簡報的方法來源之一）：https://aws.amazon.com/blogs/devops/ai-driven-development-life-cycle
- PlantUML 入門與 Java 版本：https://plantuml.com/starting ；Graphviz 與 Smetana：https://plantuml.com/graphviz-dot ；命令列（萬用字元）：https://plantuml.com/command-line
- Claude Code 安裝（Windows、Git Bash）：https://code.claude.com/docs/en/setup
- Claude Code 常見問題（`/export`、`/model`）：https://support.claude.com/en/articles/14554922/claude-code-user-faq
- gspread / Google 服務帳號流程：https://docs.gspread.org/en/master/oauth2.html
- npm 套件版本（2026-10-21 查詢）：@googleapis/sheets 18.1.1、google-auth-library 11.3.1、exceljs 4.4.0、socket.io 4.8.4、vitest 5.0.5、vite 8.3.5、react 19.3.1、tailwindcss 4.3.3、express 5.3.0、@playwright/test 1.64.1
