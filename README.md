# Vibe Coding 課堂搶答系統（SpecKit 組）

NCU SE6005 2026 軟體工程期末專題。本儲存庫存放 SpecKit 小組的系統與文件，以 **SpecKit + Claude Code** 進行規格驅動開發，並依課程要求導入 Diagram First（PlantUML）。

> 目前狀態（2026-11-29）：憲章已建立（PR #4）；001～005 已實作並通過自動測試（001 PR #6、002 PR #8、003 PR #9、005 PR #11、004 PR #10，等待組員審查與人工測試）；
> 依共同需求基準 v0.7，E4-1 判錯遞補、E4-2 倒數計時（006）與 E4-4 .xlsx 備援延期。
> 006 之後在 `006-judging-timer` 分支上實作完成（2026-11-29），**不合併到 main**；繳交的 main 仍是 001～005。

## 文件導覽

| 文件 | 位置 |
|---|---|
| **開發路線圖（時程、關卡、分工）** | [docs/team/開發路線圖.md](docs/team/開發路線圖.md) |
| 共同需求基準（與 OpenSpec 組共用的需求編號） | [docs/共同需求基準.md](docs/共同需求基準.md) |
| 需求追溯表（需求 → spec → 程式 → 測試） | [docs/traceability.md](docs/traceability.md) |
| 組員上手指南（第一週要做的事、審 PR、勾 checklist） | [docs/team/組員上手指南.md](docs/team/組員上手指南.md) |
| 大組會議決策單 | [docs/team/大組會議決策單.md](docs/team/大組會議決策單.md) |
| 技術驗證紀錄（plan 之前先做的小實驗與結論） | [docs/team/技術驗證紀錄.md](docs/team/技術驗證紀錄.md) |
| Demo 影片與繳交規劃（影片分鏡、繳交表單、送出前檢查） | [docs/team/Demo與繳交規劃.md](docs/team/Demo與繳交規劃.md) |
| OpenSpec 組起步指南（六個 change 的提示詞與跨組對照） | [docs/team/OpenSpec組起步指南.md](docs/team/OpenSpec組起步指南.md) |
| 實作方法與心得（繳交表單的系統簡述與實作方法草稿） | [docs/team/實作方法與心得.md](docs/team/實作方法與心得.md) |
| SpecKit 開發手冊 | [docs/team/SpecKit開發手冊.md](docs/team/SpecKit開發手冊.md) |
| 各步驟提示詞草稿（含 001～006 的 specify 提示詞） | [docs/team/SpecKit提示詞草稿.md](docs/team/SpecKit提示詞草稿.md) |
| 期末專題研究與方案建議 | [docs/team/期末專題研究與方案建議.md](docs/team/期末專題研究與方案建議.md) |
| 憲章 | [.specify/memory/constitution.md](.specify/memory/constitution.md) |
| 子功能規格（spec、plan、tasks…） | `specs/` |
| 圖表（.puml 與 PNG） | [diagrams/](diagrams/) |
| 人工測試紀錄 | [docs/manual-tests/](docs/manual-tests/) |
| AI 對話紀錄 | [docs/ai-logs/](docs/ai-logs/) |
| Guided Notes 測試資料（T1～T5 與預期解析結果） | [tests/fixtures/guided-notes/](tests/fixtures/guided-notes/) |

## 子功能規劃

| 編號 | 子功能 | 負責 |
|---|---|---|
| 001 | Guided Notes 匯入 | A |
| 002 | 活動與即時同步 | B |
| 003 | 搶答作答與判定 | B |
| 004 | 結果與匯出 | A |
| 005 | 公平機制 | B |
| 006 | 判錯遞補與倒數計時（依共同需求基準 v0.7 延期；在 `006-judging-timer` 分支上實作，不合併到 main） | A |

## 開發環境（Windows）

