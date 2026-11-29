# 005 公平機制：/speckit-plan（Claude Code）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：005 的 plan 由 Claude 代為起草，由 B 審查。依 /speckit-plan 產生 research（R-01～R-14）、data-model、contracts（realtime、http-api）、quickstart 與 plan，並修改三張圖、重新產生 PNG。中間對話過長而自動摘要，摘要不列出。

### 執行指令：Read plan skill outline　2026-10-23 08:32:11

```bash
awk '/^## Outline/,0' .claude/skills/speckit-plan/SKILL.md | grep -v "^$" | head -70
```

結果：
```
## Outline
1. **Setup**: Run `.specify/scripts/powershell/setup-plan.ps1 -Json` from repo root and parse JSON for FEATURE_SPEC, IMPL_PLAN, FEATURE_DIR, BRANCH. For single quotes in args like "I'm Groot", use escape syntax: e.g 'I'\''m Groot' (or double-quote if possible: "I'm Groot").
2. **Load context**: Read FEATURE_SPEC and `.specify/memory/constitution.md`. Load IMPL_PLAN template (already copied).
3. **Execute plan workflow**: Follow the structure in IMPL_PLAN template to:
   - Fill Technical Context (mark unknowns as "NEEDS CLARIFICATION")
   - Fill Constitution Check section from constitution
   - Evaluate gates (ERROR if violations unjustified)
   - Phase 0: Generate research.md (resolve all NEEDS CLARIFICATION)
   - Phase 1: Generate data-model.md, contracts/, quickstart.md
   - Re-evaluate Constitution Check post-design
## Mandatory Post-Execution Hooks
**You MUST complete this section before reporting completion to the user.**
Check if `.specify/extensions.yml` exists in the project root.
- If it does not exist, or no hooks are registered under `hooks.after_plan`, skip to the Completion Report.
- If it exists, read it and look for entries under the `hooks.after_plan` key.
- If the YAML cannot be parsed or is invalid, do not skip silently: tell the user that `.specify/extensions.yml` could not be read (include the parser error) and that no hooks were checked, including any mandatory (`optional: false`) hooks registered there, then continue to the Completion Report.

…（以下省略 3077 字元）
```

### 執行指令：Read ranking rule code and teacher answers view　2026-10-23 08:32:17

```bash
cat server/src/buzzing/ranking/ranking-rule.ts server/src/buzzing/ranking/speed-rule.ts server/src/buzzing/ranking/index.ts && grep -n "teacherAnswers" -A30 server/src/buzzing/answer-views.ts | head -45
```

結果：
```
import type { ActivityEvent, Group } from '@buzzer/shared';

/**
 * 排名規則的介面（003 research R-06、data-model「RankingRule」、D11）。
 * 輸入是完整的事件紀錄，規則自己挑出被接受的提交；輸出依 `questionNumbers` 的順序每題一筆。
 * 規則必須是純函式：不讀時間、不讀檔、不修改輸入，同一個輸入永遠得到同一個輸出（FR-015）。
 * 判定結果不保存，需要時由「事件紀錄 + 規則」重算。
 */

export interface RankingInput {
  events: readonly ActivityEvent[];
  questionNumbers: readonly number[];
  groups: readonly Group[];
}

/** 某題某組被接受的提交與順位；`position` 從 1 起。 */
export interface RankingEntry {
  groupId: string;
  seq: number;
  position: number;
}

export interface QuestionRanking {
  questionNumber: number;
  /** 該題被接受的提交，依順位排序。 */
  entries: RankingEntry[];
  /** 成功組；沒有被接受的提交時為 `null`（FR-013）。 */
  winner: { groupId: string; seq: number } | null;
}

/** 005 加入「均分上限」規則時把 `id` 改成 union，並可在 `QuestionRanking` 加上跳過的組與原因。 */
export interface RankingRule {
  id: 'speed';
  rank(input: RankingInput): QuestionRanking[];
}
import type { SubmissionEvent } from '@buzzer/shared';
import type { RankingInput, RankingRule } from './ranking-rule';

/**
 * 純速度規則（FR-013、D4）：每題被接受的提交依伺服器序號排序，序號最小的那一組成功。
 * 先後只看序號，不看任何時間（R10）。
 */
export const speedRule: RankingRule = {
  id: 'speed',
  rank({ events, questionNumbers }: RankingInput) {
    const accepted = events
      .filter((event): event is SubmissionEvent => event.kind === 'submission' && event.outcome.kind === 'accepted')
      .toSorted((a, b) => a.seq - b.seq);
    return questionNumbers.map((questionNumber) => {
      const entries = accepted
        .filte
…（以下省略 2951 字元）
```

### 執行指令：Inspect activity schema definitions　2026-10-23 08:32:19

```bash
sed -n 1,200p shared/src/activity.ts | grep -nE "Schema = |schemaVersion|questionTextToggles|z\.(literal|enum)|preprocess|transform|export" | head -50
```

結果：
```
7: * 003～006 在活動上加入的資料，由各自的 data-model 擴充這份定義，並視需要遞增 `schemaVersion`。
11:export const ACTIVITY_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
12:export const ACTIVITY_CODE_LENGTH = 6;
13:export const ActivityCodeSchema = z.string().regex(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/, '活動代碼格式不正確');
16:export const GROUP_COUNT_MIN = 2;
17:export const GROUP_COUNT_MAX = 10;
18:export const GROUP_NAME_MAX_LENGTH = 20;
21:export const PhaseSchema = z.enum(['preparing', 'running', 'ended']);
22:export type Phase = z.infer<typeof PhaseSchema>;
25:export const PHASE_LABELS: Readonly<Record<Phase, string>> = Object.freeze({
31:export const GroupNameSchema = z
37:export const GroupIdSchema = z.string().regex(/^g([1-9]|10)$/, '組別編號格式不正確');
39:export const GroupSchema = z.object({
45:export type Group = z.infer<typeof GroupSchema>;
48:export const RoundSchema = z.object({
53:export type Round = z.infer<typeof RoundSchema>;
56:export const TransitionBySchema = z.discriminatedUnion('kind', [
57:  z.object({ kind: z.literal('teacher'), teacherSessionId: z.uuid() }),
59:export type TransitionBy = z.infer<typeof TransitionBySchema>;
61:export const PhaseTransitionSchema = z.object({
68:export type PhaseTransition = z.infer<typeof PhaseTransitionSchema>;
71:export const QuestionTextToggleSchema = z.object({
78:export type QuestionTextToggle = z.infer<typeof QuestionTextToggleSchema>;
81:export const ActivityQuestionSetSchema = z.object({
90:export type ActivityQuestionSet = z.infer<typeof Activ
…（以下省略 1191 字元）
```

### 執行指令：Read activity schema body　2026-10-23 08:32:21

```bash
sed -n 60,215p shared/src/activity.ts
```

結果：
```
export const PhaseTransitionSchema = z.object({
  from: PhaseSchema,
  to: PhaseSchema,
  /** 伺服器時間（FR-023）。 */
  at: z.iso.datetime(),
  by: TransitionBySchema,
});
export type PhaseTransition = z.infer<typeof PhaseTransitionSchema>;

/** 「顯示題目敘述」的一次切換（003 data-model「QuestionTextToggle」、FR-002、D8）。 */
export const QuestionTextToggleSchema = z.object({
  /** 切換後是否顯示。 */
  show: z.boolean(),
  /** 伺服器時間。 */
  at: z.iso.datetime(),
  by: TransitionBySchema,
});
export type QuestionTextToggle = z.infer<typeof QuestionTextToggleSchema>;

/** 建立活動時複製的題目集內容；之後題目集被修改或刪除都不影響活動（spec 假設）。 */
export const ActivityQuestionSetSchema = z.object({
  /** 原題目集編號，只供查閱。 */
  id: z.uuid(),
  name: QuestionSetNameSchema,
  importedAt: z.iso.datetime(),
  source: SourceInfoSchema,
  layout: HeaderLayoutSchema,
  questions: z.array(QuestionSchema).min(1),
});
export type ActivityQuestionSet = z.infer<typeof ActivityQuestionSetSchema>;

/** 活動名稱：去除前後空白後 1～100 字（FR-005），規則與題目集名稱相同。 */
export const ActivityNameSchema = QuestionSetNameSchema;

/**
 * 活動檔的版本：002 為 1；003 加入 `questionTextToggles` 後為 2。
 * 讀到 1 版的檔案時補上空的切換紀錄並視為 2 版，下一次保存時寫成 2 版（003 research R-14）。
 */
export const ACTIVITY_SCHEMA_VERSION = 2;

function upgradeActivity(input: unknown): unknown {
  if (typeof input !== 'object' || input === null) return input;
  const record = input as Record<string, unknown>;
  if (record.schemaVersion === 1 && !('questionTextToggles' in record)) {
    return { ...record, schemaVersion: ACTIVITY_SCHEMA_VERS
…（以下省略 3796 字元）
```

### 執行指令：Inspect realtime schemas　2026-10-23 08:32:22

```bash
grep -nE "Schema = |strictObject|^  [a-zA-Z]+:" shared/src/realtime.ts | head -80
```

