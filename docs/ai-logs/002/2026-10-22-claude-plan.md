# 002 plan：活動與即時同步（Claude 替搭檔 B 起草）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：使用者在 2026-10-22 表示「先繼續開發，不等寄信和開會」，並同意由 Claude 替尚未確定的搭檔 B 先起草 002 的文件。本紀錄是 002 的 /speckit-plan：先把 001 分支合併進 002 分支以沿用 001 的架構，再以研究用原型（不進 repo）驗證即時同步與重新啟動的做法，最後產生 plan、research、data-model、contracts、quickstart 並更新三張圖。

### 執行指令：Look up plan-related gates in constitution and roadmap　2026-10-22 10:19:21

```bash
git fetch -q origin && git show origin/000-constitution:.specify/memory/constitution.md | grep -nE "plan|閘|關卡|勾|實作前|Phase 2" | head -40; echo ---; git show origin/001-guided-notes-import:docs/team/開發路線圖.md 2>/dev/null | grep -nE "002|plan" | head -30
```

結果：
```
23:- 每一項程式變更 MUST 能追溯到 spec、plan、tasks 中的項目。
99:- 系統 MUST 拆分為多個子功能，每個子功能有獨立的 spec、plan、tasks，並在獨立分支開發。
117:  (java -jar plantuml.jar "./diagrams/*.puml") 將所有 .puml 檔案轉換為 PNG 圖片，
119:- 規劃階段 (Planning Phase)：speckit.plan 階段必須將這些圖表作為主要藍圖，
137:  Java 17 以上，以及放在 repo 根目錄、不進版控的 `plantuml.jar`。
145:- 每個子功能依序執行 specify → clarify → plan → checklist → tasks → analyze → implement → converge。
146:- 品質關卡：
147:  1. checklist MUST 由非負責人的組員逐項勾選完畢，才可以開始實作需求的 Phase。
148:     例外：只建立專案骨架、建置設定與 CI、不實作任何需求的 Setup Phase，可以在勾選前先進行；
149:     勾選完畢前，該子功能不得合併到 main。
161:- 每次 `/speckit-plan` 的 Constitution Check 與每次 Pull Request 審查，MUST 檢查是否符合本憲章。
162:  違反原則時，必須在 plan 的 Complexity Tracking 說明理由並經組員同意，否則不得合併。
---
15:| B：即時互動 | 待定（illdoitok 或 LaiTzuYung） | 002 活動與即時同步、003 搶答判定、005 公平機制 |
18:建議 asdf243 當 A：001 的 plan 會定下全專題的架構，是整條路線的關鍵路徑，由最熟悉需求和環境的人負責最穩。
26:   B  002 規格 ··等 G1·· plan ··等 G2·· 實作─G3─ 003 ─G4─ 005 ─┤
38:| G1 | 10/29（四） | 001 的 spec、plan、checklist、tasks 合併到 main，analyze 沒有嚴重問題 | B 跑 002 的 plan |
39:| G2 | 11/01（日） | 001 的 Setup、Foundational 兩個階段合併（專題骨架 + CI） | B 開始實作 002 |
40:| G3 | 11/08（日） | 001、002 都完成並合併 | B 開始 003，A 開始 004 |
51:| 002 | `002-activity-session` | `session` | B |
64:1. **每次 `/speckit-specify` 都寫死分支名和目錄名。** 我檢查過儲存庫裡 SpecKit 1.2.1 的腳本：分支編號會參考遠端已有的分支，但 specs 目錄的編號只看你電腦上的 `specs/`。兩個人平行時，就會出現「分支叫 002、目錄卻叫 `specs/001-…`」，合併後有兩個 001。所以 specify 提示詞的前三行固定這樣寫：
67:   GIT_BRANCH_NAME=002-activity-session
68:   SPECIFY_FEATURE_DIRECTORY=specs/002-activity-session
121:| 3 | `/speckit-plan
…（以下省略 604 字元）
```

### 執行指令：List 001 artifacts and read 001 memory　2026-10-22 10:19:33

```bash
ls docs/ai-logs/001/ specs/001-guided-notes-import/ specs/001-guided-notes-import/checklists/ && cat /tmp/claude/memory/team/silo/final-project-001.md | head -60
```

結果：
```
docs/ai-logs/001/:
2026-10-21-claude-analyze.md
2026-10-21-claude-checklist.md
2026-10-21-claude-clarify.md
2026-10-21-claude-plan.md
2026-10-21-claude-specify.md
2026-10-21-claude-tasks.md
2026-10-22-claude-implement-phase1.md

specs/001-guided-notes-import/:
checklists
contracts
data-model.md
plan.md
quickstart.md
research.md
spec.md
tasks.md

specs/001-guided-notes-import/checklists/:
requirements-quality.md
requirements.md
---
name: final-project-001
description: Status and key decisions of sub-feature 001-guided-notes-import (docs done, Phase 1 skeleton+CI done under constitution exception, Phase 2 gated on partner checklist)
metadata:
  type: project
  modified: 2026-10-22T05:54:33.372Z
---

Part of [[final-project-roadmap]]. As of 2026-10-22 05:50Z:

