# 003 搶答作答與判定：合併 002 與 /speckit-plan（Claude Code）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：003 的 plan 由 Claude 代為起草（使用者在 2026-10-22 決定先繼續開發，不等搭檔 B 確定）。先把 002 分支合併進 003 分支、PR #9 的比較基準改為 002，再依 /speckit-plan 產生 research、data-model、contracts、quickstart 與 plan，並修改三張圖。

### 執行指令：Read 003–006 memory and 003 branch state　2026-10-23 03:08:41

```bash
cat /tmp/claude/memory/team/silo/final-project-specs-003-006.md; cd /home/claude/software_engineering_ncu_project && git log --oneline -8 origin/003-buzzing; git merge-base --is-ancestor origin/002-activity-session origin/003-buzzing && echo "003 contains 002"; git log --oneline origin/003-buzzing..origin/002-activity-session | wc -l
```

結果：
```
---
name: final-project-specs-003-006
description: 003–006 specs drafted early on 2026-10-22 (Draft PRs #9–#12), open clarify cards, baseline v0.6 sync, merge order
metadata:
  type: project
  modified: 2026-10-22T10:16:02.578Z
---

Part of [[final-project]] / [[final-project-roadmap]]. On 2026-10-22 the user said "我们现在还没有时间去寄信和开会，请先继续开发", so the main thread ran /speckit-specify early for every remaining sub-feature. The split with the parallel thread: main = SpecKit runs, parallel = baseline, traceability and cards for B's features.

- Each sub-feature has its own branch from 000-constitution and its own Draft PR (base 000-constitution; retarget to main after PR #4). Each has spec, 3 diagrams (PNGs checked), checklist and AI log docs/ai-logs/<NNN>/2026-10-22-claude-specify.md:
  - #9: 003-buzzing (B draft). 23 FR. Clarified 10/22: the user chose FR-023 = trim leading/trailing whitespace only (incl. full-width spaces and newlines); checklist 16/16, AI log docs/ai-logs/003/2026-10-22-claude-clarify.md.
  - #10: 004-results-export (user's). 22 FR. Marker FR-002: show all groups' answers or only the success group's on the student/big-screen results? Card cmsg_017w17RAMkr1DG55bX76HCiFGhuHLzfsvXpPqHc2cnbSBF, recommending success group only.
  - #11: 005-fair-ranking (B draft). 15 FR, no markers, 16/16. Added the sequence-order case (US2 #6).
  - #12: 006-judging-timer (user's). 18 FR. FR-006 asks whether a judged-wrong under the cap re-evaluates other questions; card cmsg_017w17RA
…（以下省略 1750 字元）
```

### 進度清單　2026-10-23 03:08:49

```
003 搶答作答與判定：plan

✱ 把 002 合并进 003 分支，PR #9 的 base 改成 002
○ /speckit-plan：research、data-model、contracts、quickstart、图表调整
○ checklist、tasks、analyze
○ 汇出 AI log、更新 PR #9 说明
```

結果：
```
Status updated.
```

### 執行指令：Check out 003 branch and merge 002 into it　2026-10-23 03:08:50

```bash
git status --short | head -5; git checkout -q -B 003-buzzing origin/003-buzzing && git merge --no-edit origin/002-activity-session 2>&1 | tail -3; git status --short | head; git log --oneline -1
```

結果：
```
create mode 100644 web/tests/use-activity-channel.test.tsx
 create mode 100644 web/tsconfig.json
 create mode 100644 web/vite.config.ts
ab06c70 Merge remote-tracking branch 'origin/002-activity-session' into 003-buzzing
```

### 執行指令：Check merge author and run tests on 003　2026-10-23 03:08:56

```bash
git log -1 --format='%an <%ae> | %s'; git log -1 --format='%an <%ae>' 8f1eacd; npm ci --silent >/dev/null 2>&1; echo "npm ci $?"; npx vitest run 2>&1 | grep -E "Test Files|Tests "
```

結果：
```
Claude <noreply@anthropic.com> | Merge remote-tracking branch 'origin/002-activity-session' into 003-buzzing
Claude <noreply@anthropic.com>
npm ci 0
 Test Files  66 passed (66)
      Tests  710 passed (710)
```

### 執行指令：Push merged 003 branch and read PR #9 info　2026-10-23 03:09:38

```bash
git push -q -u origin 003-buzzing 2>&1 | grep -v moved; gh api repos/asdf243/software_engineering_NCU_project/pulls/9 --jq '.base.ref, .title, .draft'; 
```

結果：
```
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
000-constitution
docs(003): 搶答作答與判定的 spec（Claude 替搭檔 B 起草，已 clarify）
true
```

### 執行指令：Retarget PR #9 to 002 and list prompt draft sections　2026-10-23 03:09:45

```bash
gh api -X PATCH repos/asdf243/software_engineering_NCU_project/pulls/9 -f base=002-activity-session --jq '.base.ref, .changed_files'; grep -n "^## \|^### " docs/team/SpecKit提示詞草稿.md | head -40
```

結果：
```
002-activity-session
10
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

### 執行指令：Read 003 specify and plan prompt drafts　2026-10-23 03:09:50

```bash
sed -n '295,362p' docs/team/SpecKit提示詞草稿.md; sed -n '267,294p' docs/team/SpecKit提示詞草稿.md
```

結果：
```
## 10. 003 specify：搶答作答與判定

> 誰：B。什麼時候：路線圖排在 G3（11/08）之後；specify 不涉及技術棧，002 的 spec 合併後就可以先寫。
> 執行前：`git switch main` → `git pull`，確認 002 的 spec 已在 main 上（003 沿用 002 的活動、組別、階段等用語）。

