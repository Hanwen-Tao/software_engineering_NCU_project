# 006 判錯遞補與倒數計時：規格對齊 v0.7、plan、tasks 與 implement 開始

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留 Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
> Gmail 的讀取只留下呼叫，不收錄信件內容；組員姓名與 email 已移除。
>
> 說明：使用者在決定卡片選「今晚做 006，但不合併」之後：006 規格對齊已完成的 001～005（v0.7）、FR-006 採只重新決定被判錯的那一題、plan／research／data-model／contracts／quickstart／tasks，以及 implement 的共用型別與判錯排名。對話過長由系統自動摘要後接續到下一個檔案。

### 回覆使用者　2026-11-29 19:32:29

好，我在 006-judging-timer 分支上做。先把 main 合并进去，把规格对齐到现在的 003～005，再走 plan、tasks、implement，做完只推分支，不合并。E4-4 .xlsx 备援不在这次范围内。

### 進度清單　2026-11-29 19:32:31

```
做 006 判错递补与倒数计时（独立分支，不合并）

✱ 准备分支：006-judging-timer 合并 main，读现有 spec 与 clarify 结果
○ 规格对齐 v0.7 之后的 003～005（判错影响结果、汇出、均分上限）
○ plan（研究、资料模型、契约、quickstart）
○ tasks
○ implement（伺服器、前端、测试）
○ converge、文件、AI 对话纪录，推上分支
```

### 執行指令：Create a 006 worktree and inspect the branch　2026-11-29 19:32:33

```bash
cd /home/user/repo && git fetch -q origin 006-judging-timer main 2>&1 | grep -v "moved\|new location\|^remote: *$"; git worktree add -q /home/user/w006 -B 006-judging-timer origin/006-judging-timer 2>&1 | tail -2; cd /home/user/w006 && git log --oneline -8 && ls specs/ && ls specs/006-judging-timer/ && wc -l specs/006-judging-timer/*.md
```

結果：
```
dea0736 docs(006): 加入 clarify 步驟的 AI 對話紀錄
1d32878 docs(006): clarify 時限 30 秒～60 分鐘、搶答中可延長（FR-012）
2121a93 docs(006): 加入 specify 步驟的 AI 對話紀錄
4b256ae docs(006): 判錯遞補與倒數計時的 spec 與三張設計圖
3ae4aba Merge branch 'main' into 000-constitution
c943af4 Merge pull request #5：組員上手指南、002～006 提示詞、需求追溯表、共同需求基準 v0.4
92b6a45 docs: 共同需求基準 v0.4 補充 Q7 的例外情況與 Q8 的標籤來源
b497c04 docs: 補上 003～006 的 plan 提示詞，004 驗收配合基準 v0.4
006-judging-timer
checklists
spec.md
214 specs/006-judging-timer/spec.md
```

### 執行指令：Read the 006 spec　2026-11-29 19:32:35

```bash
cat specs/006-judging-timer/spec.md
```

結果：
```
# Feature Specification: 判錯遞補與倒數計時

**Feature Branch**: `006-judging-timer`

**Created**: 2026-10-22

**Status**: Draft

**Input**: User description: "建立子功能「006 判錯遞補與倒數計時」，對應 docs/共同需求基準.md 的 E4-1、E4-2，並沿用 002 的階段同步、003 的事件紀錄與 005 的排名規則。系統沒有標準答案，「最快的組」不一定答對。老師在公布結果時，可以把某題成功組的答案判為錯誤，改由下一順位遞補。另外老師希望設定作答時限，時間到自動結束，不必一直盯著時間。"（完整提示詞見 `docs/team/SpecKit提示詞草稿.md` 第 13 節）

> 起草說明：006 是使用者（A）負責的子功能。路線圖原本排在 G4（11/13）之後，使用者在 2026-10-22 要求先繼續開發，所以提前執行 specify。
> 活動、階段、確認對話框、大螢幕沿用 002（PR #8）；提交、序號、事件紀錄、排名規則沿用 003（PR #9）；結果頁、CSV、匯出沿用 004（PR #10）；
> 均分上限、原始順位、最終順位、說明沿用 005（PR #11）。

## Clarifications

### Session 2026-10-27

第一題由使用者（asdf243）於 2026-10-23 在決策卡片上決定，共同需求基準 v0.6 的 E4-2 已同步寫明（PR #7）。
第二題（怎麼延長）基準沒有規定，是 Claude 採用的讀法，請使用者確認。FR-006（均分上限下判錯是否重新計算其他題目）
仍等使用者在決策卡片上回答。

- Q: 時限可以設定的範圍與單位，以及搶答中能否延長？（FR-012） → A: 時限以 30 秒為單位，可設 30 秒～60 分鐘；
  搶答中老師可以延長時限，所有頁面同步更新倒數。
- Q: 延長的方式？（FR-019） → A（Claude 的讀法）: 老師選擇要延長的時間（以 30 秒為單位、至少 30 秒），結束時間點往後移；
  可以延長多次，但延長後的總時限（開始時間到新的結束時間點）不超過 60 分鐘；不提供縮短（要提早結束就按「結束」）；
  「不限時」的活動不能在搶答中改成有時限。每次延長都與活動一起保存。

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 判錯遞補 (Priority: P1)

「已結束」後，老師在結果頁把某題的成功組判為錯誤，系統自動改由下一順位成為成功組，遞補時仍套用本次活動選定的排名規則（005）。
所有頁面在 1 秒內更新結果；被判錯的組在該題標示「判錯」。沒有下一順位時，該題沒有成功組（E4-1）。

**Why this priority**: 系統沒有標準答案，老師一定要能修正「最快但答錯」的情況，否則寫回學習單的會是錯的答案。

**Independent Test**: 用 T1 跑一次活動，讓第 1 題有 3 組送出；結束後把第 1 題的成功組判錯，確認成功組變成原本的第 2 名，
老師、學生、大螢幕頁面都在 1 秒內更新。

**Acceptance Scenarios**:

1. **Given** 第 1 題的順位是第 2 組、第 1 組、第 3 組（純速度），**When** 老師把第 1 題的第 2 組判錯並確認，**Then** 第 1 題的成功組變成第 1 組，
   第 2 組在第 1 題標示「判錯」，所有頁面在 1 秒內更新。
2. **Given** 承上，**When** 老師再把第 1 組判錯，**Then** 第 1 題的成功組變成第 3 組。
3. **Given** 第 4 題只有第 3 組送出，**When** 老師把第 3 組判錯，**Then** 第 4 題沒有成功組，說明「所有送出的組都被判錯」。
4. **Given** 規則為均分上限、第 1 題的下一順位第 1 組已達上限，**When** 老師把第 1 題的成功組判錯，**Then** 第 1 組被跳過，由再下一個
   還沒達上限的組遞補。
5. **Given** 活動還在「搶答中」，**When** 老師嘗試判錯，**Then** 系統不提供判錯，伺服器也拒絕，說明要先結束搶答。

---

### User Story 2 - 復原判錯 (Priority: P1)

老師可以取消判錯，結果回到判錯前的狀態；判錯與復原都寫進事件紀錄（E4-1、D11）。

**Why this priority**: 老師在課堂上可能誤按，或聽完學生解釋後改變判斷；不能復原的話只能重新辦一次活動。

**Independent Test**: 把某題的成功組判錯後再取消，確認成功組回到原本的組，事件紀錄中有判錯與復原兩筆。

**Acceptance Scenarios**:

1. **Given** 第 1 題的第 2 組已被判錯、成功組變成第 1 組，**When** 老師取消第 2 組的判錯並確認，**Then** 第 1 題的成功組回到第 2 組，「判錯」標示消失。
2. **Given** 第 1 題的第 2 組與第 1 組都被判錯，**When** 老師只取消第 2 組的判錯，**Then** 成功組回到第 2 組，第 1 組仍標示「判錯」。
3. **Given** 判錯與復原都做過，**When** 查看事件紀錄，**Then** 依時間順序有每一次判錯與復原的紀錄（題號、組別、動作、伺服器時間、哪個老師頁面）。

---

### User Story 3 - 倒數計時 (Priority: P1)

老師按「開始」時可以設定時限（30 秒～60 分鐘），也可以不限時。老師、學生、大螢幕都顯示同步的剩餘時間；倒數中老師可以延長時限；
歸零時由伺服器自動結束活動，效果與老師按「結束」相同，之後的提交一律拒收（E4-2）。老師仍可以提前結束。

**Why this priority**: 老師不用一直盯著時間；全班看到同一個倒數，也比較公平。

**Independent Test**: 設定 1 分鐘時限開始搶答，確認老師、學生、大螢幕頁面顯示的剩餘時間一致；歸零後所有頁面在 1 秒內切換到「已結束」，
之後送出的答案被拒收。

**Acceptance Scenarios**:

1. **Given** 活動在「準備中」，**When** 老師按「開始」，**Then** 確認對話框中可以選「不限時」或設定時限（30 秒～60 分鐘，
   以 30 秒為單位），預設為不限時。
2. **Given** 老師設定 1 分鐘並開始，**When** 查看老師、學生、大螢幕頁面，**Then** 都顯示剩餘時間，彼此相差不超過 1 秒。
3. **Given** 倒數歸零，**When** 伺服器到達結束時間點，**Then** 活動
…（以下省略 5564 字元）
```

### 執行指令：Merge main into the 006 branch　2026-11-29 19:32:47

```bash
git merge -q --no-edit origin/main -m "Merge main（001～005 已依共同需求基準 v0.7 完成）進 006" 2>&1 | tail -5; git status --short | head; git log --oneline -2; ls specs/ docs/ai-logs/
```

結果：
```
991d3c3 Merge main（001～005 已依共同需求基準 v0.7 完成）進 006
6d4373e Merge pull request #10 from Hanwen-Tao/004-results-export
docs/ai-logs/:
000
001
002
003
004
005
006
README.md

specs/:
001-guided-notes-import
002-activity-session
003-buzzing
004-results-export
005-fair-ranking
006-judging-timer
```

### 執行指令：List server and shared module sizes　2026-11-29 19:32:51

```bash
wc -l server/src/buzzing/*.ts server/src/fairness/*.ts server/src/results/*.ts server/src/activities/*.ts server/src/realtime/*.ts shared/src/*.ts shared/src/api/*.ts | sort -n | tail -45
```

結果：
```
    11 server/src/results/messages.ts
    13 server/src/realtime/rooms.ts
    16 shared/src/index.ts
    19 server/src/activities/activity-routes.ts
    19 shared/src/api/teacher-session.ts
    22 server/src/activities/activity-code.ts
    23 server/src/results/results-routes.ts
    24 server/src/activities/phase-rules.ts
    27 server/src/activities/keyed-serial-queue.ts
    27 server/src/activities/student-routes.ts
    28 server/src/activities/activity-repository.ts
    29 server/src/activities/rounds.ts
    30 server/src/fairness/fairness-handlers.ts
    34 server/src/activities/group-rules.ts
    34 shared/src/results.ts
    35 server/src/realtime/presence.ts
    36 shared/src/api/activities.ts
    43 shared/src/taipei-time.ts
    45 server/src/buzzing/buzzing-handlers.ts
    52 shared/src/api/import.ts
    54 server/src/buzzing/messages.ts
    56 server/src/activities/messages.ts
    57 server/src/realtime/socket.ts
    58 server/src/fairness/fairness-service.ts
    58 server/src/realtime/broadcaster.ts
    58 server/src/results/results-csv.ts
    61 shared/src/answers.ts
    72 shared/src/api/errors.ts
    77 shared/src/buzzing.ts
    78 shared/src/cell-ref.ts
    78 shared/src/fairness.ts
    87 shared/src/question-set.ts
    91 server/src/buzzing/answer-views.ts
    99 shared/src/api/export.ts
   108 server/src/results/activity-results.ts
   114 server/src/buzzing/submission-rules.ts
   124 server/src/activities/json-file-activity-repository.ts
   129 server/src/activities/snapshots.ts
   131 shared/src/guided-notes.ts
   166 server/src/buzzing/buzzing-service.ts
   212 server/src/realtime/activity-channel.ts
   245 shared/src/activity.ts
   245 shared/src/realtime.ts
   295 server/src/activities/activity-service.ts
  3338 total
```

### 執行指令：Read shared buzzing, fairness and results types　2026-11-29 19:32:52

```bash
cat shared/src/buzzing.ts shared/src/fairness.ts shared/src/results.ts
```

結果：
```
import { z } from 'zod';
import { GroupIdSchema } from './activity';
import { ParticipantIdSchema } from './realtime';

/**
 * 003 的提交與事件紀錄（data-model「SubmissionEvent」「事件紀錄」、contracts/realtime.md）。
 * 事件紀錄的每一行都是一筆 `ActivityEvent`；006 會以新的 `kind` 加入判錯事件，與提交共用序號（D11）。
 */

/** 提交編號：分頁按「送出」時產生，網路重送時沿用（research R-05）。 */
export const SubmissionIdSchema = z.string().regex(/^[0-9a-f]{32}$/, '提交編號格式不正確');

/** 每個答案最多 1,000 個 UTF-16 字元：200 字上限的 5 倍，只用來擋住異常的大量資料（research R-02）。 */
export const RAW_ANSWER_MAX_UTF16 = 1000;
/** 題組最多的小題數；只用來擋住異常的資料。 */
export const MAX_ANSWERS_PER_SUBMISSION = 50;

const RawAnswerSchema = z.string().max(RAW_ANSWER_MAX_UTF16);

/** 一個小題的答案：送出時的原文與正規化後的值（FR-016、FR-023）。 */
export const SubmittedAnswerSchema = z.strictObject({ raw: RawAnswerSchema, normalized: z.string() });
export type SubmittedAnswer = z.infer<typeof SubmittedAnswerSchema>;

/** 拒收原因，判斷順序由上往下（research R-02、data-model「SubmissionOutcome」）。 */
export const RejectReasonSchema = z.enum([
  'SUBMISSION_NOT_OPEN',
  'SUBMISSION_CLOSED',
  'QUESTION_NOT_IN_ROUND',
  'ALREADY_SUBMITTED',
  'ANSWER_COUNT_MISMATCH',
  'ANSWER_EMPTY',
  'GROUP_INCOMPLETE',
  'ANSWER_TOO_LONG',
]);
export type RejectReason = z.infer<typeof RejectReasonSchema>;

export const SubmissionOutcomeSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('accepted') }),
  z.strictObject({ kind: z.literal('rejected'), reason: RejectReasonSchema }),
]);
export type SubmissionOutcome = z.infer<typeof SubmissionOutcomeSchema>;

/** 某組對某題的一次送出（事件紀錄的一行）。被拒收的也有序號（FR-012、FR-016）。 */
export const SubmissionEventSchema = z.strictObject({
  kind: z.literal('submission'),
  /** 活動內的序號，從 1 開始、連續、不重複；先後只看它（FR-012）。 */
  seq: z.number().int().positive(),
  /** 伺服器收到時間，只用於顯示與匯出（research R-03）。 */
  receivedAt: z.iso.datetime(),
  submissionId: SubmissionIdSchema,
  /** 取自連線的加入資料，不由送出的內容指定。 */
  groupId: GroupIdSchema,
  /** 送出的頁面（002 的分頁代碼）。 */
  participantId: ParticipantIdSchema,
  questionNumber: z.number().int().positive(),
  answers: z.array(SubmittedAnswerSchema).min(1).max(MAX_ANSWERS_PER_SUBMISSION),
  outcome: SubmissionOutcomeSchema,
});
export type SubmissionEvent = z.infer<typeof SubmissionEventSchema>;

/** 事件紀錄的一行；目前只有提交（006 加入判錯事件）。 */
export const ActivityEventSchema = z.discriminatedUnion('kind', [SubmissionEventSchema]);
export type ActivityEvent = z.infer<typeof ActivityEventSchema>;

// ── 用戶端 → 伺服器的事件內容 ───────────────────────────────────────────

/** `student:submit`：組別與活動取自連線，內容裡沒有（contracts/realtime.md）。 */
export const SubmitAnswerRequestSchema = z.object({
  questionNumber: z.number().int().positive(),
  answers: z.array(RawAnswerSchema).min(1).max(MAX_ANSWERS_PER_SUBMISSION),
  submissionId: SubmissionIdSchema,
});
export type SubmitAnswerRequest = z.infer<typeof SubmitAnswerRequestSchema>;

/** `teacher:set-question-text`：老師的「顯示題目敘述」開關（FR-002、D8）。 */
export const SetQuestionTextRequestSchema = z.object({ activityId: z.string().min(1).max(64), show: z.boolean() });
ex
…（以下省略 4545 字元）
```

### 執行指令：Read results computation and buzzing service　2026-11-29 19:32:53

```bash
cat server/src/results/activity-results.ts && sed -n 1,166p server/src/buzzing/buzzing-service.ts
```

結果：
```
import {
  type Activity,
  type PublicQuestionResult,
  type Question,
  type SubmissionEvent,
  type SubmittedCount,
  describeNoWinnerReason,
  describeRankingNote,
} from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { currentRound, roundQuestions } from '../activities/rounds';
import { rankingRuleFor } from '../buzzing/ranking';

/**
 * 004 的活動結果（research R-01、R-02，純函式）。結果不保存（FR-003）：每次需要時以活動選定的排名規則根據事件紀錄重算，
 * 所以結果頁、學生與大螢幕、CSV、寫回計畫看到的成功組一定相同。
 *
 * 可見性規則：學生頁與大螢幕的結果只經過 `publicResults` 產生，非成功組只有組別代碼與原始順位、沒有答案（R8、FR-002、FR-022）；
 * 結束前是 `null`，不透露順位與成敗（R9）。
 */

/** 某題某組被接受的提交與排名結果，附上提交內容與說明句子（CSV、寫回計畫使用）。 */
export interface ResultEntry {
  groupId: string;
  groupName: string;
  position: number;
  finalPosition: number | null;
  success: boolean;
  /** 005 的說明句子；沒有時為 `null`。 */
  note: string | null;
  /** 正規化後的答案，依小題順序。 */
  answers: string[];
  submittedAt: string;
}

export interface QuestionResult {
  question: Question;
  /** 依原始順位。 */
  entries: ResultEntry[];
  winner: ResultEntry | null;
  /** 有提交但沒有成功組時的原因（005 的句子）；其他情況為 `null`。 */
  noWinnerNote: string | null;
}

/** 依回合題目順序每題一筆（不論活動是否已結束；呼叫端自己決定何時可以公開）。 */
export function questionResults(state: ActivityState): QuestionResult[] {
  const { activity, events } = state;
  const submissions = new Map(events.flatMap((event) => (event.kind === 'submission' ? [[event.seq, event] as const] : [])));
  const names = new Map(activity.groups.map((group) => [group.id, group.name]));
  const groupName = (groupId: string) => names.get(groupId);
  const questions = new Map(roundQuestions(activity).map((question) => [question.number, question]));
  const rankings = rankingRuleFor(activity).rank({ events, questionNumbers: currentRound(activity).questionNumbers, groups: activity.groups });

  return rankings.map((ranking) => {
    const question = questions.get(ranking.questionNumber);
    if (question === undefined) throw new Error(`活動 ${activity.id} 沒有第 ${ranking.questionNumber} 題`);
    const entries = ranking.entries.map((entry): ResultEntry => {
      const event: SubmissionEvent | undefined = submissions.get(entry.seq);
      if (event === undefined) throw new Error(`找不到序號 ${entry.seq} 的提交`);
      return {
        groupId: entry.groupId,
        groupName: names.get(entry.groupId) ?? entry.groupId,
        position: entry.position,
        finalPosition: entry.finalPosition,
        success: entry.success,
        note: entry.note === null ? null : describeRankingNote(entry.note, groupName),
        answers: event.answers.map((answer) => answer.normalized),
        submittedAt: event.receivedAt,
      };
    });
    return {
      question,
      entries,
      winner: entries.find((entry) => entry.success) ?? null,
      noWinnerNote: ranking.noWinnerReason === null ? null : describeNoWinnerReason(ranking.noWinnerReason, groupName),
    };
  });
}

/** 學生頁與大螢幕的結果：只有「已結束」時是陣列，非成功組沒有答案（FR-002、FR-022）。 */
export function publicResults(state: Acti
…（以下省略 8271 字元）
```