- Docs: spec+clarify (FR-019 skip+warn, FR-020 no in-app edit), plan (TS 6.0, Node>=22.22 because react-router 8 engines, npm workspaces @buzzer/shared|server|web, Express 5.3, Socket.IO 4.8, React 19.3+Vite 8+Tailwind 4.3+React Router 8, zod 4, pino 10, exceljs 4.4.0, @googleapis/sheets readonly, tsx runtime, JSON files in data/, Vitest 5+Playwright 1.64; jsdom pinned ^29 because jsdom 30 needs Node 22.22.2), tasks (84; T076 delete gated on decision 2-12), analyze 0 critical. FR-024/025 moved to "constitution constraints and proposals".
- 2026-10-22 decisions (user tapped the recommended options): (1) Constitution gate 1 exception (on the PR #4 branch, version kept 1.0.0): the Setup phase (skeleton + CI, no requirement co
…（以下省略 1529 字元）
```

### 執行指令：List sections of the SpecKit prompt draft　2026-10-22 10:20:05

```bash
git show origin/001-guided-notes-import:docs/team/SpecKit提示詞草稿.md | grep -n "^#" | head -40
```

結果：
```
1:# SpecKit 組提示詞草稿
10:## 1. constitution（全專案一次）
52:## 2. 001 specify：Guided Notes 匯入
93:## 3. 001 plan：同時定下全專案架構
124:## 4. implement：一次一個階段
135:## 5. 圖表一致性驗證（implement 全部完成後）
143:## 6. 其他步驟（不需額外提示詞）
167:## 7. 後續子功能的要點
188:## 8. Pull Request 說明範本
193:## 子功能
196:## 對應需求
199:## 變更摘要
202:## 文件
208:## 測試
212:## AI 對話紀錄
215:## 是否影響 OpenSpec 組
222:## 9. 002 specify：活動與即時同步
267:### 002 plan（G1 之後）
295:## 10. 003 specify：搶答作答與判定
338:### 003 plan（002 的 plan 合併之後）
363:## 11. 004 specify：結果與匯出
403:### 004 plan（001 合併之後）
427:## 12. 005 specify：公平機制
462:### 005 plan（003 合併之後）
484:## 13. 006 specify：判錯遞補與倒數計時
522:### 006 plan（003、005 的 plan 都在 main 上之後）
```

### 執行指令：Read plan prompts for 001 and 002　2026-10-22 10:20:07

```bash
git show origin/001-guided-notes-import:docs/team/SpecKit提示詞草稿.md | sed -n '93,135p;143,190p;267,295p'
```

結果：
```
## 3. 001 plan：同時定下全專案架構

'''text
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
'''

審查重點：plan 的模組能對應到圖；research.md 記錄了為什麼選這些套件；.gitignore 規則寫進 tasks。

---

## 4. implement：一次一個階段

'''text
/speckit-implement
請只完成 tasks.md 中的 <Phase 編號與名稱>。完成後執行 npm test 並回報指令與結果；測試通過後停下來等我確認，不要進入下一個 Phase。過程中若發現 spec、plan 或圖表需要修改，先停下來告訴我，不要自行改需求。
'''

每個階段做完：看測試結果 → 在瀏覽器實際點一下 → `git commit -m "feat(00N): <階段內容>"` → `git push`。

---
…（以下省略 3541 字元）
```

### 執行指令：Read the speckit-plan skill instructions　2026-10-22 10:20:24

```bash
ls .claude/skills/ && cat .claude/skills/speckit-plan/SKILL.md
```

結果：
```
speckit-analyze
speckit-checklist
speckit-clarify
speckit-constitution
speckit-converge
speckit-git-commit
speckit-git-feature
speckit-git-initialize
speckit-git-remote
speckit-git-validate
speckit-implement
speckit-plan
speckit-specify
speckit-tasks
speckit-taskstoissues
---
name: "speckit-plan"
description: "Execute the implementation planning workflow using the plan template to generate design artifacts."
argument-hint: "Optional guidance for the planning phase"
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/plan.md"
user-invocable: true
disable-model-invocation: false
---


## User Input

'''text
$ARGUMENTS
'''

You **MUST** consider the user input before proceeding (if not empty).

## Pre-Execution Checks

**Check for extension hooks (before planning)**:
- Check if `.specify/extensions.yml` exists in the project root.
- If it exists, read it and look for entries under the `hooks.before_plan` key
- If the YAML cannot be parsed or is invalid, do not skip silently: tell the user that `.specify/extensions.yml` could not be read (include the parser error) and that no hooks were checked, including any mandatory (`optional: false`) hooks registered there, then continue normally
- Filter out hooks where `enabled` is explicitly `false`. Treat hooks without an `enabled` field as enabled by default.
- For each remaining hook, do **not** attempt to interpret or evaluate hook `condition
…（以下省略 7104 字元）
```

### 進度清單　2026-10-22 10:20:33

```
先继续开发，不等寄信和开会（10/22 晚）

✓ 003～006 的 spec 起草完，各开 Draft PR（#9～#12）
✓ 001 交叉审查后的四个小修正（CI 绿）
✱ 等你点 4 张卡：004 结果显示哪些组、006 判错后要不要重算、006 时限范围、003 答案格式（平行线程那张）
✱ 替搭档 B 起草 002 的 plan（沿用 001 的架构，002 分支叠在 001 上）
○ 卡片回复后各跑一次 clarify，答案交给平行线程写进基准
```

結果：
```
Status updated.
```

### 執行指令：Switch to 002 branch and compare with 001 changes　2026-10-22 10:20:36

```bash
git checkout -q 002-activity-session && git pull -q origin 002-activity-session && git log --oneline -3 && git merge-base --is-ancestor origin/000-constitution HEAD && echo "has 000" ; git diff --stat origin/000-constitution...origin/001-guided-notes-import | tail -3; git diff --name-only origin/000-constitution...HEAD | head -30; echo; git diff --name-only origin/000-constitution...origin/001-guided-notes-import | grep -vE '^(server|web|shared|specs/001|tests|docs/ai-logs/001)/' 
```

結果：
```
f7ac075 docs(002): 加入 clarify 步驟的 AI 對話紀錄
06a5808 docs(002): clarify 組數 2～10 組、伺服器重新啟動後保留活動
7d9b7f3 docs(002): 加入 specify 步驟的 AI 對話紀錄
has 000
 web/tsconfig.json                                  |    9 +
 web/vite.config.ts                                 |   18 +
 57 files changed, 16917 insertions(+), 2 deletions(-)
diagrams/002-session-class.png
diagrams/002-session-class.puml
diagrams/002-session-component.png
diagrams/002-session-component.puml
diagrams/002-session-sequence.png
diagrams/002-session-sequence.puml
docs/ai-logs/002/2026-10-22-claude-clarify.md
docs/ai-logs/002/2026-10-22-claude-specify.md
specs/002-activity-session/checklists/requirements.md
specs/002-activity-session/spec.md

.env.example
.github/workflows/ci.yml
.gitignore
diagrams/001-import-class.png
diagrams/001-import-class.puml
diagrams/001-import-component.png
diagrams/001-import-component.puml
diagrams/001-import-sequence.png
diagrams/001-import-sequence.puml
"docs/team/\345\244\247\347\265\204\346\234\203\350\255\260\346\261\272\347\255\226\345\226\256.md"
e2e/smoke.spec.ts
package-lock.json
package.json
playwright.config.ts
scripts/check-secrets.mjs
scripts/clean-e2e-data.mjs
specs/001-guided-notes-import/checklists/requirements-quality.md
specs/001-guided-notes-import/checklists/requirements.md
specs/001-guided-notes-import/contracts/guided-notes-source.md
specs/001-guided-notes-import/contracts/parser.md
specs/001-guided-notes-import/contracts/teacher-api.md
specs/001-guided-notes-import/data-mo
…（以下省略 257 字元）
```

### 執行指令：Merge 001 into 002 and run plan setup script　2026-10-22 10:20:44

```bash
git -c user.name=Claude -c user.email=noreply@anthropic.com merge --no-ff origin/001-guided-notes-import -m "merge: 把 001 的文件與骨架帶進 002 分支，準備跑 002 的 plan

依開發路線圖，002 的 plan 要沿用 001 plan 的架構與「全專案共用約定」。
001 還沒合併到 main，所以先直接合併 001 分支；001 合併後，這個分支再合併 main 即可。

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe" && git log --oneline -2 && echo '{"feature_directory": "specs/002-activity-session"}' > .specify/feature.json && pwsh -NoProfile -File .specify/scripts/powershell/setup-plan.ps1 -Json
```

結果：
```
Merge made by the 'ort' strategy.
 .env.example                                       |   28 +
 .github/workflows/ci.yml                           |   57 +
 .gitignore                                         |    5 +-
 diagrams/001-import-class.png                      |  Bin 0 -> 308068 bytes
 diagrams/001-import-class.puml                     |  178 +
 diagrams/001-import-component.png                  |  Bin 0 -> 71303 bytes
 diagrams/001-import-component.puml                 |   67 +
 diagrams/001-import-sequence.png                   |  Bin 0 -> 144793 bytes
 diagrams/001-import-sequence.puml                  |   83 +
 docs/ai-logs/001/2026-10-21-claude-analyze.md      |  569 ++
 docs/ai-logs/001/2026-10-21-claude-checklist.md    |  268 +
 docs/ai-logs/001/2026-10-21-claude-clarify.md      |  360 +
 docs/ai-logs/001/2026-10-21-claude-plan.md         | 1398 ++++
 docs/ai-logs/001/2026-10-21-claude-specify.md      |  755 ++
 docs/ai-logs/001/2026-10-21-claude-tasks.md        |  111 +
 .../001/2026-10-22-claude-implement-phase1.md      | 2958 ++++++++
 ...255\260\346\261\272\347\255\226\345\226\256.md" |    1 +
 e2e/smoke.spec.ts                                  |   21 +
 package-lock.json                                  | 7493 ++++++++++++++++++++
 package.json                                       |   36 +
 playwright.config.ts                               |   32 +
 scripts/check-secrets.mjs                          |   77 +
 scripts/clean-e2e-data.mjs                  
…（以下省略 5454 字元）
```

### 執行指令：Check plan hooks and read plan template　2026-10-22 10:20:52

```bash
grep -nA8 -E "before_plan|after_plan" .specify/extensions.yml; echo ---; cat specs/002-activity-session/plan.md
```

結果：
```
33:  before_plan:
34-  - extension: git
35-    command: speckit.git.commit
36-    enabled: true
37-    optional: true
38-    priority: 10
39-    prompt: Commit outstanding changes before planning?
40-    description: Auto-commit before implementation planning
41-    condition: null
--
114:  after_plan:
115-  - extension: git
116-    command: speckit.git.commit
117-    enabled: true
118-    optional: true
119-    priority: 10
120-    prompt: Commit plan changes?
121-    description: Auto-commit after implementation planning
122-    condition: null
---
# Implementation Plan: [FEATURE]

**Branch**: `[###-feature-name]` | **Date**: [DATE] | **Spec**: [link]

**Input**: Feature specification from `/specs/[###-feature-name]/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

[Extract from feature spec: primary requirement + technical approach from research]

## Technical Context

<!--
  ACTION REQUIRED: Replace the content in this section with the technical details
  for the project. The structure here is presented in advisory capacity to guide
  the iteration process.
-->

**Language/Version**: [e.g., Python 3.11, Swift 5.9, Rust 1.75 or NEEDS CLARIFICATION]

**Primary Dependencies**: [e.g., FastAPI, UIKit, LLVM or NEEDS CLARIFICATION]

**Storage**: [if applicable, e.g., PostgreSQL, CoreData, files or N/A]

**Testing**: [e.g., pytest, XCTest, cargo test or NEEDS CLARIFICATION]

**Target Platfo
…（以下省略 2576 字元）
```

### 執行指令：Read the 001 plan　2026-10-22 10:20:57

```bash
cat specs/001-guided-notes-import/plan.md
```

結果：
```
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

**Language/Version**: TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.22 以上

**Primary Dependencies**：

- 後端：express 5.3、socket.io 4.8、@googleapis/sheets 18、google-auth-library 11、exceljs 4.4.0、zod 4、pino 10、tsx 4
- 前端：react 19.3、react-dom 19.3、react-router 8、vite 8、@vitejs/plugin-react 6、tailwindcss 4.3、@tailwindcss/vite 4.3
- 共用：zod 4（`shared/` 的 schema 與型別）
- 開發：typescript 6.0、vitest 5、supertest 7、@testing-library/react 16、jsdom、@playwright/test 1.64、concurrently 10、@types/node 22

**Storage**：本機 JSON 檔，`data/question-sets/<編號>.json`，.xlsx 來源另存 `<編號>.source.xlsx`（`data/` 不進版控）；
未確認的匯入預覽只存在伺服器記憶體（30 分鐘到期）

**Testing**：Vitest（單元、測試資料比對、整合、元件）、supertest（HTTP）、@testing-library/react + jsdom（元件）、
Playwright（端對端，Chromium）；測試資料 `
…（以下省略 9565 字元）
```

### 執行指令：Read the 002 spec　2026-10-22 10:20:59

```bash
cat specs/002-activity-session/spec.md
```

結果：
```
# Feature Specification: 活動與即時同步

**Feature Branch**: `002-activity-session`

**Created**: 2026-10-22

**Status**: Draft

**Input**: User description: "建立子功能「002 活動與即時同步」，對應 docs/共同需求基準.md 的 R1、R3（階段切換部分）、R6、R11、D1、D2、D5、D6、D11（以回合組織題目）。老師在課堂上用投影帶全班進行搶答活動，學生分組，用自己的電腦或手機開瀏覽器參加。老師、各組學生與教室大螢幕看到的「活動階段」必須隨時一致。題目來自 001 匯入後建立的「題目集」；本子功能負責建立活動、讓學生加入、切換階段並即時同步到所有頁面。學生作答與先後判定由 003 負責，結果內容由 004 負責，倒數計時由 006 負責，本子功能只需預留它們接上的位置。"（完整提示詞見 `docs/team/SpecKit提示詞草稿.md` 第 9 節）

> 起草說明：本 spec 由 Claude 依提示詞草稿第 9 節代為起草（使用者於 2026-10-22 決定先起草，不等搭檔 B 確定）。
> 兩個待澄清的問題已由使用者在 2026-10-22 回答（見 Clarifications）；plan 以後的步驟由 B 負責。

## Clarifications

### Session 2026-10-22

兩題都由使用者（asdf243）決定；共同需求基準 v0.5 同步修改 D6 並新增 D12。

- Q: 建立活動時，組數的上下限是多少？（FR-006） → A: 2～10 組；超出範圍時拒絕建立，並說明組數要在 2～10 組之間。
- Q: 伺服器重新啟動後，「準備中」「搶答中」與「已結束」的活動是否保留？（FR-022） → A: 全部保留。活動保存在本機檔案，
  重新啟動後每個活動回到重新啟動前的階段，學生頁面重新連線後就能繼續，不需要重新加入。

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 老師建立活動 (Priority: P1)

老師進入老師頁面時先輸入老師 PIN。通過後，老師選擇一個已建立的題目集，設定組數（2～10 組）與各組名稱（預設 4 組：
「第 1 組」～「第 4 組」），建立活動並取得一組活動代碼。活動以「回合」組織題目，本子功能只建立一個回合，包含題目集的全部題目。
新活動的階段是「準備中」。

**Why this priority**: 沒有活動，學生就沒有地方加入，後續的作答、判定、結果都無法進行；老師 PIN 是「老師與學生兩種
使用者」（R1）的基礎。

**Independent Test**: 先用 001 建立一個題目集，輸入 PIN 進入老師頁面，選擇題目集、保留預設組別建立活動，確認畫面
顯示活動代碼、4 個組別與「準備中」，而且活動出現在老師的活動清單中。

**Acceptance Scenarios**:

1. **Given** 老師尚未輸入 PIN，**When** 開啟任何老師頁面，**Then** 系統先要求輸入老師 PIN，通過前看不到任何老師功能。
2. **Given** 老師輸入錯誤的 PIN，**When** 送出，**Then** 系統顯示「PIN 不正確」，不透露正確的 PIN，仍停在輸入畫面。
3. **Gi
…（以下省略 9017 字元）
```

### 執行指令：Read 002 diagrams and the existing skeleton code　2026-10-22 10:21:00

```bash
cat diagrams/002-session-*.puml && cat server/src/app.ts server/src/index.ts server/src/realtime/socket.ts shared/src/realtime.ts shared/src/index.ts && cat web/src/App.tsx && cat .env.example && cat package.json server/package.json web/package.json shared/package.json
```

結果：
```
@startuml 002-session-class
skinparam defaultFontName "Microsoft JhengHei"
hide empty members
title 002 活動與即時同步：類別圖（領域概念）

class "活動\nActivity" as Activity {
  編號
  名稱
  建立時間
  目前階段 : 階段
  +開始(老師)
  +結束(老師)
}

class "活動代碼\nActivityCode" as ActivityCode {
  6 個字元
  不分大小寫
}

class "回合\nRound" as Round {
  順序
}

class "回合題目\nRoundQuestion" as RoundQuestion {
  題號
  類型 : 單題／題組
  小題數
  作答格資訊（給 004）
}

enum "階段\nPhase" as Phase {
  準備中
  搶答中
  已結束
}

class "階段切換紀錄\nPhaseTransition" as PhaseTransition {
  從 : 階段
  到 : 階段
  伺服器時間
}

class "組別\nGroup" as Group {
  順序
  名稱（活動內不重複）
}

abstract class "參與者\nParticipant" as Participant {
  連線狀態
  {abstract} 角色
}

class "老師\nTeacherParticipant" as TeacherP {
  已通過 PIN
}

class "學生\nStudentParticipant" as StudentP {
  所屬分頁
}

class "大螢幕\nScreenParticipant" as ScreenP {
  唯讀
}

class "狀態快照\nStateSnapshot" as Snapshot {
  活動名稱
  活動代碼
  階段
  組別清單
  題號列表
}

class "老師版快照\nTeacherSnapshot" as TeacherSnapshot {
  各組在線人數
}

class "學生版快照\nStudentSnapshot" as StudentSnapshot {
  自己的組別
}

class "大螢幕版快照\nScreenSnapshot" as ScreenSnapshot

class "題目集（001）\nQuestionSet" as QuestionSet #EEF5FF

Activity "1" *-- "1" ActivityCode
Activity "1" *-- "1..*" Round : 本次只有 1 個
Round "1" *-- "1..*" RoundQuestion
Activity "1" *-- "2..10" Group
Activity --> Phase
Activity "1" *-- "0..2" PhaseTransition
Activity ..> QuestionSet : 建立時複製題目
Participant <|-- TeacherP
Participant <|-- StudentP
Participant <|-- ScreenP
Activity "1" o-- "0..*" Participant
StudentP --> "1" Gro
…（以下省略 12381 字元）
```

### 執行指令：Get PR #7 branch and read 001 research　2026-10-22 10:21:05

```bash
gh api repos/asdf243/software_engineering_NCU_project/pulls/7 --jq .head.ref && sed -n '1,400p' specs/001-guided-notes-import/research.md
```

結果：
```
claude/project-thread-4ums9v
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
| R-21 | 機敏資料檢查 | 跨平台的 `npm run 
…（以下省略 13676 字元）
```

### 執行指令：Read 001 data model　2026-10-22 10:21:10

```bash
sed -n '1,256p' specs/001-guided-notes-import/data-model.md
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

### 執行指令：Read 001 teacher API contract and PIN-related tasks　2026-10-22 10:21:14

```bash
sed -n '1,60p' specs/001-guided-notes-import/contracts/teacher-api.md; echo ....; grep -n "PIN\|Phase 2\|T01[89]\|T02[0-9]" specs/001-guided-notes-import/tasks.md | head -40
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
…（以下省略 4798 字元）
```

## Claude　2026-10-22 10:21:15

Now the baseline (v0.6 on PR #7's branch), the decision sheet entry on PIN, and the constitution.

### 執行指令：Locate the relevant baseline items in v0.6　2026-10-22 10:21:17

```bash
git fetch -q origin claude/project-thread-4ums9v && B=origin/claude/project-thread-4ums9v; git show $B:docs/共同需求基準.md | grep -nE "^\| *(R1|R3|R6|R9|R11|D1|D2|D5|D6|D10|D11|D12|E4-3|E4-2)\b|^#|^- \*\*(R1|R3|R6|R9|R11|D1|D2|D5|D6|D10|D11|D12)" | head -60
```

結果：
```
1:# 課堂搶答系統：共同需求基準（草稿 v0.6）
9:## 1. 角色
19:## 2. 核心需求（必做）
23:| R1 | 系統有老師與學生兩種使用者 | 老師頁面需輸入老師 PIN；學生頁面看不到任何老師控制項 |
25:| R3 | 老師可開啟、結束搶答 | 「開始」後學生才能作答；「結束」後所有提交一律拒收 |
28:| R6 | 學生在搶答開始後作答 | 未開始時只看到等待畫面；開始後出現題目與輸入框 |
31:| R9 | 結束前看不到其他組作答狀況 | **伺服器**在結束前不得把其他組的任何作答資料送給學生端（不只是前端隱藏）；本組的順位與是否成功也不送，因為會透露其他組的狀況 |
33:| R11 | 同步所有使用者的活動階段 | 老師切換階段後，所有已開啟的頁面在 1 秒內切換；重新整理或中途加入也顯示目前階段 |
37:## 3. 額外需求（方案二範圍）
45:| E4-2 | 倒數計時自動結束 | 老師開始時可選「不限時」（預設）或設定時限；伺服器記錄結束時間點（開始時間 + 時限），所有畫面依伺服器時間顯示同步倒數，誤差不超過 1 秒；歸零時自動結束，老師也可以提前結束；伺服器收到時間等於或晚於結束時間點的提交一律拒收；伺服器重新啟動後依原本的結束時間點繼續，重新啟動期間已經過了結束時間點就直接結束，結束時間記為原本的結束時間點 |
46:| E4-3 | 大螢幕結果頁 | 唯讀頁面，適合投影：搶答中顯示倒數與「已送出組數」（不顯示答案，也不顯示是哪幾組送出），結束後顯示每題成功組與答案 |
51:## 4. Guided Notes 解析與回寫規則（Q 系列）
75:## 5. 設計決策（D 系列）
79:| D1 | **整份開放**：老師按「開始」後所有題目同時開放，各組可按任意順序作答；每題各自判定成功組 |
80:| D2 | 階段：準備中 → 搶答中 → 已結束；只有老師能切換；不可從「已結束」回到「搶答中」 |
83:| D5 | 學生加入方式：輸入活動代碼並選擇組別；身分存在各分頁自己的工作階段中，所以同一個瀏覽器開多個分頁可以模擬不同組 |
84:| D6 | 組數與組名由老師在建立活動時設定（預設 4 組：第 1 組～第 4 組）；組數可設 2～10 組，超出範圍時拒絕建立並說明 |
88:| D10 | 全部在本機執行，一個指令啟動，用多個瀏覽器視窗模擬老師與各組 |
89:| D11 | 預留擴充點：排名規則可替換、活動以「回合」組織題目、保存完整提交事件紀錄、答案正規化函式（為方案三準備） |
90:| D12 | 活動保存在本機檔案；伺服器重新啟動後保留所有活動，並回到重新啟動前的階段，學生重新連線即可繼續 |
94:## 6. 不在範圍內（方案二）
103:## 7. 測試用 Guided Notes
117:## 變更紀錄
```

### 執行指令：Read roles, D-series and decision sheet PIN rows　2026-10-22 10:21:22

```bash
B=origin/claude/project-thread-4ums9v; git show $B:docs/共同需求基準.md | sed -n '9,18p;75,102p'; echo ....; git show "$B:docs/team/大組會議決策單.md" | grep -nE "2-6|PIN|2-12|2-16" | head -20
```

結果：
```
## 1. 角色

| 角色 | 說明 |
|---|---|
| 老師 | 匯入題目、建立活動、開始/結束搶答、檢視作答狀況與結果、判錯、匯出 |
| 學生 | 以「組」為單位作答；同一組可以有多位學生同時登入 |
| 大螢幕 | 唯讀畫面，給教室投影用，不需登入 |

---

## 5. 設計決策（D 系列）

| 編號 | 決策 |
|---|---|
| D1 | **整份開放**：老師按「開始」後所有題目同時開放，各組可按任意順序作答；每題各自判定成功組 |
| D2 | 階段：準備中 → 搶答中 → 已結束；只有老師能切換；不可從「已結束」回到「搶答中」 |
| D3 | 每組每題只接受**第一筆**送出，送出後不能修改；空白答案（只有空白字元也算）拒收；單一答案上限 200 字，題組的每個小題各自計算，看得到的字元不論全形、半形都算 1 個字 |
| D4 | 先後判定：伺服器收到時給遞增序號；同組兩人同時送出只接受先到的一筆 |
| D5 | 學生加入方式：輸入活動代碼並選擇組別；身分存在各分頁自己的工作階段中，所以同一個瀏覽器開多個分頁可以模擬不同組 |
| D6 | 組數與組名由老師在建立活動時設定（預設 4 組：第 1 組～第 4 組）；組數可設 2～10 組，超出範圍時拒絕建立並說明 |
| D7 | 均分上限：每組在本次活動最多成功 ⌈題數 ÷ 組數⌉ 題（題數是活動的總題數，題組算 1 題，沒有人作答的題目也算；組數比題數多時上限是 1）；依伺服器序號由小到大**逐筆**處理被接受的提交（不是逐題處理）：該題還沒有成功組、而且送出的組還沒達上限，該組就成為成功組；達上限後該組的提交仍記錄順位，但被跳過，成功資格由下一順位遞補；某題所有提交都被跳過時，該題沒有成功組 |
| D8 | 學生端預設只顯示題號；老師可開啟「顯示題目敘述」 |
| D9 | 憑證：Google 服務帳號金鑰放在 repo 以外，透過環境變數指定；repo 只放範例設定檔 |
| D10 | 全部在本機執行，一個指令啟動，用多個瀏覽器視窗模擬老師與各組 |
| D11 | 預留擴充點：排名規則可替換、活動以「回合」組織題目、保存完整提交事件紀錄、答案正規化函式（為方案三準備） |
| D12 | 活動保存在本機檔案；伺服器重新啟動後保留所有活動，並回到重新啟動前的階段，學生重新連線即可繼續 |

---

## 6. 不在範圍內（方案二）

- 真正的帳號系統、密碼登入
- 可供其他裝置連線的伺服器部署
- 標準答案比對與自動判分
- 逐題模式、多回合、積分榜、回放、相似答案歸類（方案三，11/20 檢查點後再議）

---

....
61:| 2-6 | R1 | 老師身分怎麼確認？ | (a) 老師 PIN，由環境變數設定，沒設定就在啟動時隨機產生並印在終端機<br>(b) 不驗證 | (a)：滿足「兩種使用者」，又不用做帳號系統 | |
67:| 2-12 | R2 | 老師能不能刪除匯入好的題目集？（001 的 plan 檢查憲章原則一時發現基準沒有這一條） | (a) 可以，刪除前再確認一次；已被活動使用的題目集能不能刪由 002 決定<br>(b) 不提供，要清掉只能刪 `data/` 裡的檔案 | (a)：匯入測試時會累積很多題目集，老師也需要整理清單；寫進基準 v1.0 的 R2 驗收條件 | |
78:| 2-16 | E4-1、E4-2 | 判錯與倒數（006 的 spec 草稿提出） | ① 判錯以整題為單位，只能在結束
…（以下省略 220 字元）
```

### 執行指令：Read the full constitution　2026-10-22 10:21:26

```bash
sed -n '1,175p' .specify/memory/constitution.md
```

結果：
```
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
- 跨角色的主要流程 MUST 有端對端測試（老師加至
…（以下省略 3198 字元）
```

### 執行指令：Find where 001 tasks build the question set repository　2026-10-22 10:24:24

```bash
grep -nE "^## Phase|question-set-repository|json-file|writeJson|atomic|暫存檔|ConfirmDialog|確認對話框|client.ts" specs/001-guided-notes-import/tasks.md | head -40
```

結果：
```
29:## Phase 1: Setup（專案骨架與 CI，對應路線圖 G2）
67:## Phase 2: Foundational（共用型別、儲存格網格、xlsx 來源）
91:## Phase 3: User Story 2 - 版型不同的學習單也能正確辨識（Priority: P1）🎯 核心
124:## Phase 4: User Story 1 - 從 Google 試算表匯入並確認題目集（Priority: P1）
137:- [ ] T051 [P] [US1] 寫 `server/tests/unit/question-sets/json-file-question-set-repository.test.ts`：使用暫存目錄；儲存後可列出（依匯入時間由新到舊）與取得；寫入經由 `.tmp` 再改名；損毀的 JSON 檔被略過並記 log，清單其他項目正常
147:- [ ] T058 [P] [US1] 建立 `server/src/question-sets/question-set-repository.ts`（介面：`save(set, sourceFile?)`、`list()`、`get(id)`、`getSourceFile(id)`）與 `server/src/question-sets/json-file-question-set-repository.ts`（`<DATA_DIR>/question-sets/<id>.json` 與 `<id>.source.xlsx`；先寫 `.tmp` 再改名；讀取時以 zod 驗證，失敗的檔案略過並記 log）
150:- [ ] T061 [P] [US1] 建立 `web/src/api/client.ts`：型別化的 fetch 包裝，解析錯誤格式為 `{ code, message, hint }`；網路中斷時顯示「無法連線到系統，請確認系統仍在執行」
161:## Phase 5: User Story 3 - 沒有 Google 憑證時改用 .xlsx 匯入（Priority: P2）
182:## Phase 6: User Story 4 - 以 {{答}} 標記指定作答格（Priority: P3）
201:## Phase 7: Polish & Cross-Cutting Concerns
206:- [ ] T076 ⚠️ **待大組會議決策單 2-12 同意並寫進共同需求基準 v1.0 後才執行**：刪除題目集（FR-025）：儲存庫加上 `delete(id)`（同時刪除 `.json` 與 `.source.xlsx`）、`DELETE /api/teacher/question-sets/{id}`、`web/src/components/ConfirmDialog.tsx`、題目集清單的刪除按鈕（刪除前再次確認），並在 `server/tests/integration/question-sets-api.test.ts` 加入刪除成功與 `QUESTION_SET_NOT_FOUND` 的案例；完成後把 spec 的 FR-025 移回功能需求並改標基準的正式編號；大組不同意則刪除 FR-025 與本任務
```

### 執行指令：Check PlantUML, Java, Graphviz and node_modules　2026-10-22 10:26:07

```bash
ls -la plantuml*.jar 2>&1 | head -2; java -version 2>&1 | head -1; which dot; ls node_modules 2>/dev/null | head -3; node -v
```

結果：
```
-rw-r--r-- 1 root root 30020557 Oct 21 14:52 plantuml.jar
Picked up JAVA_TOOL_OPTIONS: （雲端環境的 Java 代理設定，已省略）
/usr/bin/dot
@asamuzakjp
@babel
@bramus
v22.22.0
```

### 進度清單　2026-10-22 10:26:14

```
先继续开发，不等寄信和开会（10/22 晚）

✓ 003～006 的 spec 起草完，各开 Draft PR（#9～#12）
✓ 001 交叉审查后的四个小修正（CI 绿）
✱ 等你点 4 张卡：004 结果显示哪些组、006 判错后要不要重算、006 时限范围、003 答案格式（平行线程那张）
✱ 替搭档 B 起草 002 的 plan：已把 001 合进 002 分支，读完 001 架构、基准 v0.6 和宪章，正在写 research 与设计
○ 002 plan：data-model、contracts、quickstart、更新三张图
○ AI 对话纪录、推送、更新 PR #8
○ 卡片回复后各跑一次 clarify，答案交给平行线程写进基准
```

結果：
```
Status updated.
```

### 執行指令：Check Socket.IO versions and Vite/Playwright configs　2026-10-22 10:26:15

```bash
npm view socket.io-client version time.modified 2>&1 | tail -3; npm view socket.io version 2>&1 | tail -1; grep -n '"node_modules/socket.io"' -A3 package-lock.json | head -5; cat web/vite.config.ts; cat playwright.config.ts
```

結果：
```
version = '4.8.4'
time.modified = '2026-09-25T08:35:03.208Z'
4.8.4
6227:    "node_modules/socket.io": {
6228-      "version": "4.8.4",
6229-      "resolved": "https://registry.npmjs.org/socket.io/-/socket.io-4.8.4.tgz",
6230-      "integrity": "sha512-9ZV9zg8vN8hO3Y25DhR7nUkJ1VDnBhq5O/JrXhFT9s6+F0gqytSASTHVfCFc2mJXaTfARroErplXlzFWwETZqQ==",
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 開發時前端在 5173，API 與即時連線轉給 3000 的伺服器；正式執行時由伺服器直接提供 web/dist（research R-19）。
const backend = 'http://127.0.0.1:3000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': backend,
      '/socket.io': { target: backend, ws: true },
    },
  },
});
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
    url: `
…（以下省略 184 字元）
```