'''text
/speckit-specify
GIT_BRANCH_NAME=003-buzzing
SPECIFY_FEATURE_DIRECTORY=specs/003-buzzing
建立子功能「003 搶答作答與判定」，對應 docs/共同需求基準.md 的 R3（結束後拒收）、R4（搶答中的作答狀況）、R7、R9、R10、E1（題組一起送出）、D1、D3、D4、D8、D11（事件紀錄、排名規則、答案正規化）。

背景：老師按「開始」後，所有題目同時開放（D1），各組可以按任意順序作答，每題最先送出的組成功。本子功能沿用 002 的活動、回合、組別與階段，負責學生作答、伺服器判定先後與成功組、老師即時看到作答狀況。公平規則的「均分上限」由 005 負責，本子功能先做「純速度」並把排名規則設計成可以替換。結果頁與匯出由 004 負責。

使用者故事：
1.（P1）學生作答：「搶答中」學生看到全部題目的題號；預設只顯示題號，老師可以打開「顯示題目敘述」（D8）。學生任選一題作答：單題一個輸入框；題組每個小題一個輸入框，所有小題都填完才能一起送出（E1）。送出後該題鎖定，不能修改（D3）。同一組的其他成員畫面立即顯示該題「已送出」與本組的答案（R7）。
2.（P1）先後判定：伺服器收到提交時給一個遞增序號，先後只看這個序號，不採用客戶端時間（R10、D4）。每組每題只接受第一筆；同組兩人幾乎同時送出時只接受先到的一筆，另一人看到「本組已送出」（D3、D4）。每題由序號最小的組成功（純速度規則）。
3.（P1）老師即時看到作答狀況：「搶答中」老師看到「題 × 組」矩陣，每一格顯示是否已送出、送出順位與答案，任何一組送出後 1 秒內更新（R4）。
4.（P1）結束前看不到別組：活動結束前，伺服器送給學生端的任何資料都不得包含其他組別的作答資料（是否已送出、順位、答案都不行），只隱藏畫面不算（R9、憲章原則三）。
5.（P2）階段限制：「準備中」與「已結束」時送出的答案一律拒收並說明原因（R3）。
6.（P2）事件紀錄：每一次提交（包含被拒收的）都寫進只增不改的事件紀錄，保存序號、伺服器收到時間、組別、題號與原始答案；成功組由排名規則根據事件紀錄計算，同一份紀錄永遠得到同一個結果（D11）。

邊界與錯誤情境：
- 空白答案（含只有空白字元）拒收；超過 200 字拒收，訊息顯示目前字數（D3）。
- 題組只填了部分小題：不能送出，並指出哪幾個小題沒填（E1）。
- 網路重送造成同一筆提交到達兩次：只算一次。
- 學生斷線重連或重新整理後，看到本組已送出的題目與答案，不能再送一次。
- 一題都沒有人送出：該題沒有成功組。
- 答案正規化（例如去除前後空白、全形半形）的具體規則，共同需求基準沒有寫清楚的部分標成待澄清。

驗收：
- 兩組在同一題幾乎同時送出，成功組是伺服器先收到的那一組；重複執行同一份提交順序，結果相同。
- 自動測試檢查學生端在結束前收到的每一則訊息，都沒有其他組別的資料。
- 用 T2（題組）測試：只填第 1 題的（1）不能送出，（1）（2）都填才送得出。
- 同組兩個分頁
…（以下省略 3325 字元）
```

### 執行指令：MARK-003-PLAN-START read plan skill and feature pointer　2026-10-23 03:09:53

```bash
echo MARK; cat .specify/feature.json; cat .claude/skills/speckit-plan/SKILL.md
```

結果：
```
MARK
{"feature_directory":"specs/002-activity-session"}---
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
- For each remaining hook, do **not** attempt to interpret or evaluate hook `condition` expressions:
  - If the hook has no `condition` field, or it is null/empty, treat the hook as executable
  - If the hook defines a non-empty `condition`, skip the hook and leave condition evaluation to the HookExecut
…（以下省略 6886 字元）
```

### 執行指令：Check plan hooks and run setup-plan for 003　2026-10-23 03:09:58

```bash
grep -n "before_plan\|after_plan" -A6 .specify/extensions.yml | head -20; echo '{"feature_directory":"specs/003-buzzing"}' > .specify/feature.json; ls specs/003-buzzing/; SPECIFY_FEATURE=003-buzzing pwsh -NoProfile -File .specify/scripts/powershell/setup-plan.ps1 -Json 2>&1 | tail -3; ls specs/003-buzzing/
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
--
114:  after_plan:
115-  - extension: git
116-    command: speckit.git.commit
117-    enabled: true
118-    optional: true
119-    priority: 10
120-    prompt: Commit plan changes?
checklists
spec.md
Copied plan template to /home/claude/software_engineering_ncu_project/specs/003-buzzing/plan.md
{"FEATURE_SPEC":"/home/claude/software_engineering_ncu_project/specs/003-buzzing/spec.md","IMPL_PLAN":"/home/claude/software_engineering_ncu_project/specs/003-buzzing/plan.md","FEATURE_DIR":"/home/claude/software_engineering_ncu_project/specs/003-buzzing","BRANCH":"003-buzzing"}
checklists
plan.md
spec.md
```

### 工具：Read　2026-10-23 03:10:04

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/specs/003-buzzing/spec.md"
}
```

結果：
```
1	# Feature Specification: 搶答作答與判定
2	
3	**Feature Branch**: `003-buzzing`
4	
5	**Created**: 2026-10-22
6	
7	**Status**: Draft
8	
9	**Input**: User description: "建立子功能「003 搶答作答與判定」，對應 docs/共同需求基準.md 的 R3（結束後拒收）、R4（搶答中的作答狀況）、R7、R9、R10、E1（題組一起送出）、D1、D3、D4、D8、D11（事件紀錄、排名規則、答案正規化）。老師按「開始」後，所有題目同時開放（D1），各組可以按任意順序作答，每題最先送出的組成功。本子功能沿用 002 的活動、回合、組別與階段，負責學生作答、伺服器判定先後與成功組、老師即時看到作答狀況。公平規則的「均分上限」由 005 負責，本子功能先做「純速度」並把排名規則設計成可以替換。結果頁與匯出由 004 負責。"（完整提示詞見 `docs/team/SpecKit提示詞草稿.md` 第 10 節）
10	
11	> 起草說明：本 spec 由 Claude 依提示詞草稿第 10 節代為起草。使用者在 2026-10-22 要求先繼續開發，不必等開會與搭檔 B 確定。
12	> 待澄清的問題由 B 或使用者在 `/speckit-clarify` 回答；plan 以後的步驟由 B 負責。
13	> 活動、回合、組別、階段、參與者、狀態快照等用語沿用 002 的 spec（`specs/002-activity-session/spec.md`，PR #8）。
14	
15	## Clarifications
16	
17	### Session 2026-10-22
18	
19	由使用者（asdf243）在決策卡片上決定；共同需求基準 v0.6 的 D3 同步寫明這條規則。
20	
21	- Q: 學生送出的答案在檢查空白與字數、保存與匯出之前，要做哪些整理？（FR-023） → A: 只去掉前後的空白字元（包含全形空白與換行）；
22	  中間的空白、全形與半形字元、換行都保持學生送出的原樣；事件紀錄另外保留送出時的原文。
23	
24	## User Scenarios & Testing *(mandatory)*
25	
26	### User Story 1 - 學生作答 (Priority: P1)
27	
28	「搶答中」時，學生頁面列出本回合全部題目的題號，學生可以任選一題作答，不必照順序（D1）。預設只顯示題號；老師打開
29	「顯示題目敘述」後，學生頁面也顯示每題的題目敘述（D8）。單題有一個輸入框；題組的每個小題各有一個輸入框，標示小題標籤
30	（例如「（1）」），全部小題都填好才能一起送出（E1）。送出後該題鎖定，不能修改（D3）；同一組的其他成員在 1 秒內看到
31	該題「已送出」與本組送出的答案（R7）。
32	
33	**Why this priority**: 作答是搶答活動的核心；沒有作答，判定、結果與匯出都無從進行。
34	
35	**Independent Test**: 建立一個用 T2（題組 + 單題）題目集的活動，開兩個「第 1 組」分頁並開始搶答；在其中一個分頁送出
36	一題單題，確認另一個分頁 1 秒內顯示「已送出」與同樣的答案；再試著只填題組的（1）送出，確認不能送出。
37	
38	**Acceptance Scenarios**:
39	
…（以下省略 9985 字元）
```

### 執行指令：Read 002 plan header, context and constitution check　2026-10-23 03:10:07

```bash
cat specs/002-activity-session/plan.md | sed -n '1,75p'
```

結果：
```
# Implementation Plan: 活動與即時同步

**Branch**: `002-activity-session` | **Date**: 2026-10-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-activity-session/spec.md`

**Note**: 沿用 [001 plan](../001-guided-notes-import/plan.md) 的技術架構、「全專案共用約定」（以下簡稱「約定 N」）與目錄結構，
只新增 `socket.io-client`（與 001 已使用的 Socket.IO 同一套，research R-12）。以 `diagrams/002-session-*.puml`
三張圖作為主要藍圖（憲章原則十）。

> 起草說明：本 plan 由 Claude 依提示詞草稿第 9 節的「002 plan」代為起草（使用者於 2026-10-22 決定先繼續開發，不等搭檔
> B 確定），由 B 審查後再進行 checklist 與 tasks。依開發路線圖，plan 要建立在 001 的文件之上；001 還沒合併到 main，
> 所以先把 001 分支合併進 002 分支（PR #8 的比較基準同步改為 001 分支）。

## Summary

老師輸入 PIN 後取得只屬於該分頁的老師憑證，選擇 001 建立的題目集、設定 2～10 組，伺服器複製題目集內容建立活動（一個回合、
6 字元活動代碼、階段「準備中」）並保存成本機 JSON 檔。學生以代碼查到組別清單後選組，身分保存在分頁的 sessionStorage，
每次 Socket.IO 連線都重新加入該組的房間；大螢幕以代碼加入。老師以 Socket.IO 送出「開始」「結束」，伺服器在同一活動的
依序佇列中檢查階段規則、保存（含伺服器時間）、再把老師版、各組學生版、大螢幕版的完整快照送到各自的房間。
快照帶版本號與伺服器時間，學生版只含公開資訊與自己的組別。伺服器重新啟動後讀回所有活動，學生與大螢幕自動重新加入、
回到原本的階段與組別，老師重新輸入 PIN。研究用原型已確認 52 個連線在 5 毫秒內全部收到快照、重新啟動後 1.2 秒內全部恢復
（[research.md](./research.md) 的「技術驗證」）。

## Technical Context

**Language/Version**：TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.22 以上（同 001）

**Primary Dependencies**：同 001（express 5.3、socket.io 4.8、zod 4、pino 10、tsx 4、react 19.3、react-router 8、vite 8、
tailwindcss 4.3）；新增 socket.io-client 4.8.4（`web` 的 dependencies、`server` 的 devDependencies）

**Storage**：`data/activities/<id>.json`（含題目集副本），題目集來源是 .xlsx 時另存 `<id>.source.xlsx`；老師憑證與各組
線上人數只在伺服器記憶體；學生身分與老師憑證在前端存於各分頁的 
…（以下省略 2408 字元）
```

### 其他 Claude 工作階段的附註　2026-10-23 03:10:07

收到。為了不讓你再解衝突，PR #7 已經完全不改 docs/traceability.md 了（commit 40507d9，改回 main 的版本）。D12 列和 R6、R11 的分工以 002 分支的版本為準。我用最新的 000（ba93518）和 001～006（002 是 5c57cb0）逐一測過合併，PR #7 都沒有衝突。
      
      下面這兩件請各子功能填追溯表時順便補上：
      - 003：R1 子功能欄加「003（只有學生能送出）」，E4-3 加「003（不送答案）」。
      - 004：Q12 的需求摘要改成「只寫作答格、以文字寫入，備份後可還原」。
      
      003 我沒有任何規劃或改動，也不會碰 specs/003-* 和 003 分支，你放心做 plan。我這邊只剩三張卡（R8、E4-1、E4-2）的答案還沒寫進基準。

### 執行指令：Record PR #7 traceability change in memory　2026-10-23 03:10:13

```bash
cd /tmp/claude/memory/team/silo && sed -i 's/ awaiting user OK (traceability.md conflicts with #8)\./ awaiting user OK (since 40507d9 it no longer touches traceability.md; merges cleanly with every branch)./' MEMORY.md && python3 - <<'EOF'
p='final-project-002.md'
s=open(p,encoding='utf-8').read()
a="- Expect merge conflicts with PR #7 in docs/traceability.md (R6, R11, D12; D8 between #6 and #7).\n"
assert a in s
s=s.replace(a,"- PR #7 reverted its traceability.md edits (40507d9, 10/23), so the 002 branch's R6/R11/D12 rows are authoritative and #7 merges cleanly.\n")
s=s.replace("- Traceability: PR #7 also edits the 子功能 column of R6, R11, D12 and Q12; keep #7's text when resolving.\n","")
open(p,'w',encoding='utf-8').write(s)
EOF
wc -c MEMORY.md final-project-002.md; grep -n "traceability" final-project-specs-003-006.md | cut -c1-120
```

結果：
```
4127 MEMORY.md
3282 final-project-002.md
7409 total
9:Part of [[final-project]] / [[final-project-roadmap]]. On 2026-10-22 the user said "我们现在还没有时间去寄�
21:- When 003 fills docs/traceability.md: add "003（只有學生能送出）" to R1 and "003（不送答案）" to E4-3
Shell cwd was reset to /home/claude/software_engineering_ncu_project
```

### 執行指令：Trim index and add 004 traceability note　2026-10-23 03:10:32

```bash
cd /tmp/claude/memory/team/silo && sed -i 's/ awaiting user OK (since 40507d9 it no longer touches traceability.md; merges cleanly with every branch)\./ awaiting user OK (no longer touches traceability.md)./' MEMORY.md && sed -i 's/^- When 003 fills docs\/traceability.md: add "003（只有學生能送出）" to R1 and "003（不送答案）" to E4-3/- When 003 fills docs\/traceability.md: add "003（只有學生能送出）" to R1 and "003（不送答案）" to E4-3; when 004 fills it, change the Q12 summary to 「只寫作答格、以文字寫入，備份後可還原」 (parallel thread, 10\/23)/' final-project-specs-003-006.md && wc -c MEMORY.md && grep -c "Q12 summary" final-project-specs-003-006.md
```

結果：
```
4076 MEMORY.md
1
Shell cwd was reset to /home/claude/software_engineering_ncu_project
```

### 執行指令：Read 002 plan project structure section　2026-10-23 03:10:47

```bash
sed -n '120,225p' specs/002-activity-session/plan.md
```

結果：
```
## Project Structure

### Documentation (this feature)

'''text
specs/002-activity-session/
├── spec.md
├── plan.md                    # 本檔
├── research.md                # Phase 0
├── data-model.md              # Phase 1
├── quickstart.md              # Phase 1：驗證指南
├── contracts/
│   ├── http-api.md            # 老師驗證、活動、以代碼查組別
│   └── realtime.md            # Socket.IO 事件、房間、回覆格式
├── checklists/
│   └── requirements.md
├── tasks.md                   # /speckit-tasks 產生
└── diagram-verification.md    # converge 時產生
'''

### Source Code (repository root)

只列出本子功能新增（＋）或修改（～）的檔案；其餘沿用 001 plan 的結構。

'''text
package.json                         ～ 不變（新增套件在各 workspace）
playwright.config.ts                 ～ 執行時產生 E2E_TEACHER_PIN；webServer 先放入測試題目集
.env.example                         ～ TEACHER_PIN
README.md                            ～ 老師 PIN 的設定方式與啟動訊息
scripts/seed-question-set.mjs        ＋ 把 T2 題目集放進指定的資料目錄（端對端測試與人工測試）

shared/src/
├── activity.ts                      ＋ Phase、Group、Round、PhaseTransition、ActivityQuestionSet、Activity、ActivitySummary
├── realtime.ts                      ～ 事件介面、三種快照、回覆格式、Presence、StudentIdentity
├── api/errors.ts                    ～ 新增錯誤代碼（contracts/http-api.md）
├── api/teacher-session.ts           ＋ PIN 驗證的請求與回應
├── api/activities.ts                ＋ 建立活動、活動清單、以代碼查組別
└── index.ts                         ～ 匯出
shared/tests/unit/                   ＋ activity.test.ts、realtime.test.ts（strict schema）

server/src/
├── config.ts                        ～ TE
…（以下省略 3629 字元）
```

### 執行指令：List headings in 002 design documents　2026-10-23 03:10:49

```bash
grep -n "^## \|^### " specs/002-activity-session/research.md specs/002-activity-session/data-model.md specs/002-activity-session/contracts/realtime.md specs/002-activity-session/quickstart.md
```

結果：
```
specs/002-activity-session/research.md:9:## 摘要
specs/002-activity-session/research.md:27:## 技術驗證（2026-10-22）
specs/002-activity-session/research.md:39:## R-01 老師 PIN 與老師憑證
specs/002-activity-session/research.md:68:## R-02 學生身分保存在分頁
specs/002-activity-session/research.md:89:## R-03 即時通道：房間與事件
specs/002-activity-session/research.md:112:## R-04 同步方式：完整快照
specs/002-activity-session/research.md:127:## R-05 依角色過濾
specs/002-activity-session/research.md:141:## R-06 階段狀態機與同時操作
specs/002-activity-session/research.md:158:## R-07 活動代碼
specs/002-activity-session/research.md:167:## R-08 活動保存與重新啟動
specs/002-activity-session/research.md:189:## R-09 斷線與重新連線
specs/002-activity-session/research.md:204:## R-10 前端頁面與共用 hook
specs/002-activity-session/research.md:221:## R-11 測試策略
specs/002-activity-session/research.md:253:## R-12 新增的套件
specs/002-activity-session/research.md:260:## R-13 與 001 的銜接
specs/002-activity-session/data-model.md:7:## 實體與類別圖對照
specs/002-activity-session/data-model.md:25:## Phase（階段）
specs/002-activity-session/data-model.md:43:## Group（組別）
specs/002-activity-session/data-model.md:53:## PhaseTransition（階段切換紀錄）
specs/002-activity-session/data-model.md:64:## ActivityQuestionSet（題目集副本）
specs/002-activity-session/data-model.md:77:## Round（回合）
specs/002-activity-session/data-model.md:90:## Activity（活動，保存的檔案）
specs/002-activity-session/data-model.md:139:## TeacherSession（老師憑證，伺服器記憶體）
specs/002-activity-session/data-model.md:149:## StudentIdentity（學生身分，分頁的 sessionStorage）
specs/002-a
…（以下省略 1870 字元）
```

### 執行指令：Read 002 data model　2026-10-23 03:10:50

```bash
cat specs/002-activity-session/data-model.md
```

結果：
```
# Data Model：002 活動與即時同步

