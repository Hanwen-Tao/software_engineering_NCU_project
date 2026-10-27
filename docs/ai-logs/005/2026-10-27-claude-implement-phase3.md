# 005 公平機制：/speckit-implement Phase 3（US1 選擇排名規則）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：US1：老師在建立活動與控制頁（準備中）選擇純速度或均分上限，三種頁面顯示規則；開始後不能更改。開頭是切換到 005 分支並讀 US1 的任務。

### 執行指令：Switch to 005 branch and read US1 tasks　2026-10-27 13:36:14

```bash
git checkout -q 005-fair-ranking && echo '{"feature_directory":"specs/005-fair-ranking"}' > .specify/feature.json && wc -l < /root/.claude/projects/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214.jsonl && sed -n '/Phase 3/,/Phase 4/p' specs/005-fair-ranking/tasks.md
```

結果：
```
13815
## Phase 3: User Story 1 - 選擇排名規則（Priority: P1）🎯 MVP

**Goal**：老師在建立活動時與「準備中」選擇「純速度」或「均分上限」（預設純速度），三種頁面 1 秒內顯示規則名稱與上限；
活動開始後與非老師身分的更改一律被伺服器拒絕

**Independent Test**：建立活動時選「均分上限」，老師、學生、大螢幕頁面都顯示「均分上限（每組最多成功 n 題）」；
準備中改成純速度，三個頁面 1 秒內更新；按「開始」後再送更改，伺服器回覆「搶答開始後不能更改規則」

### Tests for User Story 1

- [ ] T014 [P] [US1] 寫 `server/tests/unit/fairness/fairness-service.test.ts`（`FakeActivityRepository`、`RecordingBroadcaster`）：準備中由純速度改成均分上限 → 保存一次、`rankingRule` 為 `cap`、紀錄一筆（`from: 'speed'`、`to: 'cap'`、老師的 `teacherSessionId`、注入的時間）、`activity.revision` 加 1、廣播對象 `'everyone'`、回傳老師版快照；改成相同的規則 → 不保存、不廣播、回傳目前的老師版快照；搶答中與已結束 → `RANKING_RULE_LOCKED`（message「搶答開始後不能更改規則。」與 hint），不保存、不廣播；活動不存在 → `ACTIVITY_NOT_FOUND`；保存失敗 → `INTERNAL_ERROR`、記憶體不變；改了再改回 → 紀錄兩筆、`rankingRule` 回到 `speed`
- [ ] T015 [P] [US1] 在 `server/tests/unit/activities/activity-service-create.test.ts` 加入：請求沒有 `rankingRule` 時為 `speed`、帶 `cap` 時為 `cap`，紀錄都是空的；在 `server/tests/integration/activities-api.test.ts` 加入：`POST /api/teacher/activities` 帶 `"rankingRule": "cap"` 回覆 201、活動檔的 `rankingRule` 為 `cap`；帶 `"fastest"` 回覆 400 `VALIDATION_ERROR`、沒有建立活動（contracts/http-api.md）
- [ ] T016 [P] [US1] 寫 `server/tests/integration/fairness-rule.test.ts`（真實 Socket.IO、`realtime-harness`）：老師、第 1 組與第 2 組學生、大螢幕各一個連線；準備中改成均分上限 → 1 秒內四個連線都收到 `rankingRule` 為 `{ id: 'cap', cap: n }` 的快照、學生版與大螢幕版的 `revision` 比之前大；改成相同的規則 → 沒有任何連線收到新快照；按「開始」後送更改 20 次、「結束」後送 20 次 → 全部 `RANKING_RULE_LOCKED`、規則不變、沒有廣播；學生與大螢幕連線各送 20 次 → 全部 `NOT_TEACHER`；沒有憑證的連線 → `TEACHER_AUT
…（以下省略 4428 字元）
```

### 執行指令：List server source structure　2026-10-27 13:36:20

```bash
ls server/src server/src/* | head -80; wc -l server/src/buzzing/*.ts server/src/server.ts server/src/activities/*.ts
```

結果：
```
server/src/app.ts
server/src/config.ts
server/src/index.ts
server/src/logger.ts
server/src/random.ts
server/src/server.ts

server/src:
activities
app.ts
buzzing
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

   91 server/src/buzzing/answer-views.ts
   45 server/src/buzzing/buzzing-handlers.ts
  166 server/src/buzzing/buzzing-service.ts
   54 server/src/buzzing/messages.ts
  114 server/src/buzzing/submission-rules.ts
  107 server/src/server.ts
   22 server/src/activities/activity-code.ts
   30 server/src/activities/activity-repository.ts
   19 server/src/activ
…（以下省略 446 字元）
```

### 執行指令：Read buzzing service, handlers and messages　2026-10-27 13:36:23

```bash
cat server/src/buzzing/buzzing-service.ts server/src/buzzing/buzzing-handlers.ts server/src/buzzing/messages.ts
```

結果：
```
import { type Activity, type MyAnswer, type SubmissionEvent, type SubmitAnswerRequest, type TeacherSnapshot, currentShowQuestionText } from '@buzzer/shared';
import type { ActivityService, ActivityState, Decision } from '../activities/activity-service';
import { toTeacherSnapshot } from '../activities/snapshots';
import { ApiError } from '../http/api-error';
import type { Logger } from '../logger';
import type { PresenceTracker } from '../realtime/presence';
import type { TeacherSession } from '../teacher-auth/teacher-auth';
import { toMyAnswer } from './answer-views';
import { BUZZING_MESSAGES } from './messages';
import { type Rejection, decideSubmission, describeRejection } from './submission-rules';

export interface BuzzingServiceDeps {
  activities: ActivityService;
  presence: PresenceTracker;
  clock: () => Date;
  logger: Logger;
}

/** 送出答案的連線：以學生身分加入的活動、組別與分頁代碼（取自連線，不由送出的內容指定）。 */
export interface StudentMember {
  activityId: string;
  groupId: string;
  participantId: string;
}

type SubmitResult = { kind: 'accepted'; answer: MyAnswer; seq: number } | { kind: 'rejected'; rejection: Rejection; seq: number };

/**
 * 作答與題目敘述開關的流程（003 research R-01～R-05、R-09）。保存、記憶體與廣播交給 `ActivityService.transact`，
 * 這裡只決定要寫什麼、送給誰。
 */
export class BuzzingService {
  readonly #deps: BuzzingServiceDeps;

  constructor(deps: BuzzingServiceDeps) {
    this.#deps = deps;
  }

  /**
   * 處理一筆提交（R-02）：重送辨識 → 給序號 → 判斷結果 → 附加事件 → 被接受才廣播給老師與本組。
   * `receivedAt` 由呼叫端在收到事件時取得；這個方法在第一個 `await
…（以下省略 8896 字元）
```

### 執行指令：Read server assembly and activity channel　2026-10-27 13:36:25

```bash
cat server/src/server.ts && sed -n 1,80p server/src/realtime/activity-channel.ts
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
 
…（以下省略 6376 字元）
```

## Claude　2026-10-27 13:36:27

Now the existing tests for setQuestionText to model T014 on, and the contracts.

### 執行指令：List server tests and find setQuestionText tests　2026-10-27 13:36:28

```bash
ls server/tests/unit server/tests/unit/* server/tests/integration server/tests/helpers | head -80; grep -n "setQuestionText" -r server/tests | head
```

結果：
```
server/tests/unit/config.test.ts
server/tests/unit/logger.test.ts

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
guided-notes
http
import
logger.test.ts
question-sets
realtime
storage
teacher-auth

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
google-auth.
…（以下省略 1007 字元）
```

### 執行指令：Read buzzing-service unit test setup and setQuestionText tests　2026-10-27 13:36:30

```bash
sed -n 1,80p server/tests/unit/buzzing/buzzing-service.test.ts; sed -n 190,260p server/tests/unit/buzzing/buzzing-service.test.ts
```

結果：
```
import { randomInt } from 'node:crypto';
import { type Activity, type ActivityEvent, TeacherSnapshotSchema } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { ActivityService } from '../../../src/activities/activity-service';
import { BuzzingService, type StudentMember } from '../../../src/buzzing/buzzing-service';
import type { ApiError } from '../../../src/http/api-error';
import { toApiError } from '../../../src/http/error-handler';
import { createLogger } from '../../../src/logger';
import { PresenceTracker } from '../../../src/realtime/presence';
import { SAMPLE_ACTIVITY_ID, SAMPLE_TEACHER_BY, activityInPhase } from '../../helpers/activity-sample';
import { SAMPLE_PARTICIPANT_ID, submissionEvent } from '../../helpers/event-sample';
import { FakeActivityRepository } from '../../helpers/fake-activity-repository';
import { FakeQuestionSetRepository } from '../../helpers/fake-question-set-repository';
import { RecordingBroadcaster } from '../../helpers/recording-broadcaster';

const TEACHER = { sessionId: SAMPLE_TEACHER_BY.teacherSessionId };
const RECEIVED_AT = new Date('2026-11-03T06:07:01.120Z');
const MEMBER: StudentMember = { activityId: SAMPLE_ACTIVITY_ID, groupId: 'g1', participantId: SAMPLE_PARTICIPANT_ID };

let idSequence = 0;
const newSubmissionId = () => (++idSequence).toString(16).padStart(32, 'a');

async function setup(initial: Activity = activityInPhase('running'), initialEvents: ActivityEvent[] = []) {
  const repository = new Fa
…（以下省略 4606 字元）
```

### 執行指令：Read fake repository and set-ranking-rule contract　2026-10-27 13:36:34

```bash
cat server/tests/helpers/fake-activity-repository.ts | head -60; sed -n '/set-ranking-rule/,/^## /p' specs/005-fair-ranking/contracts/realtime.md | head -80
```

結果：
```
import type { Activity, ActivityEvent } from '@buzzer/shared';
import type { ActivityRepository, LoadedActivities } from '../../src/activities/activity-repository';

/** 記憶體中的活動儲存庫；`failNextSave`、`failNextAppend` 模擬寫入失敗（例如磁碟已滿）。 */
export class FakeActivityRepository implements ActivityRepository {
  readonly saved = new Map<string, Activity>();
  readonly sourceFiles = new Map<string, Buffer>();
  /** 每個活動已附加的事件。 */
  readonly events = new Map<string, ActivityEvent[]>();
  /** 每次 `save` 的內容，依呼叫順序。 */
  readonly saves: Activity[] = [];
  /** 每次 `appendEvent` 的內容，依呼叫順序。 */
  readonly appends: { activityId: string; event: ActivityEvent }[] = [];
  failNextSave = false;
  failNextAppend = false;

  constructor(initial: Activity[] = [], initialEvents: Record<string, ActivityEvent[]> = {}) {
    for (const activity of initial) this.saved.set(activity.id, structuredClone(activity));
    for (const [activityId, events] of Object.entries(initialEvents)) this.events.set(activityId, structuredClone(events));
  }

  async loadAll(): Promise<LoadedActivities> {
    return {
      activities: [...this.saved.values()].map((activity) => ({
        activity: structuredClone(activity),
        events: structuredClone(this.events.get(activity.id) ?? []),
      })),
      skippedFiles: [],
    };
  }