### 執行指令：Set up a scratch Socket.IO spike project　2026-10-22 10:26:24

```bash
S=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/spike-002 && mkdir -p $S && cd $S && npm init -y >/dev/null && npm i socket.io@4.8.4 socket.io-client@4.8.4 >/dev/null 2>&1 && ls node_modules | grep -c . && echo ok
```

結果：
```
22
ok
Shell cwd was reset to /home/claude/software_engineering_ncu_project
```

### Write：`/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/spike-002/spike.mjs`　2026-10-22 10:26:47

結果：
```
File created successfully at: /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/spike-002/spike.mjs (file state is current in your context — no need to Read it back)
```

### 執行指令：Run the Socket.IO latency and restart spike　2026-10-22 10:26:52

```bash
S=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/spike-002 && cd $S && sed -i "s|socket.emit('teacher:watch', {}, () => {});|socket.emit('teacher:watch', {}, (a) => c.received.push(a.snapshot));|; s|socket.emit('screen:watch', {}, () => {});|socket.emit('screen:watch', {}, (a) => c.received.push(a.snapshot));|" spike.mjs && timeout 60 node spike.mjs
```

結果：
```
connected 52 / 52
running delivered 52 / 52 max ms 5
other-group payloads seen by students 0
after restart: clients with ended phase 52 / 52 within ms 1209
Shell cwd was reset to /home/claude/software_engineering_ncu_project
```