> Phase 1 產出。實體與 spec 的 Key Entities、類別圖 `diagrams/002-session-class.puml` 一一對應。
> 型別以 zod schema 定義在 `shared/src/`，以下欄位名稱就是程式中的名稱。時間一律是伺服器時間，以 ISO 8601（UTC）保存
> （001 R-22），由注入的 `clock` 取得（約定 3）。

## 實體與類別圖對照

| spec 的實體 | 類別圖 | 程式型別 | 位置 | 保存在 |
|---|---|---|---|---|
| 活動 | 活動 Activity | `Activity` | `shared/src/activity.ts` | `data/activities/<id>.json` |
| 活動代碼 | 活動代碼 ActivityCode | `ActivityCode`（字串） | `shared/src/activity.ts`、`server/src/activities/activity-code.ts` | 活動檔案 |
| 回合 | 回合 Round | `Round` | `shared/src/activity.ts` | 活動檔案 |
| （回合中的題目） | 回合題目 RoundQuestion | `RoundQuestionView` | `shared/src/activity.ts` | 不保存，由題目集副本產生 |
| （建立時複製的題目集） | 題目集副本 QuestionSetCopy | `ActivityQuestionSet` | `shared/src/activity.ts` | 活動檔案 |
| 階段 | 階段 Phase | `Phase` | `shared/src/activity.ts` | 活動檔案 |
| 階段切換紀錄 | 階段切換紀錄 PhaseTransition | `PhaseTransition` | `shared/src/activity.ts` | 活動檔案 |
| 組別 | 組別 Group | `Group` | `shared/src/activity.ts` | 活動檔案 |
| 參與者（老師） | 老師 TeacherParticipant | `TeacherSession` | `server/src/teacher-auth/teacher-auth.ts` | 伺服器記憶體 |
| 參與者（學生） | 學生 StudentParticipant | `StudentIdentity`（分頁）、`socket.data` | `shared/src/realtime.ts`、`web/src/session/tab-storage.ts` | 分頁的 sessionStorage |
| 參與者（大螢幕） | 大螢幕 ScreenParticipant | `socket.data` | `server/src/realtime/activity-channel.ts` | 不保存 |
| 狀態快照 | 狀態快照 StateSnapshot 與三種角色版本 | `TeacherSnapshot`、`StudentSnapshot`、`ScreenSnapshot` | `shared/src/realtime.ts` | 不保存，每次產生 |
| （各組線上人數） | 老師版快照的「
…（以下省略 5812 字元）
```

### 執行指令：Read shared activity and realtime schemas　2026-10-23 03:10:52

```bash
cat shared/src/activity.ts shared/src/realtime.ts
```

結果：
```
import { z } from 'zod';
import { HeaderLayoutSchema, QuestionSchema } from './guided-notes';
import { QuestionSetNameSchema, SourceInfoSchema } from './question-set';

/**
 * 活動（002 data-model.md）：保存成 `<DATA_DIR>/activities/<id>.json`，讀檔時以這裡的 schema 驗證。
 * 003～006 在活動上加入的資料，由各自的 data-model 擴充這份定義，並視需要遞增 `schemaVersion`。
 */

/** 活動代碼使用的 31 個字元：去掉容易混淆的 0、O、1、I、L（002 research R-07）。 */
export const ACTIVITY_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ACTIVITY_CODE_LENGTH = 6;
export const ActivityCodeSchema = z.string().regex(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/, '活動代碼格式不正確');

/** 組數 2～10 組（FR-006、D6）；組名去除前後空白後 1～20 字（FR-007）。 */
export const GROUP_COUNT_MIN = 2;
export const GROUP_COUNT_MAX = 10;
export const GROUP_NAME_MAX_LENGTH = 20;

/** 階段：準備中 → 搶答中 → 已結束（D2）。 */
export const PhaseSchema = z.enum(['preparing', 'running', 'ended']);
export type Phase = z.infer<typeof PhaseSchema>;

/** 畫面上的階段名稱。 */
export const PHASE_LABELS: Readonly<Record<Phase, string>> = Object.freeze({
  preparing: '準備中',
  running: '搶答中',
  ended: '已結束',
});

export const GroupNameSchema = z
  .string()
  .trim()
  .refine((name) => name.length > 0, { message: '組名不可空白' })
  .refine((name) => [...name].length <= GROUP_NAME_MAX_LENGTH, { message: `組名最多 ${GROUP_NAME_MAX_LENGTH} 字` });

export const GroupIdSchema = z.string().regex(/^g([1-9]|10)$/, '組別編號格式不正確');

export const GroupSchema = z.object({
  /** `g1`～`g10`，依順序產生，建立後不變。 */
  id: GroupIdSchema,
  order: z.number().int()
…（以下省略 9910 字元）
```

### 執行指令：Read activity service, snapshots and broadcaster　2026-10-23 03:10:54

```bash
cat server/src/activities/activity-service.ts server/src/activities/snapshots.ts server/src/realtime/broadcaster.ts
```

結果：
```
import {
  type Activity,
  ActivityNameSchema,
  ActivitySchema,
  type ActivitySummary,
  type CreateActivityRequest,
  type Phase,
} from '@buzzer/shared';
import { ApiError } from '../http/api-error';
import { IMPORT_MESSAGES } from '../import/messages';
import type { Logger } from '../logger';
import type { QuestionSetRepository } from '../question-sets/question-set-repository';
import type { RandomInt } from '../random';
import type { ActivityBroadcast, BroadcastResult } from '../realtime/broadcaster';
import type { TeacherSession } from '../teacher-auth/teacher-auth';
import { generateActivityCode, normalizeActivityCode } from './activity-code';
import type { ActivityRepository } from './activity-repository';
import { checkGroups } from './group-rules';
import { KeyedSerialQueue } from './keyed-serial-queue';
import { ACTIVITY_MESSAGES } from './messages';
import { checkTransition } from './phase-rules';

export interface ActivityServiceDeps {
  repository: ActivityRepository;
  questionSets: QuestionSetRepository;
  clock: () => Date;
  newId: () => string;
  randomInt: RandomInt;
  logger: Logger;
  broadcaster: ActivityBroadcast;
}

/** 啟動時讀回活動的結果；`index.ts` 在終端機顯示數量與略過的檔名（002 T076）。 */
export interface ActivityLoadReport {
  loaded: number;
  /** 格式錯誤、檔名不一致或代碼重複而略過的檔名（不含內容）。 */
  skippedFiles: string[];
}

/** 本次只有一個回合（D1、D11）。 */
const FIRST_ROUND_ID = 'r1';

/**
 * 活動的建立、查詢與狀態（002 plan）。啟動時讀回全部活動放在記憶體（R-08），之後的查詢都不讀檔；
 * 修改一律「先保存再更新記憶體」，保存失敗時記憶體不變。003～006 透過這個服務修
…（以下省略 10758 字元）
```

### 執行指令：Read activity channel and JSON repository　2026-10-23 03:10:56

```bash
cat server/src/realtime/activity-channel.ts; sed -n '1,80p' server/src/activities/json-file-activity-repository.ts
```

結果：
```
import {
  type AckCallback,
  type AckFailure,
  type Activity,
  ChangePhaseRequestSchema,
  type ClientToServerEvents,
  ScreenWatchRequestSchema,
  StudentJoinRequestSchema,
  StudentLeaveRequestSchema,
  TeacherWatchRequestSchema,
} from '@buzzer/shared';
import type { z } from 'zod';
import type { ActivityService } from '../activities/activity-service';
import { ACTIVITY_MESSAGES } from '../activities/messages';
import { toScreenSnapshot, toStudentSnapshot, toTeacherSnapshot } from '../activities/snapshots';
import { ApiError } from '../http/api-error';
import { toApiError } from '../http/error-handler';
import type { Logger } from '../logger';
import { TEACHER_AUTH_MESSAGES } from '../teacher-auth/messages';
import { authRequiredError } from '../teacher-auth/teacher-auth-middleware';
import type { PresenceTracker } from './presence';
import { groupRoom, leaveActivityRooms, screenRoom, teacherRoom } from './rooms';
import type { RealtimeServer, RealtimeSocket } from './socket';

type EventName = keyof ClientToServerEvents;
/** 事件的內容型別。 */
export type RequestOf<E extends EventName> = Parameters<ClientToServerEvents[E]>[0];
/** 事件成功時回覆的內容（不含 `ok: true`）。 */
export type ResultOf<E extends EventName> = Parameters<ClientToServerEvents[E]>[1] extends AckCallback<infer T> ? T : never;

/** 處理一個事件：成功時回傳回覆內容；失敗時丟出 `ApiError`。 */
export type EventHandler<E extends EventName> = (socket: RealtimeSocket, request: RequestOf<E>) => Promise<ResultOf<E>> | ResultOf<E>;

export type Acti
…（以下省略 9379 字元）
```

### 執行指令：Read 001 plan project-wide conventions　2026-10-23 03:10:59

```bash
grep -n "全專案共用約定" -A40 specs/001-guided-notes-import/plan.md | sed -n '1,60p'
```

結果：
```
7:**Note**: 這是整個系統的第一個子功能，本 plan 同時定下全專案共用的技術架構與目錄結構（見「全專案共用約定」），
8-002～006 沿用。以 `diagrams/001-import-*.puml` 三張圖作為主要藍圖（憲章原則十）。
9-
10-## Summary
11-
12-老師貼上 Google 試算表網址或上傳 .xlsx，系統讀出整份活頁簿的值與合併範圍，轉成相同格式的「儲存格網格」，
13-交給一個不依賴網路的純函式解析器：依表頭關鍵字（或 `{{答}}` 標記）找出題號欄與作答格，逐列辨識單題、題組與
14-空白列，產生預覽。老師確認後，伺服器依預覽快照建立題目集，保存成本機 JSON 檔（.xlsx 另存原始檔），供 002 選用、
15-004 匯出。技術上採 TypeScript + npm workspaces（`shared/`、`server/`、`web/`）、Express 5 + Socket.IO 骨架、
16-React 19 + Vite + Tailwind CSS；研究用原型已確認解析演算法對 T1～T5 六份測試資料的結果與預期完全相同
17-（[research.md](./research.md) R-10）。
18-
19-## Technical Context
20-
21-**Language/Version**: TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.22 以上
22-
23-**Primary Dependencies**：
24-
25-- 後端：express 5.3、socket.io 4.8、@googleapis/sheets 18、google-auth-library 11、exceljs 4.4.0、zod 4、pino 10、tsx 4
26-- 前端：react 19.3、react-dom 19.3、react-router 8、vite 8、@vitejs/plugin-react 6、tailwindcss 4.3、@tailwindcss/vite 4.3
27-- 共用：zod 4（`shared/` 的 schema 與型別）
28-- 開發：typescript 6.0、vitest 5、supertest 7、@testing-library/react 16、jsdom、@playwright/test 1.64、concurrently 10、@types/node 22
29-
30-**Storage**：本機 JSON 檔，`data/question-sets/<編號>.json`，.xlsx 來源另存 `<編號>.source.xlsx`（`data/` 不進版控）；
31-未確認的匯入預覽只存在伺服器記憶體（30 分鐘到期）
32-
33-**Testing**：Vitest（單元、測試資料比對、整合、元件）、supertest（HTTP）、@testing-library/react + jsdom（元件）、
34-Playwright（端對端，Chromium）；測試資料 `tests/fixtures/`，自動測試不連線到 Google
35-
36-**Target Platform**：Windows 10/11 本機（macOS、Linux 也可執行；CI 為 ubuntu-latest）；瀏覽器為最新版 Chrome 或 Edg
…（以下省略 1376 字元）
```

### 執行指令：Read 003 diagrams　2026-10-23 03:11:00

```bash
cat diagrams/003-buzz-component.puml diagrams/003-buzz-class.puml diagrams/003-buzz-sequence.puml
```

結果：
```
@startuml 003-buzz-component
skinparam defaultFontName "Microsoft JhengHei"
skinparam componentStyle rectangle
title 003 搶答作答與判定：組件圖（邏輯組件）

actor "學生" as Student
actor "老師" as Teacher

package "學生畫面" {
  [作答頁\n（題號、輸入框、送出、本組已送出）] as AnswerPage
}

package "老師畫面" {
  [作答矩陣\n（題 × 組：是否送出、順位、答案、成功組）] as MatrixPage
  [「顯示題目敘述」開關] as TextToggle
}

package "伺服器" {
  [提交管線\n（驗證 → 給序號 → 記錄 → 判定）] as Pipeline
  [提交驗證\n（階段、身分、題號、空白、200 字、題組完整、重送）] as Validator
  [答案正規化] as Normalizer
  [序號產生器\n（活動內遞增）] as Sequencer
  [事件紀錄\n（只增不改）] as EventLog
  [判定器] as Judge
  interface "排名規則" as RankingRule
  [純速度規則] as SpeedRule
  [可見性過濾\n（老師版、各組版、大螢幕版）] as Visibility
}

package "002 子功能" #EEF5FF {
  [活動服務\n（目前階段）] as ActivityService
  [即時通道\n（老師、各組、大螢幕分開廣播）] as Channel
  [活動儲存庫] as ActivityRepo
}

database "本機資料\n（活動、事件紀錄）" as LocalData

package "後續子功能（本子功能只預留位置）" #EEEEEE {
  [均分上限規則（005）] as CapRule
  [結果與匯出（004）] as Results
  [判錯遞補（006）] as Judging
}