  async save(activity: Activity): Promise<void> {
    if (this.failNextSave) {
      this.failNextSave = false;
      throw new Error('模擬的寫入失敗');
    }
    this.saved.set(activity.id, structuredCl
…（以下省略 1826 字元）
```

### 執行指令：Check shared rule change schema and contract messages　2026-10-27 13:36:39

```bash
grep -n "RankingRuleChange\|rankingRule" shared/src/activity.ts | head -20; grep -n "RANKING_RULE_LOCKED" -r specs/005-fair-ranking/contracts/realtime.md | head; grep -n "message\|hint" specs/005-fair-ranking/contracts/realtime.md | grep -i "規則" | head
```

結果：
```
81:/** 排名規則的一次更改（005 data-model「RankingRuleChange」）：只能在「準備中」，建立活動時的選擇不寫紀錄。 */
82:export const RankingRuleChangeSchema = z.object({
89:export type RankingRuleChange = z.infer<typeof RankingRuleChangeSchema>;
107: * 活動檔的版本：002 為 1；003 加入 `questionTextToggles` 後為 2；005 加入 `rankingRule`、`rankingRuleChanges` 後為 3。
119:  if (record.schemaVersion === 2 && !('rankingRule' in record) && !('rankingRuleChanges' in record)) {
120:    record = { ...record, schemaVersion: 3, rankingRule: 'speed', rankingRuleChanges: [] };
144:    rankingRule: RankingRuleIdSchema,
146:    rankingRuleChanges: z.array(RankingRuleChangeSchema),
205:    activity.rankingRuleChanges.forEach((change, index) => {
206:      const previous = activity.rankingRuleChanges[index - 1];
208:        ctx.addIssue({ code: 'custom', message: '規則的更改紀錄前後不能是同一個規則', path: ['rankingRuleChanges', index, 'to'] });
211:        ctx.addIssue({ code: 'custom', message: `第 ${index + 1} 筆規則更改應該從「${RANKING_RULE_LABELS[previous.to]}」開始`, path: ['rankingRuleChanges', index, 'from'] });
214:        ctx.addIssue({ code: 'custom', message: '規則的更改紀錄必須依時間排序', path: ['rankingRuleChanges', index, 'at'] });
217:        ctx.addIssue({ code: 'custom', message: '規則只能在「準備中」更改', path: ['rankingRuleChanges', index, 'at'] });
221:    const lastChange = activity.rankingRuleChanges.at(-1);
222:    if (lastChange !== undefined && lastChange.to !== activity.rankingRule) {
223:      ctx.addIssue({ code: 'custom', message: '目前的規則和最後一筆更改紀錄不一致', path: ['rankingRule
…（以下省略 265 字元）
```

### 執行指令：Read rule change schema, sample helpers and transact API　2026-10-27 13:36:42

```bash
sed -n 78,92p shared/src/activity.ts; grep -n "activityInPhase\|export" server/tests/helpers/activity-sample.ts | head -20; grep -n "transact\|export interface Decision\|export type Decision" -A3 server/src/activities/activity-service.ts | head -60
```

結果：
```
});
export type QuestionTextToggle = z.infer<typeof QuestionTextToggleSchema>;

/** 排名規則的一次更改（005 data-model「RankingRuleChange」）：只能在「準備中」，建立活動時的選擇不寫紀錄。 */
export const RankingRuleChangeSchema = z.object({
  from: RankingRuleIdSchema,
  to: RankingRuleIdSchema,
  /** 伺服器時間。 */
  at: z.iso.datetime(),
  by: TransitionBySchema,
});
export type RankingRuleChange = z.infer<typeof RankingRuleChangeSchema>;

/** 建立活動時複製的題目集內容；之後題目集被修改或刪除都不影響活動（spec 假設）。 */
export const ActivityQuestionSetSchema = z.object({
5:export const SAMPLE_ACTIVITY_ID = '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d';
8:export function sampleActivity(overrides: Partial<Activity> = {}): Activity {
31:export const SAMPLE_TEACHER_BY = { kind: 'teacher', teacherSessionId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' } as const;
43:export function activityInPhase(phase: Phase, overrides: Partial<Activity> = {}): Activity {
54:export function stateOf(activity: Activity, events: readonly ActivityEvent[] = []): ActivityState {
52: * `transact` 的 `decide` 要做的改變（003 research R-01）。一次只會有 `activity` 或 `event` 其中一個：
53- * 每個操作只寫一個檔案（research R-04）。
54- */
55-export interface ActivityChange {
--
64:export interface Decision<R> {
65-  /** `null`：什麼都不寫、不廣播。 */
66-  change: ActivityChange | null;
67-  result: R;
--
83: * 修改一律「先保存再更新記憶體」，保存失敗時記憶體不變。003～006 透過 `transact()` 修改活動。
84- */
85-export class ActivityService {
86-  readonly #deps: ActivityServiceDeps;
--
170:  transact<R>(activityId: string, decide: (state: ActivityState) => Decision<
…（以下省略 367 字元）
```

### 執行指令：Read ActivityService transact and create details　2026-10-27 13:36:45

```bash
sed -n 55,82p server/src/activities/activity-service.ts; sed -n 165,304p server/src/activities/activity-service.ts
```

結果：
```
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
   * 在該活動的依序佇列內修改活動（003 research R-01、R-03）：讀出目前狀態 → `decide` 決定要做的改變 →
   * 驗證後保存活動檔或附加事件 → 更新記憶體 → 依指定對象廣播 → 回傳 `decide` 的結果。
   * 保存失敗時記憶體不變，錯誤交給呼叫端（即時通道回覆 `INTERNAL_ERROR`）。
   * 必須同步呼叫 `queue.run()`：呼叫端收到事件後不經過 `await` 就進入佇列，處理順序才等於伺服器收到的順序。
   */
  transact<R>(activityId: string, decide: (state: ActivityState) => Decision<R>): Promise<TransactOutcome<R>> {
    return this.#queue.run(activityId, async () => {
      const state = this.getState(activityId);
      if (state === null) {
        throw new ApiError('ACTIVITY_NOT_FOUND', ACTIVITY_MESSAGES.activityNotFound.message, { hint: ACTIVITY_MESSAGES.activityNotFound.hint });
      }
      const { change, result } = decide(state);
      if (change === null) return { result, state, broadcast: null };
      const next = await this.#apply(state, change);
      this.#remember(next);
      const broadcast = cha
…（以下省略 4757 字元）
```

### 執行指令：Create fairness messages, service and handlers　2026-10-27 13:37:01

```bash
mkdir -p server/src/fairness server/tests/unit/fairness && cat > server/src/fairness/messages.ts <<'EOF'
/**
 * 公平機制的訊息（005 contracts/realtime.md「新增的錯誤代碼」、憲章原則八）：
 * `message` 說明發生什麼事，`hint` 說明下一步。
 */
export const FAIRNESS_MESSAGES = {
  rankingRuleLocked: {
    message: '搶答開始後不能更改規則。',
    hint: '規則只能在「準備中」更改，這次活動會繼續使用目前的規則。',
  },
} as const;
EOF
cat > server/src/fairness/fairness-service.ts <<'EOF'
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
        revision: activity.revision + 1,
        rankingRule: rule,
        rankingRuleChanges: [
          ...activity.rankingRuleChanges,
          { from: activity.rankingRule, to: rule, at: this.#deps.clock().toISOString(), by: { kind: 'teacher', teacherSessionId: teacher.sessionId } },
        ],
      };
      return { change: { activity: next, broadcast: 'everyone' }, result: activity.rankingRule };
    });
    if (outcome.broadcast !== null) {
      // log 只記錄活動、規則代碼與 revision。
      this.#deps.logger.info({ activityId, from: outcome.result, to: rule, revision: outcome.state.activity.revision }, '排名規則已更改');
      return outcome.broadcast.teacher;
    }
    return toTeacherSnapshot(outcome.state, this.#deps.presence.countsFor(outcome.state.activity), this.#deps.clock());
  }
}
EOF
cat > server/src/fairness/fairness-handlers.ts <<'EOF'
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
EOF
grep -n "set-ranking-rule" -A3 shared/src/realtime.ts
```

結果：
```
224:  'teacher:set-ranking-rule': (request: SetRankingRuleRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
225-}
226-
227-/** 伺服器送給畫面的事件，依角色分成不同名稱，只送到各自的房間（002 research R-03）。 */
```

## Claude　2026-10-27 13:37:03

Now wire into server.ts and update activity-channel comments, then T020 create request.

### 執行指令：Wire fairness handlers into server and view create request schema　2026-10-27 13:37:09

```bash
python3 - <<'EOF'
from pathlib import Path
def edit(path, pairs):
    p = Path(path); s = p.read_text()
    for o, n in pairs:
        assert s.count(o) == 1, (path, o)
        s = s.replace(o, n)
    p.write_text(s)
edit('server/src/server.ts', [
("""import { BuzzingService } from './buzzing/buzzing-service';
""", """import { BuzzingService } from './buzzing/buzzing-service';
import { createFairnessHandlers } from './fairness/fairness-handlers';
import { FairnessService } from './fairness/fairness-service';
"""),
("""  const buzzing = new BuzzingService({ activities: built.activities, presence: built.presence, clock: deps.clock, logger: deps.logger });
  registerActivityChannel(io, {
    logger: deps.logger,
    handlers: { ...activityHandlers.handlers, ...createBuzzingHandlers({ buzzing, clock: deps.clock }) },""",
"""  const buzzing = new BuzzingService({ activities: built.activities, presence: built.presence, clock: deps.clock, logger: deps.logger });
  const fairness = new FairnessService({ activities: built.activities, presence: built.presence, clock: deps.clock, logger: deps.logger });
  registerActivityChannel(io, {
    logger: deps.logger,
    handlers: {
      ...activityHandlers.handlers,
      ...createBuzzingHandlers({ buzzing, clock: deps.clock }),
      ...createFairnessHandlers({ fairness }),
    },"""),
])
edit('server/src/realtime/activity-channel.ts', [
("""   * （`createActivityHandlers`），003 的 `student:submit`、`teacher:set-question-text`（`createBuzzingHandlers`）。""",
"""   * （`createActivityHandlers`），003 的 `student:submit`、`teacher:set-question-text`（`createBuzzingHandlers`），
   * 005 的 `teacher:set-ranking-rule`（`createFairnessHandlers`）。"""),
])
EOF
cat shared/src/api/activities.ts | sed -n 1,60p | grep -n "CreateActivityRequestSchema" -A12; grep -n "rankingRule" server/src/activities/activity-service.ts
```

結果：
```
11:export const CreateActivityRequestSchema = z.object({
12-  questionSetId: z.string().min(1).max(64),
13-  name: z.string().max(1000).optional(),
14-  groups: z.array(z.string().max(1000)).max(50),
15-});
16:export type CreateActivityRequest = z.infer<typeof CreateActivityRequestSchema>;
17-
18-export const CreateActivityResponseSchema = z.object({ activity: ActivitySummarySchema });
19-export type CreateActivityResponse = z.infer<typeof CreateActivityResponseSchema>;
20-
21-/** 活動清單，依建立時間由新到舊（FR-011）。 */
22-export const ActivityListResponseSchema = z.object({ activities: z.array(ActivitySummarySchema) });
23-export type ActivityListResponse = z.infer<typeof ActivityListResponseSchema>;
24-
25-/** 學生以代碼查詢活動的公開資訊與組別清單（FR-012、FR-014）。 */
26-export const StudentActivityResponseSchema = z.strictObject({
27-  activityId: z.string().min(1),
28-  code: ActivityCodeSchema,
152:        rankingRule: 'speed',
153:        rankingRuleChanges: [],
```

### 執行指令：Read http-api contract for create and service create　2026-10-27 13:37:13

```bash
sed -n 1,10p shared/src/api/activities.ts; sed -n '/CreateActivityRequest/,/^'''/p' specs/005-fair-ranking/contracts/http-api.md | head -40; sed -n 120,160p server/src/activities/activity-service.ts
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
    const questionSet = await this.#deps.questionSets.get(request.questionSetId);
    if (questionSet === null) {
      throw new ApiError('QUESTION_SET_NOT_FOUND', IMPORT_MESSAGES.questionSetNotFound.message, { hint: IMPORT_MESSAGES.questionSetNotFound.hint });
    }

    const id = this.#deps.newId();
    const code = generateActivityCode((candidate) => this.#idByCode.has(candidate) || this.#reservedCodes.has(candidate), this.#deps.randomInt);
    this.#reservedCodes.add(code);
    try {
      const sourceFile = await this.#copySourceFile(id, questionSet.id, questionSet.source.kind);
      const activity = ActivitySchema.parse({
        schemaVersion: ACTIVITY_SCHEMA_VERSION,
        id,
        code,
        name: name ?? questionSet.name,
        createdAt: this.#deps.clock().toISOString(),
        revision: 1,
        phase: 'preparing',
        transitions: [],
        groups: groupNames.map((groupName, index) => ({ id: `g${index + 1}`, order: index + 1, name: groupName })),
        rounds: [{ id: FIRST_ROUND_ID, order: 1, questionNumbers: questionSet.questions.map((question) => question.number) }],
        questionSet: {
          id: questionSet.id,

…（以下省略 707 字元）
```

### 執行指令：Read 005 http-api contract　2026-10-27 13:37:16

```bash
cat specs/005-fair-ranking/contracts/http-api.md | head -60
```

結果：
```
# Contract：005 對 HTTP API 的修改

> 沿用 002 的 [contracts/http-api.md](../../002-activity-session/contracts/http-api.md)，這裡只寫修改的部分。005 沒有新增 HTTP API。

## POST /api/teacher/activities（修改）

建立活動時可以選擇排名規則（FR-001、FR-002、research R-02）。

請求新增選填欄位 `rankingRule`：

'''json
{ "questionSetId": "0f6c1d2e-…", "name": "計算機概論學習單", "groups": ["第 1 組", "第 2 組"], "rankingRule": "cap" }
'''

- `rankingRule` 是 `"speed"`（純速度）或 `"cap"`（均分上限）；省略時為 `"speed"`（US1 情境 1）。舊的呼叫端不用修改。
- 規則保存在活動檔的 `rankingRule`，建立時的選擇不寫更改紀錄（data-model「RankingRuleChange」）。

回應不變：`201`，`{ "activity": ActivitySummary }`。規則與上限在之後的 `teacher:watch` 快照中（`rankingRule`）。

錯誤：`rankingRule` 不是 `"speed"`、`"cap"` 時回覆 `400 VALIDATION_ERROR`（002 的請求驗證）；其他錯誤不變。

## 測試對照

| 規則 | 測試 |
|---|---|
| 省略時為純速度、帶 `cap` 時為均分上限、不正確的代碼回覆 400 | `server/tests/integration/activities-api.test.ts`（擴充） |
| 建立時寫入規則、紀錄為空 | `server/tests/unit/activities/activity-service-create.test.ts`（擴充） |
```

### 執行指令：Add rankingRule to create request and service　2026-10-27 13:37:22

```bash
python3 - <<'EOF'
from pathlib import Path
def edit(path, pairs):
    p = Path(path); s = p.read_text()
    for o, n in pairs:
        assert s.count(o) == 1, (path, o)
        s = s.replace(o, n)
    p.write_text(s)
edit('shared/src/api/activities.ts', [
("""import { ActivityCodeSchema, ActivitySummarySchema, PhaseSchema } from '../activity';
""", """import { ActivityCodeSchema, ActivitySummarySchema, PhaseSchema } from '../activity';
import { RankingRuleIdSchema } from '../fairness';
"""),
(""" * 才能回傳指出是哪一組的訊息（FR-006、FR-007）。`name` 省略時使用題目集名稱。
 */""", """ * 才能回傳指出是哪一組的訊息（FR-006、FR-007）。`name` 省略時使用題目集名稱。
 * `rankingRule` 省略時為純速度（005 contracts/http-api.md），舊的呼叫端不用修改。
 */"""),
("""  groups: z.array(z.string().max(1000)).max(50),
});""", """  groups: z.array(z.string().max(1000)).max(50),
  rankingRule: RankingRuleIdSchema.optional(),
});"""),
])
edit('server/src/activities/activity-service.ts', [
("""        rankingRule: 'speed',
        rankingRuleChanges: [],""", """        rankingRule: request.rankingRule ?? 'speed',
        rankingRuleChanges: [],"""),
])
EOF
sed -n 100,120p server/src/activities/activity-service.ts
```

結果：
```
const { activities, skippedFiles } = await this.#deps.repository.loadAll();
    const skipped = [...skippedFiles];
    this.#states.clear();
    this.#idByCode.clear();
    for (const { activity, events } of activities) {
      if (this.#idByCode.has(activity.code)) {
        this.#deps.logger.warn({ id: activity.id, code: activity.code }, '活動代碼和其他活動重複，已略過');
        skipped.push(`${activity.id}.json`);
        continue;
      }
      this.#remember({ activity, events });
    }
    this.#deps.logger.info({ count: this.#states.size, skipped: skipped.length }, '已讀回活動');
    return { loaded: this.#states.size, skippedFiles: skipped };
  }

  /** 建立活動（FR-005～FR-010）：檢查組別與名稱 → 複製題目集 → 產生代碼 → 保存。 */
  async create(request: CreateActivityRequest): Promise<ActivitySummary> {
    const groupNames = checkGroups(request.groups);
    const name = request.name === undefined ? undefined : checkActivityName(request.name);
    const questionSet = await this.#deps.questionSets.get(request.questionSetId);
```

### 執行指令：Log rule on create and read test helpers　2026-10-27 13:37:28

```bash
sed -i "s/this.#deps.logger.info({ id, code, groupCount: activity.groups.length }, '已建立活動');/this.#deps.logger.info({ id, code, groupCount: activity.groups.length, rankingRule: activity.rankingRule }, '已建立活動');/" server/src/activities/activity-service.ts && grep -n "已建立活動" server/src/activities/activity-service.ts && sed -n 1,60p server/tests/helpers/activity-sample.ts && cat server/tests/helpers/recording-broadcaster.ts | head -40
```

結果：
```
157:      this.#deps.logger.info({ id, code, groupCount: activity.groups.length, rankingRule: activity.rankingRule }, '已建立活動');
import type { Activity, ActivityEvent, Phase } from '@buzzer/shared';
import type { ActivityState } from '../../src/activities/activity-service';
import { t2QuestionSet } from './fake-question-set-repository';

export const SAMPLE_ACTIVITY_ID = '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d';

/** 以 T2 題目集建立的「準備中」活動：4 組、一個回合包含 4 題。 */
export function sampleActivity(overrides: Partial<Activity> = {}): Activity {
  const set = t2QuestionSet();
  return {
    schemaVersion: 3,
    id: SAMPLE_ACTIVITY_ID,
    code: 'K7M2QX',
    name: '計算機概論學習單',
    createdAt: '2026-11-03T06:00:00.000Z',
    revision: 1,
    phase: 'preparing',
    transitions: [],
    groups: [1, 2, 3, 4].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` })),
    rounds: [{ id: 'r1', order: 1, questionNumbers: set.questions.map((question) => question.number) }],
    questionSet: { id: set.id, name: set.name, importedAt: set.importedAt, source: set.source, layout: set.layout, questions: set.questions },
    sourceFile: `${SAMPLE_ACTIVITY_ID}.source.xlsx`,
    questionTextToggles: [],
    rankingRule: 'speed',
    rankingRuleChanges: [],
    ...overrides,
  };
}

/** 範例的老師登入編號（切換紀錄的 `by`）。 */
export const SAMPLE_TEACHER_BY = { kind: 'teacher', teacherSessionId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' } as const;

const PHASE_STEPS: Record<Phase, [Phase, Phase][]> = {
  preparing: [],

…（以下省略 2141 字元）
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/unit/fairness/fairness-service.test.ts`　2026-10-27 13:37:50

### 執行指令：Run fairness service unit tests　2026-10-27 13:37:51

```bash
timeout 300 npx vitest run --project server server/tests/unit/fairness 2>&1 | tail -30
```

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/unit/fairness/fairness-service.test.ts (file state is current in your context — no need to Read it back)
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  13:37:53
   Duration  805ms (transform 51%, import 36%, tests 12%, worker 1%)
```

### 執行指令：List create and activities-api tests　2026-10-27 13:37:57

```bash
grep -n "it(\|rankingRule" server/tests/unit/activities/activity-service-create.test.ts | head -30; grep -n "it(\|describe(\|rankingRule" server/tests/integration/activities-api.test.ts | head -40
```

結果：
```
54:  it('建立後為準備中、revision 1、沒有切換紀錄，一個回合依題目集順序包含全部題號', async () => {
63:    expect(activity).toMatchObject({ schemaVersion: 3, revision: 1, phase: 'preparing', transitions: [], questionTextToggles: [], rankingRule: 'speed', rankingRuleChanges: [] });
69:  it('複製題目集內容：之後修改題目集不影響活動', async () => {
82:  it('名稱省略時使用題目集名稱；提供時去除前後空白', async () => {
98:  it('組別錯誤時不建立', async () => {
105:  it('.xlsx 來源：複製原始檔並記錄 sourceFile', async () => {
112:  it('原始檔不存在時仍建立，sourceFile 為 null 並記錄 log', async () => {
122:  it('Google 來源不複製原始檔', async () => {
132:  it('題目集不存在 → QUESTION_SET_NOT_FOUND', async () => {
138:  it('保存失敗時不放入記憶體', async () => {
145:  it('list 依建立時間由新到舊；getByCode 先正規化', async () => {
157:  it('load 讀回保存的活動；代碼重複的活動略過並記錄 log', async () => {
12:describe('活動 API（002 contracts/http-api.md、User Story 1）', () => {
26:  it('POST 建立活動 → 201 與 ActivitySummary；資料目錄出現活動檔與原始檔副本', async () => {
39:  it('名稱可以修改，去除前後空白', async () => {
44:  it('組數錯誤 → 422 INVALID_GROUP_COUNT', async () => {
51:  it('組名重複 → 422 INVALID_GROUP_NAME，指出是哪一組', async () => {
64:  it('活動名稱空白 → 422 INVALID_ACTIVITY_NAME', async () => {
70:  it('題目集不存在 → 404 QUESTION_SET_NOT_FOUND', async () => {
86:  it('GET 沒有活動時為空陣列；有活動時由新到舊', async () => {
99:  it('沒有老師憑證時兩個路由都回 401', async () => {
105:  it('重新啟動（以同一個資料目錄重新組裝）後讀回活動', async () => {
112:  describe('GET /api/student/activities/{code}（FR-012、FR-014）', () => {
113:    it('代碼的大小寫、前後空白、全形都找得到；回應只有公開資訊，不需要憑證', async () => {
130:    it('不存在 → 404 ACTIVITY_CODE_NOT_FOUND', asyn
…（以下省略 9 字元）
```

### 執行指令：Read create test and activities-api test setup　2026-10-27 13:37:59

```bash
sed -n 1,68p server/tests/unit/activities/activity-service-create.test.ts; sed -n 1,90p server/tests/integration/activities-api.test.ts
```

結果：
```
import { randomInt } from 'node:crypto';
import { ActivitySchema, type CreateActivityRequest } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { ActivityService } from '../../../src/activities/activity-service';
import { ApiError } from '../../../src/http/api-error';
import { createLogger } from '../../../src/logger';
import { sampleActivity } from '../../helpers/activity-sample';
import { FakeActivityRepository } from '../../helpers/fake-activity-repository';
import { FakeQuestionSetRepository, T2_QUESTION_SET_ID, t2QuestionSet } from '../../helpers/fake-question-set-repository';
import { RecordingBroadcaster } from '../../helpers/recording-broadcaster';

const DEFAULT_GROUPS = ['第 1 組', '第 2 組', '第 3 組', '第 4 組'];

function setup(options: { activities?: FakeActivityRepository; questionSets?: FakeQuestionSetRepository } = {}) {
  const repository = options.activities ?? new FakeActivityRepository();
  const questionSets = options.questionSets ?? new FakeQuestionSetRepository();
  const warnings: Record<string, unknown>[] = [];
  const logger = createLogger('warn', { write: (chunk: string) => void warnings.push(JSON.parse(chunk) as Record<string, unknown>) });
  let now = new Date('2026-11-03T06:00:00.000Z').getTime();
  let sequence = 0;
  const service = new ActivityService({
    repository,
    questionSets,
    clock: () => new Date(now),
    newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`,
    randomInt,
    log
…（以下省略 6086 字元）
```

### 執行指令：Add T015 create tests and run them　2026-10-27 13:38:10

```bash
python3 - <<'EOF'
from pathlib import Path
def edit(path, pairs):
    p = Path(path); s = p.read_text()
    for o, n in pairs:
        assert s.count(o) == 1, (path, o)
        s = s.replace(o, n)
    p.write_text(s)
edit('server/tests/unit/activities/activity-service-create.test.ts', [
("""  it('複製題目集內容：之後修改題目集不影響活動', async () => {""",
"""  it('排名規則：省略時為純速度，帶均分上限時為均分上限；建立時的選擇不寫更改紀錄（005 FR-001）', async () => {
    const { service, repository } = setup();
    const speed = service.getById((await service.create(request())).id);
    expect(speed).toMatchObject({ rankingRule: 'speed', rankingRuleChanges: [] });
    const cap = service.getById((await service.create(request({ rankingRule: 'cap' }))).id);
    expect(cap).toMatchObject({ rankingRule: 'cap', rankingRuleChanges: [], revision: 1 });
    expect(repository.saved.get(cap!.id)?.rankingRule).toBe('cap');
  });

  it('複製題目集內容：之後修改題目集不影響活動', async () => {"""),
])
edit('server/tests/integration/activities-api.test.ts', [
("""  it.each([
    ['groups 超過 50 個',""", """  it('排名規則（005 contracts/http-api.md）：帶 cap → 201、活動檔為均分上限；省略 → 純速度', async () => {
    const dir = join(testApp.dataDir, 'activities');
    const capRes = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, groups: GROUPS, rankingRule: 'cap' });
    expect(capRes.status).toBe(201);
    const cap = CreateActivityResponseSchema.parse(capRes.body).activity;
    expect(ActivitySchema.parse(JSON.parse(await readFile(join(dir, `${cap.id}.json`), 'utf8')))).toMatchObject({ rankingRule: 'cap', rankingRuleChanges: [] });

    const speedRes = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, groups: GROUPS });
    const speed = CreateActivityResponseSchema.parse(speedRes.body).activity;
    expect(ActivitySchema.parse(JSON.parse(await readFile(join(dir, `${speed.id}.json`), 'utf8'))).rankingRule).toBe('speed');
  });

  it('排名規則不正確 → 400 VALIDATION_ERROR，沒有建立活動', async () => {
    const res = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, groups: GROUPS, rankingRule: 'fastest' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect((await testApp.teacher.get('/api/teacher/activities')).body).toEqual({ activities: [] });
  });

  it.each([
    ['groups 超過 50 個',"""),
])
EOF
timeout 300 npx vitest run --project server server/tests/unit/activities/activity-service-create.test.ts server/tests/integration/activities-api.test.ts 2>&1 | tail -8
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  2 passed (2)
      Tests  30 passed (30)
   Start at  13:38:13
   Duration  1.72s (import 45%, tests 29%, transform 25%)
```

### 執行指令：Read realtime harness　2026-10-27 13:38:17

```bash
cat server/tests/helpers/realtime-harness.ts
```

### 執行指令：Read question-text integration test as model　2026-10-27 13:38:18

```bash
cat server/tests/integration/buzzing-question-text.test.ts
```

結果：
```
import { randomBytes, randomInt } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ClientToServerEvents, Phase, ServerToClientEvents } from '@buzzer/shared';
import { type Socket, io as connectClient } from 'socket.io-client';
import { createLogger } from '../../src/logger';
import type { RealtimeServer } from '../../src/realtime/socket';
import { type BuiltServer, buildServer } from '../../src/server';
import { TeacherAuth } from '../../src/teacher-auth/teacher-auth';
import { FakeQuestionSetRepository, T2_QUESTION_SET_ID } from './fake-question-set-repository';

export type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** 某條連線收到的一個伺服器事件。 */
export interface ReceivedEvent {
  event: string;
  payload: unknown;
}

/** 測試用的連線：記錄收到的全部事件與回覆。 */
export interface RecordedClient {
  socket: ClientSocket;
  /** 依收到的順序記錄伺服器送來的全部事件。 */
  events: ReceivedEvent[];
  /** 依送出的順序記錄全部回覆。 */
  acks: unknown[];
  /** 送出事件並等待回覆（逾時 2 秒）。 */
  emit(event: string, payload: unknown): Promise<unknown>;
  /** 收到的某一種事件的內容。 */
  received(event: string): unknown[];
  close(): void;
}

/** `createActivity` 的選項（003 tasks T021）。 */
export interface CreateActivityOptions {
  /** 組別名稱，預設 4 組（「第 1 組」～「第 4 組」）。 */
  groups?: string[];
  /** 建立後直接透過服務切換到這個階段，預設「準備中」。 */
  phase?: Phase;
}

/** 測試直接透過服務切換階段時使用的老師登入編號。 */
const HARNESS_
…（以下省略 7087 字元）
```

結果：
```
import { ScreenSnapshotSchema, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { t2QuestionSet } from '../helpers/fake-question-set-repository';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

type Ack = { ok: true; snapshot?: unknown } | { ok: false; error: { code: string; message: string } };

const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

describe('題目敘述開關（003 contracts/realtime.md `teacher:set-question-text`、FR-002、D8）', () => {
  let harness: RealtimeHarness;
  let activityId: string;
  let code: string;
  let teacher: RecordedClient;
  let students: RecordedClient[];
  let screen: RecordedClient;

  async function setup(phase: 'preparing' | 'running' | 'ended' = 'running') {
    ({ id: activityId, code } = await harness.createActivity({ phase }));
    teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    students = [await harness.joinStudent(code, 'g1'), await harness.joinStudent(code, 'g2')];
    screen = harness.connect();
    await harness.connected(screen);
    await screen.emit('screen:watch', { code });
  }

  const toggle = (client: RecordedClient, show: boolean) => client.emit('teacher:set-question-text', { activityId, show }) as Promise<Ack>;
  const latestStudent = (client: RecordedClient) => St
…（以下省略 2817 字元）
```

### 執行指令：Check change-phase and join ack shapes　2026-10-27 13:38:26

```bash
grep -n "ChangePhaseRequestSchema = \|StudentJoinResultSchema\|'student:join'\|'screen:watch'\|'teacher:change-phase'" -A2 shared/src/realtime.ts | head -30
```

結果：
```
20:export const ChangePhaseRequestSchema = z.object({ activityId: z.string().min(1).max(64), to: z.enum(['running', 'ended']) });
21-export type ChangePhaseRequest = z.infer<typeof ChangePhaseRequestSchema>;
22-
--
215:  'teacher:change-phase': (request: ChangePhaseRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
216:  'student:join': (request: StudentJoinRequest, ack: AckCallback<StudentJoinResult>) => void;
217-  'student:leave': (request: StudentLeaveRequest, ack: AckCallback<Record<never, never>>) => void;
218:  'screen:watch': (request: ScreenWatchRequest, ack: AckCallback<{ snapshot: ScreenSnapshot }>) => void;
219-  /** 003：學生送出答案；組別與活動取自連線（contracts/realtime.md）。 */
220-  'student:submit': (request: SubmitAnswerRequest, ack: AckCallback<{ answer: MyAnswer }>) => void;
```

### 執行指令：Add rankingRule option to harness createActivity　2026-10-27 13:38:32

```bash
grep -n "StudentJoinResult" -A6 shared/src/realtime.ts | head -12 && python3 - <<'EOF'
from pathlib import Path
p = Path('server/tests/helpers/realtime-harness.ts'); s = p.read_text()
pairs = [
("""import type { ClientToServerEvents, Phase, ServerToClientEvents } from '@buzzer/shared';""",
 """import type { ClientToServerEvents, Phase, RankingRuleId, ServerToClientEvents } from '@buzzer/shared';"""),
("""  /** 建立後直接透過服務切換到這個階段，預設「準備中」。 */
  phase?: Phase;
}""", """  /** 建立後直接透過服務切換到這個階段，預設「準備中」。 */
  phase?: Phase;
  /** 建立時選的排名規則，預設純速度（005 tasks T016、T032）。 */
  rankingRule?: RankingRuleId;
}"""),
("""    const created = await server.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups });""",
 """    const created = await server.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups, rankingRule: options.rankingRule ?? 'speed' });"""),
]
for o, n in pairs:
    assert s.count(o) == 1, o
    s = s.replace(o, n)
p.write_text(s)
EOF
```

結果：
```
206:export interface StudentJoinResult {
207-  activityId: string;
208-  group: { id: string; name: string };
209-  snapshot: StudentSnapshot;
210-}
211-
212-/** 畫面送給伺服器的事件；每個事件都要附回覆函式，沒有回覆函式的事件會被忽略。 */
--
216:  'student:join': (request: StudentJoinRequest, ack: AckCallback<StudentJoinResult>) => void;
217-  'student:leave': (request: StudentLeaveRequest, ack: AckCallback<Record<never, never>>) => void;
218-  'screen:watch': (request: ScreenWatchRequest, ack: AckCallback<{ snapshot: ScreenSnapshot }>) => void;
219-  /** 003：學生送出答案；組別與活動取自連線（contracts/realtime.md）。 */
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/fairness-rule.test.ts`　2026-10-27 13:38:59

### 執行指令：Run fairness-rule integration test　2026-10-27 13:39:00

```bash
timeout 300 npx vitest run --project server server/tests/integration/fairness-rule.test.ts 2>&1 | tail -30
```

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/fairness-rule.test.ts (file state is current in your context — no need to Read it back)
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  13:39:02
   Duration  2.47s (tests 53%, import 30%, transform 17%)
```

### 執行指令：Check scripts and web page files　2026-10-27 13:39:07

```bash
grep -n '"scripts"' -A16 package.json; ls web/src/pages/teacher web/src/pages/student web/src/pages/screen
```

結果：
```
15:  "scripts": {
16-    "dev": "concurrently --kill-others-on-fail --names server,web --prefix-colors blue,green \"npm run dev -w server\" \"npm run dev -w web\"",
17-    "build": "npm run typecheck && npm run build -w web",
18-    "start": "npm run start -w server",
19-    "test": "vitest run",
20-    "test:e2e": "playwright test",
21-    "typecheck": "tsc --noEmit -p tsconfig.json && npm run typecheck --workspaces",
22-    "check:secrets": "node scripts/check-secrets.mjs"
23-  },
24-  "devDependencies": {
25-    "@playwright/test": "^1.64.1",
26-    "@types/node": "^22.20.5",
27-    "concurrently": "^10.0.6",
28-    "typescript": "~6.0.3",
29-    "vitest": "^5.0.5"
30-  },
31-  "overrides": {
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
AnswerMatrix.tsx
ImportPage.tsx
ImportPreview.tsx
PhaseControls.tsx
QuestionSetsPage.tsx
QuestionTextToggle.tsx
TeacherGate.tsx
TeacherHomePage.tsx
messages.ts
```

### 執行指令：Fix import order and read ActivityCreatePage　2026-10-27 13:39:12

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('server/tests/integration/fairness-rule.test.ts'); s = p.read_text()
o = """import { ActivitySchema, ScreenSnapshotSchema, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
"""
n = """import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ActivitySchema, ScreenSnapshotSchema, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
"""
assert s.count(o) == 1; p.write_text(s.replace(o, n))
EOF
cat web/src/pages/teacher/ActivityCreatePage.tsx
```

結果：
```
import { GROUP_COUNT_MAX, GROUP_COUNT_MIN, type QuestionSetSummary } from '@buzzer/shared';
import { type FormEvent, useId, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiRequestError, createActivity, listQuestionSets } from '../../api/client';
import { useLoad } from '../../api/use-load';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';
import { primaryButton, secondaryButton, textInput } from '../../components/styles';
import { ACTIVITY_PAGE_MESSAGES } from './messages';

/** 建立成功後帶到控制頁的導覽狀態（ActivityControlPage 讀取並顯示提示）。 */
export const CREATED_ACTIVITY_STATE_KEY = 'createdActivity';

const DEFAULT_GROUP_COUNT = 4;
const defaultGroupName = (number: number) => `第 ${number} 組`;

/** 新增一組時的預設名稱：還沒有用過的最小「第 n 組」。 */
function nextGroupName(groups: readonly string[]): string {
  const used = new Set(groups.map((name) => name.trim()));
  let number = groups.length + 1;
  for (let candidate = 1; candidate <= GROUP_COUNT_MAX + 1; candidate += 1) {
    if (!used.has(defaultGroupName(candidate))) {
      number = candidate;
      break;
    }
  }
  return defaultGroupName(number);
}

/** 建立活動（FR-005～FR-008）：選擇題目集、修改活動名稱、設定組數與組名。 */
export function ActivityCreatePage() {
  const { state, reload } = useLoad(listQuestionSets);

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold">建立活動</h1>
      {state.status === 'loading' ? <p role="status">正在載入題目集…</p> : null}
     
…（以下省略 6185 字元）
```

### 執行指令：Read QuestionTextToggle, teacher messages and control page usages　2026-10-27 13:39:16

```bash
cat web/src/pages/teacher/QuestionTextToggle.tsx web/src/pages/teacher/messages.ts; grep -n "QuestionTextToggle\|import\|snapshot\.\|connected" web/src/pages/teacher/ActivityControlPage.tsx | head -50
```

結果：
```
import type { TeacherSnapshot } from '@buzzer/shared';
import { useState } from 'react';
import { reportTeacherAuthRequired } from '../../api/client';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { QUESTION_TEXT_MESSAGES } from './messages';

/**
 * 學生頁的「顯示題目敘述」開關（003 FR-002、D8、research R-10）：按下立即送出 `teacher:set-question-text`，
 * 不需要確認（可以隨時切回來）。新的狀態由廣播的快照送來；已結束時不顯示。老師頁本身一律顯示題目敘述。
 */
export function QuestionTextToggle({ snapshot, socket, connected }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);

  if (snapshot.phase === 'ended') return null;

  async function toggle() {
    if (socket === null) return;
    setSending(true);
    setError(null);
    try {
      const ack = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:set-question-text', { activityId: snapshot.activityId, show: !snapshot.showQuestionText });
      if (!ack.ok) {
        if (ack.error.code === 'TEACHER_AUTH_REQUIRED') reportTeacherAuthRequired();
        setError({ message: ack.error.message, hint: ack.error.hint ?? null });
      }
    } catch {
      setError(QUESTION_TEXT_MESSAGES.noResponse);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border-2 border-slate-900 p-4">
     
…（以下省略 4818 字元）
```

### 執行指令：Read StudentPhaseView and student messages　2026-10-27 13:39:29

```bash
cat web/src/pages/student/StudentPhaseView.tsx | head -80; cat web/src/pages/student/messages.ts | head -40
```

結果：
```
import { type StudentSnapshot, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';
import { PhaseBadge } from '../../components/PhaseBadge';
import { secondaryButton } from '../../components/styles';
import type { ClientSocket } from '../../realtime/socket';
import { AnswerSheet } from './AnswerSheet';
import { ANSWER_MESSAGES, STUDENT_MESSAGES } from './messages';

export interface StudentPhaseViewProps {
  snapshot: StudentSnapshot;
  onLeave: () => void;
  /** 送出答案使用的連線與連線狀態（003）。 */
  socket: ClientSocket | null;
  connected: boolean;
}

/**
 * 學生加入後的畫面（FR-017～FR-019）：上方是自己的組別與「離開活動」，下方依階段顯示。
 * 沒有任何老師控制項；搶答中每題一張作答卡片（003），004 在已結束加入結果。
 */
export function StudentPhaseView({ snapshot, onLeave, socket, connected }: StudentPhaseViewProps) {
  const questions = snapshot.round.questions;
  const text = {
    preparing: { title: STUDENT_MESSAGES.waiting, hint: STUDENT_MESSAGES.waitingHint },
    running: { title: STUDENT_MESSAGES.running, hint: STUDENT_MESSAGES.runningHint(questions.length) },
    ended: { title: STUDENT_MESSAGES.ended, hint: STUDENT_MESSAGES.endedHint },
  }[snapshot.phase];

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border-2 border-slate-900 bg-slate-50 px-4 py-3">
        <div>
          <p className="text-sm text-slate-700">{snapshot.name}</p>
          <p className="text-2xl font-bold">{snapshot.myGroup.name}</p>
        </div>
        <button type="bu
…（以下省略 3375 字元）
```

### 執行指令：Read ScreenPage and screen messages　2026-10-27 13:39:31

```bash
cat web/src/pages/screen/ScreenPage.tsx | sed -n 1,140p; cat web/src/pages/screen/messages.ts
```

結果：
```
import type { ScreenSnapshot } from '@buzzer/shared';
import { useNavigate, useParams } from 'react-router';
import { ConnectionBanner } from '../../components/ConnectionBanner';
import { PhaseBadge } from '../../components/PhaseBadge';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { useActivityChannel } from '../../realtime/useActivityChannel';
import { SCREEN_ERROR_STATE_KEY } from './ScreenEntryPage';
import { studentJoinAddress } from './join-address';
import { SCREEN_MESSAGES } from './messages';

/**
 * 大螢幕頁（`/screen/:code`，FR-028、FR-029）：唯讀、深色背景、高對比，階段與代碼至少 64px（憲章原則八）。
 * 以 `screen:watch` 加入，只收到公開資訊；沒有任何按鈕。代碼不存在時回到輸入畫面並說明。
 */
export function ScreenPage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const channel = useActivityChannel({
    key: code === '' ? null : code,
    snapshotEvent: 'screen:snapshot',
    join: (socket: ClientSocket) => socket.timeout(ACK_TIMEOUT_MS).emitWithAck('screen:watch', { code }),
    onJoinError: (error) => {
      if (error.code === 'ACTIVITY_CODE_NOT_FOUND' || error.code === 'VALIDATION_ERROR') {
        void navigate('/screen', { replace: true, state: { [SCREEN_ERROR_STATE_KEY]: { message: error.message, hint: error.hint ?? null } } });
      }
    },
  });

  return (
    <div className="min-h-screen bg-slate-950 px-8 py-8 text-white">
      <div className="mx-auto max-w-7xl space-y-8">
        <ConnectionBanner status={channel.status} />
        {channel.snapshot ==
…（以下省略 2521 字元）
```

### 執行指令：Add rule messages, RankingRuleOptions and RankingRuleControl　2026-10-27 13:39:50

```bash
cat >> web/src/pages/teacher/messages.ts <<'EOF'

/** 排名規則的選擇（005 FR-001～FR-003、research R-10）；規則名稱來自 shared 的 `RANKING_RULE_LABELS`。 */
export const RANKING_RULE_MESSAGES = {
  legend: '排名規則',
  speed: '每題最先送出的組成功（預設）。',
  cap: (cap: number) => `每組最多成功 ${cap} 題，已達上限的組由後面的組遞補。`,
  /** 準備中才能更改。 */
  changeNote: '規則只能在「準備中」更改，按「開始」後就固定。',
  /** 開始後只顯示目前的規則。 */
  current: (text: string) => `排名規則：${text}`,
  noResponse: {
    message: '沒有收到伺服器的回應，不確定規則是否已經更改。',
    hint: '請確認網路連線；連線恢復後畫面會顯示目前的規則。',
  },
};
EOF
cat > web/src/pages/teacher/RankingRuleOptions.tsx <<'EOF'
import { RANKING_RULE_LABELS, RankingRuleIdSchema, type RankingRuleId } from '@buzzer/shared';
import { useId } from 'react';
import { RANKING_RULE_MESSAGES } from './messages';

export interface RankingRuleOptionsProps {
  value: RankingRuleId;
  /** 均分上限的上限（⌈題數 ÷ 組數⌉），選項說明使用；不論目前選哪一個都要提供。 */
  cap: number;
  disabled: boolean;
  onChange: (rule: RankingRuleId) => void;
}

/**
 * 排名規則的兩個單選（005 FR-001、FR-003）：建立活動頁與控制頁（準備中）共用。
 * 名稱來自 `RANKING_RULE_LABELS`，與學生頁、大螢幕、結果頁的文字一致。
 */
export function RankingRuleOptions({ value, cap, disabled, onChange }: RankingRuleOptionsProps) {
  const name = useId();
  const descriptions: Record<RankingRuleId, string> = { speed: RANKING_RULE_MESSAGES.speed, cap: RANKING_RULE_MESSAGES.cap(cap) };
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="mb-1 font-bold">{RANKING_RULE_MESSAGES.legend}</legend>
      {RankingRuleIdSchema.options.map((rule) => (
        <label key={rule} className="flex min-h-11 cursor-pointer items-start gap-3">
          <input
            type="radio"
            name={name}
            value={rule}
            className="mt-1 h-5 w-5"
            checked={value === rule}
            onChange={() => onChange(rule)}
          />
          <span>
            <span className="font-bold">{RANKING_RULE_LABELS[rule]}</span>
            <span className="ml-2 text-slate-700">{descriptions[rule]}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
EOF
cat > web/src/pages/teacher/RankingRuleControl.tsx <<'EOF'
import { type RankingRuleId, type TeacherSnapshot, capFor, describeRankingRule } from '@buzzer/shared';
import { useState } from 'react';
import { reportTeacherAuthRequired } from '../../api/client';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { RANKING_RULE_MESSAGES } from './messages';
import { RankingRuleOptions } from './RankingRuleOptions';

/**
 * 控制頁的排名規則（005 FR-002、FR-003、research R-10）：準備中選了就送出 `teacher:set-ranking-rule`，
 * 不需要確認（開始前可以再改回來）；新的規則由廣播的快照送來。開始後只顯示目前的規則。
 */
export function RankingRuleControl({ snapshot, socket, connected }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const [pending, setPending] = useState<RankingRuleId | null>(null);
  const [error, setError] = useState<DisplayError | null>(null);

  if (snapshot.phase !== 'preparing') {
    return (
      <div className="rounded-lg border-2 border-slate-900 p-4">
        <p className="text-lg font-bold">{RANKING_RULE_MESSAGES.current(describeRankingRule(snapshot.rankingRule))}</p>
      </div>
    );
  }

  async function choose(rule: RankingRuleId) {
    if (socket === null || rule === snapshot.rankingRule.id) return;
    setPending(rule);
    setError(null);
    try {
      const ack = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:set-ranking-rule', { activityId: snapshot.activityId, rule });
      if (!ack.ok) {
        if (ack.error.code === 'TEACHER_AUTH_REQUIRED') reportTeacherAuthRequired();
        setError({ message: ack.error.message, hint: ack.error.hint ?? null });
      }
    } catch {
      setError(RANKING_RULE_MESSAGES.noResponse);
    } finally {
      // 成功時廣播的快照已經帶來新的規則；失敗時回到快照中的規則。
      setPending(null);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border-2 border-slate-900 p-4">
      <RankingRuleOptions
        value={pending ?? snapshot.rankingRule.id}
        cap={capFor(snapshot.round.questions.length, snapshot.groups.length)}
        disabled={!connected || socket === null || pending !== null}
        onChange={(rule) => void choose(rule)}
      />
      <p className="text-slate-700">{RANKING_RULE_MESSAGES.changeNote}</p>
      {error === null ? null : <ErrorMessage error={error} />}
    </div>
  );
}
EOF
grep -n "round\|groups" shared/src/realtime.ts | grep -i "teacher\|publicShape\|round:" | head
```

結果：
```
92:  round: z.strictObject({ id: z.string().min(1), questions: z.array(RoundQuestionViewSchema) }),
161:  round: z.object({
```

### 執行指令：Wire rule UI into create, control, student and screen pages; typecheck　2026-10-27 13:40:09

```bash
python3 - <<'EOF'
from pathlib import Path
def edit(path, pairs):
    p = Path(path); s = p.read_text()
    for o, n in pairs:
        assert s.count(o) == 1, (path, o)
        s = s.replace(o, n)
    p.write_text(s)
edit('web/src/pages/teacher/ActivityCreatePage.tsx', [
("""import { GROUP_COUNT_MAX, GROUP_COUNT_MIN, type QuestionSetSummary } from '@buzzer/shared';""",
 """import { GROUP_COUNT_MAX, GROUP_COUNT_MIN, type QuestionSetSummary, type RankingRuleId, capFor } from '@buzzer/shared';"""),
("""import { ACTIVITY_PAGE_MESSAGES } from './messages';
""", """import { ACTIVITY_PAGE_MESSAGES } from './messages';
import { RankingRuleOptions } from './RankingRuleOptions';
"""),
("""/** 建立活動（FR-005～FR-008）：選擇題目集、修改活動名稱、設定組數與組名。 */""",
 """/** 建立活動（FR-005～FR-008）：選擇題目集、修改活動名稱、設定組數與組名；005 加入排名規則（預設純速度）。 */"""),
("""  const [groups, setGroups] = useState(() => Array.from({ length: DEFAULT_GROUP_COUNT }, (_, index) => defaultGroupName(index + 1)));
""", """  const [groups, setGroups] = useState(() => Array.from({ length: DEFAULT_GROUP_COUNT }, (_, index) => defaultGroupName(index + 1)));
  const [rankingRule, setRankingRule] = useState<RankingRuleId>('speed');
"""),
("""      const activity = await createActivity({ questionSetId, name, groups });""",
 """      const activity = await createActivity({ questionSetId, name, groups, rankingRule });"""),
("""        <button type="button" className={secondaryButton} disabled={groups.length >= GROUP_COUNT_MAX} onClick={() => setGroups((current) => [...current, nextGroupName(current)])}>
          新增一組
        </button>
      </fieldset>
""", """        <button type="button" className={secondaryButton} disabled={groups.length >= GROUP_COUNT_MAX} onClick={() => setGroups((current) => [...current, nextGroupName(current)])}>
          新增一組
        </button>
      </fieldset>

      {/* 上限隨選擇的題目集題數與組數即時改變（005 FR-005）。 */}
      <RankingRuleOptions
        value={rankingRule}
        cap={capFor(questionSets.find((set) => set.id === questionSetId)?.questionCount ?? 0, groups.length)}
        disabled={submitting}
        onChange={setRankingRule}
      />
"""),
])
edit('web/src/pages/teacher/ActivityControlPage.tsx', [
("""import { QuestionTextToggle } from './QuestionTextToggle';
""", """import { QuestionTextToggle } from './QuestionTextToggle';
import { RankingRuleControl } from './RankingRuleControl';
"""),
("""            <QuestionTextToggle snapshot={channel.snapshot} socket={channel.socket} connected={channel.status === 'connected'} />
""", """            <QuestionTextToggle snapshot={channel.snapshot} socket={channel.socket} connected={channel.status === 'connected'} />
            <RankingRuleControl snapshot={channel.snapshot} socket={channel.socket} connected={channel.status === 'connected'} />
"""),
])
edit('web/src/pages/student/messages.ts', [
("""  endedNoAnswers: '本組這次沒有送出任何題目。',
""", """  endedNoAnswers: '本組這次沒有送出任何題目。',
  /** 005：本次活動的排名規則，例如「排名規則：均分上限（每組最多成功 2 題）」。 */
  rankingRule: (text: string) => `排名規則：${text}`,
"""),
])
edit('web/src/pages/student/StudentPhaseView.tsx', [
("""import { type StudentSnapshot, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';""",
 """import { type StudentSnapshot, describeRankingRule, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';"""),
("""          <p className="text-2xl font-bold">{snapshot.myGroup.name}</p>
        </div>""", """          <p className="text-2xl font-bold">{snapshot.myGroup.name}</p>
          <p className="text-sm text-slate-700">{STUDENT_MESSAGES.rankingRule(describeRankingRule(snapshot.rankingRule))}</p>
        </div>"""),
])
edit('web/src/pages/screen/messages.ts', [
("""  questionCount: (count: number) => `本回合共 ${count} 題`,
""", """  questionCount: (count: number) => `本回合共 ${count} 題`,
  /** 005：本次活動的排名規則。 */
  rankingRule: (text: string) => `排名規則：${text}`,
"""),
])
edit('web/src/pages/screen/ScreenPage.tsx', [
("""import type { ScreenSnapshot } from '@buzzer/shared';""", """import { type ScreenSnapshot, describeRankingRule } from '@buzzer/shared';"""),
("""        <h1 className="text-5xl leading-tight font-bold">{snapshot.name}</h1>
        <PhaseBadge phase={snapshot.phase} size="screen" />
      </div>
""", """        <div className="space-y-2">
          <h1 className="text-5xl leading-tight font-bold">{snapshot.name}</h1>
          <p className="text-3xl text-slate-200">{SCREEN_MESSAGES.rankingRule(describeRankingRule(snapshot.rankingRule))}</p>
        </div>
        <PhaseBadge phase={snapshot.phase} size="screen" />
      </div>
"""),
])
EOF
grep -n "createActivity" -A8 web/src/api/client.ts | head -14; npm run -s typecheck 2>&1 | tail -20
```

結果：
```
188:export async function createActivity(body: CreateActivityRequest): Promise<ActivitySummary> {
189-  return (await request(`${TEACHER}/activities`, json('POST', body), CreateActivityResponseSchema)).activity;
190-}
191-
192-/** 學生輸入代碼後查詢活動的公開資訊與組別（FR-012、FR-014）；代碼由伺服器正規化。 */
193-export function getStudentActivity(code: string): Promise<StudentActivityResponse> {
194-  return request(`/api/student/activities/${encodeURIComponent(code.trim())}`, { method: 'GET' }, StudentActivityResponseSchema);
195-}
```

### 執行指令：Read activity-create-page test setup　2026-10-27 13:40:27

```bash
ls web/tests; sed -n 1,80p web/tests/activity-create-page.test.tsx
```

結果：
```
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
realtime-socket.test.ts
screen-join-address.test.tsx
screen-page.test.tsx
setup.ts
student-page.test.tsx
tab-storage.test.ts
teacher-gate.test.tsx
use-activity-channel.test.tsx
use-submit-answer.test.tsx
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { activitySummary } from './helpers/activity-sample';
import { fakeSocketFactory } from './helpers/fake-socket';
import { apiError } from './helpers/fetch-stub';
import { summarySample } from './helpers/preview-sample';
import { stubTeacherFetch } from './helpers/teacher';

const factory = fakeSocketFactory();
vi.mock('../src/realtime/socket', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/realtime/socket')>()),
  createSocket: (auth?: { teacherToken: string }) => factory.createSocket(auth),
}));

const SET_A = summarySample({ id: '00000000-0000-4000-8000-00000000000a', name: 'T2-group - 學習單', questionCount: 4 });
const SET_B = summarySample({ id: '00000000-0000-4000-8000-00000000000b', name: '第三週學習單', ques
…（以下省略 2897 字元）
```

### 執行指令：Read remaining create-page tests and teacher fetch helper　2026-10-27 13:40:30

```bash
sed -n 80,200p web/tests/activity-create-page.test.tsx; sed -n 1,60p web/tests/helpers/teacher.ts
```

結果：
```
fireEvent.change(groupInputs()[2]!, { target: { value: '第 1 組' } });
    fireEvent.click(screen.getByRole('button', { name: '建立活動' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('第 3 組的名稱和第 1 組重複。');
    expect(alert.textContent).toContain('請把每一組的名稱改成不同的文字。');
    expect(groupInputs().map((input) => input.getAttribute('aria-invalid'))).toEqual(['false', 'false', 'true', 'false']);
  });

  it('沒有任何題目集時提示先匯入，並提供前往匯入頁的連結', async () => {
    stubTeacherFetch(() => ({ status: 200, body: { items: [] } }));
    renderPage();
    expect(await screen.findByText(/請先匯入學習單，建立題目集/)).toBeTruthy();
    expect(screen.getByRole('link', { name: '前往匯入學習單' }).getAttribute('href')).toBe('/teacher/import');
    expect(screen.queryByRole('button', { name: '建立活動' })).toBeNull();
  });

  it('建立成功後送出選擇的內容，並前往控制頁', async () => {
    const created = activitySummary();
    const { requests } = stubTeacherFetch((request) => (request.method === 'POST' ? { status: 201, body: { activity: created } } : { status: 200, body: { items: [SET_A] } }));
    renderPage();
    await screen.findByLabelText('題目集');
    fireEvent.change(screen.getByLabelText('活動名稱'), { target: { value: '第三週搶答' } });
    fireEvent.click(screen.getByRole('button', { name: '建立活動' }));
    expect(await screen.findByText('正在取得活動狀態…')).toBeTruthy();
    expect(requests.find((request) => request.method === 'POST')?.body).toEqual({
      questionSetId: SET_A.id,
      name: '第三週搶答',
      group
…（以下省略 825 字元）
```

### 執行指令：Add T017 create-page rule tests and run　2026-10-27 13:40:42

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('web/tests/activity-create-page.test.tsx'); s = p.read_text()
pairs = [
("""      groups: ['第 1 組', '第 2 組', '第 3 組', '第 4 組'],
    });
    expect(within(screen.getByRole('main')).queryByRole('button', { name: '建立活動' })).toBeNull();
  });
});""", """      groups: ['第 1 組', '第 2 組', '第 3 組', '第 4 組'],
      rankingRule: 'speed',
    });
    expect(within(screen.getByRole('main')).queryByRole('button', { name: '建立活動' })).toBeNull();
  });
});

describe('ActivityCreatePage 的排名規則（005 FR-001、FR-005）', () => {
  const ruleGroup = () => screen.getByRole('group', { name: '排名規則' });
  const radio = (name: RegExp) => within(ruleGroup()).getByRole('radio', { name }) as HTMLInputElement;

  it('預設選「純速度」；說明均分上限每組最多成功幾題，隨題目集題數與組數即時改變', async () => {
    stubTeacherFetch(() => ({ status: 200, body: { items: [SET_A, SET_B] } }));
    renderPage();
    await screen.findByLabelText('題目集');
    expect(radio(/^純速度/u).checked).toBe(true);
    expect(radio(/^均分上限/u).checked).toBe(false);
    // T2（4 題）4 組：⌈4 ÷ 4⌉ = 1。
    expect(ruleGroup().textContent).toContain('每組最多成功 1 題');

    fireEvent.click(radio(/^均分上限/u));
    expect(radio(/^均分上限/u).checked).toBe(true);
    // 2 組：⌈4 ÷ 2⌉ = 2；3 組：⌈4 ÷ 3⌉ = 2；5 組：⌈4 ÷ 5⌉ = 1。
    fireEvent.click(screen.getByRole('button', { name: '刪除第 4 組' }));
    expect(ruleGroup().textContent).toContain('每組最多成功 2 題');
    fireEvent.click(screen.getByRole('button', { name: '刪除第 3 組' }));
    expect(ruleGroup().textContent).toContain('每組最多成功 2 題');
    for (let count = 0; count < 3; count += 1) fireEvent.click(screen.getByRole('button', { name: '新增一組' }));
    expect(ruleGroup().textContent).toContain('每組最多成功 1 題');
    // 換成 6 題的題目集、5 組：⌈6 ÷ 5⌉ = 2。
    fireEvent.change(screen.getByLabelText('題目集'), { target: { value: SET_B.id } });
    expect(ruleGroup().textContent).toContain('每組最多成功 2 題');
  });

  it('選「均分上限」後建立：請求帶 rankingRule: cap', async () => {
    const { requests } = stubTeacherFetch((request) =>
      request.method === 'POST' ? { status: 201, body: { activity: activitySummary() } } : { status: 200, body: { items: [SET_A] } },
    );
    renderPage();
    await screen.findByLabelText('題目集');
    fireEvent.click(radio(/^均分上限/u));
    fireEvent.click(screen.getByRole('button', { name: '建立活動' }));
    expect(await screen.findByText('正在取得活動狀態…')).toBeTruthy();
    expect(requests.find((request) => request.method === 'POST')?.body).toMatchObject({ rankingRule: 'cap' });
  });
});"""),
]
for o, n in pairs:
    assert s.count(o) == 1, o
    s = s.replace(o, n)
p.write_text(s)
EOF
timeout 300 npx vitest run --project web web/tests/activity-create-page.test.tsx 2>&1 | tail -25
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  13:40:44
   Duration  3.45s (tests 39%, environment 30%, transform 16%, import 10%, setup 4%)
```

### 執行指令：Read question-text-toggle test and web helpers　2026-10-27 13:40:50

```bash
cat web/tests/question-text-toggle.test.tsx; grep -n "export function" web/tests/helpers/*.ts | head -30
```

結果：
```
import type { TeacherSnapshot } from '@buzzer/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { QuestionTextToggle } from '../src/pages/teacher/QuestionTextToggle';
import type { ClientSocket } from '../src/realtime/socket';
import { ACTIVITY_ID, teacherSnapshot } from './helpers/activity-sample';
import { FakeSocket } from './helpers/fake-socket';

function setup(snapshot: TeacherSnapshot, respond: FakeSocket['respond'] = async () => ({ ok: true, snapshot })) {
  const socket = new FakeSocket();
  socket.connected = true;
  socket.respond = respond;
  const view = render(<QuestionTextToggle snapshot={snapshot} socket={socket as unknown as ClientSocket} connected />);
  const rerender = (next: TeacherSnapshot, connected = true) => view.rerender(<QuestionTextToggle snapshot={next} socket={socket as unknown as ClientSocket} connected={connected} />);
  return { socket, rerender };
}

const toggle = () => screen.queryByRole<HTMLInputElement>('switch', { name: '在學生頁顯示題目敘述' });

describe('QuestionTextToggle（003 FR-002、tasks T031）', () => {
  it('準備中與搶答中顯示開關並反映 showQuestionText；已結束時不顯示', () => {
    const { rerender } = setup(teacherSnapshot());
    expect(toggle()?.checked).toBe(false);
    rerender(teacherSnapshot({ phase: 'running', revision: 2, showQuestionText: true }));
    expect(toggle()?.checked).toBe(true);
    expect(screen.getByText('學生頁目前會顯示每題的題目敘述。')).toBeTruthy();
    rerender(tea
…（以下省略 2625 字元）
```

### 執行指令：Read web activity sample helper　2026-10-27 13:40:52

```bash
sed -n 1,80p web/tests/helpers/activity-sample.ts
```

結果：
```
import type { ActivitySummary, TeacherSnapshot } from '@buzzer/shared';

export const ACTIVITY_ID = '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d';

export function activitySummary(overrides: Partial<ActivitySummary> = {}): ActivitySummary {
  return {
    id: ACTIVITY_ID,
    name: '計算機概論學習單',
    code: 'K7M2QX',
    phase: 'preparing',
    createdAt: '2026-11-03T06:00:00.000Z',
    groupCount: 4,
    questionCount: 4,
    ...overrides,
  };
}

export function teacherSnapshot(overrides: Partial<TeacherSnapshot> = {}): TeacherSnapshot {
  return {
    activityId: ACTIVITY_ID,
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'preparing',
    groups: [1, 2, 3, 4].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` })),
    round: {
      id: 'r1',
      questions: [
        { number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null], description: '電腦的中央處理器英文縮寫是什麼？' },
        { number: 2, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'], description: null },
      ],
    },
    rankingRule: { id: 'speed', cap: null },
    revision: 1,
    serverTime: '2026-11-03T06:00:00.000Z',
    createdAt: '2026-11-03T06:00:00.000Z',
    transitions: [],
    questionSetName: 'T2-group - 學習單',
    presence: { activityId: ACTIVITY_ID, online: { g1: 0, g2: 0, g3: 0, g4: 0 } },
    showQuestionText: false,
    answers: [
      { questionNumber: 1, winnerGroupId: null, noWinnerNote: null, entries: [] },
      { questionNumber: 2, winnerGroupId: null, no
…（以下省略 64 字元）
```

### Write：`/home/claude/software_engineering_ncu_project/web/tests/ranking-rule-control.test.tsx`　2026-10-27 13:41:10

### 執行指令：Run ranking rule control tests　2026-10-27 13:41:10

```bash
timeout 300 npx vitest run --project web web/tests/ranking-rule-control.test.tsx 2>&1 | tail -30
```

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/web/tests/ranking-rule-control.test.tsx (file state is current in your context — no need to Read it back)
```

結果：
```
40|     expect(radio(/^均分上限/u).checked).toBe(true);
     41|     await act(async () => {

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  |web| tests/ranking-rule-control.test.tsx > RankingRuleControl（005 FR-002、FR-003、tasks T018） > 沒有回應時說明不確定是否已經更改；連線中斷時停用
AssertionError: expected false to be true // Object.is equality

- Expected
+ Received

- true
+ false

 ❯ tests/ranking-rule-control.test.tsx:76:55
     74|     expect(screen.getByRole('alert').textContent).toContain('沒有收到伺服器的回…
     75|     rerender(teacherSnapshot(), false);
     76|     expect(radios().every((input) => input.disabled)).toBe(true);
       |                                                       ^
     77|   });
     78|

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯


 Test Files  1 failed (1)
      Tests  2 failed | 5 passed (7)
   Start at  13:41:13
   Duration  2.02s (environment 46%, tests 30%, import 11%, transform 7%, setup 6%)
```

### 進度清單　2026-10-27 13:41:20

```
继续开发（10/27）

✓ PR #9/#11 CI 检查
✓ 005 Phase 1–2（共用型别、活动档 v3、快照）
✓ 004 clarify（FR-002 只显示成功组答案，已推送）
✓ 006 clarify（FR-012 30 秒～60 分钟、可延长，已推送）
✓ 004、006 clarify 的 AI 对话纪录与 PR #10、#12 说明
✱ 005 US1：伺服器端（更改规则、建立时选规则）已完成并通过测试，正在做画面
○ 005 US2–US4（均分上限判定、老师矩阵）
○ 005 收尾（e2e、人工测试、AI 纪录、PR 更新）
```

結果：
```
Status updated.
```

### 執行指令：Disable radios individually and rerun web tests　2026-10-27 13:41:22

```bash
python3 - <<'EOF'
from pathlib import Path
p = Path('web/src/pages/teacher/RankingRuleOptions.tsx'); s = p.read_text()
for o, n in [
("""    <fieldset className="space-y-2" disabled={disabled}>""", """    <fieldset className="space-y-2">"""),
("""            checked={value === rule}
""", """            checked={value === rule}
            disabled={disabled}
"""),
]:
    assert s.count(o) == 1, o
    s = s.replace(o, n)
p.write_text(s)
EOF
timeout 300 npx vitest run --project web web/tests/ranking-rule-control.test.tsx web/tests/activity-create-page.test.tsx 2>&1 | tail -6
```

結果：
```
Test Files  2 passed (2)
      Tests  15 passed (15)
   Start at  13:41:24
   Duration  2.93s (tests 41%, environment 35%, import 11%, transform 7%, setup 6%)
```

### 執行指令：List control, student and screen page tests　2026-10-27 13:41:30

```bash
grep -n "it(\|describe(" web/tests/activity-control-page.test.tsx web/tests/student-page.test.tsx web/tests/screen-page.test.tsx | head -60
```

結果：
```
web/tests/activity-control-page.test.tsx:42:describe('ActivityControlPage（FR-009、FR-011）', () => {
web/tests/activity-control-page.test.tsx:43:  it('以老師憑證連線並送出 teacher:watch；顯示代碼、名稱、階段、組別與題目', async () => {
web/tests/activity-control-page.test.tsx:58:  it('廣播的快照更新畫面', async () => {
web/tests/activity-control-page.test.tsx:67:  it('活動不存在時顯示錯誤與回到活動清單的連結', async () => {
web/tests/activity-control-page.test.tsx:73:  it('伺服器回覆 TEACHER_AUTH_REQUIRED（重新啟動）時清掉憑證並回到 PIN 畫面', async () => {
web/tests/activity-control-page.test.tsx:79:  it('各組線上人數：快照的人數，之後依 teacher:presence 更新；註明多個分頁分別計算', async () => {
web/tests/activity-control-page.test.tsx:92:describe('ActivityControlPage 階段切換（FR-020、FR-021、User Story 3）', () => {
web/tests/activity-control-page.test.tsx:103:  it('準備中只有「開始」可以按、搶答中只有「結束」可以按、已結束兩個都不能按', async () => {
web/tests/activity-control-page.test.tsx:115:  it('按「開始」先出現確認對話方塊：說明切換到「搶答中」與不能復原，焦點在「取消」；取消時不送出', async () => {
web/tests/activity-control-page.test.tsx:129:  it('按 Esc（對話方塊的 cancel 事件）等於取消', async () => {
web/tests/activity-control-page.test.tsx:140:  it('確定後送出 teacher:change-phase；廣播的快照更新階段與切換時間（台北時間）', async () => {
web/tests/activity-control-page.test.tsx:166:  it('伺服器回覆錯誤時顯示訊息與下一步，階段不變', async () => {
web/tests/activity-control-page.test.tsx:183:  it('沒有收到回應時說明不確定是否已經切換', async () => {
web/tests/activity-control-page.test.tsx:193:  it('回覆 TEACHER_AUTH_REQUIRED 時回到 PIN 畫面', async () => {
web/tests/activity-control-page.test.tsx:202:  it('連線中斷時兩個按鈕都不能按，並說明連線恢復後才能切換', a
…（以下省略 2622 字元）
```

### 執行指令：Read relevant parts of control, student and screen tests　2026-10-27 13:41:33

```bash
sed -n 1,41p web/tests/activity-control-page.test.tsx; sed -n 219,270p web/tests/activity-control-page.test.tsx; sed -n 160,185p web/tests/student-page.test.tsx; sed -n 1,60p web/tests/screen-page.test.tsx; sed -n 86,100p web/tests/screen-page.test.tsx
```

結果：
```
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeacherSnapshot } from '@buzzer/shared';
import { App } from '../src/App';
import { readTeacherToken } from '../src/session/tab-storage';
import { ACTIVITY_ID, teacherSnapshot } from './helpers/activity-sample';
import { type FakeSocket, fakeSocketFactory } from './helpers/fake-socket';
import { TEST_TEACHER_TOKEN, stubTeacherFetch } from './helpers/teacher';

const factory = fakeSocketFactory();
vi.mock('../src/realtime/socket', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/realtime/socket')>()),
  createSocket: (auth?: { teacherToken: string }) => factory.createSocket(auth),
}));

beforeEach(() => {
  factory.sockets.length = 0;
});

async function openControlPage(respond: FakeSocket['respond']): Promise<FakeSocket> {
  stubTeacherFetch(() => ({ status: 404 }));
  render(
    <MemoryRouter initialEntries={[`/teacher/activities/${ACTIVITY_ID}`]}>
      <App />
    </MemoryRouter>,
  );
  await screen.findByText('正在取得活動狀態…');
  // 文字出現時，建立連線的 effect 不一定已經執行（老師身分確認完才顯示這一頁），等到連線建立。
  const socket = await waitFor(() => {
    const created = factory.sockets.at(-1);
    if (created === undefined) throw new Error('應該建立連線');
    return created;
  });
  socket.respond = respond;
  await act(async () => {
    socket.fire('connect');
  });
  retu
…（以下省略 5885 字元）
```

### 執行指令：Read student-page test helpers　2026-10-27 13:41:36

```bash
grep -n "function studentSnapshot\|const joinOk\|function connect\|function renderStudent" -A6 web/tests/student-page.test.tsx | head -40
```

結果：
```
24:function studentSnapshot(groupId: string, overrides: Partial<StudentSnapshot> = {}): StudentSnapshot {
25-  const group = GROUPS.find((item) => item.id === groupId) ?? GROUPS[0]!;
26-  return {
27-    activityId: ACTIVITY_ID,
28-    code: 'K7M2QX',
29-    name: '計算機概論學習單',
30-    phase: 'preparing',
--
45:const joinOk = async (event: string, payload: unknown) => {
46-  if (event === 'student:leave') return { ok: true };
47-  const { groupId } = payload as { groupId: string };
48-  return { ok: true, activityId: ACTIVITY_ID, group: { id: groupId, name: `第 ${groupId.slice(1)} 組` }, snapshot: studentSnapshot(groupId) };
49-};
50-
51:function renderStudent() {
52-  return render(
53-    <MemoryRouter initialEntries={['/student']}>
54-      <App />
55-    </MemoryRouter>,
56-  );
57-}
--
59:async function connect(respond: FakeSocket['respond']): Promise<FakeSocket> {
60-  const socket = factory.sockets.at(-1);
61-  if (socket === undefined) throw new Error('應該建立連線');
62-  socket.respond = respond;
63-  await act(async () => {
64-    socket.fire('connect');
65-  });
```

### 執行指令：Add control/student/screen rule display tests and run web suite　2026-10-27 13:41:49

```bash
python3 - <<'EOF'
from pathlib import Path
def edit(path, pairs):
    p = Path(path); s = p.read_text()
    for o, n in pairs:
        assert s.count(o) == 1, (path, o)
        s = s.replace(o, n)
    p.write_text(s)
edit('web/tests/activity-control-page.test.tsx', [
("""  it('準備中與搶答中顯示「在學生頁顯示題目敘述」開關，已結束時不顯示', async () => {""",
"""  it('排名規則（005 tasks T018）：準備中可以選，搶答中只顯示目前的規則', async () => {
    const socket = await openControlPage(async () => ({ ok: true, snapshot: teacherSnapshot() }));
    const group = await screen.findByRole('group', { name: '排名規則' });
    expect(within(group).getAllByRole('radio')).toHaveLength(2);
    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 2, phase: 'running', rankingRule: { id: 'cap', cap: 1 } })));
    expect(screen.queryByRole('group', { name: '排名規則' })).toBeNull();
    expect(screen.getByText('排名規則：均分上限（每組最多成功 1 題）')).toBeTruthy();
  });

  it('準備中與搶答中顯示「在學生頁顯示題目敘述」開關，已結束時不顯示', async () => {"""),
])
edit('web/tests/student-page.test.tsx', [
("""  it('搶答中顯示本回合的全部題目，每題一張作答卡片，題組標示小題數（FR-018、003 US1）', async () => {""",
"""  it('準備中與搶答中顯示本次活動的排名規則，快照的規則改變時跟著改變（005 FR-003）', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '01'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const socket = await connect(joinOk);
    expect(await screen.findByText('排名規則：純速度')).toBeTruthy();
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { revision: 2, rankingRule: { id: 'cap', cap: 2 } }));
    });
    expect(screen.getByText('排名規則：均分上限（每組最多成功 2 題）')).toBeTruthy();
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'running', revision: 3, rankingRule: { id: 'cap', cap: 2 } }));
    });
    expect(screen.getByText('排名規則：均分上限（每組最多成功 2 題）')).toBeTruthy();
  });

  it('搶答中顯示本回合的全部題目，每題一張作答卡片，題組標示小題數（FR-018、003 US1）', async () => {"""),
])
edit('web/tests/screen-page.test.tsx', [
("""  it('代碼不存在時回到輸入畫面並顯示「找不到這個活動代碼」', async () => {""",
"""  it('準備中與搶答中顯示本次活動的排名規則，快照的規則改變時跟著改變（005 FR-003）', async () => {
    renderAt('/screen/K7M2QX');
    const socket = await connect(async () => ({ ok: true, snapshot: screenSnapshot() }));
    expect(await screen.findByText('排名規則：純速度')).toBeTruthy();
    act(() => socket.fire('screen:snapshot', screenSnapshot({ revision: 2, rankingRule: { id: 'cap', cap: 1 } })));
    expect(screen.getByText('排名規則：均分上限（每組最多成功 1 題）')).toBeTruthy();
    act(() => socket.fire('screen:snapshot', screenSnapshot({ phase: 'running', revision: 3, rankingRule: { id: 'cap', cap: 1 } })));
    expect(screen.getByText('排名規則：均分上限（每組最多成功 1 題）')).toBeTruthy();
  });

  it('代碼不存在時回到輸入畫面並顯示「找不到這個活動代碼」', async () => {"""),
])
EOF
timeout 300 npx vitest run --project web 2>&1 | tail -15
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  23 passed (23)
      Tests  187 passed (187)
   Start at  13:41:51
   Duration  18.74s (environment 50%, tests 29%, import 10%, setup 7%, transform 3%)

Environment  |web| jsdom was created 23 times · 25.44s total, 50% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments
```

### 執行指令：Typecheck and run full test suite　2026-10-27 13:42:12

```bash
npm run -s typecheck 2>&1 | tail -5 && timeout 600 npx vitest run 2>&1 | grep -E "Test Files|Tests |FAIL" | head
```

結果：
```
Test Files  91 passed (91)
      Tests  958 passed (958)
```

### 執行指令：Mark US1 tasks done and commit　2026-10-27 13:43:19

```bash
sed -i -E 's/^- \[ \] (T0(1[4-9]|2[0-4]) )/- [X] \1/' specs/005-fair-ranking/tasks.md && grep -c "^- \[X\]" specs/005-fair-ranking/tasks.md && git add -A server shared web specs/005-fair-ranking/tasks.md && git status --short && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(005): 選擇排名規則（US1）

- teacher:set-ranking-rule：準備中才能更改，在活動的依序佇列內與「開始」依收到的順序處理；
  開始後回覆 RANKING_RULE_LOCKED，相同規則不寫紀錄、不廣播。
- 建立活動可選規則（rankingRule 選填，預設純速度）。
- 建立活動頁與控制頁的「排名規則」單選，上限 ⌈題數 ÷ 組數⌉ 即時計算；開始後只顯示唯讀文字。
- 學生頁與大螢幕顯示「排名規則：…」。
- 測試：fairness-service、fairness-rule 整合測試（含 20 次拒絕、開始與更改的先後、重新啟動）、
  建立 API、建立頁、控制元件、學生頁與大螢幕；全部 958 個測試通過。

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git log --oneline -1
```

結果：
```
24
M  server/src/activities/activity-service.ts
A  server/src/fairness/fairness-handlers.ts
A  server/src/fairness/fairness-service.ts
A  server/src/fairness/messages.ts
M  server/src/realtime/activity-channel.ts
M  server/src/server.ts
M  server/tests/helpers/realtime-harness.ts
M  server/tests/integration/activities-api.test.ts
A  server/tests/integration/fairness-rule.test.ts
M  server/tests/unit/activities/activity-service-create.test.ts
A  server/tests/unit/fairness/fairness-service.test.ts
M  shared/src/api/activities.ts
M  specs/005-fair-ranking/tasks.md
M  web/src/pages/screen/ScreenPage.tsx
M  web/src/pages/screen/messages.ts
M  web/src/pages/student/StudentPhaseView.tsx
M  web/src/pages/student/messages.ts
M  web/src/pages/teacher/ActivityControlPage.tsx
M  web/src/pages/teacher/ActivityCreatePage.tsx
A  web/src/pages/teacher/RankingRuleControl.tsx
A  web/src/pages/teacher/RankingRuleOptions.tsx
M  web/src/pages/teacher/messages.ts
M  web/tests/activity-control-page.test.tsx
M  web/tests/activity-create-page.test.tsx
A  web/tests/ranking-rule-control.test.tsx
M  web/tests/screen-page.test.tsx
M  web/tests/student-page.test.tsx
46bb9c9 feat(005): 選擇排名規則（US1）
```

### 執行指令：Push US1 and read Phase 4–6 tasks　2026-10-27 13:43:22

```bash
git push -q origin 005-fair-ranking 2>&1 | grep -v "moved\|new location"; sed -n '/^## Phase 4/,/^## Phase 7/p' specs/005-fair-ranking/tasks.md
```

結果：
```
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
## Phase 4: User Story 2 - 均分上限（Priority: P1）

**Goal**：均分上限規則跨所有題目、依序號逐筆處理被接受的提交：已達上限的組被跳過、由後面的組遞補；活動選了均分上限時，
老師矩陣的成功組依這個規則計算

**Independent Test**：以範例的事件序列分別執行兩種規則，結果與 spec US2 情境 1、2 相同；情境 3～6 也相同

### Tests for User Story 2

- [ ] T025 [P] [US2] 寫 `server/tests/unit/buzzing/cap-rule.test.ts`（用 `server/tests/helpers/event-sample.ts` 產生事件）：範例在均分上限下第 1、2 題第 1 組成功、第 3 題第 1 組跳過（`position` 1、`finalPosition` null、`note` 為跳過與 `cap` 2）由第 2 組遞補（`position` 2、`finalPosition` 1、`note` 為遞補 `['g1']`）、第 4 題第 2 組成功，同一份事件以 `speedRule` 執行是第 1 組成功第 1～3 題（SC-001）；US2 情境 3（5 題 2 組）、情境 4（3 題 3 組，第 2 題 `winner` 為 null、`noWinnerReason` 為 `{ all-skipped, ['g1'], 1 }`）、情境 6（2 題 2 組，先送第 2 題）結果與 spec 相同（SC-002）；情境 5：T2 的第 2 題是題組，成功後該組只加 1 題；Clarifications：第 1 組達上限後送出第 2 組已經成功的題目 → 第 1 組那一筆跳過、沒有最終順位，排在它後面的第 3 組最終順位減 1；被拒收的提交不參與（拒收的那一筆不會讓該組成功或被跳過）；沒有人作答的題目算在題數內（4 題只有 2 題有人作答時上限仍是 ⌈4 ÷ 2⌉）；組數多於題數時上限為 1；排在成功組之後、沒有被跳過的提交 `success` 為 false、`note` 為 null、照常有最終順位；輸入的事件陣列沒有被修改；同一份事件重算 100 次結果完全相同（SC-003）
- [ ] T026 [P] [US2] 在 `cap-rule.test.ts` 加入性質測試（R-12，`seeded-random.ts`）：以 200 個種子各產生一組隨機事件序列（2～10 組、1～20 題、每組每題最多一筆被接受、夾雜被拒收的提交），每一組都確認：每組成功題數不超過 `capFor`、每題最多一個成功組、成功組的 `finalPosition` 是 1、被跳過的提交 `finalPosition` 為 null 且 `note.kind` 是 `skipped`、成功且 `position` 大於 1 的提交 `note.kind` 是 `substitute` 且 `skippedGroupIds` 等於排在它前面的組、有提交但沒有成功組的題目 `noWinnerReason` 列出全部送出的組、沒有任何組達到上限時結果與 `speedRule` 相同；失敗時訊息印出種子
- [ ] T027 [P] [US2] 在 `s
…（以下省略 3572 字元）
```

### 執行指令：Read ranking module, event sample helper and research R-03　2026-10-27 13:43:27

```bash
ls server/src/buzzing/ranking; cat server/src/buzzing/ranking/*.ts; cat server/tests/helpers/event-sample.ts; sed -n '/R-03/,/R-04/p' specs/005-fair-ranking/research.md
```

結果：
```
index.ts
ranking-rule.ts
speed-rule.ts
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
import type { ActivityEvent, Group, NoWinnerReason, RankingNote, RankingRuleId } from '@buzzer/shared';

/**
 * 排名規則的介面（003 research R-06、data-model「RankingRule」、D11；005 research R-04 擴充）。
 * 輸入是完整的事件紀錄，規則自己挑出被接受的提交；輸出依 `questionNumbers` 的順序每題一筆。
 * 規則必須是純函式：不讀時間、不讀檔、不修改輸入，同一個輸入永遠得到同一個輸出（003 FR-015、005 FR-014）。
 * 判定結果不保存，需要時由「事件紀錄 + 規則」重算。目前有純速度（003）與均分上限（005）兩個規則，
 * 老師矩陣、004 的結果與 CSV、006 的判錯都讀同一個形狀，不需要判斷是哪一個規則。
 */

export interface RankingInput {
  events: readonly ActivityEvent[];
  questionNumbers: readonly number[];
  groups: readonly Group[];
}

/** 某題某組被接受的提交與排名結果（005 FR-010）。 */
export interface RankingEntry {
  groupId: string;
  seq: number;
  /** 原始順位：該題被接受的提交依序號的順位，從 1 起（等於純速度下的順位）。 */
  position: number;
  /** 最終順位：該題中沒有被跳過的提交依序號的順位；被跳過的提交為 `null`。 */
  finalPosition: number | null;
  /** 是否為該題的成功組；每題最多一筆為 `true`，且等於 `winner`。 */
  success: boolean;
  /** 跳過或遞補的原因；沒有時為 `null`（005 FR-011）。 */
  note: RankingNote | null;
}

export interface QuestionRanking {
  question
…（以下省略 4274 字元）
```