| 工具 | 安裝或確認方式 |
|---|---|
| Git | `git --version` |
| Node.js 22.22 以上與 npm | `node --version` |
| Python 3.11 以上與 uv | `uv --version` |
| specify-cli 1.2.1 | `uv tool install specify-cli==1.2.1`，確認：`specify version` |
| Claude Code | `claude --version` |
| Java 17 以上（PlantUML 用） | 確認：`java -version`；沒有的話 `winget install -e --id EclipseAdoptium.Temurin.21.JRE` |
| plantuml.jar | 從 PlantUML 的 GitHub Releases 下載，改名為 `plantuml.jar` 放在儲存庫根目錄（不進版控） |

產生圖表：

```powershell
java -jar plantuml.jar "./diagrams/*.puml"
```

### 執行系統

第一次使用：

```powershell
npm install
Copy-Item .env.example .env   # 依需要修改
```

| 用途 | 指令 | 說明 |
|---|---|---|
| 開發 | `npm run dev` | 前端 http://127.0.0.1:5173 （修改後自動重新整理），API 轉給 3000 的伺服器 |
| 正式執行 | `npm run build`，再 `npm start` | 只用一個連接埠：http://127.0.0.1:3000 （首頁選擇身分：老師、學生、大螢幕） |
| 自動測試 | `npm test` | shared、server、web 三個套件，不連線到 Google |
| 型別檢查 | `npm run typecheck` | |
| 端對端測試 | `npm run test:e2e` | 第一次先執行 `npx playwright install chromium`；會自動建置並在 3100 啟動 |
| 機敏資料檢查 | `npm run check:secrets` | 提交前執行，確認沒有金鑰或密碼進入儲存庫 |

`.env` 的設定（範本見 [.env.example](.env.example)）：

| 變數 | 預設 | 說明 |
|---|---|---|
| `PORT`、`HOST` | `3000`、`127.0.0.1` | 伺服器位址；要讓同一網路的其他電腦連線時 `HOST` 改成 `0.0.0.0` |
| `DATA_DIR` | `data` | 題目集、活動與作答紀錄的資料夾（相對於 repo 根目錄，不進版控），內容見下方說明 |
| `LOG_LEVEL` | `info` | 記錄等級 |
| `TEACHER_PIN` | （空白） | 老師 PIN；空白時每次啟動產生新的 6 位數 PIN 並顯示在終端機。要固定時填 4～32 個字元（不能有空白） |
| `GOOGLE_APPLICATION_CREDENTIALS` | （空白） | Google 服務帳號金鑰檔的**完整路徑**；空白時 Google 匯入與匯出到試算表停用（仍可下載 CSV）。匯出時試算表要以「編輯者」共用給服務帳號 |
| `GN_NUMBER_KEYWORDS`、`GN_QUESTION_KEYWORDS`、`GN_ANSWER_KEYWORDS` | `題號`、`題目`、`作答` | 辨識學習單表頭的關鍵字，多個用逗號分隔 |

`DATA_DIR` 資料夾的內容：

| 位置 | 內容 |
|---|---|
| `question-sets/` | 匯入的題目集（`<編號>.json`）與原始的學習單檔案 |
| `activities/<活動編號>.json` | 活動：名稱、組別、目前階段、題目集副本 |
| `activities/<活動編號>.events.jsonl` | 作答事件紀錄：每一行是一筆提交（包括被拒收的），有伺服器收到的序號、答案原文與正規化後的答案、判定結果 |
| `exports/<活動編號>.json` | 匯出到試算表的備份：第一次匯出前每個作答格的原值、最後一次寫入的內容、每次匯出與還原的時間與格數（「還原」用） |

作答事件紀錄**只增不改，不要手動修改**。重新啟動時依這個檔案還原各組的作答、順位與成功組；
中間任何一行無效或前後不一致時，該活動會被略過（檔案保留，終端機列出檔名）。
只有最後一行寫到一半（例如寫入時當機或停電）會自動截掉這一行，前面的紀錄照常讀回。

### 頁面與老師 PIN