### 執行指令：Read ranking rule implementations　2026-11-29 19:32:56

```bash
ls server/src/buzzing/ && cat server/src/buzzing/ranking.ts 2>/dev/null | head -150; ls server/src/fairness; sed -n 1,200p server/src/fairness/*rank*.ts 2>/dev/null | head -150
```

結果：
```
answer-views.ts
buzzing-handlers.ts
buzzing-service.ts
messages.ts
ranking
submission-rules.ts
fairness-handlers.ts
fairness-service.ts
messages.ts
```

### 執行指令：Read ranking module files　2026-11-29 19:32:58

```bash
ls server/src/buzzing/ranking && cat server/src/buzzing/ranking/*.ts
```

結果：
```
cap-rule.ts
index.ts
ranking-rule.ts
speed-rule.ts
import { type RankingNote, type SubmissionEvent, capFor } from '@buzzer/shared';
import type { QuestionRanking, RankingInput, RankingRule } from './ranking-rule';

/** 逐筆處理時每一筆提交的結果。 */
interface Decision {
  skipped: boolean;
  success: boolean;
  note: RankingNote | null;
}

/**
 * 均分上限規則（005 FR-005～FR-008、D7、research R-03）：每組最多成功 ⌈題數 ÷ 組數⌉ 題。
 *
 * 被接受的提交依伺服器序號由小到大逐筆處理，**跨所有題目**，不是逐題處理（spec US2 情境 6）：
 * - 送出的組已達上限 → 這一筆跳過（保留原始順位、沒有最終順位）；
 * - 否則該題還沒有成功組 → 這一筆成功，該組的成功題數加 1（題組也只加 1）；排在它前面的提交一定都已跳過，說明為遞補；
 * - 否則 → 不成功，照常有最終順位。
 *
 * 「已達上限」看的是處理到這一筆時該組已經成功的題數：組別達到上限之後的每一筆都跳過，不論該題是否已有成功組
 * （spec Clarifications）。每一筆的結果只依賴序號比它小的提交，所以搶答中後來的提交不會改變已經算出的成功組。
 * 純函式：不讀時間、不修改輸入；判定結果不保存，每次需要時重算（FR-014）。
 */
export const capRule: RankingRule = {
  id: 'cap',
  rank({ events, questionNumbers, groups }: RankingInput): QuestionRanking[] {
    // 題數是本回合的題數（沒有人作答的題目也算），組數是活動的組數（R-06）。
    const cap = capFor(questionNumbers.length, groups.length);
    const inRound = new Set(questionNumbers);
    const accepted = events
      .filter((event): event is SubmissionEvent => event.kind === 'submission' && event.outcome.kind === 'accepted' && inRound.has(event.questionNumber))
      .toSorted((a, b) => a.seq - b.seq);

    const wins = new Map<string, number>();
    const winners = new Map<number, SubmissionEvent>();
    /** 每題已處理的提交（依序號），用來產生遞補說明。 */
    const processed = new Map<number, SubmissionEvent[]>();
    const decisions = new Map<number, Decision>();

    for (const event of accepted) {
      const earlier = processed.get(event.questionNumber) ?? [];
      processed.set(event.questionNumber, [...earlier, event]);
      if ((wins.get(event.groupId) ?? 0) >= cap) {
        decisions.set(event.seq, { skipped: true, success: false, note: { kind: 'skipped', groupId: event.groupId, cap } });
      } else if (!winners.has(event.questionNumber)) {
        winners.set(event.questionNumber, event);
        wins.set(event.groupId, (wins.get(event.groupId) ?? 0) + 1);
        // 該題還沒有成功組，表示前面的提交都被跳過了。
        const note: RankingNote | null = earlier.length === 0 ? null : { kind: 'substitute', skippedGroupIds: earlier.map((item) => item.groupId) };
        decisions.set(event.seq, { skipped: false, success: true, note });
      } else {
        decisions.set(event.seq, { skipped: false, success: false, note: null });
      }
    }

    return questionNumbers.map((questionNumber) => {
      const submitted = processed.get(questionNumber) ?? [];
      let finalPosition = 0;
      const entries = submitted.map((event, index) => {
        const decision = decisions.get(event.seq)!;
        if (!decision.skipped) finalPosition += 1;
        return {
          groupId: event.groupId,
          seq: event.seq,
          position: index + 1,
          finalPosition: decision.skipped ? null : finalPosition,
          success: decision.success,
          note: decision.note,
        };
      });
      const winner = winners.get(q
…（以下省略 3567 字元）
```

### 執行指令：Read the shared activity schema　2026-11-29 19:34:08

```bash
sed -n 1,245p shared/src/activity.ts
```

結果：
```
import { z } from 'zod';
import { RANKING_RULE_LABELS, RankingRuleIdSchema } from './fairness';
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
  order: z.number().int().min(1).max(GROUP_COUNT_MAX),
  name: GroupNameSchema,
});
export type Group = z.infer<typeof GroupSchema>;

/** 回合（D11 擴充點）：本次只有一個回合，依題目集順序包含全部題號（FR-008）。 */
export const RoundSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().positive(),
  questionNumbers: z.array(z.number().int().positive()).min(1),
});
export type Round = z.infer<typeof RoundSchema>;

/** 由誰發出階段切換：002 只有老師頁面；006 會加入 `{ kind: 'system', reason: 'timer' }`。 */
export const TransitionBySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('teacher'), teacherSessionId: z.uuid() }),
]);
export type TransitionBy = z.infer<typeof TransitionBySchema>;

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

/** 排名規則的一次更改（005 data-model「RankingRuleChange」）：只能在「準備中」，建立活動時的選擇不寫紀錄。 */
export const RankingRuleChangeSchema = z.object({
  from: RankingRuleIdSchema,
  to: RankingRuleIdSchema,
  /** 伺服器時間。 */
  at: z.iso.datetime(),
  by: Trans
…（以下省略 6580 字元）
```

### 執行指令：Read the realtime schema (first part)　2026-11-29 19:34:10

```bash
sed -n 1,175p shared/src/realtime.ts
```

結果：
```
import { z } from 'zod';
import { ActivityCodeSchema, GroupIdSchema, PhaseSchema, PhaseTransitionSchema } from './activity';
import { ApiErrorCodeSchema } from './api/errors';
import type { SetQuestionTextRequest, SubmitAnswerRequest } from './buzzing';
import { RankingRuleIdSchema, type SetRankingRuleRequest } from './fairness';
import { QuestionTypeSchema } from './guided-notes';
import { PublicQuestionResultSchema, SubmittedCountSchema } from './results';

/**
 * Socket.IO 事件型別，伺服器與各種畫面共用（001 research R-05、002 contracts/realtime.md）。
 * 用戶端送來的內容一律以這裡的 schema 驗證；學生版與大螢幕版快照用 strict schema，多出欄位就失敗（002 research R-05）。
 * 003～006 在快照加入作答、規則、結果、倒數時，修改這裡的 schema。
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

export const StudentLeaveRequestSchema = z.object({});
export type StudentLeaveRequest = z.infer<typeof StudentLeaveRequestSchema>;

export const ScreenWatchRequestSchema = z.object({ code: CodeInputSchema });
export type ScreenWatchRequest = z.infer<typeof ScreenWatchRequestSchema>;

// ── 回覆（ack）────────────────────────────────────────────────────────

/** 失敗的回覆，格式和 HTTP 的錯誤相同（約定 1）。 */
export const AckFailureSchema = z.object({
  ok: z.literal(false),
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string().min(1),
    hint: z.string().optional(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});
export type AckFailure = z.infer<typeof AckFailureSchema>;

export type Ack<T extends object> = ({ ok: true } & T) | AckFailure;
export type AckCallback<T extends object> = (response: Ack<T>) => void;

// ── 狀態快照（002 data-model「狀態快照」）──────────────────────────────

export const GroupViewSchema = z.strictObject({ id: GroupIdSchema, order: z.number().int().positive(), name: z.string() });
export type GroupView = z.infer<typeof GroupViewSchema>;

const roundQuestionShape = {
  number: z.number().int().positive(),
  type: QuestionTypeSchema,
  subQuestionCount: z.number().int().positive(),
  /** 小題標籤（例如「（1）」），依小題順序，沒有標籤時為 `null`；學生頁的輸入框需要（003 data-model）。 */
  subQuestionLabels: z.array(z.string().nullable()),
};

const 
…（以下省略 4130 字元）
```

### 執行指令：Read the rest of realtime schema and snapshots　2026-11-29 19:34:10

```bash
sed -n 195,245p shared/src/realtime.ts; cat server/src/activities/snapshots.ts
```

結果：
```
 * 大螢幕版：公開資訊、每題已送出的組數，以及結束後的結果（FR-028；004 FR-021、FR-022）。
 * 結束前不含任何答案與組別的作答狀態，只有組數。
 */
export const ScreenSnapshotSchema = z.strictObject({
  ...publicShape,
  /** 004：每題被接受的提交數，依回合題目順序（E4-3）。 */
  submittedCounts: z.array(SubmittedCountSchema),
  /** 004：只有「已結束」時是陣列；內容與學生版相同。 */
  results: z.array(PublicQuestionResultSchema).nullable(),
});
export type ScreenSnapshot = z.infer<typeof ScreenSnapshotSchema>;

/** 學生身分，保存在分頁的 sessionStorage（FR-013、002 research R-02）。 */
export const StudentIdentitySchema = z.object({
  code: ActivityCodeSchema,
  activityId: z.string().min(1),
  groupId: GroupIdSchema,
  participantId: ParticipantIdSchema,
});
export type StudentIdentity = z.infer<typeof StudentIdentitySchema>;

// ── 事件介面 ──────────────────────────────────────────────────────────

export interface StudentJoinResult {
  activityId: string;
  group: { id: string; name: string };
  snapshot: StudentSnapshot;
}

/** 畫面送給伺服器的事件；每個事件都要附回覆函式，沒有回覆函式的事件會被忽略。 */
export interface ClientToServerEvents {
  'teacher:watch': (request: TeacherWatchRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
  'teacher:change-phase': (request: ChangePhaseRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
  'student:join': (request: StudentJoinRequest, ack: AckCallback<StudentJoinResult>) => void;
  'student:leave': (request: StudentLeaveRequest, ack: AckCallback<Record<never, never>>) => void;
  'screen:watch': (request: ScreenWatchRequest, ack: AckCallback<{ snapshot: ScreenSnapshot }>) => void;
  /** 003：學生送出答案；組別與活動取自連線（contracts/realtime.md）。 */
  'student:submit': (request: SubmitAnswerRequest, ack: AckCallback<{ answer: MyAnswer }>) => void;
  /** 003：老師的「顯示題目敘述」開關。 */
  'teacher:set-question-text': (request: SetQuestionTextRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
  /** 005：老師在「準備中」更改排名規則（contracts/realtime.md）。 */
  'teacher:set-ranking-rule': (request: SetRankingRuleRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
}

/** 伺服器送給畫面的事件，依角色分成不同名稱，只送到各自的房間（002 research R-03）。 */
export interface ServerToClientEvents {
  'teacher:snapshot': (snapshot: TeacherSnapshot) => void;
  'student:snapshot': (snapshot: StudentSnapshot) => void;
  'screen:snapshot': (snapshot: ScreenSnapshot) => void;
  'teacher:presence': (presence: Presence) => void;
}
import {
  type Activity,
  type Presence,
  type RankingRuleView,
  type ScreenSnapshot,
  type StudentSnapshot,
  type TeacherSnapshot,
  capFor,
  currentShowQuestionText,
} from '@buzzer/shared';
import { myAnswers, questionDescription, questionTexts, teacherAnswers } from '../buzzing/answer-views';
import { acceptedSubmissionCount, publicResults, submittedCounts } from '../results/activity-results';
import type { ActivityState } from './activity-service';
import { currentRound, roundQuestions, subQuestionLabels } from './rounds';

/**
 * 狀態快照（002 data-model「狀態快照」）：純函式，依角色只放該角色可以看到的資料。
 * 003 起輸入是活動加上事件紀錄（`ActivityState`），版本號依角色計算（003 research R-08）；
 *
…（以下省略 4455 字元）
```

### 執行指令：Read the activity service　2026-11-29 19:34:14

```bash
sed -n 1,295p server/src/activities/activity-service.ts
```

結果：
```
import {
  ACTIVITY_SCHEMA_VERSION,
  type Activity,
  type ActivityEvent,
  ActivityEventSchema,
  ActivityNameSchema,
  ActivitySchema,
  type ActivitySummary,
  type CreateActivityRequest,
  type Phase,
} from '@buzzer/shared';
import type { z } from 'zod';
import { ApiError } from '../http/api-error';
import { IMPORT_MESSAGES } from '../import/messages';
import type { Logger } from '../logger';
import type { QuestionSetRepository } from '../question-sets/question-set-repository';
import type { RandomInt } from '../random';
import type { ActivityBroadcast, BroadcastAudience, BroadcastResult } from '../realtime/broadcaster';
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

/** 記憶體中一個活動的狀態：活動與它的事件紀錄（003 data-model「記憶體中的活動狀態」）。 */
export interface ActivityState {
  readonly activity: Activity;
  /** 依序號排列，只會在最後附加。 */
  readonly events: readonly ActivityEvent[];
}

/**
 * `transact` 的 `decide` 要做的改變（003 research R-01）。一次只會有 `activity` 或 `event` 其中一個：
 * 每個操作只寫一個檔案（research R-04）。
 */
export interface ActivityChange {
  /** 新版本的活動，以 `ActivitySchema` 驗證後保存活動檔。 */
  activity?: Activity;
  /** 要附加的一筆事件，驗證後附加到事件紀錄。 */
  event?: ActivityEvent;
  /** 保存後的廣播對象；`null` 時不廣播。 */
  broadcast: BroadcastAudience | null;
}

export interface Decision<R> {
  /** `null`：什麼都不寫、不廣播。 */
  change: ActivityChange | null;
  result: R;
}

export interface TransactOutcome<R> {
  result: R;
  /** 處理完之後的狀態。 */
  state: ActivityState;
  /** 廣播器回傳的老師版快照；沒有廣播時為 `null`。 */
  broadcast: BroadcastResult | null;
}

/** 本次只有一個回合（D1、D11）。 */
const FIRST_ROUND_ID = 'r1';

/**
 * 活動的建立、查詢與狀態（002 plan）。啟動時讀回全部活動與事件紀錄放在記憶體（R-08），之後的查詢都不讀檔；
 * 修改一律「先保存再更新記憶體」，保存失敗時記憶體不變。003～006 透過 `transact()` 修改活動。
 */
export class ActivityService {
  readonly #deps: ActivityServiceDeps;
  readonly #states = new Map<string, ActivityState>();
  readonly #idByCode = new Map<string, string>();
  /** 已產生、還在保存中的代碼，避免兩個同時建立的活動拿到同一個代碼。 */
  readonly #reservedCodes = new Set<string>();
  /** 同一個活動的修改依序執行（R-06）。 */
  readonly #queue = new KeyedSerialQueue();

  constructor(deps: ActivityServiceDeps) {
    this.#deps = deps;
  }

  /** 讀回保存的全部活動與事件紀錄；開始接受連線前呼叫（R-08、003 research R-11）。 */
  async load(): Promise<ActivityLoadReport> {
    const { activiti
…（以下省略 8018 字元）
```

### 執行指令：Read the fairness handler pattern and broadcaster　2026-11-29 19:34:18

```bash
cat server/src/fairness/fairness-handlers.ts server/src/fairness/fairness-service.ts && grep -n "change-phase\|registerFairness\|registerBuzzing\|requireTeacher\|function \|handleTeacher" server/src/realtime/activity-channel.ts server/src/realtime/socket.ts | head -30 && cat server/src/realtime/broadcaster.ts | sed -n 1,58p
```