### Write：`/home/claude/software_engineering_ncu_project/specs/002-activity-session/research.md`　2026-10-22 10:28:51

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/002-activity-session/research.md (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/specs/002-activity-session/data-model.md`　2026-10-22 10:29:39

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/002-activity-session/data-model.md (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/specs/002-activity-session/contracts/http-api.md`　2026-10-22 10:30:02

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/002-activity-session/contracts/http-api.md (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/specs/002-activity-session/contracts/realtime.md`　2026-10-22 10:30:29

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/002-activity-session/contracts/realtime.md (file state is current in your context — no need to Read it back)
```

### 執行指令：Update the 002 class diagram for the plan　2026-10-22 10:30:51

```bash
python3 - <<'EOF'
import re, pathlib
p = pathlib.Path('diagrams/002-session-class.puml')
s = p.read_text(encoding='utf-8')
rep = [
("""  名稱
  建立時間
  目前階段 : 階段
  +開始(老師)""", """  名稱
  建立時間
  目前階段 : 階段
  版本（每次保存遞增）
  +開始(老師)"""),
("""class "回合題目\\nRoundQuestion" as RoundQuestion {
  題號
  類型 : 單題／題組
  小題數
  作答格資訊（給 004）
}""", """class "回合題目\\nRoundQuestion" as RoundQuestion {
  題號
  類型 : 單題／題組
  小題數
}

class "題目集副本\\nQuestionSetCopy" as QuestionSetCopy {
  題目集名稱
  來源資訊
  表頭定位
  題目（含作答格與原值，給 004）
  原始 .xlsx 副本（來源是 .xlsx 時）
}"""),
("""  從 : 階段
  到 : 階段
  伺服器時間
}""", """  從 : 階段
  到 : 階段
  伺服器時間
  發出者 : 老師頁面（006 加入「系統」）
}"""),
("""class "老師\\nTeacherParticipant" as TeacherP {
  已通過 PIN
}

class "學生\\nStudentParticipant" as StudentP {
  所屬分頁
}""", """class "老師\\nTeacherParticipant" as TeacherP {
  老師憑證（通過 PIN 後發給該分頁，
  伺服器重新啟動後失效）
}

class "學生\\nStudentParticipant" as StudentP {
  分頁代碼
  （身分存在分頁：活動代碼、組別）
}"""),
("""class "狀態快照\\nStateSnapshot" as Snapshot {
  活動名稱""", """class "狀態快照\\nStateSnapshot" as Snapshot {
  版本
  伺服器時間
  活動名稱"""),
("""Activity ..> QuestionSet : 建立時複製題目""", """Activity "1" *-- "1" QuestionSetCopy
QuestionSetCopy ..> QuestionSet : 建立活動時複製
RoundQuestion ..> QuestionSetCopy : 依題號取得題目內容"""),
]
for a,b in rep:
    assert a in s, a[:40]
    s = s.replace(a,b)
s = s.replace("""note bottom of Round
  以回合組織題目是擴充點（D11）；
  本次一個回合包含題目集全部題目（D1）。
end note""", """note bottom of Round
  以回合組織題目是擴充點（D11）；
  本次一個回合包含題目集全部題目（D1）。
end note

note bottom of QuestionSetCopy
  題目集之後被刪除也不影響活動（spec 假設）。
end note""")
p.write_text(s, encoding='utf-8')
EOF
grep -n "QuestionSetCopy\|版本\|發出者\|分頁代碼" diagrams/002-session-class.puml
```

結果：
```
11:  版本（每次保存遞增）
31:class "題目集副本\nQuestionSetCopy" as QuestionSetCopy {
49:  發出者 : 老師頁面（006 加入「系統」）
68:  分頁代碼
77:  版本
104:Activity "1" *-- "1" QuestionSetCopy
105:QuestionSetCopy ..> QuestionSet : 建立活動時複製
106:RoundQuestion ..> QuestionSetCopy : 依題號取得題目內容
132:note bottom of QuestionSetCopy
```

## Claude　2026-10-22 10:31:02

Now the component diagram.

### 執行指令：Update the 002 component diagram for the plan　2026-10-22 10:31:11

```bash
python3 - <<'EOF'
import pathlib
p = pathlib.Path('diagrams/002-session-component.puml')
s = p.read_text(encoding='utf-8')
rep = [
("""package "伺服器" {
  [老師身分驗證] as TeacherAuth""", """package "伺服器" {
  [老師 API\\n（/api/teacher，需老師憑證）] as TeacherApi
  [學生 API\\n（/api/student：以代碼查組別）] as StudentApi
  [老師身分驗證\\n（PIN、老師憑證）] as TeacherAuth"""),
("""  [即時通道\\n（老師、各組、大螢幕分開廣播）] as Channel""", """  [即時通道 Socket.IO\\n（老師、各組、大螢幕分開房間）] as Channel"""),
("""package "001 子功能" #EEF5FF {
  [題目集儲存庫] as QuestionSetRepo
}""", """package "001 子功能" #EEF5FF {
  [匯入與題目集的頁面和 API] as ImportFeature
  [題目集儲存庫] as QuestionSetRepo
}"""),
("""PinPage --> TeacherAuth : 驗證 PIN
CreatePage --> ActivityService : 建立活動
ControlPage --> ActivityService : 開始、結束
JoinPage --> ActivityService : 代碼 + 組別
ScreenJoin --> ActivityService : 代碼

ActivityService --> TeacherAuth : 老師操作先確認身分""", """PinPage --> TeacherApi : 驗證 PIN
CreatePage --> TeacherApi : 建立活動、活動清單
ControlPage --> Channel : 開始、結束（附老師憑證）
JoinPage --> StudentApi : 代碼 → 組別清單
JoinPage --> Channel : 加入（代碼、組別、分頁代碼）
ScreenJoin --> Channel : 加入（代碼）

TeacherApi --> TeacherAuth : 先確認老師憑證
TeacherApi --> ActivityService
StudentApi --> ActivityService
Channel --> TeacherAuth : 老師事件先確認身分
Channel --> ActivityService : 加入、切換階段
ImportFeature --> TeacherAuth : 同樣需要老師憑證"""),
("""ActivityService --> Snapshot : 狀態改變
Snapshot --> Channel : 老師版、各組版、大螢幕版""", """ActivityService --> Snapshot : 保存成功後
Snapshot --> Channel : 老師版、各組版、大螢幕版"""),
("""note right of TeacherAuth
  伺服器端檢查老師身分；
  畫面只是不顯示按鈕，不能取代這一步（R1）。
end note""", """note right of TeacherAuth
  伺服器端檢查老師身分；
  畫面只是不顯示按鈕，不能取代這一步（R1）。
  老師憑證只屬於通過 PIN 的分頁。
end note

note right of ActivityService
  同一個活動的操作依序處理：
  檢查 → 保存 → 更新 → 廣播。
end note"""),
]
for a,b in rep:
    assert a in s, a[:50]
    s = s.replace(a,b)
p.write_text(s, encoding='utf-8')
EOF
grep -n "TeacherApi\|StudentApi\|ImportFeature" diagrams/002-session-component.puml | head
```

結果：
```
27:  [老師 API\n（/api/teacher，需老師憑證）] as TeacherApi
28:  [學生 API\n（/api/student：以代碼查組別）] as StudentApi
40:  [匯入與題目集的頁面和 API] as ImportFeature
60:PinPage --> TeacherApi : 驗證 PIN
61:CreatePage --> TeacherApi : 建立活動、活動清單
63:JoinPage --> StudentApi : 代碼 → 組別清單
67:TeacherApi --> TeacherAuth : 先確認老師憑證
68:TeacherApi --> ActivityService
69:StudentApi --> ActivityService
72:ImportFeature --> TeacherAuth : 同樣需要老師憑證
```

### 進度清單　2026-10-22 10:31:19

```
先继续开发，不等寄信和开会（10/22 晚）

✓ 003～006 的 spec 起草完，各开 Draft PR（#9～#12）
✓ 001 交叉审查后的四个小修正（CI 绿）
✱ 等你点 4 张卡：004 结果显示哪些组、006 判错后要不要重算、006 时限范围、003 答案格式（平行线程那张）
✱ 替搭档 B 起草 002 的 plan
  ✓ 把 001 合进 002 分支，读完 001 架构、基准 v0.6 和宪章
  ✓ 用原型验证即时同步：52 个连线 5 毫秒内全部收到，伺服器重启后 1.2 秒全部回到原阶段
  ✓ research、data-model、两份 contracts
  ✱ 更新三张图、写 plan 和 quickstart
○ AI 对话纪录、推送、更新 PR #8
○ 卡片回复后各跑一次 clarify，答案交给平行线程写进基准
```

結果：
```
Status updated.
```

### 執行指令：Update the sequence diagram and re-render 002 PNGs　2026-10-22 10:31:27

```bash
python3 - <<'EOF'
import pathlib
p = pathlib.Path('diagrams/002-session-sequence.puml')
s = p.read_text(encoding='utf-8')
rep = [
("""TeacherUI -> Auth : 驗證 PIN
Auth --> TeacherUI : 通過（錯誤時只回「PIN 不正確」）
Teacher -> TeacherUI : 選擇題目集、設定組別
TeacherUI -> Service : 建立活動
Service -> Auth : 確認老師身分""", """TeacherUI -> Auth : 驗證 PIN
Auth --> TeacherUI : 通過：發給這個分頁老師憑證\\n（錯誤時只回「PIN 不正確」）
Teacher -> TeacherUI : 選擇題目集、設定組別
TeacherUI -> Service : 建立活動（附老師憑證）
Service -> Auth : 確認老師憑證"""),
("""Student -> StudentUI : 輸入代碼、選擇第 1 組
StudentUI -> Channel : 加入（代碼、組別）""", """Student -> StudentUI : 輸入代碼
StudentUI -> Service : 以代碼查詢活動與組別清單
Service --> StudentUI : 活動名稱、組別清單
Student -> StudentUI : 選擇第 1 組
StudentUI -> StudentUI : 分頁保存身分（代碼、第 1 組、分頁代碼）
StudentUI -> Channel : 加入（代碼、第 1 組、分頁代碼）"""),
("""TeacherUI -> Channel : 切換到搶答中
Channel -> Service : 切換階段
Service -> Auth : 確認老師身分""", """TeacherUI -> Channel : 切換到搶答中（老師憑證）
Channel -> Service : 切換階段
Service -> Auth : 確認老師身分"""),
("""StudentUI -> Channel : 重新連線（分頁保存的身分：代碼、第 1 組）
Channel -> Service : 取得目前狀態
Service --> Channel : 學生版快照（已結束、第 1 組）""", """StudentUI -> Channel : 重新連線後再次加入（分頁保存的身分：代碼、第 1 組）
Channel -> Service : 取得目前狀態
Service --> Channel : 學生版快照（已結束、第 1 組）"""),
("""StudentUI -> Channel : 重新連線（分頁保存的身分：代碼、第 1 組）
Channel -> Service : 取得目前狀態
Service --> Channel : 學生版快照（重新啟動前的階段、第 1 組）
Channel --> StudentUI : 回到原本的階段與組別，不需要重新加入""", """StudentUI -> Channel : 重新連線後再次加入（分頁保存的身分：代碼、第 1 組）
Channel -> Service : 取得目前狀態
Service --> Channel : 學生版快照（重新啟動前的階段、第 1 組）
Channel --> StudentUI : 回到原本的階段與組別，不需要重新選組
TeacherUI -> Channel : 重新連線（舊的老師憑證）
Channel -> Auth : 確認老師身分
Auth --> TeacherUI : 憑證已失效，請重新輸入老師 PIN"""),
]
for a,b in rep:
    assert a in s, a[:50]
    s = s.replace(a,b)
p.write_text(s, encoding='utf-8')
EOF
java -jar plantuml.jar -charset UTF-8 "./diagrams/002-*.puml" 2>&1 | grep -v JAVA_TOOL_OPTIONS; ls -la diagrams/002-*.png
```

結果：
```
-rw-r--r-- 1 root root 209221 Oct 22 10:31 diagrams/002-session-class.png
-rw-r--r-- 1 root root 145130 Oct 22 10:31 diagrams/002-session-component.png
-rw-r--r-- 1 root root 146901 Oct 22 10:31 diagrams/002-session-sequence.png
```

### 工具：Read　2026-10-22 10:31:32

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/002-session-component.png"
}
```

### 工具：Read　2026-10-22 10:31:33

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/002-session-class.png"
}
```

### 工具：Read　2026-10-22 10:31:33

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/002-session-sequence.png"
}
```

### 執行指令：Refine research notes on e2e seeding and test PIN　2026-10-22 10:32:20

```bash
python3 - <<'EOF'
import pathlib
p = pathlib.Path('specs/002-activity-session/research.md')
s = p.read_text(encoding='utf-8')
rep = [
("""  - 端對端測試需要題目集：啟動前由 `scripts/seed-e2e-data.mjs` 把 `tests/fixtures/question-sets/T2-group.json`
    （依 001 data-model 格式手寫的 T2 題目集）與 `T2-group.xlsx` 複製到 `.e2e-data/question-sets/`，
    不依賴 001 的匯入畫面；003～006 的端對端測試也使用同一份。""",
"""  - 端對端測試需要題目集：啟動前由 `scripts/seed-question-set.mjs <資料目錄>` 把
    `tests/fixtures/question-sets/T2-group.json`（依 001 data-model 格式手寫的 T2 題目集）與
    `tests/fixtures/guided-notes/T2-group.xlsx` 複製到 `<資料目錄>/question-sets/`，不依賴 001 的匯入畫面；
    003～006 的端對端測試也使用同一份。另有單元測試以 001 的 `QuestionSet` schema 驗證這份測試資料，
    001 的格式改變時會立刻發現。人工測試在 001 的匯入功能完成前，也可以用同一個指令放入題目集（quickstart）。"""),
("""  - Playwright 設定的 `webServer.env` 加上測試用的 `TEACHER_PIN`（只用於端對端測試的固定值，不是機敏資料），
    001 的端對端測試在進入匯入頁面前先輸入 PIN。""",
"""  - 端對端測試的老師 PIN 在 `playwright.config.ts` 執行時隨機產生（`process.env.E2E_TEACHER_PIN ??= …`，
    測試執行程序繼承同一個值），再經 `webServer.env` 傳給伺服器；repo 中不寫任何 PIN（憲章原則五）。
    001 的端對端測試在進入匯入頁面前先輸入 PIN，而且不能假設題目集清單一開始是空的（多了 R-11 放入的 T2 題目集）。"""),
]
for a,b in rep:
    assert a in s, a[:40]
    s = s.replace(a,b)