結果：
```
15:export const TeacherWatchRequestSchema = z.object({ activityId: z.string().min(1).max(64) });
19:export const ChangePhaseRequestSchema = z.object({ activityId: z.string().min(1).max(64), to: z.enum(['running', 'ended']) });
23:export const ParticipantIdSchema = z.string().regex(/^[0-9a-f]{32}$/, '分頁代碼格式不正確');
26:const CodeInputSchema = z.string().min(1).max(32);
28:export const StudentJoinRequestSchema = z.object({ code: CodeInputSchema, groupId: z.string().min(1).max(16), participantId: ParticipantIdSchema });
31:export const StudentLeaveRequestSchema = z.object({});
34:export const ScreenWatchRequestSchema = z.object({ code: CodeInputSchema });
40:export const AckFailureSchema = z.object({
41:  ok: z.literal(false),
42:  error: z.object({
56:export const GroupViewSchema = z.strictObject({ id: GroupIdSchema, order: z.number().int().positive(), name: z.string() });
60:  number: z.number().int().positive(),
61:  type: QuestionTypeSchema,
62:  subQuestionCount: z.number().int().positive(),
64:  subQuestionLabels: z.array(z.string().nullable()),
72:export const RoundQuestionViewSchema = z.strictObject(roundQuestionShape).refine(labelsMatchCount, labelsMismatch);
77:  activityId: z.string().min(1),
78:  code: ActivityCodeSchema,
79:  name: z.string(),
80:  phase: PhaseSchema,
81:  groups: z.array(GroupViewSchema),
82:  round: z.strictObject({ id: z.string().min(1), questions: z.array(RoundQuestionViewSchema) }),
84:  revision: z.number().int().positive(),
86:  serverTime: z.is
…（以下省略 1930 字元）
```

### 執行指令：See files changed by 003 plan commit　2026-10-23 08:33:04

```bash
git show --stat ae9b60e | head -30; cat .specify/scripts/powershell/setup-plan.ps1 | head -5; ls specs/003-buzzing/contracts
```

結果：
```
commit ae9b60ea6a39bc4d023f4e413702286cbb2f446c
Author: Claude <noreply@anthropic.com>
Date:   Fri Oct 23 03:23:58 2026 +0000

    docs(003): 搶答作答與判定的 plan（/speckit-plan）
    
    - research.md：14 項決定，含事件紀錄改用逐行附加的檔案（實測每筆不到 1 毫秒）、
      序號與階段切換共用依序佇列、提交編號辨識重送、學生版快照的版本號依組別計算（R9）
    - data-model.md、contracts/realtime.md、quickstart.md（情境 A～I）
    - 三張圖依 plan 調整並重新產生 PNG：判定改在產生快照時進行、廣播對象、網路重送、提交結果的種類
    - spec 只更新起草說明
    
    Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
    Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe

 diagrams/003-buzz-class.png             | Bin 168406 -> 198117 bytes
 diagrams/003-buzz-class.puml            |  22 ++-
 diagrams/003-buzz-component.png         | Bin 103393 -> 116714 bytes
 diagrams/003-buzz-component.puml        |  30 ++--
 diagrams/003-buzz-sequence.png          | Bin 86869 -> 116825 bytes
 diagrams/003-buzz-sequence.puml         |  65 ++++----
 specs/003-buzzing/contracts/realtime.md | 106 ++++++++++++
 specs/003-buzzing/data-model.md         | 194 +++++++++++++++++++++
 specs/003-buzzing/plan.md               | 227 +++++++++++++++++++++++++
 specs/003-buzzing/quickstart.md         | 118 +++++++++++++
 specs/003-buzzing/research.md           | 287 ++++++++++++++++++++++++++++++++
 specs/003-buzzing/spec.md               |   2 +-
 12 files changed, 1000 insertions(+), 51 deletions(-)
#!/usr/bin/env pwsh
# Setup implementation plan for a feature

[CmdletBinding()]
param(
realtime.md
```

### 執行指令：Read 003 plan header sections　2026-10-23 08:33:05

```bash
cat specs/003-buzzing/plan.md | sed -n 1,65p
```

結果：
```
# Implementation Plan: 搶答作答與判定

**Branch**: `003-buzzing` | **Date**: 2026-10-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-buzzing/spec.md`

**Note**: 沿用 [001 plan](../001-guided-notes-import/plan.md) 的技術架構、「全專案共用約定」（以下簡稱「約定 N」）與目錄結構，
以及 [002 plan](../002-activity-session/plan.md) 的即時同步做法（角色房間、完整快照、依序佇列、分頁身分）。不新增套件
（research R-13）。以 `diagrams/003-buzz-*.puml` 三張圖作為主要藍圖（憲章原則十）。

> 起草說明：本 plan 由 Claude 依提示詞草稿第 10 節的「003 plan」代為起草（使用者於 2026-10-22 決定先繼續開發，不等搭檔
> B 確定），由 B 審查。003 直接使用 002 的活動服務、快照與廣播器，002 還沒合併到 main，所以先把 002 分支（含 001）合併進
> 003 分支，PR #9 的比較基準同步改為 002 分支。提示詞草稿中「快照加增量事件、參與者代碼」兩點，依 002 實際的決定
> （002 research R-02、R-04）改為完整快照與分頁代碼。

## Summary

學生在「搶答中」看到每題一張作答卡片（題組每個小題一個輸入框），按「送出」時附上分頁產生的提交編號送出 `student:submit`。
伺服器在該活動的依序佇列內（與階段切換共用）辨識重送、給序號、依固定順序判斷接受或拒收，把結果逐行附加到活動的事件紀錄檔
（寫入磁碟後才回覆），被接受時只把新快照送給老師房間與送出的那一組。老師的「題 × 組」矩陣由「事件紀錄 + 排名規則」
即時計算（本次為純速度規則，005 可替換）；學生版快照只有本組被接受的答案，版本號也只隨本組看得到的變化遞增，
不透露別組的任何狀況（R9）。答案正規化、字數與檢查規則放在 `shared/`，畫面與伺服器用同一份。題目敘述由老師的開關控制，
切換紀錄保存在活動檔。量測顯示逐行附加一筆不到 1 毫秒，與已有的提交數無關（[research.md](./research.md) 的「技術驗證」）。

## Technical Context

**Language/Version**：TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.22 以上（同 001、002）

**Primary Dependencies**：同 002（express 5.3、socket.io 4.8、socket.io-client 4.8、zod 4、pino 10、react 19.3、
react-router 8、vite 8、tailwindcss 4.3）；不新增套件。使用內建的 `Intl.Segmenter`（字數）與 `crypto.getRandomValues`（提交編號）

**Storage**：事件紀錄 `data/activities/<id>.events.jsonl`（逐行附加、每筆 sync）；題目敘述的切換紀錄在活動檔
…（以下省略 2005 字元）
```

### 執行指令：Read rest of 003 plan structure　2026-10-23 08:33:07

```bash
sed -n 108,227p specs/003-buzzing/plan.md
```

結果：
```
4. **廣播對象與重送**（組件圖、時序圖）：被接受的提交只送給老師與該組，其他組與大螢幕收不到任何訊息；新增「網路重送」
   一段，同一個提交編號回覆第一次的結果（research R-05、R-08）。送給學生的資料不含序號。
5. **提交結果的種類**（類別圖）：拿掉「不是學生頁面」「題號或組別不正確」，改為「題號不在本回合」並加入「答案數量和小題數不同」。
   老師與大螢幕送出時直接回覆錯誤、不寫紀錄；組別一律取自連線的加入資料，不會不正確（research R-02）。
6. **題目敘述的設定**（類別圖）：活動上的「顯示題目敘述：是／否」改為切換紀錄，目前設定是最後一筆（research R-09）。

## Project Structure

### Documentation (this feature)

'''text
specs/003-buzzing/
├── spec.md
├── plan.md                    # 本檔
├── research.md                # Phase 0
├── data-model.md              # Phase 1
├── quickstart.md              # Phase 1：驗證指南
├── contracts/
│   └── realtime.md            # student:submit、teacher:set-question-text、快照與廣播、錯誤代碼
├── checklists/
│   ├── requirements.md            # spec 品質檢查（/speckit-specify）
│   └── requirements-quality.md    # 需求品質檢查表（/speckit-checklist，品質關卡 1）
├── tasks.md                   # /speckit-tasks 產生
└── diagram-verification.md    # converge 時產生
'''

### Source Code (repository root)

只列出本子功能新增（＋）或修改（～）的檔案；其餘沿用 001、002 的結構。