Student --> AnswerPage
Teacher --> MatrixPage
Teacher --> TextToggle

AnswerPage --> Channel : 送出答案
TextToggle --> Channel : 切換顯示設定
Channel --> Pipeline : 提交
Pipeline --> Validator
Validator --> Normalizer : 檢查前先正規化
Validator --> ActivityService : 是否「搶答中」
Pipeline --> Sequencer
Pipeline --> EventLog : 附加（接受或拒收）
Pipeline --> Judge : 重新判定該題
Judge --> EventLog : 讀取
Judge --> RankingRule
SpeedRule ..|> RankingRule
CapRule ..|> RankingRule
EventLog --> ActivityRepo : 與活動一起保存
ActivityRepo --> LocalData
Judge --> Visibility : 判定結果
Pipeline --> Visibility : 作
…（以下省略 4120 字元）
```

### 執行指令：Read relevant baseline v0.6 rows from PR #7　2026-10-23 03:11:04

```bash
B=$(gh api repos/asdf243/software_engineering_NCU_project/pulls/7 --jq .head.ref); echo $B; git fetch -q origin $B 2>&1 | grep -v moved; git show origin/$B:docs/共同需求基準.md | grep -n -E "^\| *(R3|R4|R7|R9|R10|E1|D1|D3|D4|D8|D11|D12|E4-3) " | cut -c1-700
```

結果：
```
claude/project-thread-4ums9v
25:| R3 | 老師可開啟、結束搶答 | 「開始」後學生才能作答；「結束」後所有提交一律拒收 |
26:| R4 | 老師可檢視作答狀況與結果 | 搶答中即時看到「每題 × 每組」是否已送出、送出順位與答案；結束後看到每題成功組 |
29:| R7 | 學生以組為單位送出答案 | 同組任何一人送出即代表全組；同組其他成員畫面同步顯示「已送出」 |
31:| R9 | 結束前看不到其他組作答狀況 | **伺服器**在結束前不得把其他組的任何作答資料送給學生端（不只是前端隱藏）；本組的順位與是否成功也不送，因為會透露其他組的狀況 |
32:| R10 | 最快搶答的組別為成功答案 | 先後以伺服器收到的順序判定，不採用客戶端時間 |
41:| E1 | 匯入題組 | 題組內所有小題必須一起填完、一起送出；只填一部分時不能送出 |
46:| E4-3 | 大螢幕結果頁 | 唯讀頁面，適合投影：搶答中顯示倒數與「已送出組數」（不顯示答案，也不顯示是哪幾組送出），結束後顯示每題成功組與答案 |
79:| D1 | **整份開放**：老師按「開始」後所有題目同時開放，各組可按任意順序作答；每題各自判定成功組 |
81:| D3 | 每組每題只接受**第一筆**送出，送出後不能修改；空白答案（只有空白字元也算）拒收；單一答案上限 200 字，題組的每個小題各自計算，看得到的字元不論全形、半形都算 1 個字；答案在檢查、保存與匯出前只去掉前後的空白字元（包含全形空白與換行），中間的空白、全形半形與換行都保持學生送出的原樣；事件紀錄另外保留送出時的原文 |
82:| D4 | 先後判定：伺服器收到時給遞增序號；同組兩人同時送出只接受先到的一筆 |
86:| D8 | 學生端預設只顯示題號；老師可開啟「顯示題目敘述」 |
89:| D11 | 預留擴充點：排名規則可替換、活動以「回合」組織題目、保存完整提交事件紀錄、答案正規化函式（為方案三準備） |
90:| D12 | 活動保存在本機檔案；伺服器重新啟動後保留所有活動，並回到重新啟動前的階段，學生重新連線即可繼續 |
```

### 執行指令：Read question schema and student phase view　2026-10-23 03:11:10

```bash
grep -n "QuestionSchema\|SubQuestionSchema\|label\|description\|QuestionTypeSchema" shared/src/guided-notes.ts | head -30; sed -n '1,80p' web/src/pages/student/StudentPhaseView.tsx
```

結果：
```
33:export const QuestionTypeSchema = z.enum(['single', 'group']);
34:export type QuestionType = z.infer<typeof QuestionTypeSchema>;
36:export const SubQuestionSchema = z
39:    label: z.string().nullable(),
40:    labelNumber: z.number().nullable(),
41:    labelCell: CellRefSchema.nullable(),
44:    description: z.string().nullable(),
46:  .refine((sub) => (sub.label === null) === (sub.labelCell === null), {
48:    path: ['labelCell'],
50:  .refine((sub) => sub.label !== null || sub.labelNumber === null, {
51:    message: '沒有標籤時 labelNumber 必須為 null',
52:    path: ['labelNumber'],
54:export type SubQuestion = z.infer<typeof SubQuestionSchema>;
56:export const QuestionSchema = z
61:    type: QuestionTypeSchema,
62:    description: z.string(),
63:    subQuestions: z.array(SubQuestionSchema).min(1),
73:export type Question = z.infer<typeof QuestionSchema>;
118:    questions: z.array(QuestionSchema).min(1),
import type { RoundQuestionView, StudentSnapshot } from '@buzzer/shared';
import { PhaseBadge } from '../../components/PhaseBadge';
import { secondaryButton } from '../../components/styles';
import { STUDENT_MESSAGES } from './messages';

/**
 * 學生加入後的畫面（FR-017～FR-019）：上方是自己的組別與「離開活動」，下方依階段顯示。
 * 沒有任何老師控制項；003 在每題的作答區加入作答，004 在已結束加入結果。
 */
export function StudentPhaseView({ snapshot, onLeave }: { snapshot: StudentSnapshot; onLeave: () => void }) {
  const questions = snapshot.round.questions;
  const text = {
    preparing: { title: STUDENT_MESSAGES.waiting, hint: STUDENT_MESS
…（以下省略 1777 字元）
```

### 執行指令：Read Question schema and T2 fixture questions　2026-10-23 03:11:13

```bash
sed -n '30,75p' shared/src/guided-notes.ts; python3 -c "
import json;d=json.load(open('tests/fixtures/question-sets/T2-group.json'))
for q in d['questions']: print(q['number'],q['type'],repr(q['description'])[:60],[ (s['label'],s['labelNumber'],(s.get('description') or '')[:30]) for s in q['subQuestions']])"
```

結果：
```
export type HeaderLayout = z.infer<typeof HeaderLayoutSchema>;

/** 題型：單題只有一個小題，題組有兩個以上（Q6、FR-012）。 */
export const QuestionTypeSchema = z.enum(['single', 'group']);
export type QuestionType = z.infer<typeof QuestionTypeSchema>;

export const SubQuestionSchema = z
  .object({
    order: PositiveInt,
    label: z.string().nullable(),
    labelNumber: z.number().nullable(),
    labelCell: CellRefSchema.nullable(),
    answerCell: CellRefSchema,
    originalValue: CellValueSchema,
    description: z.string().nullable(),
  })
  .refine((sub) => (sub.label === null) === (sub.labelCell === null), {
    message: '有標籤時必須有標籤格，沒有標籤時標籤格必須為 null',
    path: ['labelCell'],
  })
  .refine((sub) => sub.label !== null || sub.labelNumber === null, {
    message: '沒有標籤時 labelNumber 必須為 null',
    path: ['labelNumber'],
  });
export type SubQuestion = z.infer<typeof SubQuestionSchema>;

export const QuestionSchema = z
  .object({
    number: PositiveInt,
    rawNumber: CellValueSchema,
    numberCell: CellRefSchema,
    type: QuestionTypeSchema,
    description: z.string(),
    subQuestions: z.array(SubQuestionSchema).min(1),
  })
  .refine((question) => question.type === (question.subQuestions.length === 1 ? 'single' : 'group'), {
    message: '一個小題是 single，兩個以上是 group',
    path: ['type'],
  })
  .refine((question) => question.subQuestions.every((sub, index) => sub.order === index + 1), {
    message: '小題的 order 必須從 1 起依序遞增',
    path: ['subQuestions'],
  });
export type Question = z.infer<ty
…（以下省略 554 字元）
```

### 執行指令：Read error codes and client id generation　2026-10-23 03:14:10

```bash
cat shared/src/api/errors.ts | head -80; grep -n "getRandomValues\|randomUUID" -r web/src shared/src | head
```

結果：
```
import { z } from 'zod';

/**
 * API 錯誤代碼與錯誤格式（contracts/teacher-api.md、plan「全專案共用約定」第 1 點）。
 * 002 起新增的錯誤代碼也加在這裡，並在 `API_ERROR_STATUS` 指定 HTTP 狀態碼。
 */

export const API_ERROR_STATUS = {
  VALIDATION_ERROR: 400,
  INVALID_URL: 400,
  GOOGLE_DISABLED: 409,
  SPREADSHEET_NOT_ACCESSIBLE: 403,
  GOOGLE_TIMEOUT: 504,
  GOOGLE_UNAVAILABLE: 502,
  FILE_TOO_LARGE: 413,
  FILE_NOT_XLSX: 415,
  FILE_UNREADABLE: 422,
  PREVIEW_NOT_FOUND: 404,
  PREVIEW_HAS_ERRORS: 409,
  SHEET_NOT_FOUND: 404,
  QUESTION_SET_NOT_FOUND: 404,
  NOT_FOUND: 404,
  INTERNAL_ERROR: 500,
  // 002（contracts/http-api.md「新增的錯誤代碼」）。NOT_TEACHER 與 PHASE_* 只出現在 Socket.IO 回覆，HTTP 狀態只用於分類。
  TEACHER_AUTH_REQUIRED: 401,
  PIN_INCORRECT: 401,
  NOT_TEACHER: 403,
  ACTIVITY_NOT_FOUND: 404,
  ACTIVITY_CODE_NOT_FOUND: 404,
  GROUP_NOT_FOUND: 404,
  INVALID_GROUP_COUNT: 422,
  INVALID_GROUP_NAME: 422,
  INVALID_ACTIVITY_NAME: 422,
  PHASE_ALREADY_CURRENT: 409,
  PHASE_SKIPPED: 409,
  PHASE_BACKWARD: 409,
} as const;

export type ApiErrorCode = keyof typeof API_ERROR_STATUS;

const API_ERROR_CODES = Object.keys(API_ERROR_STATUS) as [ApiErrorCode, ...ApiErrorCode[]];
export const ApiErrorCodeSchema = z.enum(API_ERROR_CODES);

/** 錯誤回應：`message` 說明發生什麼事，`hint` 說明下一步（憲章原則八）。 */
export const ApiErrorBodySchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string().min(1),
    hint: z.string().optional(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});
export type ApiErrorBody =
…（以下省略 252 字元）
```

### 進度清單　2026-10-23 03:14:13

```
003 搶答作答與判定：plan

✓ 把 002 合并进 003 分支，PR #9 的 base 改成 002（710 个测试照常通过）
✱ /speckit-plan：已读完 spec、三张图与 002 的程式，正在整理技术决定（事件纪录存放方式、序号、重送、学生端过滤）
○ data-model、contracts、quickstart、图表调整
○ checklist、tasks、analyze
○ 汇出 AI log、更新 PR #9 说明
```

結果：
```
Status updated.
```

### 執行指令：Read participant id helper and realtime contract　2026-10-23 03:14:14

```bash
cat web/src/session/participant-id.ts; sed -n '1,80p' specs/002-activity-session/contracts/realtime.md
```

結果：
```
/**
 * 分頁代碼：16 個隨機位元組的十六進位字串（002 research R-02）。
 * 用 `crypto.getRandomValues` 而不是 `crypto.randomUUID`，因為後者只能在 HTTPS 或 localhost 使用，
 * 學生用手機以區網 IP 連線時也要能產生。
 */
export function newParticipantId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
# Contract：002 的即時事件（Socket.IO）

> 老師、學生、大螢幕頁面與伺服器之間的即時通道（research R-03～R-05、R-09）。事件名稱與內容的 zod schema 定義在
> `shared/src/realtime.ts`（`ClientToServerEvents`、`ServerToClientEvents`，001 已建立空介面），伺服器與畫面共用。
> 快照欄位見 [data-model.md](../data-model.md#狀態快照)，錯誤代碼見 [http-api.md](./http-api.md#新增的錯誤代碼)。

## 連線

- 路徑 `/socket.io`，與 HTTP 同一個連接埠（001 R-19）；開發時由 Vite 代理。
- 老師頁面在握手時帶 `auth: { teacherToken }`；伺服器驗證後在 `socket.data.teacher` 記下老師頁面編號，
  無效時不拒絕連線，但之後的老師事件都回覆 `TEACHER_AUTH_REQUIRED`。學生與大螢幕頁面不帶 `auth`。
- 用戶端設定：`reconnectionDelay: 500`、`reconnectionDelayMax: 1500`、`randomizationFactor: 0.3`；
  伺服器設定：`pingInterval: 10000`、`pingTimeout: 5000`（research R-09）。
- **每次** `connect`（第一次連線、重新連線、伺服器重新啟動後）用戶端都重新送出自己角色的加入事件；
  伺服器在斷線時自動把連線移出所有房間。

## 房間

| 房間 | 成員 | 收到的事件 |
|---|---|---|
| `a:<activityId>:teacher` | 這個活動的老師頁面 | `teacher:snapshot`、`teacher:presence` |
| `a:<activityId>:g:<groupId>` | 這一組的學生頁面 | 這一組的 `student:snapshot` |
| `a:<activityId>:screen` | 這個活動的大螢幕頁面 | `screen:snapshot` |

一條連線同時只屬於一個活動、一種角色；送出新的加入事件時，伺服器先讓它離開原本的房間。沒有包含所有學生的房間
（research R-05）。

## 回覆格式（ack）

用戶端送出的每個事件都帶回覆函式。回覆為：

'''text
成功：{ ok: true, ...（依事件而定） }
失敗：{ ok: fa
…（以下省略 1369 字元）
```

## Claude　2026-10-23 03:14:19

Before writing research.md, measuring how expensive a full-file write per submission (with fsync) actually is:

### 執行指令：Inspect atomic JSON write helper　2026-10-23 03:14:21

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad && sed -n '1,60p' server/src/storage/json-file.ts | grep -n "export\|fsync\|sync\|rename" 
```

結果：
```
1:import { open, readFile, rename, rm } from 'node:fs/promises';
7: * 寫入一律「先寫暫存檔、sync 到磁碟、再改名覆蓋」：寫到一半當機時，原本的檔案仍然完整；
12:export class JsonFileError extends Error {
36:export async function writeFileAtomic(path: string, data: string | Uint8Array): Promise<void> {
42:      await handle.sync();
46:    await rename(tmp, path);
54:export async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
59:export async function readJsonFile<T extends z.ZodType>(path: string, schema: T): Promise<z.output<T> | null> {
```

### 執行指令：Benchmark full-file save versus append per submission　2026-10-23 03:14:35

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; mkdir -p $SP/bench && cat > $SP/bench/save-bench.ts <<'EOF'
// 003 research：每筆提交都重寫整個活動檔（含 sync）的成本。不進 repo。
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { appendFile, open } from 'node:fs/promises';
import { ActivitySchema } from '/home/claude/software_engineering_ncu_project/shared/src/activity.ts';
import { writeJsonAtomic } from '/home/claude/software_engineering_ncu_project/server/src/storage/json-file.ts';

const repo = '/home/claude/software_engineering_ncu_project';
const t2 = JSON.parse(readFileSync(join(repo, 'tests/fixtures/question-sets/T2-group.json'), 'utf8'));
// 擴充成 20 題（T2 的 4 題重複 5 次並重新編號）。
const questions = Array.from({ length: 20 }, (_, i) => ({ ...t2.questions[i % 4], number: i + 1 }));
const dir = join(process.argv[2]!, 'bench-data');
mkdirSync(dir, { recursive: true });
const base = {
  schemaVersion: 1, id: '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d', code: 'K7M2QX', name: '效能測試', createdAt: '2026-11-03T06:00:00.000Z',
  revision: 1, phase: 'running',
  transitions: [{ from: 'preparing', to: 'running', at: '2026-11-03T06:01:00.000Z', by: { kind: 'teacher', teacherSessionId: '0f6c1d2e-1111-4222-8333-444455556666' } }],
  groups: Array.from({ length: 10 }, (_, i) => ({ id: `g${i + 1}`, order: i + 1, name: `第 ${i + 1} 組` })),
  rounds: [{ id: 'r1', order: 1, questionNumbers: questions.map((q) => q.number) }],
  questionSet: { id: t2.id, name: t2.name, importedAt: t2.importedAt, source: t2.source, layout: t2.layout, questions },
  sourceFile: null,
};
const submission = (seq: number) => ({
  seq, submissionId: seq.toString(16).padStart(32, '0'), receivedAt: '2026-11-03T06:02:00.000Z', groupId: `g${(seq % 10) + 1}`,
  participantId: 'a'.repeat(32), questionNumber: (seq % 20) + 1,
  answers: [{ raw: '  中央處理器 CPU ', normalized: '中央處理器 CPU' }, { raw: '作業系統', normalized: '作業系統' }],
  outcome: { kind: 'accepted' },
});
for (const count of [0, 200, 600]) {
  const activity = { ...base, submissions: Array.from({ length: count }, (_, i) => submission(i + 1)) };
  const times: number[] = [];
  let size = 0;
  for (let i = 0; i < 60; i += 1) {
    const start = performance.now();
    ActivitySchema.parse(activity);
    const text = JSON.stringify(activity, null, 2);
    size = Buffer.byteLength(text);
    await writeJsonAtomic(join(dir, 'a.json'), activity);
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  console.log(`整檔重寫：提交 ${count} 筆、檔案 ${(size / 1024).toFixed(0)} KB：中位數 ${times[30]!.toFixed(1)} ms、最慢 ${times[59]!.toFixed(1)} ms`);
}
// 對照：逐行附加 + sync
const handle = await open(join(dir, 'events.jsonl'), 'a');
const times: number[] = [];
for (let i = 0; i < 60; i += 1) {
  const start = performance.now();
  await handle.appendFile(JSON.stringify(submission(i + 1)) + '\n');
  await handle.sync();
  times.push(performance.now() - start);
}
await handle.close();
times.sort((a, b) => a - b);
console.log(`逐行附加：中位數 ${times[30]!.toFixed(2)} ms、最慢 ${times[59]!.toFixed(2)} ms`);
EOF
cd /home/claude/software_engineering_ncu_project && npx tsx $SP/bench/save-bench.ts $SP/bench 2>&1 | tail -6
```

結果：
```
at Pipe.onStreamRead (node:internal/stream_base_commons:189:23) {
  name: 'TransformError',
  code: 'ERR_REQUIRE_ASYNC_MODULE'
}

Node.js v22.22.0
```

### 執行指令：Run benchmark as ES module　2026-10-23 03:14:41

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; mv $SP/bench/save-bench.ts $SP/bench/save-bench.mts && cd /home/claude/software_engineering_ncu_project && npx tsx $SP/bench/save-bench.mts $SP/bench 2>&1 | tail -6
```

結果：
```
整檔重寫：提交 0 筆、檔案 27 KB：中位數 2.7 ms、最慢 30.6 ms
整檔重寫：提交 200 筆、檔案 130 KB：中位數 4.7 ms、最慢 11.5 ms
整檔重寫：提交 600 筆、檔案 337 KB：中位數 10.4 ms、最慢 18.9 ms
逐行附加：中位數 0.60 ms、最慢 1.91 ms
```

### 執行指令：Break down save cost into parse, stringify, write　2026-10-23 03:15:10

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; cd $SP/bench && python3 - <<'EOF'
p='save-bench.mts'
s=open(p,encoding='utf-8').read()
s=s.replace("""for (const count of [0, 200, 600]) {""","""import { writeFileAtomic } from '/home/claude/software_engineering_ncu_project/server/src/storage/json-file.ts';
for (const count of [600, 1500]) {
  const activity = { ...base, submissions: Array.from({ length: count }, (_, i) => submission(i + 1)) };
  const parse: number[] = [], str: number[] = [], write: number[] = [];
  let size = 0;
  for (let i = 0; i < 60; i += 1) {
    let t = performance.now(); ActivitySchema.parse(activity); parse.push(performance.now() - t);
    t = performance.now(); const text = JSON.stringify(activity); str.push(performance.now() - t); size = Buffer.byteLength(text);
    t = performance.now(); await writeFileAtomic(join(dir, 'b.json'), text); write.push(performance.now() - t);
  }
  const med = (a: number[]) => a.sort((x, y) => x - y)[30]!.toFixed(1);
  const max = (a: number[]) => a.sort((x, y) => x - y)[59]!.toFixed(1);
  console.log(`拆開：提交 ${count} 筆、不縮排 ${(size / 1024).toFixed(0)} KB：parse ${med(parse)}/${max(parse)} ms、stringify ${med(str)}/${max(str)} ms、寫入+sync ${med(write)}/${max(write)} ms`);
}
for (const count of [0, 200, 600]) {""")
open(p,'w',encoding='utf-8').write(s)
EOF
cd /home/claude/software_engineering_ncu_project && npx tsx $SP/bench/save-bench.mts $SP/bench 2>&1 | tail -7; df -h $SP | tail -1
```

結果：
```
拆開：提交 600 筆、不縮排 220 KB：parse 0.9/15.5 ms、stringify 1.9/5.6 ms、寫入+sync 3.3/13.9 ms
拆開：提交 1500 筆、不縮排 527 KB：parse 0.5/1.5 ms、stringify 4.6/9.4 ms、寫入+sync 4.9/12.7 ms
整檔重寫：提交 0 筆、檔案 27 KB：中位數 2.3 ms、最慢 6.5 ms
整檔重寫：提交 200 筆、檔案 130 KB：中位數 4.3 ms、最慢 10.0 ms
整檔重寫：提交 600 筆、檔案 337 KB：中位數 10.1 ms、最慢 19.7 ms
逐行附加：中位數 0.56 ms、最慢 1.09 ms
/dev/vda        252G   10G   29G  26% /
```

### 執行指令：Read queue, revision gating and repository interface　2026-10-23 03:16:19

```bash
cat server/src/activities/keyed-serial-queue.ts; grep -n "revision" web/src/realtime/useActivityChannel.ts | head; cat server/src/activities/activity-repository.ts
```

結果：
```
/**
 * 以鍵（活動編號）區分的 Promise 佇列（002 research R-06）：同一個鍵的工作依送入順序一個一個執行，
 * 前一個失敗不影響下一個；不同鍵互不等待。003 的作答也使用同一個佇列，讓序號與保存順序一致。
 */
export class KeyedSerialQueue {
  readonly #tails = new Map<string, Promise<void>>();

  run<T>(key: string, task: () => Promise<T> | T): Promise<T> {
    const previous = this.#tails.get(key) ?? Promise.resolve();
    const result = previous.then(task);
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    this.#tails.set(key, tail);
    void tail.then(() => {
      // 最後一個工作完成後移除，避免留下空的佇列。
      if (this.#tails.get(key) === tail) this.#tails.delete(key);
    });
    return result;
  }

  /** 目前有工作在執行或等待的鍵的數目（測試用）。 */
  get pendingKeys(): number {
    return this.#tails.size;
  }
}
44: * 保存最新的快照。快照的 `revision` 比目前的小就忽略，否則整份取代；換到另一個活動時先清掉快照與版本號。
74:      update((current) => (current.snapshot !== null && snapshot.revision < current.snapshot.revision ? {} : { snapshot }));
import type { Activity } from '@buzzer/shared';

/** 讀回的活動與無法讀取而略過的檔案。 */
export interface LoadedActivities {
  activities: Activity[];
  /** 略過的檔名（不含內容），啟動時在終端機提示（002 T076）。 */
  skippedFiles: string[];
}

/** 活動的保存方式（002 data-model「Activity」）。003～006 透過 `ActivityService` 修改活動，不直接使用。 */
export interface ActivityRepository {
  /** 讀回全部活動；格式錯誤的檔案略過並記錄 log。 */
  loadAll(): Promise<LoadedActivities>;
  /** 保存整個活動（覆蓋舊版本）；寫入完成後才回傳。 */
  save(activity: Activity): Promise<void>;
  /** 保存題目集原始 .xlsx 的副本，回傳檔名（記在 `Activity.sourceFile`）。 */
  saveSourceFile(activity
…（以下省略 45 字元）
```

### 執行指令：Read plan template copy and spec-kit scripts　2026-10-23 03:16:25

```bash
cat specs/003-buzzing/plan.md | head -60; ls .specify/scripts/powershell/
```

結果：
```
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

**Target Platform**: [e.g., Linux server, iOS 15+, WASM or NEEDS CLARIFICATION]

**Project Type**: [e.g., library/cli/web-service/mobile-app/compiler/desktop-app or NEEDS CLARIFICATION]

**Performance Goals**: [domain-specific, e.g., 1000 req/s, 10k lines/sec, 60 fps or NEEDS CLARIFICATION]

**Constraints**: [domain-specific, e.g., <200ms p95, <100MB memory, offline-capable or NEEDS CLARIFICATION]

**Scale/Scope**: [domain-specific, e.g., 10k users, 1M LOC, 50 screens or NEEDS CLARIFICATION]

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check 
…（以下省略 739 字元）
```

### 執行指令：Read 002 research format sample　2026-10-23 03:16:27

```bash
sed -n '1,40p;112,160p' specs/002-activity-session/research.md
```

結果：
```
# Research：002 活動與即時同步

> Phase 0 產出。沿用 [001 的 research](../001-guided-notes-import/research.md) 與
> [001 plan 的「全專案共用約定」](../001-guided-notes-import/plan.md#全專案共用約定002006-沿用)，這裡只記錄 002 新增的決定。
> 文中「001 R-05」指 001 research 的 R-05，「約定 3」指全專案共用約定第 3 點；沒有標示子功能的 R-xx 指本文件。
>
> 套件版本於 2026-10-22 以 `npm view <套件> version` 確認。

## 摘要

| # | 主題 | 決定 |
|---|---|---|
| R-01 | 老師 PIN 與老師憑證 | PIN 由 `TEACHER_PIN` 提供，沒設定就在啟動時產生 6 位數；通過後發給分頁一張只存在伺服器記憶體的憑證 |
| R-02 | 學生身分 | 分頁的 sessionStorage 保存「代碼、組別、分頁代碼」；每次連線都重新送出加入，伺服器不保存參與者清單 |
| R-03 | 即時通道 | Socket.IO 房間依角色分開：老師、每一組、大螢幕；用戶端事件一律附回覆（ack），內容以 zod 驗證 |
| R-04 | 同步方式 | 每次狀態改變都送出各角色的完整快照，快照帶版本號與伺服器時間 |
| R-05 | 依角色過濾 | 快照由純函式依角色產生；組別專屬的資料只送到該組的房間；以測試記錄學生收到的全部內容 |
| R-06 | 階段狀態機與同時操作 | 階段規則是純函式；同一活動的操作依序處理；切換紀錄保存發出者 |
| R-07 | 活動代碼 | 6 個字元，從 31 個不易混淆的字元中隨機產生；輸入時先做 NFKC、去除前後空白、轉大寫 |
| R-08 | 活動保存與重新啟動 | 每個活動一個 JSON 檔，先保存再廣播；啟動時讀回全部活動；建立時複製題目集與原始 .xlsx |
| R-09 | 斷線與重新連線 | 用戶端重新連線間隔 0.5～1.5 秒；頁面回到前景或網路恢復時立刻重試；伺服器 ping 間隔 10 秒 |
| R-10 | 前端頁面與共用 hook | React Router 路由加上老師、學生、大螢幕頁面；`useActivityChannel` 包裝即時連線，003～006 共用 |
| R-11 | 測試策略 | 純函式單元測試；真實 Socket.IO 伺服器的整合測試（含 50 個學生連線與重新啟動）；Playwright 多分頁端對端測試 |
| R-12 | 新增的套件 | 只新增 `socket.io-client` 4.8（與 001 已使用的 Socket.IO 同一套） |
| R-13 | 與 001 的銜接 | 老師 PIN 保護整個 `/api/teacher`（含 001 的匯入 API 與頁面）；題目集只透過 `QuestionSetRepository` 讀取 |

## 技術驗證（2026-10-22）

以研究用原型（不進 repo）驗證 R-03、R-04、R-05、R-08、R-09 的做法，Socket.IO 4.8.4，本機 Linux、Node 22.22：

- 老師 1 個、大螢幕 1 個、10 組各 5 個學生連線（共 52 個），依房間送出各角色快照：52 個連線全部收到，
  最慢
…（以下省略 2649 字元）
```

### 執行指令：Verify trim and grapheme counting behavior in Node　2026-10-23 03:16:35

```bash
node -e '
const seg = new Intl.Segmenter("zh-Hant", { granularity: "grapheme" });
const count = (s) => [...seg.segment(s)].length;
console.log(JSON.stringify("　 中央 處理器\n\r\t ﻿".trim()), count("中央處理器"), count("ＣＰＵ"), count("é"), count("👨‍👩‍👧"), count("a\r\nb"), [..."👨‍👩‍👧"].length, "​".trim().length);
'
```

結果：
```
"中央 處理器" 5 3 1 1 3 5 1
```

## Claude　2026-10-23 03:16:39

Measurements and checks done. Writing research.md:

### Write：`/home/claude/software_engineering_ncu_project/specs/003-buzzing/research.md`　2026-10-23 03:18:31

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/003-buzzing/research.md (file state is current in your context — no need to Read it back)
```

### Edit：`/home/claude/software_engineering_ncu_project/specs/003-buzzing/research.md`　2026-10-23 03:18:38

結果：
```
The file /home/claude/software_engineering_ncu_project/specs/003-buzzing/research.md has been updated successfully. (file state is current in your context — no need to Read it back)
```

### 執行指令：Locate transport length limit text in research　2026-10-23 03:19:01

```bash
sed -i 's/`answers` 是 1～50 個字串、每個字串最多\n     2,000 個 UTF-16 字元/X/' specs/003-buzzing/research.md && grep -n "2,000" specs/003-buzzing/research.md
```

結果：
```
70:     2,000 個 UTF-16 字元、`submissionId` 是 32 個十六進位字元。不符合時回覆 `VALIDATION_ERROR`，**不寫進事件紀錄**
[This command modified 1 file you've previously read: specs/003-buzzing/research.md. Call Read before editing.]
```

### 執行指令：Lower transport limit to 1000 characters　2026-10-23 03:19:06

```bash
sed -i '70s/2,000 個 UTF-16 字元、/1,000 個 UTF-16 字元（200 字上限的 5 倍，只用來擋住異常的大量資料）、/' specs/003-buzzing/research.md && sed -n 69,71p specs/003-buzzing/research.md
```

結果：
```
1. **內容格式**（zod，`shared/src/buzzing.ts`）：`questionNumber` 是正整數、`answers` 是 1～50 個字串、每個字串最多
     1,000 個 UTF-16 字元（200 字上限的 5 倍，只用來擋住異常的大量資料）、`submissionId` 是 32 個十六進位字元。不符合時回覆 `VALIDATION_ERROR`，**不寫進事件紀錄**
     （不是一筆可以歸屬到某組某題的提交），只在伺服器 log 記下連線與活動。
[This command modified 1 file you've previously read: specs/003-buzzing/research.md. Call Read before editing.]
```

### 執行指令：Add received-time note to research R-03　2026-10-23 03:19:13

```bash
python3 - <<'EOF'
p='specs/003-buzzing/research.md'
s=open(p,encoding='utf-8').read()
a="""  - 序號是活動內的正整數，從 1 開始、連續、不重複，事件紀錄的所有種類共用（006 的判錯事件也用同一個序號）。"""
b="""  - 序號是活動內的正整數，從 1 開始、連續、不重複，事件紀錄的所有種類共用（006 的判錯事件也用同一個序號）。
  - 「伺服器收到時間」在收到事件、進入佇列之前以注入的 `clock` 取得（約定 3），只用於顯示與匯出；先後一律只看序號。"""
assert a in s
s=s.replace(a,b)
open(p,'w',encoding='utf-8').write(s)
EOF
echo ok
```

結果：
```
ok
```

### 進度清單　2026-10-23 03:19:17

```
003 搶答作答與判定：plan

✓ 把 002 合并进 003 分支，PR #9 的 base 改成 002（710 个测试照常通过）
✓ research.md：14 项技术决定（事件纪录用逐行附加的档案，实测每笔不到 1 毫秒；序号与阶段切换共用队列；学生端版本号不泄露别组送出次数）
✱ data-model、contracts、quickstart
○ 图表调整、plan.md
○ checklist、tasks、analyze
○ 汇出 AI log、更新 PR #9 说明
```

結果：
```
Status updated.
```

### Write：`/home/claude/software_engineering_ncu_project/specs/003-buzzing/data-model.md`　2026-10-23 03:20:04

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/003-buzzing/data-model.md (file state is current in your context — no need to Read it back)
```

### 執行指令：Read rest of 002 realtime contract and error table　2026-10-23 03:20:08

```bash
sed -n '80,140p' specs/002-activity-session/contracts/realtime.md; grep -n "新增的錯誤代碼" -A25 specs/002-activity-session/contracts/http-api.md | head -30
```

結果：
```
大螢幕輸入代碼或重新連線時送出（FR-029）。

- 內容：`{ code: string }`
- 成功：`{ ok: true, snapshot: ScreenSnapshot }`
- 失敗：`ACTIVITY_CODE_NOT_FOUND`。

### 其他

伺服器對 002 沒有定義的事件不做任何處理。學生與大螢幕的連線沒有任何可以改變活動狀態的事件；
即使送出 `teacher:change-phase`，也只會收到 `NOT_TEACHER`（SC-004）。

## 伺服器 → 用戶端

| 事件 | 內容 | 何時送出 |
|---|---|---|
| `teacher:snapshot` | `TeacherSnapshot` | 階段切換後；003 起每次作答被接受後 |
| `student:snapshot` | 該組的 `StudentSnapshot` | 同上，每組各產生一次，只送到該組的房間 |
| `screen:snapshot` | `ScreenSnapshot` | 同上 |
| `teacher:presence` | `{ activityId, online: Record<groupId, number> }` | 學生加入、離開、斷線時；老師 `teacher:watch` 成功後 |

用戶端規則：

- 收到快照時，`revision` 比目前保存的小就忽略，否則整份取代（research R-04）。換到另一個活動（例如學生離開後加入
  別的活動）時，先清掉目前保存的快照與版本號。
- 加入事件的回覆也帶快照，套用同一條規則。
- `connect_error` 或 `disconnect` 時顯示「連線中斷，正在重新連線」（FR-026）；重新連線並收到快照後隱藏。

## 廣播器（伺服器內部）

`ActivityBroadcaster.broadcast(activity)`：以 data-model 的三個快照函式產生老師版 1 份、每組學生版各 1 份、
大螢幕版 1 份，分別送到對應房間。所有改變活動狀態的服務（002 的階段切換；003～006 的作答、判定、倒數）都在保存成功後
呼叫它，不直接對房間送出資料。

## 測試對照

| 規則 | 測試 |
|---|---|
| 1 秒內同步（SC-001、SC-002） | `server/tests/integration/realtime-sync.test.ts`、`realtime-scale.test.ts` |
| 學生與大螢幕不能切換（SC-004） | `realtime-auth.test.ts` |
| 學生只收到自己組別的資料（SC-005） | `realtime-filtering.test.ts`（記錄每個學生連線收到的全部內容） |
| 重新連線與重新啟動（SC-007、SC-008） | `realtime-reconnect.test.ts`、`restart-recovery.test.ts` |
| 兩個老師同時開始只有一次生效 | `realtime-sync.test.ts` |
16:## 新增的錯誤代碼
17-
18-加入 `shared/src/api/errors.ts`（001 的代碼保留不變）：
19-
20-| `code` | HTTP | 情況 | 對應 |
21-|---|---|---|---|
22-| `TEACHER_AUTH_REQUIRED
…（以下省略 1274 字元）
```

### Write：`/home/claude/software_engineering_ncu_project/specs/003-buzzing/contracts/realtime.md`　2026-10-23 03:20:34

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/003-buzzing/contracts/realtime.md (file state is current in your context — no need to Read it back)
```

### 執行指令：Read 002 quickstart format　2026-10-23 03:20:40

```bash
sed -n '1,30p;84,140p' specs/002-activity-session/quickstart.md
```

結果：
```
# Quickstart：驗證 002 活動與即時同步

> 實作完成後，用這份指南確認功能符合 spec。自動測試對應的情境寫在每段最後；人工驗證的步驟、結果與截圖記錄在
> `docs/manual-tests/002-activity-session.md`（憲章原則六）。指令以 Windows PowerShell 為準。
> API 與事件見 [contracts/](./contracts/)，資料格式見 [data-model.md](./data-model.md)。

## 事前準備

1. Node.js 22.22 以上（`node -v`），已在 repo 根目錄執行過 `npm install`。
2. 設定老師 PIN（擇一）：
   - 在 `.env` 加上一行 `TEACHER_PIN=<自己決定的 PIN，4～32 個字元>`（`.env` 不會被提交）。
   - 不設定：每次啟動時終端機會顯示「老師 PIN（本次啟動產生）：xxxxxx」，這個 PIN 只在這次啟動有效。
3. 準備至少一個題目集（擇一）：
   - 用 001 的匯入頁面上傳 `tests/fixtures/guided-notes/T2-group.xlsx` 並建立題目集。
   - 001 的匯入功能還沒完成時：`node scripts/seed-question-set.mjs data`（把 T2 題目集放進 `data/question-sets/`）。
4. 啟動：`npm run dev`，瀏覽器開 <http://localhost:5173>。也可以 `npm run build` 後 `npm start`，開
   <http://localhost:3000>。
5. 依 D10 用多個**並排的視窗**模擬老師、各組與大螢幕；要讓同一個瀏覽器的分頁代表不同組時，用「開新分頁」再輸入網址，
   不要用「複製分頁」（複製分頁會連身分一起複製，research R-02）。

## 情境 A：老師 PIN（US1 情境 1、2；FR-001、FR-002）

1. 開 `/teacher`：只看到「輸入老師 PIN」，看不到任何老師功能。直接開 `/teacher/import` 也一樣。
2. 輸入錯誤的 PIN：顯示「PIN 不正確」，畫面不出現正確 PIN 的任何部分，仍停在輸入畫面。
3. 輸入正確的 PIN：進入老師首頁。重新整理：不必再輸入。另開一個新分頁開 `/teacher`：要重新輸入（身分只屬於分頁）。

自動測試：`server/tests/integration/teacher-auth-api.test.ts`、`web/tests/teacher-gate.test.tsx`。

## 情境 B：建立活動（US1 情境 3～5；FR-005～FR-011）

## 情境 G：伺服器重新啟動（US4 情境 5、6；FR-022；SC-008）

1. 準備三個活動：一個「準備中」、一個「搶答中」（第 2 組有學生頁面開著）、一個「已結束」；大螢幕開著「搶答中」的活動。
2. 在執行 `npm run dev` 的終端機按 Ctrl+C 停止，所有頁面出現「連線中斷，正在重新連線」。
3. 再執行 `npm run dev`：10 秒內學生頁自動回到「搶答中」與第 2 組，大螢幕也恢復，不需要重新輸入代碼或選組。
4. 老師頁面回到「輸入老師 PIN」（沒有設定 `TEACHER_PIN`
…（以下省略 1329 字元）
```

### Write：`/home/claude/software_engineering_ncu_project/specs/003-buzzing/quickstart.md`　2026-10-23 03:21:11

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/003-buzzing/quickstart.md (file state is current in your context — no need to Read it back)
```

## Claude　2026-10-23 03:21:20

Now updating the three diagrams to match the plan decisions:

### 執行指令：Update 003 class and component diagrams　2026-10-23 03:21:40

```bash
python3 - <<'EOF'
import re
# ---- class diagram
p='diagrams/003-buzz-class.puml'
s=open(p,encoding='utf-8').read()
reps=[
("""class "活動（002）\\nActivity" as Activity #EEF5FF {
  目前階段
  顯示題目敘述 : 是／否（預設否）
}""","""class "活動（002）\\nActivity" as Activity #EEF5FF {
  目前階段
  題目敘述切換紀錄
  （目前設定 = 最後一筆，預設不顯示）
}"""),
("""  提交編號（辨識網路重送）
  結果 : 提交結果
}""","""  提交編號（分頁產生，辨識網路重送）
  結果 : 提交結果
}"""),
("""  拒收：題組沒有填完
  拒收：題號或組別不正確
  拒收：不是學生頁面
}""","""  拒收：題組沒有填完
  拒收：答案數量和小題數不同
  拒收：題號不在本回合
}"""),
("""class "事件紀錄\\nEventLog" as EventLog {
  +附加(提交)
  +依序號讀取()
}""","""class "事件紀錄\\nEventLog" as EventLog {
  每個活動一個逐行附加的檔案
  +附加(事件)
  +依序號讀取()
}"""),
("""class "作答狀態\\nGroupAnswerState" as AnswerState {
  題號
  已送出 : 是／否
  被接受的答案
  送出時間
}""","""class "作答狀態\\nGroupAnswerState" as AnswerState {
  題號
  已送出 : 是／否
  被接受的答案
  送出時間
  （由事件紀錄產生，不另外保存）
}"""),
("""interface "排名規則\\nRankingRule" as RankingRule {
  +判定(事件紀錄, 題目, 組別) : 判定結果
}""","""interface "排名規則\\nRankingRule" as RankingRule {
  +判定(事件紀錄, 題號, 組別) : 判定結果
  （純函式）
}"""),
("""class "題目判定\\nQuestionResult" as QuestionResult {
  題號
  順位清單
  成功組（可能沒有）
}""","""class "題目判定\\nQuestionResult" as QuestionResult {
  題號
  順位清單（被接受的提交依序號排列）
  成功組（可能沒有）
}"""),
("""note right of EventLog
  只增不改：被拒收的提交也記錄（D11）。
  同一份紀錄 + 同一個規則 → 永遠相同的結果。
end note""","""note right of EventLog
  只增不改：被拒收的提交也記錄（D11）。
  同一份紀錄 + 同一個規則 → 永遠相同的結果。
  網路重送（同一個提交編號）只記錄一次。
end note"""),
("""note bottom of AnswerState
  學生只看得到本組的作答狀態，
  結束前也看不到本組的順位與成敗（R9）。
end note""","""note bottom of AnswerState
  學生只看得到本組的作答狀態，
  結束前也看不到本組的順位與成敗（R9）；
  送給學生的資料也不含序號。
end note"""),
]
for a,b in reps:
    assert a in s, a[:40]
    s=s.replace(a,b)
open(p,'w',encoding='utf-8').write(s)

# ---- component diagram
p='diagrams/003-buzz-component.puml'
s=open(p,encoding='utf-8').read()
reps=[
("""  [提交管線\\n（驗證 → 給序號 → 記錄 → 判定）] as Pipeline
  [提交驗證\\n（階段、身分、題號、空白、200 字、題組完整、重送）] as Validator""",
"""  [提交管線\\n（重送辨識 → 給序號 → 判斷結果 → 附加紀錄）] as Pipeline
  [提交驗證\\n（階段、題號、本組已送出、題組完整、空白、200 字）] as Validator"""),
("""  [事件紀錄\\n（只增不改）] as EventLog""","""  [事件紀錄\\n（只增不改，逐行附加）] as EventLog"""),
("""package "002 子功能" #EEF5FF {
  [活動服務\\n（目前階段）] as ActivityService
  [即時通道\\n（老師、各組、大螢幕分開廣播）] as Channel
  [活動儲存庫] as ActivityRepo
}""","""package "002 子功能" #EEF5FF {
  [活動服務\\n（依序佇列：檢查 → 保存 → 廣播）] as ActivityService
  [即時通道\\n（老師、各組、大螢幕分開廣播）] as Channel
  [活動儲存庫] as ActivityRepo
}"""),
("""AnswerPage --> Channel : 送出答案
TextToggle --> Channel : 切換顯示設定
Channel --> Pipeline : 提交
Pipeline --> Validator
Validator --> Normalizer : 檢查前先正規化
Validator --> ActivityService : 是否「搶答中」
Pipeline --> Sequencer
Pipeline --> EventLog : 附加（接受或拒收）
Pipeline --> Judge : 重新判定該題
Judge --> EventLog : 讀取
Judge --> RankingRule
SpeedRule ..|> RankingRule
CapRule ..|> RankingRule
EventLog --> ActivityRepo : 與活動一起保存
ActivityRepo --> LocalData
Judge --> Visibility : 判定結果
Pipeline --> Visibility : 作答狀態改變
Visibility --> Channel : 依角色產生資料
Channel --> MatrixPage : 完整矩陣
Channel --> AnswerPage : 只有本組的作答狀態""","""AnswerPage --> Channel : 送出答案（附提交編號）
TextToggle --> Channel : 切換顯示設定
Channel --> Pipeline : 提交（只接受學生連線）
Pipeline --> ActivityService : 在該活動的佇列內處理\\n（與階段切換共用）
Pipeline --> Validator
Validator --> Normalizer : 檢查前先正規化
Validator --> ActivityService : 是否「搶答中」
Pipeline --> Sequencer
Pipeline --> EventLog : 附加（接受或拒收）
EventLog --> ActivityRepo : 逐行附加並寫入磁碟\\n（活動檔另存）
ActivityRepo --> LocalData
SpeedRule ..|> RankingRule
CapRule ..|> RankingRule
Judge --> EventLog : 讀取
Judge --> RankingRule
ActivityService --> Visibility : 保存成功後廣播\\n（被接受的提交：老師與該組）
Visibility --> Judge : 老師版的順位與成功組
Visibility --> Channel : 依角色產生資料
Channel --> MatrixPage : 完整矩陣
Channel --> AnswerPage : 只有本組的作答狀態"""),
("""note right of Visibility
  結束前，學生版只含本組的作答狀態；
  不含別組的任何資料，也不含本組的順位與成敗（R9、憲章原則三）。
  大螢幕版不含任何答案（E4-3）。
end note""","""note right of Visibility
  結束前，學生版只含本組的作答狀態；
  不含別組的任何資料，也不含本組的順位、成敗與序號（R9、憲章原則三）。
  別組送出時，其他組與大螢幕收不到任何訊息；
  學生版的版本號只隨本組看得到的變化遞增。
  大螢幕版不含任何答案（E4-3）。
end note"""),
]
for a,b in reps:
    assert a in s, a[:40]
    s=s.replace(a,b)
open(p,'w',encoding='utf-8').write(s)
EOF
echo ok
```

結果：
```
ok
```

## Claude　2026-10-23 03:21:43

Now the sequence diagram:

### Write：`/home/claude/software_engineering_ncu_project/diagrams/003-buzz-sequence.puml`　2026-10-23 03:21:55

結果：
```
The file /home/claude/software_engineering_ncu_project/diagrams/003-buzz-sequence.puml has been updated successfully. (file state is current in your context — no need to Read it back)
```

### 執行指令：Regenerate 003 diagram PNGs　2026-10-23 03:21:57

```bash
ls plantuml.jar && java -jar plantuml.jar -charset UTF-8 diagrams/003-buzz-*.puml 2>&1 | grep -v JAVA_TOOL_OPTIONS | head -5; ls -la diagrams/003-buzz-*.png | awk '{print $5, $6, $7, $8, $9}'
```

結果：
```
plantuml.jar
198117 Oct 23 03:22 diagrams/003-buzz-class.png
116714 Oct 23 03:22 diagrams/003-buzz-component.png
116825 Oct 23 03:22 diagrams/003-buzz-sequence.png
```

### 執行指令：Rerun PlantUML and check PNG timestamps　2026-10-23 03:22:05

```bash
date -u +%H:%M; java -jar plantuml.jar -charset UTF-8 diagrams/003-buzz-component.puml diagrams/003-buzz-class.puml diagrams/003-buzz-sequence.puml; echo "exit $?"; ls -la --time-style=+%H:%M:%S diagrams/003-buzz-*.png | awk '{print $5, $6, $7}'; git status --short diagrams
```

結果：
```
03:22
Picked up JAVA_TOOL_OPTIONS: （雲端環境的 Java 代理設定，已省略）
exit 0
198117 03:22:09 diagrams/003-buzz-class.png
116714 03:22:09 diagrams/003-buzz-component.png
116825 03:22:09 diagrams/003-buzz-sequence.png
 M diagrams/003-buzz-class.png
 M diagrams/003-buzz-class.puml
 M diagrams/003-buzz-component.png
 M diagrams/003-buzz-component.puml
 M diagrams/003-buzz-sequence.png
 M diagrams/003-buzz-sequence.puml
```

### 工具：Read　2026-10-23 03:22:11

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/003-buzz-component.png"
}
```

### 工具：Read　2026-10-23 03:22:13

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/003-buzz-sequence.png"
}
```

### 執行指令：List server and web source layout　2026-10-23 03:22:22

```bash
ls server/src server/src/realtime server/src/activities server/src/storage web/src/pages/teacher web/src/realtime; grep -n "createActivityHandlers\|registerActivityChannel" server/src/*.ts | head
```

結果：
```
server/src:
activities
app.ts
config.ts
guided-notes
http
import
index.ts
logger.ts
question-sets
random.ts
realtime
server.ts
storage
teacher-auth

server/src/activities:
activity-code.ts
activity-repository.ts
activity-routes.ts
activity-service.ts
group-rules.ts
json-file-activity-repository.ts
keyed-serial-queue.ts
messages.ts
phase-rules.ts
snapshots.ts
student-routes.ts

server/src/realtime:
activity-channel.ts
broadcaster.ts
presence.ts
rooms.ts
socket.ts

server/src/storage:
json-file.ts

web/src/pages/teacher:
ActivitiesPage.tsx
ActivityControlPage.tsx
ActivityCreatePage.tsx
ImportPage.tsx
ImportPreview.tsx
PhaseControls.tsx
QuestionSetsPage.tsx
TeacherGate.tsx
TeacherHomePage.tsx
messages.ts

web/src/realtime:
socket.ts
useActivityChannel.ts
server/src/server.ts:14:import { createActivityHandlers, registerActivityChannel } from './realtime/activity-channel';
server/src/server.ts:97:  registerActivityChannel(io, { logger: deps.logger, ...createActivityHandlers({ activities: built.activities, presence: built.presence, clock: deps.clock }) });
```

## Claude　2026-10-23 03:22:23

Writing plan.md:

### Write：`/home/claude/software_engineering_ncu_project/specs/003-buzzing/plan.md`　2026-10-23 03:23:29

結果：
```
The file /home/claude/software_engineering_ncu_project/specs/003-buzzing/plan.md has been updated successfully. (file state is current in your context — no need to Read it back)
```

### 執行指令：Fix test file name consistency across docs　2026-10-23 03:23:41

```bash
python3 - <<'EOF'
p='specs/003-buzzing/quickstart.md'
s=open(p,encoding='utf-8').read()
a='`server/tests/unit/activities/event-log-file.test.ts`'
assert a in s
s=s.replace(a,'`server/tests/unit/storage/jsonl-file.test.ts`')
open(p,'w',encoding='utf-8').write(s)
p='specs/003-buzzing/data-model.md'
s=open(p,encoding='utf-8').read()
a='`shared/src/buzzing.ts`；讀寫在 `server/src/activities/json-file-activity-repository.ts`'
assert a in s
s=s.replace(a,'`shared/src/buzzing.ts`；讀寫在 `server/src/storage/jsonl-file.ts` 與 `server/src/activities/json-file-activity-repository.ts`')
open(p,'w',encoding='utf-8').write(s)
p='specs/003-buzzing/research.md'
s=open(p,encoding='utf-8').read()
a="""  - `buzzing-restart.test.ts`：搶答中重新啟動前後"""
assert a in s
s=s.replace(a,"""  - `buzzing-question-text.test.ts`：開關在 1 秒內送到所有學生連線；已結束時拒絕；學生與大螢幕不能切換。
  - `buzzing-restart.test.ts`：搶答中重新啟動前後""")
a="  - 事件紀錄的讀寫：附加後前面的行位元組完全相同；最後一行不完整時截掉；中間損壞時略過活動。"
assert a in s
s=s.replace(a,"  - 事件紀錄的讀寫（`server/tests/unit/storage/jsonl-file.test.ts`、`json-file-activity-repository.test.ts`）：附加後前面的行位元組完全相同；最後一行不完整時截掉；中間損壞時略過活動。")
open(p,'w',encoding='utf-8').write(s)
EOF
echo ok
```

結果：
```
ok
```

### 執行指令：Update spec drafting note and stage plan files　2026-10-23 03:23:49

```bash
python3 - <<'EOF'
p='specs/003-buzzing/spec.md'
s=open(p,encoding='utf-8').read()
a="> 待澄清的問題由 B 或使用者在 `/speckit-clarify` 回答；plan 以後的步驟由 B 負責。"
assert a in s
s=s.replace(a,"> 待澄清的問題已由使用者在 `/speckit-clarify` 回答。plan 也由 Claude 代為起草（2026-10-23），由 B 審查。")
open(p,'w',encoding='utf-8').write(s)
EOF
npm run check:secrets 2>&1 | tail -1; git add specs/003-buzzing diagrams/003-buzz-* .specify/feature.json && git status --short | head -20
```

結果：
```
Exit code 1
已檢查 374 個檔案，沒有發現機敏資料。
The following paths are ignored by one of your .gitignore files:
.specify/feature.json
hint: Use -f if you really want to add them.
hint: Turn this message off by running
hint: "git config advice.addIgnoredFile false"
```

### 執行指令：Commit and push 003 plan　2026-10-23 03:23:56

```bash
git add specs/003-buzzing diagrams/003-buzz-* && git status --short | head -20 && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -m "docs(003): 搶答作答與判定的 plan（/speckit-plan）

- research.md：14 項決定，含事件紀錄改用逐行附加的檔案（實測每筆不到 1 毫秒）、
  序號與階段切換共用依序佇列、提交編號辨識重送、學生版快照的版本號依組別計算（R9）
- data-model.md、contracts/realtime.md、quickstart.md（情境 A～I）
- 三張圖依 plan 調整並重新產生 PNG：判定改在產生快照時進行、廣播對象、網路重送、提交結果的種類
- spec 只更新起草說明

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe" && git push -q origin 003-buzzing 2>&1 | grep -v moved; git log --oneline -1
```

結果：
```
M  diagrams/003-buzz-class.png
M  diagrams/003-buzz-class.puml
M  diagrams/003-buzz-component.png
M  diagrams/003-buzz-component.puml
M  diagrams/003-buzz-sequence.png
M  diagrams/003-buzz-sequence.puml
A  specs/003-buzzing/contracts/realtime.md
A  specs/003-buzzing/data-model.md
A  specs/003-buzzing/plan.md
A  specs/003-buzzing/quickstart.md
A  specs/003-buzzing/research.md
M  specs/003-buzzing/spec.md
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
ae9b60e docs(003): 搶答作答與判定的 plan（/speckit-plan）
```

### 進度清單　2026-10-23 03:24:04

```
003 搶答作答與判定：plan

✓ 把 002 合并进 003 分支，PR #9 的 base 改成 002（710 个测试照常通过）
✓ /speckit-plan 完成（ae9b60e）：research 14 项决定、data-model、contracts、quickstart（情境 A～I）、三张图调整并重新产生 PNG
✱ checklist（需求品质检查表）
○ tasks、analyze
○ 汇出 AI log、更新 PR #9 说明
```

結果：
```
Status updated.
```