p.write_text(s, encoding='utf-8')
EOF
echo done
```

結果：
```
done
```

### Write：`/home/claude/software_engineering_ncu_project/specs/002-activity-session/plan.md`　2026-10-22 10:33:33

結果：
```
The file /home/claude/software_engineering_ncu_project/specs/002-activity-session/plan.md has been updated successfully. (file state is current in your context — no need to Read it back)
```

### 執行指令：Fix the screen count in the plan　2026-10-22 10:33:38

```bash
sed -i 's/本子功能新增 8 個畫面（含 PIN 畫面與身分\n選擇首頁）/X/' specs/002-activity-session/plan.md && python3 - <<'EOF'
import pathlib
p = pathlib.Path('specs/002-activity-session/plan.md')
s = p.read_text(encoding='utf-8')
a = "本子功能新增 8 個畫面（含 PIN 畫面與身分\n選擇首頁）"
assert a in s
s = s.replace(a, "本子功能新增 9 個畫面（含 PIN 畫面與身分\n選擇首頁）")
p.write_text(s, encoding='utf-8')
EOF
grep -n "9 個畫面" specs/002-activity-session/plan.md
```

結果：
```
49:**Scale/Scope**：一位老師；同時數個活動；每個活動 2～10 組、約 50 個學生頁面；本子功能新增 9 個畫面（含 PIN 畫面與身分
```

## Claude　2026-10-22 10:33:41

Now the quickstart.

### Write：`/home/claude/software_engineering_ncu_project/specs/002-activity-session/quickstart.md`　2026-10-22 10:34:13

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/002-activity-session/quickstart.md (file state is current in your context — no need to Read it back)
```

