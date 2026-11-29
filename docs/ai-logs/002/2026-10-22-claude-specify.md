# 002 活動與即時同步：specify（Claude 替搭檔 B 起草，2026-10-22）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。

### 其他 Claude 工作階段的附註　2026-10-22 05:55:16

New request from the user via a decision card in the 平行开发规划 thread (cmsg_017w17RAMkr1DG55bX76HCiFPM4KMxgdwL6mCFGz2TeD8Y, option 0 "先起草 002 spec", tapped 05:55Z). Draft partner B's 002 spec now, without waiting for B to be named. The card told the user that you, with the SpecKit environment already set up, would run it and open a Draft PR. Clarify questions wait for B or the user. B keeps plan, implement and the rest.
      
      Suggested steps (your call on details):
      1. Create branch 002-activity-session. Since the constitution isn't on main yet, follow 001's approach: base it on 000-constitution, then merge main (c943af4) for baseline v0.4 and the prompts.
      2. Point .specify/feature.json at specs/002-activity-session and run /speckit-specify with the §9 prompt in docs/team/SpecKit提示詞草稿.md exactly as written. It already starts with the GIT_BRANCH_NAME / SPECIFY_FEATURE_DIRECTORY lines and asks for the three 002-session-*.puml diagrams plus PNGs.
      3. Export the AI log to docs/ai-logs/002/ and secret-scan it.
      4. Open a Draft PR with base 000-constitution, to retarget after PR #4. Note in the body that Claude drafted the spec for B, and that B reviews it and answers clarify.
      
      Stop after specify, or after listing the clarify questions without answering them; don't run plan. I'll tell the user it's with you.

### 進度清單　2026-10-22 05:55:21

```
替 B 起草 002 活动场次的 spec

✱ 读 §9 提示词与 speckit-specify 技能
○ 建立 002-activity-session 分支（接在宪章分支上，已含 main）
○ /speckit-specify：spec、品质检查表、三张 002 图
○ 列出待 clarify 的问题（不代答）
○ 导出 AI 纪录并做机密扫描
○ 开 Draft PR
```

結果：
```
Status updated.
```

### 執行指令：List sections of the SpecKit prompt draft　2026-10-22 05:55:22

```bash
grep -n "^## \|^### " "docs/team/SpecKit提示詞草稿.md" | head -40
```

結果：
```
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

### 執行指令：Read the 002 specify prompt and later-feature notes　2026-10-22 05:55:23

```bash
sed -n 167,266p "docs/team/SpecKit提示詞草稿.md"
```

結果：
```
## 7. 後續子功能的要點

> 002～006 完整的 specify 與 plan 提示詞在第 9～13 節（plan 放在各節最後）。下面的共用開頭與表格右欄是那些 plan 提示詞的摘要。
> 每個子功能的 specify 提示詞開頭都要寫上 `GIT_BRANCH_NAME=<名稱>` 與 `SPECIFY_FEATURE_DIRECTORY=specs/<名稱>`，名稱見[開發路線圖](./開發路線圖.md)的固定名稱表。

**後續子功能的 plan 共用開頭：**
'''text
/speckit-plan
沿用 specs/001-guided-notes-import/plan.md 定下的技術架構與目錄結構；除非有明確理由並在 research.md 說明，否則不新增框架或套件。請以 ./diagrams/ 中 <00N> 的三張圖作為主要藍圖。<本子功能的技術重點>
'''

| 子功能 | specify 要寫進去的重點 | plan 的技術重點 |
|---|---|---|
| 002 活動與即時同步 | 老師用題目集建立活動、設定組數與組名、取得活動程式碼；老師 PIN；學生輸入程式碼選組加入，同組可多人；三個階段與切換規則（D2）；所有頁面 1 秒內同步；重新整理、中途加入、斷線重連都回到正確階段；同一瀏覽器多分頁可以是不同組 | Socket.IO 分老師、各組、大螢幕房間；連線先送完整快照；身分存 sessionStorage；老師 PIN 由環境變數提供，未設定時啟動時隨機產生並印在終端機 |
| 003 搶答作答與判定 | 搶答中顯示題號（老師可開啟題目敘述）；題組須全部填完一起送出；每組每題只收第一筆、送出後不能改；空白拒收、上限 200 字；同組成員同步看到「已送出」；老師即時看到「題 × 組」矩陣（是否送出、順位、答案）；學生看不到別組任何資料；先後以伺服器順序判定 | 伺服器遞增序號；只增不改的事件紀錄；排名規則介面（先做「純速度」）；按角色過濾後才推送；測試要驗證學生端收到的訊息裡沒有別組資料 |
| 004 結果與匯出 | 結束後老師、學生、大螢幕顯示結果；每題成功組、答案、全部順位；匯出到原試算表（預覽 → 確認 → 寫入 → 可還原）；題組答案寫進標籤右邊的作答格、標籤不動（Q7）；匯出前重新定位比對；沒人成功的題不寫；xlsx 下載；CSV 匯出（欄位見 E2） | `values.batchUpdate` 批次寫入；回寫介面（試算表 / xlsx 各一個實作）；本機備份原值；CSV 加 BOM；大螢幕頁面 |
| 005 公平機制 | 開始前選擇「純速度」或「均分上限」；均分上限的規則（D7）；結果顯示原始順位、最終順位與跳過原因；CSV 同步輸出 | 新增排名規則實作，不改動判定流程本身；用固定的提交序列做單元測試 |
| 006 判錯遞補與倒數計時 | 結束後老師可判某題成功組為錯、可復原，系統自動遞補下一順位（仍套用 005 的規則）；開始時可設定時限，所有畫面同步倒數，歸零自動結束 | 判錯後重新計算並廣播；伺服器記錄結束時間點並自動結束；客戶端用伺服器時間差計算剩餘秒數 |