| 網址 | 誰使用 | 說明 |
|---|---|---|
| `/` | 所有人 | 選擇身分：老師、學生、大螢幕 |
| `/teacher` | 老師 | 先輸入老師 PIN；匯入學習單、建立活動（選擇排名規則：純速度或均分上限，開始前可以更改）、開始與結束搶答，看各組的作答與順位（均分上限時另有跳過與遞補說明）、切換學生頁的題目敘述；結束後看每題結果、下載結果 CSV、把成功組答案匯出到原 Google 試算表（先預覽、可還原） |
| `/student` | 學生 | 輸入活動代碼並選擇組別；畫面顯示本次的排名規則；搶答中每題作答一次，送出後同組的頁面都會看到；結束後看到每題的成功組與答案（其他組只顯示順位）；身分只存在這個分頁，重新整理後仍是原本的組別與已送出的答案 |
| `/screen` | 教室大螢幕 | 輸入活動代碼後以大字顯示代碼、階段、組別與排名規則；搶答中顯示每題已送出組數（沒有組名與答案），結束後顯示與學生相同的結果；不需要 PIN，沒有任何控制項 |

啟動後終端機會顯示：系統網址、Google 匯入是否啟用、讀回的活動數量（有無法讀取的活動檔案時另外列出檔名，檔案仍保留），
以及老師 PIN：

- 沒有設定 `TEACHER_PIN`：顯示「老師 PIN（本次啟動產生）：xxxxxx」，每次啟動都不同。
- 有設定 `TEACHER_PIN`：只顯示「已由 .env 的 TEACHER_PIN 設定」，不會印出 PIN；PIN 也不會寫進 log。

老師通過 PIN 後的身分只存在該分頁，伺服器重新啟動後要重新輸入 PIN；活動、學生的組別與目前階段都會保留。
要讓學生用自己的電腦或手機連線時，`.env` 設定 `HOST=0.0.0.0`，並**設定較長的 `TEACHER_PIN`**（同一網路的人都能連到老師頁面）；
學生開啟老師電腦的區網位址，例如 `http://192.168.1.23:3000`（Windows 防火牆第一次可能詢問是否允許）。

Google 試算表匯入需要服務帳號：依[開發手冊](docs/team/SpecKit開發手冊.md) 3.4 建立，金鑰檔放在 repo **以外**（例如 `C:\Users\<你的帳號>\.secrets\buzzer-sa.json`），
把學習單試算表「共用」給服務帳號的 email（權限設為編輯者），再設定 `GOOGLE_APPLICATION_CREDENTIALS` 並重新啟動。啟動時終端機會顯示 Google 匯入是否啟用。
金鑰檔與金鑰內容不得進入儲存庫，也不要貼進 AI 對話。

## 每個子功能的開發流程

1. `git switch main`、`git pull`
2. 在 Claude Code 依序執行 `/speckit-specify` → `/speckit-clarify` → `/speckit-plan` → `/speckit-checklist` → `/speckit-tasks` → `/speckit-analyze`
3. 推上分支、開 Draft PR，請組員審查文件
4. `/speckit-implement`（一次一個 Phase）→ 圖表一致性驗證 → `/speckit-converge`，直到 Converged
5. 組員完成人工測試、存好 AI 對話紀錄後，PR 改為 Ready，審查通過再合併

詳細步驟與提示詞見 [開發手冊](docs/team/SpecKit開發手冊.md)。

## 協作規則

- `main` 一律經 Pull Request、另一位組員核准後才合併；合併時選「Create a merge commit」
- 執行 `/speckit-specify` 時，提示詞開頭寫上分支名與 specs 目錄名（見[開發路線圖](docs/team/開發路線圖.md)第 1 節）
- commit 訊息標明子功能編號，例如 `docs(001): …`、`feat(001): …`、`fix(003): …`
- Google 服務帳號金鑰等機敏資料不得進入儲存庫，也不要貼進 AI 對話
- 推到 GitHub 的內容使用繁體中文
- 需求有任何變更，先更新共同需求基準並通知 OpenSpec 組

## 組員

| 小組 | 姓名 | GitHub | 負責子功能 |
|---|---|---|---|
| SpecKit | | | |
| SpecKit | | | |
| OpenSpec | | | |
| OpenSpec | | | |