### 執行指令：Clarify how network loss is simulated in tests and manual checks　2026-10-22 10:34:29

```bash
python3 - <<'EOF'
import pathlib
p = pathlib.Path('specs/002-activity-session/quickstart.md')
s = p.read_text(encoding='utf-8')
a = """3. 第 1 組的頁面開開發者工具 → Network → 把 Throttling 設成 Offline：頁面上方出現「連線中斷，正在重新連線」。
   這時老師按「結束」。把 Offline 改回 No throttling：3 秒內頁面自動顯示「已結束」，仍是第 1 組，不需要任何操作（SC-007）。"""
b = """3. 第 1 組的頁面開開發者工具 → Network → 把 Throttling 設成 Offline：頁面上方出現「連線中斷，正在重新連線」。
   這時老師按「結束」。把 Offline 改回 No throttling：3 秒內頁面自動顯示「已結束」，仍是第 1 組，不需要任何操作（SC-007）。
   所有頁面都連到同一台電腦，關掉 Wi-Fi 不會中斷連線；有些 Chrome 版本的 Offline 也不會切斷已建立的 WebSocket，
   這時提示不會出現，改用情境 G（停止伺服器）驗證中斷提示與自動恢復，並在人工測試紀錄註明。"""
assert a in s
s = s.replace(a, b)
p.write_text(s, encoding='utf-8')

p = pathlib.Path('specs/002-activity-session/research.md')
s = p.read_text(encoding='utf-8')
a = """    - 規模：10 組 × 5 個學生連線 + 老師 + 大螢幕，切換後全部在 1 秒內收到（SC-002）。"""
b = """    - 網路中斷以關閉用戶端底層的傳輸模擬（`socket.io.engine.close()`，中斷原因是 `transport close`，用戶端會自動
      重新連線）；不用 `socket.disconnect()`，因為主動斷線不會自動重新連線。
    - 規模：10 組 × 5 個學生連線 + 老師 + 大螢幕，切換後全部在 1 秒內收到（SC-002）。"""
assert a in s
s = s.replace(a, b)
p.write_text(s, encoding='utf-8')
EOF
echo ok
```

