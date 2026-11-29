# Vibe Coding 課堂搶答系統（SpecKit 組）

NCU SE6005 2026 軟體工程期末專題。本儲存庫存放 SpecKit 小組的系統與文件，以 **SpecKit + Claude Code** 進行規格驅動開發，並依課程要求導入 Diagram First（PlantUML）。

> 目前狀態：已完成 SpecKit 初始化，尚未建立 constitution 與任何子功能。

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
| 憲章 | `.specify/memory/constitution.md`（待建立） |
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
| 006 | 判錯遞補與倒數計時（延期，本次不實作） | A |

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