'''text
shared/src/
├── answers.ts                       ＋ normalizeAnswer、countAnswerCharacters、checkAnswers、ANSWER_MAX_LENGTH（research R-07）
├── buzzing.ts                       ＋ SubmittedAnswer、SubmissionOutcome、RejectReason、SubmissionEvent、ActivityEvent、
│                                       SubmitAnswerRequest、SetQuestionTextRequest
├── activity.ts                      ～ schemaVersion 2、QuestionTextToggle、questionTextToggles（讀到 1 版時補上）
├── realtime.ts                      ～ RoundQ
…（以下省略 4615 字元）
```

### 執行指令：Locate create-activity schema, revision logic, error codes　2026-10-23 08:33:11

```bash
grep -n "CreateActivity" -r shared/src server/src web/src | head -10; grep -n "revision" server/src/activities/snapshots.ts | head -12; grep -n "ErrorCode\|z.enum" shared/src/api/errors.ts | head -5
```

結果：
```
shared/src/api/activities.ts:11:export const CreateActivityRequestSchema = z.object({
shared/src/api/activities.ts:16:export type CreateActivityRequest = z.infer<typeof CreateActivityRequestSchema>;
shared/src/api/activities.ts:18:export const CreateActivityResponseSchema = z.object({ activity: ActivitySummarySchema });
shared/src/api/activities.ts:19:export type CreateActivityResponse = z.infer<typeof CreateActivityResponseSchema>;
server/src/activities/activity-routes.ts:1:import { type ActivityListResponse, CreateActivityRequestSchema, type CreateActivityResponse } from '@buzzer/shared';
server/src/activities/activity-routes.ts:14:    const request = CreateActivityRequestSchema.parse(req.body);
server/src/activities/activity-routes.ts:15:    res.status(201).json({ activity: await activities.create(request) } satisfies CreateActivityResponse);
server/src/activities/activity-service.ts:9:  type CreateActivityRequest,
server/src/activities/activity-service.ts:117:  async create(request: CreateActivityRequest): Promise<ActivitySummary> {
web/src/api/client.ts:6:  type CreateActivityRequest,
14: * 沒有提交與題目敘述切換時都等於 002 的 `activity.revision`。
19:  return state.activity.revision + state.events.length;
38:export function publicView(activity: Activity, revision: number, serverTime: Date) {
54:    revision,
50:export type ApiErrorCode = keyof typeof API_ERROR_STATUS;
52:const API_ERROR_CODES = Object.keys(API_ERROR_STATUS) as [ApiErrorCode, ...ApiErrorCode[]];
53:export const ApiError
…（以下省略 70 字元）
```

### 執行指令：Read snapshots, create request, error codes　2026-10-23 08:33:13

```bash
sed -n 1,70p server/src/activities/snapshots.ts; sed -n 1,20p shared/src/api/activities.ts; sed -n 1,50p shared/src/api/errors.ts | tail -40
```

結果：
```
import { type Activity, type Presence, type ScreenSnapshot, type StudentSnapshot, type TeacherSnapshot, currentShowQuestionText } from '@buzzer/shared';
import { myAnswers, questionDescription, questionTexts, teacherAnswers } from '../buzzing/answer-views';
import type { ActivityState } from './activity-service';
import { currentRound, roundQuestions, subQuestionLabels } from './rounds';

/**
 * 狀態快照（002 data-model「狀態快照」）：純函式，依角色只放該角色可以看到的資料。
 * 003 起輸入是活動加上事件紀錄（`ActivityState`），版本號依角色計算（003 research R-08）；
 * 004～006 在這裡加入各自的欄位。
 */

/**
 * 依角色的版本號（003 data-model「版本號」）。三個公式都只會遞增，重新啟動後由保存的資料重算出相同的值；
 * 沒有提交與題目敘述切換時都等於 002 的 `activity.revision`。
 */

/** 老師版：任何改變（含被拒收的提交）都遞增。 */
export function teacherRevision(state: ActivityState): number {
  return state.activity.revision + state.events.length;
}

/**
 * 學生版：只隨這一組看得到的變化遞增（階段切換、題目敘述切換、本組被接受的提交）。
 * 不能用老師版的版本號：版本號跳了多少就等於全班送出了幾次，會透露別組的作答狀況（R9）。
 */
export function studentRevision(state: ActivityState, groupId: string): number {
  const { activity, events } = state;
  const accepted = events.filter((event) => event.kind === 'submission' && event.groupId === groupId && event.outcome.kind === 'accepted').length;
  return 1 + activity.transitions.length + activity.questionTextToggles.length + accepted;
}

/** 大螢幕版：只隨階段切換遞增（004 加入已送出組數時調整）。 */
export function screenRevision(state: ActivityState): number {
  return 1 + state.activity.transitions.length;
}

/** 三種角色都看得到的公開資訊（不含題目敘述）；版本號由呼叫端依角色決定。 */
export function publicView(activity
…（以下省略 3156 字元）
```

### 執行指令：Check 004 spec expectations of 005 fields　2026-10-23 08:33:28

```bash
git fetch -q origin 004-results-export 2>/dev/null; git show origin/004-results-export:specs/004-results-export/spec.md | grep -nE "005|原始順位|最終順位|說明|CSV 欄|跳過|FR-0(0[5-9]|1[0-9])" | head -40
```

結果：
```
9:**Input**: User description: "建立子功能「004 結果與匯出」，對應 docs/共同需求基準.md 的 R4（結束後的結果）、R5、R8、E2、E4-3、E4-4（下載 .xlsx）、Q7、Q11～Q13。活動結束後，老師要在課堂上公布每題的成功組與答案，並把成功組的答案寫回原本那份 Guided Notes 的填空格，讓學生拿到填好的學習單。助教會用另一份版型不同的學習單測試，所以寫回時只能依 001 匯入時記錄的作答格位置，不能寫死儲存格。成功組由 003 判定（005 加入公平規則後由 005 的規則決定），本子功能只讀取判定結果。"（完整提示詞見 `docs/team/SpecKit提示詞草稿.md` 第 11 節）
11:> 起草說明：004 是使用者（A）負責的子功能。路線圖原本排在 G3（11/08）之後，使用者在 2026-10-22 要求先繼續開發，所以提前執行 specify。
40:老師按「匯出到試算表」後，系統先重新讀取試算表並重新定位，與匯入時的題號、作答格與標籤格比對，不一致就停止並說明哪裡不同
55:3. **Given** 匯入後有人在試算表最上方插入一列，**When** 老師按「匯出到試算表」，**Then** 系統停止並說明哪一題、哪一格與匯入時不同，
60:7. **Given** 服務帳號對試算表只有檢視權限，**When** 確認寫入，**Then** 寫入失敗，訊息說明要把試算表共享給哪個服務帳號 email
67:老師可以下載活動結果的 CSV，欄位至少有題號、小題、組別、答案、原始順位、最終順位、是否成功、送出時間、說明；用 Excel 直接
68:開啟時中文不會亂碼（E2）。005 完成前，最終順位等於原始順位、說明留空。
78:3. **Given** 第 4 題沒有任何組送出，**When** 查看 CSV，**Then** 第 4 題有一列，組別與答案空白，說明為「沒有組別送出」。
119:- 活動還沒結束：不提供匯出與 CSV 下載，說明要先結束搶答。
120:- 服務帳號只有檢視權限：寫入失敗，訊息說明要把試算表共享給哪個服務帳號 email 並設為編輯者；試算表不變。
121:- 系統目前沒有設定 Google 憑證（例如匯入後才移除）：不能匯出到試算表，說明需要怎麼設定，並提供 CSV 下載。
127:- 寫入途中網路中斷：畫面說明寫入可能沒有完成，請老師重新匯出；備份已經存好，仍然可以還原。
130:- 一題都沒有成功組的活動：匯出預覽說明沒有要寫入的格子，不執行寫入；CSV 照常產生。
131:- .xlsx 題目集的原始檔已經不在（例如題目集被刪除，見決策單 2-12）：無法下載 .xlsx，說明原因並提供 CSV。
146:  或另外保存一份結果；005、006 改變規則或判錯後，結果畫面、CSV 與匯出 MUST 使用新的計算結果。
151:- **FR-005**（Q11）：匯出前，系統 MUST 重新讀取原試算表的同一個工作表，用 001 的同一套規則重新定位，逐題比對題號、
152:  每個小題的作答格與標籤格；任何一項與匯入時不同，MUST 停止匯出並說明哪一題、哪一格不同，MUST NOT 寫入任何儲存格。
153:- **FR-006**（R5、Q12、Q13）：比對一致時，系統 MUST 先顯示預覽：每個要寫入的作答格位置、目前內容與即將寫入的答案；
156:- **FR-007**（R5、Q7、Q12）：系統 MUST 只
…（以下省略 1453 字元）
```

## Claude　2026-10-23 08:34:03

Writing the 005 plan artifacts now, starting with research.md.

### 執行指令：Run setup-plan and view 003 research layout　2026-10-23 08:34:05

```bash
pwsh -NoProfile -File .specify/scripts/powershell/setup-plan.ps1 -Json 2>&1 | tail -1; ls specs/005-fair-ranking; head -5 specs/003-buzzing/research.md; grep -n "^## \|^### " specs/003-buzzing/research.md | head -30
```

結果：
```
{"FEATURE_SPEC":"/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/spec.md","IMPL_PLAN":"/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/plan.md","FEATURE_DIR":"/home/claude/software_engineering_ncu_project/specs/005-fair-ranking","BRANCH":"005-fair-ranking"}
checklists
plan.md
spec.md
# Research：003 搶答作答與判定

> Phase 0 產出。沿用 [001 的 research](../001-guided-notes-import/research.md)、
> [001 plan 的「全專案共用約定」](../001-guided-notes-import/plan.md#全專案共用約定002006-沿用) 與
> [002 的 research](../002-activity-session/research.md)，這裡只記錄 003 新增或調整的決定。
10:## 摘要
29:## 技術驗證（2026-10-23）
50:## R-01 模組分工
67:## R-02 提交的處理順序
93:## R-03 序號與先後
106:## R-04 事件紀錄的保存
120:## R-05 網路重送
137:## R-06 排名規則
159:## R-07 答案正規化與字數
176:## R-08 可見性與版本號
201:## R-09 題目敘述的顯示切換
214:## R-10 前端畫面
230:## R-11 重新啟動與紀錄修復
245:## R-12 測試策略
270:## R-13 新增的套件
275:## R-14 對 002 的調整
```

### 執行指令：Read 003 research summary and R-06 format　2026-10-23 08:34:15

```bash
sed -n 1,66p specs/003-buzzing/research.md; sed -n 137,160p specs/003-buzzing/research.md
```

結果：
```
# Research：003 搶答作答與判定

> Phase 0 產出。沿用 [001 的 research](../001-guided-notes-import/research.md)、
> [001 plan 的「全專案共用約定」](../001-guided-notes-import/plan.md#全專案共用約定002006-沿用) 與
> [002 的 research](../002-activity-session/research.md)，這裡只記錄 003 新增或調整的決定。
> 文中「002 R-04」指 002 research 的 R-04，「約定 3」指全專案共用約定第 3 點；沒有標示子功能的 R-xx 指本文件。
>
> spec 沒有待澄清的項目（FR-023 已在 2026-10-22 由使用者決定）；Technical Context 沒有 NEEDS CLARIFICATION。

## 摘要

| # | 主題 | 決定 |
|---|---|---|
| R-01 | 模組分工 | 作答的規則放在新的 `server/src/buzzing/`；保存、記憶體、廣播仍由 002 的 `ActivityService` 負責，新增 `transact()` 讓 003～006 在同一個佇列內修改活動 |
| R-02 | 提交的處理順序 | schema → 角色 → 進入佇列 → 重送辨識 → 給序號 → 依固定順序判斷結果 → 附加到事件紀錄 → 被接受才廣播 → 回覆 |
| R-03 | 序號與先後 | 序號在活動的依序佇列內產生，與階段切換共用同一個佇列；收到事件後同步進入佇列，序號順序就是伺服器收到的順序 |
| R-04 | 事件紀錄的保存 | 每個活動一個逐行附加的 `<id>.events.jsonl`，每筆寫入後 sync；活動檔本身不放提交 |
| R-05 | 網路重送 | 分頁在按「送出」時產生提交編號，重試時沿用；伺服器以提交編號辨識同一筆，回覆第一次的結果 |
| R-06 | 排名規則 | 純函式介面 `RankingRule.rank(輸入) → 每題的順位與成功組`；本次只有純速度規則；判定結果不保存，需要時重算 |
| R-07 | 答案正規化與字數 | `shared/` 的純函式：`String.prototype.trim()`；字數以字素（看得到的一個字）計算；畫面與伺服器用同一份規則 |
| R-08 | 可見性與版本號 | 被接受的提交只廣播給老師房間與該組房間；學生版快照的版本號只計算該組看得到的變化，不透露其他組的作答次數 |
| R-09 | 題目敘述的顯示切換 | 老師的 `teacher:set-question-text`；切換紀錄保存在活動檔；開啟時學生版快照才帶題目敘述 |
| R-10 | 前端畫面 | 學生頁的「搶答中」換成作答區（每題一張卡片）；老師控制頁加入「題 × 組」矩陣與顯示題目敘述開關 |
| R-11 | 重新啟動與紀錄修復 | 啟動時讀回事件紀錄；最後一行不完整（寫到一半當機）就截掉並記錄 log；中間有損壞的行就略過該活動 |
| R-12 | 測試策略 | 純函式單元測試（含 100 次重算）；真實 Socket.IO 的整合測試（同時送出 50 次、同組 20 次、重送、結束邊界、學生收到內容的完整檢查、10 組 50 頁、重新啟動）；Playwright |
| R-13 | 新增的套件 | 無 |
| R-1
…（以下省略 2587 字元）
```

### Write：`/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/research.md`　2026-10-23 08:35:46

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/005-fair-ranking/research.md (file state is current in your context — no need to Read it back)
```

> （2026-10-23 08:37:14：對話過長，之前的內容由系統自動摘要後接續，摘要不列出。）

### 進度清單　2026-10-23 08:37:17

```
005 公平机制（PR #11）：clarify 与 plan

✓ 读 005 spec 与共同需求基准
✓ 合并 003 分支
✓ clarify（记录一项解读，待 B 确认）
✱ plan：research 已写，接着写 data-model、contracts、quickstart、plan.md，更新三张图
○ checklist、tasks、analyze
○ AI 对话纪录与 PR #11
```

結果：
```
Status updated.
```

### 執行指令：Check repo state and 005/003 spec files　2026-10-23 08:37:20

```bash
git status --short && git log --oneline -3 && ls specs/005-fair-ranking specs/003-buzzing specs/003-buzzing/contracts && wc -l specs/005-fair-ranking/*.md specs/003-buzzing/*.md specs/003-buzzing/contracts/*
```

結果：
```
?? specs/005-fair-ranking/plan.md
?? specs/005-fair-ranking/research.md
780e61d docs(005): clarify 已達上限之後的提交一律跳過
cb71b8e Merge remote-tracking branch 'origin/003-buzzing' into 005-fair-ranking
d184ba4 test(003): 放寬重複多次的整合測試的逾時（CI 逾時）
specs/003-buzzing:
checklists
contracts
data-model.md
diagram-verification.md
plan.md
quickstart.md
research.md
spec.md
tasks.md

specs/003-buzzing/contracts:
realtime.md

specs/005-fair-ranking:
checklists
plan.md
research.md
spec.md
   113 specs/005-fair-ranking/plan.md
   238 specs/005-fair-ranking/research.md
   196 specs/005-fair-ranking/spec.md
   197 specs/003-buzzing/data-model.md
    53 specs/003-buzzing/diagram-verification.md
   233 specs/003-buzzing/plan.md
   118 specs/003-buzzing/quickstart.md
   289 specs/003-buzzing/research.md
   289 specs/003-buzzing/spec.md
   361 specs/003-buzzing/tasks.md
   107 specs/003-buzzing/contracts/realtime.md
  2194 total
```

### 工具：Read　2026-10-23 08:37:20

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/research.md"
}
```

結果：
```
1	# Research：005 公平機制
2	
3	> Phase 0 產出。沿用 [001 的 research](../001-guided-notes-import/research.md)、
4	> [001 plan 的「全專案共用約定」](../001-guided-notes-import/plan.md#全專案共用約定002006-沿用)、
5	> [002 的 research](../002-activity-session/research.md) 與 [003 的 research](../003-buzzing/research.md)，這裡只記錄 005 新增或調整的決定。
6	> 文中「003 R-06」指 003 research 的 R-06，「約定 3」指全專案共用約定第 3 點；沒有標示子功能的 R-xx 指本文件。
7	>
8	> spec 沒有待澄清的項目（2026-10-23 的 clarify 只把 FR-006 的讀法寫清楚，見 spec 的 Clarifications）；
9	> Technical Context 沒有 NEEDS CLARIFICATION。
10	
11	## 摘要
12	
13	| # | 主題 | 決定 |
14	|---|---|---|
15	| R-01 | 規則的保存 | 活動檔加入目前的規則 `rankingRule` 與準備中的更改紀錄 `rankingRuleChanges`，`schemaVersion` 3；1、2 版讀回時補上「純速度」與空的紀錄 |
16	| R-02 | 選擇與更改規則的管道 | 建立活動時由 HTTP 請求帶入（預設純速度）；準備中由老師的 `teacher:set-ranking-rule` 更改，在活動的依序佇列內處理，與「開始」依收到的順序判斷 |
17	| R-03 | 均分上限的計算 | 純函式：被接受的提交依序號由小到大逐筆處理（跨題目）；已達上限 → 跳過；否則該題沒有成功組 → 成功；最後依「沒有被跳過」計算最終順位 |
18	| R-04 | 排名結果的形狀 | 擴充 003 的 `RankingEntry`：最終順位、是否成功、說明（結構化）；`QuestionRanking` 加上沒有成功組的原因；純速度規則也填這些欄位 |
19	| R-05 | 說明文字 | 伺服器只產生結構化的說明；繁體中文的句子由 `shared/` 的一個函式依組名產生，老師矩陣、004 的結果頁與 CSV 共用 |
20	| R-06 | 上限 | ⌈本回合題數 ÷ 組數⌉，由 `shared/` 的 `capFor` 計算；規則與畫面使用同一個函式 |
21	| R-07 | 快照 | 三種快照的公開資訊加上 `rankingRule`（規則與上限）；只有老師版的矩陣帶最終順位、跳過與說明；學生版與大螢幕版不帶（R9） |
22	| R-08 | 版本號 | 更改規則會保存活動，老師版版本號照常遞增；學生版與大螢幕版的公式加上規則更改次數 |
23	| R-09 | 錯誤 | 新增 `RANKING_RULE_LOCKED`（搶答開始後不能更改規則）；不是老師沿用 `NOT_TEACHER`、`TEACHER_AUTH_REQUIRED`；規則代碼不正確是 `VALIDATION_ERROR` |
24	| R-10 | 前端畫面 | 建立活動頁與控制頁（準備中）加入規則選擇；學生頁與大螢幕顯示規則名稱與上限；老師矩陣標示「
…（以下省略 11002 字元）
```

### 執行指令：Read 005 spec　2026-10-23 08:37:23

```bash
cat specs/005-fair-ranking/spec.md
```

結果：
```
# Feature Specification: 公平機制

**Feature Branch**: `005-fair-ranking`

**Created**: 2026-10-22

**Status**: Draft

**Input**: User description: "建立子功能「005 公平機制」，對應 docs/共同需求基準.md 的 E3、D7，並沿用 003 的排名規則介面與事件紀錄（D11）。純速度規則下，反應最快的一組可能包辦大部分題目。老師希望讓還沒成功的組也有機會，所以在活動開始前可以選擇排名規則。本子功能新增「均分上限」規則，不改動 003 的提交與判定流程本身。"（完整提示詞見 `docs/team/SpecKit提示詞草稿.md` 第 12 節）

> 起草說明：本 spec 由 Claude 依提示詞草稿第 12 節代為起草。使用者在 2026-10-22 要求先繼續開發，不必等開會與搭檔 B 確定。
> 審查與 `/speckit-clarify` 由 B 或使用者負責；plan 以後的步驟由 B 負責。
> 活動、組別、階段沿用 002（PR #8）；提交、序號、事件紀錄、排名規則、順位、成功組沿用 003（PR #9）；
> 結果頁與 CSV 沿用 004（PR #10）。
> 起草時補上的定義（最終順位、遞補說明、何時能改規則、上限的題數、跨題目依序號處理）已寫進共同需求基準 v0.6 的 E3、D7（PR #7）。

## Clarifications

### Session 2026-10-23

> 本次 clarify 掃描後，沒有需要請使用者決定的重大模糊點（E3、D7 與基準 v0.6 已把規則寫清楚）。下面一項是 FR-006 的句子可以有兩種讀法，
> Claude 依 FR-006 後半句、FR-010 與 Edge Cases「某組達到上限後，它之後的提交在矩陣中標示『已達上限』」採用其中一種，**沒有另外詢問使用者**，
> 請 B 審查時確認。

- Q: 某組已達上限之後，又送出一題「別組已經成功」的題目，這筆提交算「跳過」還是只是「沒有成功」？ → A: 算跳過。組別達到上限之後的每一筆
  被接受的提交都跳過（沒有最終順位，說明「第 n 組已達上限 k 題」），不論該題是否已有成功組；達到上限之前送出的提交照常排最終順位。

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 選擇排名規則 (Priority: P1)

老師在活動開始前選擇「純速度」或「均分上限」，預設為純速度；活動開始後不能更改（E3）。學生頁面與大螢幕顯示本次採用的規則名稱。

**Why this priority**: 沒有選擇的地方，均分上限就用不到；「開始後不能改」則保證學生作答時知道規則。

**Independent Test**: 建立活動時選「均分上限」，確認老師、學生、大螢幕頁面都顯示「均分上限」；按「開始」後再試著改成純速度，確認被拒絕。

**Acceptance Scenarios**:

1. **Given** 老師正在建立活動，**When** 沒有特別選擇，**Then** 規則是「純速度」。
2. **Given** 活動在「準備中」，**When** 老師把規則改成「均分上限」，**Then** 1 秒內老師、學生、大螢幕頁面都顯示「均分上限」與每組最多成功的題數。
3. **Give
…（以下省略 5719 字元）
```

### 執行指令：Read 003 data model for structure　2026-10-23 08:37:23

```bash
cat specs/003-buzzing/data-model.md
```

結果：
```
# Data Model：003 搶答作答與判定

> Phase 1 產出。實體與 spec 的 Key Entities、類別圖 `diagrams/003-buzz-class.puml` 一一對應。
> 型別以 zod schema 定義在 `shared/src/`，以下欄位名稱就是程式中的名稱。時間一律是伺服器時間（ISO 8601、UTC），
> 由注入的 `clock` 取得（約定 3）。沿用 002 的 [data-model](../002-activity-session/data-model.md)，這裡只寫新增與修改的部分。

## 實體與類別圖對照

| spec 的實體 | 類別圖 | 程式型別 | 位置 | 保存在 |
|---|---|---|---|---|
| 提交 | 提交 Submission、小題答案 SubAnswer | `SubmissionEvent`、`SubmittedAnswer` | `shared/src/buzzing.ts` | 事件紀錄檔的一行 |
| 事件紀錄 | 事件紀錄 EventLog | `ActivityEvent[]` | `shared/src/buzzing.ts`；讀寫在 `server/src/storage/jsonl-file.ts` 與 `server/src/activities/json-file-activity-repository.ts` | `<DATA_DIR>/activities/<id>.events.jsonl` |
| 序號 | 提交的「序號」 | `SubmissionEvent.seq` | 同上 | 事件紀錄 |
| （提交結果） | 提交結果 SubmissionOutcome | `SubmissionOutcome`、`RejectReason` | `shared/src/buzzing.ts` | 事件紀錄 |
| 作答狀態 | 作答狀態 GroupAnswerState | `MyAnswer`（學生）、`TeacherAnswerEntry`（老師） | `shared/src/realtime.ts`；由 `server/src/buzzing/answer-views.ts` 產生 | 不保存，由事件紀錄產生 |
| 排名規則 | 排名規則 RankingRule、純速度規則 SpeedRule | `RankingRule`、`speedRule` | `server/src/buzzing/ranking/` | 不保存（本次固定為純速度） |
| 判定結果 | 判定結果 JudgeResult、題目判定 QuestionResult | `QuestionRanking[]` | `server/src/buzzing/ranking/ranking-rule.ts` | 不保存，每次重算 |
| 答案正規化規則 | 答案正規化 AnswerNormalizer | `normalizeAnswer`、`countAnswerCharacters`、`checkAnswers` | `shared/src/answers.ts` | — |
| 題目敘述顯示設定 | 活動的「顯示題目敘述」 | `QuestionTextToggle[]`（`Activity.questionTextToggles`） | `shared/src/activity.ts` | 活動檔 |

## SubmittedA
…（以下省略 7064 字元）
```

### 執行指令：Read 003 contracts and quickstart　2026-10-23 08:37:24

```bash
cat specs/003-buzzing/contracts/realtime.md specs/003-buzzing/quickstart.md
```

結果：
```
# Contract：003 的即時事件（Socket.IO）

> 作答、題目敘述開關與快照的變化（research R-02～R-09）。沿用 002 的 [contracts/realtime.md](../../002-activity-session/contracts/realtime.md)：
> 連線、房間、回覆格式、用戶端的版本號規則都不變，這裡只寫新增與修改的部分。事件內容的 zod schema 定義在
> `shared/src/buzzing.ts`，快照在 `shared/src/realtime.ts`，欄位見 [data-model.md](../data-model.md)。
> 003 沒有新增 HTTP API。

## 用戶端 → 伺服器

### `student:submit`

學生在作答卡片按「送出」時送出（FR-003～FR-011）。只有以 `student:join` 加入某一組的連線可以送出；
答案算在連線加入的組別與活動，內容裡沒有活動或組別。

- 內容：`{ questionNumber: number, answers: string[], submissionId: string }`
  - `answers` 依小題順序，單題 1 個；1～50 個，各最多 1,000 個 UTF-16 字元。
  - `submissionId` 為 32 個十六進位字元，按「送出」時產生，沒收到回覆而重試時沿用（research R-05）。
- 處理：見 research R-02。schema 與角色檢查在佇列外；其餘在該活動的佇列內，與 `teacher:change-phase` 依收到的順序處理。
- 成功：`{ ok: true, answer: MyAnswer }`（本組這題的作答狀態，與廣播給本組的快照中的內容相同，沒有序號與順位）。
  被接受後，老師房間與本組房間收到新的快照（見下方「廣播」）。
- 失敗：

| `code` | 情況 | `details` | 寫進事件紀錄 |
|---|---|---|---|
| `VALIDATION_ERROR` | 內容不符合 schema | zod 的錯誤摘要 | 否 |
| `NOT_STUDENT` | 老師頁面、大螢幕或還沒加入任何組的連線 | — | 否 |
| `SUBMISSION_NOT_OPEN` | 活動在「準備中」 | — | 是 |
| `SUBMISSION_CLOSED` | 活動「已結束」 | — | 是 |
| `QUESTION_NOT_IN_ROUND` | 題號不在本回合 | `{ questionNumber }` | 是 |
| `ALREADY_SUBMITTED` | 本組這題已經有被接受的提交 | `{ answer: MyAnswer }`（本組被接受的答案） | 是 |
| `ANSWER_COUNT_MISMATCH` | 答案數量和小題數不同 | `{ expected, actual }` | 是 |
| `ANSWER_EMPTY` | 單題的答案只有空白字元 | — | 是 |
| `GROUP_INCOMPLETE` | 題組有小題只有空白字元 | `{ missing: string[] }`（小題標籤，沒有標籤時為「第 n 小題」） | 是 |
| `ANSWER_TOO_LONG` | 正規化後超過 200 字 | `{ max: 200, tooLo
…（以下省略 6990 字元）
```

### 執行指令：Read 003 plan for structure　2026-10-23 08:37:25

```bash
cat specs/003-buzzing/plan.md
```

結果：
```
# Implementation Plan: 搶答作答與判定

**Branch**: `003-buzzing` | **Date**: 2026-10-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-buzzing/spec.md`

**Note**: 沿用 [001 plan](../001-guided-notes-import/plan.md) 的技術架構、「全專案共用約定」（以下簡稱「約定 N」）與目錄結構，
以及 [002 plan](../002-activity-session/plan.md) 的即時同步做法（角色房間、完整快照、依序佇列、分頁身分）。不新增套件
（research R-13）。以 `diagrams/003-buzz-*.puml` 三張圖作為主要藍圖（憲章原則十）。

> 起草說明：本 plan 由 Claude 依提示詞草稿第 10 節的「003 plan」代為起草（使用者於 2026-10-22 決定先繼續開發，不等搭檔
> B 確定），由 B 審查。003 直接使用 002 的活動服務、快照與廣播器，002 還沒合併到 main，所以先把 002 分支（含 001）合併進
> 003 分支，PR #9 的比較基準同步改為 002 分支。提示詞草稿中「快照加增量事件、參與者代碼」兩點，依 002 實際的決定
> （002 research R-02、R-04）改為完整快照與分頁代碼。

## Summary

學生在「搶答中」看到每題一張作答卡片（題組每個小題一個輸入框），按「送出」時附上分頁產生的提交編號送出 `student:submit`。
伺服器在該活動的依序佇列內（與階段切換共用）辨識重送、給序號、依固定順序判斷接受或拒收，把結果逐行附加到活動的事件紀錄檔
（寫入磁碟後才回覆），被接受時只把新快照送給老師房間與送出的那一組。老師的「題 × 組」矩陣由「事件紀錄 + 排名規則」
即時計算（本次為純速度規則，005 可替換）；學生版快照只有本組被接受的答案，版本號也只隨本組看得到的變化遞增，
不透露別組的任何狀況（R9）。答案正規化、字數與檢查規則放在 `shared/`，畫面與伺服器用同一份。題目敘述由老師的開關控制，
切換紀錄保存在活動檔。量測顯示逐行附加一筆不到 1 毫秒，與已有的提交數無關（[research.md](./research.md) 的「技術驗證」）。

## Technical Context

**Language/Version**：TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.22 以上（同 001、002）

**Primary Dependencies**：同 002（express 5.3、socket.io 4.8、socket.io-client 4.8、zod 4、pino 10、react 19.3、
react-router 8、vite 8、tailwindcss 4.3）；不新增套件。使用內建的 `Intl.Segmenter`（字數）與 `crypto.getRandomValues`（提交編號）

**Storage**：事件紀錄 `data/activities/<id>.events.jsonl`（逐行附加、每筆 sync）；題目敘述的切換紀錄在活動檔
…（以下省略 10927 字元）
```

### 執行指令：Read ranking rule code and answer views　2026-10-23 08:37:28

```bash
cat server/src/buzzing/ranking/*.ts && sed -n 1,200p server/src/buzzing/answer-views.ts
```

結果：
```
import type { Activity } from '@buzzer/shared';
import type { RankingRule } from './ranking-rule';
import { speedRule } from './speed-rule';

export type { QuestionRanking, RankingEntry, RankingInput, RankingRule } from './ranking-rule';
export { speedRule } from './speed-rule';

/**
 * 活動使用的排名規則（FR-014、D11）。本次一律是純速度規則；005 在活動加入規則設定與「均分上限」規則後，
 * 只要在這裡選擇，判定流程與快照都不需要修改。
 */
export function rankingRuleFor(_activity: Activity): RankingRule {
  return speedRule;
}
import type { ActivityEvent, Group } from '@buzzer/shared';

/**
 * 排名規則的介面（003 research R-06、data-model「RankingRule」、D11）。
 * 輸入是完整的事件紀錄，規則自己挑出被接受的提交；輸出依 `questionNumbers` 的順序每題一筆。
 * 規則必須是純函式：不讀時間、不讀檔、不修改輸入，同一個輸入永遠得到同一個輸出（FR-015）。
 * 判定結果不保存，需要時由「事件紀錄 + 規則」重算。
 */

export interface RankingInput {
  events: readonly ActivityEvent[];
  questionNumbers: readonly number[];
  groups: readonly Group[];
}

/** 某題某組被接受的提交與順位；`position` 從 1 起。 */
export interface RankingEntry {
  groupId: string;
  seq: number;
  position: number;
}

export interface QuestionRanking {
  questionNumber: number;
  /** 該題被接受的提交，依順位排序。 */
  entries: RankingEntry[];
  /** 成功組；沒有被接受的提交時為 `null`（FR-013）。 */
  winner: { groupId: string; seq: number } | null;
}

/** 005 加入「均分上限」規則時把 `id` 改成 union，並可在 `QuestionRanking` 加上跳過的組與原因。 */
export interface RankingRule {
  id: 'speed';
  rank(input: RankingInput): QuestionRanking[];
}
import type { SubmissionEvent } from '@buzzer/shared';
import type { RankingInput, RankingRule } from './ranking-rule';

/**
 * 
…（以下省略 3925 字元）
```

### 執行指令：Read realtime snapshot schemas and list source dirs　2026-10-23 08:37:28

```bash
cat shared/src/realtime.ts && ls shared/src shared/src/api server/src server/src/activities server/src/realtime web/src/pages/* 
```

結果：
```
import { z } from 'zod';
import { ActivityCodeSchema, GroupIdSchema, PhaseSchema, PhaseTransitionSchema } from './activity';
import { ApiErrorCodeSchema } from './api/errors';
import type { SetQuestionTextRequest, SubmitAnswerRequest } from './buzzing';
import { QuestionTypeSchema } from './guided-notes';

/**
 * Socket.IO 事件型別，伺服器與各種畫面共用（001 research R-05、002 contracts/realtime.md）。
 * 用戶端送來的內容一律以這裡的 schema 驗證；學生版與大螢幕版快照用 strict schema，多出欄位就失敗（002 research R-05）。
 * 003～006 在快照加入作答、結果、倒數時，修改這裡的 schema。
 */

// ── 用戶端 → 伺服器的事件內容 ───────────────────────────────────────────

export const TeacherWatchRequestSchema = z.object({ activityId: z.string().min(1).max(64) });
export type TeacherWatchRequest = z.infer<typeof TeacherWatchRequestSchema>;

/** 老師只能要求前進到搶答中或已結束；`'preparing'` 不是合法的目標（FR-020）。 */
export const ChangePhaseRequestSchema = z.object({ activityId: z.string().min(1).max(64), to: z.enum(['running', 'ended']) });
export type ChangePhaseRequest = z.infer<typeof ChangePhaseRequestSchema>;

/** 分頁代碼：16 個隨機位元組的十六進位字串（002 research R-02）。 */
export const ParticipantIdSchema = z.string().regex(/^[0-9a-f]{32}$/, '分頁代碼格式不正確');

/** 代碼由伺服器正規化後再比對，所以這裡只限制長度（002 research R-07）。 */
const CodeInputSchema = z.string().min(1).max(32);

export const StudentJoinRequestSchema = z.object({ code: CodeInputSchema, groupId: z.string().min(1).max(16), participantId: ParticipantIdSchema });
export type StudentJoinRequest = z.infer<typeof StudentJoinRequestSchema>;

export const StudentLeaveReq
…（以下省略 8287 字元）
```

### 執行指令：Read create request, snapshots, service outline　2026-10-23 08:37:31

```bash
cat shared/src/api/activities.ts && sed -n 1,140p server/src/activities/snapshots.ts && grep -n "create\|async \|setQuestionText\|transact" server/src/activities/activity-service.ts | head -50
```

結果：
```
import { z } from 'zod';
import { ActivityCodeSchema, ActivitySummarySchema, PhaseSchema } from '../activity';
import { GroupViewSchema } from '../realtime';

/** 活動的 HTTP API（002 contracts/http-api.md）。 */

/**
 * 建立活動。`groups` 只限制為最多 50 個字串（避免過大的請求）；組數與組名的規則由活動服務檢查，
 * 才能回傳指出是哪一組的訊息（FR-006、FR-007）。`name` 省略時使用題目集名稱。
 */
export const CreateActivityRequestSchema = z.object({
  questionSetId: z.string().min(1).max(64),
  name: z.string().max(1000).optional(),
  groups: z.array(z.string().max(1000)).max(50),
});
export type CreateActivityRequest = z.infer<typeof CreateActivityRequestSchema>;

export const CreateActivityResponseSchema = z.object({ activity: ActivitySummarySchema });
export type CreateActivityResponse = z.infer<typeof CreateActivityResponseSchema>;

/** 活動清單，依建立時間由新到舊（FR-011）。 */
export const ActivityListResponseSchema = z.object({ activities: z.array(ActivitySummarySchema) });
export type ActivityListResponse = z.infer<typeof ActivityListResponseSchema>;

/** 學生以代碼查詢活動的公開資訊與組別清單（FR-012、FR-014）。 */
export const StudentActivityResponseSchema = z.strictObject({
  activityId: z.string().min(1),
  code: ActivityCodeSchema,
  name: z.string(),
  phase: PhaseSchema,
  groups: z.array(GroupViewSchema),
});
export type StudentActivityResponse = z.infer<typeof StudentActivityResponseSchema>;
import { type Activity, type Presence, type ScreenSnapshot, type StudentSnapshot, type TeacherSnapshot, currentShowQuestionText } from '@buzzer/shared';
import { myAnswers, questionDe
…（以下省略 5104 字元）
```

### 執行指令：Read the three 005 diagrams　2026-10-23 08:37:33

```bash
for f in diagrams/005-fairness-*.puml; do echo "=== $f"; cat "$f"; done; ls diagrams | grep 005
```

結果：
```
=== diagrams/005-fairness-class.puml
@startuml 005-fairness-class
skinparam defaultFontName "Microsoft JhengHei"
hide empty members
title 005 公平機制：類別圖（領域概念）

class "活動（002）\nActivity" as Activity #EEF5FF {
  排名規則選擇 : 純速度／均分上限
  +更改規則(老師)（只限準備中）
}

class "事件紀錄（003）\nEventLog" as EventLog #EEF5FF

interface "排名規則（003）\nRankingRule" as RankingRule {
  +判定(事件紀錄, 題目, 組別) : 判定結果
}

class "純速度規則（003）\nSpeedRule" as SpeedRule #EEF5FF

class "均分上限規則\nCapRule" as CapRule {
  +上限(題數, 組數) : ⌈題數 ÷ 組數⌉
}

class "判定結果\nJudgeResult" as JudgeResult
class "題目判定\nQuestionResult" as QuestionResult {
  題號
  成功組（可能沒有）
  沒有成功組的原因
}

class "提交的排名結果\nSubmissionRanking" as SubmissionRanking {
  組別
  原始順位
  最終順位（被跳過時沒有）
  是否成功
  說明
}

class "跳過原因\nSkipReason" as SkipReason {
  組別
  已達上限的題數
  文字：「第 1 組已達上限 2 題」
}

class "遞補說明\nSubstitutionNote" as SubstitutionNote {
  被跳過的組
  文字：「遞補：第 1 組已達上限」
}

SpeedRule ..|> RankingRule
CapRule ..|> RankingRule
Activity --> RankingRule : 本次採用
RankingRule ..> EventLog : 讀取
RankingRule ..> JudgeResult : 產生
JudgeResult "1" *-- "1..*" QuestionResult
QuestionResult "1" *-- "0..*" SubmissionRanking : 依原始順位排列
SubmissionRanking "1" o-- "0..1" SkipReason
SubmissionRanking "1" o-- "0..1" SubstitutionNote

note right of CapRule
  題組算一題；沒有人作答的題目也算在題數內。
  同一份事件紀錄 + 同一個規則 → 永遠相同的結果（D11）。
end note
@enduml
=== diagrams/005-fairness-component.puml
@startuml 005-fairness-component
skinparam defaultFontName "Microsoft JhengHei"
skinparam componentStyle rectangle
title 005 公平機制：組件圖（邏輯組件
…（以下省略 2287 字元）
```

### 執行指令：Read 003 component and sequence diagrams for style　2026-10-23 08:37:38

```bash
cat diagrams/003-buzz-component.puml && sed -n 1,60p diagrams/003-buzz-sequence.puml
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
  [提交管線\n（重送辨識 → 給序號 → 判斷結果 → 附加紀錄）] as Pipeline
  [提交驗證\n（階段、題號、本組已送出、答案數量、題組完整、空白、200 字）] as Validator
  [答案正規化] as Normalizer
  [序號產生器\n（活動內遞增）] as Sequencer
  [事件紀錄\n（只增不改，逐行附加）] as EventLog
  [判定器] as Judge
  interface "排名規則" as RankingRule
  [純速度規則] as SpeedRule
  [可見性過濾\n（老師版、各組版、大螢幕版）] as Visibility
}

package "002 子功能" #EEF5FF {
  [活動服務\n（依序佇列：檢查 → 保存 → 廣播）] as ActivityService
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

AnswerPage --> Channel : 送出答案（附提交編號）
TextToggle --> Channel : 切換顯示設定
Channel --> ActivityService : 切換題目敘述（只接受老師連線；\n保存切換紀錄後廣播給所有人）
Channel --> Pipeline : 提交（只接受學生連線）
Pipeline --> ActivityService : 在該活動的佇列內處理\n（與階段切換共用）
Pipeline --> Validator
Validator --> Normalizer : 檢查前先正規化
Validator --> ActivityService : 是否「搶答中」
Pipeline --> Sequencer
Pipeline --> EventLog : 附加（接受或拒收）
EventLog --> ActivityRepo : 逐行附加並寫入磁碟\n（活動檔另存）
ActivityRepo --> LocalData
SpeedRule 
…（以下省略 2511 字元）
```

### 執行指令：List contracts, tests, and handler locations　2026-10-23 08:37:41

```bash
ls specs/002-activity-session/contracts server/src/buzzing server/tests/unit/* server/tests/integration shared/tests/unit web/tests e2e && grep -n "set-question-text\|setQuestionText" -r server/src | head
```

結果：
```
server/tests/unit/config.test.ts
server/tests/unit/logger.test.ts

e2e:
activity-session.spec.ts
buzzing.spec.ts
helpers
import-xlsx.spec.ts
smoke.spec.ts

server/src/buzzing:
answer-views.ts
buzzing-handlers.ts
buzzing-service.ts
messages.ts
ranking
submission-rules.ts

server/tests/integration:
activities-api.test.ts
app.test.ts
buzzing-order.test.ts
buzzing-question-text.test.ts
buzzing-restart.test.ts
buzzing-scale.test.ts
buzzing-submit.test.ts
buzzing-visibility.test.ts
guided-notes-fixtures.test.ts
import-google-api.test.ts
import-xlsx-api.test.ts
question-sets-api.test.ts
realtime-auth.test.ts
realtime-channel.test.ts
realtime-filtering.test.ts
realtime-reconnect.test.ts
realtime-scale.test.ts
realtime-sync.test.ts
realtime-teacher.test.ts
restart-recovery.test.ts
teacher-auth-api.test.ts

server/tests/unit/activities:
activity-code.test.ts
activity-service-create.test.ts
activity-service-phase.test.ts
activity-service-transact.test.ts
group-rules.test.ts
json-file-activity-repository.test.ts
keyed-serial-queue.test.ts
phase-rules.test.ts
snapshots.test.ts

server/tests/unit/buzzing:
answer-views.test.ts
buzzing-service.test.ts
speed-rule.test.ts
submission-rules.test.ts

server/tests/unit/guided-notes:
cell-grid.test.ts
fixtures-expected.test.ts
google-auth.test.ts
google-sheets-source.test.ts
google-sheets-url.test.ts
parser-checks.test.ts
parser-header.test.ts
parser-marker.test.ts
parser-performance.test.ts
parser-scan.test.ts
question-number.test.ts
text.test.ts

…（以下省略 1814 字元）
```

### 執行指令：Read setQuestionText, handlers, and 002 create API contract　2026-10-23 08:37:44

```bash
sed -n 80,140p server/src/buzzing/buzzing-service.ts && cat server/src/buzzing/buzzing-handlers.ts && grep -n "POST /api/teacher/activities" -A30 specs/002-activity-session/contracts/http-api.md | head -50
```

結果：
```
participantId: member.participantId,
      questionNumber: request.questionNumber,
      answers: decision.answers,
      outcome: decision.outcome,
    };
    if (decision.rejection !== null) {
      // 被拒收的也寫進事件紀錄（FR-016），但沒有人的畫面改變，所以不廣播。
      return { change: { event, broadcast: null }, result: { kind: 'rejected', rejection: decision.rejection, seq } };
    }
    return { change: { event, broadcast: { teacherAndGroup: member.groupId } }, result: { kind: 'accepted', answer: toMyAnswer(event), seq } };
  }

  /**
   * 學生頁的「顯示題目敘述」開關（FR-002、R-09）：已結束時不能切換；與目前相同時不寫紀錄、不廣播，
   * 回覆目前的老師版快照；否則加入切換紀錄並廣播給所有人。
   */
  async setQuestionText(activityId: string, show: boolean, teacher: TeacherSession): Promise<TeacherSnapshot> {
    const outcome = await this.#deps.activities.transact(activityId, ({ activity }): Decision<null> => {
      if (activity.phase === 'ended') throw new ApiError('ACTIVITY_ENDED', BUZZING_MESSAGES.activityEnded.message);
      if (currentShowQuestionText(activity) === show) return { change: null, result: null };
      const next: Activity = {
        ...activity,
        revision: activity.revision + 1,
        questionTextToggles: [
          ...activity.questionTextToggles,
          { show, at: this.#deps.clock().toISOString(), by: { kind: 'teacher', teacherSessionId: teacher.sessionId } },
        ],
      };
      return { change: { activity: next, broadcast: 'everyone' }, result: null };
    });
    if (outcome.broadcast !== null) {
      this.#deps.logg
…（以下省略 4336 字元）
```

### 執行指令：Inspect create page, control page, and matrix　2026-10-23 08:38:03

```bash
grep -n "questionCount\|groups\|useState\|onSubmit\|<fieldset\|<legend" web/src/pages/teacher/ActivityCreatePage.tsx | head -40 && grep -n "QuestionTextToggle\|PhaseControls\|AnswerMatrix\|<section\|<h2" web/src/pages/teacher/ActivityControlPage.tsx | head -30 && grep -n "position\|winner\|成功\|第 .* 位" web/src/pages/teacher/AnswerMatrix.tsx | head -30
```

結果：
```
2:import { type FormEvent, useId, useState } from 'react';
17:function nextGroupName(groups: readonly string[]): string {
18:  const used = new Set(groups.map((name) => name.trim()));
19:  let number = groups.length + 1;
64:  const [questionSetId, setQuestionSetId] = useState(first?.id ?? '');
65:  const [name, setName] = useState(first?.name ?? '');
66:  const [nameEdited, setNameEdited] = useState(false);
67:  const [groups, setGroups] = useState(() => Array.from({ length: DEFAULT_GROUP_COUNT }, (_, index) => defaultGroupName(index + 1)));
68:  const [submitting, setSubmitting] = useState(false);
69:  const [error, setError] = useState<{ display: DisplayError; field: FieldError | null } | null>(null);
87:      const activity = await createActivity({ questionSetId, name, groups });
99:    <form onSubmit={(event) => void submit(event)} className="max-w-2xl space-y-6">
107:              {set.name}（{set.questionCount} 題）
130:      <fieldset className="space-y-3">
131:        <legend className="mb-1 font-bold">
132:          組別（{GROUP_COUNT_MIN}～{GROUP_COUNT_MAX} 組，目前 {groups.length} 組）
135:          {groups.map((groupName, index) => (
142:              canRemove={groups.length > GROUP_COUNT_MIN}
148:        <button type="button" className={secondaryButton} disabled={groups.length >= GROUP_COUNT_MAX} onClick={() => setGroups((current) => [...current, nextGroupName(current)])}>
14:import { AnswerMatrix } from './AnswerMatrix';
15:import { PhaseControls } from './PhaseControls';
1
…（以下省略 1275 字元）
```

### Edit：`/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/research.md`　2026-10-23 08:38:08

結果：
```
The file /home/claude/software_engineering_ncu_project/specs/005-fair-ranking/research.md has been updated successfully. (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/data-model.md`　2026-10-23 08:39:19

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/005-fair-ranking/data-model.md (file state is current in your context — no need to Read it back)
```

### 執行指令：Check existing error codes and messages　2026-10-23 08:39:22

```bash
mkdir -p /home/claude/software_engineering_ncu_project/specs/005-fair-ranking/contracts && cd /home/claude/software_engineering_ncu_project && grep -n "PHASE_\|NOT_TEACHER\|TEACHER_AUTH_REQUIRED\|ACTIVITY_ENDED" shared/src/api/errors.ts | head -20 && grep -n "notTeacher" -A3 server/src/teacher-auth/messages.ts | head
```

結果：
```
24:  // 002（contracts/http-api.md「新增的錯誤代碼」）。NOT_TEACHER 與 PHASE_* 只出現在 Socket.IO 回覆，HTTP 狀態只用於分類。
25:  TEACHER_AUTH_REQUIRED: 401,
27:  NOT_TEACHER: 403,
34:  PHASE_ALREADY_CURRENT: 409,
35:  PHASE_SKIPPED: 409,
36:  PHASE_BACKWARD: 409,
47:  ACTIVITY_ENDED: 409,
14:  notTeacher: {
15-    message: '只有老師頁面可以進行這個操作。',
16-    hint: '請在老師的電腦開啟老師頁面並輸入 PIN。',
17-  },
```

### Write：`/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/contracts/realtime.md`　2026-10-23 08:39:44

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/005-fair-ranking/contracts/realtime.md (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/contracts/http-api.md`　2026-10-23 08:39:50

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/005-fair-ranking/contracts/http-api.md (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/quickstart.md`　2026-10-23 08:40:20

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/005-fair-ranking/quickstart.md (file state is current in your context — no need to Read it back)
```

### Edit：`/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/quickstart.md`　2026-10-23 08:40:25

結果：
```
The file /home/claude/software_engineering_ncu_project/specs/005-fair-ranking/quickstart.md has been updated successfully. (file state is current in your context — no need to Read it back)
```

### 執行指令：Check web structure and handler wiring　2026-10-23 08:40:43

```bash
ls web/src web/src/* | head -60 && grep -n "Handlers" server/src/server.ts server/src/realtime/activity-channel.ts | head -20 && cat specs/005-fair-ranking/plan.md | head -40
```

結果：
```
web/src/App.tsx
web/src/format.ts
web/src/main.tsx
web/src/styles.css

web/src:
App.tsx
api
components
format.ts
main.tsx
pages
realtime
session
styles.css

web/src/api:
client.ts
messages.ts
use-load.ts

web/src/components:
ConfirmDialog.tsx
ConnectionBanner.tsx
ErrorMessage.tsx
Layout.tsx
Notice.tsx
PhaseBadge.tsx
styles.ts

web/src/pages:
HomePage.tsx
NotFoundPage.tsx
screen
student
teacher

web/src/realtime:
socket.ts
useActivityChannel.ts

web/src/session:
random-id.ts
tab-storage.ts
server/src/server.ts:14:import { createBuzzingHandlers } from './buzzing/buzzing-handlers';
server/src/server.ts:16:import { createActivityHandlers, registerActivityChannel } from './realtime/activity-channel';
server/src/server.ts:99:  const activityHandlers = createActivityHandlers({ activities: built.activities, presence: built.presence, clock: deps.clock });
server/src/server.ts:103:    handlers: { ...activityHandlers.handlers, ...createBuzzingHandlers({ buzzing, clock: deps.clock }) },
server/src/server.ts:104:    ...(activityHandlers.onDisconnect === undefined ? {} : { onDisconnect: activityHandlers.onDisconnect }),
server/src/realtime/activity-channel.ts:34:export type ActivityHandlers = { [E in EventName]?: { schema: z.ZodType<RequestOf<E>>; handle: EventHandler<E> } };
server/src/realtime/activity-channel.ts:40:   * （`createActivityHandlers`），003 的 `student:submit`、`teacher:set-question-text`（`createBuzzingHandlers`）。
server/src/realtime/activity-channel.ts:42:  handlers: ActivityHa
…（以下省略 1623 字元）
```

### 執行指令：Check speckit-plan skill steps for agent context update　2026-10-23 08:40:46

```bash
sed -n 1,200p .claude/skills/speckit-plan/SKILL.md | grep -n "agent\|Phase\|update\|AGENT\|CLAUDE" | head -30; ls; grep -n "005\|SPECKIT" CLAUDE.md 2>/dev/null | head
```

結果：
```
55:    After emitting the block above you MUST actually invoke the hook and wait for it to finish before continuing. Run it the same way you would run the command yourself in this agent/session (the invocation may differ from the literal `{command}` id shown above, e.g. a skills-mode agent runs it as `/skill:speckit-...` or `$speckit-...`). Emitting the block alone does not run the hook.
68:   - Phase 0: Generate research.md (resolve all NEEDS CLARIFICATION)
69:   - Phase 1: Generate data-model.md, contracts/, quickstart.md
94:    After emitting the block above you MUST actually invoke the hook and wait for it to finish before continuing. Run it the same way you would run the command yourself in this agent/session (the invocation may differ from the literal `{command}` id shown above, e.g. a skills-mode agent runs it as `/skill:speckit-...` or `$speckit-...`). Emitting the block alone does not run the hook.
109:Command ends after Phase 1 design. Report branch, IMPL_PLAN path, and generated artifacts.
111:## Phases
113:### Phase 0: Outline & Research
120:2. **Generate and dispatch research agents**:
136:### Phase 1: Design & Contracts
README.md
diagrams
docs
e2e
node_modules
package-lock.json
package.json
plantuml.jar
playwright.config.ts
playwright.local.config.ts
scripts
server
shared
specs
test-results
tests
tsconfig.base.json
tsconfig.json
vitest.config.ts
web
```

### 執行指令：Read Phase 1 instructions of speckit-plan skill　2026-10-23 08:40:48

```bash
sed -n 136,175p .claude/skills/speckit-plan/SKILL.md; ls test-results 2>/dev/null | head; git check-ignore -v test-results
```

結果：
```
### Phase 1: Design & Contracts

**Prerequisites:** `research.md` complete

1. **Extract entities from feature spec** → `data-model.md`:
   - Entity name, fields, relationships
   - Validation rules from requirements
   - State transitions if applicable

2. **Define interface contracts** (if project has external interfaces) → `/contracts/`:
   - Identify what interfaces the project exposes to users or other systems
   - Document the contract format appropriate for the project type
   - Examples: public APIs for libraries, command schemas for CLI tools, endpoints for web services, grammars for parsers, UI contracts for applications
   - Skip if project is purely internal (build scripts, one-off tools, etc.)

3. **Create quickstart validation guide** → `quickstart.md`:
   - Document runnable validation scenarios that prove the feature works end-to-end
   - Include prerequisites, setup commands, test/run commands, and expected outcomes
   - Use links or references to contracts and data model details instead of duplicating them
   - Do not include full implementation code, model/service/controller bodies, migrations, or complete test suites
   - Keep this artifact as a validation/run guide; implementation details belong in `tasks.md` and the implementation phase

**Output**: data-model.md, /contracts/*, quickstart.md

## Key rules

- Use absolute paths for filesystem operations; use project-relative paths for references in documentation
- ERROR on gate failures or unresolved clar
…（以下省略 314 字元）
```

### Write：`/home/claude/software_engineering_ncu_project/specs/005-fair-ranking/plan.md`　2026-10-23 08:41:49

結果：
```
The file /home/claude/software_engineering_ncu_project/specs/005-fair-ranking/plan.md has been updated successfully. (file state is current in your context — no need to Read it back)
```

### 執行指令：Fix wording in plan performance goals　2026-10-23 08:41:52

```bash
sed -i 's/每次產生老師版快照時重算不影響 003 的 1 秒同步（SC-003 of 003）/每次產生老師版快照時重算，不影響 003 SC-003 的 1 秒同步/' specs/005-fair-ranking/plan.md && grep -n "SC-003" specs/005-fair-ranking/plan.md
```

結果：
```
42:每次產生老師版快照時重算，不影響 003 SC-003 的 1 秒同步
[This command modified 1 file you've previously read: specs/005-fair-ranking/plan.md. Call Read before editing.]
```

### Write：`/home/claude/software_engineering_ncu_project/diagrams/005-fairness-component.puml`　2026-10-23 08:42:07

結果：
```
The file /home/claude/software_engineering_ncu_project/diagrams/005-fairness-component.puml has been updated successfully. (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/diagrams/005-fairness-class.puml`　2026-10-23 08:42:16

結果：
```
The file /home/claude/software_engineering_ncu_project/diagrams/005-fairness-class.puml has been updated successfully. (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/diagrams/005-fairness-sequence.puml`　2026-10-23 08:42:27

結果：
```
The file /home/claude/software_engineering_ncu_project/diagrams/005-fairness-sequence.puml has been updated successfully. (file state is current in your context — no need to Read it back)
```

### 進度清單　2026-10-23 08:42:30

```
005 公平机制（PR #11）：clarify 与 plan

✓ 读 005 spec 与共同需求基准
✓ 合并 003 分支
✓ clarify（记录一项解读，待 B 确认）
✱ plan：research、data-model、contracts、quickstart、plan.md 已写；正在更新三张图并产生 PNG
○ checklist、tasks、analyze
○ AI 对话纪录与 PR #11
```

結果：
```
Status updated.
```

### 執行指令：Regenerate 005 diagram PNGs　2026-10-23 08:42:31

```bash
java -jar plantuml.jar -charset UTF-8 diagrams/005-fairness-component.puml diagrams/005-fairness-class.puml diagrams/005-fairness-sequence.puml 2>&1 | tail -5; ls -la diagrams/005-*.png; git status --short
```

結果：
```
Picked up JAVA_TOOL_OPTIONS: （雲端環境的 Java 代理設定，已省略）
-rw-r--r-- 1 root root 143407 Oct 23 08:42 diagrams/005-fairness-class.png
-rw-r--r-- 1 root root 136723 Oct 23 08:42 diagrams/005-fairness-component.png
-rw-r--r-- 1 root root 109503 Oct 23 08:42 diagrams/005-fairness-sequence.png
 M diagrams/005-fairness-class.png
 M diagrams/005-fairness-class.puml
 M diagrams/005-fairness-component.png
 M diagrams/005-fairness-component.puml
 M diagrams/005-fairness-sequence.png
 M diagrams/005-fairness-sequence.puml
?? specs/005-fair-ranking/contracts/
?? specs/005-fair-ranking/data-model.md
?? specs/005-fair-ranking/plan.md
?? specs/005-fair-ranking/quickstart.md
?? specs/005-fair-ranking/research.md
```

### 工具：Read　2026-10-23 08:42:38

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/005-fairness-component.png"
}
```

### 工具：Read　2026-10-23 08:42:39

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/005-fairness-class.png"
}
```

### 工具：Read　2026-10-23 08:42:39

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/005-fairness-sequence.png"
}
```

### 執行指令：Check secrets, commit and push 005 plan　2026-10-23 08:42:48

```bash
npm run -s check:secrets 2>&1 | tail -3 && git add specs/005-fair-ranking diagrams/005-fairness-* && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
docs(005): 公平機制的 plan（/speckit-plan）

- research.md：R-01～R-14（規則的保存與更改、均分上限演算法、排名結果與說明的形狀、快照、版本號、錯誤、畫面、與 004 的銜接、測試）
- data-model.md、contracts/realtime.md、contracts/http-api.md、quickstart.md
- plan.md：Technical Context、憲章檢查、圖與程式的對照、目錄結構、實作順序
- 更新 diagrams/005-fairness-*.puml 並重新產生 PNG（判定在產生老師版快照時進行、更改規則經由依序佇列、說明改為結構化）

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 005-fair-ranking 2>&1 | grep -v "^remote:" | head -3; git log --oneline -1
```

結果：
```
已檢查 441 個檔案，沒有發現機敏資料。
6790c3c docs(005): 公平機制的 plan（/speckit-plan）
```