結果：
```
ok
```

### 執行指令：Verify engine close triggers automatic reconnection　2026-10-22 10:34:36

```bash
S=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/spike-002 && cd $S && cat > reconnect.mjs <<'EOF'
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { io as connect } from 'socket.io-client';
const http = createServer(); const srv = new Server(http);
await new Promise((r) => http.listen(3998, '127.0.0.1', r));
const s = connect('http://127.0.0.1:3998', { reconnectionDelay: 500, reconnectionDelayMax: 1500, randomizationFactor: 0.3 });
let n = 0; let t;
s.on('connect', () => { n++; console.log('connect', n, t ? `after ${Date.now() - t} ms` : ''); if (n === 1) setTimeout(() => { t = Date.now(); s.io.engine.close(); }, 300); else { s.close(); srv.close(); } });
s.on('disconnect', (reason) => console.log('disconnect reason', reason));
EOF
timeout 20 node reconnect.mjs
```

結果：
```
connect 1 
disconnect reason forced close
connect 2 after 538 ms
disconnect reason io client disconnect
Shell cwd was reset to /home/claude/software_engineering_ncu_project
```

### 執行指令：Correct the disconnect reason noted in research　2026-10-22 10:34:44

```bash
python3 - <<'EOF'
import pathlib
p = pathlib.Path('specs/002-activity-session/research.md')
s = p.read_text(encoding='utf-8')
a = """    - 網路中斷以關閉用戶端底層的傳輸模擬（`socket.io.engine.close()`，中斷原因是 `transport close`，用戶端會自動
      重新連線）；不用 `socket.disconnect()`，因為主動斷線不會自動重新連線。"""
b = """    - 網路中斷以關閉用戶端底層的連線模擬（`socket.io.engine.close()`，中斷原因是 `forced close`，用戶端仍會自動重新連線；
      原型實測約 0.5 秒後重新連線）；不用 `socket.disconnect()`，因為主動斷線不會自動重新連線。"""
assert a in s
s = s.replace(a, b)
p.write_text(s, encoding='utf-8')
EOF
echo ok
```

結果：
```
ok
```

### 執行指令：Add activity-switch rule and update spec drafting note　2026-10-22 10:35:02

```bash
python3 - <<'EOF'
import pathlib
p = pathlib.Path('specs/002-activity-session/contracts/realtime.md')
s = p.read_text(encoding='utf-8')
a = """- 收到快照時，`revision` 比目前保存的小就忽略，否則整份取代（research R-04）。"""
b = """- 收到快照時，`revision` 比目前保存的小就忽略，否則整份取代（research R-04）。換到另一個活動（例如學生離開後加入
  別的活動）時，先清掉目前保存的快照與版本號。"""
assert a in s
s = s.replace(a, b)
p.write_text(s, encoding='utf-8')
p = pathlib.Path('specs/002-activity-session/spec.md')
s = p.read_text(encoding='utf-8')
a = """> 兩個待澄清的問題已由使用者在 2026-10-22 回答（見 Clarifications）；plan 以後的步驟由 B 負責。"""
b = """> 兩個待澄清的問題已由使用者在 2026-10-22 回答（見 Clarifications）。plan 也由 Claude 在 2026-10-22 先起草
> （見 [plan.md](./plan.md) 的起草說明），checklist 以後的步驟由 B 負責。"""
assert a in s
s = s.replace(a, b)
p.write_text(s, encoding='utf-8')
EOF
git status --short
```