結果：
```
import { SetRankingRuleRequestSchema } from '@buzzer/shared';
import { ApiError } from '../http/api-error';
import type { ActivityHandlers } from '../realtime/activity-channel';
import { TEACHER_AUTH_MESSAGES } from '../teacher-auth/messages';
import { authRequiredError } from '../teacher-auth/teacher-auth-middleware';
import type { FairnessService } from './fairness-service';

export interface FairnessHandlerDeps {
  fairness: FairnessService;
}

/** 005 的即時事件（contracts/realtime.md「用戶端 → 伺服器」）：`teacher:set-ranking-rule`。 */
export function createFairnessHandlers(deps: FairnessHandlerDeps): ActivityHandlers {
  const { fairness } = deps;
  return {
    'teacher:set-ranking-rule': {
      schema: SetRankingRuleRequestSchema,
      handle: async (socket, { activityId, rule }) => {
        // 角色檢查同 002 的 teacher:change-phase 與 003 的 teacher:set-question-text。
        const role = socket.data.membership?.role;
        if (role === 'student' || role === 'screen') {
          throw new ApiError('NOT_TEACHER', TEACHER_AUTH_MESSAGES.notTeacher.message, { hint: TEACHER_AUTH_MESSAGES.notTeacher.hint });
        }
        const teacher = socket.data.teacher;
        if (teacher === null) throw authRequiredError();
        return { snapshot: await fairness.setRankingRule(activityId, rule, teacher) };
      },
    },
  };
}
import type { Activity, RankingRuleId, TeacherSnapshot } from '@buzzer/shared';
import type { ActivityService, Decision } from '../activities/activity-service';
import { toTeacherSnapshot } from '../activities/snapshots';
import { ApiError } from '../http/api-error';
import type { Logger } from '../logger';
import type { PresenceTracker } from '../realtime/presence';
import type { TeacherSession } from '../teacher-auth/teacher-auth';
import { FAIRNESS_MESSAGES } from './messages';

export interface FairnessServiceDeps {
  activities: ActivityService;
  presence: PresenceTracker;
  clock: () => Date;
  logger: Logger;
}

/**
 * 排名規則的更改（005 research R-02、contracts/realtime.md `teacher:set-ranking-rule`）。
 * 保存、記憶體與廣播交給 `ActivityService.transact`，所以和「開始」在同一個依序佇列內處理：
 * 先處理「開始」，更改就被拒絕；先處理更改，活動就以新規則開始。
 */
export class FairnessService {
  readonly #deps: FairnessServiceDeps;

  constructor(deps: FairnessServiceDeps) {
    this.#deps = deps;
  }

  /**
   * 只在「準備中」可以更改（FR-002）；與目前相同時不寫紀錄、不廣播，回覆目前的老師版快照；
   * 否則加入一筆更改紀錄並廣播給所有人（學生與大螢幕也顯示規則，FR-003）。
   */
  async setRankingRule(activityId: string, rule: RankingRuleId, teacher: TeacherSession): Promise<TeacherSnapshot> {
    const outcome = await this.#deps.activities.transact(activityId, ({ activity }): Decision<RankingRuleId> => {
      if (activity.phase !== 'preparing') {
        const text = FAIRNESS_MESSAGES.rankingRuleLocked;
        throw new ApiError('RANKING_RULE_LOCKED', text.message, { hint: text.hint });
      }
      if (activity.rankingRule === rule) return { change: null, result: activity.rankingRule };
      const next: Activity = {
        ...activity,
        revision: activity.re
…（以下省略 3876 字元）
```

### 執行指令：Read change-phase handler, server wiring, phase and submission rules　2026-11-29 19:34:20

```bash
sed -n 140,212p server/src/realtime/activity-channel.ts; sed -n 1,80p server/src/server.ts | grep -n "Handlers\|new \|load\|listen" ; cat server/src/activities/phase-rules.ts | sed -n 1,24p; cat server/src/buzzing/submission-rules.ts | sed -n 1,60p
```

結果：
```
  return {
    handlers: {
      'teacher:watch': {
        schema: TeacherWatchRequestSchema,
        handle: (socket, { activityId }) => {
          if (socket.data.teacher === null) throw authRequiredError();
          const state = findActivity(activityId);
          const { activity } = state;
          leaveCurrent(socket);
          void socket.join(teacherRoom(activity.id));
          socket.data.membership = { role: 'teacher', activityId: activity.id };
          // 回覆送出之後再送一次線上人數（contracts/realtime.md）；setImmediate 會排在回覆之後。
          setImmediate(() => socket.emit('teacher:presence', presence.countsFor(activity)));
          return { snapshot: toTeacherSnapshot(state, presence.countsFor(activity), clock()) };
        },
      },
      'teacher:change-phase': {
        schema: ChangePhaseRequestSchema,
        handle: async (socket, { activityId, to }) => {
          // 已經以學生或大螢幕身分加入的連線不能切換（SC-004）；還沒有角色的連線要先有老師憑證。
          const role = socket.data.membership?.role;
          if (role === 'student' || role === 'screen') {
            throw new ApiError('NOT_TEACHER', TEACHER_AUTH_MESSAGES.notTeacher.message, { hint: TEACHER_AUTH_MESSAGES.notTeacher.hint });
          }
          const teacher = socket.data.teacher;
          if (teacher === null) throw authRequiredError();
          const result = await activities.changePhase(activityId, to, teacher);
          return { snapshot: result.teacher };
        },
      },
      'student:join': {
        schema: StudentJoinRequestSchema,
        handle: (socket, { code, groupId, participantId }) => {
          const state = findByCode(code);
          const { activity } = state;
          const group = activity.groups.find((candidate) => candidate.id === groupId);
          if (group === undefined) {
            throw new ApiError('GROUP_NOT_FOUND', ACTIVITY_MESSAGES.groupNotFound.message, { hint: ACTIVITY_MESSAGES.groupNotFound.hint });
          }
          leaveCurrent(socket);
          void socket.join(groupRoom(activity.id, group.id));
          socket.data.membership = { role: 'student', activityId: activity.id, groupId: group.id, participantId };
          presence.join(activity.id, group.id, socket.id);
          sendPresence(socket, activity);
          return {
            activityId: activity.id,
            group: { id: group.id, name: group.name },
            snapshot: toStudentSnapshot(state, group.id, clock()),
          };
        },
      },
      'student:leave': {
        schema: StudentLeaveRequestSchema,
        handle: (socket) => {
          if (socket.data.membership?.role === 'student') leaveCurrent(socket);
          return {};
        },
      },
      'screen:watch': {
        schema: ScreenWatchRequestSchema,
        handle: (socket, { code }) => {
          const state = findByCode(code);
          const { activity } = state;
          leaveCurrent(socket);
          void socket.join(screenRoom(activity.id));
          socket.data.membership = { role: 'screen',
…（以下省略 4183 字元）
```

### 執行指令：List web file sizes and read PhaseControls　2026-11-29 19:34:25

```bash
wc -l web/src/pages/teacher/*.tsx web/src/pages/student/*.tsx web/src/pages/screen/*.tsx web/src/components/*.tsx web/src/realtime/*.ts | sort -n | tail -30; cat web/src/pages/teacher/PhaseControls.tsx
```

結果：
```
    21 web/src/pages/teacher/TeacherHomePage.tsx
    27 web/src/components/ErrorMessage.tsx
    31 web/src/pages/student/GroupPicker.tsx
    36 web/src/pages/student/AnswerSheet.tsx
    42 web/src/pages/teacher/RankingRuleOptions.tsx
    42 web/src/realtime/socket.ts
    50 web/src/pages/student/JoinForm.tsx
    52 web/src/pages/teacher/QuestionTextToggle.tsx
    55 web/src/pages/teacher/RankingRuleControl.tsx
    62 web/src/components/ConfirmDialog.tsx
    62 web/src/components/Layout.tsx
    67 web/src/components/PublicResultList.tsx
    73 web/src/pages/screen/ScreenEntryPage.tsx
    74 web/src/pages/teacher/ActivitiesPage.tsx
    82 web/src/pages/student/StudentPhaseView.tsx
    85 web/src/pages/teacher/ResultsPanel.tsx
    88 web/src/pages/teacher/PhaseControls.tsx
    89 web/src/pages/teacher/QuestionSetsPage.tsx
    95 web/src/pages/student/StudentPage.tsx
   109 web/src/pages/teacher/AnswerMatrix.tsx
   119 web/src/pages/teacher/TeacherGate.tsx
   121 web/src/pages/screen/ScreenPage.tsx
   124 web/src/realtime/useActivityChannel.ts
   155 web/src/pages/teacher/ActivityControlPage.tsx
   186 web/src/pages/student/AnswerCard.tsx
   195 web/src/pages/teacher/ImportPreview.tsx
   217 web/src/pages/teacher/ActivityCreatePage.tsx
   218 web/src/pages/teacher/ImportPage.tsx
   284 web/src/pages/teacher/ExportPanel.tsx
  2927 total
import { PHASE_LABELS, type Phase, type TeacherSnapshot, formatTaipeiMinute } from '@buzzer/shared';
import { useState } from 'react';
import { reportTeacherAuthRequired } from '../../api/client';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { PhaseBadge } from '../../components/PhaseBadge';
import { dangerButton, primaryButton } from '../../components/styles';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { ACTIVITY_PAGE_MESSAGES } from './messages';

type Target = 'running' | 'ended';

/** 每個階段的下一個階段；順序固定，已結束之後沒有下一個（FR-020）。 */
const NEXT: Record<Phase, Target | null> = { preparing: 'running', running: 'ended', ended: null };

const bigButton = 'px-8 py-3 text-xl';

/**
 * 階段與切換（FR-020、FR-021）：目前階段、「開始」「結束」兩個按鈕與每次切換的時間。
 * 只有下一個階段的按鈕可以按；按下後先確認，確定才送出 `teacher:change-phase`。成功時新的快照由廣播送來
 * （伺服器先廣播再回覆），這裡只處理失敗與沒有回應。
 */
export function PhaseControls({ snapshot, socket, connected }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const [confirming, setConfirming] = useState<Target | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);

  const next = NEXT[snapshot.phase];
  const ready = connected && socket !== null && !sending;

  async function change(to: Target) {
    setConfirming(null);
    if (socket === null) return;
    setSending(true);
    setError(null);
    try {
      const ack = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:change-phase', { activi
…（以下省略 2146 字元）
```

### 執行指令：Check 006 docs, AI logs and SpecKit scripts　2026-11-29 19:34:32

```bash
ls specs/006-judging-timer/checklists docs/ai-logs/006 docs/ai-logs/004 diagrams | grep -i "006\|004\|md$" | head -30; ls .specify/scripts/bash/ 2>/dev/null; cat .specify/feature.json 2>/dev/null
```

結果：
```
Exit code 1
004-export-class.png
004-export-class.puml
004-export-component.png
004-export-component.puml
004-export-sequence.png
004-export-sequence.puml
006-judge-class.png
006-judge-class.puml
006-judge-component.png
006-judge-component.puml
006-judge-sequence.png
006-judge-sequence.puml
README.md
docs/ai-logs/004:
2026-10-22-claude-specify.md
2026-10-27-claude-clarify.md
2026-11-29-claude-implement.md
2026-11-29-claude-plan-tasks.md
2026-11-29-claude-polish-converge.md
docs/ai-logs/006:
2026-10-22-claude-specify.md
2026-10-27-claude-clarify.md
specs/006-judging-timer/checklists:
requirements.md
```

### 執行指令：Check SpecKit setup and the 004 plan log format　2026-11-29 19:34:34

```bash
ls -a .specify 2>/dev/null | head; ls .claude/skills 2>/dev/null | head; head -60 docs/ai-logs/004/2026-11-29-claude-plan-tasks.md
```

結果：
````
.
..
.gitignore
extensions
extensions.yml
init-options.json
integration.json
integrations
memory
scripts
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
# 004 結果與匯出：/speckit-plan 與 /speckit-tasks（共同需求基準 v0.7）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留 Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
> Gmail 的讀取只留下呼叫，不收錄信件內容；組員姓名與 email 已移除。
>
> 說明：依 v0.7 完成 plan、research、data-model、contracts、quickstart、需求品質檢查清單與 tasks，並更新三張圖表。使用者要求當天（2026-11-29）完成 004。

### 執行指令：　2026-11-29 14:04:57

```bash
cd /home/user/repo && git fetch -q origin && git worktree add -q -B 004-results-export /home/user/w004 origin/004-results-export && cd /home/user/w004 && git log --oneline origin/000-constitution..HEAD | cat; ls specs/004-results-export/ specs/004-results-export/checklists; wc -c specs/004-results-export/spec.md
```

結果：
```
a3825e5 docs(004): 加入 clarify 步驟的 AI 對話紀錄
cb732f3 docs(004): clarify 結果畫面只顯示成功組的答案（FR-002）
ba80bee docs(004): 加入 specify 步驟的 AI 對話紀錄
fd26fab docs(004): 結果與匯出的 spec 與三張設計圖
specs/004-results-export/:
checklists
spec.md

specs/004-results-export/checklists:
requirements.md
23453 specs/004-results-export/spec.md
```

### 工具：Read `/home/user/w004/specs/004-results-export/spec.md`　2026-11-29 14:05:00

### 執行指令：　2026-11-29 14:05:08

```bash
git merge --no-edit origin/005-fair-ranking 2>&1 | grep -E "CONFLICT|Automatic|Merge made" ; git log --oneline -1; find server/src shared/src web/src -type f | sort | sed 's/^/  /' | head -150
```

