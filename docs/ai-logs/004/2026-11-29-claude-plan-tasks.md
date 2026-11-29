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
  server/src/buzzing/ranking/speed-rule.ts
  server/src/buzzing/submission-rules.ts
  server/src/config.ts
  server/src/fairness/fairness-handlers.ts
  server/src/fairness/fairness-service.ts
  server/src/fairness/messages.ts
  server/src/guided-notes/cell-grid.ts
  server/src/guided-notes/google-auth.ts
  server/src/guided-notes/google-sheets-source.ts
  server/src/guided-notes/google-sheets-url.ts
  server/src/guided-notes/parser/checks.ts
  server/src/guided-notes/parser/header.ts
  server/src/guided-notes/parser/index.ts
  server/src/guided-notes/parser/issues.ts
  server/src/guided-notes/parser/marker.ts
  server/src/guided-notes/parser/messages.ts
  server/src/guided-notes/parser/options.ts
  server/src/guided-notes/parser/question-number.ts
  server/src/guided-notes/parser/scan.ts
  server/src/guided-notes/parser/text.ts
  server/src/guided-notes/source.ts
  server/src/guided-notes/xlsx-source.ts
  server/src/http/api-error.ts
  server/src/http/error-handler.ts
  server/src/http/messages.ts
  server/src/http/request-log.ts
  server/src/http/static-web.ts
  server/src/import/import-routes.ts
  server/src/import/import-service.ts
  server/src/import/messages.ts
  server/src/import/preview-store.ts
  server/src/index.ts
  server/src/logger.ts
  server/src/question-sets/json-file-question-set-repository.ts
  server/src/question-sets/question-set-repository.ts
  server/src/question-sets/question-set-routes.ts
  server/src/random.ts
  server/src/realtime/activity-channel.ts
  server/src/realtime/broadcaster.ts
  server/src/realtime/presence.ts
  server/src/realtime/rooms.ts
  server/src/realtime/socket.ts
  server/src/server.ts
  server/src/storage/json-file.ts
  server/src/storage/jsonl-file.ts
  server/src/teacher-auth/messages.ts
  server/src/teacher-auth/teacher-auth-middleware.ts
  server/src/teacher-auth/teacher-auth.ts
  server/src/teacher-auth/teacher-pin.ts
  server/src/teacher-auth/teacher-session-routes.ts
  shared/src/activity.ts
  shared/src/answers.ts
  shared/src/api/activities.ts
  shared/src/api/errors.ts
  shared/src/api/imp
…（以下省略 1966 字元）
```

### 執行指令：　2026-11-29 14:05:11

```bash
cat server/src/activities/snapshots.ts | head -200; wc -l server/src/buzzing/answer-views.ts shared/src/realtime.ts shared/src/buzzing.ts shared/src/activity.ts server/src/buzzing/ranking/*.ts
```

結果：
```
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
import type { ActivityState } from './activity-service';
import { currentRound, roundQuestions, subQuestionLabels } from './rounds';

/**
 * 狀態快照（002 data-model「狀態快照」）：純函式，依角色只放該角色可以看到的資料。
 * 003 起輸入是活動加上事件紀錄（`ActivityState`），版本號依角色計算（003 research R-08）；
 * 004～006 在這裡加入各自的欄位。
 */

/**
 * 依角色的版本號（003 data-model「版本號」、005 data-model）。三個公式都只會遞增，重新啟動後由保存的資料重算出相同的值；
 * 沒有提交時都等於 002 的 `activity.revision`（活動檔每保存一次加 1：階段切換、題目敘述切換、規則更改）。
 */

/** 老師版：任何改變（含被拒收的提交）都遞增。 */
export function teacherRevision(state: ActivityState): number {
  return state.activity.revision + state.events.length;
}

/**
 * 學生版：只隨這一組看得到的變化遞增（階段切換、題目敘述切換、規則更改、本組被接受的提交）。
 * 不能用老師版的版本號：版本號跳了多少就等於全班送出了幾次，會透露別組的作答狀況（R9）。
 */
export function studentRevision(state: ActivityState, groupId: string): number {
  const { activity, events } = state;
  const accepted = events.filter((event) => event.kind === 'submission' && event.groupId === groupId && event.outcome.kind === 'accepted').length;
  return 1 + activity.transitions.length + activity.questionTextToggles.length + activity.rankingRuleChanges.length + accepted;
}

/** 大螢幕版：只隨階段切換與規則更改遞增（004 加入已送出組數時調整）。 */
export function screenRevision(state: ActivityState): number {
  return 1 + state.activity.transitions.length + state.activity.rankingRuleChanges.length;
}

/** 本次採用的規則與每組最多成功的題數（005 FR-003）：上限依本回合的題數與組數計算，與均分上限規則用同一個函式。 */
export function rankingRuleView(activity: Activity): RankingRuleView {
  if (activity.rankingRule === 'speed') return { id: 'speed', cap: null };
  return { id: 'cap', cap: capFor(currentRound(activity).questionNumbers.length, activity.groups.length) };
}

/** 三種角色都看得到的公開資訊（不含題目敘述）；版本號由呼叫端依角色決定。 */
export function publicView(activity: Activity, revision: number, serverTime: Date) {
  return {
    activityId: activity.id,
    code: activity.code,
    name: activity.name,
    phase: activity.phase,
    groups: activity.groups.map((group) => ({ id: group.id, order: group.order, name: group.name })),
    round: {
      id: currentRound(activity).id,
      questions: roundQuestions(activity).map((question) => ({
        number: question.number,
        type: question.type,
        subQuestionCount: question.subQuestions.length,
        subQuestionLabels: subQuestionLabels(question),
      })),
    },
    rankingRule: rankingRuleView(activity),
    revision,
    serverTime: serverTime.toISOString(),
  };
}

/** 沒有任何學生在線上時的人數（每組 0）。 */
export function emptyPresence(activity: Activity): Presence {
  return { activityId: activity.id, online: Object.fromEntries(activity.groups.map((group) => [group.id, 0])) };
}