結果：
```
M diagrams/002-session-class.png
 M diagrams/002-session-class.puml
 M diagrams/002-session-component.png
 M diagrams/002-session-component.puml
 M diagrams/002-session-sequence.png
 M diagrams/002-session-sequence.puml
 M specs/002-activity-session/spec.md
?? specs/002-activity-session/contracts/
?? specs/002-activity-session/data-model.md
?? specs/002-activity-session/plan.md
?? specs/002-activity-session/quickstart.md
?? specs/002-activity-session/research.md
```

### 執行指令：Run secret scan, typecheck and tests on the 002 branch　2026-10-22 10:35:10

```bash
python3 -c "import opencc; print('opencc ok')" 2>&1; npm run check:secrets 2>&1 | tail -2; npm run typecheck 2>&1 | tail -2; npx vitest run 2>&1 | tail -4
```

結果：
```
opencc ok

已檢查 154 個檔案，沒有發現機敏資料。
> tsc --noEmit -p tsconfig.json

      Tests  10 passed (10)
   Start at  10:35:18
   Duration  1.45s (environment 58%, tests 18%, import 14%, setup 8%, transform 2%, worker 1%)
```

### 執行指令：Scan new 002 docs for simplified or mainland wording　2026-10-22 10:35:24

```bash
python3 - <<'EOF'
import opencc, pathlib, re
conv = opencc.OpenCC('s2twp')
files = ['specs/002-activity-session/plan.md','specs/002-activity-session/research.md','specs/002-activity-session/data-model.md','specs/002-activity-session/quickstart.md','specs/002-activity-session/contracts/http-api.md','specs/002-activity-session/contracts/realtime.md','diagrams/002-session-class.puml','diagrams/002-session-component.puml','diagrams/002-session-sequence.puml','specs/002-activity-session/spec.md']
for f in files:
    for i, line in enumerate(pathlib.Path(f).read_text(encoding='utf-8').splitlines(), 1):
        if '`' in line:
            line2 = re.sub(r'`[^`]*`', '', line)
        else:
            line2 = line
        t = conv.convert(line2)
        if t != line2:
            diffs = [(a,b) for a,b in zip(line2,t) if a!=b]
            print(f, i, ''.join(a for a,_ in diffs), '->', ''.join(b for _,b in diffs))
EOF
```

結果：
```
specs/002-activity-session/plan.md 12 文件 -> 檔案
specs/002-activity-session/plan.md 18 代碼、階段「準備中」）並保存成本機 JSON 檔。學生以代碼查到組別清單後選組，身分保存在分頁的 sesionStorage， -> 程式碼、階段「準備中」）並儲存成本機 JSON 檔。學生以程式碼查到組別清單後選組，身分儲存在分頁的 essionStorag
specs/002-activity-session/plan.md 19 代碼加入。老師以 Socket.IO 送出「開始」「結束」，伺服器在同一活動的 -> 程式碼加入。老師以 Socket.IO 送出「開始」「結束」，伺服器在同一活動
specs/002-activity-session/plan.md 20 保 -> 儲
specs/002-activity-session/plan.md 33 在線 -> 線上
specs/002-activity-session/plan.md 47 保序接 -> 儲式線
specs/002-activity-session/plan.md 50 用戶端事件與 4 種伺服器事件 -> 使用者端事件與 4 種伺服器事
specs/002-activity-session/plan.md 58 代碼字元集、快照版本號等是設計細節，不是新需求 | 通過 | -> 程式碼字元集、快照版本號等是設計細節，不是新需求 | 通過 
specs/002-activity-session/plan.md 59 文件 -> 檔案
specs/002-activity-session/plan.md 63 代碼、快照過濾、PIN 與憑證都有單元測試（正常與邊界）；HTP 與 Socket.IO 整合測試涵蓋 SC-01～SC-05、SC-07、SC-08；Playwright 端對端測試為老師 + 4 組學生 + 大螢幕；quickstart 情境 A～H 人工驗證並記錄於 | 通過 | -> 程式碼、快照過濾、PIN 與憑證都有單元測試（正常與邊界）；HTP 與 Socket.IO 整合測試涵蓋 SC-01～SC-05、SC-07、SC-08；Playwright 端對端測試為老師 + 4 組學生 + 大螢幕；quickstart 情境 A～H 人工驗證並記錄於 | 通過 
specs/002-activity-session/plan.md 64 序 -> 式
specs/002-activity-session/plan.md 65 代碼在老師畫面以至少 72px、大螢幕的代碼與階段以至少 64px 顯示；連線中斷時有明確提示 |通過 | -> 程式碼在老師畫面以至少 72px、大螢幕的程式碼與階段以至少 64px 顯示；連線中斷時有明確提示| 通過
specs/002-activity-session/plan.md 81 組 -> 元
specs/002-activity-session/plan.md 84 代碼與選組；依階段顯示 | （、） | -> 程式碼與選組；依階段顯示 | （、） 
specs/002-activity-session/plan.md 85 代碼；活動資訊與階段 | 、 | -> 程式碼；活動資訊與階段 | 、 
specs/002-activity-session/plan.md 91 代碼產生器 | | -> 程式碼產生器 | 
specs/002-acti
…（以下省略 15640 字元）
```

### 執行指令：Switch to Taiwan wording for online counts and re-render diagrams　2026-10-22 10:35:37

```bash
F="specs/002-activity-session/plan.md specs/002-activity-session/research.md specs/002-activity-session/data-model.md specs/002-activity-session/quickstart.md specs/002-activity-session/contracts/http-api.md specs/002-activity-session/contracts/realtime.md specs/002-activity-session/spec.md diagrams/002-session-class.puml diagrams/002-session-component.puml diagrams/002-session-sequence.puml specs/002-activity-session/checklists/requirements.md"; grep -c "在線" $F | grep -v ":0"; sed -i 's/在線/線上/g; s/確認對話框/確認對話方塊/g' $F && grep -c "線上" $F | grep -v ":0"; java -jar plantuml.jar -charset UTF-8 "./diagrams/002-*.puml" 2>&1 | grep -v JAVA_TOOL_OPTIONS; git status --short
```

結果：
```
specs/002-activity-session/plan.md:3
specs/002-activity-session/research.md:6
specs/002-activity-session/data-model.md:2
specs/002-activity-session/quickstart.md:4
specs/002-activity-session/spec.md:3
diagrams/002-session-class.puml:1
diagrams/002-session-component.puml:1
diagrams/002-session-sequence.puml:1
specs/002-activity-session/plan.md:3
specs/002-activity-session/research.md:7
specs/002-activity-session/data-model.md:3
specs/002-activity-session/quickstart.md:4
specs/002-activity-session/spec.md:3
diagrams/002-session-class.puml:1
diagrams/002-session-component.puml:1
diagrams/002-session-sequence.puml:1
 M diagrams/002-session-class.png
 M diagrams/002-session-class.puml
 M diagrams/002-session-component.png
 M diagrams/002-session-component.puml
 M diagrams/002-session-sequence.png
 M diagrams/002-session-sequence.puml
 M specs/002-activity-session/spec.md
?? specs/002-activity-session/contracts/
?? specs/002-activity-session/data-model.md
?? specs/002-activity-session/plan.md
?? specs/002-activity-session/quickstart.md
?? specs/002-activity-session/research.md
```

### 執行指令：Commit the 002 plan documents and diagrams　2026-10-22 10:35:48

```bash
git add specs/002-activity-session diagrams/002-session-* && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -m "docs(002): 起草 plan（研究、資料模型、介面、驗證指南）並更新三張圖

- research.md：老師 PIN 與只屬於分頁的老師憑證、學生身分存在分頁並在每次連線重新加入、
  依角色分房間的 Socket.IO 事件、每次送完整快照（版本號與伺服器時間）、伺服器端依角色過濾、
  階段狀態機與同一活動依序處理、活動代碼、先保存再廣播與重新啟動恢復、重新連線參數、測試策略；
  以原型驗證 52 個連線 5 毫秒內收到快照、重新啟動後 1.2 秒內全部恢復
- data-model.md、contracts/http-api.md、contracts/realtime.md、quickstart.md（情境 A～H）
- 圖表：老師憑證、HTTP 與即時通道分工、學生身分存在分頁、題目集副本、版本與發出者
- spec：起草說明補上 plan 也由 Claude 先起草；「在線」改為「線上」

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe" && git log --oneline -1
```

結果：
```
cbe5724 docs(002): 起草 plan（研究、資料模型、介面、驗證指南）並更新三張圖
```