---

## 8. Pull Request 說明範本

> 可以請 Claude 在 001 的 Setup 階段建成 `.github/pull_request_template.md`。

'''markdown
## 子功能
00N-<名稱>

## 對應需求
R?, E?, Q?, D?（
…（以下省略 2671 字元）
```

### 執行指令：Read the speckit-specify skill　2026-10-22 05:55:25

```bash
cat .claude/skills/speckit-specify/SKILL.md; ls .claude/skills/
```

結果：
```
---
name: "speckit-specify"
description: "Create or update the feature specification from a natural language feature description."
argument-hint: "Describe the feature you want to specify"
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/specify.md"
user-invocable: true
disable-model-invocation: false
---


## User Input

'''text
$ARGUMENTS
'''

You **MUST** consider the user input before proceeding (if not empty).

## Pre-Execution Checks

**Check for extension hooks (before specification)**:
- Check if `.specify/extensions.yml` exists in the project root.
- If it exists, read it and look for entries under the `hooks.before_specify` key
- If the YAML cannot be parsed or is invalid, do not skip silently: tell the user that `.specify/extensions.yml` could not be read (include the parser error) and that no hooks were checked, including any mandatory (`optional: false`) hooks registered there, then continue normally
- Filter out hooks where `enabled` is explicitly `false`. Treat hooks without an `enabled` field as enabled by default.
- For each remaining hook, do **not** attempt to interpret or evaluate hook `condition` expressions:
  - If the hook has no `condition` field, or it is null/empty, treat the hook as executable
  - If the hook defines a non-empty `condition`, skip the hook and leave condition evaluation to the HookExecutor implementation
- When constructing command invoca
…（以下省略 17495 字元）
```

### 執行指令：Read the git feature hook skill and after_specify hooks　2026-10-22 05:55:29

```bash
cat .claude/skills/speckit-git-feature/SKILL.md | sed -n 1,200p; grep -n -A10 "after_specify" .specify/extensions.yml
```

結果：
```
---
name: speckit-git-feature
description: Create a feature branch with sequential or timestamp numbering
compatibility: Requires spec-kit project structure with .specify/ directory
metadata:
  author: spec-kit-core
  source: git:commands/speckit.git.feature.md
---

# Create Feature Branch

Create and switch to a new git feature branch for the given specification. This command handles **branch creation only** — the spec directory and files are created by the core `/speckit-specify` workflow.

## User Input

'''text
$ARGUMENTS
'''

You **MUST** consider the user input before proceeding (if not empty).

## Environment Variable Override

If the user explicitly provided `GIT_BRANCH_NAME` (e.g., via environment variable, argument, or in their request), pass it through to the script by setting the `GIT_BRANCH_NAME` environment variable before invoking the script. When `GIT_BRANCH_NAME` is set:
- The script uses the exact value as the branch name, bypassing all prefix/suffix generation
- `--short-name`, `--number`, and `--timestamp` flags are ignored
- `FEATURE_NUM` is extracted when the final path segment starts with a numeric or timestamp feature marker (for example `042-name`, `feat/042-name`, or `jdoe/app/042-name`), otherwise set to the full branch name

## Prerequisites

- Verify Git is available by running `git rev-parse --is-inside-work-tree 2>/dev/null`
- If Git is not available, warn the user and skip branch creation

## Branch Numbering Mode

Determine the branch numberin
…（以下省略 3518 字元）
```

### 執行指令：Run the git feature hook to create the 002 branch　2026-10-22 05:55:34

```bash
git status --short | head; git checkout -q 000-constitution && git pull -q --ff-only origin 000-constitution && git log --oneline -1 && GIT_BRANCH_NAME=002-activity-session pwsh -NoProfile -File .specify/extensions/git/scripts/powershell/create-new-feature-branch.ps1 -Json -ShortName "activity-session" "建立子功能「002 活動與即時同步」" && git branch --show-current
```

結果：
```
3ae4aba Merge branch 'main' into 000-constitution
{"BRANCH_NAME":"002-activity-session","FEATURE_NUM":"002"}
002-activity-session
```

### 執行指令：Resolve the spec template path　2026-10-22 05:55:41

```bash
ls .specify/templates/; pwsh -NoProfile -File .specify/scripts/powershell/resolve-template.ps1 spec-template 2>/dev/null || ls .specify/scripts/powershell/
```

結果：
```
checklist-template.md
constitution-template.md
plan-template.md
spec-template.md
tasks-template.md
# Feature Specification: [FEATURE NAME]

**Feature Branch**: `[###-feature-name]`

**Created**: [DATE]

**Status**: Draft

**Input**: User description: "$ARGUMENTS"

## User Scenarios & Testing *(mandatory)*

<!--
  IMPORTANT: User stories should be PRIORITIZED as user journeys ordered by importance.
  Each user story/journey must be INDEPENDENTLY TESTABLE - meaning if you implement just ONE of them,
  you should still have a viable MVP (Minimum Viable Product) that delivers value.

  Assign priorities (P1, P2, P3, etc.) to each story, where P1 is the most critical.
  Think of each story as a standalone slice of functionality that can be:
  - Developed independently
  - Tested independently
  - Deployed independently
  - Demonstrated to users independently
-->

### User Story 1 - [Brief Title] (Priority: P1)

[Describe this user journey in plain language]

**Why this priority**: [Explain the value and why it has this priority level]

**Independent Test**: [Describe how this can be tested independently - e.g., "Can be fully tested by [specific action] and delivers [specific value]"]

**Acceptance Scenarios**:

1. **Given** [initial state], **When** [action], **Then** [expected outcome]
2. **Given** [initial state], **When** [action], **Then** [expected outcome]

---

### User Story 2 - [Brief Title] (Priority: P2)

[Describe this user journey in plain language]

**Why this priori
…（以下省略 3154 字元）
```

### 執行指令：Read the shared requirements baseline v0.4　2026-10-22 05:55:47

```bash
sed -n 1,49p "docs/共同需求基準.md"; sed -n 70,125p "docs/共同需求基準.md"
```

結果：
```
# 課堂搶答系統：共同需求基準（草稿 v0.4）

> 用途：SpecKit 組與 OpenSpec 組共用的需求來源。兩組的 spec 都引用這裡的編號（R、E、Q、D），確保兩個系統功能一致。
> 狀態：草稿，需大組 4 人開會確認後改為 v1.0。之後任何修改都要記在文末「變更紀錄」，並通知另一組。
> 範圍：方案二（核心 + 題組 + CSV + 公平機制 + 老師判錯遞補 + 倒數計時 + 大螢幕結果頁 + .xlsx 備援）。

---

## 1. 角色

| 角色 | 說明 |
|---|---|
| 老師 | 匯入題目、建立活動、開始/結束搶答、檢視作答狀況與結果、判錯、匯出 |
| 學生 | 以「組」為單位作答；同一組可以有多位學生同時登入 |
| 大螢幕 | 唯讀畫面，給教室投影用，不需登入 |

---

## 2. 核心需求（必做）

| 編號 | 需求 | 驗收條件 |
|---|---|---|
| R1 | 系統有老師與學生兩種使用者 | 老師頁面需輸入老師 PIN；學生頁面看不到任何老師控制項 |
| R2 | 老師可匯入 Guided Notes 題目 | 輸入 Google 試算表網址後，系統列出偵測到的題目；**題數與試算表一致**；只需題號，題目敘述可選擇性擷取 |
| R3 | 老師可開啟、結束搶答 | 「開始」後學生才能作答；「結束」後所有提交一律拒收 |
| R4 | 老師可檢視作答狀況與結果 | 搶答中即時看到「每題 × 每組」是否已送出、送出順位與答案；結束後看到每題成功組 |
| R5 | 老師可把成功組答案匯出到原 Guided Notes | 答案寫進原試算表每題的填空格；不寫死任何儲存格位置；助教換一份表也要正確 |
| R6 | 學生在搶答開始後作答 | 未開始時只看到等待畫面；開始後出現題目與輸入框 |
| R7 | 學生以組為單位送出答案 | 同組任何一人送出即代表全組；同組其他成員畫面同步顯示「已送出」 |
| R8 | 學生在結束後檢視結果 | 結束後學生畫面自動切換到結果 |
| R9 | 結束前看不到其他組作答狀況 | **伺服器**在結束前不得把其他組的任何作答資料送給學生端（不只是前端隱藏） |
| R10 | 最快搶答的組別為成功答案 | 先後以伺服器收到的順序判定，不採用客戶端時間 |
| R11 | 同步所有使用者的活動階段 | 老師切換階段後，所有已開啟的頁面在 1 秒內切換；重新整理或中途加入也顯示目前階段 |

---

## 3. 額外需求（方案二範圍）

| 編號 | 需求 | 驗收條件 |
|---|---|---|
| E1 | 匯入題組 | 題組內所有小題必須一起填完、一起送出；只填一部分時不能送出 |
| E2 | 匯出活動結果 CSV | 欄位至少含：題號、小題、組別、答案、原始順位、最終順位、是否成功、送出時間、說明；用 Excel 開啟中文不亂碼（UTF-8 含 BOM） |
| E3 | 更公平的搶答順位機制 | 老師在開始前選擇規則：「純速度」或「均分上限」（見 D7）；結果頁顯示原始順位、套用規則後的順位與跳過原因 |
| E4-1 | 老師判錯遞補 | 結束後老師可把某題成功組判為錯誤，系統自動改由下一順位（仍須符合 E3 規則）成為成功組；可復原 |
| E4-2 | 倒數計時自動結束 | 老師開始時可設定時限；所有畫面顯示同步倒數；歸零時自動結束 |
| E4-3 | 大螢幕結果頁 | 唯讀頁面，適合投影：搶答中顯示倒數與「已送
…（以下省略 1813 字元）
```

### 執行指令：Read decision sheet items relevant to 002　2026-10-22 05:55:51

```bash
sed -n 50,75p "docs/team/大組會議決策單.md"
```

結果：
```
## 二、共同需求基準逐項確認

只列出會影響設計、需要大家拍板的地方；其餘條目沒有異議就照 v0.4。已經先決定的項目寫在「決定」欄，會議上只需要確認。

| # | 編號 | 問題 | 選項 | 建議 | 決定 |
|---|---|---|---|---|---|
| 2-1 | D1 | 題目怎麼開放？ | (a) 老師按開始後整份同時開放，每題各自判定<br>(b) 老師一題一題開放 | (a)：最接近「上台搶著寫黑板」的原玩法；(b) 留到方案三 | |
| 2-2 | D3 | 送出後能不能修改？ | (a) 每組每題只收第一筆，不能改<br>(b) 結束前可以改，順位仍以第一次送出計 | (a)：先後判定才有意義，也最容易測試 | |
| 2-3 | D5 | 學生怎麼加入？ | (a) 輸入活動代碼並選組別<br>(b) 老師給每組專屬連結 | (a)：一台電腦開多個分頁就能模擬多組，Demo 方便 | |
| 2-4 | D6 | 組數 | 預設 4 組（第 1 組～第 4 組），老師建立活動時可以改 | 照預設 | |
| 2-5 | E3、D7 | 公平規則 | (a) 純速度 + 均分上限（每組最多成功 ⌈題數 ÷ 組數⌉ 題）<br>(b) 再加「時間窗內少勝優先」 | (a)；(b) 列為方案三的第一項 | |
| 2-6 | R1 | 老師身分怎麼確認？ | (a) 老師 PIN，由環境變數設定，沒設定就在啟動時隨機產生並印在終端機<br>(b) 不驗證 | (a)：滿足「兩種使用者」，又不用做帳號系統 | |
| 2-7 | D8 | 學生端顯示題目敘述嗎？ | (a) 預設只顯示題號，老師可以打開<br>(b) 一律顯示 | (a)：符合原活動「講義收回、憑記憶作答」 | |
| 2-8 | Q7 | 題組匯出時怎麼寫？ | (a) 答案寫進「（1）」標籤格，寫成「（1）答案」<br>(b) 答案寫進標籤格右邊的空白格，標籤不動 | (b)：官方題組範本的標籤格很窄（欄寬 8、置中），右邊較寬的空白格才是作答框，照 (a) 寫會被截掉、壓線（對照圖見[技術驗證紀錄](./技術驗證紀錄.md)） | (b)：asdf243 於 10/22 決定，基準改為 v0.4，待 OpenSpec 組確認 |
| 2-9 | Q8 | 要不要支援 `{{答}}` 顯式標記？ | (a) 保留為選用功能，並新增 T6 標記版測試表<br>(b) 刪掉 Q8 | 看助教回信：助教若會用我們改過的表就選 (a)，否則選 (b) 省時間 | |
| 2-10 | E4-1～E4-4 | 方案二的額外功能全做嗎？ | (a) 全做，進度落後時照路線圖第 6 節的順序砍<br>(b) 現在先砍一部分 | (a) | |
| 2-11 | 第 6 節 | 不在範圍內的項目 | 帳號系統、部署、自動判分、方案三項目 | 照 v0.3 | |

**附帶確認**：v0.3 已更正官方範本的結構描述（題組範本的空白列與小題作答格沒有合併），並把 T3～T5 的實際內容與預期解析結果放在 `tests/fixtures/guided-notes/`。兩組都用這一份當驗收依據。

---

## 三、技術棧與 Google 服務帳號

| # | 問題 | 選項 | 建議 | 決定 |
|---|---|---|---|---|
```

### 執行指令：Read 001 spec's later sections for style reference　2026-10-22 05:55:54

```bash
git show 001-guided-notes-import:specs/001-guided-notes-import/spec.md | sed -n 160,240p
```

結果：
```
**預覽、確認與錯誤**

- **FR-016**（Q9）：解析完成後 MUST 先顯示預覽：來源名稱與工作表、表頭位置、總題數、單題與題組數量、每題的類型與小題數、每個小題的作答格位置、標籤與標籤格位置、題目摘要、所有警告；題目依試算表由上到下的順序列出。老師按「建立題目集」後才建立題目集，按「取消」則不留下任何資料。預覽 MUST 保留 30 分鐘（同時最多保留 20 份，超過時最舊的先失效）；過期或系統重新啟動後，老師要重新讀取，畫面 MUST 說明原因。
- **FR-017**（Q10）：下列情況 MUST 顯示清楚、可據以行動的錯誤訊息，且 MUST NOT 建立題目集：網址格式不正確、無法存取試算表（同時顯示需要共享的服務帳號 email）、找不到表頭、沒有偵測到題目、題號重複（列出重複題號所在的儲存格）、檔案無法讀取。
- **FR-018**（Q9）：下列情況 MUST 在預覽顯示警告但仍允許建立：題號不連續（最小與最大題號之間缺少題號，警告列出缺少的題號；只看缺號，不看排列順序）、作答格原本已有內容（作答格就是標籤格或標記格時，指去掉標籤與標記後的內容）、題目敘述為空。
- **FR-019**（Q3、Q9）：題號欄有值但無法辨識為題號時，系統 MUST 略過該列，並在預覽顯示警告（列出儲存格位置與原值）；從該列到下一個可辨識題號之前、原本會被當成小題的列，也一併略過並列入同一則警告；其餘題目照常匯入。
- **FR-020**（Q9）：預覽中老師只能「建立題目集」或「取消」，系統 MUST NOT 提供修改辨識結果的功能；預覽 MUST 提示：結果有誤時，請修改試算表後重新讀取，或改用 `{{答}}` 標記（FR-014）。

**題目集**

- **FR-021**（R2、R5）：題目集 MUST 保存：名稱（預設為「試算表或檔案名稱 - 工作表名稱」，與既有題目集同名時，後面附上匯入時間；老師可在建立前修改，去除前後空白後 1～100 字）、來源類型與識別（試算表 ID 或檔名）、工作表名稱、表頭列與各欄位置、匯入時間，以及每題的題號、類型、題目敘述、每個小題的作答格位置、標籤與匯入時的原值，足以讓 004 在匯出前重新讀表比對（Q11）並寫回答案。
- **FR-022**（E4-4）：從 .xlsx 建立的題目集 MUST 同時保存原始檔案，供 004 填入答案後提供下載。
- **FR-023**（R2）：題目集 MUST 在系統重新啟動後仍然存在，並以清單列出（名稱、題數、來源、匯入時間），供 002 建立活動時選用。

### 憲章約束與待確認的提案（不屬於功能需求）

依憲章原則一，功能需求必須有共同需求基準的來源編號。以下兩項沒有基準編號：FR-024 是憲章本身的規定，
直接適用；FR-025 是提案，在大組會議同意並寫進基準之前不是正式需求，也不得實作。

- **FR-024**（憲章約束：原則八）：匯入相關的畫面與訊息 MUST 使用繁體中文。
- **FR-025**（提案，待大組會議決策單 2-12）：老師可以刪除題目集（刪除前再次確認，並一併刪除保存的原始 .xlsx 檔）；
  題目集已被活動使用時能否刪除，由 002 決定。同意後寫進共同需求基準 v1.0，改標正式來源編號並移回功能需求；
  不同意則刪除本條。

### Key Entities *(include if feature involves data)*

- **學習單來源**：題目的出處，分為 Google 試算表
…（以下省略 1308 字元）
```

### 執行指令：List diagrams and read 001 component diagram style　2026-10-22 05:55:57

```bash
ls diagrams/ specs/; git show 001-guided-notes-import:diagrams/001-import-component.puml | head -60
```

結果：
```
ls: cannot access 'specs/': No such file or directory
diagrams/:
README.md
@startuml 001-import-component
skinparam defaultFontName "Microsoft JhengHei"
skinparam componentStyle rectangle
title 001 Guided Notes 匯入：組件圖（邏輯組件）

actor "老師" as Teacher

package "老師端畫面" {
  [匯入畫面] as ImportPage
  [題目集清單] as SetListPage
}

package "伺服器" {
  [老師 API\n（/api/teacher）] as TeacherApi
  [匯入服務] as ImportService
  [預覽暫存\n（記憶體，30 分鐘到期）] as PreviewStore
  () "學習單來源" as SourceIF
  [Google 試算表來源] as GoogleSource
  [xlsx 來源] as XlsxSource
  [Guided Notes 解析器] as Parser
  [題號正規化] as Normalizer
  [設定\n（表頭關鍵字、憑證位置）] as Config
  [題目集儲存庫] as Repository
}

cloud "Google 試算表服務" as GoogleSheets
artifact "上傳的 .xlsx 檔" as XlsxFile
database "本機資料\n（題目集、原始 .xlsx）" as LocalData

package "後續子功能（本子功能不實作）" #EEEEEE {
  [活動服務（002）] as Activity
  [匯出服務（004）] as Export
}

Teacher --> ImportPage : 貼網址／上傳檔案\n切換工作表、確認或取消
Teacher --> SetListPage : 檢視題目集\n（刪除待決策單 2-12）
ImportPage --> TeacherApi : 預覽、建立題目集
SetListPage --> TeacherApi : 列出、刪除
TeacherApi --> ImportService
TeacherApi --> Repository : 列出、取得、刪除
ImportService --> SourceIF : 讀取活頁簿
GoogleSource -up- SourceIF
XlsxSource -up- SourceIF
GoogleSource --> GoogleSheets : 唯讀
XlsxSource --> XlsxFile : 唯讀
ImportService --> Parser : 儲存格網格
ImportService --> PreviewStore : 保存、取出、移除預覽
Parser --> Normalizer
Parser ..> Config : 表頭關鍵字
GoogleSource ..> Config : 憑證位置
ImportService --> Repository : 保存題目集
Repository --> LocalData
Activity ..> Repository : 選用題目集
Export ..> Repository :
…（以下省略 131 字元）
```

### 執行指令：Read diagrams README and constitution principle headings　2026-10-22 05:56:00

```bash
cat diagrams/README.md; grep -n "原則三\|原則八\|原則十\|^### " .specify/memory/constitution.md | head -30
```

結果：
```
# 圖表（Diagram First）

依憲章「PlantUML 設計優先」原則，每個子功能在 `/speckit-specify` 階段於此目錄產生三張圖：組件圖、類別圖、時序圖。

- 檔名：`<子功能編號>-<簡稱>-component.puml`、`-class.puml`、`-sequence.puml`（例如 `001-import-class.puml`）
- 產生 PNG：在儲存庫根目錄執行 `java -jar plantuml.jar "./diagrams/*.puml"`，PNG 會輸出在同一個目錄
- `.puml` 一律使用 UTF-8，並加上 `skinparam defaultFontName "Microsoft JhengHei"`，中文才不會變成方塊
- PNG 中文若出現亂碼，改用 `java -jar plantuml.jar -charset UTF-8 "./diagrams/*.puml"`
- 組件圖、類別圖若出現 Graphviz 錯誤，在 `@startuml` 下一行加上 `!pragma layout smetana`
- `.puml` 與 `.png` 都要提交；程式與圖不一致時，先改 `.puml` 再重新產生 PNG
7:### 一、需求可追溯 (Requirement Traceability)
19:### 二、文件先於程式 (Documentation Before Code)
29:### 三、伺服器為唯一事實來源 (Server-Authoritative State)
40:### 四、不得以固定位置處理外部資料 (No Hard-Coded Cell Positions)
51:### 五、機敏資料保護 (Secrets Protection)
61:### 六、測試與雙重驗證 (Testing and Dual Verification)
74:### 七、簡單、本機、可擴充 (Simple, Local, Extensible)
85:### 八、使用者體驗 (User Experience)
95:### 九、子功能與版本控制 (Sub-features and Version Control)
107:### 十、圖表生成 (Diagram Generation)
```

### 執行指令：Read constitution principles 1–3, 7–8　2026-10-22 05:56:02

```bash
sed -n 7,40p .specify/memory/constitution.md; sed -n 74,95p .specify/memory/constitution.md
```

結果：
```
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
```

### 執行指令：Read the traceability table for 002 assignments　2026-10-22 05:56:34

```bash
sed -n 1,80p docs/traceability.md | cut -c1-220
```

結果：
```
# 需求追溯表

> 每條需求從[共同需求基準](./共同需求基準.md)追到 spec、程式、測試、人工測試與 Demo 影片。
> 「子功能」欄已依[開發手冊](./team/SpecKit開發手冊.md)第 5 節與[提示詞草稿](./team/SpecKit提示詞草稿.md)第 2、9～13 節預先分配；其餘欄位由各子功能的負責人在合併前�
> 一條需求由兩個子功能分擔時，兩個負責人各自填自己的部分，用「；」分開，例如 `001 FR-009；003 FR-004`。

## 填寫方式

| 欄位 | 填什麼 | 例子 |
|---|---|---|
| spec 條目 | 子功能編號 + spec.md 裡的需求編號 | `001 FR-007、FR-008` |
| 程式模組 | 主要實作的檔案或模組 | `server/src/import/parser.ts` |
| 自動測試 | 測試檔與測試名稱 | `server/test/parser.test.ts › T3 表頭在第 2 列` |
| 人工測試 | `docs/manual-tests/` 的紀錄與項目編號 | `001-guided-notes-import.md #3` |
| 影片時間點 | Demo 影片裡展示這條需求的時間 | `老師篇 01:25` |

## 核心需求（R）

| 編號 | 需求摘要 | 子功能 | spec 條目 | 程式模組 | 自動測試 | 人工測試 | 影片時間點 |
|---|---|---|---|---|---|---|---|
| R1 | 老師與學生兩種使用者 | 002 | | | | | |
| R2 | 匯入 Guided Notes，題數一致 | 001 | | | | | |
| R3 | 老師開啟、結束搶答 | 002（階段）；003（結束後拒收） | | | | | |
| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後） | | | | | |
| R5 | 成功組答案匯出到原 Guided Notes | 004 | | | | | |
| R6 | 學生在搶答開始後作答 | 002 | | | | | |
| R7 | 學生以組為單位送出 | 003 | | | | | |
| R8 | 學生在結束後檢視結果 | 004 | | | | | |
| R9 | 結束前看不到其他組（伺服器端） | 003 | | | | | |
| R10 | 最快的組為成功答案 | 003 | | | | | |
| R11 | 所有使用者的活動階段同步 | 002 | | | | | |

## 額外需求（E）

| 編號 | 需求摘要 | 子功能 | spec 條目 | 程式模組 | 自動測試 | 人工測試 | 影片時間點 |
|---|---|---|---|---|---|---|---|
| E1 | 題組：一起填完、一起送出 | 001（匯入）；003（送出） | | | | | |
| E2 | 匯出活動結果 CSV | 004；005（順位欄位） | | | | | |
| E3 | 更公平的搶答順位機制 | 005 | | | | | |
| E4-1 | 老師判錯遞補 | 006 | | | | | |
| E4-2 | 倒數計時自動結束 | 006 | | | | | |
| E4-3 | 大螢幕結果頁 | 004；006（倒數） | | | | | |
| E4-4 | .
…（以下省略 1206 字元）
```

## Claude　2026-10-22 05:57:39

Pre-hook done: branch `002-activity-session` created from the constitution branch (which already includes main). Now writing the spec from the §9 prompt.

### 執行指令：Create 002 spec dir from template and set feature.json　2026-10-22 05:57:41

```bash
mkdir -p specs/002-activity-session/checklists && cp .specify/templates/spec-template.md specs/002-activity-session/spec.md && printf '{"feature_directory": "specs/002-activity-session"}\n' > .specify/feature.json && cat .specify/feature.json && git check-ignore -v .specify/feature.json; cat .specify/init-options.json 2>/dev/null
```

結果：
```
{"feature_directory": "specs/002-activity-session"}
.specify/.gitignore:6:feature.json	.specify/feature.json
{
  "ai": "claude",
  "ai_skills": true,
  "allow_symlinks": false,
  "feature_numbering": "sequential",
  "here": true,
  "integration": "claude",
  "script": "ps",
  "speckit_version": "1.2.1"
}
```

### 進度清單　2026-10-22 05:57:45

```
替 B 起草 002 活动场次的 spec

✓ 读 §9 提示词与 speckit-specify 技能
✓ 建立 002-activity-session 分支（接在宪章分支上，已含 main）
✱ /speckit-specify：正在写 spec
○ 品质检查表、三张 002 图
○ 列出待 clarify 的问题（不代答）
○ 导出 AI 纪录并做机密扫描
○ 开 Draft PR
```

結果：
```
Status updated.
```

### Write：`/home/claude/software_engineering_ncu_project/specs/002-activity-session/spec.md`　2026-10-22 05:58:55

結果：
```
The file /home/claude/software_engineering_ncu_project/specs/002-activity-session/spec.md has been updated successfully. (file state is current in your context — no need to Read it back)
```

## Claude　2026-10-22 05:59:01

Spec written with 2 clarification markers (group count limits; whether activities survive a server restart), within the limit of 3. Now the three diagrams.

### Write：`/home/claude/software_engineering_ncu_project/diagrams/002-session-component.puml`　2026-10-22 05:59:13

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/diagrams/002-session-component.puml (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/diagrams/002-session-class.puml`　2026-10-22 05:59:22

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/diagrams/002-session-class.puml (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/diagrams/002-session-sequence.puml`　2026-10-22 05:59:33

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/diagrams/002-session-sequence.puml (file state is current in your context — no need to Read it back)
```

### 執行指令：Render 002 diagrams to PNG　2026-10-22 05:59:36

```bash
java -jar plantuml.jar -charset UTF-8 "./diagrams/*.puml" 2>&1 | grep -v JAVA_TOOL_OPTIONS; ls -la diagrams/
```

結果：
```
total 384
drwxr-xr-x  2 root root   4096 Oct 22 05:59 .
drwxr-xr-x 13 root root   4096 Oct 22 05:57 ..
-rw-r--r--  1 root root 154391 Oct 22 05:59 002-session-class.png
-rw-r--r--  1 root root   2545 Oct 22 05:59 002-session-class.puml
-rw-r--r--  1 root root 105567 Oct 22 05:59 002-session-component.png
-rw-r--r--  1 root root   3137 Oct 22 05:59 002-session-component.puml
-rw-r--r--  1 root root 102481 Oct 22 05:59 002-session-sequence.png
-rw-r--r--  1 root root   3163 Oct 22 05:59 002-session-sequence.puml
-rw-r--r--  1 root root    857 Oct 21 14:10 README.md
```

### 工具：Read　2026-10-22 05:59:41

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/002-session-component.png"
}
```

### 工具：Read　2026-10-22 05:59:41

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/002-session-class.png"
}
```

### 工具：Read　2026-10-22 05:59:42

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/002-session-sequence.png"
}
```

## Claude　2026-10-22 05:59:46

The three PNGs render with Chinese text intact. Now the spec quality checklist and validation.

### Write：`/home/claude/software_engineering_ncu_project/specs/002-activity-session/checklists/requirements.md`　2026-10-22 05:59:52

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/002-activity-session/checklists/requirements.md (file state is current in your context — no need to Read it back)
```

### 執行指令：Validate markers, tech names and baseline IDs　2026-10-22 05:59:55

```bash
grep -c "NEEDS CLARIFICATION" specs/002-activity-session/spec.md; grep -niE "socket|react|websocket|http|json|express|vite|node|typescript|sessionStorage|localStorage" specs/002-activity-session/spec.md diagrams/002-*.puml || echo "no tech names"; grep -oE "^- \*\*FR-[0-9]+\*\*（[^）]*）" specs/002-activity-session/spec.md | wc -l; grep -E "^- \*\*FR-[0-9]+\*\*" specs/002-activity-session/spec.md | grep -vE "（(R|D|E)[0-9]" || echo "all FRs have baseline IDs"
```

結果：
```
2
no tech names
29
all FRs have baseline IDs
```

### 執行指令：Commit 002 spec and diagrams　2026-10-22 06:00:14

```bash
git add specs/002-activity-session diagrams/002-session-* && git status --short && npm run -s check:secrets 2>/dev/null || node scripts/check-secrets.mjs 2>/dev/null || echo "(check script not on this branch)"; grep -rnE -e '-----BEGIN [A-Z ]*PRIVATE KEY-----|"private_key"\s*:|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,}|sk-ant-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{35}' specs diagrams; echo "strict scan exit=$?"; git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
docs(002): 起草活動與即時同步的 spec 與三張設計圖

依提示詞草稿第 9 節執行 /speckit-specify（使用者決定先由 Claude 替搭檔 B 起草，
B 確定後負責審查、回答 clarify 與後續 plan）。

- spec：5 個 user story、29 條功能需求（全部標註基準編號）、7 項成功標準
- 待澄清 2 項：組數上下限（FR-006）、伺服器重新啟動後活動是否保留（FR-022）
- 設計圖：002-session-component、-class、-sequence（.puml 與 PNG）
- checklists/requirements.md：15/16 通過，未通過的是待澄清項目

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git log --oneline -2
```

結果：
```
A  diagrams/002-session-class.png
A  diagrams/002-session-class.puml
A  diagrams/002-session-component.png
A  diagrams/002-session-component.puml
A  diagrams/002-session-sequence.png
A  diagrams/002-session-sequence.puml
A  specs/002-activity-session/checklists/requirements.md
A  specs/002-activity-session/spec.md
(check script not on this branch)
strict scan exit=1
7cd86d0 docs(002): 起草活動與即時同步的 spec 與三張設計圖
3ae4aba Merge branch 'main' into 000-constitution
```