/** 老師版：公開資訊加上題目敘述、建立時間、切換紀錄、題目集名稱、各組線上人數與「題 × 組」矩陣。 */
export function toTeacherSnapshot(state: ActivityState, p
…（以下省略 2106 字元）
```

### 執行指令：　2026-11-29 14:05:14

```bash
cat server/src/buzzing/answer-views.ts server/src/buzzing/ranking/ranking-rule.ts server/src/buzzing/ranking/index.ts; sed -n 1,80p shared/src/buzzing.ts
```

結果：
```
import {
  type Activity,
  type ActivityEvent,
  type MyAnswer,
  type Question,
  type QuestionText,
  type SubmissionEvent,
  type TeacherQuestionAnswers,
  describeNoWinnerReason,
  describeRankingNote,
} from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { currentRound, roundQuestions } from '../activities/rounds';
import { rankingRuleFor } from './ranking';

/**
 * 作答狀態的檢視（003 research R-08，純函式）。
 *
 * 可見性規則：學生看得到的作答資料一律經過 `toMyAnswer` 產生，只有題號、正規化後的答案與伺服器收到的時間；
 * 序號、順位、成功與否、被拒收的提交與其他組的資料都不會出現在學生版（FR-020、R9）。
 * 老師的「題 × 組」矩陣由 `teacherAnswers` 產生，只放進老師版快照。
 */

/** 某組某題被接受的提交；最多一筆（FR-008），沒有時為 `null`。 */
export function acceptedSubmission(events: readonly ActivityEvent[], groupId: string, questionNumber: number): SubmissionEvent | null {
  return (
    events.find(
      (event): event is SubmissionEvent =>
        event.kind === 'submission' && event.outcome.kind === 'accepted' && event.groupId === groupId && event.questionNumber === questionNumber,
    ) ?? null
  );
}

/** 學生看得到的本組作答狀態：不帶序號與順位（FR-020）。 */
export function toMyAnswer(event: SubmissionEvent): MyAnswer {
  return { questionNumber: event.questionNumber, answers: event.answers.map((answer) => answer.normalized), submittedAt: event.receivedAt };
}

/** 本組被接受的提交，依回合題目順序。 */
export function myAnswers(state: ActivityState, groupId: string): MyAnswer[] {
  return roundQuestions(state.activity).flatMap((question) => {
    const accepted = acceptedSubmission(state.events, groupId, question.number);
    return accepted === null ? [] : [toMyAnswer(accepted)];
  });
}

/** 001 的題目敘述是字串，沒有擷取到時為空字串；畫面與快照以 `null` 表示（003 data-model「QuestionText」）。 */
export function questionDescription(question: Question): string | null {
  return question.description === '' ? null : question.description;
}

/** 每題的題目敘述與各小題的敘述，依回合題目順序（「顯示題目敘述」開啟時送給學生，FR-002）。 */
export function questionTexts(activity: Activity): QuestionText[] {
  return roundQuestions(activity).map((question) => ({
    number: question.number,
    description: questionDescription(question),
    subQuestions: question.subQuestions.map((sub) => (sub.description === '' ? null : sub.description)),
  }));
}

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
    questionNumber: ranking.
…（以下省略 5992 字元）
```

### 執行指令：　2026-11-29 14:05:17

```bash
sed -n 1,233p shared/src/realtime.ts | grep -v "^\s*$"
```

結果：
```
import { z } from 'zod';
import { ActivityCodeSchema, GroupIdSchema, PhaseSchema, PhaseTransitionSchema } from './activity';
import { ApiErrorCodeSchema } from './api/errors';
import type { SetQuestionTextRequest, SubmitAnswerRequest } from './buzzing';
import { RankingRuleIdSchema, type SetRankingRuleRequest } from './fairness';
import { QuestionTypeSchema } from './guided-notes';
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
const labelsMatchCount = (question: { subQuestionCount: number; subQuestionLabels: unknown[] }) =>
 
…（以下省略 6642 字元）
```

### 執行指令：　2026-11-29 14:05:21

```bash
sed -n 1,200p server/src/realtime/broadcaster.ts | grep -v "^\s*$" | head -120; grep -n "broadcast" server/src/buzzing/buzzing-service.ts | head
```

結果：
```
import type { TeacherSnapshot } from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { toScreenSnapshot, toStudentSnapshot, toTeacherSnapshot } from '../activities/snapshots';
import type { PresenceTracker } from './presence';
import { groupRoom, screenRoom, teacherRoom } from './rooms';
import type { RealtimeServer } from './socket';
export interface BroadcastResult {
  /** 送給老師房間的快照；切換階段的回覆使用同一份，內容與廣播相同。 */
  teacher: TeacherSnapshot;
}
/**
 * 廣播對象（003 research R-08）：階段切換與題目敘述切換送給所有人；被接受的提交只送給老師與送出的那一組，
 * 其他組與大螢幕收不到任何訊息，連「有人送出了」都不知道（R9）。
 */
export type BroadcastAudience = 'everyone' | { teacherAndGroup: string };
/** 改變活動狀態的服務在保存成功後呼叫（contracts/realtime.md「廣播」）。 */
export interface ActivityBroadcast {
  broadcast(state: ActivityState, audience: BroadcastAudience): BroadcastResult;
}
/**
 * 產生老師版 1 份、每組學生版各 1 份、大螢幕版 1 份快照，依廣播對象送到對應房間（002 research R-03、R-05）。
 * 沒有包含所有學生的房間，學生只會收到自己組別的快照。即時通道建立後才 `attach`，在那之前只產生不送出
 * （只測 HTTP API 時）。
 */
export class ActivityBroadcaster implements ActivityBroadcast {
  #io: RealtimeServer | null = null;
  readonly #presence: PresenceTracker;
  readonly #clock: () => Date;
  constructor(presence: PresenceTracker, clock: () => Date) {
    this.#presence = presence;
    this.#clock = clock;
  }
  attach(io: RealtimeServer): void {
    this.#io = io;
  }
  broadcast(state: ActivityState, audience: BroadcastAudience): BroadcastResult {
    const { activity } = state;
    const serverTime = this.#clock();
    const teacher = toTeacherSnapshot(state, this.#presence.countsFor(activity), serverTime);
    const io = this.#io;
    if (io !== null) {
      io.to(teacherRoom(activity.id)).emit('teacher:snapshot', teacher);
      const groups = audience === 'everyone' ? activity.groups : activity.groups.filter((group) => group.id === audience.teacherAndGroup);
      for (const group of groups) {
        io.to(groupRoom(activity.id, group.id)).emit('student:snapshot', toStudentSnapshot(state, group.id, serverTime));
      }
      if (audience === 'everyone') io.to(screenRoom(activity.id)).emit('screen:snapshot', toScreenSnapshot(state, serverTime));
    }
    return { teacher };
  }
}
87:      return { change: { event, broadcast: null }, result: { kind: 'rejected', rejection: decision.rejection, seq } };
89:    return { change: { event, broadcast: { teacherAndGroup: member.groupId } }, result: { kind: 'accepted', answer: toMyAnswer(event), seq } };
108:      return { change: { activity: next, broadcast: 'everyone' }, result: null };
110:    if (outcome.broadcast !== null) {
112:      return outcome.broadcast.teacher;
```

### 執行指令：　2026-11-29 14:05:46

```bash
cat server/src/guided-notes/google-auth.ts | grep -v "^\s*$" | head -120
```

結果：
```
import { readFileSync, statSync } from 'node:fs';
import type { GoogleDisabledReason } from '@buzzer/shared';
import { sheets } from '@googleapis/sheets';
import { GoogleAuth } from 'google-auth-library';
import type { Logger } from '../logger';
import { GoogleSheetsSource, type SheetsClient } from './google-sheets-source';
import type { GuidedNotesSource } from './source';
/** 本子功能只要求唯讀權限，從權限層面保證不會修改試算表（FR-005）。004 需要寫入時另外建立用戶端。 */
export const SHEETS_READONLY_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
export type GoogleImportStatus =
  | { enabled: true; serviceAccountEmail: string; credentialsPath: string }
  | { enabled: false; reason: GoogleDisabledReason };
/** 匯入服務使用的 Google 介面；測試以假物件取代。 */
export interface GoogleImport {
  readonly status: GoogleImportStatus;
  /** 建立讀取這份試算表的來源；Google 匯入停用時拋出錯誤（呼叫前先檢查 `status`）。 */
  source(spreadsheetId: string): GuidedNotesSource;
}
/**
 * 檢查服務帳號金鑰檔（FR-006）：只確認格式並取出 `client_email`，
 * 金鑰檔的其他內容不保存、不記錄、不回傳（research R-08、憲章原則五）。
 */
export function inspectGoogleCredentials(credentialsPath: string | null): GoogleImportStatus {
  if (credentialsPath === null) {
    return { enabled: false, reason: 'NO_CREDENTIALS' };
  }
  let isFile: boolean;
  try {
    isFile = statSync(credentialsPath).isFile();
  } catch {
    return { enabled: false, reason: 'CREDENTIALS_FILE_MISSING' };
  }
  if (!isFile) {
    return { enabled: false, reason: 'CREDENTIALS_INVALID' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(credentialsPath, 'utf8'));
  } catch {
    return { enabled: false, reason: 'CREDENTIALS_INVALID' };
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('type' in parsed) ||
    parsed.type !== 'service_account' ||
    !('client_email' in parsed) ||
    typeof parsed.client_email !== 'string' ||
    parsed.client_email === '' ||
    !('private_key' in parsed) ||
    typeof parsed.private_key !== 'string'
  ) {
    return { enabled: false, reason: 'CREDENTIALS_INVALID' };
  }
  return { enabled: true, serviceAccountEmail: parsed.client_email, credentialsPath };
}
/** 依設定建立 Google 匯入；啟動時記錄是否啟用與服務帳號 email（或停用原因）。 */
export function createGoogleImport(credentialsPath: string | null, logger: Logger): GoogleImport {
  const status = inspectGoogleCredentials(credentialsPath);
  if (status.enabled) {
    logger.info({ serviceAccountEmail: status.serviceAccountEmail }, 'Google 試算表匯入已啟用');
  } else {
    logger.warn({ reason: status.reason }, 'Google 試算表匯入停用');
  }
  let client: SheetsClient | null = null;
  return {
    status,
    source(spreadsheetId) {
      if (!status.enabled) {
        throw new Error('Google 試算表匯入停用');
      }
      client ??= sheets({ version: 'v4', auth: new GoogleAuth({ keyFile: status.credentialsPath, scopes: [SHEETS_READONLY_SCOPE] }) });
      return new GoogleSheetsSource(client, spreadsheetId);
    },
  };
}
```

### 執行指令：　2026-11-29 14:05:49

```bash
grep -v "^\s*$" server/src/guided-notes/google-sheets-source.ts | head -150; grep -n "export" server/src/guided-notes/source.ts server/src/guided-notes/parser/index.ts server/src/guided-notes/cell-grid.ts | head -30
```

結果：
```
import type { CellValue } from '@buzzer/shared';
import type { sheets_v4 } from '@googleapis/sheets';
import { CellGrid, type MergedRange } from './cell-grid';
import { type GuidedNotesSource, type SheetSnapshot, SourceError, type WorkbookSnapshot } from './source';
/** 一次取得所有工作表的值與合併範圍，只要需要的欄位（research R-08）。 */
export const SPREADSHEET_FIELDS =
  'properties.title,sheets(properties(sheetId,title,index,hidden),merges,data(startRow,startColumn,rowData(values(effectiveValue,formattedValue))))';
/** Google 超過 15 秒沒有回應就視為逾時（spec 邊界情況）。 */
export const GOOGLE_TIMEOUT_MS = 15_000;
export type SpreadsheetData = sheets_v4.Schema$Spreadsheet;
export interface SpreadsheetsGetParams {
  spreadsheetId: string;
  includeGridData: true;
  fields: string;
}
/** sheets 用戶端中本來源用到的部分；`@googleapis/sheets` 的用戶端符合這個介面，測試可以換成假物件。 */
export interface SheetsClient {
  spreadsheets: {
    get(params: SpreadsheetsGetParams, options?: { timeout?: number; signal?: AbortSignal }): Promise<{ data: SpreadsheetData }>;
  };
}
export interface GoogleSheetsSourceOptions {
  timeoutMs?: number;
}
/**
 * 讀取 Google 試算表（contracts/guided-notes-source.md）。一次呼叫 `spreadsheets.get`，
 * 把 Google 的格式轉成與 xlsx 來源相同的儲存格網格。只用唯讀權限，不會修改試算表（FR-005）。
 */
export class GoogleSheetsSource implements GuidedNotesSource {
  private readonly client: SheetsClient;
  private readonly spreadsheetId: string;
  private readonly timeoutMs: number;
  constructor(client: SheetsClient, spreadsheetId: string, options: GoogleSheetsSourceOptions = {}) {
    this.client = client;
    this.spreadsheetId = spreadsheetId;
    this.timeoutMs = options.timeoutMs ?? GOOGLE_TIMEOUT_MS;
  }
  async readWorkbook(): Promise<WorkbookSnapshot> {
    const data = await this.fetch();
    const sheets = [...(data.sheets ?? [])].sort((a, b) => (a.properties?.index ?? 0) - (b.properties?.index ?? 0));
    return {
      title: data.properties?.title ?? '',
      sheets: sheets.map(toSheetSnapshot),
    };
  }
  private async fetch(): Promise<SpreadsheetData> {
    const controller = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new SourceError('timeout', `Google 超過 ${this.timeoutMs} 毫秒沒有回應`));
      }, this.timeoutMs);
    });
    try {
      const request = this.client.spreadsheets.get(
        { spreadsheetId: this.spreadsheetId, includeGridData: true, fields: SPREADSHEET_FIELDS },
        { timeout: this.timeoutMs, signal: controller.signal },
      );
      const response = await Promise.race([request, timeout]);
      return response.data;
    } catch (error) {
      throw toSourceError(error);
    } finally {
      clearTimeout(timer);
    }
  }
}
function toSheetSnapshot(sheet: sheets_v4.Schema$Sheet): SheetSnapshot {
  const name = sheet.properties?.title ?? '';
  const rows: CellValue[][] = [];
  for (const block of sheet.data ?? []) {
    const startRow = block.startR
…（以下省略 4064 字元）
```

### 執行指令：　2026-11-29 14:05:53

```bash
grep -v "^\s*$" shared/src/guided-notes.ts | sed -n 1,140p | grep -v "^\s*//" ; grep -n "value(\|get(\|cell(\|public\|^  [a-z][a-zA-Z]*(" server/src/guided-notes/cell-grid.ts | head; sed -n 15,40p server/src/guided-notes/parser/index.ts
```

結果：
```
import { z } from 'zod';
import { CellRefSchema } from './cell-ref';
/**
 * 學習單解析的共用型別（data-model.md）。伺服器的解析器產生這些資料，
 * 匯入預覽 API 與題目集檔案也直接使用，前後端共用同一份定義（research R-07）。
 */
const PositiveInt = z.number().int().positive();
const NonNegativeInt = z.number().int().nonnegative();
/** 儲存格的值。空字串一律存成 `null`；日期為序列數值；公式取計算結果。 */
export const CellValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
export type CellValue = z.infer<typeof CellValueSchema>;
/** 表頭定位：表頭模式，或 `{{答}}` 標記模式（FR-014）。 */
export const HeaderLayoutSchema = z
  .object({
    mode: z.enum(['header', 'marker']),
    headerRow: PositiveInt,
    numberColumn: PositiveInt,
    questionColumn: PositiveInt.nullable(),
    answerColumn: PositiveInt,
    answerColumnEnd: PositiveInt,
  })
  .refine((layout) => layout.answerColumnEnd >= layout.answerColumn, {
    message: 'answerColumnEnd 不可小於 answerColumn',
    path: ['answerColumnEnd'],
  });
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
export type Question = z.infer<typeof QuestionSchema>;
/** 解析訊息的代碼（data-model.md 的表格）。 */
export const IssueCodeSchema = z.enum([
  'HEADER_NOT_FOUND',
  'NO_QUESTIONS',
  'DUPLICATE_NUMBER',
  'NUMBER_GAP',
  'ANSWER_HAS_CONTENT',
  'EMPTY_DESCRIPTION',
  'NO_QUESTION_COLUMN',
  'UNRECOGNIZED_NUMBER',
  'ORPHAN_ROW',
  'ORPHAN_MARKER',
  'QUESTION_WITHOUT_MARKER',
]);
export type IssueCode = z.infer<typeof IssueCodeSchema>;
export const ParseIssueSchema = z.object({
  code: IssueCodeSchema,
  severity: z.enum(['error', 'warning']),
  /** 給老師看的繁體中文訊息：發生什麼事與下一步（憲章原則八）。 */
  message: z.string().min(1),
 
…（以下省略 2913 字元）
```

### 執行指令：　2026-11-29 14:06:04

```bash
grep -n "ANSWER_HAS_CONTENT\|firstEmpty\|answerCell" server/src/guided-notes/parser/scan.ts | head -20; grep -n "originalValue\|marker" server/src/guided-notes/parser/marker.ts | head -20
```

結果：
```
83:    let answerCell: Position = answerTopLeft;
93:      // 第一個空白格；都有內容時取第一個（由檢查產生 ANSWER_HAS_CONTENT）；沒有格子時作答格就是標籤格。
96:        answerCell = chosen;
106:      answerCell: ref(answerCell),
107:      originalValue: valueAt(answerCell),
26:export function hasMarker(grid: CellGrid, headerRow: number, marker: string): boolean {
28:    if (markerCells(grid, row, marker).length > 0) return true;
34:function markerCells(grid: CellGrid, row: number, marker: string): Position[] {
38:    if (typeof value === 'string' && containsMarker(value, marker)) cells.push({ row, column });
51:export function scanMarkerQuestions(grid: CellGrid, layout: HeaderLayout, marker: string): MarkerScanResult {
110:      originalValue: value,
131:    const markers = markerCells(grid, row, marker);
134:      for (const cell of markers) question.subQuestions.push(toSubQuestion(question, cell));
136:      skipping.skipped.push(...markers.map(ref));
137:    } else if (markers.length > 0) {
138:      for (const cell of markers) warnings.push(parseWarning('ORPHAN_MARKER', PARSER_MESSAGES.orphanMarker(ref(cell)), [ref(cell)]));
```

### 執行指令：　2026-11-29 14:06:06

```bash
sed -n 75,100p server/src/guided-notes/parser/scan.ts
```

結果：
```
  /** 依 Q7 找這一列的作答格：作答欄格子是「（n）」標籤時，改取標籤格右邊、作答範圍內的格子。 */
  const addSubQuestion = (question: ScannedQuestion, row: number) => {
    const answerTopLeft = grid.topLeft(row, answerColumn);
    if (used.has(key(answerTopLeft))) return;
    used.add(key(answerTopLeft));

    const topLeftValue = valueAt(answerTopLeft);
    const label = typeof topLeftValue === 'string' ? extractLabel(topLeftValue) : null;
    let answerCell: Position = answerTopLeft;
    if (label !== null) {
      const labelMerge = grid.mergeAt(answerTopLeft.row, answerTopLeft.column);
      const candidates: Position[] = [];
      for (let column = (labelMerge?.right ?? answerTopLeft.column) + 1; column <= answerColumnEnd; column++) {
        const topLeft = grid.topLeft(row, column);
        // 只取左上角在這一列的格子，每個合併範圍只算一次；用過的作答格不再使用。
        if (topLeft.row !== row || topLeft.column !== column || used.has(key(topLeft))) continue;
        candidates.push(topLeft);
      }
      // 第一個空白格；都有內容時取第一個（由檢查產生 ANSWER_HAS_CONTENT）；沒有格子時作答格就是標籤格。
      const chosen = candidates.find((candidate) => valueAt(candidate) === null) ?? candidates[0];
      if (chosen !== undefined) {
        answerCell = chosen;
        used.add(key(chosen));
      }
    }
```

### 執行指令：　2026-11-29 14:06:21

```bash
grep -v "^\s*$" shared/src/cell-ref.ts | head -40; grep -n "export" shared/src/taipei-time.ts shared/src/question-set.ts | head; grep -n "^export" server/src/storage/json-file.ts
```

結果：
```
import { z } from 'zod';
/**
 * 儲存格位置（data-model.md 的 CellRef）。列與欄從 1 起算；`a1` 只供顯示與閱讀，
 * 程式比對位置時一律用 `row`、`column`。建立時請透過 `cellRef()`，確保 `a1` 與數字一致。
 */
/** 欄號轉成欄字母：1→A、26→Z、27→AA、702→ZZ、703→AAA。 */
export function columnToLetters(column: number): string {
  if (!Number.isInteger(column) || column < 1) {
    throw new RangeError(`欄號必須是正整數：${column}`);
  }
  let rest = column;
  let letters = '';
  while (rest > 0) {
    const remainder = (rest - 1) % 26;
    letters = String.fromCharCode(65 + remainder) + letters;
    rest = Math.floor((rest - 1) / 26);
  }
  return letters;
}
/** 欄字母轉成欄號，不分大小寫：A→1、AA→27。 */
export function lettersToColumn(letters: string): number {
  const upper = letters.toUpperCase();
  if (!/^[A-Z]+$/.test(upper)) {
    throw new RangeError(`欄字母只能包含英文字母：${letters}`);
  }
  let column = 0;
  for (const char of upper) {
    column = column * 26 + (char.charCodeAt(0) - 64);
  }
  return column;
}
/** 解析 A1 表示法（例如 `G5`、`h11`），回傳列與欄。 */
export function parseA1(a1: string): { row: number; column: number } {
  const match = /^([A-Za-z]+)([1-9][0-9]*)$/.exec(a1);
  if (match === null) {
    throw new RangeError(`不是有效的儲存格位置：${a1}`);
  }
  const [, letters = '', digits = ''] = match;
  return { row: Number(digits), column: lettersToColumn(letters) };
}
shared/src/taipei-time.ts:22:export function formatTaipeiMinute(date: Date): string {
shared/src/taipei-time.ts:28:export function formatTaipeiTime(date: Date): string {
shared/src/taipei-time.ts:34:export function formatTaipeiSeconds(date: Date): string {
shared/src/question-set.ts:10:export const QuestionSetNameSchema = z
shared/src/question-set.ts:16:export const SourceInfoSchema = z.discriminatedUnion('kind', [
shared/src/question-set.ts:34:export type SourceInfo = z.infer<typeof SourceInfoSchema>;
shared/src/question-set.ts:36:export const QuestionSetSchema = z
shared/src/question-set.ts:74:export type QuestionSet = z.infer<typeof QuestionSetSchema>;
shared/src/question-set.ts:77:export const QuestionSetSummarySchema = z.object({
shared/src/question-set.ts:87:export type QuestionSetSummary = z.infer<typeof QuestionSetSummarySchema>;
12:export class JsonFileError extends Error {
36:export async function writeFileAtomic(path: string, data: string | Uint8Array): Promise<void> {
54:export async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
59:export async function readJsonFile<T extends z.ZodType>(path: string, schema: T): Promise<z.output<T> | null> {
74:export function isNotFound(error: unknown): boolean {
```

### 執行指令：　2026-11-29 14:06:24

```bash
grep -n "CellRefSchema\|export function cellRef" -A8 shared/src/cell-ref.ts | head -30; sed -n 16,40p shared/src/question-set.ts; sed -n 20,40p shared/src/taipei-time.ts
```

結果：
```
54:export const CellRefSchema = z
55-  .object({
56-    sheet: z.string().min(1),
57-    row: z.number().int().positive(),
58-    column: z.number().int().positive(),
59-    a1: z.string(),
60-  })
61-  // zod 4 在欄位檢查失敗後仍會執行 refine，所以列欄無效時直接略過，交給欄位本身的錯誤。
62-  .refine((ref) => !isPositiveInt(ref.row) || !isPositiveInt(ref.column) || ref.a1 === toA1(ref.row, ref.column), {
--
67:export type CellRef = z.infer<typeof CellRefSchema>;
68-
69-function isPositiveInt(value: number): boolean {
70-  return Number.isInteger(value) && value >= 1;
71-}
72-
73:export function cellRef(sheet: string, row: number, column: number): CellRef {
74-  if (sheet === '') {
75-    throw new RangeError('工作表名稱不可為空');
76-  }
77-  return { sheet, row, column, a1: toA1(row, column) };
78-}
export const SourceInfoSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('google'),
    spreadsheetId: z.string().min(1),
    spreadsheetTitle: z.string(),
    sheetName: z.string().min(1),
    /** Google 的工作表代碼（gid）。 */
    sheetId: z.number().int().nonnegative(),
  }),
  z.object({
    kind: z.literal('xlsx'),
    /** 上傳時的檔名。 */
    fileName: z.string().min(1),
    sheetName: z.string().min(1),
    /** 保存的原始檔名，例如 `<編號>.source.xlsx`。 */
    storedFile: z.string().min(1),
  }),
]);
export type SourceInfo = z.infer<typeof SourceInfoSchema>;

export const QuestionSetSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.uuid(),
    name: QuestionSetNameSchema,

/** `YYYY-MM-DD HH:mm`，例如 2026-10-22 14:00。 */
export function formatTaipeiMinute(date: Date): string {
  const parts = taipeiParts(date);
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

/** `HH:mm`，例如 14:30。 */
export function formatTaipeiTime(date: Date): string {
  const parts = taipeiParts(date);
  return `${parts.hour}:${parts.minute}`;
}

/** `HH:mm:ss`，例如 14:07:01（003 學生頁的送出時間）。 */
export function formatTaipeiSeconds(date: Date): string {
  const parts = taipeiParts(date);
  return `${parts.hour}:${parts.minute}:${parts.second}`;
}
```

### 執行指令：　2026-11-29 14:06:31

```bash
ls specs/005-fair-ranking/ specs/005-fair-ranking/contracts; wc -l specs/005-fair-ranking/*.md; sed -n 1,60p specs/005-fair-ranking/plan.md
```

結果：
```
specs/005-fair-ranking/:
checklists
contracts
data-model.md
diagram-verification.md
plan.md
quickstart.md
research.md
spec.md
tasks.md

specs/005-fair-ranking/contracts:
http-api.md
realtime.md
   188 specs/005-fair-ranking/data-model.md
    37 specs/005-fair-ranking/diagram-verification.md
   215 specs/005-fair-ranking/plan.md
   116 specs/005-fair-ranking/quickstart.md
   239 specs/005-fair-ranking/research.md
   196 specs/005-fair-ranking/spec.md
   283 specs/005-fair-ranking/tasks.md
  1274 total
# Implementation Plan: 公平機制

**Branch**: `005-fair-ranking` | **Date**: 2026-10-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-fair-ranking/spec.md`

**Note**: 沿用 [001 plan](../001-guided-notes-import/plan.md) 的技術架構、「全專案共用約定」（以下簡稱「約定 N」）與目錄結構，
[002 plan](../002-activity-session/plan.md) 的即時同步做法，以及 [003 plan](../003-buzzing/plan.md) 的依序佇列（`transact()`）、
事件紀錄與可替換的排名規則。不新增套件（research R-13）。以 `diagrams/005-fairness-*.puml` 三張圖作為主要藍圖（憲章原則十）。

> 起草說明：本 plan 由 Claude 代為起草（使用者於 2026-10-22 決定先繼續開發，不等搭檔 B 確定），由 B 審查。
> 005 直接使用 003 的排名規則介面、老師矩陣與 `transact()`，003 還沒合併到 main，所以先把 003 分支（含 001、002）合併進
> 005 分支，PR #11 的比較基準同步改為 003 分支。

## Summary

活動加入「排名規則」設定（純速度或均分上限，預設純速度），保存在活動檔（`schemaVersion` 3），只能在建立活動時與「準備中」
更改：更改走老師的即時事件 `teacher:set-ranking-rule`，在活動的依序佇列內與「開始」依收到的順序處理，開始後一律拒絕。
三種頁面都顯示規則名稱與上限（⌈題數 ÷ 組數⌉）。均分上限是 003 排名規則介面的第二個實作：跨所有題目依序號逐筆處理被接受的提交，
已達上限的組被跳過、由後面的組遞補；規則輸出每一筆的原始順位、最終順位、是否成功與結構化的說明，`shared/` 的函式把說明轉成
繁體中文句子，老師矩陣與 004 的結果頁、CSV 共用。判定結果不保存，每次產生老師版快照時由「事件紀錄 + 規則」重算；學生版與
大螢幕版只多了規則名稱與上限，結束前看不到任何跳過與遞補（R9）。003 的提交、序號、事件紀錄都不修改（FR-009）。

## Technical Context

**Language/Version**：TypeScript 6.0（strict、`erasableSyntaxOnly`），Node.js 22.22 以上（同 001～003）

**Primary Dependencies**：同 003（express 5.3、socket.io 4.8、socket.io-client 4.8、zod 4、pino 10、react 19.3、
react-router 8、vite 8、tailwindcss 4.3）；不新增套件

**Storage**：規則與更改紀錄在活動檔 `data/activities/<id>.json`（`schemaVersion` 3，讀到 1、2 版時升級）；
排名結果不保存，由 003 的事件紀錄 `data/activities/<id>.events.jsonl` 與規則重算

**Testing**：Vitest（單元、整合、元件）、性質測試（固定種子的線性同餘亂數，不新增套件）、真實 Socket.IO 伺服器 +
socket.io-client（更改規則、權限、可見性、重新啟動）、Playwright（均分上限的範例）；全部不連網

**Target Platform**：Windows 10/11 本機（CI 為 ubuntu-latest）；最新版 Chrome 或 Edge，學生也可能以手機透過區網 IP 開啟（D10）

**Project Type**：Web 應用程式（npm workspaces：`shared/`、`server/`、`web/`）

**Performance Goals**：規則更改 1 秒內出現在所有頁面（FR-003）；均分上限的計算是一次排序加一次掃描，數百筆提交在 1 毫秒內完成，
每次產生老師版快照時重算，不影響 003 SC-003 的 1 秒同步

**Constraints**：規則的更改與判定只在伺服器（憲章原則三）；學生端在結束前收不到跳過、最終順位、成敗與說明（FR-013、R9）；
003 的提交流程不修改（FR-009）；同一個輸入永遠得到同一個結果（FR-014）；單一程序、單一連接埠

**Scale/Scope**：一位老師；每個活動 2～10 組、數十題、數百到上千筆事件；本子功能新增 1 種用戶端事件、1 個錯誤代碼、
1 個排名規則，修改建立活動頁、控制頁、學生頁、大螢幕與老師矩陣，沒有新的頁面與 HTTP API

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| 原則 | 本子功能的做法 | 結果 |
|---|---|---|
| 一、需求可追溯 | FR-001～FR-015 都有基準編號（E2、E3、D4、D7、D11、D12、R4、R9）；clarify 的讀法（達上限之後一律跳過）寫在 spec 的 Clarifications，與基準 v0.6 的 D7 一致（現行基準 v0.7 草稿的 D7 未改變，E3 的「沒有成功組」句型與程式一致）；規則代碼、更改紀錄、版本號公式是設
…（以下省略 368 字元）
```

### 執行指令：　2026-11-29 14:06:38

```bash
ls diagrams/ | grep 004; wc -l diagrams/004-*.puml; cat diagrams/004-export-component.puml; ls plantuml*.jar 2>/dev/null; which java dot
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
 113 diagrams/004-export-class.puml
 102 diagrams/004-export-component.puml
  53 diagrams/004-export-sequence.puml
 268 total
@startuml 004-export-component
skinparam defaultFontName "Microsoft JhengHei"
skinparam componentStyle rectangle
title 004 結果與匯出：組件圖（邏輯組件）

actor "老師" as Teacher
actor "學生" as Student
actor "大螢幕\n（教室投影）" as Screen

package "老師畫面" {
  [結果頁\n（成功組、答案、全部順位）] as TeacherResult
  [匯出預覽與確認\n（寫入格、目前內容、覆蓋提示）] as ExportPage
  [還原預覽與確認] as RestorePage
  [下載 CSV／.xlsx] as Download
}

package "學生畫面" {
  [結果畫面\n（成功組與答案、其他組只顯示順位）] as StudentResult
}

package "大螢幕畫面" {
  [搶答中：每題已送出組數\n已結束：與學生結果畫面相同] as ScreenResult
}

package "伺服器" {
  [結果服務\n（讀取判定結果，不另外保存）] as ResultService
  [匯出服務\n（比對 → 預覽 → 備份 → 寫入）] as ExportService
  [定位比對\n（重用 001 的解析規則）] as Relocate
  [寫回計畫產生器\n（只含作答格；標籤格不動）] as PlanBuilder
  interface "回寫目標" as WriteTarget
  [Google 試算表回寫] as SheetsTarget
  [.xlsx 回寫\n（以原始檔為底）] as XlsxTarget
  [匯出備份\n（第一次匯出前的原值）] as Backup
  [CSV 產生器\n（Excel 直接開啟不亂碼）] as CsvExport
}

package "001 子功能" #EEF5FF {
  [Guided Notes 解析器] as Parser
  [題目集\n（作答格、標籤格、原始 .xlsx）] as QuestionSet
}

package "002、003 子功能" #EEF5FF {
  [即時通道與快照] as Channel
  [判定器與排名規則] as Judge
  [事件紀錄] as EventLog
}

package "後續子功能（本子功能只預留位置）" #EEEEEE {
  [均分上限（005）\n最終順位與說明] as Fairness
  [判錯遞補（006）] as Judging
}

database "本機資料\n（活動、事件紀錄、匯出備份）" as LocalData
cloud "原 Google 試算表" as Sheet

Teacher --> TeacherResult
Teacher --> ExportPage
Teacher --> RestorePage
Teacher --> Download
Student --> StudentResult
Screen --> ScreenResult

ResultService --> Judge : 每題順位與成功組
Judge --> EventLog
Fairness ..> Judge : 替換排名規則
Judging ..> Judge : 判錯後重新計算
ResultService --> Channel : 結果與已送出組數\n（學生與大螢幕版不含非成功組的答案）
Channel --> TeacherResult
Channel --> StudentResult
Channel --> ScreenResult

ExportPage --> ExportService : 匯出、確認
RestorePage --> ExportService : 還原
ExportService --> Relocate : 重新讀取並比對（Q11）
Relocate --> Parser
Relocate --> QuestionSet : 匯入時的位置
ExportService --> PlanBuilder
PlanBuilder --> ResultService : 成功組答案
PlanBuilder --> QuestionSet : 作答格
ExportService --> Backup : 寫入前備份（Q12）
ExportService --> WriteTarget : 一次寫入
SheetsTarget ..|> WriteTarget
XlsxTarget ..|> WriteTarget
SheetsTarget --> Sheet
XlsxTarget --> QuestionSet : 讀取原始檔（不修改）
Backup --> LocalData

Download --> CsvExport
Download --> XlsxTarget
CsvExport --> ResultService

note right of PlanBuilder
  寫入位置只來自 001 記錄的作答格（憲章原則四）；
  題組的「（n）」標籤格不動，標籤格就是作答格時
  才寫成「（n）答案」（Q7）；沒有成功組不寫（Q13）。
end note

note bottom of ScreenResult
  搶答中只送每題已送出組數，
  不送答案與組名（E4-3、R9）。
end note
@enduml
/usr/bin/java
```

### 執行指令：　2026-11-29 14:06:44

```bash
cd /tmp && (sudo -n true 2>/dev/null && echo sudo-ok); (apt-get install -y -q graphviz >/tmp/apt.log 2>&1 || (apt-get update -q >/dev/null 2>&1 && apt-get install -y -q graphviz >/tmp/apt.log 2>&1)); which dot; curl -sSfL -o /home/user/plantuml.jar https://repo1.maven.org/maven2/net/sourceforge/plantuml/plantuml/1.2025.10/plantuml-1.2025.10.jar && ls -la /home/user/plantuml.jar; fc-list | grep -i -c "cjk\|noto\|jheng\|wqy"
```

結果：
```
sudo-ok
/usr/bin/dot
-rw-r--r-- 1 root root 25281989 Nov 29 06:06 /home/user/plantuml.jar
4
Shell cwd was reset to /home/user
```

### 執行指令：　2026-11-29 14:07:24

```bash
cd /home/user/w004 && python3 - <<'EOF'
p='specs/004-results-export/spec.md'
s=open(p,encoding='utf-8').read()
def rep(a,b):
    global s
    assert a in s, a[:50]
    s=s.replace(a,b,1)
rep("**Status**: Draft","**Status**: Draft（2026-11-29 依共同需求基準 v0.7 修訂範圍）")
rep("""> 003（提交、事件紀錄、排名規則、成功組，PR #9）的用語；這三份 spec 都還沒合併到 main。
""","""> 003（提交、事件紀錄、排名規則、成功組，PR #9）的用語；這三份 spec 都還沒合併到 main。
>
> **2026-11-29 範圍修訂（共同需求基準 v0.7）**：E4-1 判錯遞補、E4-2 倒數計時與 E4-4 `.xlsx` 備援延期，本次不實作、不驗收。
> User Story 4 與 FR-018～FR-020 保留編號、標為延期；提到 006 的地方只是說明結果的來源，本次沒有判錯。CSV 送出時間、
> 還原遇到人工修改格的流程與 `{{答}}` 標記模式的寫回方式依 v0.7 寫明（見 Clarifications 的 Session 2026-11-29）。
""")
rep("""## User Scenarios & Testing *(mandatory)*""","""### Session 2026-11-29

依共同需求基準 v0.7（PR #7；OpenSpec 組已依同一版本實作並同意，待大組 4 人定稿）修訂；由 Claude 依基準條文寫入，
使用者（Hanwen-Tao，原 asdf243）要求當天完成，請審查者確認。

- Q: v0.7 延期 E4-4，`.xlsx` 下載還要做嗎？ → A: 不做。User Story 4、FR-018～FR-020 標為延期；只有 Google 試算表的題目集可以匯出，
  舊的 `.xlsx` 題目集只提供結果頁與 CSV。
- Q: CSV「送出時間」的格式？ → A: 台灣時間、精確到秒、不含毫秒，例如 `2026-11-27T21:47:01+08:00`（v0.7 E2）。
- Q: CSV 怎麼防止答案被 Excel 當成公式？ → A: 以「=」「+」「-」「@」開頭的答案前面加一個單引號 `'`（與 OpenSpec 組相同）。
- Q: 還原時發現作答格在匯出後被人工修改，要怎麼處理？ → A: 先「還原預覽」列出這些格子（目前內容與匯出時寫入的內容），
  老師按「確認還原」後，所有寫過的格子（包含被人工修改的）都回到第一次匯出前的原值（v0.7 Q12）。
- Q: `{{答}}` 標記模式匯入的題目集怎麼寫回？ → A: 作答格的原值含有標記時，用答案取代標記、保留標記前後的文字（Q8，兩組相同）；
  定位比對時把系統寫過的格子視為還原成原值後再比對，所以再次匯出時標記已被取代也不會判定為不一致。
- Q: 大螢幕「搶答中」的已送出組數由誰提供？ → A: 本子功能（E4-3）。003 的大螢幕不送任何作答資訊；004 加入每題已送出的組數，
  任何提交被接受後更新，仍不含答案、組名與順位。

## User Scenarios & Testing *(mandatory)*""")
rep("### User Story 4 - .xlsx 備援 (Priority: P2)","### User Story 4 - .xlsx 備援 (Priority: P2)（延期：共同需求基準 v0.7，本次不實作）")
rep("倒數計時由 006 補上。","倒數計時（E4-2）依 v0.7 延期，本次不顯示。")
rep("- 有組別送出但沒有成功組（005 的組別都已達上限、006 的組別都被判錯）：結果頁顯示 005、006 提供的原因，不標示「沒有組別送出」；","- 有組別送出但沒有成功組（005 的組別都已達上限）：結果頁顯示 005 提供的原因，不標示「沒有組別送出」；")
rep("- 匯出後有人修改了某個作答格，老師再按「還原」：還原前先顯示預覽，標出目前內容和匯出時寫入的不同的格子，讓老師決定是否仍要還原。",
    "- 匯出後有人修改了某個作答格，老師再按「還原」：還原前先顯示預覽，標出目前內容和匯出時寫入的不同的格子，讓老師決定是否仍要還原；\n  確認後這些格子也回到第一次匯出前的原值（v0.7 Q12）。")
rep("- 答案以「=」「+」「-」「@」開頭、或像數字（例如「001」）：寫入試算表、.xlsx 與 CSV 時都保持學生輸入的文字，不會被當成公式或數字。",
    "- 答案以「=」「+」「-」「@」開頭、或像數字（例如「001」）：寫入試算表與 CSV 時都保持學生輸入的文字，不會被當成公式或數字。")
rep("- .xlsx 題目集的原始檔已經不在（例如題目集被刪除，見決策單 2-12）：無法下載 .xlsx，說明原因並提供 CSV。",
    "- 題目集來自 `.xlsx`（v0.7 之前匯入的舊資料）：不提供「匯出到試算表」，說明 `.xlsx` 備援已延期，只提供結果頁與 CSV。\n- 作答格的原值含有 `{{答}}` 標記：用答案取代標記、保留前後文字；再次匯出時仍能通過定位比對。")
rep("- 006 判錯改變了結果：結果頁、CSV 與之後的匯出都用新的結果；已經匯出過的提醒由 006 負責。\n","")
rep("  或另外保存一份結果；005、006 改變規則或判錯後，結果畫面、CSV 與匯出 MUST 使用新的計算結果。",
    "  或另外保存一份結果；005 的規則改變結果時，結果畫面、CSV 與匯出 MUST 使用新的計算結果。")
rep("  其中「（n）」是 001 保存的標籤原文。","  其中「（n）」是 001 保存的標籤原文。作答格的原值含有 `{{答}}` 標記時（Q8），MUST 用答案取代標記、保留標記前後的文字。")
rep("  台灣時間（UTC+8）顯示到秒。","  台灣時間（UTC+8）顯示到秒，格式為 `YYYY-MM-DDTHH:mm:ss+08:00`、不含毫秒（v0.7 E2）；防公式的方式是在答案前加單引號 `'`。")
rep("- **FR-018**（E4-4）：","- **FR-018**（E4-4，**延期**）：")
rep("- **FR-019**（E4-4）：","- **FR-019**（E4-4，**延期**）：")
rep("- **FR-020**（E4-4）：","- **FR-020**（E4-4，**延期**）：")
rep("- **SC-001**：用 T1～T4 的 .xlsx 各跑一次活動後下載：每個有成功組的作答格都是該組答案，題組的「（
…（以下省略 704 字元）
```

結果：
```
9:**Input**: User description: "建立子功能「004 結果與匯出」，對應 docs/共同需求基準.md 的 R4（結束後的結果）、R5、R8�
15:> **2026-11-29 範圍修訂（共同需求基準 v0.7）**：E4-1 判錯遞補、E4-2 倒數計時與 E4-4 `.xlsx` 備援延期，本次不實作�
16:> User Story 4 與 FR-018～FR-020 保留編號、標為延期；提到 006 的地方只是說明結果的來源，本次沒有判錯。CSV 送出�
24:第二題是 Claude 依 005、006 的 spec 採用的讀法，沒有另外問使用者，請審查者確認。
29:- Q: 有組別送出、但沒有成功組的題目（005 的組別都已達上限、006 的組別都被判錯）要怎麼標示？（FR-001） → 
30:  被接受提交的題目標示「沒有組別送出」；有提交但沒有成功組時，顯示 005、006 提供的原因（例如「唯一送�
38:- Q: v0.7 延期 E4-4，`.xlsx` 下載還要做嗎？ → A: 不做。User Story 4、FR-018～FR-020 標為延期；只有 Google 試算表的題�
39:  舊的 `.xlsx` 題目集只提供結果頁與 CSV。
119:### User Story 4 - .xlsx 備援 (Priority: P2)（延期：共同需求基準 v0.7，本次不實作）
121:用 .xlsx 匯入的題目集，老師按「下載填好答案的 .xlsx」後，取得一份已填入成功組答案的 .xlsx；寫入規則與 Goo
126:**Independent Test**: 用 T1～T4 的 .xlsx 各跑一次活動後下載，逐格比對下載檔與原檔：只有作答格不同，其餘完全相
130:1. **Given** 題目集來自 T3 的 .xlsx（表頭在第 2 列、整張表右移一欄），**When** 下載填好答案的 .xlsx，**Then** 答案
132:2. **Given** 下載的 .xlsx，**When** 與原檔比較，**Then** 所有非作答格的值、格式、合併範圍、欄寬與列高都相同。
133:3. **Given** 題目集來自 .xlsx，**When** 老師查看匯出選項，**Then** 畫面不提供「匯出到試算表」，只提供 .xlsx 與 CS
171:- 題目集來自 `.xlsx`（v0.7 之前匯入的舊資料）：不提供「匯出到試算表」，說明 `.xlsx` 備援已延期，只提供結�
182:  有提交但沒有成功組的題目 MUST 顯示 005、006 提供的原因。
195:- **FR-006**（R5、Q12、Q13）：比對一致時，系統 MUST 先顯示預覽：每個要寫入的作答格位置、目前內容與即將寫入
225:**.xlsx 備援**
227:- **FR-018**（E4-4，**延期**）：題目集來自 .xlsx 時，活動「已結束」後老師 MUST 能下載一份已填入答案的 .xlsx，�
229:- **FR-019**（E4-4，**延期**）：下載的 .xlsx 中，所有非作答格的值、格式、合併範圍、欄寬與列高 MUST 與原檔相�
231:- **FR-020**（E4-4，**延期**）：題目集來自 .xlsx 時，系統 MUST NOT 提供「匯出到試算表」與「還原」；來自 Google �
232:  MUST NOT 提供「下載填好答案的 .xlsx」。
255:- **匯出紀錄**：每次匯出或還原的時間、目標（Google 試算表或 .xlsx 下載）、寫入格數與結果。
263:  題組的「（n）」標籤格不變，沒有成功組的作答格不變，寫入的格子 100% 只限作答格（自動測試）。（原本�
268:- **SC-005**：100 題以內的學習單，從老師按「確認寫入」到畫面顯示完成不超過 5 秒；.xlsx 與 CSV 下載在 3 秒內�
269:- **SC-006**：老師按「結束」後 1 秒內，所有老師、學生與大螢幕頁面都顯示結果。
280:- CSV 檔名為「活動名稱-結果.csv」（.xlsx 下載隨 E4-4 延期）。
282:- 不在本子功能範圍：作答與判定（003）、均分上限與跳過原因的計算（005）；判錯遞補、倒數計時（E4-1、E4-2�
```

### 執行指令：　2026-11-29 14:07:32

```bash
git add -A && git commit -q -m "docs(004): 依共同需求基準 v0.7 修訂 spec 範圍" -m "- E4-4 .xlsx 備援延期：User Story 4、FR-018～FR-020 標為延期；SC-001 改用假的 Google 用戶端驗證。
- Clarifications 新增 Session 2026-11-29：CSV 時間格式 +08:00 不含毫秒、單引號防公式、還原遇人工修改格先預覽再還原到第一次匯出前、{{答}} 標記的寫回方式、大螢幕已送出組數由 004 提供。
- 移除 006 判錯相關的邊界情況與假設。" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q8DQ9baJC2FAt" && grep -n "router\.\(get\|post\|put\)" server/src/activities/activity-routes.ts | head; grep -n "^  [a-zA-Z#].*(.*{$\|^  get\|^  async" server/src/activities/activity-service.ts | head -30; grep -n "export interface ActivityState" -A6 server/src/activities/activity-service.ts
```

結果：
```
9:  router.get('/activities', (_req, res) => {
13:  router.post('/activities', async (req, res) => {
94:  constructor(deps: ActivityServiceDeps) {
99:  async load(): Promise<ActivityLoadReport> {
117:  async create(request: CreateActivityRequest): Promise<ActivitySummary> {
170:  transact<R>(activityId: string, decide: (state: ActivityState) => Decision<R>): Promise<TransactOutcome<R>> {
186:  async #apply(state: ActivityState, change: ActivityChange): Promise<ActivityState> {
212:  async changePhase(activityId: string, to: Phase, teacher: TeacherSession): Promise<BroadcastResult> {
232:  list(): ActivitySummary[] {
239:  getById(id: string): Activity | null {
244:  getState(id: string): ActivityState | null {
249:  getByCode(input: string): Activity | null {
254:  getStateByCode(input: string): ActivityState | null {
259:  #remember(state: ActivityState): void {
45:export interface ActivityState {
46-  readonly activity: Activity;
47-  /** 依序號排列，只會在最後附加。 */
48-  readonly events: readonly ActivityEvent[];
49-}
50-
51-/**
```

### 執行指令：　2026-11-29 14:07:35

```bash
cat server/src/activities/activity-routes.ts; grep -n "Routes\|router\|use(" server/src/app.ts | head -30; grep -n "async function\|export function\|authHeader\|Authorization" web/src/api/client.ts | head -30
```

結果：
```
import { type ActivityListResponse, CreateActivityRequestSchema, type CreateActivityResponse } from '@buzzer/shared';
import { Router } from 'express';
import type { ActivityService } from './activity-service';

/** 活動 API（002 contracts/http-api.md），掛在 `/api/teacher` 之下、老師驗證之後。 */
export function activityRoutes(activities: ActivityService): Router {
  const router = Router();

  router.get('/activities', (_req, res) => {
    res.json({ activities: activities.list() } satisfies ActivityListResponse);
  });

  router.post('/activities', async (req, res) => {
    const request = CreateActivityRequestSchema.parse(req.body);
    res.status(201).json({ activity: await activities.create(request) } satisfies CreateActivityResponse);
  });

  return router;
}
2:import { activityRoutes } from './activities/activity-routes';
4:import { studentRoutes } from './activities/student-routes';
10:import { importRoutes } from './import/import-routes';
14:import { questionSetRoutes } from './question-sets/question-set-routes';
16:import { teacherSessionRoutes } from './teacher-auth/teacher-session-routes';
35:  app.use(requestLog(deps.logger));
36:  app.use(express.json({ limit: '100kb' }));
43:  app.use(
45:    teacherSessionRoutes(deps.teacherAuth),
46:    importRoutes(deps.importService),
47:    questionSetRoutes(deps.importService, deps.questionSets),
48:    activityRoutes(deps.activities),
51:  app.use('/api/student', studentRoutes(deps.activities));
53:  app.use('/api', () => {
58:  app.use(createErrorHandler(deps.logger));
58:export function reportTeacherAuthRequired(): void {
64:export function onTeacherAuthRequired(listener: () => void): () => void {
76:  headers.set('Authorization', `Bearer ${token}`);
80:async function send(path: string, init: RequestInit): Promise<Response> {
88:async function readBody(response: Response): Promise<unknown> {
111:async function request<T>(path: string, init: RequestInit, schema: ResponseSchema<T>): Promise<T> {
124:async function requestNoContent(path: string, init: RequestInit): Promise<void> {
136:export async function createTeacherSession(pin: string): Promise<void> {
142:export function checkTeacherSession(): Promise<void> {
146:export function getImportCapabilities(): Promise<ImportCapabilities> {
150:export function previewGoogle(url: string): Promise<ImportPreview> {
154:export function selectSheet(previewId: string, sheetName: string): Promise<ImportPreview> {
158:export function cancelPreview(previewId: string): Promise<void> {
163:export function createQuestionSet(previewId: string, name?: string): Promise<QuestionSetSummary> {
168:export async function listQuestionSets(): Promise<QuestionSetSummary[]> {
173:export async function listActivities(): Promise<ActivitySummary[]> {
178:export async function createActivity(body: CreateActivityRequest): Promise<ActivitySummary> {
183:export function getStudentActivity(code: string): Promise<StudentActivityResponse> {
```

### 執行指令：　2026-11-29 14:08:00

```bash
sed -n 1,60p shared/src/api/errors.ts; grep -n "GOOGLE_DISABLED\|googleDisabled" server/src/import/*.ts | head -5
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
server/src/import/import-service.ts:49:        : { enabled: false, reason: status.reason, ...IMPORT_MESSAGES.googleDisabled[status.reason] },
server/src/import/import-service.ts:56:      const { message, hint } = IMPORT_MESSAGES.googleDisabled[status.reason];
server/src/import/import-service.ts:57:      throw new ApiError('GOOGLE_DISABLED', message, { hint });
server/src/import/messages.ts:8:  googleDisabled: {
```

### Write：`/home/user/w004/specs/004-results-export/plan.md`　2026-11-29 14:08:43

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

**Scale/Scope**：一位老師；每個活動 2～10 組、數十題；新增 5 個老師 HTTP API、9 個錯誤代碼、學生與大螢幕快照各 1～2 個欄位、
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
…（以下省略 3688 字元）
```

### 讀取 Gmail（search_threads）　2026-11-29 14:08:46

（信件內容含個人資料，不收錄）

### 讀取 Gmail（get_thread）　2026-11-29 14:08:49

（信件內容含個人資料，不收錄）

### 回覆使用者　2026-11-29 14:08:56

（轉述組員信件的回覆，含個人資料，不收錄）

### Claude　2026-11-29 14:08:58

Now research.md, data-model, contracts, quickstart.

### Write：`/home/user/w004/specs/004-results-export/research.md`　2026-11-29 14:09:36

```
# Research: 結果與匯出

> 沿用 [001 plan 的「全專案共用約定」](../001-guided-notes-import/plan.md#全專案共用約定002006-沿用)、002～005 的 research。
> 這裡只記錄 004 新增的決定。範圍依共同需求基準 v0.7：E4-1、E4-2、E4-4 延期。

## 決定一覽

| 編號 | 主題 | 決定 |
|---|---|---|
| R-01 | 結果從哪裡來 | 每次產生快照或 CSV 時，以 005 的 `rankingRuleFor(activity).rank(...)` 重算；老師版直接沿用 003／005 的矩陣 `answers` |
| R-02 | 學生與大螢幕的結果 | 新的 `PublicQuestionResult`：成功組與答案、其他組只有組名與原始順位、沒有成功組的原因；只在「已結束」時送出 |
| R-03 | 大螢幕已送出組數 | 大螢幕快照新增 `submittedCounts`；被接受的提交也送大螢幕快照；大螢幕版本號加上被接受的提交數 |
| R-04 | 定位比對（Q11） | 重新讀取同一個工作表（以 gid 尋找），把系統寫過的格子換回原值後，用 001 的解析器與同一組設定重新解析，逐題比對 |
| R-05 | 寫回計畫（Q7、Q8、Q13） | 純函式：只含作答格；標籤格就是作答格時寫「（n）答案」；原值含 `{{答}}` 時取代標記；沒有成功組的題目列在「不寫入」 |
| R-06 | 寫入方式（FR-009、FR-010） | `spreadsheets.values.batchUpdate`、`valueInputOption: 'RAW'`，一次寫入所有格子；寫入用的用戶端另外建立（`spreadsheets` 權限） |
| R-07 | 匯出備份（Q12、D12） | `data/exports/<活動編號>.json`：第一次寫入每格前的原值、最後一次寫入的內容、匯出與還原的紀錄；寫入試算表之前先保存 |
| R-08 | 還原（Q12） | 還原預覽讀取目前內容，與最後一次寫入的內容比較，列出被人工修改的格子；確認後全部寫回第一次匯出前的原值 |
| R-09 | 預覽與確認 | 預覽產生計畫並放在記憶體（10 分鐘有效、用過即刪），確認時只帶計畫編號 |
| R-10 | CSV（E2） | UTF-8 BOM、CRLF、RFC 4180 引號；以「=」「+」「-」「@」開頭的答案前加 `'`；送出時間 `YYYY-MM-DDTHH:mm:ss+08:00` |
| R-11 | 老師畫面 | 控制頁「已結束」時顯示結果區與匯出區；CSV 以 `fetch` 帶老師憑證取得後下載 |
| R-12 | 套件 | 不新增套件 |

## R-01 結果從哪裡來

- **Decision**：結果不保存（FR-003）。`server/src/results/activity-results.ts` 以活動與事件紀錄呼叫排名規則，產生每題的結果。
  老師版快照已有 003／005 的「題 × 組」矩陣（全部順位、答案、說明、沒有成功組的原因），結果頁直接使用，不另外加欄位。
- **Rationale**：005 已把「原始順位、最終順位、是否成功、說明」統一在同一個輸出形狀；重算只是一次排序與掃描，數百筆提交在 1 毫秒內。
- **Alternatives**：結束時把結果寫進活動檔：違反 FR-003，005 的規則改變時要同步兩份資料。

## R-02 學生與大螢幕的結果

- **Decision**：`PublicQuestionResult = { questionNumber, winner: { groupId, answers } | null, ranking: [{ groupId, position }], noWinnerNote, noSubmission }`。
  `ranking` 依原始順位列出所有被接受提交的組（含成功組），沒有答案；成功組的答案依小題順序。學生版與大螢幕版內容相同
  （spec Clarifications 第一題）。只在「已結束」時是陣列，其他階段為 `null`，所以結束前不會透露順位與成敗（R9）。
- **Rationale**：伺服器端就去掉非成功組的答案（FR-002、SC-007），用 strict schema 確保沒有多出的欄位。
- **Alternatives**：送出完整矩陣讓前端隱藏：違反 R8 與憲章原則三。

## R-03 大螢幕已送出組數

- **Decision**：大螢幕快照新增 `submittedCounts: [{ questionNumber, count }]`，依回合題目順序、只計被接受的提交。
  003 的廣播對象 `teacherAndGroup` 改為同時送大螢幕快照；大螢幕版本號改為
  `1 + 階段切換數 + 規則更改數 + 被接受的提交數`，只會遞增。學生版不變：其他組仍收不到任何訊息（R9）。
- **Rationale**：E4-3 要求「搶答中顯示已送出組數」，大螢幕是公開投影，組數本來就是公開資訊；不含組名、答案與順位。
- **Alternatives**：大螢幕定時輪詢：多一條 HTTP API，而且延遲超過 1 秒。

## R-04 定位比對（Q11）

- **Decision**：
  1. 以活動保存的 `questionSet.source`（`spreadsheetId`、`sheetId`）重新讀取試算表；找不到這個 gid 的工作表、或名稱改了，都算不一致。
  2. 建立「覆蓋層」：匯出備份裡系統寫過的格子，換回第一次匯出前的原值（沒有備份時不換）。這樣再次匯出時，`{{答}}` 已被取代、
     或題組的作答格已有答案，都不會讓解析結果改變。
  3. 用 001 的 `parseGuidedNotes` 與伺服器目前的解析設定重新解析，逐題比對：題號清單、題號格、題型、小題數、每個小題的標籤與
     標籤格、作答格。任何一項不同就回傳差異清單（哪一題、哪一格、匯入時與現在的內容），不寫入任何格子。
- **Rationale**：只比對「位置」，不比對作答格的內容；覆蓋層讓匯出、還原、再匯出的結果相同（FR-013）。
- **Alternatives**：只檢查題號格的值：無法發現插入列以外的版面改變（例如作答欄被移動）。

## R-05 寫回計畫

- **Decision**：`buildWritePlan(questions, results, currentValues, baseValues, marker)`：對每個有成功組的題目，第 i 個小題寫入成功組的
  第 i 個答案；標籤格與作答格相同時寫 `${label}${answer}`（Q7）；基準值（有備份時是備份的原值，否則是目前內容）是含有 `{{答}}`
  的文字時，用答案取代第
…（以下省略 2193 字元）
```

### 對話過長，由系統自動摘要後接續　2026-11-29 14:10:53

### 執行指令：Check time, git status, and spec files　2026-11-29 14:10:57

```bash
TZ=Asia/Taipei date && git status --short | head -20 && git log --oneline -3 && ls specs/004-results-export/ specs/005-fair-ranking/ diagrams/ | head -50
```

結果：
```
Sun Nov 29 14:10:58 CST 2026
?? specs/004-results-export/plan.md
?? specs/004-results-export/research.md
2a775f1 docs(004): 依共同需求基準 v0.7 修訂 spec 範圍
b03f051 Merge remote-tracking branch 'origin/005-fair-ranking' into 004-results-export
0dea9a7 Merge 003（共同需求基準 v0.7）進 005，文件改為引用 v0.7
diagrams/:
001-import-class.png
001-import-class.puml
001-import-component.png
001-import-component.puml
001-import-sequence.png
001-import-sequence.puml
002-session-class.png
002-session-class.puml
002-session-component.png
002-session-component.puml
002-session-sequence.png
002-session-sequence.puml
003-buzz-class.png
003-buzz-class.puml
003-buzz-component.png
003-buzz-component.puml
003-buzz-sequence.png
003-buzz-sequence.puml
004-export-class.png
004-export-class.puml
004-export-component.png
004-export-component.puml
004-export-sequence.png
004-export-sequence.puml
005-fairness-class.png
005-fairness-class.puml
005-fairness-component.png
005-fairness-component.puml
005-fairness-sequence.png
005-fairness-sequence.puml
README.md

specs/004-results-export/:
checklists
plan.md
research.md
spec.md

specs/005-fair-ranking/:
checklists
contracts
data-model.md
diagram-verification.md
plan.md
quickstart.md
research.md
spec.md
tasks.md
```

### 執行指令：Look at 005 doc formats　2026-11-29 14:11:01

```bash
ls specs/005-fair-ranking/contracts specs/005-fair-ranking/checklists specs/004-results-export/checklists && head -60 specs/005-fair-ranking/tasks.md && wc -l specs/005-fair-ranking/*.md specs/005-fair-ranking/contracts/*
```

結果：
```
specs/004-results-export/checklists:
requirements.md

specs/005-fair-ranking/checklists:
requirements-quality.md
requirements.md

specs/005-fair-ranking/contracts:
http-api.md
realtime.md
---

description: "005 公平機制的實作任務清單"
---

# Tasks: 公平機制

**Input**: Design documents from `/specs/005-fair-ranking/`

**Prerequisites**: plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**Tests**: 憲章原則六要求每個功能都有正常與邊界案例的自動測試、判定邏輯必須有單元測試、跨角色的主要流程必須有端對端測試
（老師加至少兩組學生），所以本清單包含測試任務。同一個階段內，先寫測試並確認測試失敗，再寫實作。

**Organization**: 依 user story 分階段，順序同 spec 的優先順序（US1～US3 為 P1，US4 為 P2）。規則代碼、活動檔 3 版、排名型別的擴充
與快照欄位放在 Foundational（純速度下行為不變），每個 story 再加入自己的規則、事件與畫面。005 會修改 002、003 的程式
（research R-14），每個 Phase 結束時 001～003 的測試都必須照常通過。

**Gate**：依憲章品質關卡 1（2026-10-22 修訂），`checklists/requirements-quality.md` 由非負責人的組員全部勾選、組員
Approve 之後，本子功能才可以合併到 main；implement 可以在勾選前開始，勾選時發現需求問題，先改文件再改程式與測試。
依開發路線圖，005 由 B 負責；使用者在 2026-10-22 決定先繼續開發，所以 Claude 可以在 003 合併前先在 `005-fair-ranking`
分支上實作。implement 一次只做一個 Phase，該 Phase 的測試通過後才能進入下一個（品質關卡 3）。

## Format: `[ID] [P?] [Story] Description`

- **[P]**：可以平行進行（不同檔案、不依賴尚未完成的任務）
- **[Story]**：所屬的 user story（US1～US4）
- 路徑都相對於 repo 根目錄；指令以 Windows PowerShell 為準
- 「約定 N」指 001 plan 的「全專案共用約定」第 N 點；「R-xx」指本子功能的 research.md；「003 R-xx」指 003 的 research.md
- 「T2」指 `tests/fixtures/question-sets/T2-group.json`：第 1、2 題是有（1）（2）兩個小題的題組，第 3、4 題是單題；配 2 組時上限是 2
- 「範例」指 spec US2 的提交順序：第 1 組第 1 題、第 2 組第 1 題、第 1 組第 2 題、第 2 組第 2 題、第 1 組第 3 題、第 2 組第 3 題、第 2 組第 4 題

---

## Phase 1: Setup（基準確認）

**Purpose**：確認 003 已合併進分支，記錄測試數量作為「001～003 的測試照常通過」的基準。不新增套件（R-13）

- [X] T001 確認 `005-fair-ranking` 分支已合併 003（含 001、002）：`npm run typecheck`、`npm test`、`npm run build` 全部通過，把測試數量記在本 Phase 的 AI 對話紀錄中（plan「實作順序建議」第 1 階段）

**Checkpoint**：`npm run typecheck`、`npm test` 通過

---

## Phase 2: Foundational（規則代碼、活動檔 3 版、排名型別、快照欄位）

**Purpose**：所有 user story 都需要的規則代碼與說明句子、保存規則的活動檔、擴充後的排名型別，以及三種快照的
`rankingRule` 與老師矩陣的新欄位。這個階段結束時，活動一律是純速度，畫面與 003 相同

**⚠️ CRITICAL**：這個階段完成前，不能開始任何 user story

### 共用的規則代碼、上限與說明句子（`shared/`）

- [X] T002 [P] 寫 `shared/tests/unit/fairness.test.ts`（data-model「上限」「說明句子」）：`capFor` 的 (4, 2) → 2、(5, 2) → 3、(3, 3) → 1、(3, 4) → 1、(1, 10) → 1、(20, 3) → 7；`RankingRuleIdSchema` 只接受 `speed`、`cap`；`RANKING_RULE_LABELS` 為「純速度」「均分上限」；`describeRankingRule` 的 `{ id: 'speed', cap: null }` →「純速度」、`{ id: 'cap', cap: 2 }` →「均分上限（每組最多成功 2 題）」；`describeRankingNote` 的跳過 →「第 1 組已達上限 2 題」、遞補一組 →「遞補：第 1 組已達上限」、遞補兩組 →「遞補：第 1 組、第 3 組已達上限」；`describeNoWinnerReason` 一組 →「唯一送出的第 1 組已達上限 1 題」、兩組 →「送出的第 1 組、第 2 組都已達上限 1 題」；組名函式回傳「紅隊」時句子是「紅隊已達上限 2 題」；組名函式找不到組別時使用編號本身、不丟出例外；`SetRankingRuleRequestSchema` 的 `rule` 為 `fastest` 或缺少 `activityId` 時失敗
- [X] T003 [P] 建立 `shared/src/fairness.ts`（data-model、research R-05、R-06）：`RankingRuleIdSchema`（`z.enum(['speed', 'cap'])`）與型別；`RANKING_RULE_LABELS`（`Object.freeze`）；`capFor(questionCount, groupCount)`（`Math.ceil`）；`RankingNote`（`{ kind: 'skipped', groupId, cap }` 或 `{ kind: 'substitute', skippedGroupIds }`）與 `NoWinnerReason`（`{ kind: 'all-sk
…（以下省略 2115 字元）
```

### 執行指令：Re-read 004 spec　2026-11-29 14:11:01

```bash
sed -n 1,400p specs/004-results-export/spec.md
```

結果：
```
# Feature Specification: 結果與匯出

**Feature Branch**: `004-results-export`

**Created**: 2026-10-22

**Status**: Draft（2026-11-29 依共同需求基準 v0.7 修訂範圍）

**Input**: User description: "建立子功能「004 結果與匯出」，對應 docs/共同需求基準.md 的 R4（結束後的結果）、R5、R8、E2、E4-3、E4-4（下載 .xlsx）、Q7、Q11～Q13。活動結束後，老師要在課堂上公布每題的成功組與答案，並把成功組的答案寫回原本那份 Guided Notes 的填空格，讓學生拿到填好的學習單。助教會用另一份版型不同的學習單測試，所以寫回時只能依 001 匯入時記錄的作答格位置，不能寫死儲存格。成功組由 003 判定（005 加入公平規則後由 005 的規則決定），本子功能只讀取判定結果。"（完整提示詞見 `docs/team/SpecKit提示詞草稿.md` 第 11 節）

> 起草說明：004 是使用者（A）負責的子功能。路線圖原本排在 G3（11/08）之後，使用者在 2026-10-22 要求先繼續開發，所以提前執行 specify。
> 本 spec 沿用 001（作答格、標籤格、題目集，`specs/001-guided-notes-import/spec.md`）、002（活動、階段、大螢幕，PR #8）與
> 003（提交、事件紀錄、排名規則、成功組，PR #9）的用語；這三份 spec 都還沒合併到 main。
>
> **2026-11-29 範圍修訂（共同需求基準 v0.7）**：E4-1 判錯遞補、E4-2 倒數計時與 E4-4 `.xlsx` 備援延期，本次不實作、不驗收。
> User Story 4 與 FR-018～FR-020 保留編號、標為延期；提到 006 的地方只是說明結果的來源，本次沒有判錯。CSV 送出時間、
> 還原遇到人工修改格的流程與 `{{答}}` 標記模式的寫回方式依 v0.7 寫明（見 Clarifications 的 Session 2026-11-29）。

## Clarifications

### Session 2026-10-27

第一題由使用者（asdf243）於 2026-10-23 在決策卡片上決定，共同需求基準 v0.6 的 R8 已同步寫明（PR #7）。
第二題是 Claude 依 005、006 的 spec 採用的讀法，沒有另外問使用者，請審查者確認。

- Q: 學生與大螢幕的結果畫面要顯示所有組別的答案，還是只顯示每題成功組的答案？（FR-002） → A: 每題只顯示成功組與它的答案，
  其他組只顯示組名與順位、不顯示答案；老師的結果頁顯示所有組的答案。學生頁面與大螢幕顯示相同的內容（自己的組不是成功組時，
  也只看到自己組的順位）。伺服器送給學生頁面與大螢幕的結果資料不包含非成功組的答案。
- Q: 有組別送出、但沒有成功組的題目（005 的組別都已達上限、006 的組別都被判錯）要怎麼標示？（FR-001） → A: 只有沒有任何
  被接受提交的題目標示「沒有組別送出」；有提交但沒有成功組時，顯示 005、006 提供的原因（例如「唯一送出的第 1 組已達上限 1 題」
  「所有送出的組都被判錯」）。匯出時兩種情況都不寫入（Q13）。

### Session 2026-11-29

依共同需求基準 v0.7（PR #7；OpenSpec 組已依同一版本實作並同意，待大組 4 人定稿）修訂；由 Claude 依基準條文寫入，
使用者（Hanwen-Tao，原 asdf243）要求當天完成，請審查者確認。

- Q: v0.7 延期 E4-4，`.xlsx` 下載還要做嗎？ → A: 不做。User Story 4、FR-018～FR-020 標為延期；只有 Google 試算表的題目集可以匯出，
  舊的 `.xlsx` 題目集只提供結果頁與 CSV。
- Q: CSV「送出時間」的格式？ → A: 台灣時間、精確到秒、不含毫秒，例如 `2026-11-27T21:47:01+08:00`（v0.7 E2）。
- Q: CSV 怎麼防止答案被 Excel 當成公式？ → A: 以「=」「+」「-」「@」開頭的答案前面加一個單引號 `'`（與 OpenSpec 組相同）。
- Q: 還原時發現作答格在匯出後被人工修改，要怎麼處理？ → A: 先「還原預覽」列出這些格子（目前內容與匯出時寫入的內容），
  老師按「確認還原」後，所有寫過的格子（包含被人工修改的）都回到第一次匯出前的原值（v0.7 Q12）。
- Q: `{{答}}` 標記模式匯入的題目集怎麼寫回？ → A: 作答格的原值含有標記時，用答案取代標記、保留標記前後的文字（Q8，兩組相同）；
  定位比對時把系統寫過的格子視為還原成原值後再比對，所以再次匯出時標記已被取代也不會判定為不一致。
- Q: 大螢幕「搶答中」的已送出組數由誰提供？ → A: 本子功能（E4-3）。003 的大螢幕不送任何作答資訊；004 加入每題已送出的組數，
  任何提交被接受後更新，仍不含答案、組名與順位。

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 公布結果 (Priority: P1)

活動「已結束」後，老師頁面顯示每題的成功組與答案，以及所有送出的組別的順位與答案；學生頁面自動切換到結果畫面，
每題只顯示成功組的答案，其他組只顯示順位（R4、R8）。沒有組別送出的題目標示「沒有組別送出」。

**Why this priority**: 公布結果是課堂活動的收尾；學生在結束後看到結果也是 R8 的驗收條件。

**Independent Test**: 用 T1 跑一次活動，讓 3 組送出不同題目後老師按「結束」，確認老師頁面與每個學生頁面都在 1 秒內出現結果，
每題的成功組與 003 判定的相同。

**Acceptance Scenarios**:

1. **Given** 第 1 題由第 2 組先送出、第 1 組後送出，**When** 老師按「結束」，**Then** 老師頁面的第 1 題顯示成功組「第 2 組」與其答案，
   順位清單為第 2 組、第 1 組，每組都附上答案與送出時間。
2. **Given** 學生頁面開著，**When** 老師按「結束」，**Then** 1 秒內學生頁面自動切換到結果畫面，不需要操作。
3. **Given** 第 4 題沒有任何組送出，**When** 查看結果，**Then** 第 4 題標示「沒有組別送出」。
4. **Given** 第 2 題是題組，**When** 查看結果，**Then** 成功組的答案依小題標籤分別列出（例如「（1）… （2）…」）。
5. **Given** 活動已結束，**When** 學生重新整
…（以下省略 8777 字元）
```

### 執行指令：List source tree　2026-11-29 14:11:06

```bash
ls shared/src shared/src/api server/src server/src/* web/src web/src/pages/* | head -150
```

結果：
```
server/src/app.ts
server/src/config.ts
server/src/index.ts
server/src/logger.ts
server/src/random.ts
server/src/server.ts
web/src/pages/HomePage.tsx
web/src/pages/NotFoundPage.tsx

server/src:
activities
app.ts
buzzing
config.ts
fairness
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
rounds.ts
snapshots.ts
student-routes.ts

server/src/buzzing:
answer-views.ts
buzzing-handlers.ts
buzzing-service.ts
messages.ts
ranking
submission-rules.ts

server/src/fairness:
fairness-handlers.ts
fairness-service.ts
messages.ts

server/src/guided-notes:
cell-grid.ts
google-auth.ts
google-sheets-source.ts
google-sheets-url.ts
parser
source.ts
xlsx-source.ts

server/src/http:
api-error.ts
error-handler.ts
messages.ts
request-log.ts
static-web.ts

server/src/import:
import-routes.ts
import-service.ts
messages.ts
preview-store.ts

server/src/question-sets:
json-file-question-set-repository.ts
question-set-repository.ts
question-set-routes.ts

server/src/realtime:
activity-channel.ts
broadcaster.ts
presence.ts
rooms.ts
socket.ts

server/src/storage:
json-file.ts
jsonl-file.ts

server/src/teacher-auth:
messages.ts
teacher-auth-middleware.ts
teacher-auth.ts
teacher-pin.ts
teacher-session-routes.ts

shared/src:
activity.ts
answers.ts
api
buzzing.ts
cell-ref.ts
fairness.ts
guided-notes.ts
index.ts
question-set.ts
realtime.ts
taipei-time.ts

shared/src/api:
activities.ts
errors.ts
import.ts
question-sets.ts
teacher-session.ts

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

web/src/pages/screen:
ScreenEntryPage.tsx
ScreenPage.tsx
join-address.ts
messages.ts

web/src/pages/student:
AnswerCard.tsx
AnswerSheet.tsx
GroupPicker.tsx
JoinForm.tsx
StudentPage.tsx
StudentPhaseView.tsx
messages.ts
useSubmitAnswer.ts

web/src/pages/teacher:
ActivitiesPage.tsx
ActivityControlPage.tsx
ActivityCreatePage.tsx
```

### 執行指令：Read shared realtime, time, errors, index　2026-11-29 14:11:08

```bash
cat shared/src/realtime.ts && cat shared/src/taipei-time.ts && cat shared/src/api/errors.ts && cat shared/src/index.ts
```

結果：
```
import { z } from 'zod';
import { ActivityCodeSchema, GroupIdSchema, PhaseSchema, PhaseTransitionSchema } from './activity';
import { ApiErrorCodeSchema } from './api/errors';
import type { SetQuestionTextRequest, SubmitAnswerRequest } from './buzzing';
import { RankingRuleIdSchema, type SetRankingRuleRequest } from './fairness';
import { QuestionTypeSchema } from './guided-notes';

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

const labelsMatchCount = (question: { subQuestionCount: number; subQuestionLabels: u
…（以下省略 10095 字元）
```

### 執行指令：Read snapshots and ranking code　2026-11-29 14:11:11

```bash
cat server/src/activities/snapshots.ts server/src/buzzing/answer-views.ts && ls server/src/buzzing/ranking && cat server/src/buzzing/ranking/*.ts | head -150
```

結果：
```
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
import type { ActivityState } from './activity-service';
import { currentRound, roundQuestions, subQuestionLabels } from './rounds';

/**
 * 狀態快照（002 data-model「狀態快照」）：純函式，依角色只放該角色可以看到的資料。
 * 003 起輸入是活動加上事件紀錄（`ActivityState`），版本號依角色計算（003 research R-08）；
 * 004～006 在這裡加入各自的欄位。
 */

/**
 * 依角色的版本號（003 data-model「版本號」、005 data-model）。三個公式都只會遞增，重新啟動後由保存的資料重算出相同的值；
 * 沒有提交時都等於 002 的 `activity.revision`（活動檔每保存一次加 1：階段切換、題目敘述切換、規則更改）。
 */

/** 老師版：任何改變（含被拒收的提交）都遞增。 */
export function teacherRevision(state: ActivityState): number {
  return state.activity.revision + state.events.length;
}

/**
 * 學生版：只隨這一組看得到的變化遞增（階段切換、題目敘述切換、規則更改、本組被接受的提交）。
 * 不能用老師版的版本號：版本號跳了多少就等於全班送出了幾次，會透露別組的作答狀況（R9）。
 */
export function studentRevision(state: ActivityState, groupId: string): number {
  const { activity, events } = state;
  const accepted = events.filter((event) => event.kind === 'submission' && event.groupId === groupId && event.outcome.kind === 'accepted').length;
  return 1 + activity.transitions.length + activity.questionTextToggles.length + activity.rankingRuleChanges.length + accepted;
}

/** 大螢幕版：只隨階段切換與規則更改遞增（004 加入已送出組數時調整）。 */
export function screenRevision(state: ActivityState): number {
  return 1 + state.activity.transitions.length + state.activity.rankingRuleChanges.length;
}

/** 本次採用的規則與每組最多成功的題數（005 FR-003）：上限依本回合的題數與組數計算，與均分上限規則用同一個函式。 */
export function rankingRuleView(activity: Activity): RankingRuleView {
  if (activity.rankingRule === 'speed') return { id: 'speed', cap: null };
  return { id: 'cap', cap: capFor(currentRound(activity).questionNumbers.length, activity.groups.length) };
}

/** 三種角色都看得到的公開資訊（不含題目敘述）；版本號由呼叫端依角色決定。 */
export function publicView(activity: Activity, revision: number, serverTime: Date) {
  return {
    activityId: activity.id,
    code: activity.code,
    name: activity.name,
    phase: activity.phase,
    groups: activity.groups.map((group) => ({ id: group.id, order: group.order, name: group.name })),
    round: {
      id: currentRound(activity).id,
      questions: roundQuestions(activity).map((question) => ({
        number: question.number,
        type: question.type,
        subQuestionCount: question.subQuestions.length,
        subQuestionLabels: subQuestionLabels(question),
      })),
    },
    rankingRule: rankingRuleView(activity),
    revision,
    serverTime: serverTime.toISOString(),
  };
}

/** 沒有任何學生在線上時的人數（每組 0）。 */
export function emptyPresence(activity: Activity): Presence {
  return { activityId: activity.id, online: Object.fromEntries(activity.groups.map((group) => [group.id, 0])) };
}

/** 老師版：公開資訊加上題目敘述、建立時間、切換紀錄、題目集名稱、各組線上人數與「題 × 組」矩陣。 */
export function toTeacherSnapshot(state: ActivityState, p
…（以下省略 11208 字元）
```

### 執行指令：Read broadcaster and google source　2026-11-29 14:11:14

```bash
cat server/src/realtime/broadcaster.ts && cat server/src/guided-notes/google-auth.ts server/src/guided-notes/google-sheets-source.ts | head -250
```

結果：
```
import type { TeacherSnapshot } from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { toScreenSnapshot, toStudentSnapshot, toTeacherSnapshot } from '../activities/snapshots';
import type { PresenceTracker } from './presence';
import { groupRoom, screenRoom, teacherRoom } from './rooms';
import type { RealtimeServer } from './socket';

export interface BroadcastResult {
  /** 送給老師房間的快照；切換階段的回覆使用同一份，內容與廣播相同。 */
  teacher: TeacherSnapshot;
}

/**
 * 廣播對象（003 research R-08）：階段切換與題目敘述切換送給所有人；被接受的提交只送給老師與送出的那一組，
 * 其他組與大螢幕收不到任何訊息，連「有人送出了」都不知道（R9）。
 */
export type BroadcastAudience = 'everyone' | { teacherAndGroup: string };

/** 改變活動狀態的服務在保存成功後呼叫（contracts/realtime.md「廣播」）。 */
export interface ActivityBroadcast {
  broadcast(state: ActivityState, audience: BroadcastAudience): BroadcastResult;
}

/**
 * 產生老師版 1 份、每組學生版各 1 份、大螢幕版 1 份快照，依廣播對象送到對應房間（002 research R-03、R-05）。
 * 沒有包含所有學生的房間，學生只會收到自己組別的快照。即時通道建立後才 `attach`，在那之前只產生不送出
 * （只測 HTTP API 時）。
 */
export class ActivityBroadcaster implements ActivityBroadcast {
  #io: RealtimeServer | null = null;
  readonly #presence: PresenceTracker;
  readonly #clock: () => Date;

  constructor(presence: PresenceTracker, clock: () => Date) {
    this.#presence = presence;
    this.#clock = clock;
  }

  attach(io: RealtimeServer): void {
    this.#io = io;
  }

  broadcast(state: ActivityState, audience: BroadcastAudience): BroadcastResult {
    const { activity } = state;
    const serverTime = this.#clock();
    const teacher = toTeacherSnapshot(state, this.#presence.countsFor(activity), serverTime);
    const io = this.#io;
    if (io !== null) {
      io.to(teacherRoom(activity.id)).emit('teacher:snapshot', teacher);
      const groups = audience === 'everyone' ? activity.groups : activity.groups.filter((group) => group.id === audience.teacherAndGroup);
      for (const group of groups) {
        io.to(groupRoom(activity.id, group.id)).emit('student:snapshot', toStudentSnapshot(state, group.id, serverTime));
      }
      if (audience === 'everyone') io.to(screenRoom(activity.id)).emit('screen:snapshot', toScreenSnapshot(state, serverTime));
    }
    return { teacher };
  }
}
import { readFileSync, statSync } from 'node:fs';
import type { GoogleDisabledReason } from '@buzzer/shared';
import { sheets } from '@googleapis/sheets';
import { GoogleAuth } from 'google-auth-library';
import type { Logger } from '../logger';
import { GoogleSheetsSource, type SheetsClient } from './google-sheets-source';
import type { GuidedNotesSource } from './source';

/** 本子功能只要求唯讀權限，從權限層面保證不會修改試算表（FR-005）。004 需要寫入時另外建立用戶端。 */
export const SHEETS_READONLY_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';

export type GoogleImportStatus =
  | { enabled: true; serviceAccountEmail: string; credentialsPath: string }
  | { enabled: false; reason: GoogleDisabledReason };

/** 匯入服務使用的 Google 介面；測試以假物件取代。 */
export interface GoogleImport {
  readonly status: GoogleImportStatus;
…（以下省略 7839 字元）
```

### 執行指令：Read cell grid, source, parser, question set　2026-11-29 14:11:17

```bash
cat server/src/guided-notes/cell-grid.ts | head -80 && cat server/src/guided-notes/source.ts && ls server/src/guided-notes/parser && sed -n 1,80p server/src/guided-notes/parser/index.ts && cat shared/src/question-set.ts | head -120
```

結果：
```
import { type CellValue, parseA1, toA1 } from '@buzzer/shared';

/** 合併範圍：左上角與右下角都包含在範圍內，從 1 起算。 */
export interface MergedRange {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

/** 解析 `B5:B6` 這類 A1 範圍；單一格子（`C3`）也可以，反向寫法會轉成左上到右下。 */
export function parseRange(range: string): MergedRange {
  const [start = '', end = start, ...rest] = range.split(':');
  if (rest.length > 0) {
    throw new RangeError(`不是有效的儲存格範圍：${range}`);
  }
  const a = parseA1(start);
  const b = parseA1(end);
  return {
    top: Math.min(a.row, b.row),
    left: Math.min(a.column, b.column),
    bottom: Math.max(a.row, b.row),
    right: Math.max(a.column, b.column),
  };
}

export function formatRange(range: MergedRange): string {
  return `${toA1(range.top, range.left)}:${toA1(range.bottom, range.right)}`;
}

export interface CellGridInit {
  sheetName: string;
  /** 每列一個陣列：`rows[0][0]` 是 A1。缺少的格子與 `undefined` 都視為 `null`。 */
  rows: readonly (readonly (CellValue | undefined)[] | undefined)[];
  merges: readonly MergedRange[];
  /** 合併範圍重疊時呼叫，由來源記錄 log；以先出現的範圍為準。 */
  onOverlap?: (kept: MergedRange, dropped: MergedRange) => void;
}

/**
 * 儲存格網格：兩種來源輸出的共同格式，交給同一個解析器（contracts/guided-notes-source.md）。
 * 建立時統一套用來源規則 2、3、6：合併範圍內非左上角的格子為 `null`、空字串為 `null`、
 * `lastRow` 與 `lastColumn` 只計算有值的格子。座標從 1 起算，超出範圍回傳 `null`。
 */
export class CellGrid {
  readonly sheetName: string;
  readonly lastRow: number;
  readonly lastColumn: number;
  readonly merges: readonly MergedRange[];
  private readonly rows: CellValue[][];

  constructor(init: CellGridInit) {
    this.sheetName = init.sheetName;
    this.merges = Object.freeze(keepFirstOfOverlaps(init.merges, init.onOverlap));

    const rows: CellValue[][] = init.rows.map((row) => Array.from(row ?? [], (value) => (value === undefined || value === '' ? null : value)));
    for (const merge of this.merges) {
      for (let row = merge.top; row <= merge.bottom; row++) {
        const cells = rows[row - 1];
        if (cells === undefined) continue;
        for (let column = merge.left; column <= merge.right; column++) {
          if ((row !== merge.top || column !== merge.left) && column <= cells.length) {
            cells[column - 1] = null;
          }
        }
      }
    }

    let lastRow = 0;
    let lastColumn = 0;
    rows.forEach((cells, index) => {
      const lastInRow = cells.findLastIndex((value) => value !== null) + 1;
      if (lastInRow > 0) {
        lastRow = index + 1;
        lastColumn = Math.max(lastColumn, lastInRow);
      }
    });
    this.lastRow = lastRow;
    this.lastColumn = lastColumn;
    this.rows = rows.slice(0, lastRow).map((cells) => cells.slice(0, lastColumn));
import type { CellGrid } from './cell-grid';

/**
 * 學習單來源（contracts/guided-notes-source.md）。產品匯入使用 Google 試算表；XlsxSource 僅供本機 parser fixtures，
 * 兩者提供相同格式的網格給解析器。004 匯出前重新讀表使用 Google 來源。
 */
export interface GuidedNotesSource {
  /** 唯讀地讀出整份活頁簿：所有工作表的值與合併範圍。讀不到時拋出 `SourceError`。 */
  readWorkbook(): Promise<WorkbookSnaps
…（以下省略 6392 字元）
```

### 執行指令：Find how parser is invoked in import　2026-11-29 14:11:20

```bash
grep -n "parseGuidedNotes\|parseOptions\|ParseOptions" -r server/src | grep -v "^server/src/guided-notes/parser" ; sed -n 1,60p server/src/guided-notes/parser/options.ts; sed -n 1,200p server/src/import/import-service.ts | grep -n "source\|parse\|class\|constructor\|google" | head -60
```

結果：
```
server/src/index.ts:22:  parseOptions: {
server/src/server.ts:7:import type { ParseOptions } from './guided-notes/parser';
server/src/server.ts:30:  parseOptions: Partial<ParseOptions>;
server/src/server.ts:67:    parseOptions: deps.parseOptions,
server/src/import/import-service.ts:12:import { type ParseOptions, detectHeader, parseGuidedNotes } from '../guided-notes/parser';
server/src/import/import-service.ts:24:  parseOptions: Partial<ParseOptions>;
server/src/import/import-service.ts:80:    const updated = this.deps.previews.update(previewId, { selectedSheet: sheetName, result: parseGuidedNotes(sheet.grid, this.deps.parseOptions) });
server/src/import/import-service.ts:126:    const sheets = workbook.sheets.map((sheet) => ({ name: sheet.name, hidden: sheet.hidden, hasHeader: detectHeader(sheet.grid, this.deps.parseOptions) !== null }));
server/src/import/import-service.ts:141:      result: parseGuidedNotes(selected.grid, this.deps.parseOptions),
/** 解析設定（data-model.md 的 ParseOptions）。關鍵字由 `config.ts` 的 `GN_*_KEYWORDS` 覆寫（FR-007）。 */
export interface ParseOptions {
  numberKeywords: readonly string[];
  questionKeywords: readonly string[];
  answerKeywords: readonly string[];
  /** 找表頭的列數，Q1 固定為 20，只在測試中調整。 */
  headerScanRows: number;
  /** 顯式作答標記（Q8）。 */
  marker: string;
}

export const DEFAULT_PARSE_OPTIONS: Readonly<ParseOptions> = Object.freeze({
  numberKeywords: ['題號'],
  questionKeywords: ['題目'],
  answerKeywords: ['作答'],
  headerScanRows: 20,
  marker: '{{答}}',
});

/** 以預設值補齊部分設定；關鍵字清單是空的時候也使用預設值，避免任何格子都符合。 */
export function resolveParseOptions(options: Partial<ParseOptions> = {}): ParseOptions {
  const keywords = (value: readonly string[] | undefined, fallback: readonly string[]) =>
    value !== undefined && value.some((keyword) => keyword.trim() !== '') ? value : fallback;
  return {
    numberKeywords: keywords(options.numberKeywords, DEFAULT_PARSE_OPTIONS.numberKeywords),
    questionKeywords: keywords(options.questionKeywords, DEFAULT_PARSE_OPTIONS.questionKeywords),
    answerKeywords: keywords(options.answerKeywords, DEFAULT_PARSE_OPTIONS.answerKeywords),
    headerScanRows: options.headerScanRows ?? DEFAULT_PARSE_OPTIONS.headerScanRows,
    marker: options.marker ?? DEFAULT_PARSE_OPTIONS.marker,
  };
}
10:import type { GoogleImport } from '../guided-notes/google-auth';
11:import { parseSpreadsheetUrl } from '../guided-notes/google-sheets-url';
12:import { type ParseOptions, detectHeader, parseGuidedNotes } from '../guided-notes/parser';
13:import { SourceError, type WorkbookSnapshot } from '../guided-notes/source';
23:  google: GoogleImport;
24:  parseOptions: Partial<ParseOptions>;
37:export class ImportService {
40:  constructor(deps: ImportServiceDeps) {
45:    const { status } = this.deps.google;
47:      google: status.enabled
49:        : { enabled: false, reason: status.reason, ...IMPORT_MESSAGES.googleDisabled[status.reason] },
54:    const { status } = this.deps.google;
56:      const { message, hint } = IMPORT_ME
…（以下省略 2018 字元）
```

### 執行指令：Read server wiring　2026-11-29 14:11:22

```bash
cat server/src/server.ts server/src/index.ts && sed -n 1,80p server/src/app.ts && sed -n 170,200p server/src/import/import-service.ts
```

結果：
```
import { type Server as HttpServer, createServer } from 'node:http';
import type express from 'express';
import { type ActivityLoadReport, ActivityService } from './activities/activity-service';
import { JsonFileActivityRepository } from './activities/json-file-activity-repository';
import { createApp } from './app';
import type { GoogleImport } from './guided-notes/google-auth';
import type { ParseOptions } from './guided-notes/parser';
import { ImportService } from './import/import-service';
import { PreviewStore } from './import/preview-store';
import type { Logger } from './logger';
import { JsonFileQuestionSetRepository } from './question-sets/json-file-question-set-repository';
import type { QuestionSetRepository } from './question-sets/question-set-repository';
import type { RandomInt } from './random';
import { createBuzzingHandlers } from './buzzing/buzzing-handlers';
import { BuzzingService } from './buzzing/buzzing-service';
import { createFairnessHandlers } from './fairness/fairness-handlers';
import { FairnessService } from './fairness/fairness-service';
import { createActivityHandlers, registerActivityChannel } from './realtime/activity-channel';
import { ActivityBroadcaster } from './realtime/broadcaster';
import { PresenceTracker } from './realtime/presence';
import { type RealtimeServer, attachRealtime } from './realtime/socket';
import type { TeacherAuth } from './teacher-auth/teacher-auth';

export interface ServerDeps {
  dataDir: string;
  /** 建置後的前端（web/dist）；null 表示不提供前端。 */
  webDistDir: string | null;
  logger: Logger;
  google: GoogleImport;
  parseOptions: Partial<ParseOptions>;
  teacherAuth: TeacherAuth;
  clock: () => Date;
  newId: () => string;
  /** 產生活動代碼使用；正式執行時是 `crypto.randomInt`。 */
  randomInt: RandomInt;
  /** 預設保存在 `<dataDir>/question-sets/`；測試可以換成記憶體版本。 */
  questionSets?: QuestionSetRepository;
}

export interface BuiltApp {
  app: express.Express;
  importService: ImportService;
  questionSets: QuestionSetRepository;
  activities: ActivityService;
  presence: PresenceTracker;
  broadcaster: ActivityBroadcaster;
  /** 啟動時讀回活動的結果。 */
  loadReport: ActivityLoadReport;
}

export interface BuiltServer extends BuiltApp {
  httpServer: HttpServer;
  io: RealtimeServer;
}

/**
 * 組裝服務與 Express 應用程式，並讀回保存的活動（002 research R-08：先讀回再接受連線）。
 * 只測 HTTP API 的測試（test-app）直接使用；完整伺服器由 `buildServer` 再加上即時通道。
 */
export async function buildApp(deps: ServerDeps): Promise<BuiltApp> {
  const { logger, clock, newId, teacherAuth } = deps;
  const questionSets = deps.questionSets ?? new JsonFileQuestionSetRepository(deps.dataDir, logger);
  const importService = new ImportService({
    previews: new PreviewStore(clock),
    questionSets,
    google: deps.google,
    parseOptions: deps.parseOptions,
    clock,
    newId,
    logger,
  });
  const presence = new PresenceTracker();
  // 即時通道在 buildServer 才建立，建立後再 attach；只測 HTTP 時廣播器不送出任何事件。
  const broadcaster = new ActivityBroadcaster(presence, clock);
  const activities = new Ac
…（以下省略 7548 字元）
```

### 執行指令：Read activity service API and routes　2026-11-29 14:11:26

```bash
grep -n "^  [a-z#].*(.*{$\|^export\|^  async\|^  get\|^  readonly" server/src/activities/activity-service.ts | head -50 && cat server/src/activities/activity-routes.ts | head -60 && cat server/src/http/api-error.ts | head -40
```

結果：
```
27:export interface ActivityServiceDeps {
38:export interface ActivityLoadReport {
45:export interface ActivityState {
46:  readonly activity: Activity;
48:  readonly events: readonly ActivityEvent[];
55:export interface ActivityChange {
64:export interface Decision<R> {
70:export interface TransactOutcome<R> {
85:export class ActivityService {
86:  readonly #deps: ActivityServiceDeps;
87:  readonly #states = new Map<string, ActivityState>();
88:  readonly #idByCode = new Map<string, string>();
90:  readonly #reservedCodes = new Set<string>();
92:  readonly #queue = new KeyedSerialQueue();
94:  constructor(deps: ActivityServiceDeps) {
99:  async load(): Promise<ActivityLoadReport> {
117:  async create(request: CreateActivityRequest): Promise<ActivitySummary> {
170:  transact<R>(activityId: string, decide: (state: ActivityState) => Decision<R>): Promise<TransactOutcome<R>> {
186:  async #apply(state: ActivityState, change: ActivityChange): Promise<ActivityState> {
212:  async changePhase(activityId: string, to: Phase, teacher: TeacherSession): Promise<BroadcastResult> {
232:  list(): ActivitySummary[] {
239:  getById(id: string): Activity | null {
244:  getState(id: string): ActivityState | null {
249:  getByCode(input: string): Activity | null {
254:  getStateByCode(input: string): ActivityState | null {
259:  #remember(state: ActivityState): void {
267:export function toActivitySummary(activity: Activity): ActivitySummary {
import { type ActivityListResponse, CreateActivityRequestSchema, type CreateActivityResponse } from '@buzzer/shared';
import { Router } from 'express';
import type { ActivityService } from './activity-service';

/** 活動 API（002 contracts/http-api.md），掛在 `/api/teacher` 之下、老師驗證之後。 */
export function activityRoutes(activities: ActivityService): Router {
  const router = Router();

  router.get('/activities', (_req, res) => {
    res.json({ activities: activities.list() } satisfies ActivityListResponse);
  });

  router.post('/activities', async (req, res) => {
    const request = CreateActivityRequestSchema.parse(req.body);
    res.status(201).json({ activity: await activities.create(request) } satisfies CreateActivityResponse);
  });

  return router;
}
import { API_ERROR_STATUS, type ApiErrorBody, type ApiErrorCode } from '@buzzer/shared';

export interface ApiErrorOptions {
  hint?: string;
  details?: Record<string, unknown>;
  cause?: unknown;
}

/**
 * 要回傳給畫面的錯誤。服務與路由直接拋出，由 `error-handler.ts` 轉成
 * `{ error: { code, message, hint, details } }`；HTTP 狀態碼由錯誤代碼決定（shared 的 `API_ERROR_STATUS`）。
 */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly hint: string | undefined;
  readonly details: Record<string, unknown> | undefined;

  constructor(code: ApiErrorCode, message: string, options: ApiErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = 'ApiError';
    this.code = code;
    this.status = API_ERROR_STATUS[code];
    this.hint = options.hi
…（以下省略 307 字元）
```

### 執行指令：List server tests and fixtures　2026-11-29 14:11:29

```bash
ls server/tests server/tests/* | head -80 && ls tests/fixtures tests/fixtures/* | head -40
```

結果：
```
server/tests:
helpers
integration
unit

server/tests/helpers:
activity-sample.ts
event-sample.ts
fake-activity-repository.ts
fake-question-set-repository.ts
fixtures.ts
google-fake.ts
grid-builder.ts
guided-notes-sheet.ts
question-set-sample.ts
realtime-harness.ts
recording-broadcaster.ts
seeded-random.ts
test-app.ts

server/tests/integration:
activities-api.test.ts
app.test.ts
buzzing-order.test.ts
buzzing-question-text.test.ts
buzzing-restart.test.ts
buzzing-scale.test.ts
buzzing-submit.test.ts
buzzing-visibility.test.ts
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
teacher-auth-api.test.ts

server/tests/unit:
activities
buzzing
config.test.ts
fairness
guided-notes
http
import
logger.test.ts
question-sets
realtime
storage
teacher-auth
tests/fixtures:
google-sheets
guided-notes
question-sets

tests/fixtures/google-sheets:
README.md
T2-group.sheets.json

tests/fixtures/guided-notes:
README.md
T1-single.xlsx
T2-group.xlsx
T3-shifted.xlsx
T4-large.xlsx
T5-errors-duplicate.xlsx
T5-errors-no-header.xlsx
T6-marker.xlsx
expected.json

tests/fixtures/question-sets:
README.md
T2-group.json
```

### 執行指令：Read test helpers　2026-11-29 14:11:32

```bash
cat server/tests/helpers/fixtures.ts server/tests/helpers/google-fake.ts server/tests/helpers/test-app.ts | head -200
```

結果：
```
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/** repo 根目錄 `tests/fixtures/guided-notes/` 下的測試資料（兩組共用，見該資料夾的 README）。 */
export function fixturePath(fileName: string): string {
  return fileURLToPath(new URL(`../../../tests/fixtures/guided-notes/${fileName}`, import.meta.url));
}

const A1 = z.string().regex(/^[A-Z]+[1-9][0-9]*$/);
const Column = z.string().regex(/^[A-Z]+$/);

const ExpectedLayoutSchema = z.object({
  mode: z.enum(['header', 'marker']),
  headerRow: z.number().int().positive(),
  numberColumn: Column,
  questionColumn: Column.nullable(),
  answerColumn: Column,
  answerColumnEnd: Column,
});

const ExpectedQuestionSchema = z.object({
  number: z.number().int().positive(),
  rawNumber: z.union([z.number(), z.string()]),
  numberCell: A1,
  type: z.enum(['single', 'group']),
  subQuestions: z.array(z.object({ label: z.string().nullable(), labelCell: A1.nullable(), answerCell: A1 })).min(1),
});

const ExpectedFixtureSchema = z.discriminatedUnion('ok', [
  z.object({
    file: z.string(),
    sheet: z.string(),
    ok: z.literal(true),
    layout: ExpectedLayoutSchema,
    stats: z.object({
      questionCount: z.number().int(),
      singleCount: z.number().int(),
      groupCount: z.number().int(),
      answerCellCount: z.number().int(),
    }),
    questions: z.array(ExpectedQuestionSchema).min(1),
  }),
  z.object({
    file: z.string(),
    sheet: z.string(),
    ok: z.literal(false),
    layout: ExpectedLayoutSchema.nullable(),
    errors: z.array(z.object({ code: z.string(), cells: z.array(A1) })).min(1),
  }),
]);
export type ExpectedFixture = z.infer<typeof ExpectedFixtureSchema>;

const ExpectedFileSchema = z.object({
  version: z.literal(1),
  description: z.string(),
  fixtures: z.array(ExpectedFixtureSchema),
});

/** 讀取 `expected.json`：T1～T5 的預期解析結果（機器可讀版的 README「預期解析結果」）。 */
export function loadExpectedResults(): ExpectedFixture[] {
  const text = readFileSync(fixturePath('expected.json'), 'utf8');
  return ExpectedFileSchema.parse(JSON.parse(text)).fixtures;
}

/** repo 根目錄 `tests/fixtures/question-sets/` 下的題目集測試資料（002 起的活動測試共用，見該資料夾的 README）。 */
export function questionSetFixturePath(fileName: string): string {
  return fileURLToPath(new URL(`../../../tests/fixtures/question-sets/${fileName}`, import.meta.url));
}
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { SheetsClient, SpreadsheetData, SpreadsheetsGetParams } from '../../src/guided-notes/google-sheets-source';

/** `tests/fixtures/google-sheets/T2-group.sheets.json`：T2 的 `spreadsheets.get` 回應（每次回傳新的複本）。 */
export function t2SheetsResponse(): SpreadsheetData {
  const path = fileURLToPath(new URL('../../../tests/fixtures/google-sheets/T2-group.sheets.json', import.meta.url));
  return JSON.parse(readFileSync(path, 'utf8')) as SpreadsheetData;
}

/** 假的 sheets 用戶端：記錄每次請求，回傳指定的資料或錯誤。 */
export function fakeSheetsClient(respond: (params: SpreadsheetsGetPa
…（以下省略 3911 字元）
```

### 執行指令：Read grid helpers and T2 fixture　2026-11-29 14:11:36

```bash
cat server/tests/helpers/grid-builder.ts server/tests/helpers/guided-notes-sheet.ts | head -120; python3 -c "
import json;d=json.load(open('tests/fixtures/question-sets/T2-group.json'));print(d['source']);print(json.dumps(d['questions'][0],ensure_ascii=False)[:800]); print(d['layout'])"; cat tests/fixtures/google-sheets/README.md | head -30
```

結果：
````
import { type CellValue, parseA1 } from '@buzzer/shared';
import { CellGrid, parseRange } from '../../src/guided-notes/cell-grid';

/**
 * 以「每列一個陣列」加上 A1 合併範圍字串建立儲存格網格，供解析器測試合成各種版型。
 *
 * ```ts
 * buildGrid(
 *   [
 *     [null, '題號', '題目', null, null, null, '作答', null],
 *     [null, 1, '第一題', null, null, null, '（1）', null],
 *   ],
 *   ['G1:H1'],
 * );
 * ```
 *
 * 合併範圍內非左上角的格子由 `CellGrid` 一律設為 `null`，所以測試寫成什麼值都不影響結果，
 * 和兩種來源的規則 2 相同（contracts/guided-notes-source.md）。
 */
export function buildGrid(rows: readonly (readonly (CellValue | undefined)[])[], merges: readonly string[] = [], sheetName = '學習單'): CellGrid {
  return new CellGrid({ sheetName, rows, merges: merges.map(parseRange) });
}

/** 複製網格並改寫指定的格子（A1 → 新值），合併範圍不變。用來在真實測試資料上做變化，例如填入 `{{答}}`。 */
export function editGrid(grid: CellGrid, edits: Readonly<Record<string, CellValue>>): CellGrid {
  const rows: CellValue[][] = [];
  for (let row = 1; row <= grid.lastRow; row++) {
    const values: CellValue[] = [];
    for (let column = 1; column <= grid.lastColumn; column++) values.push(grid.value(row, column));
    rows.push(values);
  }
  for (const [a1, value] of Object.entries(edits)) {
    const { row, column } = parseA1(a1);
    const target = (rows[row - 1] ??= []);
    while (target.length < column) target.push(null);
    target[column - 1] = value;
    for (let index = rows.length; index < row; index++) rows[index] ??= [];
  }
  return new CellGrid({ sheetName: grid.sheetName, rows, merges: grid.merges });
}
import type { CellValue, ParseResult } from '@buzzer/shared';
import { ParseResultSchema } from '@buzzer/shared';
import type { CellGrid } from '../../src/guided-notes/cell-grid';
import { buildGrid } from './grid-builder';

/**
 * 依官方範本的欄位合成學習單：A 空白、B 題號、C 題目、G:H 作答（表頭 G1:H1 合併），表頭在第 1 列。
 * 只寫測試需要的格子，讓每個案例專注在一條規則。
 */
export const OFFICIAL_HEADER: CellValue[] = [null, '題號', '題目', null, null, null, '作答', null];

/** 一列：題號、題目、作答欄 G、作答範圍第二欄 H。 */
export function row(number: CellValue, question: CellValue = null, g: CellValue = null, h: CellValue = null): CellValue[] {
  return [null, number, question, null, null, null, g, h];
}

/** 第 1 列是表頭（作答 G1:H1 合併），題目從第 2 列開始。 */
export function officialSheet(rows: CellValue[][], merges: string[] = []): CellGrid {
  return buildGrid([OFFICIAL_HEADER, ...rows], ['G1:H1', ...merges]);
}

/** 解析結果必須符合 shared 的 schema（例如題型與小題數一致、errors 只放錯誤）。 */
export function expectValidResult(result: ParseResult): ParseResult {
  return ParseResultSchema.parse(result);
}

/** 取出成功的結果；失敗時直接讓測試失敗並顯示錯誤。 */
export function okResult(result: ParseResult): Extract<ParseResult, { ok: true }> {
  expectValidResult(result);
  if (!result.ok) {
    throw new Error(`預期解析成功，實際錯誤：${result.errors.map((issue) => issue.message).join('；')}`);
  }
  return result;
}

/** 每題每個小題的作答格與標籤格，方便一次比對。 */
export function answerMap(result: Extract<ParseResult, { ok: true }>) {
  return result.questions.map((question) => ({
    number: question.number,
    type: question.type,
    cells
…（以下省略 2078 字元）
````

### 執行指令：Look at 005 contract/quickstart/checklist formats　2026-11-29 14:11:48

```bash
cat specs/005-fair-ranking/contracts/http-api.md && sed -n 1,40p specs/005-fair-ranking/quickstart.md && sed -n 1,30p specs/005-fair-ranking/checklists/requirements-quality.md && cat specs/004-results-export/checklists/requirements.md | head -20
```

結果：
````
# Contract：005 對 HTTP API 的修改

> 沿用 002 的 [contracts/http-api.md](../../002-activity-session/contracts/http-api.md)，這裡只寫修改的部分。005 沒有新增 HTTP API。

## POST /api/teacher/activities（修改）

建立活動時可以選擇排名規則（FR-001、FR-002、research R-02）。

請求新增選填欄位 `rankingRule`：

```json
{ "questionSetId": "0f6c1d2e-…", "name": "計算機概論學習單", "groups": ["第 1 組", "第 2 組"], "rankingRule": "cap" }
```

- `rankingRule` 是 `"speed"`（純速度）或 `"cap"`（均分上限）；省略時為 `"speed"`（US1 情境 1）。舊的呼叫端不用修改。
- 規則保存在活動檔的 `rankingRule`，建立時的選擇不寫更改紀錄（data-model「RankingRuleChange」）。

回應不變：`201`，`{ "activity": ActivitySummary }`。規則與上限在之後的 `teacher:watch` 快照中（`rankingRule`）。

錯誤：`rankingRule` 不是 `"speed"`、`"cap"` 時回覆 `400 VALIDATION_ERROR`（002 的請求驗證）；其他錯誤不變。

## 測試對照

| 規則 | 測試 |
|---|---|
| 省略時為純速度、帶 `cap` 時為均分上限、不正確的代碼回覆 400 | `server/tests/integration/activities-api.test.ts`（擴充） |
| 建立時寫入規則、紀錄為空 | `server/tests/unit/activities/activity-service-create.test.ts`（擴充） |
# Quickstart：驗證 005 公平機制

> 實作完成後，用這份指南確認功能符合 spec。自動測試對應的情境寫在每段最後；人工驗證的步驟、結果與截圖記錄在
> `docs/manual-tests/005-fair-ranking.md`（憲章原則六）。指令以 Windows PowerShell 為準。
> 事件與錯誤代碼見 [contracts/realtime.md](./contracts/realtime.md)、[contracts/http-api.md](./contracts/http-api.md)，
> 資料格式見 [data-model.md](./data-model.md)。

## 事前準備

1. 依 [002 的 quickstart「事前準備」](../002-activity-session/quickstart.md#事前準備)：`npm install`、設定老師 PIN、
   準備 T2 題目集（`node scripts/seed-question-set.mjs data`）、`npm run dev`。
2. T2 有 4 題：第 1、2 題是有（1）（2）兩個小題的題組，第 3、4 題是單題。配 2 組時上限是 ⌈4 ÷ 2⌉ = 2，正好是 spec US2 的範例。
3. 依 D10 並排開啟：老師控制頁 1 個、第 1 組學生頁 1 個、第 2 組學生頁 1 個、大螢幕 1 個。

## 情境 A：建立活動時選擇規則（US1 情境 1、2；FR-001、FR-003）

1. 老師進入「建立活動」，選 T2 題目集，組別保留 2 組。「排名規則」預設選在「純速度」。
2. 改選「均分上限」：選項旁顯示「每組最多成功 2 題」。把組數加到 3 組：改成「每組最多成功 2 題」（⌈4 ÷ 3⌉ = 2）；
   加到 5 組：改成「每組最多成功 1 題」。改回 2 組。
3. 按「建立活動」：控制頁顯示「排名規則」的選擇，目前是「均分上限」，旁邊是「每組最多成功 2 題」。
4. 第 1、2 組學生加入、大螢幕輸入代碼：兩個學生頁與大螢幕都顯示「排名規則：均分上限（每組最多成功 2 題）」。

自動測試：`web/tests/activity-create-page.test.tsx`、`server/tests/integration/activities-api.test.ts`、`fairness-rule.test.ts`。

## 情境 B：準備中更改、開始後鎖住（US1 情境 2～4；FR-002；SC-004）

1. 活動仍在「準備中」。老師在控制頁改選「純速度」：1 秒內兩個學生頁與大螢幕都改成「排名規則：純速度」。
2. 再改回「均分上限」：1 秒內三個頁面都改回「均分上限（每組最多成功 2 題）」。
3. 老師按「開始」：控制頁的規則選擇變成唯讀文字「排名規則：均分上限（每組最多成功 2 題）」，沒有可以點的選項。
4. 「開始後再送更改」與「從學生頁送出更改」都沒有畫面可以操作，由自動測試直接送出事件：回覆「搶答開始後不能更改規則。」與
   「只有老師頁面可以進行這個操作。」，規則不變。
5. 檢查 `data/activities/<活動編號>.json`：`rankingRule` 是 `"cap"`，`rankingRuleChanges` 有兩筆（cap → speed、speed → cap），
   時間都早於「開始」的切換紀錄。

自動測試：`fairness-rule.test.ts`（開始後、已結束、學生、大螢幕各重複送出，全部被拒）、`web/tests/ranking-rule-control.test.tsx`、
`web/tests/activity-control-page.test.tsx`。

## 情境 C：均分上限的範例（US2 情境 2；US3 情境 1；FR-006、FR-010、FR-011、FR-015）

在情境 B 的活動中，依 spec US2 的順序送出（每一步等畫面顯示「已送出」再做下一步）：
# 需求品質 Checklist：005 公平機制

**Purpose**：由非負責人的組員檢查 spec 的需求是否完整、清楚、可以測試，邊界情境有沒有涵蓋，以及每條需求能不能對應到
`docs/共同需求基準.md` 的編號。這份清單檢查的是需求寫得好不好，不是程式做得對不對。
**Created**：2026-10-23
**Feature**：[spec.md](../spec.md)（並參考 [plan.md](../plan.md)、[research.md](../research.md)、[data-model.md](../data-model.md)、[contracts/](../contracts/)）

**Note**：Th
…（以下省略 2398 字元）
````

### 執行指令：Check marker mode and xlsx source　2026-11-29 14:12:53

```bash
sed -n 1,60p server/src/guided-notes/parser/marker.ts | grep -v "^import" | head -60; grep -n "XlsxSource\|export class\|export function" server/src/guided-notes/xlsx-source.ts | head
```

結果：
```
export interface MarkerScanResult extends ScanResult {
  /** 有題號但沒有任何標記、因此沒有匯入的題號；題號不連續的檢查仍要把它們算進去。 */
  numbersWithoutMarker: number[];
}

interface Position {
  row: number;
  column: number;
}

interface SkipState {
  numberCell: CellRef;
  raw: CellValue;
  skipped: CellRef[];
}

/** 表頭以下（不含表頭列）是否有任何格子含作答標記（Q8、FR-014）。 */
export function hasMarker(grid: CellGrid, headerRow: number, marker: string): boolean {
  for (let row = headerRow + 1; row <= grid.lastRow; row++) {
    if (markerCells(grid, row, marker).length > 0) return true;
  }
  return false;
}

/** 這一列含標記的格子，依欄排序。合併範圍內非左上角的格子在 CellGrid 中是 null，所以每個合併範圍只會出現一次（左上角）。 */
function markerCells(grid: CellGrid, row: number, marker: string): Position[] {
  const cells: Position[] = [];
  for (let column = 1; column <= grid.lastColumn; column++) {
    const value = grid.value(row, column);
    if (typeof value === 'string' && containsMarker(value, marker)) cells.push({ row, column });
  }
  return cells;
}

/**
 * 標記模式的逐列掃描（Q8、FR-014、research R-12）。題目仍依表頭的題號欄決定（與表頭模式相同，含 FR-019 的略過），
 * 只有作答格改成含標記的格子：每個標記屬於所在列或上方最近一個有題號的列那一題，同一題內依列、再依欄排序成小題。
 *
 * - 標籤：標記格本身以「（n）」開頭時取自標記格；否則取自同一列作答欄的標籤格（FR-013）；都沒有時沒有標籤。
 * - 第一題之前的標記記為 `ORPHAN_MARKER`，其他有內容的列記為 `ORPHAN_ROW`。
 * - 沒有任何標記的題目不匯入，記為 `QUESTION_WITHOUT_MARKER`。
 */
export function scanMarkerQuestions(grid: CellGrid, layout: HeaderLayout, marker: string): MarkerScanResult {
  const sheet = grid.sheetName;
  const { numberColumn, questionColumn, answerColumn } = layout;
  const questions: ScannedQuestion[] = [];
  const warnings: ParseWarning[] = [];
  const orphanRows: { row: number; cell: CellRef }[] = [];
  const numbersWithoutMarker: number[] = [];
  let current: ScannedQuestion | null = null;
  let skipping: SkipState | null = null;

16:export interface XlsxSourceOptions {
25:export class XlsxSource implements GuidedNotesSource {
30:  constructor(fileName: string, data: Buffer, options: XlsxSourceOptions = {}) {
```

### 執行指令：Write 004 data-model.md　2026-11-29 14:13:24

````bash
mkdir -p /home/user/w004/specs/004-results-export/contracts && cat > /home/user/w004/specs/004-results-export/data-model.md <<'EOF'
# Data Model: 結果與匯出

> 沿用 001 的題目集（`QuestionSet`、`Question`、`SubQuestion`、`CellRef`）、002 的活動與快照、003 的事件紀錄與排名規則介面、
> 005 的最終順位與說明句子。這裡只列 004 新增或修改的部分。結果不保存（FR-003），只有匯出備份寫成檔案。

## 結果（不保存，research R-01）

由 `rankingRuleFor(activity).rank({ events, questionNumbers, groups })` 重算。004 不另外判定成功組。

### 老師版

沿用 003／005 的 `TeacherQuestionAnswers`（`winnerGroupId`、`noWinnerNote`、`entries[]`：`groupId`、`position`、`finalPosition`、
`skipped`、`note`、`answers`、`submittedAt`），不新增欄位。結果頁在「已結束」時直接使用老師快照的 `answers`。

### PublicQuestionResult（學生版與大螢幕版，`shared/src/results.ts`）

| 欄位 | 型別 | 說明 |
|---|---|---|
| `questionNumber` | 正整數 | 依回合題目順序 |
| `winner` | `{ groupId, answers: string[] }` 或 `null` | 成功組與它正規化後的答案（依小題順序） |
| `ranking` | `{ groupId, position }[]` | 所有被接受提交的組（含成功組），依原始順位；**沒有答案** |
| `noWinnerNote` | `string` 或 `null` | 有提交但沒有成功組時的原因（005 的句子）；其他情況為 `null` |

- strict schema：多出任何欄位就解析失敗（SC-007）。
- 「沒有組別送出」⇔ `ranking` 是空陣列（畫面自己產生文字）。
- 不變條件：`winner` 不是 `null` 時，`winner.groupId` 出現在 `ranking`；`winner` 與 `noWinnerNote` 不會同時不是 `null`。

### SubmittedCount（大螢幕版，E4-3）

`{ questionNumber: 正整數, count: 非負整數 }`：該題被接受的提交數，依回合題目順序每題一筆。不含組名、答案與順位（FR-021）。

## 快照的修改（`shared/src/realtime.ts`）

| 快照 | 新欄位 | 內容 |
|---|---|---|
| `StudentSnapshot` | `results: PublicQuestionResult[] \| null` | 只有 `phase` 是 `ended` 時是陣列（FR-002、R9） |
| `ScreenSnapshot` | `submittedCounts: SubmittedCount[]` | 每個階段都有（準備中全部是 0） |
| `ScreenSnapshot` | `results: PublicQuestionResult[] \| null` | 只有 `phase` 是 `ended` 時是陣列（FR-022） |

大螢幕版本號：`1 + 階段切換數 + 規則更改數 + 被接受的提交數`（research R-03），只會遞增、重新啟動後重算出相同的值。
學生版與老師版的版本號不變。

## 寫回計畫 WritePlan（`server/src/export/write-plan.ts`，記憶體）

```ts
interface WritePlanCell {
  a1: string;                    // 作答格，例如 "H5"（工作表名稱在計畫上）
  questionNumber: number;
  subQuestionOrder: number;
  label: string | null;          // 001 的標籤原文，例如「（1）」
  current: CellValue;            // 重新讀取時的內容
  next: string;                  // 即將寫入的文字
  overwrites: boolean;           // current 不是空白且與 next 不同
}
interface WritePlan {
  sheetName: string;
  cells: WritePlanCell[];        // 依題號、小題
  skipped: { questionNumber: number; reason: string }[];   // Q13
}
```

`next` 的產生規則（research R-05）依序判斷：

1. 基準值（備份中有原值時用原值，否則用 `current`）是含有 `{{答}}` 的文字 → 以答案取代第一個標記、保留前後文字（Q8）。
2. 標籤格與作答格是同一格 → `${label}${answer}`（Q7）。
3. 其他 → 答案本身。

`skipped.reason`：沒有被接受的提交時為「沒有組別送出」，否則為 005 的 `noWinnerNote`。

## 定位比對結果 RelocationDifference（`shared/src/api/export.ts`）

| 欄位 | 說明 |
|---|---|
| `questionNumber` | 題號；工作表層級的差異為 `null` |
| `cell` | 相關的儲存格 A1；沒有時為 `null` |
| `message` | 繁體中文說明，例如「第 2 題（1）的作答格：匯入時是 H6，現在是 H7」 |

比對項目（research R-04）：工作表（以 gid 尋找、名稱相同）、解析是否成功、題號清單、每題的題號格、題型、小題數、
每個小題的標籤、標籤格、作答格。差異清單不是空的就回覆 `EXPORT_MISMATCH`，`details.differences` 是這個清單。

## 匯出備份 ExportRecord（`data/exports/<活動編號>.json`，research R-07）

```json
{
  "schemaVersion": 1,
  "activityId": "…",
  "spreadshe
…（以下省略 1559 字元）
````

結果：
```
ok
```

### 執行指令：Fix CSV order and research noSubmission　2026-11-29 14:13:29

```bash
cd /home/user/w004/specs/004-results-export && sed -i 's/列的順序：題號（回合順序）→ 原始順位 → 小題。/列的順序依 FR-015：題號（回合順序）→ 小題 → 原始順位。/' data-model.md && grep -n "列的順序" data-model.md && sed -i 's/`PublicQuestionResult = { questionNumber, winner: { groupId, answers } | null, ranking: \[{ groupId, position }\], noWinnerNote, noSubmission }`。/`PublicQuestionResult = { questionNumber, winner: { groupId, answers } | null, ranking: [{ groupId, position }], noWinnerNote }`（`ranking` 是空陣列就是「沒有組別送出」）。/' research.md && grep -n "PublicQuestionResult =" research.md
```

結果：
```
133:列的順序依 FR-015：題號（回合順序）→ 小題 → 原始順位。UTF-8 BOM、CRLF、RFC 4180 引號（含逗號、雙引號、換行時加引號，雙引號重複）。
32:- **Decision**：`PublicQuestionResult = { questionNumber, winner: { groupId, answers } | null, ranking: [{ groupId, position }], noWinnerNote }`（`ranking` 是空陣列就是「沒有組別送出」）。
[This command modified 1 file you've previously read: research.md. Call Read before editing.]
```

### 執行指令：Update research R-08 and plan error count　2026-11-29 14:13:34

```bash
python3 - <<'EOF'
import re
p='research.md'; s=open(p).read()
s=s.replace("- **Decision**：還原預覽：讀取備份中每一格的目前內容，","- **Decision**：還原預覽：先做與匯出相同的定位比對（R-04，覆蓋層會把人工修改的格子也換回原值，所以只會因版面改變而停止），再讀取備份中每一格的目前內容，")
open(p,'w').write(s)
p='plan.md'; s=open(p).read()
s=s.replace("9 個錯誤代碼","7 個錯誤代碼").replace("＋ 9 個錯誤代碼","＋ 7 個錯誤代碼")
open(p,'w').write(s)
EOF
grep -n "錯誤代碼" plan.md; grep -n "還原預覽：先做" research.md | cut -c1-80
```

結果：
```
49:**Scale/Scope**：一位老師；每個活動 2～10 組、數十題；新增 5 個老師 HTTP API、7 個錯誤代碼、學生與大螢幕快照各 1～2 個欄位、
98:└── api/errors.ts                  ＋ 7 個錯誤代碼
82:- **Decision**：還原預覽：先做與匯出相同的定位比對（R-04�
```

### 執行指令：Write http-api and realtime contracts　2026-11-29 14:14:06

````bash
sed -i 's/新增 5 個老師 HTTP API/新增 6 個老師 HTTP API/' plan.md && cat > contracts/http-api.md <<'EOF'
# Contract：004 的 HTTP API

> 沿用 002 的 [contracts/http-api.md](../../002-activity-session/contracts/http-api.md)：全部掛在 `/api/teacher` 之下，
> 需要 `Authorization: Bearer <老師憑證>`（沒有時 `401 TEACHER_AUTH_REQUIRED`）；錯誤格式為 `{ error: { code, message, hint?, details? } }`（約定 1）。
> 型別在 `shared/src/api/export.ts`。`:id` 是活動編號；找不到活動時一律 `404 ACTIVITY_NOT_FOUND`。

## GET /activities/:id/results.csv（FR-014～FR-017）

- 活動不是「已結束」→ `409 ACTIVITY_NOT_ENDED`。
- 成功：`200`，`Content-Type: text/csv; charset=utf-8`，
  `Content-Disposition: attachment; filename="results.csv"; filename*=UTF-8''<活動名稱-結果.csv 的百分比編碼>`。
- 內容見 [data-model「結果 CSV 列」](../data-model.md#結果-csv-列serversrcresultsresults-csvtsresearch-r-10)。

## GET /activities/:id/export（匯出區的狀態）

```json
{ "status": {
    "available": false,
    "reason": "NOT_ENDED",
    "message": "活動結束後才能匯出到試算表。",
    "serviceAccountEmail": "quiz@….iam.gserviceaccount.com",
    "spreadsheetTitle": "計算機概論基礎 學習單",
    "sheetName": "學習單",
    "canRestore": false,
    "history": [ { "kind": "export", "at": "…", "cellCount": 6 } ]
} }
```

- `reason`：`null`（可以匯出）、`NOT_ENDED`、`NOT_GOOGLE`（題目集來自 `.xlsx`，E4-4 延期）、`GOOGLE_DISABLED`（伺服器沒有可用的服務帳號金鑰）。
- `canRestore`：有備份而且最後一次是匯出（`written` 不是 `null`）。
- `serviceAccountEmail`：Google 停用時為 `null`；`spreadsheetTitle`、`sheetName`：不是 Google 題目集時為 `null`。

## POST /activities/:id/export/preview（FR-004～FR-008、Q11）

請求內容：`{}`。

1. 檢查：未結束 → `409 ACTIVITY_NOT_ENDED`；不是 Google 題目集 → `409 EXPORT_NOT_GOOGLE`；Google 停用 → `409 GOOGLE_DISABLED`。
2. 重新讀取試算表：讀不到 → `403 SPREADSHEET_NOT_ACCESSIBLE`（`details.serviceAccountEmail`）、`504 GOOGLE_TIMEOUT`、`502 GOOGLE_UNAVAILABLE`（與 001 相同）。
3. 定位比對（含覆蓋層）：不一致 → `409 EXPORT_MISMATCH`，`details.differences: RelocationDifference[]`；**沒有任何寫入**。
4. 成功：`200`

```json
{ "preview": {
    "planId": "5f0c…",
    "expiresAt": "2026-11-29T08:10:00.000Z",
    "spreadsheetTitle": "計算機概論基礎 學習單",
    "sheetName": "學習單",
    "cells": [ { "a1": "H5", "questionNumber": 1, "subQuestionOrder": 1, "label": "（1）", "current": null, "next": "CPU", "overwrites": false } ],
    "skipped": [ { "questionNumber": 4, "reason": "沒有組別送出" } ]
} }
```

- `current` 以文字顯示（數字、布林轉成文字），空白為 `null`。
- `cells` 是空的（沒有任何成功組）時 `planId` 為 `null`，畫面說明沒有要寫入的格子（spec 邊界情況）。

## POST /activities/:id/export/confirm（FR-009～FR-011）

請求：`{ "planId": "5f0c…" }`。

- 找不到、過期、已用過或屬於別的活動 → `404 EXPORT_PLAN_NOT_FOUND`（提示重新產生預覽）。
- 先保存備份，再以 `values.batchUpdate`（`RAW`）一次寫入。Google 回 403 → `403 EXPORT_PERMISSION_DENIED`
  （`details.serviceAccountEmail`，提示共享為「編輯者」）；其他失敗 → `502 EXPORT_WRITE_FAILED`（提示備份已保存，可重新匯出或還原）。
- 成功：`200`，`{ "result": { "cellCount": 6, "at": "…" } }`。

## POST /activities/:id/restore/preview（FR-012、Q12）

請求內容：`{}`。

- 沒有備份或已經還原 → `409 NOTHING_TO_RESTORE`。
- 與匯出相同的檢查、重新讀取與定位比對（錯誤代碼相同）。
- 成功：`200`

```json
{ "preview": {
    "planId": "9a1b…",
    "expiresAt": "…",
    "cells": [ { "a1": "H5", "current": "CPU（老師改過）", "written": "CPU",
…（以下省略 2501 字元）
````

結果：
```
ok
[This command modified 1 file you've previously read: plan.md. Call Read before editing.]
```

### 進度清單　2026-11-29 14:14:11

```
今晚完成 SpecKit 版（截止 11/30 00:00）

✓ 拉最新仓库、读 Gmail、整理现况
✓ 002 / 003 / 005 分支更新到 v0.7（合并新版 001，测试全绿，已推送）
✓ 004 spec 依 v0.7 修订
✱ 004 plan 阶段文件（plan、research、data-model、contracts 已写；quickstart、checklist、tasks 进行中）
○ 004 图表更新（三张 .puml 与 PNG）
○ 004 实现：结果页、学生与大屏结果、大屏已送出组数、CSV、写回试算表（预览、备份、还原）
○ 004 测试、e2e、converge、追溯表、AI 记录，推送分支
○ 给你 GitHub 合并步骤与交件提醒
```

### 執行指令：Write quickstart.md　2026-11-29 14:14:32

```bash
cat > quickstart.md <<'EOF'
# Quickstart：驗證 004 結果與匯出

> 實作完成後，用這份指南確認功能符合 spec。自動測試對應的情境寫在每段最後；人工驗證的步驟與結果記錄在
> `docs/manual-tests/004-results-export.md`（憲章原則六）。指令以 Windows PowerShell 為準。
> API 與錯誤代碼見 [contracts/http-api.md](./contracts/http-api.md)，快照見 [contracts/realtime.md](./contracts/realtime.md)。

## 事前準備

1. 依 [002 的 quickstart「事前準備」](../002-activity-session/quickstart.md#事前準備)：`npm install`、設定老師 PIN、`npm run dev`。
2. 情境 A～C 可以用 T2 題目集（`node scripts/seed-question-set.mjs data`）；情境 D 需要自己的 Google 服務帳號
   （001 quickstart「Google 服務帳號」），金鑰檔放在 repo 以外，`.env` 設定 `GOOGLE_APPLICATION_CREDENTIALS`。
3. 依 D10 並排開啟：老師控制頁 1 個、第 1 組與第 2 組學生頁各 1 個、大螢幕 1 個。

## 情境 A：大螢幕的已送出組數（US5 情境 1；FR-021）

1. 用 T2 建立 3 組的活動，三個頁面加入後老師按「開始」。大螢幕每題顯示「已送出 0 組」。
2. 第 1 組送出第 1 題：1 秒內大螢幕第 1 題變成「已送出 1 組」；第 2 組的頁面沒有任何變化。
3. 第 2 組送出第 1 題：大螢幕變成「已送出 2 組」，畫面上沒有組名與答案。

自動測試：`server/tests/integration/results-visibility.test.ts`、`web/tests/screen-page.test.tsx`。

## 情境 B：結束後的結果（US1；US5 情境 2；FR-001、FR-002、FR-022；SC-006、SC-007）

1. 接續情境 A：第 2 組送出第 2 題（題組的兩個小題）。老師按「結束」。
2. 1 秒內：
   - 老師頁出現「結果」區：第 1 題成功組「第 1 組」與答案，順位清單「第 1 位 第 1 組、第 2 位 第 2 組」都有答案與送出時間；
     第 2 題的成功組答案依「（1）」「（2）」分開；第 3、4 題「沒有組別送出」。
   - 兩個學生頁自動切到結果畫面：第 1 題顯示第 1 組與答案，以及「第 2 位：第 2 組」，**沒有**第 2 組的答案。
   - 大螢幕以大字顯示相同內容。
3. 第 2 組的學生頁重新整理：直接看到結果畫面。
4. 均分上限的活動：達上限的組別送出、沒有成功組的題目顯示 005 的原因句子。

自動測試：`results-visibility.test.ts`、`web/tests/results-panel.test.tsx`、`web/tests/student-results.test.tsx`、`e2e/results.spec.ts`。

## 情境 C：下載 CSV（US3；FR-014～FR-017；SC-004）

1. 老師頁按「下載 CSV」：下載「活動名稱-結果.csv」。
2. 用 Excel 直接開啟：中文正常；第一列是 9 個欄位名稱；第 2 題的第 2 組有兩列（小題（1）、（2））；第 3、4 題各一列，說明「沒有組別送出」。
3. 送出時間是 `2026-11-29T15:04:05+08:00` 的格式。另開一個活動，讓某組的答案是 `=1+1`：Excel 顯示 `'=1+1` 的文字，沒有計算。

自動測試：`server/tests/unit/results/results-csv.test.ts`、`results-csv-api.test.ts`、`e2e/results.spec.ts`（下載）。

## 情境 D：匯出到 Google 試算表與還原（US2；FR-004～FR-013；SC-001～SC-003、SC-005、SC-008，人工）

1. 把官方題組範本複製一份到自己的雲端硬碟，**以「檢視者」**共享給服務帳號，從匯入頁用網址匯入，建立 2 組的活動並跑完、結束。
2. 按「匯出到試算表」→ 預覽列出作答格（例如 H5、H6）、目前內容與即將寫入的答案，以及「不會寫入」的題目與原因。
3. 按「確認寫入」：顯示「服務帳號沒有編輯權限」與服務帳號 email。把共享改成「編輯者」後重新預覽並確認：
   顯示「已寫入 n 格」；打開試算表，答案在作答格、「（1）」「（2）」標籤格不變、沒有成功組的作答格不變。
4. 再匯出一次：預覽中每格都已經是同樣的答案，確認後試算表不變。
5. 手動修改一個作答格，按「還原」→ 預覽把該格標為「匯出後被修改」；確認還原：所有寫過的格子回到匯出前（空白）。
6. 在試算表最上方插入一列再按「匯出到試算表」：停止並列出哪一題、哪一格不同，試算表沒有任何改變。
7. 檢查 `data/exports/<活動編號>.json`：`originals` 是第一次匯出前的值、`history` 有每次匯出與還原。

自動測試（假的 Google 用戶端）：`server/tests/integration/export-api.test.ts`、`server/tests/unit/export/*.test.ts`、`web/tests/export-panel.test.tsx`。

## 情境 E：不能匯出的情況（spec 邊界情況）

1. 活動還在「搶答中」：控制頁沒有結果區與匯出區；直接呼叫 API 回覆 `ACTIVITY_NOT_ENDED`。
2. 沒有設定 Google 憑證：匯出區說明需要設定服務帳號，「下載 CSV」仍可使用。
3. 舊的 `.xlsx` 題目集（T2 seed）：匯出區說明 `.xlsx` 備援已延期，只提供 CSV。

自動測試：`export-api.test.ts`、`results-csv-api.test.ts`、`web/tests/export-panel.test.tsx`。
EOF
echo ok
```

結果：
```
ok
```

### 執行指令：Write requirements-quality checklist　2026-11-29 14:14:49

```bash
cat > checklists/requirements-quality.md <<'EOF'
# 需求品質 Checklist：004 結果與匯出

**Purpose**：由非負責人的組員檢查 spec 的需求是否完整、清楚、可以測試，邊界情境有沒有涵蓋，以及每條需求能不能對應到
`docs/共同需求基準.md` 的編號。這份清單檢查的是需求寫得好不好，不是程式做得對不對。
**Created**：2026-11-29
**Feature**：[spec.md](../spec.md)（並參考 [plan.md](../plan.md)、[research.md](../research.md)、[data-model.md](../data-model.md)、[contracts/](../contracts/)）

**Note**：This custom checklist is generated by the `/speckit-checklist` command based on feature context and requirements.
**Review Ownership**：這份清單由審查者負責。審查者確認某項需求品質標準已經滿足，才把該項標成 `[x]`。
**Marker Semantics**：`[x]` 代表「需求品質已審查並滿足」，不代表實作已完成。

**使用方式**：

- 審查者：SpecKit 組中非 004 負責人的組員（004 由 A 負責，所以由 B 審查）。依憲章品質關卡 1，全部勾選完畢後 004 才可以合併；
  implement 可以在勾選前開始，勾選時發現需求問題，先改文件，再改程式與測試。
- 每一項的答案是「是」就打勾；「否」或「不確定」就不要打勾，把問題寫在該項下方。
- 標記：`[Spec §FR-xxx]` 指 spec 的條目；`[Gap]` 可能缺少需求；`[Ambiguity]` 可能有歧義；`[Conflict]` 可能互相衝突。

## 需求對應（Traceability）

- [ ] CHK001 R4、R5、R8、E2、E4-3、Q7、Q8、Q11～Q13、D12 是否都至少對應到一條功能需求與一項成功標準？[Traceability]
- [ ] CHK002 E4-4 延期是否在 spec 開頭、User Story 4、FR-018～FR-020 與 Assumptions 一致標示，沒有其他需求仍要求 `.xlsx` 下載？[Consistency, Spec §FR-018～FR-020]
- [ ] CHK003 spec 提到 006（判錯）的地方，是否都只是說明結果的來源，而不是本次要驗收的行為？[Conflict, Spec §FR-001]

## 結果與可見性

- [ ] CHK004 FR-002 是否清楚規定學生與大螢幕看到「其他組的組名與原始順位」而不是最終順位，與 R8 的文字一致？[Clarity, Spec §FR-002]
- [ ] CHK005 「沒有組別送出」與「有提交但沒有成功組」的顯示方式，是否在結果頁、學生頁、大螢幕、CSV 與匯出預覽中一致？[Consistency, Spec §FR-001、§FR-015]
- [ ] CHK006 FR-021 的「已送出組數」是否寫明只計被接受的提交、不含被拒收的提交？[Clarity, Spec §FR-021]

## 匯出與還原

- [ ] CHK007 FR-005 的比對項目（題號、作答格、標籤格）是否足以發現「插入列、刪除列、改題號、工作表改名」四種情況（SC-002）？[Coverage, Spec §FR-005]
- [ ] CHK008 再次匯出時作答格已有答案、或 `{{答}}` 已被取代，是否有需求說明不應判定為不一致（Clarifications Session 2026-11-29）？[Gap, Spec §FR-005、§FR-013]
- [ ] CHK009 FR-007 的三種寫入方式（一般作答格、標籤格即作答格、含 `{{答}}`）的優先順序是否明確？[Ambiguity, Spec §FR-007]
- [ ] CHK010 FR-011 與 FR-012 是否清楚區分「第一次匯出前的原值」與「最後一次寫入的內容」，以及還原預覽要用哪一個比較？[Clarity, Spec §FR-011、§FR-012]
- [ ] CHK011 寫入失敗（權限不足、網路中斷）時，備份與試算表的狀態是否都有需求說明？[Coverage, Spec §FR-010、§Edge Cases]
- [ ] CHK012 預覽之後、確認之前試算表被修改的情況，是否需要需求（目前的設計是確認時不重新讀取）？[Gap, Spec §FR-006]

## CSV

- [ ] CHK013 FR-014～FR-017 的欄位順序、列的順序、時間格式與防公式方式，是否與共同需求基準 v0.7 E2 及 OpenSpec 組的實作一致？[Consistency, Spec §FR-014～FR-017]
- [ ] CHK014 SC-004 的列數公式是否涵蓋「有提交但沒有成功組」的題目（那些列仍是被接受的提交）？[Measurability, Spec §SC-004]

## 成功標準與假設

- [ ] CHK015 SC-001 改成以假的 Google 用戶端驗證後，是否仍需要一項人工測試證明真正的 Google 寫入（quickstart 情境 D）？[Measurability, Spec §SC-001、§SC-008]
- [ ] CHK016 Assumptions 中「題組以整題計算、所有小題寫入同一組的答案」是否與 003 的 E1 規則一致？[Assumption, Spec §Assumptions]
EOF
echo ok
```

結果：
```
ok
```

### 執行指令：List web tests and page sizes　2026-11-29 14:14:57

```bash
cd /home/user/w004 && ls web/tests e2e e2e/helpers && wc -l web/src/pages/teacher/*.tsx web/src/pages/student/*.tsx web/src/pages/screen/*.tsx web/src/api/*.ts
```

結果：
```
e2e:
activity-session.spec.ts
buzzing.spec.ts
fairness.spec.ts
helpers
import-scope.spec.ts
smoke.spec.ts

e2e/helpers:
activity.ts
teacher.ts

web/tests:
ImportPage.test.tsx
ImportPreview.test.tsx
QuestionSetsPage.test.tsx
activities-page.test.tsx
activity-control-page.test.tsx
activity-create-page.test.tsx
answer-card.test.tsx
answer-matrix.test.tsx
answer-sheet.test.tsx
api-client.test.ts
app.test.tsx
connection-banner.test.tsx
helpers
question-text-toggle.test.tsx
random-id.test.ts
ranking-rule-control.test.tsx
realtime-socket.test.ts
screen-join-address.test.tsx
screen-page.test.tsx
setup.ts
student-page.test.tsx
tab-storage.test.ts
teacher-gate.test.tsx
use-activity-channel.test.tsx
use-submit-answer.test.tsx
   74 web/src/pages/teacher/ActivitiesPage.tsx
  151 web/src/pages/teacher/ActivityControlPage.tsx
  217 web/src/pages/teacher/ActivityCreatePage.tsx
  109 web/src/pages/teacher/AnswerMatrix.tsx
  218 web/src/pages/teacher/ImportPage.tsx
  195 web/src/pages/teacher/ImportPreview.tsx
   88 web/src/pages/teacher/PhaseControls.tsx
   89 web/src/pages/teacher/QuestionSetsPage.tsx
   52 web/src/pages/teacher/QuestionTextToggle.tsx
   55 web/src/pages/teacher/RankingRuleControl.tsx
   42 web/src/pages/teacher/RankingRuleOptions.tsx
  119 web/src/pages/teacher/TeacherGate.tsx
   21 web/src/pages/teacher/TeacherHomePage.tsx
  186 web/src/pages/student/AnswerCard.tsx
   36 web/src/pages/student/AnswerSheet.tsx
   31 web/src/pages/student/GroupPicker.tsx
   50 web/src/pages/student/JoinForm.tsx
   95 web/src/pages/student/StudentPage.tsx
   80 web/src/pages/student/StudentPhaseView.tsx
   73 web/src/pages/screen/ScreenEntryPage.tsx
   94 web/src/pages/screen/ScreenPage.tsx
  185 web/src/api/client.ts
   15 web/src/api/messages.ts
   31 web/src/api/use-load.ts
 2306 total
```

### Claude　2026-11-29 14:14:59

Now tasks.md.

### 執行指令：Write tasks.md and commit plan docs　2026-11-29 14:15:34

```bash
cd /home/user/w004/specs/004-results-export && cat > tasks.md <<'EOF'
---

description: "004 結果與匯出的實作任務清單"
---

# Tasks: 結果與匯出

**Input**: Design documents from `/specs/004-results-export/`

**Prerequisites**: plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**Tests**: 憲章原則六要求每個功能都有正常與邊界案例的自動測試、可見性與寫回位置必須有單元測試、跨角色的主要流程必須有
端對端測試，所以本清單包含測試任務。同一個階段內，先寫測試並確認測試失敗，再寫實作。

**Organization**: 依 user story 分階段（US1、US2 為 P1，US3 為 P2，US5 為 P3；US4 依 v0.7 延期，沒有任務）。
004 會修改 002、003 的快照與廣播（research R-03），每個 Phase 結束時 001～005 的測試都必須照常通過。

**Gate**：依憲章品質關卡 1，`checklists/requirements-quality.md` 由非負責人的組員（B）全部勾選、組員 Approve 之後才可以合併到 main；
使用者在 2026-11-29 要求當天完成，所以 Claude 在勾選前先在 `004-results-export` 分支上實作。implement 一次只做一個 Phase，
該 Phase 的測試通過後才能進入下一個（品質關卡 3）。

## Format: `[ID] [P?] [Story] Description`

- **[P]**：可以平行進行（不同檔案、不依賴尚未完成的任務）
- **[Story]**：所屬的 user story
- 路徑都相對於 repo 根目錄；「R-xx」指本子功能的 research.md
- 「T2」指 `tests/fixtures/guided-notes/T2-group.xlsx`（第 1、2 題是有（1）（2）兩個小題的題組，第 3、4 題是單題）

---

## Phase 1: Setup（基準確認）

- [ ] T001 確認 `004-results-export` 已合併 005（含 001～003，皆為 v0.7）：`npm run typecheck`、`npm test`、`npm run build` 通過，記錄測試數量

---

## Phase 2: Foundational（共用型別、錯誤代碼、時間格式、結果計算）

- [ ] T002 [P] 寫 `shared/tests/unit/results.test.ts`：`PublicQuestionResultSchema` 多出 `answers`、`seq`、`finalPosition` 時失敗；`SubmittedCountSchema` 的 `count` 不能是負數；`formatTaipeiIsoSeconds('2026-11-27T13:47:01.123Z')` 為 `2026-11-27T21:47:01+08:00`
- [ ] T003 建立 `shared/src/results.ts`（`PublicQuestionResultSchema`、`SubmittedCountSchema`）、`shared/src/api/export.ts`（`ExportStatus`、`ExportPreview`、`RestorePreview`、`RelocationDifference`、確認請求與結果）；`shared/src/taipei-time.ts` 加入 `formatTaipeiIsoSeconds`；`shared/src/api/errors.ts` 加入 7 個錯誤代碼；從 `shared/src/index.ts` 匯出；更新 schemas 數量的測試
- [ ] T004 [P] 寫 `server/tests/unit/results/activity-results.test.ts`：純速度與均分上限下 `publicResults` 只有成功組的答案、`ranking` 依原始順位、沒有提交時 `ranking` 為空、全部跳過時有 `noWinnerNote`；未結束時為 `null`；`submittedCounts` 只計被接受的提交
- [ ] T005 建立 `server/src/results/activity-results.ts`（`questionResults`、`publicResults`、`submittedCounts`，R-01、R-02）

---

## Phase 3: User Story 1 - 公布結果（P1）🎯 MVP

- [ ] T006 [P] [US1] 寫 `server/tests/integration/results-visibility.test.ts`（真實 Socket.IO）：結束前學生的 `results` 為 `null`；結束後 1 秒內兩組都收到結果，非成功組的答案在學生收到的所有資料中出現 0 次；結束後才加入與重新整理的學生直接拿到結果（SC-006、SC-007）
- [ ] T007 [US1] 修改 `shared/src/realtime.ts`（`StudentSnapshot.results`）與 `server/src/activities/snapshots.ts`（學生版加入 `publicResults`）；更新 shared 的 realtime 測試
- [ ] T008 [P] [US1] 寫 `web/tests/results-panel.test.tsx`：成功組與答案、題組依標籤分列、順位清單附答案與送出時間、「沒有組別送出」、005 的原因句子
- [ ] T009 [US1] 建立 `web/src/pages/teacher/ResultsPanel.tsx`，`ActivityControlPage.tsx` 在「已結束」時顯示
- [ ] T010 [P] [US1] 寫 `web/tests/student-results.test.tsx`：成功組答案、其他組只有「第 n 位：組名」、沒有組別送出
- [ ] T011 [US1] 建立 `web/src/pages/student/StudentResults.tsx`，`StudentPhaseView.tsx` 在「已結束」時顯示

---

## Phase 4: User Story 2 - 匯出回原 Google 試算表（P1）

- [ ] T012 [P] [US2] 寫 `server/tests/unit/export/write
…（以下省略 3446 字元）
```

結果：
```
b177cb0 docs(004): plan、research、data-model、contracts、quickstart、checklist 與 tasks（共同需求基準 v0.7）
```

### 執行指令：Read 004 component and class diagrams　2026-11-29 14:15:37

```bash
cat diagrams/004-export-component.puml diagrams/004-export-class.puml
```

結果：
```
@startuml 004-export-component
skinparam defaultFontName "Microsoft JhengHei"
skinparam componentStyle rectangle
title 004 結果與匯出：組件圖（邏輯組件）

actor "老師" as Teacher
actor "學生" as Student
actor "大螢幕\n（教室投影）" as Screen

package "老師畫面" {
  [結果頁\n（成功組、答案、全部順位）] as TeacherResult
  [匯出預覽與確認\n（寫入格、目前內容、覆蓋提示）] as ExportPage
  [還原預覽與確認] as RestorePage
  [下載 CSV／.xlsx] as Download
}

package "學生畫面" {
  [結果畫面\n（成功組與答案、其他組只顯示順位）] as StudentResult
}

package "大螢幕畫面" {
  [搶答中：每題已送出組數\n已結束：與學生結果畫面相同] as ScreenResult
}

package "伺服器" {
  [結果服務\n（讀取判定結果，不另外保存）] as ResultService
  [匯出服務\n（比對 → 預覽 → 備份 → 寫入）] as ExportService
  [定位比對\n（重用 001 的解析規則）] as Relocate
  [寫回計畫產生器\n（只含作答格；標籤格不動）] as PlanBuilder
  interface "回寫目標" as WriteTarget
  [Google 試算表回寫] as SheetsTarget
  [.xlsx 回寫\n（以原始檔為底）] as XlsxTarget
  [匯出備份\n（第一次匯出前的原值）] as Backup
  [CSV 產生器\n（Excel 直接開啟不亂碼）] as CsvExport
}

package "001 子功能" #EEF5FF {
  [Guided Notes 解析器] as Parser
  [題目集\n（作答格、標籤格、原始 .xlsx）] as QuestionSet
}

package "002、003 子功能" #EEF5FF {
  [即時通道與快照] as Channel
  [判定器與排名規則] as Judge
  [事件紀錄] as EventLog
}

package "後續子功能（本子功能只預留位置）" #EEEEEE {
  [均分上限（005）\n最終順位與說明] as Fairness
  [判錯遞補（006）] as Judging
}

database "本機資料\n（活動、事件紀錄、匯出備份）" as LocalData
cloud "原 Google 試算表" as Sheet

Teacher --> TeacherResult
Teacher --> ExportPage
Teacher --> RestorePage
Teacher --> Download
Student --> StudentResult
Screen --> ScreenResult

ResultService --> Judge : 每題順位與成功組
Judge --> EventLog
Fairness ..> Judge : 替換排名規則
Judging ..> Judge : 判錯後重新計算
ResultService --> Channel : 結果與已送出組數\n（學生與大螢幕版不含非成功組的答案）
Channel --> TeacherResult
Channel --> StudentResult
Channel --> ScreenResult

ExportPage --> ExportService : 匯出、確認
RestorePage --> ExportService : 還原
ExportService --> Relocate : 重新讀取並比對（Q11）
Relocate --> Parser
Relocate --> QuestionSet : 匯入時的位置
ExportService --> PlanBuilder
PlanBuilder --> ResultService : 成功組答案
PlanBuilder --> QuestionSet : 作答格
ExportService --> Backup : 寫入前備份（Q12）
ExportService --> WriteTarget : 一次寫入
SheetsTarget ..|> WriteTarget
XlsxTarget ..|> WriteTarget
SheetsTarget --> Sheet
XlsxTarget --> QuestionSet : 讀取原始檔（不修改）
Backup --> LocalData

Download --> CsvExport
Download --> XlsxTarget
CsvExport --> ResultService

note right of PlanBuilder
  寫入位置只來自 001 記錄的作答格（憲章原則四）；
  題組的「（n）」標籤格不動，標籤格就是作答格時
  才寫成「（n）答案」（Q7）；沒有成功組不寫（Q13）。
end note

note bottom of ScreenResult
  搶答中只送每題已送出組數，
  不送答案與組名（E4-3、R9）。
end note
@enduml
@startuml 004-export-class
skinparam defaultFontName "Microsoft JhengHei"
hide empty members
title 004 結果與匯出：類別圖（領域概念）

class "活動（002）\nActivity" as Activity #EEF5FF
class "題目集（001）\nQuestionSet" as QuestionSet #EEF5FF {
  來源 : Google 試算表／.xlsx
  工作表名稱
  原始 .xlsx（來源是 .xlsx 時）
}
class "小題（001）\nSubQuestion" as SubQuestion #EEF5FF {
  標籤
  標籤格
  作答格
}
class "題目判定（003）\nQuestionResult" as QuestionResult #EEF5FF {
  題號
  順位清單
  成功組（可能沒有）
}

class "活動結果\nActivityResult" as ActivityResult {
  計算時間
}

class "定位比對結果\nRelocationCheck" as RelocationCheck {
  一致 : 是／否
}

class "位置差異\nRelocatio
…（以下省略 1494 字元）
```

### 執行指令：Update component and class diagrams, read sequence　2026-11-29 14:15:54

```bash
python3 - <<'EOF'
p='diagrams/004-export-component.puml'; s=open(p).read()
s=s.replace('  [下載 CSV／.xlsx] as Download','  [下載 CSV] as Download')
s=s.replace('  [定位比對\\n（重用 001 的解析規則）] as Relocate','  [定位比對\\n（先把系統寫過的格子換回原值，\\n再用 001 的解析器重新定位）] as Relocate')
s=s.replace('  [.xlsx 回寫\\n（以原始檔為底）] as XlsxTarget\n','')
s=s.replace('  [匯出備份\\n（第一次匯出前的原值）] as Backup','  [匯出備份\\n（第一次匯出前的原值、最後一次寫入的內容）] as Backup\n  [預覽計畫暫存\\n（10 分鐘、用過即刪）] as PlanStore')
s=s.replace('  [題目集\\n（作答格、標籤格、原始 .xlsx）] as QuestionSet','  [題目集\\n（作答格、標籤格、試算表與工作表代碼）] as QuestionSet')
s=s.replace('package "後續子功能（本子功能只預留位置）" #EEEEEE {\n  [均分上限（005）\\n最終順位與說明] as Fairness\n  [判錯遞補（006）] as Judging\n}','package "005 子功能" #EEF5FF {\n  [均分上限\\n最終順位與說明] as Fairness\n}')
s=s.replace('Judging ..> Judge : 判錯後重新計算\n','')
s=s.replace('XlsxTarget ..|> WriteTarget\n','')
s=s.replace('XlsxTarget --> QuestionSet : 讀取原始檔（不修改）\n','')
s=s.replace('Download --> XlsxTarget\n','')
s=s.replace('ExportService --> Backup : 寫入前備份（Q12）','ExportService --> Backup : 寫入前備份（Q12）\nExportService --> PlanStore : 預覽 → 確認\nRelocate --> Backup : 系統寫過的格子')
s=s.replace('RestorePage --> ExportService : 還原','RestorePage --> ExportService : 還原預覽、確認還原\\n（標出匯出後被修改的格子）')
s=s.replace('note bottom of ScreenResult','note bottom of Download\n  E4-4 .xlsx 備援依共同需求基準 v0.7 延期；\n  .xlsx 題目集只提供結果頁與 CSV。\nend note\n\nnote bottom of ScreenResult')
open(p,'w').write(s)

p='diagrams/004-export-class.puml'; s=open(p).read()
s=s.replace('  來源 : Google 試算表／.xlsx\n  工作表名稱\n  原始 .xlsx（來源是 .xlsx 時）','  來源 : Google 試算表\n  試算表代碼、工作表代碼（gid）\n  工作表名稱')
s=s.replace('class "題目判定（003）\\nQuestionResult" as QuestionResult #EEF5FF {\n  題號\n  順位清單\n  成功組（可能沒有）\n}','class "題目判定（003、005）\\nQuestionRanking" as QuestionResult #EEF5FF {\n  題號\n  順位清單（原始、最終）\n  成功組（可能沒有）\n  沒有成功組的原因\n}\n\nclass "公開結果\\nPublicQuestionResult" as PublicResult {\n  成功組與答案\n  其他組：組名與原始順位\n}')
s=s.replace('class "寫回計畫\\nWritePlan" as WritePlan {\n  目標 : Google 試算表／.xlsx\n}','class "寫回計畫\\nWritePlan" as WritePlan {\n  工作表名稱\n}\n\nclass "還原計畫\\nRestorePlan" as RestorePlan\n\nclass "還原項目\\nRestoreCell" as RestoreCell {\n  作答格位置\n  目前內容\n  最後一次寫入的內容\n  第一次匯出前的原值\n  匯出後被修改 : 是／否\n}\n\nclass "預覽計畫暫存\\nPlanStore" as PlanStore {\n  計畫編號\n  有效期限（10 分鐘）\n  +取出(計畫編號) : 用過即刪\n}')
s=s.replace('interface "回寫目標\\nWriteTarget" as WriteTarget {\n  +讀取(作答格) : 目前內容\n  +一次寫入(寫回計畫)\n}\nclass "Google 試算表回寫\\nSheetsWriteTarget" as SheetsTarget\nclass ".xlsx 回寫\\nXlsxWriteTarget" as XlsxTarget','interface "回寫目標\\nSheetsWriter" as WriteTarget {\n  +讀取工作表() : 儲存格網格\n  +一次寫入(格子清單)（RAW）\n}\nclass "Google 試算表回寫\\nGoogleSheetsWriter" as SheetsTarget')
s=s.replace('XlsxTarget ..|> WriteTarget\n','')
s=s.replace('ActivityResult ..> CsvRow : 產生','ActivityResult ..> CsvRow : 產生\nActivityResult ..> PublicResult : 去掉非成功組的答案\nRestorePlan "1" *-- "1..*" RestoreCell\nRestoreCell --> Backup : 原值\nPlanStore o-- WritePlan\nPlanStore o-- RestorePlan\nRelocationCheck ..> Backup : 先把寫過的格子換回原值')
s=s.replace('  005、006 改變規則或判錯後自動跟著
…（以下省略 104 字元）
```

結果：
```
@startuml 004-export-sequence
skinparam defaultFontName "Microsoft JhengHei"
title 004 結果與匯出：時序圖

actor "老師" as Teacher
participant "老師畫面" as UI
participant "匯出服務" as Export
participant "定位比對\n（001 解析規則）" as Relocate
participant "結果服務" as Result
participant "匯出備份" as Backup
participant "Google 試算表回寫" as Target
database "原 Google 試算表" as Sheet

== 匯出 ==
Teacher -> UI : 按「匯出到試算表」
UI -> Export : 匯出（活動已結束）
Export -> Relocate : 重新讀取並比對
Relocate -> Sheet : 讀取同一個工作表
Sheet --> Relocate : 目前內容
Relocate -> Relocate : 重新定位，逐題比對\n題號、作答格、標籤格
alt 與匯入時不同（Q11）
  Relocate --> Export : 差異清單
  Export --> UI : 停止匯出：第 3 題作答格從 H7 變成 H8
  note right of UI : 沒有寫入任何儲存格
else 一致
  Relocate --> Export : 一致
  Export -> Result : 每題成功組與答案
  Result --> Export : 判定結果（003 排名規則）
  Export -> Export : 產生寫回計畫：只含作答格；\n標籤格不動；沒有成功組的題不寫
  Export -> Target : 讀取作答格目前內容
  Target --> Export : 目前內容
  Export --> UI : 預覽（位置、目前內容、即將寫入、覆蓋提示）
  Teacher -> UI : 按「確認寫入」
  UI -> Export : 確認
  Export -> Backup : 備份原值（同一活動只保留第一次匯出前的）
  Export -> Target : 一次寫入全部作答格（以文字寫入）
  Target -> Sheet : 批次寫入
  Sheet --> Target : 完成
  Export --> UI : 完成：寫入 12 格，可以還原
end

== 還原 ==
Teacher -> UI : 按「還原」
UI -> Export : 還原
Export -> Target : 讀取作答格目前內容
Export -> Backup : 取得原值與最後一次寫入的內容
Export --> UI : 還原預覽（標出匯出後被修改的格子）
Teacher -> UI : 確認還原
UI -> Export : 確認
Export -> Target : 一次寫回原值
Target -> Sheet : 批次寫入
Export --> UI : 已還原
@enduml
```

### 執行指令：Update sequence diagram and render PNGs　2026-11-29 14:16:05

```bash
python3 - <<'EOF'
p='diagrams/004-export-sequence.puml'; s=open(p).read()
s=s.replace('participant "匯出備份" as Backup\n','participant "匯出備份" as Backup\nparticipant "預覽計畫暫存" as Plans\n')
s=s.replace('Relocate -> Relocate : 重新定位，逐題比對\\n題號、作答格、標籤格','Relocate -> Backup : 系統寫過的格子與原值\nRelocate -> Relocate : 覆蓋層：寫過的格子換回原值\nRelocate -> Relocate : 重新定位，逐題比對\\n題號、作答格、標籤格')
s=s.replace('  Export -> Export : 產生寫回計畫：只含作答格；\\n標籤格不動；沒有成功組的題不寫\n  Export -> Target : 讀取作答格目前內容\n  Target --> Export : 目前內容\n  Export --> UI : 預覽（位置、目前內容、即將寫入、覆蓋提示）','  Export -> Export : 產生寫回計畫：只含作答格；\\n標籤格不動；{{答}} 取代標記；沒有成功組的題不寫\n  Export -> Plans : 保存計畫（10 分鐘）\n  Export --> UI : 預覽（位置、目前內容、即將寫入、覆蓋提示）')
s=s.replace('  UI -> Export : 確認\n  Export -> Backup : 備份原值','  UI -> Export : 確認（計畫編號）\n  Export -> Plans : 取出計畫（用過即刪）\n  Export -> Backup : 備份原值')
s=s.replace('  Export -> Target : 一次寫入全部作答格（以文字寫入）','  Export -> Target : 一次寫入全部作答格（RAW，以文字寫入）')
s=s.replace('  Export --> UI : 完成：寫入 12 格，可以還原\nend','  alt 服務帳號沒有編輯權限\n    Sheet --> Target : 403\n    Export --> UI : 請把試算表共享給服務帳號並設為「編輯者」\\n（備份已保存）\n  end\n  Export --> UI : 完成：寫入 12 格，可以還原\nend')
s=s.replace('UI -> Export : 還原\nExport -> Target : 讀取作答格目前內容\nExport -> Backup : 取得原值與最後一次寫入的內容\nExport --> UI : 還原預覽（標出匯出後被修改的格子）\nTeacher -> UI : 確認還原\nUI -> Export : 確認\nExport -> Target : 一次寫回原值','UI -> Export : 還原預覽\nExport -> Relocate : 與匯出相同的重新讀取與比對\nExport -> Backup : 取得原值與最後一次寫入的內容\nExport -> Export : 目前內容 ≠ 最後一次寫入 → 匯出後被修改\nExport -> Plans : 保存還原計畫\nExport --> UI : 還原預覽（標出匯出後被修改的格子）\nTeacher -> UI : 確認還原\nUI -> Export : 確認（計畫編號）\nExport -> Target : 一次寫回第一次匯出前的原值（v0.7 Q12）')
s=s.replace('Export --> UI : 已還原','Export -> Backup : 最後一次寫入改為空、加入還原紀錄\nExport --> UI : 已還原')
open(p,'w').write(s)
EOF
grep -c Xlsx diagrams/004-export-*.puml; cd diagrams && java -jar /home/user/plantuml.jar -tpng 004-export-component.puml 004-export-class.puml 004-export-sequence.puml 2>&1 | tail -3; ls -la 004-export-*.png
```

結果：
```
diagrams/004-export-class.puml:0
diagrams/004-export-component.puml:0
diagrams/004-export-sequence.puml:0
Picked up JAVA_TOOL_OPTIONS: -Djavax.net.ssl.trustStore=/etc/ssl/certs/java/cacerts -Djavax.net.ssl.trustStoreType=JKS -Dhttps.proxyHost=127.0.0.1 -Dhttps.proxyPort=37953 -Dhttp.nonProxyHosts=localhost|127.0.0.1|::1|127.*|0.*|::|169.254.*|api.anthropic.com|api-staging.anthropic.com|api-pr-preview.anthropic.com|mcp-proxy.anthropic.com|mcp-proxy-staging.anthropic.com|registry.npmjs.org|jsr.io|npm.jsr.io|pypi.org|files.pythonhosted.org|index.crates.io|proxy.golang.org|host.docker.internal|10.*|172.16.*|172.17.*|172.18.*|172.19.*|172.20.*|172.21.*|172.22.*|172.23.*|172.24.*|172.25.*|172.26.*|172.27.*|172.28.*|172.29.*|172.30.*|172.31.*|192.168.*|100.64.0.0/10|*.svc.cluster.local|*.svc.cluster.local -Djdk.http.auth.tunneling.disabledSchemes= -Djdk.http.auth.proxying.disabledSchemes=
Picked up _JAVA_OPTIONS: -XX:+UnlockDiagnosticVMOptions -XX:DisableIntrinsic=_base64_encodeBlock,_base64_decodeBlock
-rw-r--r-- 1 root root 220837 Nov 29 06:16 004-export-class.png
-rw-r--r-- 1 root root 125054 Nov 29 06:16 004-export-component.png
-rw-r--r-- 1 root root  96739 Nov 29 06:16 004-export-sequence.png
```

### 執行指令：Validate diagrams and commit　2026-11-29 14:16:13

```bash
java -jar /home/user/plantuml.jar -checkonly 004-export-component.puml 004-export-class.puml 004-export-sequence.puml 2>&1 | grep -v "Picked up" ; echo "exit=$?"; cd .. && git add diagrams && git commit -q -m "docs(004): 更新三張圖表（移除 .xlsx 目標與 006，加入覆蓋層比對、預覽計畫與還原預覽）

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q8DQ9baJC2FAt" && git log --oneline -1
```

結果：
```
exit=1
622f77e docs(004): 更新三張圖表（移除 .xlsx 目標與 006，加入覆蓋層比對、預覽計畫與還原預覽）
```