結果：
```
Merge made by the 'ort' strategy.
b03f051 Merge remote-tracking branch 'origin/005-fair-ranking' into 004-results-export
  server/src/activities/activity-code.ts
  server/src/activities/activity-repository.ts
  server/src/activities/activity-routes.ts
  server/src/activities/activity-service.ts
  server/src/activities/group-rules.ts
  server/src/activities/json-file-activity-repository.ts
  server/src/activities/keyed-serial-queue.ts
  server/src/activities/messages.ts
  server/src/activities/phase-rules.ts
  server/src/activities/rounds.ts
  server/src/activities/snapshots.ts
  server/src/activities/student-routes.ts
  server/src/app.ts
  server/src/buzzing/answer-views.ts
  server/src/buzzing/buzzing-handlers.ts
  server/src/buzzing/buzzing-service.ts
  server/src/buzzing/messages.ts
  server/src/buzzing/ranking/cap-rule.ts
  server/src/buzzing/ranking/index.ts
  server/src/buzzing/ranking/ranking-rule.ts
````

### 執行指令：Review 004 plan document structure　2026-11-29 19:34:37

```bash
ls specs/004-results-export/ specs/004-results-export/contracts; grep -n "^#" specs/004-results-export/plan.md | head -40; wc -l specs/004-results-export/*.md specs/004-results-export/contracts/*.md
```

結果：
```
specs/004-results-export/:
checklists
contracts
data-model.md
diagram-verification.md
plan.md
quickstart.md
research.md
spec.md
tasks.md

specs/004-results-export/contracts:
http-api.md
realtime.md
1:# Implementation Plan: 結果與匯出
15:## Summary
26:## Technical Context
52:## Constitution Check
71:## Project Structure
73:### Documentation (this feature)
91:### Source Code (repository root)
133:## 圖與程式的對照
148:### 本次 plan 對圖表的調整
154:## Complexity Tracking
  133 specs/004-results-export/data-model.md
   41 specs/004-results-export/diagram-verification.md
  156 specs/004-results-export/plan.md
   62 specs/004-results-export/quickstart.md
  110 specs/004-results-export/research.md
  280 specs/004-results-export/spec.md
  120 specs/004-results-export/tasks.md
  110 specs/004-results-export/contracts/http-api.md
   41 specs/004-results-export/contracts/realtime.md
 1053 total
```

### 執行指令：Read the 004 plan header and tasks format　2026-11-29 19:34:39

```bash
sed -n 1,70p specs/004-results-export/plan.md; sed -n 1,40p specs/004-results-export/tasks.md
```

結果：
```
# Implementation Plan: 結果與匯出

**Branch**: `004-results-export` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-results-export/spec.md`

**Note**: 沿用 [001 plan](../001-guided-notes-import/plan.md) 的技術架構與「全專案共用約定」（以下簡稱「約定 N」）、
[002 plan](../002-activity-session/plan.md) 的即時同步、[003 plan](../003-buzzing/plan.md) 的事件紀錄與排名規則介面，
以及 [005 plan](../005-fair-ranking/plan.md) 的說明句子。不新增套件（research R-12）。以 `diagrams/004-export-*.puml` 三張圖作為主要藍圖（憲章原則十）。

> 起草說明：004 是使用者（A）負責的子功能。共同需求基準 v0.7（2026-11-29）把 E4-1、E4-2、E4-4 延期，所以本 plan 不含
> `.xlsx` 下載與判錯。004 直接使用 001～005 的程式，這些分支都還沒合併到 main，所以先把 005 分支（含 001～003，皆已更新到 v0.7）
> 合併進 004 分支；PR #10 的比較基準要改成 005 分支（或在 #11 合併後改成 main）。

## Summary

活動「已結束」後，三種畫面都顯示每題的結果：老師頁沿用 003／005 的「題 × 組」矩陣（全部順位與答案），學生頁與大螢幕的快照
新增 `results`，每題只有成功組的答案、其他組只有組名與原始順位。大螢幕「搶答中」新增每題已送出的組數，任何提交被接受後更新，
不含答案、組名與順位（E4-3）。結果一律由 003 的排名規則根據事件紀錄重算，不另外保存（FR-003）。

老師可以下載結果 CSV（UTF-8 BOM、CRLF、單引號防公式、`+08:00` 送出時間），以及把成功組答案寫回原 Google 試算表：
伺服器重新讀取同一個工作表，先把系統寫過的格子視為原值，再用 001 的解析器重新定位並逐題比對（Q11）；一致時產生「寫回計畫」
（只含作答格），老師看過預覽後確認，伺服器先把第一次匯出前的原值備份到 `data/exports/<活動編號>.json`，再以
`valueInputOption: RAW` 一次寫入（R5、Q12、FR-009）。還原同樣先預覽，列出匯出後被人工修改的格子，確認後全部寫回第一次匯出前的原值。

## Technical Context

**Language/Version**：TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.22 以上（同 001～005）

**Primary Dependencies**：同 005（express 5.3、socket.io 4.8、zod 4、pino 10、`@googleapis/sheets`、`google-auth-library`、
react 19.3、react-router 8、vite 8、tailwindcss 4.3）；不新增套件

**Storage**：匯出備份 `data/exports/<活動編號>.json`（`schemaVersion` 1，先寫暫存檔再改名，約定 4）；寫回計畫與還原計畫只在
伺服器記憶體（10 分鐘有效，用過即刪）；結果不保存，由事件紀錄與排名規則重算

**Testing**：Vitest（單元、整合、元件）；Google 讀取與寫入都以假的用戶端取代（以 T1～T4、T6 的 `.xlsx` 轉成網格當作試算表內容），
真實 Socket.IO 伺服器 + socket.io-client（學生與大螢幕的結果、可見性）；Playwright（結束後的結果畫面、CSV 下載）；全部不連網。
真正的 Google 寫入在 quickstart 情境 D 以人工測試驗證（需要使用者自己的服務帳號）

**Target Platform**：Windows 10/11 本機（CI 為 ubuntu-latest）；最新版 Chrome 或 Edge

**Project Type**：Web 應用程式（npm workspaces：`shared/`、`server/`、`web/`）

**Performance Goals**：結束後 1 秒內三種畫面都顯示結果（SC-006）；100 題以內的匯出從確認到完成 5 秒內（SC-005，一次 `values.batchUpdate`）

**Constraints**：寫入位置只來自 001 記錄的作答格（憲章原則四）；學生與大螢幕的資料不含非成功組的答案（FR-002、FR-022）；
大螢幕搶答中只有已送出組數（FR-021）；匯出前一律重新定位比對，不一致就不寫入任何格子（FR-005）；服務帳號金鑰只在伺服器端（原則五）

**Scale/Scope**：一位老師；每個活動 2～10 組、數十題；新增 6 個老師 HTTP API、7 個錯誤代碼、學生與大螢幕快照各 1～2 個欄位、
老師控制頁的結果與匯出區、學生結果畫面、大螢幕結果畫面

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| 原則 | 本子功能的做法 | 結果 |
|---|---|---|
| 一、需求可追溯 | FR-001～FR-017、FR-021、FR-022 都有基準編號（R4、R5、R8、R9、R10、E2、E3、E4-3、Q7、Q8、Q11～Q13、D12）；FR-018～FR-020 隨 E4-4 延期；2026-11-29 的讀法寫在 spec 的 Clarifications，都來自基準 v0.7 的條文 | 通過 |
| 二、文件先於程式 | spec 先依 v0.7 修訂並提交，plan 對圖表的調整先改 `.puml` 再重新產生 PNG（見「本次 plan 對圖表的調整」） | 通過 |
| 三、伺服器為唯一事實來源 | 結果、可見性、定位比對、寫回計畫、備份與還原全在伺服器；學生與大螢幕的結果由伺服器先去掉非成功組的答案再送出 | 通過 |
| 四、不得以固定位置處理外部資料 | 寫入位置只來自活動保存的題目集作答格；匯出前以 001 的同一個解析器重新定位比對（Q11），不一致就停止 | 通過 |
| 五、機敏資料保護 | 寫入用的 Google 用戶端與 001 共用同一個金鑰檔路徑設定，金鑰不進 repo、不進 lo
…（以下省略 2215 字元）
```

### 進度清單　2026-11-29 19:35:23

```
做 006 判错递补与倒数计时（独立分支，不合并）

✓ 准备分支：006-judging-timer 合并 main，读现有 spec 与 clarify 结果
✱ 规格对齐 v0.7 之后的 003～005（判错影响结果、汇出、均分上限）
○ plan（研究、资料模型、契约、quickstart）
○ tasks
○ implement（伺服器、前端、测试）
○ converge、文件、AI 对话纪录，推上分支
```

### 執行指令：Update the 006 spec and commit　2026-11-29 19:35:45

```bash
python3 - <<'EOF'
p='specs/006-judging-timer/spec.md'
s=open(p,encoding='utf-8').read()
def rep(old,new,count=1):
    global s
    assert s.count(old)==count,(old[:40],s.count(old))
    s=s.replace(old,new)
rep('''> 活動、階段、確認對話框、大螢幕沿用 002（PR #8）；提交、序號、事件紀錄、排名規則沿用 003（PR #9）；結果頁、CSV、匯出沿用 004（PR #10）；
> 均分上限、原始順位、最終順位、說明沿用 005（PR #11）。''','''> 活動、階段、確認對話框、大螢幕沿用 002（PR #8）；提交、序號、事件紀錄、排名規則沿用 003（PR #9）；結果頁、CSV、匯出沿用 004（PR #10）；
> 均分上限、原始順位、最終順位、說明沿用 005（PR #11）。
>
> 範圍說明（2026-11-29）：共同需求基準 v0.7 把 E4-1、E4-2、E4-4 延期，001～005 依 v0.7 完成並合併到 main（PR #6、#8～#11）。
> 使用者在 2026-11-29 決定「今晚做 006，但不合併」：006 在 `006-judging-timer` 分支上依 v0.6 的 E4-1、E4-2 實作，
> 不合併到 main，main 維持 v0.7 的範圍，與 OpenSpec 組一致（兩組比較的基準不變）。E4-4 `.xlsx` 備援不在 006 範圍內。''')
rep('''- Q: 延長的方式？（FR-019） → A（Claude 的讀法）: 老師選擇要延長的時間（以 30 秒為單位、至少 30 秒），結束時間點往後移；
  可以延長多次，但延長後的總時限（開始時間到新的結束時間點）不超過 60 分鐘；不提供縮短（要提早結束就按「結束」）；
  「不限時」的活動不能在搶答中改成有時限。每次延長都與活動一起保存。''','''- Q: 延長的方式？（FR-019） → A（Claude 的讀法）: 老師選擇要延長的時間（以 30 秒為單位、至少 30 秒），結束時間點往後移；
  可以延長多次，但延長後的總時限（開始時間到新的結束時間點）不超過 60 分鐘；不提供縮短（要提早結束就按「結束」）；
  「不限時」的活動不能在搶答中改成有時限。每次延長都與活動一起保存。

### Session 2026-11-29

10/27 的 FR-006 決策卡片沒有得到回答；使用者在 2026-11-29 決定在獨立分支上實作 006，Claude 採用當時建議的選項，請使用者確認。
另外兩題是 001～005 依 v0.7 完成後，006 與它們銜接的方式，基準沒有規定，也是 Claude 的讀法。

- Q: 均分上限下，某組因判錯少了一題成功，其他題目的結果要不要跟著重算？（FR-006） → A（Claude 的讀法，沿用 10/27 卡片的建議）:
  只重新決定被判錯的那一題，其他題目的成功組不變。重新決定時，「已達上限」看的是該組目前在其他題目的成功題數；
  有多題被判錯時依回合的題目順序逐題重新決定。結果仍是「事件紀錄 + 排名規則」的函式，取消判錯後與從來沒有判錯時相同（FR-007）。
- Q: 哪一筆可以判錯？（FR-001） → A: 只能判錯該題「目前的成功組」；判錯後遞補的組也可以再判錯（US1 情境 2）。
- Q: 判錯後 004 的結果與匯出怎麼處理？（FR-005、FR-010） → A: 學生頁與大螢幕的結果、老師頁的結果與矩陣、CSV、寫回計畫都由同一個結果計算產生，
  所以自動使用判錯後的結果；匯出過的活動在最後一次匯出之後有判錯或取消判錯時，匯出區顯示「結果已變更，請重新匯出」。''')
rep('''- **FR-006**（E4-1、D7）：均分上限下，某組因判錯少了一題成功時，其他題目的結果：[NEEDS CLARIFICATION: 只重新決定被判錯的那一題，
  其他題目的成功組不變？還是把判錯的提交排除後，從頭重新計算所有題目（之前因上限被跳過的題目可能改由該組成功）？共同需求基準沒有規定]。''','''- **FR-006**（E4-1、D7）：均分上限下，某組因判錯少了一題成功時，系統 MUST 只重新決定被判錯的那一題，其他題目的成功組不變；
  重新決定時「已達上限」以該組目前在其他題目的成功題數判斷，多題被判錯時依回合的題目順序逐題重新決定（Clarifications 2026-11-29）。''')
rep('''- **FR-014**（E4-2、R3）：伺服器收到時間晚於或等於結束時間點的提交 MUST 拒收，並說明「時間到，搶答已結束」，即使自動結束的切換還沒處理完。''','''- **FR-014**（E4-2、R3）：伺服器收到時間晚於或等於結束時間點的提交 MUST 拒收，並說明「時間到，搶答已結束」，即使自動結束的切換還沒處理完；
  被拒收的提交與 003 的其他拒收一樣寫進事件紀錄（拒收原因 `TIME_UP`）。''')
rep('''- 本 spec 依共同需求基準 v0.5 的 E4-1、E4-2 撰寫；起草時補上的定義與 2026-10-23 的決定已寫進 v0.6（PR #7）；大組會議決策單 2-10 採建議選項 (a)（方案二的額外功能全做），會議若改選要配合修改。''','''- 本 spec 依共同需求基準 v0.5 的 E4-1、E4-2 撰寫；起草時補上的定義與 2026-10-23 的決定已寫進 v0.6（PR #7）。
  v0.7（2026-11-29）把 E4-1、E4-2 延期，所以 006 只在 `006-judging-timer` 分支上實作、不合併到 main（見開頭的範圍說明）；
  若之後要合併，需要先把基準升到新版本並告知 OpenSpec 組。''')
open(p,'w',encoding='utf-8').write(s)
EOF
git add specs/006-judging-timer/spec.md && git commit -q -m "docs(006): 規格對齊已完成的 001～005，FR-006 採只重新決定被判錯的那一題

- 開頭加入範圍說明：v0.7 延期 E4-1、E4-2，006 只在本分支實作、不合併到 main
- Clarifications 2026-11-29：FR-006、可判錯的對象、與 004 結果和匯出的銜接（Claude 的讀法，請使用者確認）
- FR-014 補上拒收原因 TIME_UP

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q
…（以下省略 37 字元）
```

結果：
```
96a0c22 docs(006): 規格對齊已完成的 001～005，FR-006 採只重新決定被判錯的那一題
```

### 執行指令：Read the 006 component diagram　2026-11-29 19:35:47

```bash
cat diagrams/006-judge-component.puml | head -60; wc -l diagrams/006-judge-*.puml
```

結果：
```
@startuml 006-judge-component
skinparam defaultFontName "Microsoft JhengHei"
skinparam componentStyle rectangle
title 006 判錯遞補與倒數計時：組件圖（邏輯組件）

actor "老師" as Teacher

package "老師畫面" {
  [結果頁\n（判錯、取消判錯、重新匯出提醒）] as ResultPage
  [開始確認對話框\n（不限時／30 秒～60 分鐘）] as StartDialog
  [倒數延長\n（以 30 秒為單位）] as ExtendControl
}

package "各頁面（002、004）" #EEF5FF {
  [老師、學生、大螢幕\n倒數與結果] as Views
}

package "伺服器" {
  [判錯服務\n（只限已結束、只限老師）] as JudgeService
  [計時器\n（結束時間點、自動結束）] as Timer
  [時鐘（002）\n伺服器時間] as Clock
  [活動服務與階段規則（002）] as ActivityService
  [提交管線（003）\n晚於結束時間點的拒收] as Pipeline
  [判定器（003）] as Judge
  interface "排名規則（003、005）" as RankingRule
  [事件紀錄（003）\n提交、判錯、取消判錯] as EventLog
  [匯出紀錄（004）] as ExportRecord
  [即時通道與快照（002）] as Channel
}

database "本機資料\n（活動、計時設定、事件紀錄）" as LocalData

Teacher --> ResultPage
Teacher --> StartDialog
Teacher --> ExtendControl

ResultPage --> JudgeService : 判錯、取消判錯
JudgeService --> ActivityService : 是否已結束
JudgeService --> EventLog : 附加判錯紀錄
JudgeService --> Judge : 重新計算該活動結果
Judge --> EventLog : 讀取提交與判錯
Judge --> RankingRule : 排除被判錯的提交後\n依規則找下一個符合資格的組
JudgeService --> ExportRecord : 是否已匯出過
JudgeService --> Channel : 新結果
Channel --> Views

StartDialog --> ActivityService : 開始（時限）
ExtendControl --> ActivityService : 延長（只限搶答中、只限老師）
ActivityService --> Timer : 設定或往後移結束時間點\n（總時限不超過 60 分鐘）
Timer --> Clock
Timer --> ActivityService : 到點自動結束
Pipeline --> Timer : 收到時間是否晚於結束時間點
Timer --> Channel : 結束時間點與伺服器時間
EventLog --> LocalData
Timer --> LocalData

note right of Timer
  剩餘時間 = 結束時間點 − 伺服器目前時間；
  頁面不用自己的時鐘決定（憲章原則三）。
  重新啟動後依原本的結束時間點繼續（D12）。
  71 diagrams/006-judge-class.puml
  62 diagrams/006-judge-component.puml
  58 diagrams/006-judge-sequence.puml
 191 total
```

### Write：`/home/user/w006/specs/006-judging-timer/plan.md`　2026-11-29 19:36:22

```
# Implementation Plan: 判錯遞補與倒數計時

**Branch**: `006-judging-timer` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-judging-timer/spec.md`

**Note**: 沿用 [001 plan](../001-guided-notes-import/plan.md) 的技術架構與「全專案共用約定」（以下簡稱「約定 N」）、
[002 plan](../002-activity-session/plan.md) 的階段切換與即時同步、[003 plan](../003-buzzing/plan.md) 的事件紀錄與排名規則介面、
[004 plan](../004-results-export/plan.md) 的結果計算與匯出、[005 plan](../005-fair-ranking/plan.md) 的均分上限與說明句子。
不新增套件。以 `diagrams/006-judge-*.puml` 三張圖作為主要藍圖（憲章原則十）。

> 起草說明：共同需求基準 v0.7 把 E4-1、E4-2 延期；使用者在 2026-11-29 決定「今晚做 006，但不合併」。
> 本 plan 在 `006-judging-timer` 分支上（已合併 main：001～005 依 v0.7 完成）實作，不開 PR 合併到 main。

## Summary

**判錯遞補（E4-1）**：活動「已結束」後，老師在結果區把某題目前的成功組判錯；伺服器在事件紀錄附加一筆「判錯」事件（與提交共用序號），
結果仍由「事件紀錄 + 排名規則」重算：先照原規則算出每題的順位，再對有判錯的題目依題目順序逐題重新決定成功組
（排除被判錯的組；均分上限下跳過目前在其他題已達上限的組），其他題目不變（FR-006）。取消判錯是另一筆事件，結果回到沒有判錯時的樣子。
所有畫面、CSV、寫回計畫都讀同一個結果計算，所以自動使用判錯後的結果；匯出過的活動在匯出後有判錯時提醒重新匯出。

**倒數計時（E4-2）**：老師按「開始」時在確認對話框選擇「不限時」或 30 秒～60 分鐘的時限；伺服器在活動上保存開始時間、
結束時間點與延長紀錄，並以 `setTimeout` 在結束時間點自動切換到「已結束」（記錄為「時間到」）。提交在收到時間晚於或等於
結束時間點時拒收（`TIME_UP`），即使自動結束還沒處理。三種快照都附上結束時間點與產生快照的伺服器時間，
頁面以兩者計算時間差後倒數，不依賴本機時鐘。重新啟動時，已過結束時間點的活動直接結束，時間記為原本的結束時間點；其餘重新排程。

## Technical Context

**Language/Version**：TypeScript 6.0（strict），Node.js 22.22 以上（同 001～005）

**Primary Dependencies**：同 005（express、socket.io、zod 4、pino、react 19、react-router、vite、tailwindcss）；不新增套件

**Storage**：判錯與取消判錯是事件紀錄 `data/activities/<id>.events.jsonl` 的新事件種類；時限與延長存在活動檔的 `timer` 欄位
（選填，沒有使用倒數的活動不會有這個欄位，所以 002～005 的活動檔不需要升版）

**Testing**：Vitest（單元：判錯後的排名、時限規則、提交的時間檢查、說明句子；整合：真實 Socket.IO 伺服器的判錯、倒數、自動結束、
延長、重新啟動恢復；元件：開始對話框、倒數、判錯按鈕）；時間以可注入的時鐘與 Vitest 假計時器控制；Playwright 一個端對端情境

**Target Platform**：Windows 10/11 本機；最新版 Chrome 或 Edge

**Project Type**：Web 應用程式（npm workspaces：`shared/`、`server/`、`web/`）

**Performance Goals**：判錯、延長、自動結束後 1 秒內所有頁面更新（SC-003、SC-008）；各頁面倒數相差不超過 1 秒（SC-004）

**Constraints**：判錯、自動結束、剩餘時間都以伺服器為準（原則三）；學生與大螢幕仍只看到成功組的答案（004 FR-002）；
判錯不刪除任何提交；002～005 的快照在沒有使用 006 功能時內容完全不變（新欄位都是選填）

**Scale/Scope**：新增 2 個即時事件（`teacher:judge`、`teacher:extend-timer`）、`teacher:change-phase` 多一個選填欄位、
1 種事件、1 種拒收原因、7 個錯誤代碼；老師控制頁的開始對話框、倒數與延長、結果區的判錯按鈕；學生頁與大螢幕的倒數與「判錯」標示

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| 原則 | 本子功能的做法 | 結果 |
|---|---|---|
| 一、需求可追溯 | FR-001～FR-019 都有基準編號（E4-1、E4-2、E2、E3、D7、D11、D12、R3、R5、R11）；2026-11-29 的讀法寫在 spec 的 Clarifications。E4-1、E4-2 在 v0.7 延期，所以本分支不合併 | 通過（範圍例外見下） |
| 二、文件先於程式 | spec 修訂先提交（96a0c22）；plan、tasks 提交後才寫程式 | 通過 |
| 三、伺服器為唯一事實來源 | 判錯檢查、遞補計算、結束時間點、自動結束、提交的時間檢查都在伺服器；頁面只依快照顯示 | 通過 |
| 四、不得以固定位置處理外部資料 | 不新增讀寫外部資料；寫回仍走 004 的重新定位比對 | 通過 |
| 五、機敏資料保護 | 不新增機密；log 只記錄活動、題號、組別與動作，不記錄答案 | 通過 |
| 六、測試優先 | tasks 每個 Phase 先寫測試；判錯排名、時限規則、時間到的拒收都有單元測試，自動結束與重新啟動有整合測試 | 通過 |
| 七、簡單、本機、可擴充 | 判錯以「排名規則的包裝」實作，`rankingRuleFor` 的呼叫端不用改；計時器是單一程序內的 `setTimeout` | 通過 |
| 八、繁體中文與教室友善 | 所有畫面與訊息使用繁體中文；倒數使用投影字級，最後 10 秒改成紅色 | 通過 |
| 九、AI 對話紀錄 | 本次對話匯出到 `docs/ai-logs/006/` | 通過 |
| 
…（以下省略 2712 字元）
```

### Write：`/home/user/w006/specs/006-judging-timer/research.md`　2026-11-29 19:36:48

```
# Research: 判錯遞補與倒數計時

> 每一項是 plan 階段的技術決定：Decision（決定）、Rationale（理由）、Alternatives（考慮過的其他做法）。

## R-01 判錯怎麼進入結果計算

- **Decision**：判錯與取消判錯是事件紀錄的新事件 `kind: 'judgment'`（`action: 'mark-wrong' | 'undo'`），與提交共用序號。
  `rankingRuleFor(activity)` 回傳的規則包一層 `applyJudgments`：先用原規則（純速度或均分上限）算出每題順位，
  再依事件紀錄算出「目前被判錯的組」，只對有判錯的題目重新決定成功組。
- **Rationale**：004 的結果、老師矩陣、CSV、寫回計畫都透過 `rankingRuleFor(...).rank(...)` 取得結果（005 research R-11），
  包在這裡就不用改任何呼叫端；結果仍是「事件紀錄 + 規則」的純函式（憲章原則七、FR-008）。
- **Alternatives**：把判錯存在活動檔再另外計算結果（多一份狀態，重新啟動與重算容易不一致）；在每個規則內各自處理判錯（重複程式）。

## R-02 有判錯的題目怎麼重新決定（FR-002、FR-003、FR-006）

- **Decision**：以原規則的結果為底，計算每組目前的成功題數；依回合題目順序處理每一題有判錯的題目：先從計數扣掉該題原本的成功組，
  再依原始順位找第一個「沒有被判錯、而且（均分上限下）目前成功題數小於上限」的組當成功組並加回計數。
  被判錯的提交標示 `judgedWrong`、沒有最終順位、說明「老師判錯」；因上限而跳過的說明「第 n 組已達上限 m 題」；
  新的成功組說明「遞補：第 2 組被判錯」（前面也有被跳過的組時一起列出）。全部被判錯或跳過時沒有成功組，說明原因。
- **Rationale**：符合 FR-006 的讀法（只改被判錯的題目）；處理順序固定，所以同一份紀錄永遠得到同一個結果（SC-006）；
  取消判錯就是事件集合少一筆，重算後與從來沒有判錯時相同（FR-007）。
- **Alternatives**：把判錯的提交排除後從頭重跑均分上限（會連帶改變其他題目，FR-006 的另一個選項，使用者未選）。

## R-03 判錯的檢查

- **Decision**：只限老師、只限「已結束」、題號在本回合；`mark-wrong` 只能對該題「目前的成功組」，`undo` 只能對目前被判錯的組。
  檢查與附加在 `ActivityService.transact` 的依序佇列內，所以兩個老師分頁同時判錯同一組時，第二個看到的已經是判錯後的狀態而被拒絕（FR-009）。
- **Rationale**：與 003 的提交、005 的規則更改相同的並行處理方式；錯誤訊息說明原因與下一步（原則八）。

## R-04 時限的保存

- **Decision**：活動檔加上選填的 `timer: { limitSeconds, startedAt, endsAt, extensions[] }`，在「開始」那一次保存時一起寫入；
  延長時加一筆 `{ at, addSeconds, by }` 並把 `endsAt` 往後移。沒有使用倒數的活動沒有這個欄位，所以不升 `schemaVersion`。
- **Rationale**：開始與時限在同一次保存，不會只存到一半（D12）；選填欄位讓 002～005 的活動檔與測試完全不變。
- **Alternatives**：把時限當成事件（計時屬於活動設定，不是作答事件）；升 `schemaVersion` 4（所有既有測試的活動資料都要改）。

## R-05 時限與延長的規則

- **Decision**：`timer-rules.ts` 的純函式：時限是 30 的倍數、30～3600 秒；延長量是 30 的倍數、至少 30 秒，
  延長後 `endsAt - startedAt` 不超過 3600 秒，超過時錯誤訊息寫出最多還能延長多少；收到延長時已到達結束時間點 → `TIME_UP`。
- **Rationale**：畫面與伺服器共用同一份常數（`shared/src/judging-timer.ts`）；規則可以不經過計時器單獨測試。

## R-06 自動結束

- **Decision**：`TimerService` 為每個有時限、「搶答中」的活動排一個 `setTimeout`；時間到時呼叫 `ActivityService.endByTimer`，
  在佇列內再檢查一次（已結束就不動；延長後還沒到就重新排程），然後切換到「已結束」，切換紀錄的時間是結束時間點、
  發出者是 `{ kind: 'system', reason: 'timer' }`，並廣播給所有人。開始、延長之後都重新排程；伺服器關閉時清除全部計時器。
- **Rationale**：單一程序、不需要排程套件（原則七）；切換紀錄的時間固定是結束時間點，所以重新啟動恢復時的紀錄與正常到點相同（FR-018）。

## R-07 時間到的拒收

- **Decision**：`decideSubmission` 的輸入加上 `receivedAt`；「搶答中」而且有時限、`receivedAt >= endsAt` 時拒收 `TIME_UP`
  （排在 `SUBMISSION_CLOSED` 之後、題號檢查之前），訊息「時間到，搶答已結束」。
- **Rationale**：003 已經在收到事件時取得 `receivedAt` 並依收到的順序進入佇列；自動結束的切換稍晚處理時，晚到的提交仍會被拒收（FR-014）。

## R-08 頁面怎麼倒數

- **Decision**：三種快照的公開資訊加上選填的 `timer: { endsAt, totalSeconds }`（只有設定時限的活動才有），並沿用 002 已有的 `serverTime`。
  頁面收到快照時記下「伺服器時間 − 本機時間」的差，之後每 250 毫秒以「本機時間 + 時間差」計算剩餘時間。剩餘 10 秒以內改成紅色，
  歸零時顯示「時間到」等伺服器的「已結束」快照。
- **Rationale**：本機時鐘快或慢都不影響（差值抵銷），重新整理或重新連線會拿到新的 `serverTime`（FR-017）；網路延遲只影響數十毫秒，
  在 1 秒的要求以內。
- **Alternatives**：伺服器每秒廣播剩餘秒數（流量大，斷線時停止）；用本機時鐘（不符合原則三）。

## R-09 匯出後的提醒（FR-010）

- **Decision**：004 的 `ExportStatus` 加上 `resultsChangedSinceExport`：有匯出紀錄、而且事件紀錄中最後一筆判錯的時間晚於最後一次匯出時間。
  老師頁的匯出區在快照的版本號改變時重新讀取狀態
…（以下省略 92 字元）
```

### 執行指令：Check export status schema and panel reload logic　2026-11-29 19:36:51

```bash
grep -n "ExportStatusSchema" -A 16 shared/src/api/export.ts | head -24; grep -n "reload\|useEffect\|revision" web/src/pages/teacher/ExportPanel.tsx | head; grep -n "ExportPanel\|ResultsPanel" web/src/pages/teacher/ActivityControlPage.tsx
```

結果：
```
19:export const ExportStatusSchema = z.object({
20-  available: z.boolean(),
21-  reason: ExportUnavailableReasonSchema.nullable(),
22-  /** 不能匯出時的原因與下一步；可以匯出時為 `null`。 */
23-  message: z.string().nullable(),
24-  serviceAccountEmail: z.string().nullable(),
25-  spreadsheetTitle: z.string().nullable(),
26-  sheetName: z.string().nullable(),
27-  canRestore: z.boolean(),
28-  history: z.array(ExportHistoryEntrySchema),
29-});
30:export type ExportStatus = z.infer<typeof ExportStatusSchema>;
31:export const ExportStatusResponseSchema = z.object({ status: ExportStatusSchema });
32-export type ExportStatusResponse = z.infer<typeof ExportStatusResponseSchema>;
33-
34-/** 定位比對的一項差異（Q11、data-model「RelocationDifference」）；放在 `EXPORT_MISMATCH` 的 `details.differences`。 */
35-export const RelocationDifferenceSchema = z.object({
36-  questionNumber: z.number().int().positive().nullable(),
37-  cell: z.string().nullable(),
38-  message: z.string().min(1),
39-});
40-export type RelocationDifference = z.infer<typeof RelocationDifferenceSchema>;
41-
42-export const ExportPreviewCellSchema = z.object({
2:import { useCallback, useEffect, useState } from 'react';
58:  const reload = useCallback(async () => {
66:  useEffect(() => {
67:    void reload();
68:  }, [reload]);
113:        await reload();
136:          <button type="button" className={secondaryButton} onClick={() => void run(M.loadingStatus, reload)} disabled={busy !== null}>
15:import { ExportPanel } from './ExportPanel';
19:import { ResultsPanel } from './ResultsPanel';
131:      {snapshot.phase === 'ended' ? <ResultsPanel snapshot={snapshot} /> : null}
132:      {snapshot.phase === 'ended' ? <ExportPanel activityId={snapshot.activityId} /> : null}
```

### Write：`/home/user/w006/specs/006-judging-timer/data-model.md`　2026-11-29 19:37:07

```
# Data Model: 判錯遞補與倒數計時

> 沿用 002～005 的 data-model。本子功能新增的欄位都是**選填**：沒有使用判錯或倒數時不會出現，
> 所以 002～005 的活動檔、事件紀錄與快照內容完全不變（research R-04）。

## JudgmentEvent（事件紀錄的新種類）

`data/activities/<id>.events.jsonl` 的一行，與 003 的 `SubmissionEvent` 共用序號（D11、FR-008）。

| 欄位 | 型別 | 說明 |
|---|---|---|
| `kind` | `'judgment'` | |
| `seq` | 正整數 | 活動內的序號，接在最後一筆事件之後 |
| `at` | ISO 時間 | 伺服器時間 |
| `questionNumber` | 正整數 | 本回合的題號 |
| `groupId` | `g1`～`g10` | 被判錯（或取消判錯）的組 |
| `action` | `'mark-wrong'` \| `'undo'` | 判錯或取消判錯 |
| `by` | `{ kind: 'teacher', teacherSessionId }` | 發出的老師頁面 |

讀回時檢查：組別存在於活動、題號在本回合（與提交相同的檢查方式）。

**目前被判錯的組**：依序號處理所有 `judgment` 事件，`mark-wrong` 加入、`undo` 移除，得到「題號 × 組別」的集合（`activeJudgments`）。

## Timer（活動檔的 `timer` 欄位，選填）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `limitSeconds` | 30～3600、30 的倍數 | 開始時設定的時限 |
| `startedAt` | ISO 時間 | 開始時間（等於「準備中 → 搶答中」切換紀錄的時間） |
| `endsAt` | ISO 時間 | 結束時間點 = `startedAt` + `limitSeconds` + 所有延長 |
| `extensions[]` | `{ at, addSeconds, by }` | 每次延長；`addSeconds` 為 30 的倍數 |

驗證：`endsAt - startedAt` 等於時限加上延長的總和，且不超過 3600 秒；延長紀錄依時間排序。
不限時的活動沒有 `timer`。延長也會遞增活動的 `revision`。

## TransitionBy

加入 `{ kind: 'system', reason: 'timer' }`：時間到由伺服器自動結束，切換時間 = `endsAt`（FR-013、FR-018）。

## 拒收原因

`RejectReason` 加入 `TIME_UP`：「搶答中」、有時限、伺服器收到時間 ≥ `endsAt`（排在 `SUBMISSION_CLOSED` 之後）。

## 排名結果的修改

- `RankingEntry`、老師矩陣的 `TeacherAnswerEntry`、004 的 `ResultEntry`：選填 `judgedWrong: true`，被判錯時才有；
  被判錯的提交 `success = false`、`finalPosition = null`、說明「老師判錯」。
- `RankingNote`：加入 `{ kind: 'judged-wrong' }`；`substitute` 加入選填 `judgedWrongGroupIds`，句子為「遞補：第 2 組被判錯」
  或「遞補：第 2 組被判錯；第 1 組已達上限」。
- `NoWinnerReason`：加入 `{ kind: 'excluded', judgedWrongGroupIds, skippedGroupIds, cap }`，句子為「所有送出的組都被判錯」
  或「送出的組都被判錯或已達上限：第 2 組被判錯；第 1 組已達上限 1 題」。
- 公開結果 `PublicQuestionResult.ranking[]`：選填 `judgedWrong: true`（學生頁與大螢幕顯示「判錯」標示，仍沒有答案）。

## 快照的修改

- 三種快照的公開資訊：選填 `timer: { endsAt, totalSeconds }`（有時限時才有；`totalSeconds` = 時限 + 延長）。頁面以 `serverTime` 計算時間差。
- 學生版版本號：再加上 `timer.extensions` 的筆數與判錯事件數；大螢幕版同樣加上這兩者（老師版本來就是 `revision + events.length`）。

## ExportStatus（004）

選填 `resultsChangedSinceExport: true`：有匯出紀錄，而且最後一筆判錯事件的時間晚於最後一次匯出（FR-010）。
```

### Write：`/home/user/w006/specs/006-judging-timer/contracts/realtime.md`　2026-11-29 19:37:16

````
# Realtime Contract: 判錯遞補與倒數計時

> 沿用 002 contracts/realtime.md 的回覆格式（`{ ok: true, ... }` 或 `{ ok: false, error: { code, message, hint?, details? } }`）。
> 三個事件都只限老師：以學生或大螢幕身分加入的連線回 `NOT_TEACHER`，沒有老師憑證回 `TEACHER_AUTH_REQUIRED`。
> 成功時伺服器先廣播給所有人，再以老師版快照回覆。

## `teacher:change-phase`（002，新增選填欄位）

```ts
{ activityId: string; to: 'running' | 'ended'; timeLimitSeconds?: number }
```

- `timeLimitSeconds` 只能在 `to: 'running'` 時帶；不帶就是不限時。
- 不是 30～3600、30 的倍數 → `TIME_LIMIT_INVALID`（details：`{ min: 30, max: 3600, step: 30 }`）。
- `to: 'ended'` 帶了時限 → `VALIDATION_ERROR`。

## `teacher:extend-timer`（新增）

```ts
{ activityId: string; addSeconds: number }
```

| 情況 | 錯誤代碼 |
|---|---|
| 活動不在「搶答中」 | `TIMER_NOT_RUNNING` |
| 活動不限時 | `TIMER_NOT_SET` |
| 已到達結束時間點 | `TIME_UP` |
| 不是 30 的倍數或小於 30 | `TIME_LIMIT_INVALID` |
| 延長後總時限超過 60 分鐘 | `TIMER_EXTEND_TOO_LONG`（details：`{ remainingSeconds }`，訊息寫出最多還能延長多少） |

成功：`endsAt` 往後移、活動 `revision` 加 1、廣播給所有人，回覆 `{ snapshot }`。

## `teacher:judge`（新增）

```ts
{ activityId: string; questionNumber: number; groupId: string; action: 'mark-wrong' | 'undo' }
```

| 情況 | 錯誤代碼 |
|---|---|
| 活動還沒「已結束」 | `JUDGE_NOT_ENDED` |
| 題號不在本回合 | `QUESTION_NOT_IN_ROUND` |
| `mark-wrong`：該組不是該題目前的成功組（包含已被判錯） | `JUDGE_NOT_WINNER` |
| `undo`：該組在該題沒有被判錯 | `JUDGE_NOT_JUDGED` |

成功：附加一筆 `JudgmentEvent`、廣播給所有人（結果改變），回覆 `{ snapshot }`。

## `student:submit`（003，新增拒收原因）

`TIME_UP`：「時間到，搶答已結束」。和其他拒收一樣寫進事件紀錄，`details` 為空。

## 快照

三種快照多了選填的 `timer: { endsAt: string; totalSeconds: number }`；學生與大螢幕的 `results[].ranking[]` 多了選填的 `judgedWrong: true`；
老師矩陣的 `entries[]` 多了選填的 `judgedWrong: true`。
````

### Write：`/home/user/w006/specs/006-judging-timer/quickstart.md`　2026-11-29 19:37:28

```
# Quickstart: 判錯遞補與倒數計時（人工驗證）

> 準備同 002 quickstart：`npm run build`、`npm start`，老師輸入 PIN，題目集用 T2（`node scripts/seed-question-set.mjs data`）。
> 依 D10 用並排的視窗模擬老師、各組與大螢幕。

## 情境 A：判錯遞補（US1；FR-001～FR-005）

1. 建立 4 組的活動、開始（不限時）。第 1 題依序由第 2 組、第 1 組、第 3 組送出；第 4 題只有第 3 組送出。結束。
2. 老師結果區第 1 題按「判錯」→ 確認：成功組變成第 1 組，第 2 組標示「判錯」；學生頁與大螢幕 1 秒內更新。
3. 再把第 1 組判錯：成功組變成第 3 組。第 4 題把第 3 組判錯：沒有成功組，說明「所有送出的組都被判錯」。
4. 搶答中的活動：結果區不出現，伺服器拒絕判錯（自動測試）。

## 情境 B：取消判錯（US2；FR-007～FR-010）

1. 承情境 A，取消第 2 組在第 1 題的判錯：成功組回到第 2 組，第 1 組仍標示「判錯」。
2. 下載 CSV：被判錯的列說明「老師判錯」，遞補成功的列說明「遞補：第 2 組被判錯」。
3. 打開 `data/activities/<id>.events.jsonl`：最後幾行是 `kind: "judgment"`，序號接在提交之後。
4. （有 Google 服務帳號時）先匯出，再判錯一次：匯出區顯示「結果已變更，請重新匯出」。

## 情境 C：均分上限下的判錯（FR-002、FR-006）

1. 建立 2 組、均分上限（T2 4 題，每組最多 2 題）的活動；第 1 組依序搶到第 1、2 題，第 3 題第 1 組先送（被跳過）、第 2 組後送成功。
2. 結束後把第 1 題的第 1 組判錯：第 1 題由第 2 組遞補；其他題目的成功組不變（第 3 題仍是第 2 組）。

## 情境 D：倒數計時（US3、US4；FR-011～FR-019）

1. 新活動按「開始」：對話方塊可選「不限時」或時限（預設不限時）；選 1 分鐘開始。
2. 老師、學生、大螢幕都顯示同步的剩餘時間；最後 10 秒變成紅色。
3. 剩下約 20 秒時老師延長 1 分鐘：所有頁面約 1 分 20 秒。
4. 倒數中重新整理學生頁：剩餘時間正確，不是重新從 1 分鐘開始。
5. 歸零：所有頁面 1 秒內顯示「已結束」，階段紀錄寫「時間到」；之後送出被拒收（自動測試涵蓋收到時間等於結束時間點）。
6. 延長到總時限 59 分 30 秒後再延長 1 分鐘：被拒絕，說明最多還能延長 30 秒（自動測試）。

## 情境 E：重新啟動（FR-018）

1. 設定 1 分鐘開始，30 秒時在終端機按 Ctrl+C，立刻 `npm start`：倒數依原本的結束時間點繼續。
2. 再試一次，停止後等超過結束時間點才啟動：活動直接是「已結束」，結束時間是原本的結束時間點。
```

### 執行指令：Fix quickstart scenario C example　2026-11-29 19:37:36

```bash
python3 - <<'EOF'
p='specs/006-judging-timer/quickstart.md'
s=open(p,encoding='utf-8').read()
old='''1. 建立 2 組、均分上限（T2 4 題，每組最多 2 題）的活動；第 1 組依序搶到第 1、2 題，第 3 題第 1 組先送（被跳過）、第 2 組後送成功。
2. 結束後把第 1 題的第 1 組判錯：第 1 題由第 2 組遞補；其他題目的成功組不變（第 3 題仍是第 2 組）。'''
new='''1. 建立 2 組、均分上限（T2 4 題，每組最多 2 題）的活動。依序送出：第 1 組第 1 題、第 2 組第 1 題、第 1 組第 2 題、
   第 1 組第 3 題（已達上限，跳過）、第 2 組第 3 題（成功）。
2. 結束後把第 1 題的第 1 組判錯：第 1 題由第 2 組遞補；第 3 題仍是第 2 組（只重新決定被判錯的那一題，
   第 1 組雖然少了一題成功，第 3 題不會改由第 1 組成功）。'''
assert old in s
open(p,'w',encoding='utf-8').write(s.replace(old,new))
EOF
echo ok
```

結果：
```
ok
```

### Write：`/home/user/w006/specs/006-judging-timer/tasks.md`　2026-11-29 19:37:56

```
---
description: "006 判錯遞補與倒數計時的實作任務清單"
---

# Tasks: 判錯遞補與倒數計時

**Input**: Design documents from `/specs/006-judging-timer/`

**Prerequisites**: plan.md、spec.md、research.md、data-model.md、contracts/realtime.md、quickstart.md

**Tests**: 憲章原則六要求正常與邊界案例的自動測試；同一個 Phase 內先寫測試並確認失敗，再寫實作。
每個 Phase 結束時 001～005 的既有測試都必須照常通過（新欄位都是選填，所以既有快照不變）。

**範圍**：本分支不合併到 main（共同需求基準 v0.7 把 E4-1、E4-2 延期，使用者 2026-11-29 決定在分支上實作）。

## Format: `[ID] [P?] [Story] Description`

- **[P]**：可以平行進行（不同檔案、不依賴尚未完成的任務）
- **[Story]**：US1 判錯遞補、US2 復原判錯、US3 倒數計時、US4 剩餘時間以伺服器為準
- 「R-xx」指本子功能的 research.md

---

## Phase 1: Setup

- [ ] T001 確認 `006-judging-timer` 已合併 main（001～005 為 v0.7）：`npm run typecheck`、`npm test` 通過，記錄測試數量

## Phase 2: Foundational（共用型別與錯誤代碼）

- [ ] T002 [P] 寫 `shared/tests/unit/judging-timer.test.ts`：時限檢查（30、3600 可以；0、15、45、3630 不行）、延長的上限計算、
  `activeJudgments` 依序處理判錯與取消、`formatRemaining`（65 秒 → `1:05`、負數 → `0:00`）、`JudgmentEventSchema` 與 `TimerSchema` 的驗證
- [ ] T003 建立 `shared/src/judging-timer.ts`；`buzzing.ts` 加入 `JudgmentEvent` 與 `TIME_UP`；`activity.ts` 加入選填 `timer` 與
  `TransitionBy` 的 `system`；`fairness.ts` 的說明句子；`results.ts`、`realtime.ts` 的選填欄位與兩個新事件；`api/errors.ts` 的錯誤代碼；從 `index.ts` 匯出

## Phase 3: US1 + US2 判錯遞補與復原（P1）

- [ ] T004 [P] [US1] 寫 `server/tests/unit/ranking/judgments.test.ts`：純速度判錯後由第 2 名遞補、再判錯由第 3 名遞補、
  只有一組時沒有成功組、取消後回到原本、均分上限下跳過已達上限的組且其他題目不變（quickstart 情境 C）、同一份紀錄重算 100 次結果相同
- [ ] T005 [US1] 實作 `server/src/buzzing/ranking/judgments.ts`（R-02），`rankingRuleFor` 包上判錯；`activity-results.ts`、
  `answer-views.ts` 帶出 `judgedWrong`；`json-file-activity-repository.ts` 讀回判錯事件的檢查
- [ ] T006 [P] [US1] 寫 `server/tests/integration/judging.test.ts`（真實 Socket.IO）：結束前判錯被拒、學生與大螢幕不能判錯、
  判錯後三種快照的結果改變且學生版仍沒有非成功組的答案、重複判錯與無效取消被拒、事件紀錄有判錯與取消、重新啟動後結果相同
- [ ] T007 [US1] 實作 `server/src/judging/`（service、handlers、messages），接到 `server.ts`；快照版本號計入判錯事件
- [ ] T008 [US2] 004 的匯出狀態加上 `resultsChangedSinceExport`（R-09），在 `export-api.test.ts` 加測試
- [ ] T009 [P] [US1] 寫 `web/tests/results-judging.test.tsx`：結果區每題成功組有「判錯」按鈕、確認後送出 `teacher:judge`、
  被判錯的組有「取消判錯」；`PublicResultList` 顯示「判錯」標示
- [ ] T010 [US1] 實作 `ResultsPanel` 的判錯與取消判錯（確認對話方塊）、`PublicResultList` 的標示、`ExportPanel` 的提醒

## Phase 4: US3 + US4 倒數計時（P1、P2）

- [ ] T011 [P] [US3] 寫 `server/tests/unit/timer/timer-rules.test.ts` 與 `submission-rules` 的 `TIME_UP` 測試（收到時間等於結束時間點也拒收）
- [ ] T012 [US3] 實作 `server/src/timer/timer-rules.ts`；`decideSubmission` 加上 `receivedAt`
- [ ] T013 [P] [US3] 寫 `server/tests/integration/timer.test.ts`（假計時器）：開始時設定時限、三種快照都有 `timer`、
  到點自動結束（切換紀錄的時間是結束時間點、發出者是時間到）、晚到的提交被拒、延長與超過上限、不限時不能延長、
  重新啟動時已過結束時間點直接結束、還沒到的重新排程
- [ ] T014 [US3] 實作 `server/src/timer/timer-service.ts` 與 `ActivityService.changePhase` 的時限、`endByTimer`；接到 `server.ts` 與 `index.ts`
- [ ] T015 [P] [US4] 寫 `web/tests/countdown.test.tsx`：以快照的 `serverTime` 計算時間差（本機時鐘快 5 分鐘仍正確）、最後 10 秒的樣式、歸零顯示「時間到」；
  `PhaseControls` 的開始對話框可以選時限並送出 `timeLimitSeconds`、延長控制
- [ ] T016 [US3] 實作 `web/src/components/Countdown.tsx`，加到老師、學生、大螢幕頁；`PhaseControls` 的時限
…（以下省略 342 字元）
```

### 執行指令：Commit plan docs and install dependencies　2026-11-29 19:38:00

```bash
git add specs/006-judging-timer && git commit -q -m "docs(006): plan、research、data-model、contracts、quickstart 與 tasks

- 判錯以排名規則的包裝實作，只重新決定被判錯的題目（R-01、R-02）
- 時限存在活動檔的選填欄位，伺服器以 setTimeout 到點自動結束，頁面以伺服器時間差倒數（R-04～R-08）
- 新欄位都是選填，002～005 的快照與活動檔不變

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q8DQ9baJC2FAt" && git log --oneline -1 && (npm ci --silent > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/npmci006.log 2>&1; echo npm=$?)
```

結果：
```
fcad93b docs(006): plan、research、data-model、contracts、quickstart 與 tasks
npm=0
```

### 進度清單　2026-11-29 19:38:10

```
做 006 判错递补与倒数计时（独立分支，不合并）

✓ 准备分支：006-judging-timer 合并 main，读现有 spec 与 clarify 结果
✓ 规格对齐 v0.7 之后的 003～005（FR-006 采用"只重新决定被判错的那一题"）
✓ plan（研究、资料模型、契约、quickstart）
✓ tasks（20 项）
✱ implement：共用型别 → 判错 → 倒数 → 前端
○ converge、文件、AI 对话纪录，推上分支
```

### 執行指令：Run baseline typecheck and tests, read shared index and errors　2026-11-29 19:38:12

```bash
S=/tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad && (npm run typecheck > $S/tc006.log 2>&1; echo tc=$?) && (npx vitest run --reporter=dot > $S/base006.log 2>&1; echo test=$?); tail -6 $S/base006.log; cat shared/src/index.ts; sed -n 1,72p shared/src/api/errors.ts | grep -n "z.enum\|'" | head -80
```

結果：
```
tc=0
test=0
   Duration  31.23s (tests 45%, import 25%, environment 22%, transform 5%, setup 3%, worker 1%)

Environment  |web| jsdom was created 26 times · 17.42s total, 50% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

export * from './activity';
export * from './answers';
export * from './buzzing';
export * from './cell-ref';
export * from './fairness';
export * from './guided-notes';
export * from './question-set';
export * from './realtime';
export * from './results';
export * from './taipei-time';
export * from './api/activities';
export * from './api/errors';
export * from './api/export';
export * from './api/import';
export * from './api/question-sets';
export * from './api/teacher-session';
1:import { z } from 'zod';
61:export const ApiErrorCodeSchema = z.enum(API_ERROR_CODES);
```

### 執行指令：Get test count and read error code list　2026-11-29 19:38:57

```bash
grep "Tests\|Test Files" /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/base006.log; sed -n 1,72p shared/src/api/errors.ts | sed -n 1,70p | tail -45; ls shared/tests/unit/ server/tests/unit server/tests/integration | head -60
```

結果：
```
 Test Files  106 passed (106)
      Tests  1030 passed (1030)
  ACTIVITY_NOT_FOUND: 404,
  ACTIVITY_CODE_NOT_FOUND: 404,
  GROUP_NOT_FOUND: 404,
  INVALID_GROUP_COUNT: 422,
  INVALID_GROUP_NAME: 422,
  INVALID_ACTIVITY_NAME: 422,
  PHASE_ALREADY_CURRENT: 409,
  PHASE_SKIPPED: 409,
  PHASE_BACKWARD: 409,
  // 003（contracts/realtime.md「新增的錯誤代碼」）。全部只出現在 Socket.IO 回覆，HTTP 狀態只用於分類。
  NOT_STUDENT: 403,
  SUBMISSION_NOT_OPEN: 409,
  SUBMISSION_CLOSED: 409,
  QUESTION_NOT_IN_ROUND: 404,
  ALREADY_SUBMITTED: 409,
  ANSWER_COUNT_MISMATCH: 422,
  ANSWER_EMPTY: 422,
  GROUP_INCOMPLETE: 422,
  ANSWER_TOO_LONG: 422,
  ACTIVITY_ENDED: 409,
  // 005（contracts/realtime.md「新增的錯誤代碼」）。只出現在 Socket.IO 回覆，HTTP 狀態只用於分類。
  RANKING_RULE_LOCKED: 409,
  // 004（contracts/http-api.md「新增的錯誤代碼」）。
  ACTIVITY_NOT_ENDED: 409,
  EXPORT_NOT_GOOGLE: 409,
  EXPORT_MISMATCH: 409,
  EXPORT_PERMISSION_DENIED: 403,
  EXPORT_PLAN_NOT_FOUND: 404,
  EXPORT_WRITE_FAILED: 502,
  NOTHING_TO_RESTORE: 409,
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
server/tests/integration:
activities-api.test.ts
app.test.ts
buzzing-order.test.ts
buzzing-question-text.test.ts
buzzing-restart.test.ts
buzzing-scale.test.ts
buzzing-submit.test.ts
buzzing-visibility.test.ts
export-api.test.ts
fairness-judging.test.ts
fairness-rule.test.ts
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
results-csv-api.test.ts
results-visibility.test.ts
teacher-auth-api.test.ts

server/tests/unit:
activities
buzzing
config.test.ts
export
fairness
guided-notes
http
import
logger.test.ts
question-sets
realtime
results
storage
teacher-auth

shared/tests/unit/:
activity.test.ts
answers.test.ts
buzzing.test.ts
cell-ref.test.ts
fairness.test.ts
realtime.test.ts
results.test.ts
schemas.test.ts
taipei-time.test.ts
```

### 執行指令：Check tests that count error codes or schemas　2026-11-29 19:39:21

```bash
grep -n "length\|toHaveLength\|Object.keys" shared/tests/unit/schemas.test.ts | head; grep -rn "API_ERROR_STATUS\|ApiErrorCodeSchema.options" --include=*.test.ts* shared server web | head -5; grep -n "TransitionBySchema\|by:" shared/src/activity.ts | head
```

結果：
```
214:    expect(Object.keys(API_ERROR_STATUS)).toHaveLength(43);
shared/tests/unit/schemas.test.ts:3:  API_ERROR_STATUS,
shared/tests/unit/schemas.test.ts:198:    expect(API_ERROR_STATUS).toMatchObject({
shared/tests/unit/schemas.test.ts:214:    expect(Object.keys(API_ERROR_STATUS)).toHaveLength(43);
shared/tests/unit/schemas.test.ts:215:    expect(API_ERROR_STATUS.RANKING_RULE_LOCKED).toBe(409);
shared/tests/unit/schemas.test.ts:216:    expect(API_ERROR_STATUS.EXPORT_PERMISSION_DENIED).toBe(403);
57:export const TransitionBySchema = z.discriminatedUnion('kind', [
60:export type TransitionBy = z.infer<typeof TransitionBySchema>;
67:  by: TransitionBySchema,
77:  by: TransitionBySchema,
87:  by: TransitionBySchema,
```

### Claude　2026-11-29 19:39:21

Now the shared types.

### 執行指令：Add 006 fields to the shared schemas　2026-11-29 19:39:57

```bash
python3 - <<'EOF'
import re
def edit(p, pairs):
    s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        assert s.count(old)==1,(p,old[:50],s.count(old))
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)

edit('shared/src/activity.ts',[
("""/** 由誰發出階段切換：002 只有老師頁面；006 會加入 `{ kind: 'system', reason: 'timer' }`。 */
export const TransitionBySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('teacher'), teacherSessionId: z.uuid() }),
]);
export type TransitionBy = z.infer<typeof TransitionBySchema>;""",
"""/** 老師頁面發出的操作。 */
export const TeacherBySchema = z.object({ kind: z.literal('teacher'), teacherSessionId: z.uuid() });
export type TeacherBy = z.infer<typeof TeacherBySchema>;

/** 由誰發出階段切換：老師頁面，或 006 的時間到由伺服器自動結束。 */
export const TransitionBySchema = z.discriminatedUnion('kind', [TeacherBySchema, z.object({ kind: z.literal('system'), reason: z.literal('timer') })]);
export type TransitionBy = z.infer<typeof TransitionBySchema>;

/** 006 的時限（E4-2、FR-012）：以 30 秒為單位，30 秒～60 分鐘；延長後的總時限也不超過 60 分鐘（FR-019）。 */
export const TIME_LIMIT_STEP_SECONDS = 30;
export const TIME_LIMIT_MIN_SECONDS = 30;
export const TIME_LIMIT_MAX_SECONDS = 3600;

/** 一次延長（006 data-model「Timer」）。 */
export const TimerExtensionSchema = z.object({
  /** 伺服器時間。 */
  at: z.iso.datetime(),
  addSeconds: z.number().int().positive().multipleOf(TIME_LIMIT_STEP_SECONDS),
  by: TeacherBySchema,
});
export type TimerExtension = z.infer<typeof TimerExtensionSchema>;

/**
 * 活動的時限（006 data-model「Timer」、research R-04）：在「開始」那一次保存時寫入；不限時的活動沒有這個欄位。
 * `endsAt` = `startedAt` + `limitSeconds` + 所有延長，以伺服器時間記錄。
 */
export const TimerSchema = z
  .object({
    limitSeconds: z.number().int().min(TIME_LIMIT_MIN_SECONDS).max(TIME_LIMIT_MAX_SECONDS).multipleOf(TIME_LIMIT_STEP_SECONDS),
    startedAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    extensions: z.array(TimerExtensionSchema),
  })
  .superRefine((timer, ctx) => {
    const total = timer.limitSeconds + timer.extensions.reduce((sum, extension) => sum + extension.addSeconds, 0);
    if (Date.parse(timer.endsAt) - Date.parse(timer.startedAt) !== total * 1000) {
      ctx.addIssue({ code: 'custom', message: '結束時間點必須等於開始時間加上時限與延長', path: ['endsAt'] });
    }
    if (total > TIME_LIMIT_MAX_SECONDS) {
      ctx.addIssue({ code: 'custom', message: '總時限不能超過 60 分鐘', path: ['extensions'] });
    }
    let previous = timer.startedAt;
    timer.extensions.forEach((extension, index) => {
      if (extension.at < previous) ctx.addIssue({ code: 'custom', message: '延長紀錄必須依時間排序', path: ['extensions', index, 'at'] });
      previous = extension.at;
    });
  });
export type Timer = z.infer<typeof TimerSchema>;"""),
("""    /** 「準備中」更改規則的紀錄，依時間排序（005）。 */
    rankingRuleChanges: z.array(RankingRuleChangeSchema),
  })""","""    /** 「準備中」更改規則的紀錄，依時間排序（005）。 */
    rankingRuleChanges: z.array(RankingRuleChangeSchema),
    /** 006：開始時設定的時限；不限時（含 002～005 的活動）沒有這個欄位，所以不升版（research R-04）。 */
    timer: TimerSchem
…（以下省略 6834 字元）
```

結果：
```
done
```

### Write：`/home/user/w006/shared/src/judging-timer.ts`　2026-11-29 19:40:12

```
import { z } from 'zod';
import { TIME_LIMIT_MAX_SECONDS, TIME_LIMIT_MIN_SECONDS, TIME_LIMIT_STEP_SECONDS, type Timer } from './activity';
import { type ActivityEvent, JudgeActionSchema } from './buzzing';

/**
 * 006 判錯遞補與倒數計時的共用規則（research R-02、R-05、R-08）：畫面與伺服器用同一份檢查與格式。
 * 本檔只依賴 `activity.ts` 與 `buzzing.ts`，`realtime.ts` 由這裡取得 `TimerViewSchema`。
 */

// ── 判錯 ──────────────────────────────────────────────────────────────

/** `teacher:judge`：已結束後把某題某組判錯，或取消判錯（contracts/realtime.md）。 */
export const JudgeRequestSchema = z.object({
  activityId: z.string().min(1).max(64),
  questionNumber: z.number().int().positive(),
  groupId: z.string().min(1).max(16),
  action: JudgeActionSchema,
});
export type JudgeRequest = z.infer<typeof JudgeRequestSchema>;

/** 「題號 × 組別」的鍵。 */
export function judgmentKey(questionNumber: number, groupId: string): string {
  return `${questionNumber}:${groupId}`;
}

/** 目前被判錯的「題號 × 組別」：依序號處理判錯事件，判錯加入、取消移除（data-model「目前被判錯的組」）。 */
export function activeJudgments(events: readonly ActivityEvent[]): Set<string> {
  const active = new Set<string>();
  for (const event of events) {
    if (event.kind !== 'judgment') continue;
    const key = judgmentKey(event.questionNumber, event.groupId);
    if (event.action === 'mark-wrong') active.add(key);
    else active.delete(key);
  }
  return active;
}

// ── 倒數計時 ──────────────────────────────────────────────────────────

/** `teacher:extend-timer`：倒數中延長時限（FR-019）。 */
export const ExtendTimerRequestSchema = z.object({ activityId: z.string().min(1).max(64), addSeconds: z.number().int() });
export type ExtendTimerRequest = z.infer<typeof ExtendTimerRequestSchema>;

/** 快照中的時限：結束時間點與總時限（時限 + 延長）；頁面以快照的 `serverTime` 計算時間差（research R-08）。 */
export const TimerViewSchema = z.strictObject({ endsAt: z.iso.datetime(), totalSeconds: z.number().int().positive() });
export type TimerView = z.infer<typeof TimerViewSchema>;

/** 時限是否在 30 秒～60 分鐘之間，而且是 30 秒的倍數（FR-012）。 */
export function isValidTimeLimit(seconds: number): boolean {
  return Number.isInteger(seconds) && seconds >= TIME_LIMIT_MIN_SECONDS && seconds <= TIME_LIMIT_MAX_SECONDS && seconds % TIME_LIMIT_STEP_SECONDS === 0;
}

/** 延長量是否至少 30 秒，而且是 30 秒的倍數（FR-019）；總時限另外以 `remainingExtensionSeconds` 檢查。 */
export function isValidExtension(seconds: number): boolean {
  return Number.isInteger(seconds) && seconds >= TIME_LIMIT_STEP_SECONDS && seconds % TIME_LIMIT_STEP_SECONDS === 0;
}

/** 目前的總時限（秒）。 */
export function totalTimerSeconds(timer: Pick<Timer, 'startedAt' | 'endsAt'>): number {
  return Math.round((Date.parse(timer.endsAt) - Date.parse(timer.startedAt)) / 1000);
}

/** 還能延長多少秒：總時限不超過 60 分鐘（FR-019）。 */
export function remainingExtensionSeconds(timer: Pick<Timer, 'startedAt' | 'endsAt'>): number {
  return Math.max(0, TIME_LIMIT_MAX_SECONDS - totalTimerSeconds(timer));
}

/** 開始對話框與延長的選項：30 秒、1 分鐘…60 分鐘。 */
export function timeLimitOptions(max = TIME_LIMIT_MAX_SECONDS): number[] {
  const options: number[] = [];
  for (let seconds 
…（以下省略 686 字元）
```

### Write：`/home/user/w006/shared/tests/unit/judging-timer.test.ts`　2026-11-29 19:40:30

```
import { describe, expect, it } from 'vitest';
import {
  type ActivityEvent,
  JudgmentEventSchema,
  TimerSchema,
  activeJudgments,
  describeNoWinnerReason,
  describeRankingNote,
  formatDuration,
  formatRemaining,
  isValidExtension,
  isValidTimeLimit,
  remainingExtensionSeconds,
  timeLimitOptions,
} from '../../src';

const teacher = { kind: 'teacher' as const, teacherSessionId: '11111111-1111-4111-8111-111111111111' };
const judgment = (seq: number, questionNumber: number, groupId: string, action: 'mark-wrong' | 'undo'): ActivityEvent => ({
  kind: 'judgment',
  seq,
  at: '2026-11-29T12:00:00.000Z',
  questionNumber,
  groupId,
  action,
  by: teacher,
});
const names: Record<string, string> = { g1: '第 1 組', g2: '第 2 組', g3: '第 3 組' };
const groupName = (id: string) => names[id];

describe('時限（FR-012、FR-019）', () => {
  it('30 秒～60 分鐘、30 秒的倍數', () => {
    expect([30, 60, 90, 3600].map(isValidTimeLimit)).toEqual([true, true, true, true]);
    expect([0, 15, 45, 3630, 29.5, -30].map(isValidTimeLimit)).toEqual([false, false, false, false, false, false]);
  });

  it('延長至少 30 秒、30 秒的倍數；還能延長的時間讓總時限不超過 60 分鐘', () => {
    expect([30, 600].map(isValidExtension)).toEqual([true, true]);
    expect([0, 20, 45].map(isValidExtension)).toEqual([false, false, false]);
    const startedAt = '2026-11-29T12:00:00.000Z';
    expect(remainingExtensionSeconds({ startedAt, endsAt: '2026-11-29T12:59:30.000Z' })).toBe(30);
    expect(remainingExtensionSeconds({ startedAt, endsAt: '2026-11-29T13:00:00.000Z' })).toBe(0);
  });

  it('選項是 30 秒到上限，每 30 秒一個', () => {
    const options = timeLimitOptions();
    expect(options[0]).toBe(30);
    expect(options.at(-1)).toBe(3600);
    expect(options).toHaveLength(120);
    expect(timeLimitOptions(90)).toEqual([30, 60, 90]);
  });

  it('時間的文字', () => {
    expect([30, 60, 90, 3600].map(formatDuration)).toEqual(['30 秒', '1 分鐘', '1 分 30 秒', '60 分鐘']);
    expect([65_000, 60_000, 200, 0, -5_000, 3_600_000].map(formatRemaining)).toEqual(['1:05', '1:00', '0:01', '0:00', '0:00', '60:00']);
  });

  it('TimerSchema：結束時間點等於開始加上時限與延長，總時限不超過 60 分鐘', () => {
    const base = { limitSeconds: 60, startedAt: '2026-11-29T12:00:00.000Z', extensions: [] };
    expect(TimerSchema.safeParse({ ...base, endsAt: '2026-11-29T12:01:00.000Z' }).success).toBe(true);
    expect(TimerSchema.safeParse({ ...base, endsAt: '2026-11-29T12:02:00.000Z' }).success).toBe(false);
    expect(TimerSchema.safeParse({ ...base, limitSeconds: 45, endsAt: '2026-11-29T12:00:45.000Z' }).success).toBe(false);
    const extended = { ...base, endsAt: '2026-11-29T12:02:00.000Z', extensions: [{ at: '2026-11-29T12:00:40.000Z', addSeconds: 60, by: teacher }] };
    expect(TimerSchema.safeParse(extended).success).toBe(true);
    const tooLong = { limitSeconds: 3600, startedAt: base.startedAt, endsAt: '2026-11-29T13:00:30.000Z', extensions: [{ at: '2026-11-29T12:10:00.000Z', addSeconds: 30, by: teacher }] };
    expect(TimerSchema.safeParse(tooLong).success).toBe(false
…（以下省略 1664 字元）
```

### 執行指令：Fix circular import and run shared tests　2026-11-29 19:40:39

```bash
python3 - <<'EOF'
def edit(p, pairs):
    s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        assert s.count(old)==1,(p,old[:50],s.count(old))
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)
edit('shared/src/buzzing.ts',[
("""/** 判錯或取消判錯（006 data-model「JudgmentEvent」、FR-008）：與提交共用序號，只增不改。 */
export const JudgeActionSchema = z.enum(['mark-wrong', 'undo']);
export type JudgeAction = z.infer<typeof JudgeActionSchema>;

""","""/** 判錯或取消判錯（006 data-model「JudgmentEvent」、FR-008）：與提交共用序號，只增不改。 */
"""),
("import { GroupIdSchema, TeacherBySchema } from './activity';","import { GroupIdSchema, TeacherBySchema } from './activity';\nimport { JudgeActionSchema } from './judging-timer';"),
])
edit('shared/src/judging-timer.ts',[
("import { type ActivityEvent, JudgeActionSchema } from './buzzing';","import type { ActivityEvent } from './buzzing';"),
("""// ── 判錯 ──────────────────────────────────────────────────────────────
""","""// ── 判錯 ──────────────────────────────────────────────────────────────

/** 判錯或取消判錯。放在這裡而不是 `buzzing.ts`，避免 buzzing → realtime → 本檔的循環匯入。 */
export const JudgeActionSchema = z.enum(['mark-wrong', 'undo']);
export type JudgeAction = z.infer<typeof JudgeActionSchema>;
"""),
])
EOF
npx vitest run shared 2>&1 | tail -15
```

結果：
```
     65|
     66|   it('拒收原因恰好是 data-model 的 8 種', () => {
     67|     expect(RejectReasonSchema.options).toEqual([
       |                                        ^
     68|       'SUBMISSION_NOT_OPEN',
     69|       'SUBMISSION_CLOSED',

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯


 Test Files  2 failed | 8 passed (10)
      Tests  2 failed | 129 passed (131)
   Start at  11:40:40
   Duration  966ms (import 57%, transform 27%, tests 13%, worker 2%)
```

### 執行指令：Inspect the two shared test failures　2026-11-29 19:40:43

```bash
npx vitest run shared 2>&1 | grep -E "FAIL|AssertionError|Expected|Received|^\s+[-+] " | head -30; sed -n 60,80p shared/tests/unit/buzzing.test.ts
```

結果：
```
 FAIL  |shared| tests/unit/activity.test.ts > Activity schema（002 data-model） > 切換紀錄的發出者目前只有老師頁面
AssertionError: expected true to be false // Object.is equality
- Expected
+ Received
 FAIL  |shared| tests/unit/buzzing.test.ts > 事件紀錄（003 data-model） > 拒收原因恰好是 data-model 的 8 種
AssertionError: expected [ 'SUBMISSION_NOT_OPEN', …(8) ] to deeply equal [ 'SUBMISSION_NOT_OPEN', …(7) ]
- Expected
+ Received

  it('data-model 的兩行範例通過驗證', () => {
    expect(ActivityEventSchema.safeParse(accepted).success).toBe(true);
    expect(ActivityEventSchema.safeParse(rejected).success).toBe(true);
  });

  it('拒收原因恰好是 data-model 的 8 種', () => {
    expect(RejectReasonSchema.options).toEqual([
      'SUBMISSION_NOT_OPEN',
      'SUBMISSION_CLOSED',
      'QUESTION_NOT_IN_ROUND',
      'ALREADY_SUBMITTED',
      'ANSWER_COUNT_MISMATCH',
      'ANSWER_EMPTY',
      'GROUP_INCOMPLETE',
      'ANSWER_TOO_LONG',
    ]);
  });

  it('接受的結果不能帶拒收原因；序號從 1 起；未知的事件種類失敗', () => {
    expect(ActivityEventSchema.safeParse({ ...accepted, outcome: { kind: 'accepted', reason: 'ANSWER_EMPTY' } }).success).toBe(false);
```

### 執行指令：Read the activity transition-by test　2026-11-29 19:40:47

```bash
grep -n "切換紀錄的發出者目前只有老師頁面" -A 8 shared/tests/unit/activity.test.ts
```

結果：
```
58:  it('切換紀錄的發出者目前只有老師頁面', () => {
59-    expect(PhaseTransitionSchema.safeParse(started).success).toBe(true);
60-    expect(PhaseTransitionSchema.safeParse({ ...started, by: { kind: 'system', reason: 'timer' } }).success).toBe(false);
61-  });
62-
63-  it('活動摘要與階段名稱', () => {
64-    expect(ActivitySummarySchema.safeParse({ id: sampleActivity().id, name: 'x', code: 'K7M2QX', phase: 'preparing', createdAt: '2026-11-03T06:00:00.000Z', groupCount: 4, questionCount: 4 }).success).toBe(true);
65-    expect(PHASE_LABELS).toEqual({ preparing: '準備中', running: '搶答中', ended: '已結束' });
66-  });
```

### 執行指令：Update scope tests and typecheck everything　2026-11-29 19:40:54

```bash
python3 - <<'EOF'
def edit(p, pairs):
    s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        assert s.count(old)==1,(p,old[:50],s.count(old))
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)
edit('shared/tests/unit/activity.test.ts',[("""  it('切換紀錄的發出者目前只有老師頁面', () => {
    expect(PhaseTransitionSchema.safeParse(started).success).toBe(true);
    expect(PhaseTransitionSchema.safeParse({ ...started, by: { kind: 'system', reason: 'timer' } }).success).toBe(false);
  });""","""  it('切換紀錄的發出者是老師頁面，或 006 的時間到', () => {
    expect(PhaseTransitionSchema.safeParse(started).success).toBe(true);
    expect(PhaseTransitionSchema.safeParse({ ...started, by: { kind: 'system', reason: 'timer' } }).success).toBe(true);
    expect(PhaseTransitionSchema.safeParse({ ...started, by: { kind: 'system', reason: 'other' } }).success).toBe(false);
  });""")])
edit('shared/tests/unit/buzzing.test.ts',[("""  it('拒收原因恰好是 data-model 的 8 種', () => {
    expect(RejectReasonSchema.options).toEqual([
      'SUBMISSION_NOT_OPEN',
      'SUBMISSION_CLOSED',
      'QUESTION_NOT_IN_ROUND',""","""  it('拒收原因恰好是 data-model 的 8 種，加上 006 的時間到', () => {
    expect(RejectReasonSchema.options).toEqual([
      'SUBMISSION_NOT_OPEN',
      'SUBMISSION_CLOSED',
      'TIME_UP',
      'QUESTION_NOT_IN_ROUND',""")])
EOF
npx vitest run shared 2>&1 | grep -E "Tests|Test Files"; npm run typecheck 2>&1 | grep -E "error TS" | head -20
```

結果：
```
 Test Files  10 passed (10)
      Tests  131 passed (131)
src/activities/json-file-activity-repository.ts(120,33): error TS2339: Property 'submissionId' does not exist on type '{ kind: "submission"; seq: number; receivedAt: string; submissionId: string; groupId: string; participantId: string; questionNumber: number; answers: { raw: string; normalized: string; }[]; outcome: { ...; } | { ...; }; } | { ...; }'.
src/activities/json-file-activity-repository.ts(121,29): error TS2339: Property 'submissionId' does not exist on type '{ kind: "submission"; seq: number; receivedAt: string; submissionId: string; groupId: string; participantId: string; questionNumber: number; answers: { raw: string; normalized: string; }[]; outcome: { ...; } | { ...; }; } | { ...; }'.
src/buzzing/submission-rules.ts(79,82): error TS2366: Function lacks ending return statement and return type does not include 'undefined'.
tests/unit/buzzing/buzzing-service.test.ts(81,60): error TS2339: Property 'outcome' does not exist on type '{ kind: "submission"; seq: number; receivedAt: string; submissionId: string; groupId: string; participantId: string; questionNumber: number; answers: { raw: string; normalized: string; }[]; outcome: { ...; } | { ...; }; } | { ...; }'.
tests/unit/buzzing/buzzing-service.test.ts(162,81): error TS2339: Property 'outcome' does not exist on type '{ kind: "submission"; seq: number; receivedAt: string; submissionId: string; groupId: string; participantId: string; questionNumber: number; answers: { raw: string; normalized: string; }[]; outcome: { ...; } | { ...; }; } | { ...; }'.
```

### 執行指令：Read event validation and submission rules　2026-11-29 19:41:09

```bash
sed -n 66,124p server/src/activities/json-file-activity-repository.ts; sed -n 60,114p server/src/buzzing/submission-rules.ts; sed -n 1,54p server/src/buzzing/messages.ts | grep -n "submissionClosed" -A3; sed -n 78,83p server/tests/unit/buzzing/buzzing-service.test.ts; sed -n 160,163p server/tests/unit/buzzing/buzzing-service.test.ts
```

結果：
```
    if (events === null) return { file: `${id}${EVENTS_SUFFIX}`, loaded: null };
    return { file: `${id}.json`, loaded: { activity, events } };
  }

  /**
   * 讀回事件紀錄並確認「序號從 1 開始連續、組別存在於活動、提交編號不重複」（003 data-model「事件紀錄」）。
   * 最後一行寫到一半（寫入時當機）：那一筆還沒有回覆給任何人，截掉後照常讀回（research R-11）。
   * 中間有無效的行或不一致時回傳 `null`：判定結果可能和當機前不同，所以不讀回這個活動。
   */
  private async readEvents(activity: Activity): Promise<ActivityEvent[] | null> {
    const file = `${activity.id}${EVENTS_SUFFIX}`;
    const result = await readJsonLines(this.eventsPath(activity.id), ActivityEventSchema);
    if (result.kind === 'invalid') {
      this.logger.warn({ file, line: result.line }, '活動的事件紀錄有無效的行，已略過這個活動');
      return null;
    }
    if (result.tail === 'incomplete') {
      // 只記錄檔名，不記錄內容（可能含答案，憲章原則五）。
      await truncateFile(this.eventsPath(activity.id), result.validBytes);
      this.logger.warn({ file, events: result.values.length }, '活動的事件紀錄最後一行不完整，已截掉這一行');
    }
    const problem = findEventProblem(activity, result.values);
    if (problem !== null) {
      this.logger.warn({ file, problem }, '活動的事件紀錄不一致，已略過這個活動');
      return null;
    }
    return result.values;
  }

  private async read(id: string): Promise<Activity | null> {
    const file = `${id}.json`;
    let parsed: Activity | null;
    try {
      parsed = await readJsonFile(join(this.dir, file), ActivitySchema);
    } catch (error) {
      if (!(error instanceof JsonFileError)) throw error;
      this.logger.warn({ file, reason: error.reason }, '活動檔案格式不正確，已略過');
      return null;
    }
    if (parsed !== null && parsed.id !== id) {
      this.logger.warn({ file, id: parsed.id }, '活動檔名與內容的編號不一致，已略過');
      return null;
    }
    return parsed;
  }
}

/** 事件紀錄的驗證規則（003 data-model）；回傳可以寫進 log 的說明（不含答案），沒有問題時回傳 `null`。 */
function findEventProblem(activity: Activity, events: readonly ActivityEvent[]): string | null {
  const groupIds = new Set(activity.groups.map((group) => group.id));
  const submissionIds = new Set<string>();
  for (const [index, event] of events.entries()) {
    if (event.seq !== index + 1) return `第 ${index + 1} 筆的序號是 ${event.seq}，應該是 ${index + 1}`;
    if (!groupIds.has(event.groupId)) return `序號 ${event.seq} 的組別 ${event.groupId} 不在活動中`;
    if (submissionIds.has(event.submissionId)) return `序號 ${event.seq} 的提交編號重複`;
    submissionIds.add(event.submissionId);
  }
  return null;
}
  const question = roundQuestion(activity, questionNumber);
  if (question === null) return 'QUESTION_NOT_IN_ROUND';
  if (acceptedSubmission(events, groupId, questionNumber) !== null) return 'ALREADY_SUBMITTED';
  const [problem] = checkAnswers(subQuestionLabels(question), answers).problems;
  if (problem === undefined) return null;
  switch (problem.kind) {
    case 'count-mismatch':
      return 'ANSWER_COUNT_MISMATCH';
    case 'empty':
      return question.type === 'single' ? 'ANSWER_EMPTY' : 'GROUP_INCOMPLETE';
    case 'too-long':
      return 'ANSWER_TOO_LONG';
  }
}

/**
 * 某個拒收原因的 `details`。網路重送時也用它重現第一次的回覆（r
…（以下省略 2586 字元）
```

### 執行指令：Update event validation, TIME_UP rejection and test typing　2026-11-29 19:41:30

```bash
python3 - <<'EOF'
def edit(p, pairs):
    s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        assert s.count(old)==1,(p,old[:60],s.count(old))
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)
edit('server/src/activities/json-file-activity-repository.ts',[
("""/** 事件紀錄的驗證規則（003 data-model）；回傳可以寫進 log 的說明（不含答案），沒有問題時回傳 `null`。 */
function findEventProblem(activity: Activity, events: readonly ActivityEvent[]): string | null {
  const groupIds = new Set(activity.groups.map((group) => group.id));
  const submissionIds = new Set<string>();
  for (const [index, event] of events.entries()) {
    if (event.seq !== index + 1) return `第 ${index + 1} 筆的序號是 ${event.seq}，應該是 ${index + 1}`;
    if (!groupIds.has(event.groupId)) return `序號 ${event.seq} 的組別 ${event.groupId} 不在活動中`;
    if (submissionIds.has(event.submissionId)) return `序號 ${event.seq} 的提交編號重複`;""","""/**
 * 事件紀錄的驗證規則（003 data-model；006 的判錯事件另外檢查題號在本回合）；回傳可以寫進 log 的說明（不含答案），
 * 沒有問題時回傳 `null`。
 */
function findEventProblem(activity: Activity, events: readonly ActivityEvent[]): string | null {
  const groupIds = new Set(activity.groups.map((group) => group.id));
  const roundNumbers = new Set(activity.rounds.flatMap((round) => round.questionNumbers));
  const submissionIds = new Set<string>();
  for (const [index, event] of events.entries()) {
    if (event.seq !== index + 1) return `第 ${index + 1} 筆的序號是 ${event.seq}，應該是 ${index + 1}`;
    if (!groupIds.has(event.groupId)) return `序號 ${event.seq} 的組別 ${event.groupId} 不在活動中`;
    if (event.kind === 'judgment') {
      if (!roundNumbers.has(event.questionNumber)) return `序號 ${event.seq} 的判錯題號 ${event.questionNumber} 不在本回合`;
      continue;
    }
    if (submissionIds.has(event.submissionId)) return `序號 ${event.seq} 的提交編號重複`;"""),
])
edit('server/src/buzzing/submission-rules.ts',[
("""  /** 送出時的原文，依小題順序。 */
  answers: readonly string[];
}""","""  /** 送出時的原文，依小題順序。 */
  answers: readonly string[];
  /** 伺服器收到的時間（006 FR-014）；沒有帶時不檢查時限（003 的單元測試）。 */
  receivedAt?: Date;
}"""),
("""  | { reason: 'SUBMISSION_NOT_OPEN' | 'SUBMISSION_CLOSED' | 'ANSWER_EMPTY'; details: null }""","""  | { reason: 'SUBMISSION_NOT_OPEN' | 'SUBMISSION_CLOSED' | 'TIME_UP' | 'ANSWER_EMPTY'; details: null }"""),
("""function rejectReason({ activity, events, groupId, questionNumber, answers }: SubmissionInput): RejectReason | null {
  if (activity.phase === 'preparing') return 'SUBMISSION_NOT_OPEN';
  if (activity.phase === 'ended') return 'SUBMISSION_CLOSED';""","""function rejectReason({ activity, events, groupId, questionNumber, answers, receivedAt }: SubmissionInput): RejectReason | null {
  if (activity.phase === 'preparing') return 'SUBMISSION_NOT_OPEN';
  if (activity.phase === 'ended') return 'SUBMISSION_CLOSED';
  // 006：自動結束的切換還沒處理時，晚於或等於結束時間點收到的提交也拒收（FR-014、research R-07）。
  if (activity.timer !== undefined && receivedAt !== undefined && receivedAt.getTime() >= Date.parse(activity.timer.endsAt)) return 'TIME_UP';"""),
("""    case 'SU
…（以下省略 1613 字元）
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Find rankingRuleFor usages　2026-11-29 19:41:54

```bash
grep -rn "rankingRuleFor" server/src server/tests | grep -v "^server/src/buzzing/ranking/index.ts" | head
```

結果：
```
server/src/results/activity-results.ts:12:import { rankingRuleFor } from '../buzzing/ranking';
server/src/results/activity-results.ts:52:  const rankings = rankingRuleFor(activity).rank({ events, questionNumbers: currentRound(activity).questionNumbers, groups: activity.groups });
server/src/buzzing/answer-views.ts:14:import { rankingRuleFor } from './ranking';
server/src/buzzing/answer-views.ts:71:  const rankings = rankingRuleFor(activity).rank({ events, questionNumbers: currentRound(activity).questionNumbers, groups: activity.groups });
server/tests/unit/buzzing/cap-rule.test.ts:3:import { capRule, rankingRuleFor, speedRule } from '../../../src/buzzing/ranking';
server/tests/unit/buzzing/cap-rule.test.ts:148:  it('rankingRuleFor 依活動保存的規則選擇', () => {
server/tests/unit/buzzing/cap-rule.test.ts:149:    expect(rankingRuleFor(activityInPhase('running', { rankingRule: 'cap' }))).toBe(capRule);
server/tests/unit/buzzing/cap-rule.test.ts:150:    expect(rankingRuleFor(activityInPhase('running'))).toBe(speedRule);
server/tests/unit/buzzing/answer-views.test.ts:4:import { rankingRuleFor } from '../../../src/buzzing/ranking';
server/tests/unit/buzzing/answer-views.test.ts:104:    it('成功組與 rankingRuleFor(activity).rank 的結果相同', () => {
```

### 執行指令：Add judgment overlay to the ranking rules　2026-11-29 19:42:18

```bash
cat > server/src/buzzing/ranking/judgments.ts <<'EOF'
import { type ActivityEvent, type NoWinnerReason, type RankingNote, activeJudgments, judgmentKey } from '@buzzer/shared';
import type { QuestionRanking, RankingEntry } from './ranking-rule';

/**
 * 006 判錯後的結果（research R-02、FR-002、FR-003、FR-006，純函式）。
 *
 * 輸入是原規則（純速度或均分上限）算出的每題順位，以及完整的事件紀錄（含判錯與取消判錯）。
 * 沒有任何判錯時原樣回傳，所以 003～005 的結果完全不變。有判錯時：
 * 1. 依原結果計算每組目前的成功題數；
 * 2. 依回合題目順序，只處理「有組別被判錯」的題目：先從計數扣掉該題原本的成功組，再依原始順位找第一個
 *    「沒有被判錯、而且（均分上限下）目前成功題數小於上限」的組當成功組並加回計數；
 * 3. 其他題目的成功組不變（FR-006 的讀法）。
 * 被判錯的提交 `judgedWrong`、沒有最終順位、說明「老師判錯」；因上限跳過的說明與 005 相同；新的成功組說明遞補的原因。
 * 結果只依賴事件紀錄與規則，取消判錯後與從來沒有判錯時相同（FR-007、FR-008）。
 */
export function applyJudgments(rankings: QuestionRanking[], events: readonly ActivityEvent[], cap: number | null): QuestionRanking[] {
  const judged = activeJudgments(events);
  if (judged.size === 0) return rankings;

  const wins = new Map<string, number>();
  const addWin = (groupId: string, delta: number) => wins.set(groupId, (wins.get(groupId) ?? 0) + delta);
  for (const ranking of rankings) if (ranking.winner !== null) addWin(ranking.winner.groupId, 1);

  return rankings.map((ranking) => {
    const isJudged = (entry: RankingEntry) => judged.has(judgmentKey(ranking.questionNumber, entry.groupId));
    if (!ranking.entries.some(isJudged)) return ranking;
    if (ranking.winner !== null) addWin(ranking.winner.groupId, -1);

    const judgedWrongGroupIds: string[] = [];
    const skippedGroupIds: string[] = [];
    let winner: RankingEntry | null = null;
    let finalPosition = 0;
    const atCap = (groupId: string) => cap !== null && (wins.get(groupId) ?? 0) >= cap;

    const entries = ranking.entries.map((entry): RankingEntry => {
      const { judgedWrong: _previous, ...base } = entry;
      if (isJudged(entry)) {
        judgedWrongGroupIds.push(entry.groupId);
        return { ...base, finalPosition: null, success: false, note: { kind: 'judged-wrong' }, judgedWrong: true };
      }
      if (cap !== null && atCap(entry.groupId)) {
        if (winner === null) skippedGroupIds.push(entry.groupId);
        return { ...base, finalPosition: null, success: false, note: { kind: 'skipped', groupId: entry.groupId, cap } };
      }
      finalPosition += 1;
      if (winner !== null) return { ...base, finalPosition, success: false, note: null };
      const note: RankingNote | null =
        judgedWrongGroupIds.length === 0 && skippedGroupIds.length === 0
          ? null
          : judgedWrongGroupIds.length === 0
            ? { kind: 'substitute', skippedGroupIds: [...skippedGroupIds] }
            : { kind: 'substitute', skippedGroupIds: [...skippedGroupIds], judgedWrongGroupIds: [...judgedWrongGroupIds] };
      winner = { ...base, finalPosition, success: true, note };
      addWin(entry.groupId, 1);
      return winner;
    });

    const chosen = winner as RankingEntry | null;
    const noWinnerReason: NoWinnerReason | null =
      chosen === null && entries.length > 0 ? { kin
…（以下省略 3120 字元）
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Read teacherAnswers in answer views　2026-11-29 19:42:33

```bash
sed -n 60,91p server/src/buzzing/answer-views.ts
```

結果：
```
/**
 * 老師的「題 × 組」矩陣（FR-019）：依回合題目順序每題一筆，順位與成功組由活動選定的排名規則計算（R-06，不保存）。
 * 被拒收的提交不出現；還沒送出的組別不在 `entries` 中。005 起每一格另有最終順位、是否跳過與說明句子，
 * 每題另有沒有成功組的原因（005 FR-010、FR-011、FR-015）；句子依活動的組名產生（005 research R-05）。
 */
export function teacherAnswers(state: ActivityState): TeacherQuestionAnswers[] {
  const { activity, events } = state;
  const submissions = new Map(events.flatMap((event) => (event.kind === 'submission' ? [[event.seq, event] as const] : [])));
  const names = new Map(activity.groups.map((group) => [group.id, group.name]));
  const groupName = (groupId: string) => names.get(groupId);
  const rankings = rankingRuleFor(activity).rank({ events, questionNumbers: currentRound(activity).questionNumbers, groups: activity.groups });
  return rankings.map((ranking) => ({
    questionNumber: ranking.questionNumber,
    winnerGroupId: ranking.winner?.groupId ?? null,
    noWinnerNote: ranking.noWinnerReason === null ? null : describeNoWinnerReason(ranking.noWinnerReason, groupName),
    entries: ranking.entries.map((entry) => {
      const event = submissions.get(entry.seq);
      if (event === undefined) throw new Error(`找不到序號 ${entry.seq} 的提交`);
      return {
        groupId: entry.groupId,
        position: entry.position,
        finalPosition: entry.finalPosition,
        skipped: entry.note?.kind === 'skipped',
        note: entry.note === null ? null : describeRankingNote(entry.note, groupName),
        seq: entry.seq,
        answers: event.answers.map((answer) => answer.normalized),
        submittedAt: event.receivedAt,
      };
    }),
  }));
}
```

### 執行指令：Carry judgedWrong into results and read cap-rule test helpers　2026-11-29 19:42:39

```bash
python3 - <<'EOF'
def edit(p, pairs):
    s=open(p,encoding='utf-8').read()
    for old,new in pairs:
        assert s.count(old)==1,(p,old[:60],s.count(old))
        s=s.replace(old,new)
    open(p,'w',encoding='utf-8').write(s)
edit('server/src/buzzing/answer-views.ts',[("""        answers: event.answers.map((answer) => answer.normalized),
        submittedAt: event.receivedAt,
      };
    }),
  }));""","""        answers: event.answers.map((answer) => answer.normalized),
        submittedAt: event.receivedAt,
        // 006：被判錯時才加上，沒有判錯時矩陣與 003～005 相同。
        ...(entry.judgedWrong === true ? { judgedWrong: true as const } : {}),
      };
    }),
  }));""")])
edit('server/src/results/activity-results.ts',[
("""  answers: string[];
  submittedAt: string;
}""","""  answers: string[];
  submittedAt: string;
  /** 006：老師判錯時才有。 */
  judgedWrong?: true;
}"""),
("""        answers: event.answers.map((answer) => answer.normalized),
        submittedAt: event.receivedAt,
      };
    });""","""        answers: event.answers.map((answer) => answer.normalized),
        submittedAt: event.receivedAt,
        ...(entry.judgedWrong === true ? { judgedWrong: true as const } : {}),
      };
    });"""),
("""    ranking: result.entries.map((entry) => ({ groupId: entry.groupId, position: entry.position })),""","""    // 006：被判錯的組只多一個標示，仍然沒有答案（FR-004、004 FR-002）。
    ranking: result.entries.map((entry) => ({ groupId: entry.groupId, position: entry.position, ...(entry.judgedWrong === true ? { judgedWrong: true as const } : {}) })),"""),
])
EOF
mkdir -p server/tests/unit/ranking && sed -n 1,60p server/tests/unit/buzzing/cap-rule.test.ts
```

結果：
```
import { type ActivityEvent, type Group, capFor } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { capRule, rankingRuleFor, speedRule } from '../../../src/buzzing/ranking';
import type { QuestionRanking } from '../../../src/buzzing/ranking';
import { activityInPhase } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';
import { seededRandom } from '../../helpers/seeded-random';

const groupsOf = (count: number): Group[] => Array.from({ length: count }, (_, index) => ({ id: `g${index + 1}`, order: index + 1, name: `第 ${index + 1} 組` }));
const questionsOf = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
const rejected = { kind: 'rejected', reason: 'ALREADY_SUBMITTED' } as const;

/** 依給定順序產生被接受的提交，序號從 1 起。 */
function inOrder(submissions: readonly [groupId: string, questionNumber: number][]): ActivityEvent[] {
  return submissions.map(([groupId, questionNumber], index) => submissionEvent({ seq: index + 1, groupId, questionNumber }));
}

const winnersOf = (rankings: readonly QuestionRanking[]) => rankings.map((ranking) => ranking.winner?.groupId ?? null);

/** spec US2 的範例：4 題、2 組，上限 2。 */
const EXAMPLE = inOrder([
  ['g1', 1],
  ['g2', 1],
  ['g1', 2],
  ['g2', 2],
  ['g1', 3],
  ['g2', 3],
  ['g2', 4],
]);

describe('均分上限規則（005 FR-005～FR-008、research R-03、spec US2）', () => {
  it('範例（情境 1、2）：純速度第 1 組成功第 1～3 題；均分上限第 3 題第 1 組跳過、由第 2 組遞補（SC-001）', () => {
    const input = { events: EXAMPLE, questionNumbers: questionsOf(4), groups: groupsOf(2) };
    expect(winnersOf(speedRule.rank(input))).toEqual(['g1', 'g1', 'g1', 'g2']);

    const result = capRule.rank(input);
    expect(winnersOf(result)).toEqual(['g1', 'g1', 'g2', 'g2']);
    expect(result[0]?.entries).toEqual([
      { groupId: 'g1', seq: 1, position: 1, finalPosition: 1, success: true, note: null },
      { groupId: 'g2', seq: 2, position: 2, finalPosition: 2, success: false, note: null },
    ]);
    expect(result[2]).toEqual({
      questionNumber: 3,
      entries: [
        { groupId: 'g1', seq: 5, position: 1, finalPosition: null, success: false, note: { kind: 'skipped', groupId: 'g1', cap: 2 } },
        { groupId: 'g2', seq: 6, position: 2, finalPosition: 1, success: true, note: { kind: 'substitute', skippedGroupIds: ['g1'] } },
      ],
      winner: { groupId: 'g2', seq: 6 },
      noWinnerReason: null,
    });
    expect(result[3]?.entries).toEqual([{ groupId: 'g2', seq: 7, position: 1, finalPosition: 1, success: true, note: null }]);
  });

  it('情境 3：5 題、2 組（上限 3）', () => {
    const events = inOrder([
      ['g1', 1],
      ['g1', 2],
      ['g1', 3],
      ['g1', 4],
      ['g2', 1],
```

### 執行指令：Write and run judgment ranking tests　2026-11-29 19:43:04

```bash
rmdir server/tests/unit/ranking; cat > server/tests/unit/buzzing/judgments.test.ts <<'EOF'
import type { ActivityEvent, Group } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { rankingRuleFor } from '../../../src/buzzing/ranking';
import type { QuestionRanking } from '../../../src/buzzing/ranking';
import { activityInPhase } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';

const groupsOf = (count: number): Group[] => Array.from({ length: count }, (_, index) => ({ id: `g${index + 1}`, order: index + 1, name: `第 ${index + 1} 組` }));
const teacher = { kind: 'teacher' as const, teacherSessionId: '11111111-1111-4111-8111-111111111111' };

/** 依給定順序產生事件，序號從 1 起：`[組, 題]` 是被接受的提交，`['judge' | 'undo', 題, 組]` 是判錯事件。 */
type Step = readonly [groupId: string, questionNumber: number] | readonly ['judge' | 'undo', number, string];
function events(steps: readonly Step[]): ActivityEvent[] {
  return steps.map((step, index): ActivityEvent => {
    const seq = index + 1;
    if (step[0] === 'judge' || step[0] === 'undo') {
      return { kind: 'judgment', seq, at: '2026-11-29T12:00:00.000Z', questionNumber: step[1], groupId: step[2] as string, action: step[0] === 'judge' ? 'mark-wrong' : 'undo', by: teacher };
    }
    return submissionEvent({ seq, groupId: step[0], questionNumber: step[1] as number });
  });
}

function rank(rule: 'speed' | 'cap', steps: readonly Step[], groupCount = 3, questionCount = 4): QuestionRanking[] {
  const activity = activityInPhase('ended', { rankingRule: rule });
  return rankingRuleFor(activity).rank({ events: events(steps), questionNumbers: Array.from({ length: questionCount }, (_, i) => i + 1), groups: groupsOf(groupCount) });
}
const winners = (rankings: readonly QuestionRanking[]) => rankings.map((ranking) => ranking.winner?.groupId ?? null);

/** spec US1 的範例：第 1 題依序第 2 組、第 1 組、第 3 組；第 4 題只有第 3 組。 */
const US1: Step[] = [
  ['g2', 1],
  ['g1', 1],
  ['g3', 1],
  ['g3', 4],
];

describe('判錯遞補（006 FR-002～FR-005、research R-02）', () => {
  it('情境 1：第 2 組判錯後由第 1 組遞補，第 2 組標示判錯、沒有最終順位（SC-001）', () => {
    const result = rank('speed', [...US1, ['judge', 1, 'g2']]);
    expect(winners(result)).toEqual(['g1', null, null, 'g3']);
    expect(result[0]?.entries).toEqual([
      { groupId: 'g2', seq: 1, position: 1, finalPosition: null, success: false, note: { kind: 'judged-wrong' }, judgedWrong: true },
      { groupId: 'g1', seq: 2, position: 2, finalPosition: 1, success: true, note: { kind: 'substitute', skippedGroupIds: [], judgedWrongGroupIds: ['g2'] } },
      { groupId: 'g3', seq: 3, position: 3, finalPosition: 2, success: false, note: null },
    ]);
  });

  it('情境 2：再把第 1 組判錯，由第 3 組遞補', () => {
    expect(winners(rank('speed', [...US1, ['judge', 1, 'g2'], ['judge', 1, 'g1']]))[0]).toBe('g3');
  });

  it('情境 3：只有一組送出的題目被判錯後沒有成功組，說明原因（SC-002）', () => {
    const result = rank('speed', [...US1, ['judge', 4, 'g3']]);
    expect(result[3]?.winner).toBeNu
…（以下省略 3043 字元）
```

結果：
```
      Tests  21 passed (21)
```

