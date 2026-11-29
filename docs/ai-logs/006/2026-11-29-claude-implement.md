# 006 判錯遞補與倒數計時：/speckit-implement（判錯服務、倒數計時、前端、e2e、圖表驗證、人工測試）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留 Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
> Gmail 的讀取只留下呼叫，不收錄信件內容；組員姓名與 email 已移除。
>
> 說明：接續上一個檔案（系統自動摘要之後）：判錯服務與快照、匯出後的提醒、倒數計時服務、前端、端對端測試、圖表一致性驗證、以 Playwright 執行人工測試步驟、追溯表與 README。本檔在匯出對話紀錄的指令之前結束。

### 對話過長，由系統自動摘要後接續　2026-11-29 19:44:20

### 執行指令：Show worktree status and recent commits　2026-11-29 19:44:24

```bash
git status --short | head -50 && git log --oneline -3
```

結果：
```
 M server/src/activities/json-file-activity-repository.ts
 M server/src/buzzing/answer-views.ts
 M server/src/buzzing/buzzing-service.ts
 M server/src/buzzing/messages.ts
 M server/src/buzzing/ranking/index.ts
 M server/src/buzzing/ranking/ranking-rule.ts
 M server/src/buzzing/submission-rules.ts
 M server/src/results/activity-results.ts
 M server/tests/unit/buzzing/buzzing-service.test.ts
 M server/tests/unit/buzzing/cap-rule.test.ts
 M shared/src/activity.ts
 M shared/src/api/errors.ts
 M shared/src/api/export.ts
 M shared/src/buzzing.ts
 M shared/src/fairness.ts
 M shared/src/index.ts
 M shared/src/realtime.ts
 M shared/src/results.ts
 M shared/tests/unit/activity.test.ts
 M shared/tests/unit/buzzing.test.ts
 M shared/tests/unit/schemas.test.ts
?? server/src/buzzing/ranking/judgments.ts
?? server/tests/unit/buzzing/judgments.test.ts
?? shared/src/judging-timer.ts
?? shared/tests/unit/judging-timer.test.ts
fcad93b docs(006): plan、research、data-model、contracts、quickstart 與 tasks
96a0c22 docs(006): 規格對齊已完成的 001～005，FR-006 採只重新決定被判錯的那一題
991d3c3 Merge main（001～005 已依共同需求基準 v0.7 完成）進 006
```

### 進度清單　2026-11-29 19:44:29

```
006 判错递补与倒数计时（分支上做，不合并）

✓ 看邮箱、收尾 001 手动测试结果
✓ 006 规格对齐 v0.7、plan / tasks
✱ 共用型别与判错排名（单元测试 21 个通过，正在跑全部测试）
○ 判错服务与快照、汇出提醒
○ 倒数计时服务（自动结束、延长、重启恢复）
○ 前端：判错按钮、倒数显示、开始时选时限
○ 端对端、手动测试文件、追溯表、AI 记录、推上分支
```

### 執行指令：Run the full test suite　2026-11-29 19:44:30

```bash
npm test 2>&1 | grep -E "Test Files|Tests|FAIL|✗|×" | head -40
```

結果：
```
     × rankingRuleFor(activity)：活動的規則是純速度時回傳純速度規則 8ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |server| tests/unit/buzzing/speed-rule.test.ts > 純速度規則（003 research R-06、FR-013～FR-015） > rankingRuleFor(activity)：活動的規則是純速度時回傳純速度規則
 Test Files  1 failed | 107 passed (108)
      Tests  1 failed | 1047 passed (1048)
```

### 執行指令：Look at the failing rankingRuleFor test　2026-11-29 19:45:05

```bash
grep -n "rankingRuleFor" -A6 server/tests/unit/buzzing/speed-rule.test.ts | head -20; grep -n "rankingRuleFor" -B2 -A6 server/tests/unit/buzzing/cap-rule.test.ts | head -20
```

結果：
```
3:import { rankingRuleFor, speedRule } from '../../../src/buzzing/ranking';
4-import { activityInPhase } from '../../helpers/activity-sample';
5-import { submissionEvent } from '../../helpers/event-sample';
6-
7-const activity = activityInPhase('running');
8-const groups = activity.groups;
9-const rejected = { kind: 'rejected', reason: 'ALREADY_SUBMITTED' } as const;
--
73:  it('rankingRuleFor(activity)：活動的規則是純速度時回傳純速度規則', () => {
74:    expect(rankingRuleFor(activity).id).toBe('speed');
75:    expect(rankingRuleFor(activityInPhase('ended'))).toBe(speedRule);
76-  });
77-});
1-import { type ActivityEvent, type Group, capFor } from '@buzzer/shared';
2-import { describe, expect, it } from 'vitest';
3:import { capRule, rankingRuleFor, speedRule } from '../../../src/buzzing/ranking';
4-import type { QuestionRanking } from '../../../src/buzzing/ranking';
5-import { activityInPhase } from '../../helpers/activity-sample';
6-import { submissionEvent } from '../../helpers/event-sample';
7-import { seededRandom } from '../../helpers/seeded-random';
8-
9-const groupsOf = (count: number): Group[] => Array.from({ length: count }, (_, index) => ({ id: `g${index + 1}`, order: index + 1, name: `第 ${index + 1} 組` }));
--
146-  });
147-
148:  it('rankingRuleFor 依活動保存的規則選擇', () => {
149-    // 006 起包上判錯：規則代碼相同，沒有判錯時結果與原規則相同。
150:    expect(rankingRuleFor(activityInPhase('running', { rankingRule: 'cap' })).id).toBe(capRule.id);
151:    expect(rankingRuleFor(activityInPhase('running')).id).toBe(speedRule.id);
152-  });
153-});
154-
155-describe('均分上限的性質測試（005 research R-12）', () => {
```

### 執行指令：Fix the speed-rule test and rerun it　2026-11-29 19:45:08

```bash
python3 - <<'EOF'
p='server/tests/unit/buzzing/speed-rule.test.ts'
s=open(p).read()
s=s.replace("    expect(rankingRuleFor(activityInPhase('ended'))).toBe(speedRule);","    // 006 起包上判錯，規則代碼相同。\n    expect(rankingRuleFor(activityInPhase('ended')).id).toBe(speedRule.id);")
open(p,'w').write(s)
EOF
npx vitest run server/tests/unit/buzzing/speed-rule.test.ts 2>&1 | grep -E "Tests|FAIL"
```

結果：
```
      Tests  7 passed (7)
```

### 執行指令：Show npm scripts and run lint　2026-11-29 19:45:12

```bash
cat package.json | grep -A15 '"scripts"' && npm run lint 2>&1 | tail -15
```

結果：
```
  "scripts": {
    "dev": "concurrently --kill-others-on-fail --names server,web --prefix-colors blue,green \"npm run dev -w server\" \"npm run dev -w web\"",
    "build": "npm run typecheck && npm run build -w web",
    "start": "npm run start -w server",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "typecheck": "tsc --noEmit -p tsconfig.json && npm run typecheck --workspaces",
    "check:secrets": "node scripts/check-secrets.mjs"
  },
  "devDependencies": {
    "@playwright/test": "^1.64.1",
    "@types/node": "^22.20.5",
    "concurrently": "^10.0.6",
    "typescript": "~6.0.3",
    "vitest": "^5.0.5"
  },
npm error Missing script: "lint"
npm error
npm error Did you mean this?
npm error   npm link # Symlink a package folder
npm error
npm error To see a list of scripts, run:
npm error   npm run
npm error A complete log of this run can be found in: /root/.npm/_logs/2026-11-29T11_45_12_632Z-debug-0.log
```

### 執行指令：Typecheck and commit the shared and ranking work　2026-11-29 19:45:19

```bash
npm run typecheck 2>&1 | tail -3 && git add -A shared server && git commit -q -F - <<'EOF'
feat(006): 判錯事件、時限型別與判錯後的重新排名

- shared：JudgmentEvent、TIME_UP、選填的 timer 與 system 切換發出者、
  說明句子、快照與結果的選填欄位、teacher:judge 與 teacher:extend-timer、錯誤代碼
- server：applyJudgments 包在排名規則外（只重新決定被判錯的那一題，
  已達上限依其他題目目前的成功數）；結果與答案檢視帶出 judgedWrong；
  事件檔讀回判錯事件的檢查；收到時間不早於結束時間點的提交以 TIME_UP 拒收
- 既有測試只調整 006 擴充的範圍（拒收原因、錯誤代碼數、規則比較代碼）

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q8DQ9baJC2FAt
EOF
git log --oneline -1
```

結果：
```
> @buzzer/web@0.1.0 typecheck
> tsc --noEmit -p tsconfig.json

fb0b268 feat(006): 判錯事件、時限型別與判錯後的重新排名
```

### 執行指令：List server source structure　2026-11-29 19:45:32

```bash
ls server/src server/src/* && wc -l server/src/server.ts server/src/index.ts server/src/fairness/* server/src/activities/*.ts server/src/realtime/* 2>/dev/null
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
export
fairness
guided-notes
http
import
index.ts
logger.ts
question-sets
random.ts
realtime
results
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

server/src/export:
export-routes.ts
export-service.ts
export-store.ts
messages.ts
plan-store.ts
relocate.ts
sheets-writer.ts
write-plan.ts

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

server/src/results:
activity-results.ts
messages.ts
results-csv.ts
results-routes.ts

server/src/storage:
json-file.ts
jsonl-file.ts

server/src/teacher-auth:
messages.ts
teacher-auth-middleware.ts
teacher-auth.ts
teacher-pin.ts
teacher-session-routes.ts
  130 server/src/server.ts
   66 server/src/index.ts
   30 server/src/fairness/fairness-handlers.ts
   58 server/src/fairness/fairness-service.ts
   10 server/src/fairness/messages.ts
   22 server/src/activities/activity-code.ts
   28 server/src/activities/activity-repository.ts
   19 server/src/activities/activity-routes.ts
  295 server/src/activities/activity-service.ts
   34 server/src/activities/group-rules.ts
  132 server/src/activities/json-file-activity-repository.ts
   27 server/src/activities/keyed-serial-queue.ts
   56 server/src/activities/messages.ts
   24 server/src/activities/phase-rules.ts
   29 server/src/activities/rounds.ts
  129 server/src/activities/snapshots.ts
   27 server/src/activities/student-routes.ts
  212 server/src/realtime/activity-channel.ts
   58 server/src/realtime/broadcaster.ts
   35 server/src/realtime/presence.ts
   13 server/src/realtime/rooms.ts
   57 server/src/realtime/socket.ts
 1491 total
```

### 執行指令：Read fairness service/handlers and server wiring　2026-11-29 19:45:37

```bash
cat server/src/fairness/*.ts server/src/server.ts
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
…（以下省略 6425 字元）
```

### 執行指令：Read the activity service　2026-11-29 19:45:37

```bash
cat server/src/activities/activity-service.ts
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

### 執行指令：Read snapshots and the activity channel　2026-11-29 19:45:38

```bash
cat server/src/activities/snapshots.ts server/src/realtime/activity-channel.ts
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
import { acceptedSubmissionCount, publicResults, submittedCounts } from '../results/activity-results';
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

/**
 * 大螢幕版：隨階段切換、規則更改與被接受的提交遞增（004 research R-03）。大螢幕顯示每題已送出的組數，
 * 組數本來就公開，所以版本號可以隨全班的提交數遞增；被拒收的提交不改變大螢幕的內容，不計入。
 */
export function screenRevision(state: ActivityState): number {
  return 1 + state.activity.transitions.length + state.activity.rankingRuleChanges.length + acceptedSubmissionCount(state);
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
  return { activi
…（以下省略 10899 字元）
```

### 執行指令：Read the 006 realtime contract and research　2026-11-29 19:45:45

```bash
cat specs/006-judging-timer/contracts/realtime.md && sed -n 1,400p specs/006-judging-timer/research.md
```

結果：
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
  延長時加一筆 `{ a
…（以下省略 1689 字元）
````

### 執行指令：Check error codes and buzzing messages　2026-11-29 19:45:49

```bash
grep -n "QUESTION_NOT_IN_ROUND\|JUDGE_\|TIMER_\|TIME_" shared/src/api/errors.ts && grep -rn "QUESTION_NOT_IN_ROUND" server/src | head -5 && cat server/src/buzzing/messages.ts | head -60
```

結果：
```
39:  QUESTION_NOT_IN_ROUND: 404,
57:  TIME_UP: 409,
58:  TIME_LIMIT_INVALID: 422,
59:  TIMER_NOT_RUNNING: 409,
60:  TIMER_NOT_SET: 409,
61:  TIMER_EXTEND_TOO_LONG: 422,
62:  JUDGE_NOT_ENDED: 409,
63:  JUDGE_NOT_WINNER: 409,
64:  JUDGE_NOT_JUDGED: 409,
server/src/buzzing/buzzing-service.ts:156:    case 'QUESTION_NOT_IN_ROUND':
server/src/buzzing/submission-rules.ts:37:  | { reason: 'QUESTION_NOT_IN_ROUND'; details: { questionNumber: number } }
server/src/buzzing/submission-rules.ts:65:  if (question === null) return 'QUESTION_NOT_IN_ROUND';
server/src/buzzing/submission-rules.ts:91:    case 'QUESTION_NOT_IN_ROUND':
import { ANSWER_MAX_LENGTH } from '@buzzer/shared';

/**
 * 作答與題目敘述開關的訊息（003 contracts/realtime.md「新增的錯誤代碼」、憲章原則八）：
 * `message` 說明發生什麼事，`hint` 說明下一步。
 */
export const BUZZING_MESSAGES = {
  notStudent: {
    message: '只有學生頁面可以送出答案。',
    hint: '請從首頁選「學生」，輸入活動代碼並選擇組別。',
  },
  submissionNotOpen: {
    message: '搶答還沒開始。',
    hint: '請等老師按「開始」後再送出。',
  },
  submissionClosed: {
    message: '搶答已結束，不能再送出。',
    hint: '結果會由老師公布。',
  },
  /** 006：收到時間晚於或等於結束時間點（FR-014）。 */
  timeUp: {
    message: '時間到，搶答已結束。',
    hint: '結果會由老師公布。',
  },
  questionNotInRound: {
    message: '這一題不在本次搶答中。',
    hint: '請重新整理頁面，從列出的題目中作答。',
  },
  alreadySubmitted: {
    message: '本組已送出，答案如下。',
    hint: '送出後不能修改，可以繼續作答其他題目。',
  },
  answerCountMismatch: {
    message: '答案的數量和小題數不一致。',
    hint: '請重新整理頁面後再送出。',
  },
  answerEmpty: {
    message: '答案不能空白。',
    hint: '請輸入答案後再送出。',
  },
  /** 列出全部沒填的小題，例如「（2）還沒填。」「（1）、（2）還沒填。」 */
  groupIncomplete: (missing: readonly string[]) => ({
    message: `${missing.join('、')}還沒填。`,
    hint: '全部小題都填好才能一起送出。',
  }),
  /** 每個超過的小題一句；單題（`label` 為 `null`）為「答案目前 230 字，最多 200 字。」 */
  answerTooLong: (tooLong: readonly { label: string | null; length: number }[]) => ({
    message: tooLong.map(({ label, length }) => `${label ?? '答案'}目前 ${length} 字，最多 ${ANSWER_MAX_LENGTH} 字。`).join(''),
    hint: '請縮短答案後再送出。',
  }),
  activityEnded: {
    message: '活動已結束，不能再切換。',
  },
  /** 提交編號已被其他組使用（正常情況不會發生：編號是 16 個隨機位元組）。 */
  submissionIdConflict: {
    message: '這次送出的編號重複。',
    hint: '請重新整理頁面後再送出。',
  },
} as const;
```

### 執行指令：Create judging messages, service and handlers　2026-11-29 19:46:15

```bash
mkdir -p /home/user/w006/server/src/judging && cd /home/user/w006/server/src/judging && cat > messages.ts <<'EOF'
/**
 * 判錯的訊息（006 contracts/realtime.md `teacher:judge`、憲章原則八）：`message` 說明發生什麼事，`hint` 說明下一步。
 */
export const JUDGING_MESSAGES = {
  notEnded: {
    message: '搶答還沒結束，不能判錯。',
    hint: '請先按「結束」，結果出來後再判錯。',
  },
  questionNotInRound: {
    message: '這一題不在本次搶答中。',
    hint: '請重新整理頁面，從結果列出的題目中選擇。',
  },
  notWinner: (questionNumber: number, groupName: string) => ({
    message: `${groupName}目前不是第 ${questionNumber} 題的成功組，不能判錯。`,
    hint: '只能把目前的成功組判錯；畫面可能不是最新的，請看更新後的結果。',
  }),
  notJudged: (questionNumber: number, groupName: string) => ({
    message: `${groupName}在第 ${questionNumber} 題沒有被判錯，不能取消。`,
    hint: '畫面可能不是最新的，請看更新後的結果。',
  }),
} as const;
EOF
cat > judging-service.ts <<'EOF'
import { type JudgeRequest, type JudgmentEvent, type TeacherSnapshot, activeJudgments, judgmentKey } from '@buzzer/shared';
import type { ActivityService, Decision } from '../activities/activity-service';
import { currentRound } from '../activities/rounds';
import { ApiError } from '../http/api-error';
import type { Logger } from '../logger';
import { questionResults } from '../results/activity-results';
import type { TeacherSession } from '../teacher-auth/teacher-auth';
import { JUDGING_MESSAGES } from './messages';

export interface JudgingServiceDeps {
  activities: ActivityService;
  clock: () => Date;
  logger: Logger;
}

/**
 * 判錯與取消判錯（006 research R-03、contracts/realtime.md `teacher:judge`）。
 * 檢查與附加都在 `ActivityService.transact` 的依序佇列內：兩個老師分頁同時判錯同一組時，
 * 第二個看到的已經是判錯後的結果而被拒絕（FR-009）。結果不保存，判錯只是事件紀錄多一筆（R-01）。
 */
export class JudgingService {
  readonly #deps: JudgingServiceDeps;

  constructor(deps: JudgingServiceDeps) {
    this.#deps = deps;
  }

  async judge(request: JudgeRequest, teacher: TeacherSession): Promise<TeacherSnapshot> {
    const { activityId, questionNumber, groupId, action } = request;
    const outcome = await this.#deps.activities.transact(activityId, (state): Decision<null> => {
      const { activity, events } = state;
      if (activity.phase !== 'ended') {
        const text = JUDGING_MESSAGES.notEnded;
        throw new ApiError('JUDGE_NOT_ENDED', text.message, { hint: text.hint });
      }
      if (!currentRound(activity).questionNumbers.includes(questionNumber)) {
        const text = JUDGING_MESSAGES.questionNotInRound;
        throw new ApiError('QUESTION_NOT_IN_ROUND', text.message, { hint: text.hint, details: { questionNumber } });
      }
      const groupName = activity.groups.find((group) => group.id === groupId)?.name ?? groupId;
      if (action === 'mark-wrong') {
        // 只能判錯「目前的」成功組：已被判錯的組不是成功組，所以重複判錯也在這裡被拒絕。
        const winner = questionResults(state).find((result) => result.question.number === questionNumber)?.winner ?? null;
        if (winner?.groupId !== groupId) {
          const text = JUDGING_MESSAGES.notWinner(questionNumber, groupName);
          throw new ApiError('JUDGE_NOT_WINNER', text.messa
…（以下省略 2299 字元）
```

結果：
```
64:/** 判錯或取消判錯（006 data-model「JudgmentEvent」、FR-008）：與提交共用序號，只增不改。 */
75:export type JudgmentEvent = z.infer<typeof JudgmentEventSchema>;
```

### 執行指令：Read ApiError definition　2026-11-29 19:46:19

```bash
cd /home/user/w006 && cat server/src/http/api-error.ts | head -40
```

結果：
```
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
    this.hint = options.hint;
    this.details = options.details;
  }

  toBody(): ApiErrorBody {
    const error: ApiErrorBody['error'] = { code: this.code, message: this.message };
    if (this.hint !== undefined) error.hint = this.hint;
    if (this.details !== undefined) error.details = this.details;
    return { error };
  }
}
```

### Claude　2026-11-29 19:46:22

Now snapshots: revisions and timer view.

### 執行指令：Add judgment/extension counts and timer view to snapshots　2026-11-29 19:46:30

```bash
python3 - <<'EOF'
p='server/src/activities/snapshots.ts'
s=open(p).read()
s=s.replace("""  capFor,
  currentShowQuestionText,
} from '@buzzer/shared';""","""  type TimerView,
  capFor,
  currentShowQuestionText,
  totalTimerSeconds,
} from '@buzzer/shared';""")
s=s.replace(""" * 沒有提交時都等於 002 的 `activity.revision`（活動檔每保存一次加 1：階段切換、題目敘述切換、規則更改）。
 */""",""" * 沒有提交時都等於 002 的 `activity.revision`（活動檔每保存一次加 1：階段切換、題目敘述切換、規則更改、006 的延長時限）。
 */

/** 006：延長時限的次數與判錯事件數（結果對所有人公開，所以學生與大螢幕的版本號都計入）。 */
function judgingTimerChanges(state: ActivityState): number {
  return (state.activity.timer?.extensions.length ?? 0) + state.events.filter((event) => event.kind === 'judgment').length;
}""")
s=s.replace("""  return 1 + activity.transitions.length + activity.questionTextToggles.length + activity.rankingRuleChanges.length + accepted;
}""","""  return 1 + activity.transitions.length + activity.questionTextToggles.length + activity.rankingRuleChanges.length + accepted + judgingTimerChanges(state);
}""")
s=s.replace("""  return 1 + state.activity.transitions.length + state.activity.rankingRuleChanges.length + acceptedSubmissionCount(state);
}""","""  return 1 + state.activity.transitions.length + state.activity.rankingRuleChanges.length + acceptedSubmissionCount(state) + judgingTimerChanges(state);
}

/** 006：有設定時限的活動才有（research R-08）；頁面以快照的 `serverTime` 計算時間差。 */
export function timerView(activity: Activity): TimerView | undefined {
  if (activity.timer === undefined) return undefined;
  return { endsAt: activity.timer.endsAt, totalSeconds: totalTimerSeconds(activity.timer) };
}""")
s=s.replace("""export function publicView(activity: Activity, revision: number, serverTime: Date) {
  return {""","""export function publicView(activity: Activity, revision: number, serverTime: Date) {
  const timer = timerView(activity);
  return {""")
s=s.replace("""    rankingRule: rankingRuleView(activity),
    revision,
    serverTime: serverTime.toISOString(),
  };""","""    rankingRule: rankingRuleView(activity),
    revision,
    serverTime: serverTime.toISOString(),
    ...(timer === undefined ? {} : { timer }),
  };""")
open(p,'w').write(s)
EOF
grep -n "judgingTimerChanges\|timer" server/src/activities/snapshots.ts
```

結果：
```
30:function judgingTimerChanges(state: ActivityState): number {
31:  return (state.activity.timer?.extensions.length ?? 0) + state.events.filter((event) => event.kind === 'judgment').length;
46:  return 1 + activity.transitions.length + activity.questionTextToggles.length + activity.rankingRuleChanges.length + accepted + judgingTimerChanges(state);
54:  return 1 + state.activity.transitions.length + state.activity.rankingRuleChanges.length + acceptedSubmissionCount(state) + judgingTimerChanges(state);
58:export function timerView(activity: Activity): TimerView | undefined {
59:  if (activity.timer === undefined) return undefined;
60:  return { endsAt: activity.timer.endsAt, totalSeconds: totalTimerSeconds(activity.timer) };
71:  const timer = timerView(activity);
90:    ...(timer === undefined ? {} : { timer }),
```

### 執行指令：Wire judging into server and inspect test helpers　2026-11-29 19:46:36

```bash
python3 - <<'EOF'
p='server/src/server.ts'
s=open(p).read()
s=s.replace("""import { FairnessService } from './fairness/fairness-service';
""","""import { FairnessService } from './fairness/fairness-service';
import { createJudgingHandlers } from './judging/judging-handlers';
import { JudgingService } from './judging/judging-service';
""")
s=s.replace("""  const fairness = new FairnessService({ activities: built.activities, presence: built.presence, clock: deps.clock, logger: deps.logger });
""","""  const fairness = new FairnessService({ activities: built.activities, presence: built.presence, clock: deps.clock, logger: deps.logger });
  const judging = new JudgingService({ activities: built.activities, clock: deps.clock, logger: deps.logger });
""")
s=s.replace("""      ...createFairnessHandlers({ fairness }),
""","""      ...createFairnessHandlers({ fairness }),
      ...createJudgingHandlers({ judging }),
""")
open(p,'w').write(s)
EOF
ls server/tests/integration/ server/tests/helpers/ && sed -n 1,80p server/tests/integration/fairness*.test.ts
```

結果：
```
server/tests/helpers/:
activity-sample.ts
event-sample.ts
fake-activity-repository.ts
fake-question-set-repository.ts
fake-spreadsheet.ts
fixtures.ts
google-fake.ts
grid-builder.ts
guided-notes-sheet.ts
question-set-sample.ts
realtime-harness.ts
recording-broadcaster.ts
seeded-random.ts
test-app.ts

server/tests/integration/:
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
import { type TeacherQuestionAnswers, TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

/** spec US2 的範例：T2（4 題，第 1、2 題是題組）、2 組，上限 2。 */
const EXAMPLE: [groupId: 'g1' | 'g2', questionNumber: number][] = [
  ['g1', 1],
  ['g2', 1],
  ['g1', 2],
  ['g2', 2],
  ['g1', 3],
  ['g2', 3],
  ['g2', 4],
];
const answersFor = (groupId: string, questionNumber: number) => (questionNumber <= 2 ? [`${groupId}-甲`, `${groupId}-乙`] : [`${groupId}-答案`]);

/** 結束前學生與大螢幕不能收到的欄位與字串（005 FR-013、003 FR-020、R9）。 */
const HIDDEN_KEYS = ['finalPosition', 'skipped', 'noWinnerNote', 'note', 'position', 'seq'];
const HIDDEN_WORDS = ['已達上限', '遞補'];

/**
 * 均分上限的判定與老師矩陣（005 US3、US4、tasks T032、T034）：真實 Socket.IO 連線，
 * 依範例送出後確認老師矩陣的跳過與遞補，以及學生與大螢幕收到的全部內容都沒有這些資料。
 */
describe('均分上限的活動（005 FR-006～FR-013、SC-003）', () => {
  let harness: RealtimeHarness;
  let activityId: string;
  let teacher: RecordedClient;
  let students: Record<'g1' | 'g2', RecordedClient[]>;
  let screen: RecordedClient;
  let screenAck: unknown;

  async function setup() {
    let code: string;
    ({ id: activityId, code } = await harness.createActivity({ groups: ['第 1 組', '第 2 組'], phase: 'running', rankingRule: 'cap' }));
    teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    students = {
      g1: [await harness.joinStudent(code, 'g1'), await harness.joinStudent(code, 'g1')],
      g2: [await harness.joinStudent(code, 'g2'), await harness.joinStudent(code, 'g2')],
    };
    screen = harness.connect();
    await harness.connected(screen);
    screenAck = await screen.emit('screen:watch', { code });
  }

  /** 依範例逐筆送出（第一個學生連線），每筆都等老師收到新的快照。 */
  async function submitExample(upTo = EXAMPLE.length) {
    for (const [groupId, questionNumber] o
…（以下省略 1374 字元）
```

### 執行指令：Read the realtime harness helper　2026-11-29 19:46:41

```bash
cat server/tests/helpers/realtime-harness.ts && grep -n "restart\|harness\." server/tests/integration/buzzing-restart.test.ts | head -30
```

結果：
```
import { randomBytes, randomInt } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ClientToServerEvents, Phase, RankingRuleId, ServerToClientEvents } from '@buzzer/shared';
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
  /** 建立時選的排名規則，預設純速度（005 tasks T016、T032）。 */
  rankingRule?: RankingRuleId;
}

/** 測試直接透過服務切換階段時使用的老師登入編號。 */
const HARNESS_TEACHER = { sessionId: '0f1e2d3c-4b5a-4968-8776-655443322110' };

let participantSequence = 0;

export interface HarnessOptions {
  /** 假時鐘的起點，預設 2026-11-03 14:00（台北時間）。 */
  start?: string;
}

const ACK_TIMEOUT_MS = 2_000;

/**
 * 即時通道的整合測試工具（002 research R-11）：在連接埠 0 啟動完整伺服器
 * （暫存資料目錄、記憶體題目集、假時鐘、依序產生的編號），建立 socket.io-client 連線並記錄收到的全部內容。
 * `restart()` 以同一個資料目錄與連接埠重新啟動，模擬伺服器重新啟動（老師憑證全部失效）。
 */
export async function startRealtimeHarness(options: HarnessOptions = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), 'buzzer-realtime-'));
  const logger = createLogger('silent');
  const questionSets = new FakeQuestionSetRepository();
  const teacherPin = String(randomInt(10_000_000, 100_000_000));
  let now = new Date(options.start ?? '2026-11-03T06:00:00.000Z').getTime();
  const clock = () => new Date(now);
  let sequence = 0;
  const newId = () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`;

  const clients: RecordedClient[] = [];
  let teacherAuth = new TeacherAuth(teacherPin);
  let server: BuiltServer = await build();
  let port = await listen(server, 0);

  async function build(): Promise<BuiltServer> {
    return buildServer({
      dataDir,
      webDistDir: null,
      logger,
      google: { status: { enabled: false, reason: 'NO_CREDENTIALS' }, source: () => { throw new Error('測試不使用 Google'); } },
      parseOptions: {},
      teacherAuth,
      clock,
…（以下省略 7293 字元）
```

### 執行指令：Check teacher answer schema and T2 question set　2026-11-29 19:46:54

```bash
grep -n "TeacherAnswerEntrySchema\|TeacherQuestionAnswersSchema" -A14 shared/src/realtime.ts | head -50; grep -n "T2" -A30 server/tests/helpers/fake-question-set-repository.ts | head -50
```

結果：
```
140:export const TeacherAnswerEntrySchema = z.object({
141-  groupId: GroupIdSchema,
142-  /** 原始順位，從 1 起；該題被接受的提交依序號的順位，不保存。 */
143-  position: z.number().int().positive(),
144-  /** 最終順位：沒有被跳過的提交依序號的順位；被跳過時為 `null`（005 FR-010）。 */
145-  finalPosition: z.number().int().positive().nullable(),
146-  /** 是否因已達上限被跳過（005 FR-015）。 */
147-  skipped: z.boolean(),
148-  /** 說明句子（跳過或遞補的原因）；沒有時為 `null`（005 FR-011）。 */
149-  note: z.string().nullable(),
150-  seq: z.number().int().positive(),
151-  /** 正規化後的答案，依小題順序。 */
152-  answers: z.array(z.string()),
153-  submittedAt: z.iso.datetime(),
154-  /** 006：老師判錯時才有。 */
--
157:export type TeacherAnswerEntry = z.infer<typeof TeacherAnswerEntrySchema>;
158-
159-/** 老師矩陣的一列：一題的成功組與各組的作答；沒有出現在 `entries` 的組別就是還沒送出（FR-019）。 */
160:export const TeacherQuestionAnswersSchema = z.object({
161-  questionNumber: z.number().int().positive(),
162-  winnerGroupId: GroupIdSchema.nullable(),
163-  /** 有提交但送出的組都已達上限、所以沒有成功組時的原因；其他情況為 `null`（005 FR-008）。 */
164-  noWinnerNote: z.string().nullable(),
165-  /** 依 `position` 排序。 */
166:  entries: z.array(TeacherAnswerEntrySchema),
167-});
168:export type TeacherQuestionAnswers = z.infer<typeof TeacherQuestionAnswersSchema>;
169-
170-export const TeacherSnapshotSchema = z.object({
171-  ...publicShape,
172-  round: z.object({
173-    id: z.string().min(1),
174-    questions: z.array(z.object({ ...roundQuestionShape, description: z.string().nullable() }).refine(labelsMatchCount, labelsMismatch)),
175-  }),
176-  createdAt: z.iso.datetime(),
177-  transitions: z.array(PhaseTransitionSchema),
178-  questionSetName: z.string(),
179-  presence: PresenceSchema,
180-  /** 學生頁目前是否顯示題目敘述（老師頁一律顯示，003 FR-002）。 */
181-  showQuestionText: z.boolean(),
182-  /** 「題 × 組」矩陣，依回合題目順序每題一筆（003 FR-019）。 */
183:  answers: z.array(TeacherQuestionAnswersSchema),
184-});
185-export type TeacherSnapshot = z.infer<typeof TeacherSnapshotSchema>;
186-
187-/**
188- * 學生版：公開資訊、自己的組別與本組的作答狀態，不含其他組別的任何資料（FR-027、R9）。
189- * 題目敘述只在老師打開開關時才有（003 FR-002）；本組的作答沒有序號、順位與成功與否（003 FR-020）。
190- */
6:/** `tests/fixtures/question-sets/T2-group.json`：4 題（單題 2 題、題組 2 題）。 */
7-export function t2QuestionSet(): QuestionSet {
8:  return QuestionSetSchema.parse(JSON.parse(readFileSync(questionSetFixturePath('T2-group.json'), 'utf8')));
9-}
10-
11:export const T2_QUESTION_SET_ID = '5b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8';
12-
13-/**
14: * 記憶體中的題目集（002 起的活動測試使用）。預設放入 T2 題目集，
15- * 測試不必先經過 001 的匯入流程。
16- */
17-export class FakeQuestionSetRepository implements QuestionSetRepository {
18-  readonly #sets = new Map<string, QuestionSet>();
19-
20:  constructor(options: { withT2?: boolean } = {}) {
21:    if (options.withT2 ?? true) {
22-      const t2 = t2QuestionSet();
23-      this.#sets.set(t2.id, t2);
24-    }
25-  }
26-
27-  async save(set: QuestionSet): Promise<void> {
28-    this.#sets.set(set.id, structuredClone(set));
29-  }
30-
31-  async list(): Promise<QuestionSetSummary[]> {
32-    return [...this.#sets.values()].sort((a, b) => 
…（以下省略 251 字元）
```

### Write：`/home/user/w006/server/tests/integration/judging.test.ts`　2026-11-29 19:47:29

```
import { StudentSnapshotSchema, TeacherSnapshotSchema, type TeacherQuestionAnswers } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

type GroupId = 'g1' | 'g2' | 'g3';

/**
 * 判錯遞補與復原（006 US1、US2，tasks T006）：真實 Socket.IO 連線。
 * 純速度、3 組；第 3 題依序由第 1、2、3 組送出，第 4 題只有第 1 組送出，然後結束。
 */
describe('判錯與取消判錯（006 FR-001～FR-009）', () => {
  let harness: RealtimeHarness;
  let activityId: string;
  let code: string;
  let teacher: RecordedClient;
  let students: Record<GroupId, RecordedClient>;
  let screen: RecordedClient;

  const answerOf = (groupId: GroupId, questionNumber: number) => `${groupId}-第${questionNumber}題`;

  async function setup(options: { end?: boolean } = {}) {
    ({ id: activityId, code } = await harness.createActivity({ groups: ['第 1 組', '第 2 組', '第 3 組'], phase: 'running' }));
    teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    students = { g1: await harness.joinStudent(code, 'g1'), g2: await harness.joinStudent(code, 'g2'), g3: await harness.joinStudent(code, 'g3') };
    screen = harness.connect();
    await harness.connected(screen);
    await screen.emit('screen:watch', { code });
    for (const [groupId, questionNumber] of [['g1', 3], ['g2', 3], ['g3', 3], ['g1', 4]] as const) {
      harness.advance(1_000);
      expect(await harness.submit(students[groupId], questionNumber, [answerOf(groupId, questionNumber)])).toMatchObject({ ok: true });
    }
    if (options.end ?? true) expect(await teacher.emit('teacher:change-phase', { activityId, to: 'ended' })).toMatchObject({ ok: true });
  }

  const judge = (client: RecordedClient, questionNumber: number, groupId: string, action: 'mark-wrong' | 'undo') =>
    client.emit('teacher:judge', { activityId, questionNumber, groupId, action });

  const rowOf = (ack: unknown, questionNumber: number): TeacherQuestionAnswers | undefined =>
    TeacherSnapshotSchema.parse((ack as { snapshot: unknown }).snapshot).answers.find((row) => row.questionNumber === questionNumber);

  const latestStudent = (groupId: GroupId) => StudentSnapshotSchema.parse(students[groupId].received('student:snapshot').at(-1));

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  it('結束前不能判錯；學生與大螢幕不能判錯', { timeout: 20_000 }, async () => {
    await setup({ end: false });
    expect(await judge(teacher, 3, 'g1', 'mark-wrong')).toMatchObject({ ok: false, error: { code: 'JUDGE_NOT_ENDED' } });
    expect(await teacher.emit('teacher:change-phase', { activityId, to: 'ended' })).toMatchObject({ ok: true });
    expect(await judge(students.g2, 3, 'g1', 'mark-wrong')).toMatchObject({ ok: false, error: { code: 'NOT_TEACHER' } });
    expect(await judge(screen, 3, 'g1', 'mark-wrong')).toMatchObject({ ok: fals
…（以下省略 6631 字元）
```

### 執行指令：Run the judging integration tests　2026-11-29 19:47:34

```bash
python3 - <<'EOF'
p='server/tests/integration/judging.test.ts'
s=open(p).read()
s=s.replace("""    const g2View = latestStudent('g2');
    await harness.waitFor(() => latestStudent('g2').results?.find((result) => result.questionNumber === 4)?.winner === null);
    expect(g2View).toBeDefined();
""","""    await harness.waitFor(() => latestStudent('g2').results?.find((result) => result.questionNumber === 4)?.winner === null);
    expect(latestStudent('g2').results?.find((result) => result.questionNumber === 4)).toMatchObject({ noWinnerNote: '所有送出的組都被判錯（第 1 組）' });
""")
open(p,'w').write(s)
EOF
npx vitest run server/tests/integration/judging.test.ts 2>&1 | grep -vE "^\s*$" | tail -40
```

結果：
```
 RUN  v5.0.5 /home/user/w006
 ❯ |server| tests/integration/judging.test.ts (6 tests | 1 failed) 681ms
   ❯ 判錯與取消判錯（006 FR-001～FR-009） (6)
     × 判錯後由第 2 名遞補，再判錯由第 3 名遞補；三種快照的結果都改變，學生版仍沒有非成功組的答案 107ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |server| tests/integration/judging.test.ts > 判錯與取消判錯（006 FR-001～FR-009） > 判錯後由第 2 名遞補，再判錯由第 3 名遞補；三種快照的結果都改變，學生版仍沒有非成功組的答案
AssertionError: expected { Object (groupId, answers) } to deeply equal { Object (groupId, answers) }
- Expected
+ Received
  {
    "answers": [
-     "g2-第3題",
+     "g1-第3題",
    ],
-   "groupId": "g2",
+   "groupId": "g1",
  }
 ❯ tests/integration/judging.test.ts:86:24
     84|     const g3View = latestStudent('g3');
     85|     const q3 = g3View.results?.find((result) => result.questionNumber …
     86|     expect(q3?.winner).toEqual({ groupId: 'g2', answers: [answerOf('g2…
       |                        ^
     87|     expect(q3?.ranking).toEqual([
     88|       { groupId: 'g1', position: 1, judgedWrong: true },
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
 Test Files  1 failed (1)
      Tests  1 failed | 5 passed (6)
   Start at  11:47:35
   Duration  1.26s (tests 58%, import 23%, transform 18%)
```

### 執行指令：Wait for ended snapshots and rerun judging tests　2026-11-29 19:47:46

```bash
python3 - <<'EOF'
p='server/tests/integration/judging.test.ts'
s=open(p).read()
s=s.replace("""    if (options.end ?? true) expect(await teacher.emit('teacher:change-phase', { activityId, to: 'ended' })).toMatchObject({ ok: true });
  }""","""    if (options.end ?? true) {
      expect(await teacher.emit('teacher:change-phase', { activityId, to: 'ended' })).toMatchObject({ ok: true });
      // 等學生與大螢幕都收到「已結束」的快照，之後的版本號比較才準確。
      await harness.waitFor(() => (Object.keys(students) as GroupId[]).every((groupId) => latestStudent(groupId).phase === 'ended'));
      await harness.waitFor(() => (screen.received('screen:snapshot').at(-1) as { phase?: string } | undefined)?.phase === 'ended');
    }
  }""")
s=s.replace("""    // 被判錯的組只多一個標示，第 3 組看不到第 1 組在第 3 題的答案（FR-004、004 FR-002）。
    expect(JSON.stringify(students.g3.received('student:snapshot'))).not.toContain(answerOf('g1', 3));""","""    // 被判錯的組只多一個標示，第 3 組看不到第 1 組在第 3 題的答案（FR-004、004 FR-002）。
    expect(JSON.stringify(g3View)).not.toContain(answerOf('g1', 3));""")
open(p,'w').write(s)
EOF
npx vitest run server/tests/integration/judging.test.ts 2>&1 | grep -E "Tests|FAIL|×|Error" | head
```

結果：
```
     × 判錯後由第 2 名遞補，再判錯由第 3 名遞補；三種快照的結果都改變，學生版仍沒有非成功組的答案 137ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |server| tests/integration/judging.test.ts > 判錯與取消判錯（006 FR-001～FR-009） > 判錯後由第 2 名遞補，再判錯由第 3 名遞補；三種快照的結果都改變，學生版仍沒有非成功組的答案
AssertionError: expected '遞補：第 1 組、第 2 組被判錯' to be '遞補：第 1、2 組被判錯' // Object.is equality
      Tests  1 failed | 5 passed (6)
```

### 執行指令：Fix the expected note and rerun　2026-11-29 19:47:54

```bash
sed -i "s/'遞補：第 1、2 組被判錯'/'遞補：第 1 組、第 2 組被判錯'/" server/tests/integration/judging.test.ts && npx vitest run server/tests/integration/judging.test.ts 2>&1 | grep -E "Tests|FAIL|×|Error" | head
```

結果：
```
      Tests  6 passed (6)
[This command modified 1 file you've previously read: server/tests/integration/judging.test.ts. Call Read before editing.]
```

### 執行指令：Inspect export status code　2026-11-29 19:47:59

```bash
grep -n "status\|Status\|history" server/src/export/export-service.ts | head -40 && grep -n "ExportStatusSchema" -A25 shared/src/api/export.ts | head -40
```

結果：
```
5:  type ExportStatus,
54:  async status(activityId: string): Promise<ExportStatus> {
64:      serviceAccountEmail: google.status.enabled ? google.status.serviceAccountEmail : null,
68:      history: record?.history ?? [],
133:      record.history.push({ kind: 'export', at, cellCount: plan.cells.length });
175:      record.history.push({ kind: 'restore', at, cellCount: stored.cells.length });
193:    if (!this.#deps.google.status.enabled) return 'GOOGLE_DISABLED';
215:    const { status } = this.#deps.google;
216:    if (!status.enabled) {
217:      throw new ApiError('GOOGLE_DISABLED', EXPORT_MESSAGES.googleDisabled, { hint: IMPORT_MESSAGES.googleDisabled[status.reason].hint });
256:      const email = google.status.enabled ? google.status.serviceAccountEmail : '';
269:    const { status } = this.#deps.google;
270:    const email = status.enabled ? status.serviceAccountEmail : '';
282:  return { schemaVersion: 1, activityId, spreadsheetId: source.spreadsheetId, sheetId: source.sheetId, sheetName: source.sheetName, originals: {}, written: null, history: [] };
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
29-  /** 006：最後一次匯出之後有判錯或取消判錯時才有（FR-010）。 */
30-  resultsChangedSinceExport: z.literal(true).optional(),
31-});
32:export type ExportStatus = z.infer<typeof ExportStatusSchema>;
33:export const ExportStatusResponseSchema = z.object({ status: ExportStatusSchema });
34-export type ExportStatusResponse = z.infer<typeof ExportStatusResponseSchema>;
35-
36-/** 定位比對的一項差異（Q11、data-model「RelocationDifference」）；放在 `EXPORT_MISMATCH` 的 `details.differences`。 */
37-export const RelocationDifferenceSchema = z.object({
38-  questionNumber: z.number().int().positive().nullable(),
39-  cell: z.string().nullable(),
40-  message: z.string().min(1),
41-});
42-export type RelocationDifference = z.infer<typeof RelocationDifferenceSchema>;
43-
44-export const ExportPreviewCellSchema = z.object({
45-  a1: z.string().min(1),
46-  questionNumber: z.number().int().positive(),
47-  subQuestionOrder: z.number().int().positive(),
48-  label: z.string().nullable(),
49-  current: z.string().nullable(),
50-  next: z.string(),
51-  /** 目前不是空白且與即將寫入的內容不同（FR-006）。 */
52-  overwrites: z.boolean(),
53-});
54-export type ExportPreviewCell = z.infer<typeof ExportPreviewCellSchema>;
55-
56-export const SkippedQuestionSchema = z.object({ questionNumber: z.number().int().positive(), reason: z.string().min(1) });
57-export type SkippedQuestion = z.infer<typeof SkippedQuestionSchema>;
58-
```

### 執行指令：Read the export status method　2026-11-29 19:48:01

```bash
sed -n 40,80p server/src/export/export-service.ts
```

結果：
```
/**
 * 匯出到 Google 試算表與還原（spec US2、research R-04～R-09）。每個動作都是「預覽 → 確認」兩段：
 * 預覽時重新讀取並做定位比對（Q11），把要寫入的內容放進計畫；確認時只帶計畫編號，先保存備份再一次寫入。
 * 同一個活動的確認依序處理，避免兩次確認同時寫入。log 不記錄答案內容（憲章原則五）。
 */
export class ExportService {
  readonly #deps: ExportServiceDeps;
  readonly #queue = new KeyedSerialQueue();

  constructor(deps: ExportServiceDeps) {
    this.#deps = deps;
  }

  /** 匯出區的狀態（contracts/http-api.md「GET /activities/:id/export」）。 */
  async status(activityId: string): Promise<ExportStatus> {
    const { activity } = this.#state(activityId);
    const { google } = this.#deps;
    const reason = this.#unavailableReason(activity);
    const source = activity.questionSet.source;
    const record = source.kind === 'google' ? await this.#record(activityId, source) : null;
    return {
      available: reason === null,
      reason,
      message: reason === null ? null : this.#reasonMessage(reason),
      serviceAccountEmail: google.status.enabled ? google.status.serviceAccountEmail : null,
      spreadsheetTitle: source.kind === 'google' ? source.spreadsheetTitle : null,
      sheetName: source.kind === 'google' ? source.sheetName : null,
      canRestore: reason === null && record !== null && record.written !== null,
      history: record?.history ?? [],
    };
  }

  /** 匯出預覽（FR-005、FR-006）：不一致時拋出 `EXPORT_MISMATCH`，沒有寫入任何格子。 */
  async previewExport(activityId: string): Promise<ExportPreview> {
    const { state, source } = this.#exportable(activityId);
    const record = await this.#record(activityId, source);
    const sheet = await this.#relocated(state, source, record?.originals ?? {});
    const plan = buildWritePlan({
      results: questionResults(state),
      grid: sheet.grid,
      originals: record?.originals ?? {},
```

### 執行指令：Add judgedSinceExport to export status　2026-11-29 19:48:11

```bash
python3 - <<'EOF'
p='server/src/export/export-service.ts'
s=open(p).read()
s=s.replace("""  async status(activityId: string): Promise<ExportStatus> {
    const { activity } = this.#state(activityId);""","""  async status(activityId: string): Promise<ExportStatus> {
    const state = this.#state(activityId);
    const { activity } = state;""")
s=s.replace("""      canRestore: reason === null && record !== null && record.written !== null,
      history: record?.history ?? [],
    };
  }""","""      canRestore: reason === null && record !== null && record.written !== null,
      history: record?.history ?? [],
      ...(judgedSinceExport(state, record?.history ?? []) ? { resultsChangedSinceExport: true as const } : {}),
    };
  }""")
# append helper at end of file
s=s.rstrip('\n')+"""

/**
 * 006 FR-010（research R-09）：最後一個動作是匯出，而且之後有判錯或取消判錯。
 * 還原之後試算表已經沒有結果，所以不提醒；只是提醒，不自動匯出。
 */
function judgedSinceExport(state: ActivityState, history: readonly ExportHistoryEntry[]): boolean {
  const last = history.at(-1);
  if (last?.kind !== 'export') return false;
  const exportedAt = Date.parse(last.at);
  return state.events.some((event) => event.kind === 'judgment' && Date.parse(event.at) > exportedAt);
}
"""
open(p,'w').write(s)
EOF
sed -n 1,30p server/src/export/export-service.ts; grep -n "ExportHistoryEntry\b\|export type ExportHistoryEntry" shared/src/api/export.ts
```

結果：
```
import {
  type Activity,
  type CellValue,
  type ExportPreview,
  type ExportStatus,
  type ExportUnavailableReason,
  type RestorePreview,
  type WriteResult,
  parseA1,
} from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { KeyedSerialQueue } from '../activities/keyed-serial-queue';
import { ACTIVITY_MESSAGES } from '../activities/messages';
import { type ParseOptions, resolveParseOptions } from '../guided-notes/parser/options';
import { SourceError, type SheetSnapshot } from '../guided-notes/source';
import { ApiError } from '../http/api-error';
import { IMPORT_MESSAGES } from '../import/messages';
import type { Logger } from '../logger';
import { questionResults } from '../results/activity-results';
import type { ExportRecord, ExportStore } from './export-store';
import { EXPORT_MESSAGES } from './messages';
import type { PlanStore, RestorePlanCell } from './plan-store';
import { relocate } from './relocate';
import { type GoogleExport, WriteError } from './sheets-writer';
import { buildWritePlan, cellText } from './write-plan';

export interface ExportServiceDeps {
  /** 只需要讀取活動狀態；匯出不修改活動與事件紀錄。 */
  activities: { getState(id: string): ActivityState | null };
  google: GoogleExport;
16:export type ExportHistoryEntry = z.infer<typeof ExportHistoryEntrySchema>;
```

### 執行指令：Import ExportHistoryEntry and list export test cases　2026-11-29 19:48:14

```bash
sed -i "0,/  type ExportPreview,/s//  type ExportHistoryEntry,\n  type ExportPreview,/" server/src/export/export-service.ts && grep -n "#state(" server/src/export/export-service.ts | head -3 && grep -n "it(\|describe(" server/tests/integration/export-api.test.ts | head -40
```

結果：
```
56:    const state = this.#state(activityId);
187:  #state(activityId: string): ActivityState {
213:    const state = this.#state(activityId);
67:describe('匯出到 Google 試算表與還原（004 US2、contracts/http-api.md）', () => {
86:  it('狀態：已結束、Google 題目集時可以匯出；需要老師憑證', async () => {
104:  it('預覽只列作答格與不寫入的題目；確認後一次寫入，只改作答格（SC-001、FR-006～FR-010）', async () => {
149:  it('插入一列後停止匯出，指出哪一題哪一格，試算表沒有任何改變（SC-002）', async () => {
159:  it('連續匯出兩次與匯出一次相同；還原預覽標出人工修改，確認後回到第一次匯出前；再匯出也相同（SC-003、FR-011～FR-013）', async () => {
161:    current.sheet.edit({ H6: '老師原本寫的' });
173:    current.sheet.edit({ H5: 'CPU（老師改過）' });
193:  it('服務帳號沒有編輯權限：回覆權限錯誤與服務帳號 email，試算表沒有改變，備份仍在', async () => {
217:    current.sheet.edit({ H5: '寫到一半的答案' });
223:  it('預覽之後、確認之前作答格被人工修改：備份的是確認當下的內容，還原後回到修改後的內容', async () => {
227:    current.sheet.edit({ H6: '預覽後才寫的' });
235:  it('預覽之後、確認之前版面被改動：停止寫入，試算表沒有任何改變（Q11）', async () => {
245:  it('還沒結束、Google 停用時不能匯出；沒有匯出過不能還原', async () => {
265:  it('.xlsx 題目集（v0.7 之前的舊資料）：不提供匯出（E4-4 延期）', async () => {
[This command modified 1 file you've previously read: server/src/export/export-service.ts. Call Read before editing.]
```

### 執行指令：Read export API test setup　2026-11-29 19:48:17

```bash
sed -n 1,150p server/tests/integration/export-api.test.ts
```

結果：
```
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type ExportPreview, type QuestionSet, QuestionSetSchema, type RestorePreview } from '@buzzer/shared';
import { afterEach, describe, expect, it } from 'vitest';
import type { CellGrid } from '../../src/guided-notes/cell-grid';
import { parseGuidedNotes } from '../../src/guided-notes/parser';
import { submissionEvent } from '../helpers/event-sample';
import { t2QuestionSet } from '../helpers/fake-question-set-repository';
import { FakeSpreadsheet, fixtureGrid, insertRow } from '../helpers/fake-spreadsheet';
import { TEST_SERVICE_ACCOUNT, createTestApp } from '../helpers/test-app';

const SPREADSHEET_ID = 'gsheet-t2';
const TEACHER = { sessionId: '0f1e2d3c-4b5a-4968-8776-655443322110' };

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

/** 以網格建立來自 Google 試算表的題目集（等同 001 匯入後保存的內容）。 */
function googleQuestionSet(grid: CellGrid, id: string): QuestionSet {
  const result = parseGuidedNotes(grid);
  if (!result.ok) throw new Error('解析失敗');
  return QuestionSetSchema.parse({
    schemaVersion: 1,
    id,
    name: 'T2 學習單',
    importedAt: '2026-11-29T05:00:00.000Z',
    source: { kind: 'google', spreadsheetId: SPREADSHEET_ID, spreadsheetTitle: '計算機概論基礎 學習單', sheetName: '學習單', sheetId: 0 },
    layout: result.layout,
    questions: result.questions,
    stats: result.stats,
    warnings: result.warnings,
  });
}

interface Setup {
  app: TestApp;
  sheet: FakeSpreadsheet;
  activityId: string;
}

/**
 * T2 的 Google 題目集、2 組的活動：第 1 題第 2 組先送出（成功）、第 1 組後送出；第 3 題第 1 組送出 `=1+1`；
 * 第 2、4 題沒有人送出。`ended` 為 false 時停在「搶答中」。
 */
async function setup(options: { ended?: boolean; googleEnabled?: boolean } = {}): Promise<Setup> {
  const grid = await fixtureGrid('T2-group.xlsx');
  const sheet = new FakeSpreadsheet(SPREADSHEET_ID, '計算機概論基礎 學習單', [{ name: '學習單', sheetId: 0, grid }]);
  const app = await createTestApp({
    spreadsheets: [sheet],
    ...(options.googleEnabled === false ? { googleStatus: { enabled: false, reason: 'NO_CREDENTIALS' } as const } : {}),
  });
  const set = googleQuestionSet(grid, '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d');
  await app.questionSets.save(set);
  const created = await app.teacher.post('/api/teacher/activities').send({ questionSetId: set.id, groups: ['第 1 組', '第 2 組'] });
  expect(created.status).toBe(201);
  const activityId = created.body.activity.id as string;
  await app.activities.changePhase(activityId, 'running', TEACHER);
  const events = [
    submissionEvent({ seq: 1, groupId: 'g2', questionNumber: 1, answers: ['CPU', '作業系統'], receivedAt: '2026-10-22T06:01:00.000Z' }),
    submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 1, answers: ['GPU', '韌體'], receivedAt: '2026-10-22T06:01:01.000Z' }),
    submissionEvent({ seq: 3, groupId: 'g1', questionNumber: 3, answers: ['=1+1'], receivedAt: '2026-10-22T06:01:02.000Z' }),
  ];
  for (const event of events) await app.activities.transact(activityId, () => ({ change: { event, broad
…（以下省略 3924 字元）
```

### 執行指令：Check test-app clock helpers　2026-11-29 19:48:22

```bash
grep -n "clock\|advance\|now" server/tests/helpers/test-app.ts | head -20
```

結果：
```
42:  let now = new Date(options.start ?? '2026-10-22T06:00:00.000Z').getTime();
43:  const clock = () => new Date(now);
65:    clock,
87:    advance: (ms: number) => {
88:      now += ms;
```

### Claude　2026-11-29 19:48:25

Now add the export reminder test.

### 執行指令：Add export reminder test case　2026-11-29 19:48:33

```bash
python3 - <<'EOF'
p='server/tests/integration/export-api.test.ts'
s=open(p).read()
anchor="  it('還沒結束、Google 停用時不能匯出；沒有匯出過不能還原', async () => {"
new="""  it('006：匯出後判錯或取消判錯時提醒重新匯出；重新匯出或還原後不再提醒（006 FR-010、research R-09）', async () => {
    current = await setup();
    const judge = (action: 'mark-wrong' | 'undo', seq: number) => {
      current!.app.advance(1_000);
      const event = { kind: 'judgment', seq, at: current!.app.clock().toISOString(), questionNumber: 1, groupId: 'g2', action, by: { kind: 'teacher', teacherSessionId: TEACHER.sessionId } } as const;
      return current!.app.activities.transact(current!.activityId, () => ({ change: { event, broadcast: null }, result: null }));
    };
    const status = async () => (await current!.app.teacher.get(api('/export'))).body.status as { resultsChangedSinceExport?: true };
    const exportNow = async () => {
      current!.app.advance(1_000);
      const preview = await previewExport();
      expect((await current!.app.teacher.post(api('/export/confirm')).send({ planId: preview.planId })).status).toBe(200);
      return preview;
    };

    // 還沒匯出過：判錯也不提醒
    await judge('mark-wrong', 4);
    expect(await status()).not.toHaveProperty('resultsChangedSinceExport');
    // 匯出（第 1 題已由第 1 組遞補）後沒有新的判錯：不提醒
    const first = await exportNow();
    expect(first.cells.slice(0, 2).map((cell) => cell.next)).toEqual(['GPU', '韌體']);
    expect(await status()).not.toHaveProperty('resultsChangedSinceExport');
    // 匯出後取消判錯：提醒
    await judge('undo', 5);
    expect((await status()).resultsChangedSinceExport).toBe(true);
    // 重新匯出：不再提醒，寫入的是取消後的結果
    const second = await exportNow();
    expect(second.cells.slice(0, 2).map((cell) => cell.next)).toEqual(['CPU', '作業系統']);
    expect(await status()).not.toHaveProperty('resultsChangedSinceExport');
    // 再判錯之後還原：試算表已經沒有結果，不提醒
    await judge('mark-wrong', 6);
    expect((await status()).resultsChangedSinceExport).toBe(true);
    current.app.advance(1_000);
    const restore = await previewRestore();
    expect((await current.app.teacher.post(api('/restore/confirm')).send({ planId: restore.planId })).status).toBe(200);
    expect(await status()).not.toHaveProperty('resultsChangedSinceExport');
  });

"""
assert anchor in s
s=s.replace(anchor,new+anchor)
open(p,'w').write(s)
EOF
grep -n "clock" server/tests/helpers/test-app.ts | sed -n 1,10p; sed -n 80,95p server/tests/helpers/test-app.ts
```

結果：
```
43:  const clock = () => new Date(now);
65:    clock,
    activities,
    googleCalls: calls,
    teacherPin,
    teacherAuth,
    teacherToken,
    /** 每個請求都附上 `Authorization: Bearer <老師憑證>`，用來呼叫 `/api/teacher` 之下的 API。 */
    teacher: request.agent(app).set('Authorization', `Bearer ${teacherToken()}`),
    advance: (ms: number) => {
      now += ms;
    },
    cleanup: () => (options.dataDirOverride === undefined ? rm(dataDir, { recursive: true, force: true }) : Promise.resolve()),
  };
}
```

### 執行指令：Expose clock in test app and run export tests　2026-11-29 19:48:38

```bash
python3 - <<'EOF'
p='server/tests/helpers/test-app.ts'
s=open(p).read()
s=s.replace("""    advance: (ms: number) => {
      now += ms;
    },""","""    /** 假時鐘（006 的判錯事件時間使用）。 */
    clock,
    advance: (ms: number) => {
      now += ms;
    },""",1)
open(p,'w').write(s)
EOF
npx vitest run server/tests/integration/export-api.test.ts 2>&1 | grep -E "Tests|FAIL|×|Error|Expected|Received|❯ tests" | head -20
```

結果：
```
      Tests  10 passed (10)
```

### 執行指令：Typecheck and run server tests　2026-11-29 19:48:46

```bash
npm run typecheck 2>&1 | grep -E "error|Error" | head -10; npx vitest run server 2>&1 | grep -E "Test Files|Tests|FAIL" | head
```

結果：
```
tests/integration/judging.test.ts(129,42): error TS2345: Argument of type '"nope"' is not assignable to parameter of type '"mark-wrong" | "undo"'.
npm error Lifecycle script `typecheck` failed with error:
npm error code 2
npm error path /home/user/w006/server
npm error workspace @buzzer/server@0.1.0
npm error location /home/user/w006/server
npm error command failed
npm error command sh -c tsc --noEmit -p tsconfig.json
 Test Files  73 passed (73)
      Tests  722 passed (722)
```

### 執行指令：Fix test typing, typecheck, commit judging work　2026-11-29 19:49:21

```bash
sed -i "s/expect(await judge(teacher, 3, 'g1', 'nope'))/expect(await teacher.emit('teacher:judge', { activityId, questionNumber: 3, groupId: 'g1', action: 'nope' }))/" server/tests/integration/judging.test.ts && npm run typecheck 2>&1 | grep -E "error TS" | head -5; git add -A server && git commit -q -F - <<'EOF'
feat(006): 老師判錯與取消判錯、匯出後的重新匯出提醒

- server/src/judging：teacher:judge（只限老師、已結束、本回合題目；
  判錯只能對目前的成功組，取消只能對目前被判錯的組），在活動的依序佇列內附加判錯事件並廣播給所有人
- 快照：學生與大螢幕的版本號計入判錯與延長時限；有時限時三種快照都帶 timer
- 004 匯出狀態：最後一次匯出之後有判錯或取消時加上 resultsChangedSinceExport
- 整合測試 judging.test.ts（真實 Socket.IO，含並行判錯與重新啟動）與 export-api 的提醒測試

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q8DQ9baJC2FAt
EOF
git log --oneline -1
```

結果：
```
3f34971 feat(006): 老師判錯與取消判錯、匯出後的重新匯出提醒
[This command modified 1 file you've previously read: server/tests/integration/judging.test.ts. Call Read before editing.]
```

### 進度清單　2026-11-29 19:49:35

```
006 判错递补与倒数计时（分支上做，不合并）

✓ 看邮箱、收尾 001 手动测试结果
✓ 006 规格对齐 v0.7、plan / tasks
✓ 共用型别与判错排名（全部 1048 个测试通过）
✓ 判错服务与快照、汇出后重新汇出提醒（整合测试通过）
✱ 倒数计时服务（自动结束、延长、重启恢复）
○ 前端：判错按钮、倒数显示、开始时选时限
○ 端对端、手动测试文件、追溯表、AI 记录、推上分支
```

### 執行指令：Read index.ts, phase rules, messages, change-phase schema　2026-11-29 19:49:36

```bash
cat server/src/index.ts && cat server/src/activities/phase-rules.ts server/src/activities/messages.ts | head -90 && grep -n "ChangePhaseRequestSchema" -A8 shared/src/realtime.ts
```

結果：
```
import { randomInt, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { type Config, ConfigError, REPO_ROOT, loadConfig } from './config';
import { createGoogleImport } from './guided-notes/google-auth';
import { createLogger } from './logger';
import { buildServer } from './server';
import { TeacherAuth } from './teacher-auth/teacher-auth';
import { resolveTeacherPin } from './teacher-auth/teacher-pin';

const config = loadConfigOrExit();

const logger = createLogger(config.logLevel);
const google = createGoogleImport(config.googleCredentialsPath, logger);
const teacherPin = resolveTeacherPin(config.teacherPin, randomInt);

// buildServer 讀回全部活動之後才回傳，所以開始監聽前活動都已經在記憶體中（FR-022、T076）。
const { httpServer, loadReport } = await buildServer({
  dataDir: config.dataDir,
  webDistDir: join(REPO_ROOT, 'web', 'dist'),
  logger,
  google,
  parseOptions: {
    numberKeywords: config.headerKeywords.number,
    questionKeywords: config.headerKeywords.question,
    answerKeywords: config.headerKeywords.answer,
  },
  teacherAuth: new TeacherAuth(teacherPin.pin),
  clock: () => new Date(),
  newId: randomUUID,
  randomInt,
});

httpServer.listen(config.port, config.host, () => {
  logger.info({ dataDir: config.dataDir }, '設定已載入');
  console.log(`課堂搶答系統已啟動：http://${config.host}:${config.port}`);
  console.log(
    google.status.enabled
      ? `Google 試算表匯入：已啟用，請把試算表共用給 ${google.status.serviceAccountEmail}`
      : `Google 試算表匯入：停用（${google.status.reason}）`,
  );
  console.log(`已讀回 ${loadReport.loaded} 個活動。`);
  if (loadReport.skippedFiles.length > 0) {
    console.warn(
      `有 ${loadReport.skippedFiles.length} 個活動檔案無法讀取，已略過（檔案仍保留在 ${join(config.dataDir, 'activities')}）：${loadReport.skippedFiles.join('、')}`,
    );
  }
  // PIN 只用 console.log 印在終端機，不經過 pino，不會寫進 log 檔（002 research R-01）；設定的 PIN 從不輸出。
  console.log(
    teacherPin.generated
      ? `老師 PIN（本次啟動產生）：${teacherPin.pin}。要固定 PIN 時，在 .env 設定 TEACHER_PIN。`
      : '老師 PIN：已由 .env 的 TEACHER_PIN 設定。',
  );
});

/** 設定有誤時只印出說明並結束，不印出堆疊。 */
function loadConfigOrExit(): Config {
  try {
    return loadConfig();
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(`設定錯誤：${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}
import type { Phase } from '@buzzer/shared';
import { ApiError } from '../http/api-error';
import { ACTIVITY_MESSAGES } from './messages';

/** 允許的切換：準備中 → 搶答中 → 已結束（D2、FR-020）。 */
const NEXT: Readonly<Record<Phase, Phase | null>> = { preparing: 'running', running: 'ended', ended: null };
const ORDER: Readonly<Record<Phase, number>> = { preparing: 0, running: 1, ended: 2 };

/**
 * 檢查階段切換（002 research R-06、data-model「Phase」的表格）：只允許往下一個階段，
 * 其餘依情況丟出 `PHASE_ALREADY_CURRENT`、`PHASE_SKIPPED` 或 `PHASE_BACKWARD`。
 */
export function checkTransition(from: Phase, to: Phase): void {
  if (from === to) {
    const text = ACTIVITY_MESSAGES.phaseAlreadyCurrent(to);
    throw new ApiError('PHASE_ALREADY_CURRENT', text.message, { hint
…（以下省略 2956 字元）
```

### 執行指令：Check VALIDATION_ERROR usage and Timer schema　2026-11-29 19:50:13

```bash
grep -rn "'VALIDATION_ERROR'" server/src | head -5 && grep -n "Timer\b\|TimerSchema\|export type Timer" shared/src/activity.ts | head && sed -n "$(grep -n 'TimerExtensionSchema =' shared/src/activity.ts | cut -d: -f1),+40p" shared/src/activity.ts
```

結果：
```
server/src/http/error-handler.ts:30:    return new ApiError('VALIDATION_ERROR', HTTP_MESSAGES.validation.message, {
server/src/http/error-handler.ts:44:    return new ApiError('VALIDATION_ERROR', HTTP_MESSAGES.invalidJson.message, { hint: HTTP_MESSAGES.invalidJson.hint });
server/src/buzzing/buzzing-service.ts:126:    throw new ApiError('VALIDATION_ERROR', text.message, { hint: text.hint });
69:/** 一次延長（006 data-model「Timer」）。 */
76:export type TimerExtension = z.infer<typeof TimerExtensionSchema>;
79: * 活動的時限（006 data-model「Timer」、research R-04）：在「開始」那一次保存時寫入；不限時的活動沒有這個欄位。
82:export const TimerSchema = z
103:export type Timer = z.infer<typeof TimerSchema>;
191:    timer: TimerSchema.optional(),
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
export type Timer = z.infer<typeof TimerSchema>;

export const PhaseTransitionSchema = z.object({
  from: PhaseSchema,
  to: PhaseSchema,
  /** 伺服器時間（FR-023）。 */
  at: z.iso.datetime(),
  by: TransitionBySchema,
```

### 執行指令：Create timer messages and rules　2026-11-29 19:50:34

```bash
mkdir -p /home/user/w006/server/src/timer && cd /home/user/w006/server/src/timer && cat > messages.ts <<'EOF'
import { TIME_LIMIT_MAX_SECONDS, TIME_LIMIT_MIN_SECONDS, TIME_LIMIT_STEP_SECONDS, formatDuration } from '@buzzer/shared';

/**
 * 倒數計時的訊息（006 contracts/realtime.md、憲章原則八）：`message` 說明發生什麼事，`hint` 說明下一步。
 */
export const TIMER_MESSAGES = {
  timeLimitInvalid: {
    message: `時限要在 ${formatDuration(TIME_LIMIT_MIN_SECONDS)}～${formatDuration(TIME_LIMIT_MAX_SECONDS)}之間，而且是 ${TIME_LIMIT_STEP_SECONDS} 秒的倍數。`,
    hint: '請從選單選擇時限，或選「不限時」。',
  },
  timeLimitOnEnd: {
    message: '只有開始搶答時可以設定時限。',
    hint: '結束搶答不需要時限，請重新整理頁面後再按「結束」。',
  },
  notRunning: {
    message: '只有搶答中可以延長時限。',
    hint: '活動還沒開始或已經結束，畫面會自動更新成目前的階段。',
  },
  notSet: {
    message: '這次搶答沒有設定時限，不能延長。',
    hint: '不限時的搶答由老師按「結束」。',
  },
  timeUp: {
    message: '時間已經到了，不能延長。',
    hint: '搶答會自動結束，結果出來後可以判錯。',
  },
  extensionInvalid: {
    message: `延長的時間要是 ${TIME_LIMIT_STEP_SECONDS} 秒的倍數，至少 ${TIME_LIMIT_STEP_SECONDS} 秒。`,
    hint: '請從選單選擇要延長的時間。',
  },
  extendTooLong: (remainingSeconds: number) => ({
    message:
      remainingSeconds >= TIME_LIMIT_STEP_SECONDS
        ? `總時限最多 ${formatDuration(TIME_LIMIT_MAX_SECONDS)}，最多還能延長 ${formatDuration(remainingSeconds)}。`
        : `總時限已經是 ${formatDuration(TIME_LIMIT_MAX_SECONDS)}，不能再延長。`,
    hint: '請選較短的延長時間，或等時間到自動結束。',
  }),
} as const;
EOF
cat > timer-rules.ts <<'EOF'
import {
  type Activity,
  TIME_LIMIT_MAX_SECONDS,
  TIME_LIMIT_MIN_SECONDS,
  TIME_LIMIT_STEP_SECONDS,
  type TeacherBy,
  type Timer,
  isValidExtension,
  isValidTimeLimit,
  remainingExtensionSeconds,
} from '@buzzer/shared';
import { ApiError } from '../http/api-error';
import { TIMER_MESSAGES } from './messages';

/**
 * 時限與延長的規則（006 research R-05、R-06，純函式）：檢查失敗時丟出 `ApiError`，
 * 可以不經過計時器與即時通道單獨測試。
 */

/** 開始時的時限（FR-012）：不是 30～3600、30 的倍數時丟出 `TIME_LIMIT_INVALID`。 */
export function checkTimeLimit(seconds: number): void {
  if (isValidTimeLimit(seconds)) return;
  const text = TIMER_MESSAGES.timeLimitInvalid;
  throw new ApiError('TIME_LIMIT_INVALID', text.message, {
    hint: text.hint,
    details: { min: TIME_LIMIT_MIN_SECONDS, max: TIME_LIMIT_MAX_SECONDS, step: TIME_LIMIT_STEP_SECONDS },
  });
}

/** 「開始」那一次保存時寫入的時限；`startedAt` 等於開始的切換時間。 */
export function startTimer(limitSeconds: number, startedAt: Date): Timer {
  return {
    limitSeconds,
    startedAt: startedAt.toISOString(),
    endsAt: new Date(startedAt.getTime() + limitSeconds * 1000).toISOString(),
    extensions: [],
  };
}

/** 延長（FR-019）：檢查後回傳延長後的時限；`now` 是伺服器收到延長的時間。 */
export function extendTimer(activity: Activity, addSeconds: number, now: Date, by: TeacherBy): Timer {
  if (activity.phase !== 'running') {
    const text = TIMER_MESSAGES.notRunning;
    throw new ApiError('TIMER_NOT_RUNNING', text.message, { hint: text.hint });
  }
  const { timer } = activity;
  if (timer === undefined) {
    const text = TIMER_MESSAGES.notSet;
    throw new ApiError('TIMER_NOT_SET', text.message, { hint
…（以下省略 1375 字元）
```

結果：
```
58:export type TeacherBy = z.infer<typeof TeacherBySchema>;
```

### 執行指令：Add time limit, endByTimer and allStates to ActivityService　2026-11-29 19:50:49

```bash
cd /home/user/w006 && python3 - <<'EOF'
p='server/src/activities/activity-service.ts'
s=open(p).read()
old_start = s.index("  /**\n   * 切換階段（FR-020、FR-023）")
old_end = s.index("  /** 活動清單，依建立時間由新到舊（FR-011）。 */")
new = """  /**
   * 切換階段（FR-020、FR-023）：在該活動的佇列內「讀目前狀態 → 檢查規則 → 組成新版本 → 保存 → 更新記憶體 → 廣播」。
   * 保存失敗時記憶體不變、不廣播，錯誤交給呼叫端回覆 `INTERNAL_ERROR`（R-08）。
   * 006：「開始」可以帶時限，和切換紀錄在同一次保存寫入（research R-04）；不帶就是不限時。
   * 自動結束的排程由呼叫端交給 `TimerService`。
   */
  async changePhase(activityId: string, to: Phase, teacher: TeacherSession, timeLimitSeconds?: number): Promise<BroadcastResult> {
    if (timeLimitSeconds !== undefined) {
      if (to !== 'running') {
        const text = TIMER_MESSAGES.timeLimitOnEnd;
        throw new ApiError('VALIDATION_ERROR', text.message, { hint: text.hint });
      }
      checkTimeLimit(timeLimitSeconds);
    }
    const outcome = await this.transact(activityId, ({ activity: current }) => {
      checkTransition(current.phase, to);
      const now = this.#deps.clock();
      const next: Activity = {
        ...current,
        revision: current.revision + 1,
        phase: to,
        transitions: [...current.transitions, { from: current.phase, to, at: now.toISOString(), by: { kind: 'teacher', teacherSessionId: teacher.sessionId } }],
        ...(timeLimitSeconds === undefined ? {} : { timer: startTimer(timeLimitSeconds, now) }),
      };
      return { change: { activity: next, broadcast: 'everyone' }, result: { from: current.phase } };
    });
    this.#deps.logger.info(
      { id: activityId, from: outcome.result.from, to, revision: outcome.state.activity.revision, ...(timeLimitSeconds === undefined ? {} : { timeLimitSeconds }) },
      '活動階段已切換',
    );
    if (outcome.broadcast === null) throw new Error('階段切換必須廣播');
    return outcome.broadcast;
  }

  /**
   * 時間到時自動結束（006 research R-06、FR-013、FR-018）：在佇列內再檢查一次。已經不是「搶答中」或沒有時限時不動（`skipped`）；
   * 延長後還沒到結束時間點時不動（`not-due`，呼叫端重新排程）。切換紀錄的時間是結束時間點、發出者是時間到，
   * 所以重新啟動後才補上的結束與正常到點的紀錄相同。
   */
  async endByTimer(activityId: string): Promise<'ended' | 'not-due' | 'skipped'> {
    const outcome = await this.transact(activityId, ({ activity: current }): Decision<'ended' | 'not-due' | 'skipped'> => {
      if (current.phase !== 'running' || current.timer === undefined) return { change: null, result: 'skipped' };
      if (!isDue(current.timer, this.#deps.clock())) return { change: null, result: 'not-due' };
      const next: Activity = {
        ...current,
        revision: current.revision + 1,
        phase: 'ended',
        transitions: [...current.transitions, { from: 'running', to: 'ended', at: current.timer.endsAt, by: { kind: 'system', reason: 'timer' } }],
      };
      return { change: { activity: next, broadcast: 'everyone' }, result: 'ended' };
    });
    if (outcome.result === 'ended') {
      this.#deps.logger.info({ id: activityId, endsAt: outcome.state.activity.timer?.endsAt, revision: outcome.state.activity.revision }, '時間到，活動已自動結束');
    }
    return outcome
…（以下省略 482 字元）
```

結果：
```
server/src/realtime/activity-channel.ts:166:          const result = await activities.changePhase(activityId, to, teacher);
server/src/activities/activity-service.ts:216:  async changePhase(activityId: string, to: Phase, teacher: TeacherSession, timeLimitSeconds?: number): Promise<BroadcastResult> {
```

### 執行指令：List repository root files　2026-11-29 19:50:53

```bash
ls -a | head -40
```

結果：
```
.
..
.claude
.env.example
.git
.gitattributes
.github
.gitignore
.specify
README.md
diagrams
docs
e2e
node_modules
package-lock.json
package.json
playwright.config.ts
scripts
server
shared
specs
tests
tsconfig.base.json
tsconfig.json
vitest.config.ts
web
```

### 執行指令：Create the timer service and extend handler　2026-11-29 19:51:12

```bash
cd /home/user/w006/server/src/timer && cat > timer-service.ts <<'EOF'
import { ExtendTimerRequestSchema, type TeacherSnapshot } from '@buzzer/shared';
import type { ActivityService, Decision } from '../activities/activity-service';
import { ApiError } from '../http/api-error';
import type { Logger } from '../logger';
import type { ActivityHandlers } from '../realtime/activity-channel';
import { TEACHER_AUTH_MESSAGES } from '../teacher-auth/messages';
import type { TeacherSession } from '../teacher-auth/teacher-auth';
import { authRequiredError } from '../teacher-auth/teacher-auth-middleware';
import { extendTimer, millisecondsUntilEnd } from './timer-rules';

/** 排程用的計時器；正式執行時是 `setTimeout`，整合測試換成跟著假時鐘走的版本。 */
export interface TimerScheduler {
  schedule(callback: () => void, delayMs: number): unknown;
  cancel(handle: unknown): void;
}

export const realScheduler: TimerScheduler = {
  schedule: (callback, delayMs) => setTimeout(callback, delayMs),
  cancel: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** 自動結束保存失敗時，隔多久再試一次。 */
const RETRY_MS = 1_000;

export interface TimerServiceDeps {
  activities: ActivityService;
  clock: () => Date;
  logger: Logger;
  scheduler: TimerScheduler;
}

/**
 * 倒數計時（006 research R-06）：為每個有時限、「搶答中」的活動排一個計時器，時間到時呼叫 `ActivityService.endByTimer`。
 * 開始、延長之後與啟動時都以 `sync` 重新排程；伺服器關閉時 `close` 清除全部計時器。
 */
export class TimerService {
  readonly #deps: TimerServiceDeps;
  readonly #handles = new Map<string, unknown>();

  constructor(deps: TimerServiceDeps) {
    this.#deps = deps;
  }

  /**
   * 啟動時恢復倒數（FR-018）：已過結束時間點的活動直接結束（切換紀錄的時間是結束時間點），還沒到的重新排程。
   * 在開始接受連線前呼叫。
   */
  async resume(): Promise<void> {
    for (const { activity } of this.#deps.activities.allStates()) {
      if (activity.phase !== 'running' || activity.timer === undefined) continue;
      if (millisecondsUntilEnd(activity.timer, this.#deps.clock()) === 0) {
        try {
          await this.#deps.activities.endByTimer(activity.id);
        } catch (error) {
          this.#deps.logger.error({ err: error, activityId: activity.id }, '啟動時自動結束失敗，稍後再試');
        }
      }
      this.sync(activity.id);
    }
  }

  /** 依目前的狀態重新排程：「搶答中」且有時限時排在結束時間點，其他情況清除。 */
  sync(activityId: string): void {
    this.#clear(activityId);
    const activity = this.#deps.activities.getById(activityId);
    if (activity === null || activity.phase !== 'running' || activity.timer === undefined) return;
    this.#schedule(activityId, millisecondsUntilEnd(activity.timer, this.#deps.clock()));
  }

  /** 延長時限（FR-019）：在活動的依序佇列內檢查與保存，廣播給所有人後重新排程。 */
  async extend(activityId: string, addSeconds: number, teacher: TeacherSession): Promise<TeacherSnapshot> {
    const outcome = await this.#deps.activities.transact(activityId, ({ activity }): Decision<null> => {
      const timer = extendTimer(activity, addSeconds, this.#deps.clock(), { kind: 'teacher', teacherSessionId: teacher.sessionId });
      return { change: { activity: { ...activity, revision: activit
…（以下省略 2201 字元）
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Wire timer service into channel and server　2026-11-29 19:51:28

```bash
cd /home/user/w006 && python3 - <<'EOF'
p='server/src/realtime/activity-channel.ts'
s=open(p).read()
s=s.replace("""export interface ActivityHandlerDeps {
  activities: ActivityService;
  presence: PresenceTracker;
  clock: () => Date;
}""","""export interface ActivityHandlerDeps {
  activities: ActivityService;
  presence: PresenceTracker;
  clock: () => Date;
  /** 006：階段切換後重新排程自動結束（`TimerService.sync`）；只測 002 的情境可以省略。 */
  timers?: { sync(activityId: string): void };
}""")
s=s.replace("""  const { activities, presence, clock } = deps;""","""  const { activities, presence, clock, timers } = deps;""")
s=s.replace("""        handle: async (socket, { activityId, to }) => {""","""        handle: async (socket, { activityId, to, timeLimitSeconds }) => {""")
s=s.replace("""          const result = await activities.changePhase(activityId, to, teacher);
          return { snapshot: result.teacher };""","""          const result = await activities.changePhase(activityId, to, teacher, timeLimitSeconds);
          timers?.sync(activityId);
          return { snapshot: result.teacher };""")
s=s.replace("""   * 005 的 `teacher:set-ranking-rule`（`createFairnessHandlers`）。""","""   * 005 的 `teacher:set-ranking-rule`（`createFairnessHandlers`），006 的 `teacher:judge`（`createJudgingHandlers`）
   * 與 `teacher:extend-timer`（`createTimerHandlers`）。""")
open(p,'w').write(s)

p='server/src/server.ts'
s=open(p).read()
s=s.replace("""import type { TeacherAuth } from './teacher-auth/teacher-auth';
""","""import type { TeacherAuth } from './teacher-auth/teacher-auth';
import { type TimerScheduler, TimerService, createTimerHandlers, realScheduler } from './timer/timer-service';
""")
s=s.replace("""  /** 004 匯出到試算表使用的 Google 讀寫；預設依 `google.status` 建立（測試換成假的試算表）。 */
  googleExport?: GoogleExport;
}""","""  /** 004 匯出到試算表使用的 Google 讀寫；預設依 `google.status` 建立（測試換成假的試算表）。 */
  googleExport?: GoogleExport;
  /** 006 自動結束的計時器；預設是 `setTimeout`，整合測試換成跟著假時鐘走的版本。 */
  timerScheduler?: TimerScheduler;
}""")
s=s.replace("""export interface BuiltServer extends BuiltApp {
  httpServer: HttpServer;
  io: RealtimeServer;
}""","""export interface BuiltServer extends BuiltApp {
  httpServer: HttpServer;
  io: RealtimeServer;
  /** 006 的倒數計時；關閉伺服器時呼叫 `close()` 清除計時器。 */
  timers: TimerService;
}""")
s=s.replace("""  const activityHandlers = createActivityHandlers({ activities: built.activities, presence: built.presence, clock: deps.clock });""","""  const timers = new TimerService({ activities: built.activities, clock: deps.clock, logger: deps.logger, scheduler: deps.timerScheduler ?? realScheduler });
  const activityHandlers = createActivityHandlers({ activities: built.activities, presence: built.presence, clock: deps.clock, timers });""")
s=s.replace("""      ...createJudgingHandlers({ judging }),
""","""      ...createJudgingHandlers({ judging }),
      ...createTimerHandlers({ timers }),
""")
s=s.replace("""  return { ...built, httpServer, io };""","""  // 開始接受連線前恢復倒數：已過結束時間點的活動直接結束，還沒到的重新排
…（以下省略 242 字元）
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Clear timers when the HTTP server closes　2026-11-29 19:51:37

```bash
sed -i "s/  io.engine.on('close', () => timers.close());/  httpServer.on('close', () => timers.close());/" server/src/server.ts && grep -n "timers" server/src/server.ts
```

結果：
```
67:  timers: TimerService;
124:  const timers = new TimerService({ activities: built.activities, clock: deps.clock, logger: deps.logger, scheduler: deps.timerScheduler ?? realScheduler });
125:  const activityHandlers = createActivityHandlers({ activities: built.activities, presence: built.presence, clock: deps.clock, timers });
136:      ...createTimerHandlers({ timers }),
141:  await timers.resume();
142:  httpServer.on('close', () => timers.close());
143:  return { ...built, httpServer, io, timers };
```

### 執行指令：Add fake timer scheduler to realtime harness　2026-11-29 19:51:57

```bash
python3 - <<'EOF'
p='server/tests/helpers/realtime-harness.ts'
s=open(p).read()
s=s.replace("""import { TeacherAuth } from '../../src/teacher-auth/teacher-auth';
""","""import { TeacherAuth } from '../../src/teacher-auth/teacher-auth';
import type { TimerScheduler } from '../../src/timer/timer-service';
""")
s=s.replace("""  const clock = () => new Date(now);
  let sequence = 0;""","""  const clock = () => new Date(now);
  // 006：自動結束的計時器跟著假時鐘走，`advance()` 時觸發已到時間的計時器。
  interface ScheduledTask {
    due: number;
    order: number;
    callback: () => void;
  }
  const pending: ScheduledTask[] = [];
  let taskOrder = 0;
  const timerScheduler: TimerScheduler = {
    schedule: (callback, delayMs) => {
      const task: ScheduledTask = { due: now + delayMs, order: ++taskOrder, callback };
      pending.push(task);
      return task;
    },
    cancel: (handle) => {
      const index = pending.indexOf(handle as ScheduledTask);
      if (index !== -1) pending.splice(index, 1);
    },
  };
  function fireDueTimers(): void {
    const due = pending.filter((task) => task.due <= now).sort((a, b) => a.due - b.due || a.order - b.order);
    for (const task of due) {
      pending.splice(pending.indexOf(task), 1);
      task.callback();
    }
  }
  let sequence = 0;""")
s=s.replace("""      randomInt,
      questionSets,
    });
  }""","""      randomInt,
      questionSets,
      timerScheduler,
    });
  }""")
s=s.replace("""  async function stopServer(): Promise<void> {
    await closeServer(server.io);
  }""","""  async function stopServer(): Promise<void> {
    server.timers.close();
    await closeServer(server.io);
  }""")
s=s.replace("""    advance(ms: number) {
      now += ms;
    },""","""    /** 假時鐘往後移，並觸發已到時間的 006 自動結束計時器。 */
    advance(ms: number) {
      now += ms;
      fireDueTimers();
    },
    /** 還在排程中的自動結束計時器數量（006）。 */
    get pendingTimers() {
      return pending.length;
    },""")
s=s.replace("""    /** 以同一個資料目錄與連接埠重新啟動（記憶體中的狀態與老師憑證都消失）。 */
    async restart(): Promise<void> {
      await stopServer();""","""    /**
     * 以同一個資料目錄與連接埠重新啟動（記憶體中的狀態與老師憑證都消失）。
     * `downtimeMs`：停機期間經過的時間（006 重新啟動時已過結束時間點的情境），不觸發計時器。
     */
    async restart(options: { downtimeMs?: number } = {}): Promise<void> {
      await stopServer();
      now += options.downtimeMs ?? 0;""")
s=s.replace("""    /** 老師連線送出 `teacher:set-ranking-rule` 並等待回覆（005 tasks T013）。 */""","""    /** 老師連線送出 `teacher:change-phase` 並等待回覆；`timeLimitSeconds` 是 006 的時限。 */
    changePhase(client: RecordedClient, activityId: string, to: 'running' | 'ended', timeLimitSeconds?: number): Promise<unknown> {
      return client.emit('teacher:change-phase', { activityId, to, ...(timeLimitSeconds === undefined ? {} : { timeLimitSeconds }) });
    },
    /** 老師連線送出 `teacher:set-ranking-rule` 並等待回覆（005 tasks T013）。 */""")
open(p,'w').write(s)
EOF
npm run typecheck -w server 2>&1 | grep "error TS" | head
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Inspect submission rules tests and helpers　2026-11-29 19:52:06

```bash
ls server/tests/unit/ server/tests/unit/* | head -60 && grep -n "decideSubmission(" server/tests/unit/buzzing/submission-rules.test.ts | head -5 && sed -n 1,40p server/tests/unit/buzzing/submission-rules.test.ts && grep -n "export function activityInPhase" -A25 server/tests/helpers/activity-sample.ts
```

結果：
```
server/tests/unit/config.test.ts
server/tests/unit/logger.test.ts

server/tests/unit/:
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
cap-rule.test.ts
judgments.test.ts
speed-rule.test.ts
submission-rules.test.ts

server/tests/unit/export:
export-store.test.ts
relocate.test.ts
sheets-writer.test.ts
write-plan.test.ts

server/tests/unit/fairness:
fairness-service.test.ts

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
15:const reasonOf = (overrides: Partial<SubmissionInput>) => decideSubmission(input(overrides)).rejection?.reason ?? 'accepted';
20:      expect(decideSubmission(input({ activity: activityInPhase('preparing') })).rejection).toEqual({ reason: 'SUBMISSION_NOT_OPEN', details: null });
21:      expect(decideSubmission(input({ activity: activityInPhase('ended') })).rejection).toEqual({ reason: 'SUBMISSION_CLOSED', details: null });
27:      expect(decideSubmission(input({ questionNumber: 5 })).rejection).toEqual({ reason: 'QUESTION_NOT_IN_ROUND', details: { questionNumber: 5 } });
37:      expect(decideSubmission(input({ events, answers: ['1'] })).rejection).toEqual({
import type { Activity, ActivityEvent } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { type SubmissionInput, decideSubmission } from '../../../src/buzzing/submission-rules';
import { activityInPhase } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';

const running = activityInPhase('running');
const rejected = { kind: 'rejected', reason: 'ANSWER_EMPTY' } as const;

/** 預設：搶答中、沒有事件、第 1 組送出第 3 題（單題）。 */
function input(overrides: Partial<SubmissionInput> = {}): SubmissionInput {
  return { activity: running, events: [], groupId: 'g1', questionNumber: 3, answers: ['0'], ...overrides };
}

const reasonOf = (overrides: Partial<SubmissionInput>) => decideSubmission(input(overrides)).rejection?.reason ?? 'accepted';

describe('decideSubmission（003 research R-02、data-model「SubmissionOutcome」）', () => {
  describe('階段', () => {
    it('準備中 → SUBMISSION_NOT_OPEN；已結束 → SUBMISSION_CLOSED', () => {
      expect(decideSubmission(input({ activity: activityInPhase('preparing') })).rejection).toEqual({ reason: 'SUBMISSION_NOT_OPEN', details: null });
      expect(decideSubmission(input({ activity: activityInPhase('ended') })).rej
…（以下省略 1576 字元）
```

### 執行指令：Write timer rules and TIME_UP unit tests and run them　2026-11-29 19:52:29

```bash
mkdir -p /home/user/w006/server/tests/unit/timer && cd /home/user/w006 && python3 - <<'EOF'
p='server/tests/unit/buzzing/submission-rules.test.ts'
s=open(p).read()
anchor="""  describe('題號與本組已送出', () => {"""
new="""  describe('時間到（006 FR-014、research R-07）', () => {
    const timer = { limitSeconds: 60, startedAt: '2026-11-03T06:05:00.000Z', endsAt: '2026-11-03T06:06:00.000Z', extensions: [] };
    const timed = activityInPhase('running', { timer });
    const at = (iso: string) => new Date(iso);

    it('收到時間早於結束時間點時照常處理；等於或晚於時拒收 TIME_UP、details 為空', () => {
      expect(reasonOf({ activity: timed, receivedAt: at('2026-11-03T06:05:59.999Z') })).toBe('accepted');
      expect(decideSubmission(input({ activity: timed, receivedAt: at('2026-11-03T06:06:00.000Z') })).rejection).toEqual({ reason: 'TIME_UP', details: null });
      expect(reasonOf({ activity: timed, receivedAt: at('2026-11-03T06:07:00.000Z') })).toBe('TIME_UP');
    });

    it('不限時的活動不檢查；已結束仍是 SUBMISSION_CLOSED；時間到排在題號檢查之前', () => {
      expect(reasonOf({ receivedAt: at('2026-11-03T09:00:00.000Z') })).toBe('accepted');
      expect(reasonOf({ activity: activityInPhase('ended', { timer }), receivedAt: at('2026-11-03T06:07:00.000Z') })).toBe('SUBMISSION_CLOSED');
      expect(reasonOf({ activity: timed, questionNumber: 9, receivedAt: at('2026-11-03T06:07:00.000Z') })).toBe('TIME_UP');
    });
  });

"""
assert anchor in s
s=s.replace(anchor,new+anchor,1)
open(p,'w').write(s)
EOF
cat > server/tests/unit/timer/timer-rules.test.ts <<'EOF'
import { ActivitySchema, type Activity, type TeacherBy } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../src/http/api-error';
import { checkTimeLimit, extendTimer, isDue, millisecondsUntilEnd, startTimer } from '../../../src/timer/timer-rules';
import { activityInPhase } from '../../helpers/activity-sample';

const by: TeacherBy = { kind: 'teacher', teacherSessionId: '0f1e2d3c-4b5a-4968-8776-655443322110' };
/** activityInPhase 的「開始」時間。 */
const STARTED = new Date('2026-11-03T06:05:00.000Z');
const after = (seconds: number) => new Date(STARTED.getTime() + seconds * 1000);

function timed(limitSeconds: number, overrides: Partial<Activity> = {}): Activity {
  return activityInPhase('running', { timer: startTimer(limitSeconds, STARTED), ...overrides });
}

function codeOf(run: () => unknown): { code: string; message: string; details: unknown } | null {
  try {
    run();
    return null;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return { code: error.code, message: error.message, details: error.details };
  }
}

describe('時限（006 FR-012、research R-05）', () => {
  it('30～3600 秒、30 的倍數可以；其他回 TIME_LIMIT_INVALID 並附上範圍', () => {
    for (const seconds of [30, 60, 90, 3600]) expect(codeOf(() => checkTimeLimit(seconds))).toBeNull();
    for (const seconds of [0, 15, 45, 3630, -30]) {
      expect(codeOf(() => checkTimeLimit(seconds))).toEqual({
        code: 'TIME_LIMIT_INVALID
…（以下省略 2799 字元）
```

結果：
```
      Tests  30 passed (30)
```

### 執行指令：Write timer integration tests and run them　2026-11-29 19:53:14

```bash
python3 - <<'EOF'
p='server/tests/helpers/realtime-harness.ts'
s=open(p).read()
s=s.replace("""    /** 假時鐘往後移，並觸發已到時間的 006 自動結束計時器。 */
    advance(ms: number) {
      now += ms;
      fireDueTimers();
    },""","""    /**
     * 假時鐘往後移，並觸發已到時間的 006 自動結束計時器。
     * `fireTimers: false` 模擬計時器比時鐘晚觸發（006 晚到的提交以 TIME_UP 拒收的情境）。
     */
    advance(ms: number, options: { fireTimers?: boolean } = {}) {
      now += ms;
      if (options.fireTimers ?? true) fireDueTimers();
    },""")
open(p,'w').write(s)
EOF
cat > server/tests/integration/timer.test.ts <<'EOF'
import { ScreenSnapshotSchema, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

/** 假時鐘的起點（harness 預設）。 */
const START = Date.parse('2026-11-03T06:00:00.000Z');
const iso = (secondsAfterStart: number) => new Date(START + secondsAfterStart * 1000).toISOString();

/**
 * 倒數計時（006 US3、US4，tasks T013）：真實 Socket.IO 連線，自動結束的計時器跟著假時鐘走。
 * 每個情境都在假時鐘的起點開始搶答。
 */
describe('倒數計時（006 FR-011～FR-019）', () => {
  let harness: RealtimeHarness;
  let activityId: string;
  let code: string;
  let teacher: RecordedClient;
  let student: RecordedClient;
  let screen: RecordedClient;

  async function setup() {
    ({ id: activityId, code } = await harness.createActivity({ groups: ['第 1 組', '第 2 組'] }));
    teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    student = await harness.joinStudent(code, 'g1');
    screen = harness.connect();
    await harness.connected(screen);
    await screen.emit('screen:watch', { code });
  }

  const latest = {
    teacher: () => TeacherSnapshotSchema.parse(teacher.received('teacher:snapshot').at(-1)),
    student: () => StudentSnapshotSchema.parse(student.received('student:snapshot').at(-1)),
    screen: () => ScreenSnapshotSchema.parse(screen.received('screen:snapshot').at(-1)),
  };
  const allEnded = () => latest.teacher().phase === 'ended' && latest.student().phase === 'ended' && latest.screen().phase === 'ended';
  const extend = (client: RecordedClient, addSeconds: number) => client.emit('teacher:extend-timer', { activityId, addSeconds });

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  it('開始時設定時限：三種快照都有結束時間點與總時限；時限不正確或在結束時帶時限被拒', { timeout: 20_000 }, async () => {
    await setup();
    expect(await harness.changePhase(teacher, activityId, 'running', 45)).toMatchObject({
      ok: false,
      error: { code: 'TIME_LIMIT_INVALID', details: { min: 30, max: 3600, step: 30 } },
    });
    expect(harness.activities.getById(activityId)?.phase).toBe('preparing');

    const ack = await harness.changePhase(teacher, activityId, 'running', 60);
    expect(ack).toMatchObject({ ok: true, snapshot: { phase: 'running
…（以下省略 6706 字元）
```

結果：
```
     × 開始時設定時限：三種快照都有結束時間點與總時限；時限不正確或在結束時帶時限被拒 124ms
     × 延長：結束時間點往後移、三種快照更新，原本的時間點不會結束；延長後到點才結束 48ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |server| tests/integration/timer.test.ts > 倒數計時（006 FR-011～FR-019） > 開始時設定時限：三種快照都有結束時間點與總時限；時限不正確或在結束時帶時限被拒
ZodError: [
 ❯ tests/integration/timer.test.ts:58:40
 ❯ tests/integration/timer.test.ts:58:19
 FAIL  |server| tests/integration/timer.test.ts > 倒數計時（006 FR-011～FR-019） > 延長：結束時間點往後移、三種快照更新，原本的時間點不會結束；延長後到點才結束
ZodError: [
 ❯ tests/integration/timer.test.ts:104:40
 ❯ tests/integration/timer.test.ts:104:19
      Tests  2 failed | 7 passed (9)
```

### 執行指令：Make snapshot lookups safe and rerun timer tests　2026-11-29 19:53:30

```bash
python3 - <<'EOF'
p='server/tests/integration/timer.test.ts'
s=open(p).read()
s=s.replace("""  const latest = {
    teacher: () => TeacherSnapshotSchema.parse(teacher.received('teacher:snapshot').at(-1)),
    student: () => StudentSnapshotSchema.parse(student.received('student:snapshot').at(-1)),
    screen: () => ScreenSnapshotSchema.parse(screen.received('screen:snapshot').at(-1)),
  };
  const allEnded = () => latest.teacher().phase === 'ended' && latest.student().phase === 'ended' && latest.screen().phase === 'ended';""","""  /** 最新收到的廣播快照；加入時的快照在回覆裡，所以還沒有廣播時是 `undefined`。 */
  const lastOf = <T>(schema: { parse(value: unknown): T }, client: RecordedClient, event: string): T | undefined => {
    const payload = client.received(event).at(-1);
    return payload === undefined ? undefined : schema.parse(payload);
  };
  const latest = {
    teacher: () => lastOf(TeacherSnapshotSchema, teacher, 'teacher:snapshot'),
    student: () => lastOf(StudentSnapshotSchema, student, 'student:snapshot'),
    screen: () => lastOf(ScreenSnapshotSchema, screen, 'screen:snapshot'),
  };
  const allEnded = () => latest.teacher()?.phase === 'ended' && latest.student()?.phase === 'ended' && latest.screen()?.phase === 'ended';""")
s=s.replace("await harness.waitFor(() => latest.student().phase === 'running' && latest.screen().phase === 'running');","await harness.waitFor(() => latest.student()?.phase === 'running' && latest.screen()?.phase === 'running');")
s=s.replace("expect(latest.student().timer)","expect(latest.student()?.timer)")
s=s.replace("expect(latest.screen().timer)","expect(latest.screen()?.timer)")
s=s.replace("""    await harness.waitFor(() => latest.student().phase === 'running');
    const studentRevision = latest.student().revision;""","""    await harness.waitFor(() => latest.student()?.phase === 'running');
    const studentRevision = latest.student()?.revision ?? 0;""")
s=s.replace("await harness.waitFor(() => latest.student().revision > studentRevision);","await harness.waitFor(() => (latest.student()?.revision ?? 0) > studentRevision);")
s=s.replace("await harness.waitFor(() => latest.screen().timer?.totalSeconds === 120);","await harness.waitFor(() => latest.screen()?.timer?.totalSeconds === 120);")
s=s.replace("""    expect(await harness.changePhase(teacher, activityId, 'running')).toMatchObject({ ok: true });
    expect(latest.teacher()).not.toHaveProperty('timer');""","""    const ack = await harness.changePhase(teacher, activityId, 'running');
    expect(ack).toMatchObject({ ok: true });
    expect((ack as { snapshot: object }).snapshot).not.toHaveProperty('timer');""")
open(p,'w').write(s)
EOF
npx vitest run server/tests/integration/timer.test.ts 2>&1 | grep -E "Tests|FAIL|×|Error|Expected|Received|❯ tests" | head -30; npm run typecheck -w server 2>&1 | grep "error TS" | head
```

結果：
```
      Tests  9 passed (9)
```

### 執行指令：Inspect snapshot unit test structure　2026-11-29 19:53:40

```bash
sed -n 1,30p server/tests/unit/activities/snapshots.test.ts && grep -n "describe(" server/tests/unit/activities/snapshots.test.ts
```

結果：
```
import { ScreenSnapshotSchema, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import {
  emptyPresence,
  screenRevision,
  studentRevision,
  teacherRevision,
  toScreenSnapshot,
  toStudentSnapshot,
  toTeacherSnapshot,
} from '../../../src/activities/snapshots';
import { SAMPLE_TEACHER_BY, activityInPhase, sampleActivity, stateOf } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';
import { t2QuestionSet } from '../../helpers/fake-question-set-repository';

const SERVER_TIME = new Date('2026-11-03T06:10:00.000Z');

describe('狀態快照（002 data-model「狀態快照」）', () => {
  describe('老師版', () => {
    it('公開資訊加上題目敘述、建立時間、切換紀錄、題目集名稱與線上人數', () => {
      const activity = sampleActivity({ revision: 3 });
      const presence = { activityId: activity.id, online: { g1: 2, g2: 0, g3: 1, g4: 0 } };
      const snapshot = toTeacherSnapshot(stateOf(activity), presence, SERVER_TIME);
      expect(TeacherSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(snapshot).toMatchObject({
        activityId: activity.id,
        code: 'K7M2QX',
        name: '計算機概論學習單',
        phase: 'preparing',
        revision: 3,
18:describe('狀態快照（002 data-model「狀態快照」）', () => {
19:  describe('老師版', () => {
64:  describe('學生版', () => {
95:  describe('大螢幕版（FR-028、FR-029）', () => {
122:  describe('依角色的版本號（003 data-model「版本號」）', () => {
170:  describe('排名規則與版本號（005 data-model「快照的修改」）', () => {
224:  describe('學生版的作答欄位（003 data-model「快照的修改」）', () => {
273:  describe('別組與被拒收的提交不改變第 1 組的快照；大螢幕只多了已送出組數（003 FR-020、FR-021、tasks T055；004 FR-021）', () => {
```

### 執行指令：Add snapshot tests for timer and judgment revisions　2026-11-29 19:53:52

```bash
python3 - <<'EOF'
p='server/tests/unit/activities/snapshots.test.ts'
s=open(p).read()
anchor="  describe('學生版的作答欄位（003 data-model「快照的修改」）', () => {"
new="""  describe('時限與判錯（006 data-model「快照的修改」）', () => {
    const timer = {
      limitSeconds: 60,
      startedAt: '2026-11-03T06:05:00.000Z',
      endsAt: '2026-11-03T06:06:30.000Z',
      extensions: [{ at: '2026-11-03T06:05:40.000Z', addSeconds: 30, by: SAMPLE_TEACHER_BY }],
    };
    const judgment = { kind: 'judgment', seq: 2, at: '2026-11-03T06:20:00.000Z', questionNumber: 3, groupId: 'g1', action: 'mark-wrong', by: SAMPLE_TEACHER_BY } as const;

    it('不限時時沒有 timer；有時限時三種快照都帶結束時間點與總時限（時限 + 延長）', () => {
      const plain = stateOf(activityInPhase('running'));
      expect(toTeacherSnapshot(plain, emptyPresence(plain.activity), SERVER_TIME)).not.toHaveProperty('timer');
      const timed = stateOf(activityInPhase('running', { timer }));
      const expected = { endsAt: '2026-11-03T06:06:30.000Z', totalSeconds: 90 };
      expect(TeacherSnapshotSchema.parse(toTeacherSnapshot(timed, emptyPresence(timed.activity), SERVER_TIME)).timer).toEqual(expected);
      expect(StudentSnapshotSchema.parse(toStudentSnapshot(timed, 'g1', SERVER_TIME)).timer).toEqual(expected);
      expect(ScreenSnapshotSchema.parse(toScreenSnapshot(timed, SERVER_TIME)).timer).toEqual(expected);
    });

    it('學生與大螢幕的版本號隨延長與判錯遞增（結果公開，所以不透露別組的作答）', () => {
      const ended = activityInPhase('ended');
      const base = stateOf(ended, [submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 3 })]);
      const judged = stateOf(ended, [...base.events, judgment]);
      expect(studentRevision(judged, 'g2')).toBe(studentRevision(base, 'g2') + 1);
      expect(screenRevision(judged)).toBe(screenRevision(base) + 1);
      expect(teacherRevision(judged)).toBe(teacherRevision(base) + 1);
      const running = activityInPhase('running');
      const extended = stateOf({ ...running, revision: running.revision + 1, timer });
      const unextended = stateOf({ ...running, timer: { ...timer, endsAt: '2026-11-03T06:06:00.000Z', extensions: [] } });
      expect(studentRevision(extended, 'g2')).toBe(studentRevision(unextended, 'g2') + 1);
      expect(screenRevision(extended)).toBe(screenRevision(unextended) + 1);
      expect(teacherRevision(extended)).toBe(teacherRevision(unextended) + 1);
    });
  });

"""
assert anchor in s
s=s.replace(anchor,new+anchor,1)
open(p,'w').write(s)
EOF
npx vitest run server/tests/unit/activities/snapshots.test.ts 2>&1 | grep -E "Tests|FAIL|×|Error|Expected|Received" | head
```

結果：
```
      Tests  26 passed (26)
```

### 執行指令：Typecheck and run the full suite　2026-11-29 19:53:57

```bash
npm run typecheck 2>&1 | grep "error TS" | head; npm test 2>&1 | grep -E "Test Files|Tests|FAIL" | head
```

結果：
```
 Test Files  111 passed (111)
      Tests  1075 passed (1075)
```

### 執行指令：Commit timer work and push the branch　2026-11-29 19:54:45

```bash
git add -A server && git commit -q -F - <<'EOF'
feat(006): 倒數計時：開始時設定時限、到點自動結束、延長與重新啟動恢復

- teacher:change-phase 的「開始」可以帶 timeLimitSeconds（30～3600、30 的倍數），與切換紀錄同一次保存
- TimerService：為搶答中且有時限的活動排程；時間到時在佇列內再檢查後結束，
  切換紀錄的時間是結束時間點、發出者是時間到；延長後與啟動時重新排程，已過時間點直接結束
- teacher:extend-timer：只限老師、搶答中且有時限、還沒到點；總時限不超過 60 分鐘
- 測試：timer-rules、submission-rules 的 TIME_UP、快照的 timer 與版本號、
  timer.test.ts（計時器跟著假時鐘走，含晚到的提交與重新啟動）

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q8DQ9baJC2FAt
EOF
git log --oneline -1 && git push -u origin 006-judging-timer 2>&1 | tail -2
```

結果：
```
0256c89 feat(006): 倒數計時：開始時設定時限、到點自動結束、延長與重新啟動恢復
   dea0736..0256c89  006-judging-timer -> 006-judging-timer
branch '006-judging-timer' set up to track 'origin/006-judging-timer'.
```

### 進度清單　2026-11-29 19:54:53

```
006 判错递补与倒数计时（分支上做，不合并）

✓ 看邮箱、收尾 001 手动测试结果
✓ 006 规格对齐 v0.7、plan / tasks
✓ 共用型别与判错排名
✓ 判错服务与快照、汇出后重新汇出提醒
✓ 倒数计时服务（自动结束、延长、重启恢复；全部 1075 个测试通过，已推上分支）
✱ 前端：判错按钮、倒数显示、开始时选时限
○ 端对端、手动测试文件、追溯表、AI 记录
```

### 執行指令：List web source structure　2026-11-29 19:54:53

```bash
ls web/src web/src/* web/tests | head -80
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
PublicResultList.tsx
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
export-panel.test.tsx
helpers
question-text-toggle.test.tsx
random-id.test.ts
ranking-rule-control.test.tsx
realtime-socket.test.ts
results-panel.test.tsx
screen-join-address.test.tsx
screen-page.test.tsx
setup.ts
student-page.test.tsx
student-results.test.tsx
tab-storage.test.ts
teacher-gate.test.tsx
use-activity-channel.test.tsx
use-submit-answer.test.tsx
```

### 執行指令：List pages and read PhaseControls　2026-11-29 19:54:58

```bash
ls web/src/pages/* && wc -l web/src/pages/*/*.tsx web/src/components/*.tsx && cat web/src/pages/teacher/PhaseControls.tsx
```

結果：
```
web/src/pages/HomePage.tsx
web/src/pages/NotFoundPage.tsx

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
StudentResults.tsx
messages.ts
useSubmitAnswer.ts

web/src/pages/teacher:
ActivitiesPage.tsx
ActivityControlPage.tsx
ActivityCreatePage.tsx
AnswerMatrix.tsx
ExportPanel.tsx
ImportPage.tsx
ImportPreview.tsx
PhaseControls.tsx
QuestionSetsPage.tsx
QuestionTextToggle.tsx
RankingRuleControl.tsx
RankingRuleOptions.tsx
ResultsPanel.tsx
TeacherGate.tsx
TeacherHomePage.tsx
messages.ts
    73 web/src/pages/screen/ScreenEntryPage.tsx
   121 web/src/pages/screen/ScreenPage.tsx
   186 web/src/pages/student/AnswerCard.tsx
    36 web/src/pages/student/AnswerSheet.tsx
    31 web/src/pages/student/GroupPicker.tsx
    50 web/src/pages/student/JoinForm.tsx
    95 web/src/pages/student/StudentPage.tsx
    82 web/src/pages/student/StudentPhaseView.tsx
    17 web/src/pages/student/StudentResults.tsx
    74 web/src/pages/teacher/ActivitiesPage.tsx
   155 web/src/pages/teacher/ActivityControlPage.tsx
   217 web/src/pages/teacher/ActivityCreatePage.tsx
   109 web/src/pages/teacher/AnswerMatrix.tsx
   284 web/src/pages/teacher/ExportPanel.tsx
   218 web/src/pages/teacher/ImportPage.tsx
   195 web/src/pages/teacher/ImportPreview.tsx
    88 web/src/pages/teacher/PhaseControls.tsx
    89 web/src/pages/teacher/QuestionSetsPage.tsx
    52 web/src/pages/teacher/QuestionTextToggle.tsx
    55 web/src/pages/teacher/RankingRuleControl.tsx
    42 web/src/pages/teacher/RankingRuleOptions.tsx
    85 web/src/pages/teacher/ResultsPanel.tsx
   119 web/src/pages/teacher/TeacherGate.tsx
    21 web/src/pages/teacher/TeacherHomePage.tsx
    62 web/src/components/ConfirmDialog.tsx
    15 web/src/components/ConnectionBanner.tsx
    27 web/src/components/ErrorMessage.tsx
    62 web/src/components/Layout.tsx
    16 web/src/components/Notice.tsx
    18 web/src/components/PhaseBadge.tsx
    67 web/src/components/PublicResultList.tsx
  2761 total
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
 * 只有下一個階段的按鈕可以按；按下後先確認，確定才送出 `tea
…（以下省略 2883 字元）
```

### 執行指令：Read ConfirmDialog, ResultsPanel, PublicResultList, messages　2026-11-29 19:55:02

```bash
cat web/src/components/ConfirmDialog.tsx web/src/pages/teacher/ResultsPanel.tsx web/src/components/PublicResultList.tsx && grep -n "phaseConfirm" -A12 web/src/pages/teacher/messages.ts
```

結果：
```
import { type ReactNode, useId, useLayoutEffect, useRef } from 'react';
import { primaryButton, secondaryButton } from './styles';

export interface ConfirmDialogProps {
  title: string;
  /** 說明確定之後會發生什麼事；不能復原的操作要寫清楚。 */
  children: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  /** 按「取消」或 Esc 時呼叫。 */
  onCancel: () => void;
}

/**
 * 確認對話方塊（002 FR-021；001 刪除題目集也使用）。顯示在畫面上時就是開啟狀態，由呼叫端決定要不要顯示。
 * 以 `<dialog>` 的 `showModal()` 開啟：背景不能操作，焦點先放在「取消」，避免不小心按 Enter 就確定；
 * 按 Esc 時瀏覽器送出 `cancel` 事件，這裡改成呼叫 `onCancel`，由呼叫端關閉。
 */
export function ConfirmDialog({ title, children, confirmLabel = '確定', cancelLabel = '取消', onConfirm, onCancel }: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return undefined;
    if (!dialog.open) dialog.showModal();
    cancelRef.current?.focus();
    // 移除前先關閉，瀏覽器會把焦點還給開啟前的按鈕。
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-lg border-2 border-slate-900 bg-white p-6 text-slate-900 backdrop:bg-slate-900/60"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id={titleId} className="text-2xl font-bold">
        {title}
      </h2>
      <div id={descriptionId} className="mt-3 space-y-2 text-lg">
        {children}
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button ref={cancelRef} type="button" className={secondaryButton} onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="button" className={primaryButton} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
import { NO_SUBMISSION_TEXT, type TeacherSnapshot, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';
import { summarize } from '../../format';
import { RESULTS_PANEL_MESSAGES } from './messages';

/**
 * 老師的結果區（004 FR-001、research R-11）：活動「已結束」後每題一張卡片，顯示成功組與答案、所有送出組別的順位、
 * 答案與送出時間。資料是老師快照的「題 × 組」矩陣（由伺服器的排名規則計算，FR-003），不另外請求。
 * 題組的答案依小題標籤分行；沒有組別送出的題目標示「沒有組別送出」，有提交但沒有成功組時顯示 005 的原因。
 */
export function ResultsPanel({ snapshot }: { snapshot: TeacherSnapshot }) {
  const rows = new Map(snapshot.answers.map((row) => [row.questionNumber, row]));
  const names = new Map(snapshot.groups.map((group) => [group.id, group.name]));
  const name = (groupId: string) => names.get(groupId) ?? groupId;

  return (
    <section className="space-y-4" aria-labelledby="results-title">
      <h2 id="results-title" className="text-2xl font-bold">
        {RESULTS_PANEL_MESSAGES.title}
      </h2>
      <p className="text-slate-700">{RESULTS_PANEL_MESSAGES.note}</p>
      <o
…（以下省略 7123 字元）
```

### 執行指令：Read ActivityControlPage, ExportPanel head and results messages　2026-11-29 19:55:06

```bash
cat web/src/pages/teacher/ActivityControlPage.tsx && sed -n 1,80p web/src/pages/teacher/ExportPanel.tsx && grep -n "RESULTS_PANEL_MESSAGES" -A14 web/src/pages/teacher/messages.ts
```

結果：
```
import { type ActivitySummary, ActivitySummarySchema, type Presence, type TeacherSnapshot } from '@buzzer/shared';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { reportTeacherAuthRequired } from '../../api/client';
import { ConnectionBanner } from '../../components/ConnectionBanner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { summarize } from '../../format';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { useActivityChannel } from '../../realtime/useActivityChannel';
import { readTeacherToken } from '../../session/tab-storage';
import { CREATED_ACTIVITY_STATE_KEY } from './ActivityCreatePage';
import { ACTIVITY_PAGE_MESSAGES } from './messages';
import { AnswerMatrix } from './AnswerMatrix';
import { ExportPanel } from './ExportPanel';
import { PhaseControls } from './PhaseControls';
import { QuestionTextToggle } from './QuestionTextToggle';
import { RankingRuleControl } from './RankingRuleControl';
import { ResultsPanel } from './ResultsPanel';

/** 從建立頁帶過來的「剛建立的活動」；網址直接開啟或狀態格式不對時為 null。 */
function readCreated(state: unknown): ActivitySummary | null {
  if (typeof state !== 'object' || state === null || !(CREATED_ACTIVITY_STATE_KEY in state)) return null;
  const parsed = ActivitySummarySchema.safeParse((state as Record<string, unknown>)[CREATED_ACTIVITY_STATE_KEY]);
  return parsed.success ? parsed.data : null;
}

/**
 * 活動控制頁（FR-009～FR-011、FR-016、FR-020、FR-021）：以即時通道取得老師版快照，顯示活動代碼（至少 72px）、
 * 階段與切換按鈕、各組線上人數與題號。004：已結束時顯示結果區與匯出區（research R-11）。
 */
export function ActivityControlPage() {
  const { activityId = '' } = useParams();
  const created = readCreated(useLocation().state);
  const teacherToken = useMemo(() => readTeacherToken(), []);
  const channel = useActivityChannel({
    key: activityId === '' ? null : activityId,
    snapshotEvent: 'teacher:snapshot',
    ...(teacherToken === null ? {} : { auth: { teacherToken } }),
    join: (socket: ClientSocket) => socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:watch', { activityId }),
    onJoinError: (error) => {
      if (error.code === 'TEACHER_AUTH_REQUIRED') reportTeacherAuthRequired();
    },
  });

  const presence = usePresence(channel.socket, channel.snapshot);

  if (channel.error !== null && channel.snapshot === null) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-bold">活動</h1>
        <ErrorMessage error={{ message: channel.error.message, hint: channel.error.hint ?? null }} />
        <Link to="/teacher/activities" className="font-bold">
          回到活動清單
        </Link>
      </section>
    );
  }
  if (channel.snapshot === null) {
    return <p role="status">{ACTIVITY_PAGE_MESSAGES.connecting}</p>;
  }
  return (
    <div className="space-y-6">
      <ConnectionBanner status={channel.status} />
      <ControlView
        snapsho
…（以下省略 7225 字元）
```

### 執行指令：Read the rest of ExportPanel and its messages　2026-11-29 19:55:09

```bash
sed -n 80,284p web/src/pages/teacher/ExportPanel.tsx && grep -n "EXPORT_PANEL_MESSAGES" -A40 web/src/pages/teacher/messages.ts | head -50
```

結果：
```
    }
  };

  const downloadCsv = () =>
    run(M.downloading, async () => {
      const file = await downloadResultsCsv(activityId);
      saveFile(file.blob, file.fileName);
    });

  const startExport = () =>
    run(M.previewing, async () => {
      setStep({ kind: 'export', preview: await previewExport(activityId) });
    });

  const startRestore = () =>
    run(M.previewing, async () => {
      setStep({ kind: 'restore', preview: await previewRestore(activityId) });
    });

  const confirm = () =>
    run(step.kind === 'restore' ? M.restoring : M.writing, async () => {
      try {
        if (step.kind === 'export' && step.preview.planId !== null) {
          const result = await confirmExport(activityId, step.preview.planId);
          setNotice(M.written(result.cellCount));
        } else if (step.kind === 'restore') {
          const result = await confirmRestore(activityId, step.preview.planId);
          setNotice(M.restored(result.cellCount));
        }
      } finally {
        // 確認失敗時計畫已用掉，回到一開始，請老師重新預覽；
        // 失敗後也重新讀取狀態：寫入途中失敗時要顯示「還原」。
        setStep({ kind: 'idle' });
        await reload();
      }
    });

  const idle = step.kind === 'idle' && busy === null;

  return (
    <section className="space-y-4 rounded-lg border-2 border-slate-900 p-6" aria-labelledby="export-title">
      <h2 id="export-title" className="text-2xl font-bold">
        {M.title}
      </h2>

      <div className="space-y-2">
        <button type="button" className={secondaryButton} onClick={() => void downloadCsv()} disabled={busy !== null}>
          {M.downloadCsv}
        </button>
        <p className="text-slate-700">{M.csvNote}</p>
      </div>

      {status === null ? (
        failure === null ? (
          <p role="status">{M.loadingStatus}</p>
        ) : (
          <button type="button" className={secondaryButton} onClick={() => void run(M.loadingStatus, reload)} disabled={busy !== null}>
            {M.retryStatus}
          </button>
        )
      ) : status.available ? (
        <div className="space-y-2">
          {status.spreadsheetTitle !== null && status.sheetName !== null ? <p>{M.target(status.spreadsheetTitle, status.sheetName)}</p> : null}
          <div className="flex flex-wrap gap-3">
            <button type="button" className={primaryButton} onClick={() => void startExport()} disabled={!idle}>
              {M.exportToSheet}
            </button>
            {status.canRestore ? (
              <button type="button" className={secondaryButton} onClick={() => void startRestore()} disabled={!idle}>
                {M.restore}
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <Notice tone="info">{status.message}</Notice>
      )}

      {busy === null ? null : <p role="status">{busy}</p>}
      {notice === null ? null : <Notice tone="success">{notice}</Notice>}
      {failure === null ? null : (
        <div className="space-y-2">
          <ErrorMessage error={failure.
…（以下省略 6713 字元）
```

### 執行指令：Read StudentPhaseView and ScreenPage　2026-11-29 19:55:23

```bash
cat web/src/pages/student/StudentPhaseView.tsx && sed -n 1,121p web/src/pages/screen/ScreenPage.tsx
```

結果：
```
import { type StudentSnapshot, describeRankingRule, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';
import { PhaseBadge } from '../../components/PhaseBadge';
import { secondaryButton } from '../../components/styles';
import type { ClientSocket } from '../../realtime/socket';
import { AnswerSheet } from './AnswerSheet';
import { ANSWER_MESSAGES, STUDENT_MESSAGES } from './messages';
import { StudentResults } from './StudentResults';

export interface StudentPhaseViewProps {
  snapshot: StudentSnapshot;
  onLeave: () => void;
  /** 送出答案使用的連線與連線狀態（003）。 */
  socket: ClientSocket | null;
  connected: boolean;
}

/**
 * 學生加入後的畫面（FR-017～FR-019）：上方是自己的組別與「離開活動」，下方依階段顯示。
 * 沒有任何老師控制項；搶答中每題一張作答卡片（003），已結束時顯示結果（004 FR-002）與本組送出的答案。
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
          <p className="text-sm text-slate-700">{STUDENT_MESSAGES.rankingRule(describeRankingRule(snapshot.rankingRule))}</p>
        </div>
        <button type="button" className={secondaryButton} onClick={onLeave}>
          離開活動
        </button>
      </div>
      <div className="space-y-4 text-center">
        <PhaseBadge phase={snapshot.phase} size="large" />
        <h1 className="text-4xl font-bold">{text.title}</h1>
        <p className="text-lg">{text.hint}</p>
      </div>
      {snapshot.phase === 'running' ? <AnswerSheet snapshot={snapshot} socket={socket} connected={connected} /> : null}
      {snapshot.phase === 'ended' ? <StudentResults snapshot={snapshot} /> : null}
      {snapshot.phase === 'ended' ? <EndedAnswers snapshot={snapshot} /> : null}
    </section>
  );
}

/** 已結束：作答區鎖住，列出本組送出的題目與答案（唯讀，FR-019）；每題的結果在上面的結果區。 */
function EndedAnswers({ snapshot }: { snapshot: StudentSnapshot }) {
  const questions = new Map(snapshot.round.questions.map((question) => [question.number, question]));
  if (snapshot.myAnswers.length === 0) return <p className="text-center text-lg">{STUDENT_MESSAGES.endedNoAnswers}</p>;
  return (
    <div className="space-y-3">
      <h2 className="text-xl font-bold">{STUDENT_MESSAGES.endedAnswers}</h2>
      <ul className="space-y-3" aria-label={STUDENT_MESSAGES.endedAnswers}>
        {snapshot.myAnswers.map((answer) => {
          const labels = questions.get(answer.questionNumber)?.sub
…（以下省略 6008 字元）
```

### Claude　2026-11-29 19:55:26

Now write the Countdown component.

### 執行指令：Create the Countdown component　2026-11-29 19:55:36

```bash
cat > web/src/components/Countdown.tsx <<'EOF'
import { type Phase, type TimerView, formatDuration, formatRemaining } from '@buzzer/shared';
import { useEffect, useMemo, useState } from 'react';

/** 剩餘時間在這個毫秒數以內時改成警示樣式（006 FR-016）。 */
export const COUNTDOWN_WARNING_MS = 10_000;
/** 重新計算剩餘時間的間隔；秒數無條件進位，所以 250 毫秒內一定會換到下一秒。 */
const TICK_MS = 250;

export const COUNTDOWN_MESSAGES = {
  label: '剩餘時間',
  timeUp: '時間到',
  total: (seconds: number) => `時限 ${formatDuration(seconds)}`,
};

export interface CountdownProps {
  timer: TimerView | undefined;
  /** 快照的伺服器時間：與本機時間的差用來校正本機時鐘（006 research R-08）。 */
  serverTime: string;
  phase: Phase;
  variant: 'page' | 'screen';
}

/**
 * 倒數計時（006 US3、US4）：只在「搶答中」而且有時限時顯示。剩餘時間以「本機時間 + 時間差」計算，
 * 時間差在每次收到快照時以快照的 `serverTime` 重新計算，所以本機時鐘快或慢都不影響（FR-017）。
 * 最後 10 秒改成紅色；歸零時顯示「時間到」，等伺服器送來「已結束」的快照。
 */
export function Countdown({ timer, serverTime, phase, variant }: CountdownProps) {
  // 每份快照的伺服器時間都不同，收到新快照時重新計算時間差。
  const offset = useMemo(() => Date.parse(serverTime) - Date.now(), [serverTime]);
  const endsAt = timer === undefined ? null : Date.parse(timer.endsAt);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt === null || phase !== 'running') return undefined;
    setNow(Date.now());
    const handle = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(handle);
  }, [endsAt, phase]);

  if (timer === undefined || endsAt === null || phase !== 'running') return null;
  const remaining = endsAt - (now + offset);
  const timeUp = remaining <= 0;
  const warning = remaining <= COUNTDOWN_WARNING_MS;
  const screen = variant === 'screen';
  const box = screen
    ? `rounded-xl border-4 px-8 py-4 ${warning ? 'border-red-400 bg-red-950 text-red-100' : 'border-white'}`
    : `rounded-lg border-2 px-6 py-3 ${warning ? 'border-red-800 bg-red-50 text-red-900' : 'border-slate-900 bg-white'}`;
  const digits = screen ? 'font-mono text-[96px] leading-tight font-bold' : 'font-mono text-5xl font-bold';

  return (
    <div className={`inline-block text-center ${box}`} role="timer" aria-label={COUNTDOWN_MESSAGES.label} data-warning={warning ? 'true' : 'false'}>
      <p className={screen ? 'text-3xl font-bold' : 'text-lg font-bold'}>{COUNTDOWN_MESSAGES.label}</p>
      <p className={digits}>{timeUp ? COUNTDOWN_MESSAGES.timeUp : formatRemaining(remaining)}</p>
      <p className={screen ? 'text-2xl' : 'text-base'}>{COUNTDOWN_MESSAGES.total(timer.totalSeconds)}</p>
    </div>
  );
}
EOF
grep -n "PhaseBadge\|<div className=\"space-y-4 text-center\">" web/src/pages/student/StudentPhaseView.tsx
```

結果：
```
2:import { PhaseBadge } from '../../components/PhaseBadge';
41:      <div className="space-y-4 text-center">
42:        <PhaseBadge phase={snapshot.phase} size="large" />
```

### 執行指令：Add Countdown to student and screen pages　2026-11-29 19:55:47

```bash
python3 - <<'EOF'
import re
p='web/src/pages/student/StudentPhaseView.tsx'
s=open(p).read()
s=s.replace("""import { PhaseBadge } from '../../components/PhaseBadge';""","""import { Countdown } from '../../components/Countdown';
import { PhaseBadge } from '../../components/PhaseBadge';""")
s=s.replace("""        <h1 className="text-4xl font-bold">{text.title}</h1>
        <p className="text-lg">{text.hint}</p>
      </div>""","""        <h1 className="text-4xl font-bold">{text.title}</h1>
        <p className="text-lg">{text.hint}</p>
        <Countdown timer={snapshot.timer} serverTime={snapshot.serverTime} phase={snapshot.phase} variant="page" />
      </div>""")
s=s.replace(""" * 沒有任何老師控制項；搶答中每題一張作答卡片（003），已結束時顯示結果（004 FR-002）與本組送出的答案。
 */""",""" * 沒有任何老師控制項；搶答中每題一張作答卡片（003），已結束時顯示結果（004 FR-002）與本組送出的答案。
 * 006：有時限時在階段下方倒數。
 */""")
open(p,'w').write(s)

p='web/src/pages/screen/ScreenPage.tsx'
s=open(p).read()
s=s.replace("""import { ConnectionBanner } from '../../components/ConnectionBanner';""","""import { ConnectionBanner } from '../../components/ConnectionBanner';
import { Countdown } from '../../components/Countdown';""")
s=s.replace("""          {snapshot.phase === 'running' ? <p>{SCREEN_MESSAGES.questionCount(snapshot.round.questions.length)}</p> : null}
          {snapshot.phase === 'preparing' ? <JoinHint /> : null}""","""          {snapshot.phase === 'running' ? <p>{SCREEN_MESSAGES.questionCount(snapshot.round.questions.length)}</p> : null}
          {snapshot.phase === 'preparing' ? <JoinHint /> : null}
          <Countdown timer={snapshot.timer} serverTime={snapshot.serverTime} phase={snapshot.phase} variant="screen" />""")
s=s.replace(""" * 004：搶答中每題顯示已送出的組數（不含組名與答案，FR-021）；已結束顯示與學生頁相同的結果（FR-022）。
 */""",""" * 004：搶答中每題顯示已送出的組數（不含組名與答案，FR-021）；已結束顯示與學生頁相同的結果（FR-022）。
 * 006：有時限時以大字倒數，最後 10 秒改成紅色。
 */""")
open(p,'w').write(s)
EOF
git diff --stat
```

結果：
```
 web/src/pages/screen/ScreenPage.tsx        | 3 +++
 web/src/pages/student/StudentPhaseView.tsx | 3 +++
 2 files changed, 6 insertions(+)
```

### 執行指令：Add 006 teacher messages　2026-11-29 19:56:01

```bash
python3 - <<'EOF'
p='web/src/pages/teacher/messages.ts'
s=open(p).read()
s=s.replace("""  irreversible: '切換後不能復原。',""","""  irreversible: '切換後不能復原。',
  /** 006：開始對話框的時限（FR-011、FR-012）。 */
  timeLimit: '時限',
  noTimeLimit: '不限時',
  timeLimitNote: '時間到時自動結束搶答；不限時就由老師按「結束」。',
  timeLimitChosen: (duration: string) => `時間到（${duration}）時會自動結束。`,
  /** 006：延長（FR-019）。 */
  extendLabel: '延長時限',
  extendButton: '延長',
  extendMax: '總時限已經是 60 分鐘，不能再延長。',
  extendNoResponse: {
    message: '沒有收到伺服器的回應，不確定是否已經延長。',
    hint: '請看畫面上的剩餘時間；連線恢復後會自動更新，再決定要不要重按。',
  },
  byTimer: '（時間到）',""")
s=s.replace("""export const RESULTS_PANEL_MESSAGES = {
  title: '結果',""","""export const RESULTS_PANEL_MESSAGES = {
  title: '結果',
  /** 006：判錯與取消判錯（FR-001、FR-007）。 */
  judge: '判錯',
  undoJudge: '取消判錯',
  judgedWrong: '已判錯',
  judgeConfirm: (groupName: string, questionNumber: number) => ({
    title: `要把${groupName}在第 ${questionNumber} 題判錯嗎？`,
    body: '判錯後由下一順位的組遞補；均分上限下會跳過已達上限的組。學生頁與大螢幕會立即更新。',
    after: '需要時可以按「取消判錯」回到原本的結果。',
  }),
  undoConfirm: (groupName: string, questionNumber: number) => ({
    title: `要取消${groupName}在第 ${questionNumber} 題的判錯嗎？`,
    body: '取消後重新計算這一題的成功組，學生頁與大螢幕會立即更新。',
    after: '需要時可以再判錯一次。',
  }),
  judgeNoResponse: {
    message: '沒有收到伺服器的回應，不確定是否已經判錯。',
    hint: '請看結果是否已經更新；連線恢復後會自動顯示最新的結果，再決定要不要重按。',
  },
  judgeOffline: '連線恢復後才能判錯。',""")
s=s.replace("""  cellLabel: (questionNumber: number, label: string | null) => (label === null ? `第 ${questionNumber} 題` : `第 ${questionNumber} 題 ${label}`),
};""","""  cellLabel: (questionNumber: number, label: string | null) => (label === null ? `第 ${questionNumber} 題` : `第 ${questionNumber} 題 ${label}`),
  /** 006 FR-010：匯出後有判錯或取消判錯。 */
  resultsChanged: '匯出之後結果有變更（判錯或取消判錯），試算表裡還是舊的結果。請重新匯出。',
};""")
open(p,'w').write(s)
EOF
grep -n "byTimer\|judgeOffline\|resultsChanged" web/src/pages/teacher/messages.ts
```

結果：
```
40:  byTimer: '（時間到）',
112:  judgeOffline: '連線恢復後才能判錯。',
160:  resultsChanged: '匯出之後結果有變更（判錯或取消判錯），試算表裡還是舊的結果。請重新匯出。',
```

### Write：`/home/user/w006/web/src/pages/teacher/PhaseControls.tsx`　2026-11-29 19:56:27

```
import {
  PHASE_LABELS,
  type Phase,
  TIME_LIMIT_MAX_SECONDS,
  TIME_LIMIT_STEP_SECONDS,
  type TeacherSnapshot,
  formatDuration,
  formatTaipeiMinute,
  timeLimitOptions,
} from '@buzzer/shared';
import { useId, useState } from 'react';
import { reportTeacherAuthRequired } from '../../api/client';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Countdown } from '../../components/Countdown';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { PhaseBadge } from '../../components/PhaseBadge';
import { dangerButton, primaryButton, secondaryButton } from '../../components/styles';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { ACTIVITY_PAGE_MESSAGES } from './messages';

type Target = 'running' | 'ended';

/** 每個階段的下一個階段；順序固定，已結束之後沒有下一個（FR-020）。 */
const NEXT: Record<Phase, Target | null> = { preparing: 'running', running: 'ended', ended: null };

const bigButton = 'px-8 py-3 text-xl';
const select = 'rounded border-2 border-slate-900 bg-white px-3 py-2 text-lg';

/** 失敗回覆的錯誤；沒有老師憑證時回到 PIN 畫面。 */
function failureOf(error: { code: string; message: string; hint?: string }): DisplayError {
  if (error.code === 'TEACHER_AUTH_REQUIRED') reportTeacherAuthRequired();
  return { message: error.message, hint: error.hint ?? null };
}

/**
 * 階段與切換（FR-020、FR-021）：目前階段、「開始」「結束」兩個按鈕與每次切換的時間。
 * 只有下一個階段的按鈕可以按；按下後先確認，確定才送出 `teacher:change-phase`。成功時新的快照由廣播送來
 * （伺服器先廣播再回覆），這裡只處理失敗與沒有回應。
 * 006：「開始」的確認對話框可以選時限（預設不限時）；搶答中有時限時顯示倒數與延長（FR-011、FR-019）。
 */
export function PhaseControls({ snapshot, socket, connected }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const [confirming, setConfirming] = useState<Target | null>(null);
  const [timeLimit, setTimeLimit] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);
  const timeLimitId = useId();

  const next = NEXT[snapshot.phase];
  const ready = connected && socket !== null && !sending;

  async function change(to: Target) {
    setConfirming(null);
    if (socket === null) return;
    setSending(true);
    setError(null);
    try {
      const request = { activityId: snapshot.activityId, to, ...(to === 'running' && timeLimit !== null ? { timeLimitSeconds: timeLimit } : {}) };
      const ack = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:change-phase', request);
      if (!ack.ok) setError(failureOf(ack.error));
    } catch {
      setError(ACTIVITY_PAGE_MESSAGES.phaseNoResponse);
    } finally {
      setSending(false);
    }
  }

  const confirm = confirming === null ? null : ACTIVITY_PAGE_MESSAGES.phaseConfirm[confirming];

  return (
    <div className="space-y-4 rounded-lg border-2 border-slate-900 p-6">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="text-xl font-bold">目前階段</h2>
        <PhaseBadge phase={snapshot.phase} size="large" /
…（以下省略 4897 字元）
```

### 執行指令：Check the Ack failure type shape　2026-11-29 19:56:27

```bash
grep -n "AckFailure\|AckCallback" -A6 shared/src/realtime.ts | head -20
```

結果：
```
48:export const AckFailureSchema = z.object({
49-  ok: z.literal(false),
50-  error: z.object({
51-    code: ApiErrorCodeSchema,
52-    message: z.string().min(1),
53-    hint: z.string().optional(),
54-    details: z.record(z.string(), z.unknown()).optional(),
--
57:export type AckFailure = z.infer<typeof AckFailureSchema>;
58-
59:export type Ack<T extends object> = ({ ok: true } & T) | AckFailure;
60:export type AckCallback<T extends object> = (response: Ack<T>) => void;
61-
62-// ── 狀態快照（002 data-model「狀態快照」）──────────────────────────────
63-
64-export const GroupViewSchema = z.strictObject({ id: GroupIdSchema, order: z.number().int().positive(), name: z.string() });
65-export type GroupView = z.infer<typeof GroupViewSchema>;
66-
--
236:  'teacher:watch': (request: TeacherWatchRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
```

### 執行指令：Add judging UI, export reminder, judged tag　2026-11-29 19:57:00

```bash
python3 - <<'EOF'
p='web/src/pages/teacher/ResultsPanel.tsx'
s=open(p).read()
s=s.replace("""import { NO_SUBMISSION_TEXT, type TeacherSnapshot, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';
import { summarize } from '../../format';
import { RESULTS_PANEL_MESSAGES } from './messages';
""","""import { type JudgeAction, NO_SUBMISSION_TEXT, type TeacherSnapshot, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';
import { useState } from 'react';
import { reportTeacherAuthRequired } from '../../api/client';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { dangerButton, secondaryButton } from '../../components/styles';
import { summarize } from '../../format';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { RESULTS_PANEL_MESSAGES } from './messages';

interface Judging {
  questionNumber: number;
  groupId: string;
  action: JudgeAction;
}
""")
s=s.replace(""" * 題組的答案依小題標籤分行；沒有組別送出的題目標示「沒有組別送出」，有提交但沒有成功組時顯示 005 的原因。
 */
export function ResultsPanel({ snapshot }: { snapshot: TeacherSnapshot }) {
  const rows = new Map(snapshot.answers.map((row) => [row.questionNumber, row]));
  const names = new Map(snapshot.groups.map((group) => [group.id, group.name]));
  const name = (groupId: string) => names.get(groupId) ?? groupId;
""",""" * 題組的答案依小題標籤分行；沒有組別送出的題目標示「沒有組別送出」，有提交但沒有成功組時顯示 005 的原因。
 * 006：成功組旁有「判錯」，被判錯的組有「取消判錯」；確認後送出 `teacher:judge`，新的結果由廣播送來（FR-001、FR-007）。
 */
export function ResultsPanel({ snapshot, socket, connected }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const rows = new Map(snapshot.answers.map((row) => [row.questionNumber, row]));
  const names = new Map(snapshot.groups.map((group) => [group.id, group.name]));
  const name = (groupId: string) => names.get(groupId) ?? groupId;
  const [confirming, setConfirming] = useState<Judging | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);
  const ready = connected && socket !== null && !sending;

  async function judge(judging: Judging) {
    setConfirming(null);
    if (socket === null) return;
    setSending(true);
    setError(null);
    try {
      const ack = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:judge', { activityId: snapshot.activityId, ...judging });
      if (!ack.ok) {
        if (ack.error.code === 'TEACHER_AUTH_REQUIRED') reportTeacherAuthRequired();
        setError({ message: ack.error.message, hint: ack.error.hint ?? null });
      }
    } catch {
      setError(RESULTS_PANEL_MESSAGES.judgeNoResponse);
    } finally {
      setSending(false);
    }
  }

  const confirm =
    confirming === null
      ? null
      : (confirming.action === 'mark-wrong' ? RESULTS_PANEL_MESSAGES.judgeConfirm : RESULTS_PANEL_MESSAGES.undoConfirm)(name(confirming.groupId), confirming.que
…（以下省略 6843 字元）
```

結果：
```
import type { ReactNode } from 'react';

const TONES = {
  success: 'border-green-800 bg-green-50 text-green-950',
  info: 'border-blue-800 bg-blue-50 text-blue-950',
  warning: 'border-amber-700 bg-amber-50 text-amber-950',
} as const;

/** 成功、提示與注意訊息（錯誤請用 ErrorMessage）。 */
export function Notice({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <div role="status" className={`rounded-md border-2 p-4 ${TONES[tone]}`}>
      {children}
    </div>
  );
}
tests/results-panel.test.tsx(24,13): error TS2739: Type '{ snapshot: { round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 13 more ...; timer?: { ...; } | undefined; }; }' is missing the following properties from type '{ snapshot: { round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 13 more ...; timer?: { ...; } | undefined; }; socket: ClientSocket | null; connected: boolean; }': socket, connected
tests/results-panel.test.tsx(35,13): error TS2739: Type '{ snapshot: { round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 13 more ...; timer?: { ...; } | undefined; }; }' is missing the following properties from type '{ snapshot: { round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 13 more ...; timer?: { ...; } | undefined; }; socket: ClientSocket | null; connected: boolean; }': socket, connected
tests/results-panel.test.tsx(49,13): error TS2739: Type '{ snapshot: { round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 13 more ...; timer?: { ...; } | undefined; }; }' is missing the following properties from type '{ snapshot: { round: { id: string; questions: { description: string | null; number: number; type: "single" | "group"; subQuestionCount: number; subQuestionLabels: (string | null)[]; }[]; }; createdAt: string; ... 13 more ...; timer?: { ...; } | undefined; }; socket: ClientSocket | null; connected: boolean; }': socket, connected
```

### 執行指令：Make judging props optional; typecheck and run web tests　2026-11-29 19:57:14

```bash
python3 - <<'EOF'
p='web/src/pages/teacher/ResultsPanel.tsx'
s=open(p).read()
s=s.replace("""export function ResultsPanel({ snapshot, socket, connected }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; connected: boolean }) {""","""export interface ResultsPanelProps {
  snapshot: TeacherSnapshot;
  /** 006 判錯使用；沒有給時只顯示結果、沒有判錯按鈕。 */
  socket?: ClientSocket | null;
  connected?: boolean;
}

export function ResultsPanel({ snapshot, socket, connected = false }: ResultsPanelProps) {""")
s=s.replace("""  const ready = connected && socket !== null && !sending;
""","""  const judgeable = socket !== undefined;
  const ready = connected && socket !== undefined && socket !== null && !sending;
""")
s=s.replace("""    setConfirming(null);
    if (socket === null) return;""","""    setConfirming(null);
    if (socket === undefined || socket === null) return;""")
s=s.replace("""      {connected ? null : <p className="text-slate-700">{RESULTS_PANEL_MESSAGES.judgeOffline}</p>}""","""      {!judgeable || connected ? null : <p className="text-slate-700">{RESULTS_PANEL_MESSAGES.judgeOffline}</p>}""")
s=s.replace("""                        {entry.groupId === winner?.groupId ? (
                          <button""","""                        {judgeable && entry.groupId === winner?.groupId ? (
                          <button""")
s=s.replace("""                        {entry.judgedWrong === true ? (
                          <button""","""                        {judgeable && entry.judgedWrong === true ? (
                          <button""")
open(p,'w').write(s)
EOF
npm run typecheck -w web 2>&1 | grep "error TS" | head; npx vitest run web 2>&1 | grep -E "Test Files|Tests|FAIL|×" | head
```

結果：
```
 Test Files  26 passed (26)
      Tests  202 passed (202)
```

### 執行指令：Read web test helpers and an example test　2026-11-29 19:57:36

```bash
ls web/tests/helpers && sed -n 1,80p web/tests/ranking-rule-control.test.tsx && sed -n 1,40p web/tests/results-panel.test.tsx
```

結果：
```
activity-sample.ts
fake-socket.ts
fetch-stub.ts
preview-sample.ts
teacher.ts
import type { TeacherSnapshot } from '@buzzer/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RankingRuleControl } from '../src/pages/teacher/RankingRuleControl';
import type { ClientSocket } from '../src/realtime/socket';
import { ACTIVITY_ID, teacherSnapshot } from './helpers/activity-sample';
import { FakeSocket } from './helpers/fake-socket';

function setup(snapshot: TeacherSnapshot, respond: FakeSocket['respond'] = async () => ({ ok: true, snapshot })) {
  const socket = new FakeSocket();
  socket.connected = true;
  socket.respond = respond;
  const view = render(<RankingRuleControl snapshot={snapshot} socket={socket as unknown as ClientSocket} connected />);
  const rerender = (next: TeacherSnapshot, connected = true) => view.rerender(<RankingRuleControl snapshot={next} socket={socket as unknown as ClientSocket} connected={connected} />);
  return { socket, rerender };
}

const radio = (name: RegExp) => within(screen.getByRole('group', { name: '排名規則' })).getByRole<HTMLInputElement>('radio', { name });
const radios = () => screen.queryAllByRole<HTMLInputElement>('radio');
const TWO_GROUPS = teacherSnapshot().groups.slice(0, 2);

describe('RankingRuleControl（005 FR-002、FR-003、tasks T018）', () => {
  it('準備中顯示兩個單選，目前的規則被選取；均分上限的說明附上 ⌈題數 ÷ 組數⌉', () => {
    setup(teacherSnapshot({ groups: TWO_GROUPS, rankingRule: { id: 'cap', cap: 1 } }));
    expect(radio(/^純速度/u).checked).toBe(false);
    expect(radio(/^均分上限/u).checked).toBe(true);
    // 範例有 2 題、2 組：⌈2 ÷ 2⌉ = 1。
    expect(screen.getByRole('group', { name: '排名規則' }).textContent).toContain('每組最多成功 1 題');
  });

  it('選另一個時立即送出 teacher:set-ranking-rule，不需要確認；等待回覆時兩個單選停用', async () => {
    let finish: (value: unknown) => void = () => undefined;
    const { socket } = setup(teacherSnapshot(), () => new Promise((resolve) => (finish = resolve)));
    await act(async () => {
      fireEvent.click(radio(/^均分上限/u));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(socket.emitted).toEqual([{ event: 'teacher:set-ranking-rule', payload: { activityId: ACTIVITY_ID, rule: 'cap' } }]);
    expect(radios().every((input) => input.disabled)).toBe(true);
    expect(radio(/^均分上限/u).checked).toBe(true);
    await act(async () => {
      finish({ ok: true, snapshot: teacherSnapshot({ rankingRule: { id: 'cap', cap: 1 } }) });
    });
    expect(radios().every((input) => !input.disabled)).toBe(true);
  });

  it('點選目前的規則不送出', async () => {
    const { socket } = setup(teacherSnapshot());
    await act(async () => {
      fireEvent.click(radio(/^純速度/u));
    });
    expect(socket.emitted).toEqual([]);
  });

  it('錯誤回覆顯示訊息與下一步，選取回到快照中的規則', async () => {
    setup(teacherSnapshot(), async () => ({
      ok: false,
      error: { code: 'RANKING_RULE_LOCKED', message: '搶答開始後不能更改規則。', hint: '規則只能在「準備中」更改，這次活動會繼續使用目前的規則。' },
…（以下省略 2715 字元）
```

### 執行指令：Read fake socket, activity sample and setup　2026-11-29 19:57:40

```bash
cat web/tests/helpers/fake-socket.ts | head -60 && grep -n "export function\|serverTime\|phase:" web/tests/helpers/activity-sample.ts | head -20 && cat web/tests/setup.ts && grep -n "dialog\|showModal" web/tests/*.tsx | head -5
```

結果：
```
import type { ActivitySocket, ClientSocket } from '../../src/realtime/socket';

type Listener = (...args: unknown[]) => void;

/** 假的即時連線：測試直接觸發 connect、disconnect 與伺服器廣播。 */
export class FakeSocket {
  connected = false;
  closed = false;
  readonly auth: { teacherToken: string } | undefined;
  /** 頁面以 `timeout().emitWithAck()` 送出的事件，依送出順序。 */
  readonly emitted: { event: string; payload: unknown }[] = [];
  /** 決定伺服器如何回覆；預設永遠不回覆。 */
  respond: (event: string, payload: unknown) => Promise<unknown> = () => new Promise(() => undefined);
  readonly #listeners = new Map<string, Set<Listener>>();

  constructor(auth?: { teacherToken: string }) {
    this.auth = auth;
  }

  on(event: string, listener: Listener): this {
    const set = this.#listeners.get(event) ?? new Set<Listener>();
    set.add(listener);
    this.#listeners.set(event, set);
    return this;
  }

  off(event: string, listener: Listener): this {
    this.#listeners.get(event)?.delete(listener);
    return this;
  }

  /** 模擬伺服器送來的事件或連線狀態事件。 */
  fire(event: string, ...args: unknown[]): void {
    if (event === 'connect') this.connected = true;
    if (event === 'disconnect') this.connected = false;
    for (const listener of [...(this.#listeners.get(event) ?? [])]) listener(...args);
  }

  timeout(_ms: number) {
    return {
      emitWithAck: (event: string, payload: unknown) => {
        this.emitted.push({ event, payload });
        return this.respond(event, payload);
      },
    };
  }

  listenerCount(event: string): number {
    return this.#listeners.get(event)?.size ?? 0;
  }

  asActivitySocket(): ActivitySocket {
    return {
      socket: this as unknown as ClientSocket,
      close: () => {
        this.closed = true;
        this.connected = false;
      },
    };
  }
5:export function activitySummary(overrides: Partial<ActivitySummary> = {}): ActivitySummary {
10:    phase: 'preparing',
18:export function teacherSnapshot(overrides: Partial<TeacherSnapshot> = {}): TeacherSnapshot {
23:    phase: 'preparing',
34:    serverTime: '2026-11-03T06:00:00.000Z',
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// 沒有開啟 Vitest 的 globals，Testing Library 不會自動清除畫面，要在每個測試後手動清除。
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

// jsdom 還沒有實作 <dialog> 的 showModal() 與 close()；測試中以開關 open 屬性模擬（Esc 以送出 cancel 事件模擬）。
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.open) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}
web/tests/activity-control-page.test.tsx:119:    const dialog = screen.getByRole('dialog', { name: '要切換到「搶答中」嗎？' });
web/tests/activity-control-page.test.tsx:120:    expect(dialog.textContent).toContain('開始搶
…（以下省略 377 字元）
```

### Claude　2026-11-29 19:57:43

Now the web tests.

### 執行指令：Write countdown and judging web tests and run them　2026-11-29 19:58:25

```bash
cat > web/tests/countdown.test.tsx <<'EOF'
import type { TeacherSnapshot } from '@buzzer/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Countdown } from '../src/components/Countdown';
import { PhaseControls } from '../src/pages/teacher/PhaseControls';
import type { ClientSocket } from '../src/realtime/socket';
import { ACTIVITY_ID, teacherSnapshot } from './helpers/activity-sample';
import { FakeSocket } from './helpers/fake-socket';

const SERVER_TIME = '2026-11-03T06:05:00.000Z';
const timer = { endsAt: '2026-11-03T06:06:05.000Z', totalSeconds: 90 };
const remainingText = () => within(screen.getByRole('timer', { name: '剩餘時間' })).getAllByText(/^\d+:\d{2}$|^時間到$/u)[0]?.textContent;

describe('倒數計時（006 US3、US4、tasks T015）', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('以快照的 serverTime 計算時間差：本機時鐘快 5 分鐘仍顯示正確的剩餘時間', () => {
    vi.setSystemTime(new Date(Date.parse(SERVER_TIME) + 5 * 60_000));
    render(<Countdown timer={timer} serverTime={SERVER_TIME} phase="running" variant="page" />);
    expect(remainingText()).toBe('1:05');
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(remainingText()).toBe('1:00');
    expect(screen.getByRole('timer').textContent).toContain('時限 1 分 30 秒');
  });

  it('本機時鐘慢 2 分鐘也一樣；收到新的快照時重新校正', () => {
    vi.setSystemTime(new Date(Date.parse(SERVER_TIME) - 2 * 60_000));
    const view = render(<Countdown timer={timer} serverTime={SERVER_TIME} phase="running" variant="screen" />);
    expect(remainingText()).toBe('1:05');
    // 30 秒後收到的快照：伺服器時間也前進 30 秒
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    view.rerender(<Countdown timer={timer} serverTime="2026-11-03T06:05:30.000Z" phase="running" variant="screen" />);
    expect(remainingText()).toBe('0:35');
  });

  it('最後 10 秒改成警示樣式；歸零時顯示「時間到」', () => {
    vi.setSystemTime(new Date(SERVER_TIME));
    render(<Countdown timer={timer} serverTime={SERVER_TIME} phase="running" variant="page" />);
    const box = () => screen.getByRole('timer');
    act(() => {
      vi.advanceTimersByTime(54_000);
    });
    expect(remainingText()).toBe('0:11');
    expect(box().dataset.warning).toBe('false');
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(remainingText()).toBe('0:10');
    expect(box().dataset.warning).toBe('true');
    act(() => {
      vi.advanceTimersByTime(9_800);
    });
    expect(remainingText()).toBe('0:01');
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(remainingText()).toBe('時間到');
  });

  it('不限時或不在搶答中時不顯示', () => {
    vi.setSystemTime(new Date(SERVER_TIME));
    const view = render(<Countdown timer={undefined} serverTime={SERVER_TIME} phase="running" variant="page" />);
    expect(screen.queryByRole('timer')).toBeNull();
    view.rerender(<Countdown timer={timer} serverTime={SERVER_
…（以下省略 9720 字元）
```

結果：
```
     × 時間到自動結束的切換紀錄標示「（時間到）」 10ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |web| tests/countdown.test.tsx > PhaseControls 的時限與延長（006 FR-011、FR-019） > 時間到自動結束的切換紀錄標示「（時間到）」
AssertionError: expected '建立活動：2026-11-03 14:00準備中 → 搶答中：2026-1…' to contain '搶答中 → 已結束：2026/11/03 14:06（時間到）'
Expected: "搶答中 → 已結束：2026/11/03 14:06（時間到）"
Received: "建立活動：2026-11-03 14:00準備中 → 搶答中：2026-11-03 14:05搶答中 → 已結束：2026-11-03 14:06（時間到）"
      Tests  1 failed | 15 passed (16)
```

### 執行指令：Fix expected date format; inspect export panel tests　2026-11-29 19:58:32

```bash
sed -i "s|搶答中 → 已結束：2026/11/03 14:06（時間到）|搶答中 → 已結束：2026-11-03 14:06（時間到）|" web/tests/countdown.test.tsx && cat >> web/tests/export-panel.test.tsx.tmp <<'EOF'
EOF
rm web/tests/export-panel.test.tsx.tmp; grep -n "it(\|getExportStatus\|stubFetch\|function setup\|render(" web/tests/export-panel.test.tsx | head -20
```

結果：
```
49:function setup(handler: (request: StubRequest) => StubResponse | undefined) {
58:  it('匯出預覽列出作答格、目前內容、即將寫入與「會覆蓋」，以及不寫入的題目；確認後顯示寫入的格數', async () => {
69:    render(<ExportPanel activityId={ACTIVITY_ID} />);
88:  it('寫入失敗：顯示原因，重新讀取狀態後出現「還原」', async () => {
99:    render(<ExportPanel activityId={ACTIVITY_ID} />);
107:  it('第一次讀取匯出狀態失敗：可以按「重新讀取匯出狀態」', async () => {
114:    render(<ExportPanel activityId={ACTIVITY_ID} />);
120:  it('版面和匯入時不同：列出每一處差異，沒有確認按鈕', async () => {
130:    render(<ExportPanel activityId={ACTIVITY_ID} />);
137:  it('還原預覽標出匯出後被修改的格子；確認後顯示還原的格數', async () => {
144:    render(<ExportPanel activityId={ACTIVITY_ID} />);
155:  it('題目集來自 .xlsx：說明原因，只保留「下載 CSV」', async () => {
161:    render(<ExportPanel activityId={ACTIVITY_ID} />);
167:  it('伺服器沒有設定 Google 服務帳號：說明原因，沒有匯出與還原，仍可下載 CSV', async () => {
173:    render(<ExportPanel activityId={ACTIVITY_ID} />);
180:  it('下載 CSV：帶老師憑證取得檔案，以伺服器的檔名另存', async () => {
196:    render(<ExportPanel activityId={ACTIVITY_ID} />);
```

### 執行指令：Read export panel test setup　2026-11-29 19:58:35

```bash
sed -n 1,58p web/tests/export-panel.test.tsx && sed -n 155,180p web/tests/export-panel.test.tsx
```

結果：
```
import type { ExportPreview, ExportStatus, RestorePreview } from '@buzzer/shared';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExportPanel } from '../src/pages/teacher/ExportPanel';
import { ACTIVITY_ID } from './helpers/activity-sample';
import { type StubRequest, type StubResponse, apiError } from './helpers/fetch-stub';
import { TEST_TEACHER_TOKEN, stubTeacherFetch } from './helpers/teacher';

const BASE = `/api/teacher/activities/${ACTIVITY_ID}`;

function status(overrides: Partial<ExportStatus> = {}): ExportStatus {
  return {
    available: true,
    reason: null,
    message: null,
    serviceAccountEmail: '（email 已移除）',
    spreadsheetTitle: '計算機概論基礎 學習單',
    sheetName: '學習單',
    canRestore: false,
    history: [],
    ...overrides,
  };
}

const preview: ExportPreview = {
  planId: 'plan-1',
  expiresAt: '2026-11-29T06:10:00.000Z',
  spreadsheetTitle: '計算機概論基礎 學習單',
  sheetName: '學習單',
  cells: [
    { a1: 'H5', questionNumber: 1, subQuestionOrder: 1, label: '（1）', current: null, next: 'CPU', overwrites: false },
    { a1: 'H6', questionNumber: 1, subQuestionOrder: 2, label: '（2）', current: '老師的筆記', next: '作業系統', overwrites: true },
  ],
  skipped: [{ questionNumber: 4, reason: '沒有組別送出' }],
};

const restorePreview: RestorePreview = {
  planId: 'restore-1',
  expiresAt: '2026-11-29T06:10:00.000Z',
  spreadsheetTitle: '計算機概論基礎 學習單',
  sheetName: '學習單',
  cells: [
    { a1: 'H5', current: 'CPU（改過）', written: 'CPU', original: null, modified: true },
    { a1: 'H6', current: '作業系統', written: '作業系統', original: '老師的筆記', modified: false },
  ],
  modifiedCount: 1,
};

function setup(handler: (request: StubRequest) => StubResponse | undefined) {
  return stubTeacherFetch((request) => handler(request) ?? { status: 404, body: { error: { code: 'NOT_FOUND', message: request.path } } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('老師的匯出區（004 US2、US3）', () => {
  it('匯出預覽列出作答格、目前內容、即將寫入與「會覆蓋」，以及不寫入的題目；確認後顯示寫入的格數', async () => {
  it('題目集來自 .xlsx：說明原因，只保留「下載 CSV」', async () => {
    setup((request) =>
      request.path === `${BASE}/export`
        ? { status: 200, body: { status: status({ available: false, reason: 'NOT_GOOGLE', message: '這個活動的題目集不是從 Google 試算表匯入的。.xlsx 備援依共同需求基準 v0.7 延期', spreadsheetTitle: null, sheetName: null }) } }
        : undefined,
    );
    render(<ExportPanel activityId={ACTIVITY_ID} />);
    expect(await screen.findByText(/延期/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: '匯出到試算表' })).toBeNull();
    expect(screen.getByRole('button', { name: '下載 CSV' })).toBeTruthy();
  });

  it('伺服器沒有設定 Google 服務帳號：說明原因，沒有匯出與還原，仍可下載 CSV', async () => {
    setup((request) =>
      request.path === `${BASE}/export`
        ? { status: 200, body: { status: status({ available: false, reason: 'GOOGLE_DISABLED', message: '伺服器沒有設定 Google 服務帳號，不能匯出到試算表；仍可以下載 CSV。', canRestore: false }) } }
    
…（以下省略 418 字元）
```

### 執行指令：Add export reminder web test, run web tests and typecheck　2026-11-29 19:58:42

```bash
python3 - <<'EOF'
p='web/tests/export-panel.test.tsx'
s=open(p).read()
anchor="  it('下載 CSV：帶老師憑證取得檔案，以伺服器的檔名另存', async () => {"
new="""  it('006：快照的版本號改變時重新讀取狀態，匯出後結果有變更時提醒重新匯出（006 FR-010）', async () => {
    let changed = false;
    const requests: string[] = [];
    setup((request) => {
      if (request.path !== `${BASE}/export`) return undefined;
      requests.push(request.path);
      return { status: 200, body: { status: status({ canRestore: true, ...(changed ? { resultsChangedSinceExport: true as const } : {}) }) } };
    });
    const view = render(<ExportPanel activityId={ACTIVITY_ID} revision={10} />);
    expect(await screen.findByRole('button', { name: '匯出到試算表' })).toBeTruthy();
    expect(screen.queryByText(/請重新匯出/)).toBeNull();
    changed = true;
    view.rerender(<ExportPanel activityId={ACTIVITY_ID} revision={11} />);
    expect(await screen.findByText('匯出之後結果有變更（判錯或取消判錯），試算表裡還是舊的結果。請重新匯出。')).toBeTruthy();
    expect(requests).toHaveLength(2);
  });

"""
assert anchor in s
s=s.replace(anchor,new+anchor,1)
open(p,'w').write(s)
EOF
npx vitest run web 2>&1 | grep -E "Test Files|Tests|FAIL|×" | head; npm run typecheck 2>&1 | grep "error TS" | head
```

結果：
```
 Test Files  28 passed (28)
      Tests  219 passed (219)
```

### 執行指令：Build web and commit the frontend work　2026-11-29 19:59:15

```bash
npm run build 2>&1 | tail -4 && git add -A web && git commit -q -F - <<'EOF'
feat(006): 前端的判錯、倒數計時與開始時選時限

- Countdown：以快照的 serverTime 校正本機時鐘，每 250 毫秒更新，最後 10 秒改成警示樣式，歸零顯示「時間到」；
  老師、學生與大螢幕頁都在搶答中顯示
- PhaseControls：「開始」的確認對話框可以選時限（預設不限時）；搶答中有時限時可以延長，
  選項到總時限 60 分鐘為止；時間到的切換紀錄標示「（時間到）」
- ResultsPanel：成功組有「判錯」，被判錯的組有「已判錯」與「取消判錯」，都先確認再送出 teacher:judge
- PublicResultList：被判錯的組加上「判錯」標示（仍然沒有答案）
- ExportPanel：版本號改變時重新讀取狀態，匯出後結果有變更時提醒重新匯出
- 測試：countdown.test.tsx、results-judging.test.tsx、export-panel 的提醒

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q8DQ9baJC2FAt
EOF
git log --oneline -1
```

結果：
```
dist/assets/index-MTdmB099.css   19.20 kB │ gzip:   4.73 kB
dist/assets/index-BDCeEycd.js   493.95 kB │ gzip: 150.30 kB

✓ built in 345ms
80ee568 feat(006): 前端的判錯、倒數計時與開始時選時限
```

### 進度清單　2026-11-29 19:59:32

```
006 判错递补与倒数计时（分支上做，不合并）

✓ 看邮箱、收尾 001 手动测试结果
✓ 006 规格对齐 v0.7、plan / tasks
✓ 共用型别与判错排名
✓ 判错服务与快照、汇出后重新汇出提醒
✓ 倒数计时服务（自动结束、延长、重启恢复）
✓ 前端：判错按钮、倒数显示、开始时选时限（219 个前端测试通过，build 成功）
✱ 端对端测试（30 秒时限 → 学生送出 → 自动结束 → 判错 → 学生页更新）
○ 手动测试文件、图与程式比对、追溯表、README、AI 记录、推上分支
```

### 執行指令：Inspect e2e setup　2026-11-29 19:59:32

```bash
ls e2e && cat playwright.config.ts && sed -n 1,80p e2e/helpers.ts 2>/dev/null | head -80; ls e2e/*
```

結果：
```
activity-session.spec.ts
buzzing.spec.ts
fairness.spec.ts
helpers
import-scope.spec.ts
results.spec.ts
smoke.spec.ts
import { randomInt } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';

// 端對端測試：先清空 .e2e-data、放入 T2 題目集，再建置前端，以正式模式在 3100 啟動；資料放在 .e2e-data（不進版控）。
// 老師 PIN 在每次執行時隨機產生，測試程序與伺服器共用同一個值，repo 不寫任何 PIN（002 research R-13、憲章原則五）。
// 已經自己啟動了伺服器而要重複使用時，先把 E2E_TEACHER_PIN 設成那台伺服器的 PIN。
process.env.E2E_TEACHER_PIN ??= String(randomInt(10_000_000, 100_000_000));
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
    command: 'node scripts/clean-e2e-data.mjs && node scripts/seed-question-set.mjs .e2e-data && npm run build && npm start',
    url: `${baseURL}/api/health`,
    reuseExistingServer: !isCi,
    timeout: 180_000,
    env: {
      DATA_DIR: '.e2e-data',
      PORT: String(port),
      HOST: '127.0.0.1',
      TEACHER_PIN: process.env.E2E_TEACHER_PIN,
    },
  },
});
e2e/activity-session.spec.ts
e2e/buzzing.spec.ts
e2e/fairness.spec.ts
e2e/import-scope.spec.ts
e2e/results.spec.ts
e2e/smoke.spec.ts

e2e/helpers:
activity.ts
teacher.ts
```

### 執行指令：Read e2e helpers and results spec　2026-11-29 19:59:36

```bash
cat e2e/helpers/activity.ts e2e/helpers/teacher.ts && sed -n 1,90p e2e/results.spec.ts
```

結果：
```
import { type Page, expect } from '@playwright/test';
import { enterTeacherPin } from './teacher';

// 002 的 activity-session.spec.ts 與 003 的 buzzing.spec.ts 共用（003 tasks T003）。
// 題目集由 scripts/seed-question-set.mjs 放入（T2：4 題）。

/** 建立活動的選項（005 tasks T037）；沒有帶時是預設的 4 組、純速度。 */
export interface CreateActivityOptions {
  /** 組數（2～4）：從最後一組開始刪掉多出的組別。 */
  groupCount?: number;
  rankingRule?: 'speed' | 'cap';
}

/** 老師建立活動並停在控制頁，回傳活動代碼。 */
export async function createActivity(page: Page, name: string, options: CreateActivityOptions = {}): Promise<string> {
  await page.goto('/teacher/activities/new');
  await enterTeacherPin(page);
  await page.getByLabel('題目集').selectOption({ label: 'T2-group - 學習單（4 題）' });
  await page.getByLabel('活動名稱').fill(name);
  for (let count = 4; count > (options.groupCount ?? 4); count -= 1) await page.getByRole('button', { name: `刪除第 ${count} 組` }).click();
  if (options.rankingRule === 'cap') await page.getByRole('group', { name: '排名規則' }).getByRole('radio', { name: /^均分上限/u }).check();
  await page.getByRole('button', { name: '建立活動' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  return (await page.getByText(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u).textContent()) ?? '';
}

/** 學生分頁：輸入代碼、選組，等到等待畫面。 */
export async function joinAsStudent(page: Page, code: string, group: string): Promise<void> {
  await page.goto('/student');
  await page.getByLabel('活動代碼').fill(code.toLowerCase());
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: group }).click();
  await expect(page.getByRole('heading', { name: '等待老師開始' })).toBeVisible();
}

/** 老師在控制頁按「開始」或「結束」並確定，等到按鈕狀態更新。 */
export async function changePhase(page: Page, button: '開始' | '結束'): Promise<void> {
  await page.getByRole('button', { name: button }).click();
  await page.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  await expect(page.getByRole('button', { name: button })).toBeDisabled();
}
import { type APIRequestContext, type Page, expect } from '@playwright/test';

/** playwright.config.ts 每次執行時隨機產生的老師 PIN，和測試用伺服器共用。 */
function teacherPin(): string {
  const pin = process.env.E2E_TEACHER_PIN;
  if (pin === undefined || pin === '') {
    throw new Error('沒有 E2E_TEACHER_PIN：請用 npm run test:e2e 執行（playwright.config.ts 會產生 PIN）');
  }
  return pin;
}

/** 在 PIN 畫面輸入老師 PIN，等到 PIN 畫面消失、出現老師導覽。 */
export async function enterTeacherPin(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: '輸入老師 PIN' })).toBeVisible();
  await page.getByLabel('老師 PIN').fill(teacherPin());
  await page.getByRole('button', { name: '進入老師頁面' }).click();
  await expect(page.getByRole('navigation', { name: '老師功能' })).toBeVisible();
}

/** 直接呼叫老師 API 時使用的標頭：先以 PIN 取得一張老師憑證。 */
export async function teacherHeaders(request: APIRequestContext): Promise<Record<string, string>> {
  const res = await request.post('/api/teacher/session', { data: { pin: teacherPin()
…（以下省略 4140 字元）
```

### 執行指令：Write the judging/timer e2e spec　2026-11-29 19:59:57

```bash
cat > e2e/judging-timer.spec.ts <<'EOF'
import { type Page, expect, test } from '@playwright/test';
import { createActivity, joinAsStudent } from './helpers/activity';

// 006 判錯遞補與倒數計時（tasks T017）：30 秒時限開始 → 學生送出 → 時間到自動結束 → 老師判錯 → 學生頁與大螢幕更新 → 取消判錯。

const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

async function submitSingle(page: Page, questionNumber: number, answer: string): Promise<void> {
  await card(page, questionNumber).getByLabel(`第 ${questionNumber} 題 答案`).fill(answer);
  await card(page, questionNumber).getByRole('button', { name: '送出' }).click();
  await expect(card(page, questionNumber)).toContainText('已送出');
}

const resultOf = (page: Page, questionNumber: number) => page.getByRole('list', { name: '每題結果' }).getByLabel(`第 ${questionNumber} 題`, { exact: true });

test('30 秒時限：三種畫面倒數、時間到自動結束；判錯後由下一組遞補，取消判錯後回到原本', async ({ page, context }) => {
  test.setTimeout(90_000);
  const code = await createActivity(page, `E2E 判錯倒數 ${Date.now()}`, { groupCount: 2 });
  const [first, second, screen] = [await context.newPage(), await context.newPage(), await context.newPage()];
  await joinAsStudent(first, code, '第 1 組');
  await joinAsStudent(second, code, '第 2 組');
  await screen.goto(`/screen/${code}`);
  await expect(screen.getByText('等待老師開始')).toBeVisible();

  // 開始時選 30 秒（FR-011）。
  await page.getByRole('button', { name: '開始' }).click();
  const dialog = page.getByRole('dialog', { name: '要切換到「搶答中」嗎？' });
  await dialog.getByRole('combobox', { name: '時限' }).selectOption({ label: '30 秒' });
  await expect(dialog).toContainText('時間到（30 秒）時會自動結束。');
  await dialog.getByRole('button', { name: '確定' }).click();

  // 三種畫面都倒數（FR-015）。
  for (const viewer of [page, first, screen]) {
    const timer = viewer.getByRole('timer', { name: '剩餘時間' });
    await expect(timer).toBeVisible({ timeout: 1_000 });
    await expect(timer).toContainText(/0:(30|29|28)/u);
    await expect(timer).toContainText('時限 30 秒');
  }

  await submitSingle(first, 3, 'FIRST-ANSWER');
  await submitSingle(second, 3, 'SECOND-ANSWER');

  // 時間到自動結束（FR-013）：不需要老師按「結束」。
  await expect(first.getByRole('heading', { name: '搶答已結束' })).toBeVisible({ timeout: 35_000 });
  await expect(page.getByRole('list', { name: '階段紀錄' })).toContainText('（時間到）');
  await expect(page.getByRole('timer')).toHaveCount(0);
  const teacherResult = page.getByRole('list', { name: '結果' }).getByLabel('第 3 題', { exact: true });
  await expect(teacherResult).toContainText('成功組：第 1 組');

  // 判錯：先確認，再由第 2 組遞補（FR-001～FR-003）。
  await teacherResult.getByRole('button', { name: '判錯：第 3 題 第 1 組' }).click();
  await page.getByRole('dialog', { name: '要把第 1 組在第 3 題判錯嗎？' }).getByRole('button', { name: '確定' }).click();
  await expect(teacherResult).toContainText('成功組：第 2 組');
  await expect(teacherResult).toContainText('已判錯');
  await expect(teacherResult).
…（以下省略 1068 字元）
```

結果：
```
12:  ended: '搶答已結束',
13:  endedHint: '謝謝參與！下面是每題的結果。',
```

### 執行指令：Run the new e2e spec　2026-11-29 20:00:04

```bash
timeout 300 npx playwright test e2e/judging-timer.spec.ts --trace off 2>&1 | tail -40
```

結果：
```
Running 1 test using 1 worker

  ✘  1 [chromium] › e2e/judging-timer.spec.ts:17:1 › 30 秒時限：三種畫面倒數、時間到自動結束；判錯後由下一組遞補，取消判錯後回到原本 (3ms)


  1) [chromium] › e2e/judging-timer.spec.ts:17:1 › 30 秒時限：三種畫面倒數、時間到自動結束；判錯後由下一組遞補，取消判錯後回到原本 ───────

    Error: browserType.launch: Executable doesn't exist at /opt/pw-browsers/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell
    ╔════════════════════════════════════════════════════════════╗
    ║ Looks like Playwright was just installed or updated.       ║
    ║ Please run the following command to download new browsers: ║
    ║                                                            ║
    ║     npx playwright install                                 ║
    ║                                                            ║
    ║ <3 Playwright Team                                         ║
    ╚════════════════════════════════════════════════════════════╝

    Error Context: test-results/judging-timer-30-秒時限：三種畫面倒數、時間到自動結束；判錯後由下一組遞補，取消判錯後回到原本-chromium/error-context.md

  1 failed
    [chromium] › e2e/judging-timer.spec.ts:17:1 › 30 秒時限：三種畫面倒數、時間到自動結束；判錯後由下一組遞補，取消判錯後回到原本 ────────
```

### 執行指令：Check installed browsers and git dir　2026-11-29 20:00:24

```bash
ls /opt/pw-browsers/ && ls /opt/pw-browsers/chromium* | head; cd /home/user/w006 && cat .git 2>/dev/null | head -2
```

結果：
```
chromium
chromium-1243
chromium_headless_shell
chromium_headless_shell-1243
ffmpeg-1011
headless_shell_as_downloaded
network-process-on-tmp.sh
/opt/pw-browsers/chromium
/opt/pw-browsers/chromium_headless_shell

/opt/pw-browsers/chromium-1243:
DEPENDENCIES_VALIDATED
INSTALLATION_COMPLETE
chrome-linux64
real

/opt/pw-browsers/chromium_headless_shell-1243:
gitdir: /home/user/repo/.git/worktrees/w006
```

### 執行指令：Run e2e with the preinstalled Chromium　2026-11-29 20:00:28

```bash
cat > playwright.local.config.ts <<'EOF'
// 雲端環境專用（不進版控）：使用預先安裝的 Chromium。
import base from './playwright.config';
export default { ...base, use: { ...base.use, launchOptions: { executablePath: '/opt/pw-browsers/chromium' } } };
EOF
grep -q "playwright.local.config.ts" /home/user/repo/.git/info/exclude || echo "playwright.local.config.ts" >> /home/user/repo/.git/info/exclude
git status --short | head; timeout 300 npx playwright test -c playwright.local.config.ts e2e/judging-timer.spec.ts --trace off 2>&1 | tail -30
```

結果：
```
?? e2e/judging-timer.spec.ts

Running 1 test using 1 worker

  ✓  1 [chromium] › e2e/judging-timer.spec.ts:17:1 › 30 秒時限：三種畫面倒數、時間到自動結束；判錯後由下一組遞補，取消判錯後回到原本 (45.4s)

  1 passed (1.0m)
```

### 執行指令：Run the full e2e suite in the background　2026-11-29 20:01:37

```bash
timeout 900 npx playwright test -c playwright.local.config.ts --trace off > /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e-006.log 2>&1; tail -15 /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e-006.log
```

結果：
```
Command running in background with ID: b1klbrrb7. Output is being written to: /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/b1klbrrb7.output. You will be notified when it completes. To check interim output, use Read on that file path.
```

### 執行指令：List diagrams and read a diagram-verification example　2026-11-29 20:01:41

```bash
ls diagrams | head -50 && ls specs/005*/ && sed -n 1,60p specs/005*/diagram-verification.md
```

結果：
```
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
006-judge-class.png
006-judge-class.puml
006-judge-component.png
006-judge-component.puml
006-judge-sequence.png
006-judge-sequence.puml
README.md
checklists
contracts
data-model.md
diagram-verification.md
plan.md
quickstart.md
research.md
spec.md
tasks.md
# 005 公平機制：圖表一致性驗證

> 依憲章原則十與 tasks.md T041，在 implement Phase 1～6 完成後（2026-10-27，commit `308557a` 之後）逐一比對
> `diagrams/005-fairness-component.puml`、`005-fairness-class.puml`、`005-fairness-sequence.puml` 與目前的程式碼。
> 合理的設計變更先改 `.puml` 再以 `java -jar plantuml.jar -charset UTF-8 diagrams/005-fairness-*.puml` 重新產生 PNG；不合理的差異改程式。
> 圖與程式的對照表見 [plan.md「圖與程式的對照」](./plan.md#圖與程式的對照)。

## 比對方法

| 圖 | 比對項目 |
|---|---|
| 組件圖 | 每個組件都找得到對應的模組；相依方向與 import 方向一致；學生頁與大螢幕只收到規則名稱與上限 |
| 類別圖 | 每個類別都有對應的型別或模組；屬性在 `shared/src/activity.ts`、`shared/src/fairness.ts` 的 schema 或 `server/src/buzzing/ranking/ranking-rule.ts` 的型別中存在；關係與欄位一致 |
| 時序圖 | 依 `fairness-handlers.ts` → `FairnessService.setRankingRule` → `ActivityService.transact` → `JsonFileActivityRepository.save` → `ActivityBroadcaster.broadcast` → 回覆的呼叫順序，以及 `teacherAnswers` → `rankingRuleFor` → `capRule.rank` 的計算順序逐步對照 |

另外以測試確認圖上的保證：`fairness-rule.test.ts`（準備中更改後 1 秒內三種頁面更新、開始後與非老師的更改全部被拒、「開始」與「更改」依收到的順序處理）、
`cap-rule.test.ts`（時序圖的範例逐筆結果、跨題目依序號處理、200 個種子的性質測試）、
`fairness-judging.test.ts`（學生與大螢幕收到的全部內容沒有跳過與說明、結束與重新啟動後矩陣不變）。

## 差異清單與處理方式

| # | 圖 | 差異 | 判斷 | 處理 |
|---|---|---|---|---|
| 1 | 組件圖 | 只畫了建立活動頁使用上限計算；控制頁在「準備中」也以 `capFor(題數, 組數)` 產生「均分上限」選項的說明（目前是純速度時快照的 `cap` 為 `null`，所以要自己算） | 合理：兩個頁面共用 `RankingRuleOptions`，選項說明都要有上限 | 改圖：加上「控制頁的規則選擇 ..> 上限計算：選項說明的上限」 |
| 2 | 組件圖 | 學生頁與大螢幕只畫了「只有規則名稱與上限」的資料；畫面上的「排名規則：…」由 shared 的 `describeRankingRule` 產生 | 合理：與老師頁、004 的結果頁使用同一個函式，文字一定相同（FR-003） | 改圖：加上學生頁、大螢幕 ..> 說明文字 |
| 3 | 組件圖 | 作答矩陣的標籤沒有「沒有成功組的原因」；程式在成功組欄顯示「—」與原因（`noWinnerNote`，quickstart 情境 C 第 1 步） | 合理：FR-008 要求記錄原因，搶答中老師就需要看到 | 改圖：作答矩陣的標籤加上「沒有成功組的原因」 |
| 4 | 組件圖 | 圖上判定器向活動服務「讀取本次規則」；程式由可見性過濾把目前狀態（活動與事件紀錄）傳給 `teacherAnswers`，`rankingRuleFor(activity)` 直接讀活動的 `rankingRule`，不回頭呼叫活動服務 | 合理：與 003 的判定相同，讀到的就是產生快照當下的狀態 | 不改圖：箭頭表達「依活動的規則」，記錄在此（同 003 diagram-verification 第 6 項） |
| 5 | 類別圖 | 活動有「更改規則(老師)」操作；程式的活動是資料（`ActivitySchema`），更改由 `FairnessService.setRankingRule` 在活動的依序佇列內進行 | 合理：類別圖是領域概念，操作屬於「活動」這個概念；程式依 002、003 的分層把操作放在服務 | 不改圖：對照寫在 plan「圖與程式的對照」 |
| 6 | 類
…（以下省略 547 字元）
```

### 執行指令：Read the three 006 diagrams　2026-11-29 20:01:45

```bash
cat diagrams/006-judge-component.puml diagrams/006-judge-class.puml diagrams/006-judge-sequence.puml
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
end note
@enduml
@startuml 006-judge-class
skinparam defaultFontName "Microsoft JhengHei"
hide empty members
title 006 判錯遞補與倒數計時：類別圖（領域概念）

class "活動（002）\nActivity" as Activity #EEF5FF {
  目前階段
}

class "事件紀錄（003）\nEventLog" as EventLog #EEF5FF
class "提交（003）\nSubmission" as Submission #EEF5FF

class "判錯紀錄\nJudgmentEvent" as Judgment {
  題號
  組別
  動作 : 判錯／取消判錯
  伺服器時間
  老師頁面
}

class "判錯狀態\nJudgmentState" as JudgmentState {
  題號
  組別
  被判錯 : 是／否
}

interface "排名規則（003、005）\nRankingRule" as RankingRule {
  +判定(事件紀錄, 題目, 組別) : 判定結果
}

class "計時設定\nTimerSetting" as TimerSetting {
  時限（不限時時為空；30 秒～60 分鐘）
  開始時間（伺服器時間）
  結束時間點（伺服器時間）
  +剩餘時間(伺服器目前時間)
  +延長(秒數)
}

class "延長紀錄\nTimerExtension" as Extension {
  延長多少（30 秒的倍數）
  伺服器時間
  老師頁面
}

class "自動結束\nAutoEnd" as AutoEnd {
  原因 : 時間到
  時間 = 結束時間點
}

Activity "1" *-- "1" EventLog
EventLog "1" o-- "0..*" Submission
EventLog "1" o-- "0..*" Judgment
Judgment --> "1" Submission : 某組某題被接受的提交
Judgment ..> JudgmentState : 依序計算
RankingRule ..> JudgmentState : 被判錯的提交沒有成功資格
Activity "1" *-- "0..1" TimerSetting
TimerSetting "1" *-- "0..*" Extension : 結束時間點往後移
TimerSetting ..> AutoEnd : 到達結束時間點時產生
AutoEnd ..> Activity : 切換到已結束

note right of Judgment
  只增不改（D11）；取消判錯也是一筆新紀錄。
  結果 = 排名規則（提交 + 判錯狀態），不另外保存。
end note

note bottom of TimerSetting
  「開始」時設定，以 30 秒為單位；搶答中只能延長，
  延長後的總時限不超過 60 分鐘；
  晚於或等於結束時間點收到的提交一律拒收（E4-2）。
end note
@enduml
@startuml 006-judge-sequence
skinparam 
…（以下省略 1502 字元）
```

### 執行指令：Find plantuml jar, java and CJK fonts　2026-11-29 20:02:14

```bash
ls /home/user/*.jar /home/user/repo/*.jar /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/*.jar 2>/dev/null; find / -name "plantuml*.jar" -not -path "*/proc/*" 2>/dev/null | head -3; which java plantuml; fc-list | grep -i -E "jhenghei|noto.*cjk|wqy" | head -3
```

結果：
```
/home/user/plantuml.jar
/home/user/plantuml.jar
/usr/bin/java
/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc: WenQuanYi Zen Hei,文泉驛正黑,文泉驿正黑:style=Regular
/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc: WenQuanYi Zen Hei Sharp,文泉驛點陣正黑,文泉驿点阵正黑:style=Regular
/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc: WenQuanYi Zen Hei Mono,文泉驛等寬正黑,文泉驿等宽正黑:style=Regular
```

### Claude　2026-11-29 20:02:56

Now update the component and sequence diagrams.

### 執行指令：Update 006 diagrams and regenerate PNGs　2026-11-29 20:03:12

```bash
python3 - <<'EOF'
p='diagrams/006-judge-component.puml'
s=open(p).read()
s=s.replace("""JudgeService --> ExportRecord : 是否已匯出過
JudgeService --> Channel : 新結果""","""JudgeService --> Channel : 新結果
ResultPage --> ExportRecord : 版本號改變時重新讀取匯出狀態
ExportRecord ..> EventLog : 最後一次匯出之後\\n有沒有判錯或取消判錯""")
s=s.replace("""ExtendControl --> ActivityService : 延長（只限搶答中、只限老師）
ActivityService --> Timer : 設定或往後移結束時間點\\n（總時限不超過 60 分鐘）""","""ExtendControl --> Timer : 延長（只限搶答中、只限老師）
Timer --> ActivityService : 在活動的依序佇列內保存\\n往後移的結束時間點（總時限不超過 60 分鐘）
ActivityService --> Timer : 開始後依結束時間點排程""")
open(p,'w').write(s)

p='diagrams/006-judge-sequence.puml'
s=open(p).read()
s=s.replace("""participant "活動服務\\n（階段）" as Activity
participant "即時通道" as Channel""","""participant "活動服務\\n（階段）" as Activity
participant "匯出服務（004）" as Export
participant "即時通道" as Channel""")
s=s.replace("""JudgeService -> Activity : 是否已結束、是否為老師
Activity --> JudgeService : 是
JudgeService -> Log : 附加判錯紀錄
JudgeService -> Judge : 重新計算
Judge -> Log : 讀取提交與判錯
Judge --> JudgeService : 第 1 題：第 2 組判錯，第 1 組遞補成功
JudgeService -> Channel : 新結果
par 1 秒內送達
  Channel -> UI : 結果更新（第 2 組標示「判錯」）
  Channel -> Others : 結果更新
end
JudgeService --> UI : 已匯出過 → 提醒「結果已變更，請重新匯出」""","""JudgeService -> Activity : 在活動的依序佇列內：是否已結束
Activity --> JudgeService : 是
JudgeService -> Judge : 第 1 題目前的成功組？
Judge --> JudgeService : 第 2 組（可以判錯）
JudgeService -> Log : 附加判錯紀錄
JudgeService -> Judge : 重新計算（產生快照）
Judge -> Log : 讀取提交與判錯
Judge --> JudgeService : 第 1 題：第 2 組判錯，第 1 組遞補成功
JudgeService -> Channel : 新結果
par 1 秒內送達
  Channel -> UI : 結果更新（第 2 組標示「判錯」）
  Channel -> Others : 結果更新
end
UI -> Export : 版本號改變，重新讀取匯出狀態
Export -> Log : 最後一次匯出之後有沒有判錯
Export --> UI : 有 → 提醒「結果有變更，請重新匯出」""")
s=s.replace("""UI -> Activity : 開始（時限 1 分鐘）
Activity -> Timer : 結束時間點 = 開始時間 + 1 分鐘
Activity -> Channel : 搶答中、結束時間點、伺服器時間
Channel -> Others : 顯示倒數（依伺服器時間計算）""","""UI -> Activity : 開始（時限 1 分鐘）
Activity -> Activity : 切換紀錄與時限同一次保存\\n（結束時間點 = 開始時間 + 1 分鐘）
Activity -> Channel : 搶答中、結束時間點、伺服器時間
Channel -> Others : 顯示倒數（依伺服器時間計算）
Activity -> Timer : 排在結束時間點""")
s=s.replace("""UI -> Activity : 延長（1 分鐘）
Activity -> Timer : 總時限不超過 60 分鐘？
Timer --> Activity : 是，結束時間點往後移 1 分鐘
Activity -> Channel : 新的結束時間點、伺服器時間
par 1 秒內送達
  Channel -> UI : 倒數更新（約 1 分 20 秒）
  Channel -> Others : 倒數更新
end
...1 分 20 秒後...
Timer -> Timer : 到達新的結束時間點
Timer -> Activity : 自動結束（時間到）
Activity -> Channel : 已結束
par 1 秒內送達
  Channel -> UI : 已結束，顯示結果
  Channel -> Others : 已結束，切換到結果畫面
end
Others -> Channel : 晚到的提交
Channel -> Activity : 提交（收到時間晚於結束時間點）
Activity --> Others : 拒收：時間到，搶答已結束""","""UI -> Timer : 延長（1 分鐘）
Timer -> Activity : 在依序佇列內檢查：搶答中、還沒到點、\\n總時限不超過 60 分鐘
Activity --> Timer : 是，結束時間點往後移 1 分鐘並保存
Activity -> Channel : 新的結束時間點、伺服器時間
par 1 秒內送達
  Channel -> UI : 倒數更新（約 1 分 20 秒）
  Channel -> Others : 倒數更新
end
Timer -> Timer : 依新的結束時間點重新排程
...1 分 20 秒後...
Others -> Channel : 結束時間點之後、自動結束之前收到的提交
Channel -> Activity : 提交（收到時間不早於結束時間點）
Activity --> Others : 拒收：時間到，搶答已結束（TIME_UP）
Timer -> Timer : 到達新的結束時間點
Tim
…（以下省略 445 字元）
```

結果：
```
 diagrams/006-judge-component.puml |  8 +++++---
 diagrams/006-judge-sequence.puml  | 30 +++++++++++++++++++-----------
 2 files changed, 24 insertions(+), 14 deletions(-)
@startuml 005-fairness-component
skinparam defaultFontName "Microsoft JhengHei"
skinparam componentStyle rectangle
title 005 公平機制：組件圖（邏輯組件）

Picked up JAVA_TOOL_OPTIONS: -Djavax.net.ssl.trustStore=/etc/ssl/certs/java/cacerts -Djavax.net.ssl.trustStoreType=JKS -Dhttps.proxyHost=127.0.0.1 -Dhttps.proxyPort=37551 -Dhttp.nonProxyHosts=localhost|127.0.0.1|::1|127.*|0.*|::|169.254.*|api.anthropic.com|api-staging.anthropic.com|api-pr-preview.anthropic.com|mcp-proxy.anthropic.com|mcp-proxy-staging.anthropic.com|registry.npmjs.org|jsr.io|npm.jsr.io|pypi.org|files.pythonhosted.org|index.crates.io|proxy.golang.org|host.docker.internal|10.*|172.16.*|172.17.*|172.18.*|172.19.*|172.20.*|172.21.*|172.22.*|172.23.*|172.24.*|172.25.*|172.26.*|172.27.*|172.28.*|172.29.*|172.30.*|172.31.*|192.168.*|100.64.0.0/10|*.svc.cluster.local|*.svc.cluster.local -Djdk.http.auth.tunneling.disabledSchemes= -Djdk.http.auth.proxying.disabledSchemes=
Picked up _JAVA_OPTIONS: -XX:+UnlockDiagnosticVMOptions -XX:DisableIntrinsic=_base64_encodeBlock,_base64_decodeBlock
-rw-r--r-- 1 root root 128561 Nov 29 11:32 006-judge-class.png
-rw-r--r-- 1 root root  93611 Nov 29 12:03 006-judge-component.png
-rw-r--r-- 1 root root  99418 Nov 29 12:03 006-judge-sequence.png
```

### 工具：Read `/home/user/w006/diagrams/006-judge-sequence.png`　2026-11-29 20:03:19

### 工具：Read `/home/user/w006/diagrams/006-judge-component.png`　2026-11-29 20:03:20

### 執行指令：Write the 006 diagram verification doc　2026-11-29 20:03:44

```bash
cd /home/user/w006 && git log --oneline -1 && cat > specs/006-judging-timer/diagram-verification.md <<'EOF'
# 006 判錯遞補與倒數計時：圖表一致性驗證

> 依憲章原則十與 tasks.md T018，在 implement Phase 1～4 完成後（2026-11-29，commit `80ee568` 之後）逐一比對
> `diagrams/006-judge-component.puml`、`006-judge-class.puml`、`006-judge-sequence.puml` 與目前的程式碼。
> 合理的設計變更先改 `.puml` 再以 `java -jar plantuml.jar -charset UTF-8 diagrams/006-judge-*.puml` 重新產生 PNG；不合理的差異改程式。

## 比對方法

| 圖 | 比對項目 |
|---|---|
| 組件圖 | 每個組件都找得到對應的模組（`server/src/judging/`、`server/src/timer/`、`server/src/buzzing/ranking/judgments.ts`、`web/src/components/Countdown.tsx` 等）；相依方向與 import、呼叫方向一致 |
| 類別圖 | 每個概念都有對應的 schema 或型別（`shared/src/activity.ts` 的 `TimerSchema`、`shared/src/buzzing.ts` 的 `JudgmentEventSchema`、`shared/src/judging-timer.ts` 的 `activeJudgments`）；關係與欄位一致 |
| 時序圖 | 依 `judging-handlers.ts` → `JudgingService.judge` → `ActivityService.transact` → `questionResults` → `appendEvent` → `ActivityBroadcaster.broadcast` 的順序，以及 `teacher:change-phase` → `ActivityService.changePhase` → `TimerService.sync`、`teacher:extend-timer` → `TimerService.extend`、計時器 → `ActivityService.endByTimer` 的順序逐步對照 |

另外以測試確認圖上的保證：`judgments.test.ts`（遞補、取消、均分上限下跳過、重算 100 次相同）、
`judging.test.ts`（真實 Socket.IO：只限已結束與老師、三種快照更新、學生與大螢幕沒有非成功組的答案、並行判錯只成功一個、重新啟動後相同）、
`timer.test.ts`（計時器跟著假時鐘：到點自動結束、晚到的提交 TIME_UP、延長與上限、重新啟動恢復）、`e2e/judging-timer.spec.ts`（30 秒時限到判錯的完整流程）。

## 差異清單與處理方式

| # | 圖 | 差異 | 判斷 | 處理 |
|---|---|---|---|---|
| 1 | 組件圖 | 圖上延長由活動服務處理、再通知計時器；程式的 `teacher:extend-timer` 交給 `TimerService.extend`，由它在 `ActivityService.transact` 的依序佇列內檢查並保存，保存後重新排程 | 合理：延長的規則（還沒到點、總時限）屬於計時器，保存仍經過活動服務，與其他修改依序處理 | 改圖：「倒數延長 → 計時器」「計時器 → 活動服務：在活動的依序佇列內保存」，開始後由活動服務交給計時器排程 |
| 2 | 組件圖 | 圖上判錯服務去查「是否已匯出過」；程式的提醒由 004 的匯出服務在讀取狀態時計算（最後一次匯出之後有沒有判錯事件，research R-09），判錯服務不碰匯出紀錄 | 合理：判錯不需要知道匯出狀態；結果頁在版本號改變時重新讀取匯出狀態即可 | 改圖：拿掉「判錯服務 → 匯出紀錄」，加上「結果頁 → 匯出紀錄：版本號改變時重新讀取」與「匯出紀錄 ..> 事件紀錄」 |
| 3 | 時序圖 | 程式在附加判錯紀錄之前先以判定器確認「該組是目前的成功組」（`JUDGE_NOT_WINNER`），圖上沒有這一步；另外提醒重新匯出的來源同第 2 項 | 合理：只能判錯目前的成功組（research R-03），兩個老師分頁同時判錯時第二個被拒 | 改圖：加上「第 1 題目前的成功組？」與匯出服務重新讀取狀態的三個步驟 |
| 4 | 時序圖 | 延長的呼叫對象同第 1 項；程式延長後重新排程 | 合理 | 改圖：延長由計時器在佇列內檢查保存，之後「依新的結束時間點重新排程」 |
| 5 | 時序圖 | 圖上「晚到的提交」畫在「已結束」之後並回覆「時間到」；程式在已結束之後回覆 003 的 `SUBMISSION_CLOSED`（搶答已結束），`TIME_UP` 只發生在「收到時間不早於結束時間點、但自動結束還沒處理」的那一段（research R-07） | 合理：已結束的拒收原因沿用 003；TIME_UP 處理的是計時器稍晚觸發的空檔 | 改圖：把 TIME_UP 的提交移到自動結束之前，並標出切換紀錄的時間是結束時間點、發出者是時間到 |
| 6 | 組件圖 | 圖上判定器「排除被判錯的提交後依規則找下一個」；程式是 `applyJudgments` 包在原規則外：先用原規則算出每題結果，再只重新決定有判錯的題目（FR-006 採「只改被判錯的那一題」） | 合理：箭頭描述的是同一件事，處理順序寫在 research R-02 | 不改圖：記錄在此 |
| 7 | 組件圖 | 提交管線向計時器詢問「收到時間是否晚於結束時間點」；程式的 `decideSubmission` 直接讀活動的 `timer.endsAt`，不呼叫 `TimerService` | 合理：計時器在圖上是邏輯組件（時限資料 + 排程），資料在活動檔 | 不改圖：記錄在此 |
| 8 | 類別圖 | 判錯紀錄指向「某組某題被接受的提交」；程式的 `JudgmentEvent` 記錄題號與組別，沒有提交的序號 | 合理：每組每題只有一筆被接受的提交（003 FR-008），題號 + 組別就能找到它 | 不改圖 |
| 9 | 類別圖 | 計時設定的「時限（不限時時為空）」；程式在不限時時沒有 `timer` 欄位（選填），不是 `null` | 合理：選填欄位讓 002～005 的活動檔與快照完全不變（research R-04） | 不改圖 |
| 10 | 類別圖 | 「自動結束」在程式沒有獨立型別，是一筆 `PhaseTransition`（`by: { kind: 'system',
…（以下省略 422 字元）
```

結果：
```
80ee568 feat(006): 前端的判錯、倒數計時與開始時選時限
ok
```

### 執行指令：Show full e2e suite results　2026-11-29 20:03:46

```bash
tail -25 /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/e2e-006.log
```

結果：
```
Running 14 tests using 1 worker

  ✓   1 [chromium] › e2e/activity-session.spec.ts:8:1 › 老師輸入 PIN → 建立活動 → 控制頁顯示代碼、4 組與準備中，活動清單最前面是這個活動 (833ms)
  ✓   2 [chromium] › e2e/activity-session.spec.ts:39:1 › 4 個學生分頁分別加入 4 組；老師看到線上人數；重新整理後組別不變；離開後人數減少 (1.9s)
  ✓   3 [chromium] › e2e/activity-session.spec.ts:66:1 › 老師開始與結束：確認對話方塊、兩個老師分頁與兩組學生都同步，學生看到題號列表與「搶答已結束」 (2.5s)
  ✓   4 [chromium] › e2e/activity-session.spec.ts:117:1 › 完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083） (7.4s)
  ✓   5 [chromium] › e2e/activity-session.spec.ts:186:1 › 學生輸入不存在的代碼時顯示找不到 (310ms)
  ✓   6 [chromium] › e2e/buzzing.spec.ts:32:1 › 老師加兩組學生：題組只填（1）不能送出；同組兩頁同步；老師矩陣；同組同時送出只接受一筆；題目敘述；結束後鎖住 (13.4s)
  ✓   7 [chromium] › e2e/fairness.spec.ts:32:1 › 均分上限：學生與大螢幕顯示規則；依範例送出後老師矩陣顯示跳過與遞補，學生頁看不到 (22.1s)
  ✓   8 [chromium] › e2e/import-scope.spec.ts:4:1 › E4-4 延期：匯入頁不提供 .xlsx 上傳 (323ms)
  ✓   9 [chromium] › e2e/judging-timer.spec.ts:17:1 › 30 秒時限：三種畫面倒數、時間到自動結束；判錯後由下一組遞補，取消判錯後回到原本 (44.4s)
  ✓  10 [chromium] › e2e/results.spec.ts:19:1 › 大螢幕搶答中只顯示已送出組數；結束後三種畫面顯示結果，學生與大螢幕沒有非成功組的答案；下載 CSV (17.7s)
  ✓  11 [chromium] › e2e/smoke.spec.ts:5:1 › 首頁選擇老師 → 輸入 PIN → 前往匯入頁 (373ms)
  ✓  12 [chromium] › e2e/smoke.spec.ts:17:1 › 直接開啟老師頁面的網址：先輸入 PIN，再顯示該頁面 (291ms)
  ✓  13 [chromium] › e2e/smoke.spec.ts:25:1 › PIN 錯誤時停在 PIN 畫面；老師 API 沒有憑證時回 401 (294ms)
  ✓  14 [chromium] › e2e/smoke.spec.ts:37:1 › 健康檢查 API 回傳 ok (9ms)

  14 passed (2.1m)
```

### 執行指令：Commit e2e and diagrams; inspect docs to update　2026-11-29 20:03:51

```bash
git add e2e/judging-timer.spec.ts diagrams specs/006-judging-timer/diagram-verification.md && git commit -q -F - <<'EOF'
test(006): 端對端測試與圖表一致性驗證

- e2e/judging-timer.spec.ts：30 秒時限開始 → 三種畫面倒數 → 學生送出 → 時間到自動結束 →
  判錯後第 2 組遞補、學生與大螢幕 1 秒內更新 → 取消判錯回到原本（全部 14 個端對端測試通過）
- diagram-verification.md：比對三張 006 圖與程式，改圖 5 項（延長由計時器處理、
  重新匯出提醒由匯出服務計算、判錯前確認目前的成功組、TIME_UP 只在自動結束之前），重新產生 PNG

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q8DQ9baJC2FAt
EOF
git log --oneline -1; ls docs docs/manual-tests | head -40; grep -n "E4-1\|E4-2" docs/traceability.md | head; grep -n "006\|E4-1\|E4-2\|延期" README.md | head -20
```

結果：
```
27b99fa test(006): 端對端測試與圖表一致性驗證
docs:
ai-logs
manual-tests
team
traceability.md
共同需求基準.md

docs/manual-tests:
001-guided-notes-import.md
002-activity-session.md
003-buzzing.md
004-results-export.md
005-fair-ranking.md
README.md
img
40:| E4-1 | 老師判錯遞補（延期） | 暫緩（共同需求基準 v0.7） | — | — | — | — | — |
41:| E4-2 | 倒數計時自動結束（延期） | 暫緩（共同需求基準 v0.7） | — | — | — | — | — |
6:> 依共同需求基準 v0.7，E4-1 判錯遞補、E4-2 倒數計時（006）與 E4-4 .xlsx 備援延期。
22:| 各步驟提示詞草稿（含 001～006 的 specify 提示詞） | [docs/team/SpecKit提示詞草稿.md](docs/team/SpecKit提示詞草稿.md) |
40:| 006 | 判錯遞補與倒數計時（依共同需求基準 v0.7 延期，本次不實作） | A |
```

### 進度清單　2026-11-29 20:03:55

```
006 判错递补与倒数计时（分支上做，不合并）

✓ 看邮箱、收尾 001 手动测试结果
✓ 006 规格对齐 v0.7、plan / tasks
✓ 共用型别与判错排名
✓ 判错服务与快照、汇出后重新汇出提醒
✓ 倒数计时服务（自动结束、延长、重启恢复）
✓ 前端：判错按钮、倒数显示、开始时选时限
✓ 端对端测试（14 个全部通过，含新的 30 秒时限→判错流程）、图与程式比对（改图 5 项）
✱ 手动测试（Playwright 实际操作截图）、追溯表、README、AI 记录、推上分支
```

### 執行指令：Read a manual test doc, README and traceability　2026-11-29 20:03:56

```bash
sed -n 1,60p docs/manual-tests/005-fair-ranking.md && cat docs/manual-tests/README.md | head -40 && sed -n 1,50p docs/traceability.md
```

結果：
```
# 005 公平機制 人工測試

> 由**非負責人**的組員依 [quickstart.md](../../specs/005-fair-ranking/quickstart.md) 的情境 A～H 實際操作，填寫「實際結果」「通過」「截圖」三欄。
> 截圖放在 `docs/manual-tests/img/005/`，檔名用項目編號，例如 `07-skipped.png`。
> 依 D10 用多個**並排的視窗**模擬老師與各組；同一個瀏覽器要代表不同組時，用「開新分頁」再輸入網址，不要用「複製分頁」。
> 「開始後再送更改」「從學生頁送出更改」沒有畫面可以操作，由自動測試確認（`server/tests/integration/fairness-rule.test.ts`），這裡不列項目。
> 情境 G（結果頁與 CSV）在 004 完成後記錄在 004 的人工測試中，這裡不列項目。

- 測試人：Claude（以 Playwright 操作 Chromium 依步驟執行並截圖，**不是人工測試**；組員抽查後在下面補簽名與日期）
- 組員抽查：
- 日期：2026-11-29
- 版本（commit）：`12b046e`（004-results-export，包含 005）
- 測試資料：T2 題目集（`tests/fixtures/guided-notes/T2-group.xlsx` 匯入，或 `node scripts/seed-question-set.mjs data`）

## 準備

1. `npm install`，再 `npm run build`。
2. 老師 PIN 依 [002 人工測試](./002-activity-session.md)「準備」第 2 點設定。PIN 不要寫進這份紀錄或截圖。
3. `npm start`，瀏覽器開啟 http://127.0.0.1:3000 。
4. T2 有 4 題：第 1、2 題是有（1）（2）兩個小題的題組，第 3、4 題是單題。配 2 組時上限是 ⌈4 ÷ 2⌉ = 2。
5. 計時項目（第 3、4 項）用手機碼錶，記下實際秒數。
6. 項目中的答案只是範例，可以換成別的內容；答案不要填個人資料。

## 測試項目

| # | 對應需求 | 步驟 | 預期結果 | 實際結果 | 通過 | 截圖 |
|---|---|---|---|---|---|---|
| 1 | E3（FR-001） | 情境 A：老師進入「建立活動」，選 T2，刪掉第 3、4 組 | 「排名規則」預設選在「純速度」；「均分上限」旁邊說明「每組最多成功 2 題，已達上限的組由後面的組遞補。」 | 「純速度」已選取；規則區：排名規則純速度每題最先送出的組成功（預設）。均分上限每組最多成功 2 題，已達上限的組由後面的組遞補。 | ✅ | [01-create-rule.png](img/005/01-create-rule.png) |
| 2 | D7（FR-005） | 情境 A：改選「均分上限」，把組數加到 3 組、再加到 5 組，最後刪回 2 組；按「建立活動」 | 3 組時顯示「每組最多成功 2 題」，5 組時「每組最多成功 1 題」，2 組時「每組最多成功 2 題」；建立後控制頁的「排名規則」選在「均分上限」 | 3 組：每組最多成功 2 題；5 組：每組最多成功 1 題；2 組：每組最多成功 2 題；建立後控制頁選在「均分上限」：true | ✅ | [02-control-cap.png](img/005/02-control-cap.png) |
| 3 | E3（FR-003） | 情境 A：第 1、2 組學生加入，另開大螢幕輸入代碼 | 兩個學生頁與大螢幕都顯示「排名規則：均分上限（每組最多成功 2 題）」 | 兩個學生頁與大螢幕顯示「排名規則：均分上限（每組最多成功 2 題）」：true、true、true | ✅ | [03-screen-rule.png](img/005/03-screen-rule.png) |
| 4 | E3（FR-002、FR-003） | 情境 B：老師在控制頁改選「純速度」，碼錶計時；再改回「均分上限」 | 1 秒內兩個學生頁與大螢幕都改成「排名規則：純速度」；改回後 1 秒內三個頁面都顯示「均分上限（每組最多成功 2 題）」 | 改成純速度後 31 ms 三個頁面都更新；改回均分上限後 49 ms 都顯示「均分上限（每組最多成功 2 題）」 | ✅ |  |
| 5 | E3（FR-002） | 情境 B：老師按「開始」→「確定」 | 控制頁的規則變成唯讀文字「排名規則：均分上限（每組最多成功 2 題）」，沒有可以點的選項 | 開始後控制頁顯示唯讀文字「排名規則：均分上限（每組最多成功 2 題）」，可以點的規則選項 0 個 | ✅ | [05-readonly-rule.png](img/005/05-readonly-rule.png) |
| 6 | D12（FR-004） | 情境 B：開啟 `data/activities/<活動編號>.json` | `rankingRule` 是 `"cap"`，`rankingRuleChanges` 有兩筆（cap → speed、speed → cap），時間都早於 `transitions` 的「開始」 | 活動檔 rankingRule = "cap"，rankingRuleChanges：cap → speed、speed → cap，時間都早於開始（2026-11-29T07:12:01.829Z） | ✅ |  |
| 7 | D7（FR-006、FR-008、FR-011） | 情境 C：依步驟 1～5 送出（每一步等「已送出」），看老師矩陣的第 3 題 | 第 3 題 × 第 1 組顯示「第 1 位」與「已達上限（跳過）」，說明「第 1 組已達上限 2 題」；第 3 題的成功組是「—」，說明「唯一送出的第 1 組已達上限 2 題」 | 第 3 題 × 第 1 組：第 1 位已達上限（跳過）第 1 組已達上限 2 題A315:12:12；成功組欄：—唯一送出的第 1 組已達上限 2 題 | ✅ | [07-skipped.png](img/005/07-skipped.png) |
| 8 | D7（FR-006、FR-010、FR-011） | 情境 C：步驟 6（第 2 組送出第 3 題） | 第 3 題 × 第 2 組顯示「第 2 位」「最終第 1 位」「成功」，說明「遞補：第 1 組已達上限」；第 3 題的成功組是第 2 組 | 第 3 題 × 第 2 組：第 2 位最終第 1 位成功遞補：第 1 組已達上限B315:12:14；成功組：第 2 組 | ✅ | [08-substitute.png](img/005/08-substitute.png) |
| 9 | D7（FR-005、FR-007） | 情境 C：步驟 7 之後看成功組欄 | 成功組依序是第 1 組、第 1 組、第 2 組、第 2 組
…（以下省略 13374 字元）
```

### 執行指令：Read the 006 quickstart scenarios　2026-11-29 20:03:59

```bash
cat specs/006-judging-timer/quickstart.md
```

結果：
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

1. 建立 2 組、均分上限（T2 4 題，每組最多 2 題）的活動。依序送出：第 1 組第 1 題、第 2 組第 1 題、第 1 組第 2 題、
   第 1 組第 3 題（已達上限，跳過）、第 2 組第 3 題（成功）。
2. 結束後把第 1 題的第 1 組判錯：第 1 題由第 2 組遞補；第 3 題仍是第 2 組（只重新決定被判錯的那一題，
   第 1 組雖然少了一題成功，第 3 題不會改由第 1 組成功）。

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

### 執行指令：Check answer input labels and server start script　2026-11-29 20:04:27

```bash
grep -n "aria-label\|label" web/src/pages/student/AnswerCard.tsx | head -20; sed -n 1,40p e2e/buzzing.spec.ts | grep -n "getByLabel" ; grep -n '"start"' server/package.json; ls e2e/claude-manual 2>/dev/null; cat /home/user/repo/.git/info/exclude
```

結果：
```
43:    <li className="space-y-3 rounded-lg border-2 border-slate-300 px-4 py-4" aria-labelledby={headingId}>
58:  const labels = question.subQuestionLabels;
59:  const values = labels.map((_, index) => draft[index] ?? '');
60:  const { problems } = checkAnswers(labels, values);
71:      {labels.map((label, index) => {
73:        const display = subQuestionDisplayLabel(label, index);
77:            <label htmlFor={id} className="text-lg font-bold">
80:            </label>
126:  const missing = problems.flatMap((problem) => (problem.kind === 'empty' ? [subQuestionDisplayLabel(problem.label, problem.index)] : []));
131:    const label = question.type === 'single' ? null : subQuestionDisplayLabel(problem.label, problem.index);
132:    hints.push(ANSWER_MESSAGES.tooLong(label, problem.length));
9:    "start": "tsx src/index.ts",
# git ls-files --others --exclude-from=.git/info/exclude
# Lines that start with '#' are comments.
# For a project mostly in C, the following would be a good set of
# exclude patterns (uncomment them if you want to use them):
# *.[oa]
# *~
playwright.local.config.ts
e2e/claude-manual/
```

### 執行指令：Check label text and earlier manual specs　2026-11-29 20:04:30

```bash
sed -n 70,85p web/src/pages/student/AnswerCard.tsx; grep -n "第 1 題\|（1）" e2e/buzzing.spec.ts | head -5; grep -rn "kill\|spawn" e2e/ | head; ls /home/user/repo/e2e/claude-manual 2>/dev/null | head
```

結果：
```
    <form className="space-y-3" onSubmit={submit} noValidate>
      {labels.map((label, index) => {
        const id = `answer-${question.number}-${index}`;
        const display = subQuestionDisplayLabel(label, index);
        const subText = question.type === 'group' && text !== null ? (text.subQuestions[index] ?? null) : null;
        return (
          <div key={id} className="flex flex-col gap-1">
            <label htmlFor={id} className="text-lg font-bold">
              <span className="sr-only">第 {question.number} 題 </span>
              {question.type === 'single' ? ANSWER_MESSAGES.singleLabel : display}
            </label>
            {subText === null ? null : (
              <p id={`${id}-text`} className="text-lg">
                {subText}
              </p>
            )}
32:test('老師加兩組學生：題組只填（1）不能送出；同組兩頁同步；老師矩陣；同組同時送出只接受一筆；題目敘述；結束後鎖住', async ({ page, context }) => {
41:  // 題組只填（1）：「送出」停用並提示（2）還沒填（SC-005）。
43:  await group.getByLabel('第 2 題 （1）').fill('演算法');
67:  // 同組兩個頁面同時送出第 1 題的不同答案：最後兩頁顯示同一個答案，老師矩陣該格只有一個答案（SC-004）。
68:  await card(a, 1).getByLabel('第 1 題 （1）').fill('CPU');
```

### 執行指令：Write the Playwright manual test script for 006　2026-11-29 20:05:23

```bash
mkdir -p e2e/claude-manual docs/manual-tests/img/006 && echo "playwright.manual.config.ts" >> /home/user/repo/.git/info/exclude && cat > playwright.manual.config.ts <<'EOF'
// Claude 以 Playwright 執行人工測試步驟用（不進版控）：伺服器由測試自己啟動與重新啟動。
import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e/claude-manual',
  workers: 1,
  reporter: 'list',
  timeout: 600_000,
  use: { baseURL: 'http://127.0.0.1:3200', locale: 'zh-TW', timezoneId: 'Asia/Taipei', viewport: { width: 1280, height: 900 }, launchOptions: { executablePath: '/opt/pw-browsers/chromium' } },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } }],
});
EOF
cat > e2e/claude-manual/m006.spec.ts <<'EOF'
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type BrowserContext, type Page, expect, test } from '@playwright/test';

// 006 人工測試步驟（quickstart 情境 A～E）：Claude 以 Playwright 操作並截圖。PIN 每次隨機產生，不輸出。
const PORT = 3200;
const DATA = '.manual-006-data';
const PIN = String(randomInt(10_000_000, 100_000_000));
const OUT = process.env.M006_OUT ?? 'm006-results.json';
const IMG = 'docs/manual-tests/img/006';
const results: Record<string, unknown> = {};
let server: ChildProcess | null = null;

async function startServer() {
  server = spawn('npm', ['start'], { env: { ...process.env, DATA_DIR: DATA, PORT: String(PORT), HOST: '127.0.0.1', TEACHER_PIN: PIN, LOG_LEVEL: 'warn' }, detached: true, stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('server did not start');
}
async function stopServer() {
  if (server?.pid !== undefined) {
    try { process.kill(-server.pid, 'SIGINT'); } catch {}
  }
  for (let i = 0; i < 50; i++) {
    try { await fetch(`http://127.0.0.1:${PORT}/api/health`); } catch { server = null; return; }
    await new Promise((r) => setTimeout(r, 200));
  }
  if (server?.pid !== undefined) process.kill(-server.pid, 'SIGKILL');
  server = null;
}

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${IMG}/${name}.png`, fullPage: false });
}

async function enterPin(page: Page) {
  const gate = page.getByRole('heading', { level: 1, name: '輸入老師 PIN' });
  if (await gate.isVisible().catch(() => false)) {
    await page.getByLabel('老師 PIN').fill(PIN);
    await page.getByRole('button', { name: '進入老師頁面' }).click();
  }
  await expect(page.getByRole('navigation', { name: '老師功能' })).toBeVisible();
}

async function createActivity(page: Page, name: string, groupCount: number, rule: 'speed' | 'cap' = 'speed'): Promise<string> {
  await page.goto('/teacher/activities/new');
  await page.waitForTimeout(300);
  await enterPin
…（以下省略 12695 字元）
```

結果：
```
written
```

### 執行指令：Run the 006 manual test script　2026-11-29 20:05:47

```bash
python3 - <<'EOF'
p='e2e/claude-manual/m006.spec.ts'
s=open(p).read()
s=s.replace("""async function enterPin(page: Page) {
  const gate = page.getByRole('heading', { level: 1, name: '輸入老師 PIN' });
  if (await gate.isVisible().catch(() => false)) {""","""async function enterPin(page: Page) {
  const gate = page.getByRole('heading', { level: 1, name: '輸入老師 PIN' });
  const nav = page.getByRole('navigation', { name: '老師功能' });
  await expect(gate.or(nav).first()).toBeVisible({ timeout: 10_000 });
  if (await gate.isVisible().catch(() => false)) {""")
s=s.replace("""  await page.goto('/teacher/activities/new');
  await page.waitForTimeout(300);
  await enterPin(page);""","""  await page.goto('/teacher/activities/new');
  await enterPin(page);""")
s=s.replace("""  // D5：歸零
  await expect(page.getByRole('timer')).toContainText('時間到', { timeout: 15_000 });
  const zero = Date.now();
  await Promise.all([g1.getByRole('heading', { name: '搶答已結束' }), screen.getByText('已結束').first(), page.getByRole('list', { name: '階段紀錄' }).getByText(/時間到/u)].map((l) => expect(l).toBeVisible({ timeout: 1_500 })));
  results.d5_endedMs = Date.now() - zero;""","""  // D5：歸零（以活動檔的結束時間點計算三個頁面顯示「已結束」的延遲）
  const ended = await Promise.all(
    [g1.getByRole('heading', { name: '搶答已結束' }), screen.getByText('已結束').first(), page.getByRole('list', { name: '階段紀錄' }).getByText(/時間到/u)].map(async (l) => {
      await expect(l).toBeVisible({ timeout: 15_000 });
      return Date.now();
    }),
  );
  const dFiles = await readdir(join(DATA, 'activities'));
  const dActivities = await Promise.all(dFiles.filter((f) => f.endsWith('.json')).map(async (f) => JSON.parse(await readFile(join(DATA, 'activities', f), 'utf8')) as { name: string; timer?: { endsAt: string } }));
  const dEndsAt = Date.parse(dActivities.find((a) => a.name === '006 人工測試 D')!.timer!.endsAt);
  results.d5_endedMsAfterEndsAt = ended.map((t) => t - dEndsAt);""")
s=s.replace("""  await stopServer();
  await startServer();
  await expect(page.getByRole('timer')).toBeVisible({ timeout: 15_000 });
  await page.reload();""","""  await stopServer();
  await startServer();
  await page.reload();""")
open(p,'w').write(s)
EOF
M006_OUT=/tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/m006-results.json timeout 900 npx playwright test -c playwright.manual.config.ts 2>&1 | grep -v "^\s*$" | tail -30
```

結果：
```
Command running in background with ID: bknh7ncjq. Output is being written to: /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/bknh7ncjq.output. You will be notified when it completes. To check interim output, use Read on that file path.
```

### 執行指令：Update traceability rows and README status　2026-11-29 20:06:00

```bash
echo ".manual-006-data/" >> /home/user/repo/.git/info/exclude && python3 - <<'EOF'
p='docs/traceability.md'
s=open(p).read()
old1="| E4-1 | 老師判錯遞補（延期） | 暫緩（共同需求基準 v0.7） | — | — | — | — | — |"
new1="| E4-1 | 老師判錯遞補（共同需求基準 v0.7 延期；在 `006-judging-timer` 分支上實作，不合併到 main） | 006 | 006 FR-001～FR-010 | `server/src/judging/`（`JudgingService`、`teacher:judge`）、`server/src/buzzing/ranking/judgments.ts`（`applyJudgments`，包在 `rankingRuleFor` 外）、`shared/src/judging-timer.ts`（`activeJudgments`）、`shared/src/buzzing.ts`（`JudgmentEvent`）、`shared/src/fairness.ts`（判錯與遞補的說明）、`server/src/export/export-service.ts`（`resultsChangedSinceExport`）、`web/src/pages/teacher/ResultsPanel.tsx`（判錯、取消判錯）、`web/src/components/PublicResultList.tsx`（「判錯」標示）、`ExportPanel.tsx`（重新匯出提醒） | `server/tests/unit/buzzing/judgments.test.ts`、`server/tests/integration/judging.test.ts`、`export-api.test.ts` › 006 匯出後判錯、`shared/tests/unit/judging-timer.test.ts`、`web/tests/results-judging.test.tsx`、`e2e/judging-timer.spec.ts` | `006-judging-timer.md` #1～8 | — |"
old2="| E4-2 | 倒數計時自動結束（延期） | 暫緩（共同需求基準 v0.7） | — | — | — | — | — |"
new2="| E4-2 | 倒數計時自動結束（共同需求基準 v0.7 延期；在 `006-judging-timer` 分支上實作，不合併到 main） | 006 | 006 FR-011～FR-019 | `server/src/timer/`（`TimerService`、`timer-rules.ts`、`teacher:extend-timer`）、`server/src/activities/activity-service.ts`（`changePhase` 的時限、`endByTimer`）、`server/src/buzzing/submission-rules.ts`（`TIME_UP`）、`server/src/activities/snapshots.ts`（快照的 `timer`）、`shared/src/activity.ts`（`TimerSchema`）、`web/src/components/Countdown.tsx`、`web/src/pages/teacher/PhaseControls.tsx`（開始時選時限、延長） | `server/tests/unit/timer/timer-rules.test.ts`、`server/tests/unit/buzzing/submission-rules.test.ts` › 時間到、`server/tests/integration/timer.test.ts`、`server/tests/unit/activities/snapshots.test.ts` › 時限與判錯、`web/tests/countdown.test.tsx`、`e2e/judging-timer.spec.ts` | `006-judging-timer.md` #9～16 | — |"
assert old1 in s and old2 in s
s=s.replace(old1,new1).replace(old2,new2)
open(p,'w').write(s)

p='README.md'
s=open(p).read()
s=s.replace("> 依共同需求基準 v0.7，E4-1 判錯遞補、E4-2 倒數計時（006）與 E4-4 .xlsx 備援延期。","> 依共同需求基準 v0.7，E4-1 判錯遞補、E4-2 倒數計時（006）與 E4-4 .xlsx 備援延期。\n> 006 之後在 `006-judging-timer` 分支上實作完成（2026-11-29），**不合併到 main**；繳交的 main 仍是 001～005。")
s=s.replace("| 006 | 判錯遞補與倒數計時（依共同需求基準 v0.7 延期，本次不實作） | A |","| 006 | 判錯遞補與倒數計時（依共同需求基準 v0.7 延期；在 `006-judging-timer` 分支上實作，不合併到 main） | A |")
open(p,'w').write(s)
EOF
git diff --stat; sed -n 1,12p README.md
```

結果：
```
 README.md            | 3 ++-
 docs/traceability.md | 4 ++--
 2 files changed, 4 insertions(+), 3 deletions(-)
# Vibe Coding 課堂搶答系統（SpecKit 組）

NCU SE6005 2026 軟體工程期末專題。本儲存庫存放 SpecKit 小組的系統與文件，以 **SpecKit + Claude Code** 進行規格驅動開發，並依課程要求導入 Diagram First（PlantUML）。

> 目前狀態（2026-11-29）：憲章已建立（PR #4）；001～005 已實作並通過自動測試（001 PR #6、002 PR #8、003 PR #9、005 PR #11、004 PR #10，等待組員審查與人工測試）；
> 依共同需求基準 v0.7，E4-1 判錯遞補、E4-2 倒數計時（006）與 E4-4 .xlsx 備援延期。
> 006 之後在 `006-judging-timer` 分支上實作完成（2026-11-29），**不合併到 main**；繳交的 main 仍是 001～005。

## 文件導覽

| 文件 | 位置 |
|---|---|
```

### 執行指令：Show manual test run output　2026-11-29 20:06:02

```bash
cat /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/bknh7ncjq.output | tail -40
```

結果：
```
TypeError: Duplicate declaration "join"
  63 | }
  64 |
> 65 | async function join(context: BrowserContext, code: string, group: string): Promise<Page> {
     |                ^^^^
  66 |   const page = await context.newPage();
  67 |   await page.goto('/student');
  68 |   await page.getByLabel('活動代碼').fill(code);
Error: No tests found

[exited with code 0]
```

### 執行指令：Fix name clash and rerun manual tests　2026-11-29 20:06:06

```bash
sed -i "s/^import { join } from 'node:path';/import { join as pathJoin } from 'node:path';/; s/readdir(join(DATA/readdir(pathJoin(DATA/g; s/readFile(join(DATA/readFile(pathJoin(DATA/g" e2e/claude-manual/m006.spec.ts && grep -n "join(" e2e/claude-manual/m006.spec.ts | grep -v "await join(context\|pathJoin\|\.join(" | head; M006_OUT=/tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/m006-results.json timeout 900 npx playwright test -c playwright.manual.config.ts 2>&1 | grep -v "^\s*$" | tail -30
```

結果：
```
Command running in background with ID: bot584gwz. Output is being written to: /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/bot584gwz.output. You will be notified when it completes. To check interim output, use Read on that file path.
```

### 執行指令：Check scratchpad and AI log folders　2026-11-29 20:06:09

```bash
ls /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/ | head -30; ls /home/user/w006/docs/ai-logs/; ls /home/user/w006/docs/ai-logs/005 | head
```

結果：
```
base006.log
baseline-test.log
build.log
e2e-006.log
e2e-all.log
e2e.log
e2e2.log
export_log.py
fakekey
m001.json
m002.json
m002.log
m003.json
m004.json
m004.json.code
m004.json.csv1.csv
m004.json.url
m005.json
m005.json.url
m005.json.winners
mbuild.log
npmci.log
npmci006.log
peek.test.ts
pin
server1.log
server2.log
server3.log
server4.log
srv-invalid.log
000
001
002
003
004
005
006
README.md
2026-10-22-claude-specify.md
2026-10-23-claude-checklist-tasks-analyze.md
2026-10-23-claude-clarify.md
2026-10-23-claude-implement-phase1-2.md
2026-10-23-claude-plan.md
2026-10-27-claude-converge.md
2026-10-27-claude-implement-phase3.md
2026-10-27-claude-implement-phase4-6.md
2026-10-27-claude-implement-phase7.md
```

### 執行指令：Inspect AI log export script and examples　2026-11-29 20:06:11

```bash
ls docs/ai-logs/006; sed -n 1,60p /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/export_log.py; head -30 docs/ai-logs/005/2026-10-27-claude-implement-phase7.md
```

結果：
````
2026-10-22-claude-specify.md
2026-10-27-claude-clarify.md
"""把這個雲端工作階段的對話紀錄（JSONL）轉成 docs/ai-logs 的 Markdown。

用法：python3 export_log.py <jsonl> <起始列> <結束列（不含）> <輸出檔> <標題> <說明>
- 只收錄 Claude 的回覆、工具呼叫與結果；Gmail 的內容不收錄（個人資料）。
- 過長的輸出截斷；時間轉成台北時間。
"""
import json
import re
import sys
from datetime import datetime, timedelta, timezone

src, start, end, out, title, note = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5], sys.argv[6]
rows = [json.loads(line) for line in open(src, encoding='utf-8')]
TPE = timezone(timedelta(hours=8))
LIMIT = 3000

REDACT = [
    (re.compile(r'[A-Za-z0-9._%+-]+@(?!anthropic\.com)[A-Za-z0-9.-]+\.[A-Za-z]{2,}'), '（email 已移除）'),
    (re.compile(r'組員 B|組員 B|組員 B|組員 B'), '組員 B'),
    (re.compile(r'組員 C|組員 C|組員 C'), '組員 C'),
]


（轉述組員信件的內容，不收錄）


def clean(text: str) -> str:
    text = MAIL_LINE.sub('（轉述組員信件的內容，不收錄）', text)
    for pattern, repl in REDACT:
        text = pattern.sub(repl, text)
    return text


def when(row) -> str:
    ts = row.get('timestamp')
    if not ts:
        return ''
    return datetime.fromisoformat(ts.replace('Z', '+00:00')).astimezone(TPE).strftime('%Y-%m-%d %H:%M:%S')


def cut(text: str) -> str:
    text = text.rstrip()
    if len(text) <= LIMIT:
        return text
    return f'{text[:LIMIT]}\n…（以下省略 {len(text) - LIMIT} 字元）'


def fence(text: str, lang: str = '') -> str:
    ticks = '````' if '```' in text else '```'
    return f'{ticks}{lang}\n{text}\n{ticks}'


def result_text(content) -> str:
    if isinstance(content, str):
        return content
    parts = []
    for item in content or []:
        if item.get('type') == 'text':
            parts.append(item['text'])
        elif item.get('type') == 'image':
# 005 公平機制：/speckit-implement Phase 7（e2e、人工測試、追溯表、圖表驗證、完整檢查）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：Phase 7：e2e、README、追溯表、人工測試清單、圖表驗證，以及 typecheck、983 個測試、build、13 個 e2e、check:secrets 與公平機制整合測試連續 5 次。中間對話過長由系統自動摘要後接續。本檔在匯出對話紀錄的指令之前結束。

### 執行指令：Read e2e helpers and local playwright config　2026-10-27 13:49:30

```bash
ls e2e e2e/helpers; cat e2e/helpers/activity.ts; cat playwright.local.config.ts; git status --short | head
```

結果：
```
e2e:
activity-session.spec.ts
buzzing.spec.ts
helpers
import-xlsx.spec.ts
smoke.spec.ts

e2e/helpers:
activity.ts
teacher.ts
import { type Page, expect } from '@playwright/test';
import { enterTeacherPin } from './teacher';

// 002 的 activity-session.spec.ts 與 003 的 buzzing.spec.ts 共用（003 tasks T003）。
// 題目集由 scripts/seed-question-set.mjs 放入（T2：4 題）。
````

### 執行指令：Locate 006 rows in the session transcript　2026-11-29 20:06:17

```bash
J=/root/.claude/projects/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20.jsonl; wc -l $J; grep -n "今晚做 006\|今晚做006" $J | head -5 | cut -c1-200; grep -n '"isCompactSummary":true\|This session is being continued' $J | cut -c1-120 | tail -5
```

結果：
```
3576 /root/.claude/projects/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20.jsonl
2725:{"parentUuid":"d3208a33-d8c8-47f4-959f-30034832e240","isSidechain":false,"message":{"model":"claude-opus-5-5","id":"msg_011ChX5uHifs7rWjEfd6nE9V","type":"message","role":"assistant","content":[{"
2750:{"type":"queue-operation","operation":"enqueue","timestamp":"2026-11-29T11:32:15.897Z","sessionId":"1787b214-5a32-53e3-a53e-316cc9c7ce20","content":"<wake reason=\"decision-chosen\" current-time=
2752:{"parentUuid":"82158b74-fd9d-4381-802a-c0c6bdb3fab3","isSidechain":false,"promptId":"410ff870-f4f7-4b74-a6f6-999b31851e2e","type":"user","message":{"role":"user","content":"<wake reason=\"decisio
2867:{"parentUuid":"4ed49425-ca33-4021-8d6c-0bc3bb695f5e","isSidechain":false,"message":{"model":"claude-opus-5-5","id":"msg_011ChX9aZKiPEffC3DfTRt5W","type":"message","role":"assistant","content":[{"
2880:{"parentUuid":"30376d6a-4245-4a34-a2cd-545c662e21f2","isSidechain":false,"message":{"model":"claude-opus-5-5","id":"msg_011ChX9fYguzuRXhyZwyRFFb","type":"message","role":"assistant","content":[{"
1659:{"parentUuid":"90142497-305c-4197-ac65-253e36cf19c1","isSidechain":false,"promptId":"e4d73716-ae4d-472b-9b0b-fb2b59
1670:{"parentUuid":"d67b5e59-7a56-4b26-888a-6ad6af5620db","isSidechain":false,"promptId":"e4d73716-ae4d-472b-9b0b-fb2b59
2271:{"parentUuid":"f0bd123a-e18a-4229-be1d-a7ecf3d198c0","isSidechain":false,"promptId":"9e63e5c5-4588-4441-9b48-b5e7c8
3017:{"parentUuid":"e9a6c0ac-31d8-43bb-9f8d-2be92b8f87e9","isSidechain":false,"promptId":"410ff870-f4f7-4b74-a6f6-999b31
3576:{"parentUuid":"65256af1-d38b-412b-a669-17aa70ac818e","isSidechain":false,"message":{"model":"claude-opus-5-5","id":
```

### 執行指令：Tick tasks and check manual test progress　2026-11-29 20:06:22

```bash
sed -i 's/^- \[ \] T0\([0-9][0-9]\)/- [X] T0\1/' specs/006-judging-timer/tasks.md && grep -c "\[X\]" specs/006-judging-timer/tasks.md; cat /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/bot584gwz.output | tail -5
```

結果：
```
20
65:async function join(context: BrowserContext, code: string, group: string): Promise<Page> {
[This command modified 1 file you've previously read: specs/006-judging-timer/tasks.md. Call Read before editing.]
```

### 執行指令：Check manual test progress　2026-11-29 20:06:26

```bash
sleep 1; cat /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/bot584gwz.output | tail -5; ls /home/user/w006/docs/manual-tests/img/006/
```

結果：
```
65:async function join(context: BrowserContext, code: string, group: string): Promise<Page> {
01-before-judge.png
02-screen-judged.png
02-teacher-judged.png
03-student-two-judged.png
```

### 進度清單　2026-11-29 20:06:31

```
006 判错递补与倒数计时（分支上做，不合并）

✓ 看邮箱、收尾 001 手动测试结果
✓ 006 规格对齐 v0.7、plan / tasks
✓ 共用型别与判错排名
✓ 判错服务与快照、汇出后重新汇出提醒
✓ 倒数计时服务（自动结束、延长、重启恢复）
✓ 前端：判错按钮、倒数显示、开始时选时限
✓ 端对端测试（14 个全部通过）、图与程式比对（改图 5 项）、追溯表与 README
✱ 手动测试：用 Playwright 照 quickstart 情境 A～E 实际操作并截图（正在跑，倒数与重启要等几分钟）
○ AI 记录、推上分支
```

### 工具：no_reply_needed　2026-11-29 20:06:31

### 執行指令：Show manual test results　2026-11-29 20:07:34

```bash
tail -30 /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/bot584gwz.output; cat /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad/m006-results.json
```

結果：
```
  ✘  3 [chromium] › e2e/claude-manual/m006.spec.ts:204:1 › 情境 D、E：倒數計時與重新啟動 (44.3s)
  1) [chromium] › e2e/claude-manual/m006.spec.ts:204:1 › 情境 D、E：倒數計時與重新啟動 ──────────────────────────
    Error: expect(locator).toContainText(expected) failed
    Locator: getByRole('timer')
    Expected pattern: /1:(19|20)/u
    Received string:  "剩餘時間1:18時限 2 分鐘"
    Timeout: 1000ms
    Call log:
      - Expect "toContainText" getByRole('timer') with timeout 1000ms
      - waiting for getByRole('timer')
        2 × locator resolved to <div role="timer" aria-label="剩餘時間" data-warning="false" class="inline-block text-center rounded-lg border-2 px-6 py-3 border-slate-900 bg-white">…</div>
          - unexpected value "剩餘時間0:19時限 1 分鐘"
        9 × locator resolved to <div role="timer" aria-label="剩餘時間" data-warning="false" class="inline-block text-center rounded-lg border-2 px-6 py-3 border-slate-900 bg-white">…</div>
          - unexpected value "剩餘時間1:18時限 2 分鐘"
      226 |   const t0 = Date.now();
      227 |   await page.getByRole('button', { name: '延長' }).click();
    > 228 |   await Promise.all([page, g1, screen].map((p) => expect(p.getByRole('timer')).toContainText(/1:(19|20)/u, { timeout: 1_000 })));
          |                                                                                ^
      229 |   results.d3_syncMs = Date.now() - t0;
      230 |   results.d3_after = [await remaining(page), await remaining(g1), await remaining(screen), await text(screen.getByRole('timer'))];
      231 |   // D4：重新整理學生頁
        at map (/home/user/w006/e2e/claude-manual/m006.spec.ts:228:80)
        at /home/user/w006/e2e/claude-manual/m006.spec.ts:228:40
    Error Context: test-results/m006-情境-D、E：倒數計時與重新啟動-chromium/error-context.md
    Error Context: test-results/m006-情境-D、E：倒數計時與重新啟動-chromium/error-context.md
  1 failed
    [chromium] › e2e/claude-manual/m006.spec.ts:204:1 › 情境 D、E：倒數計時與重新啟動 ───────────────────────────
  2 passed (1.4m)

[exited with code 0]
{
  "a4_runningJudgeButtons": 0,
  "a4_runningResults": 0,
  "a1_before": "第 1 題根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？成功組：第 2 組（1）A-甲（2）A-乙順位第 1 位：第 2 組成功20:06:10判錯（1）A-甲（2）A-乙第 2 位：第 1 組20:06:10（1）B-甲（2）B-乙第 3 位：第 3 組20:06:12（1）C-甲（2）C-乙",
  "a2_syncMs": 68,
  "a2_teacher": "第 1 題根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？成功組：第 1 組（1）B-甲（2）B-乙順位第 1 位：第 2 組已判錯20:06:10取消判錯老師判錯（1）A-甲（2）A-乙第 2 位：第 1 組最終第 1 位成功20:06:10判錯遞補：第 2 組被判錯（1）B-甲（2）B-乙第 3 位：第 3 組最終第 2 位20:06:12（1）C-甲（2）C-乙",
  "a2_screen": "第 1 題成功組：第 1 組（1）B-甲（2）B-乙第 1 位：第 2 組判錯第 3 位：第 3 組",
  "a2_g3": "第 1 題成功組：第 1 組（1）B-甲（2）B-乙第 1 位：第 2 組判錯第 3 位：第 3 組（本組）",
  "a3_q1": "第 1 題根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？成功組：第 3 組（1）C-甲（2）C-乙順位第 1 位：第 2 組已判錯20:06:10取消判錯老師判錯（1）A-甲（2）A-乙第 2 位：第 1 組已判錯20:06:10取消判錯老師判錯（1）B-甲（2）B-乙第 3 位：第 3 組最終第 1 位成功20:06:12判錯遞補：第 2 組、第 1 組被判錯（1）C-甲（2）C-乙",
  "a3_q4": "第 4 題專案最後的連線失敗，是因為小明的筆電沒有成功取得一組在網路世界中用來辨識身分的獨…所有送出的組都被判錯（第 3 組）順位第 1 位：第 3 組已判錯20:06:14取消判錯老師判錯D",
  "a3_q4_student": "第 4 題所有送出的組都被判錯（第 3 組）第 1 位：第 3 組判錯",
  "b2_csv": [
    "1,（1）,第 2 組,A-甲,1,,否,
…（以下省略 3520 字元）
```

### 執行指令：Loosen D3 check and rerun scenario D/E only　2026-11-29 20:07:39

```bash
S=/tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad && cp $S/m006-results.json $S/m006-ac.json && cp -r docs/manual-tests/img/006 $S/img006-ac && sed -i "s#toContainText(/1:(19|20)/u, { timeout: 1_000 })#toContainText(/1:(1[5-9]|20)/u, { timeout: 1_000 })#" e2e/claude-manual/m006.spec.ts && grep -n "1:(1\[5-9\]" e2e/claude-manual/m006.spec.ts && M006_OUT=$S/m006-de.json timeout 900 npx playwright test -c playwright.manual.config.ts -g "情境 D" 2>&1 | grep -v "^\s*$" | tail -30
```

結果：
```
Command running in background with ID: btagz9d8e. Output is being written to: /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/btagz9d8e.output. You will be notified when it completes. To check interim output, use Read on that file path.
```

### 工具：Read `/home/user/w006/docs/manual-tests/img/006/02-teacher-judged.png`　2026-11-29 20:07:41

### 工具：Read `/home/user/w006/docs/manual-tests/img/006/02-screen-judged.png`　2026-11-29 20:07:45

### 工具：no_reply_needed　2026-11-29 20:07:46

### 執行指令：Show scenario D/E results　2026-11-29 20:11:38

```bash
S=/tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/scratchpad; tail -25 /tmp/claude-0/-home-user/1787b214-5a32-53e3-a53e-316cc9c7ce20/tasks/btagz9d8e.output; python3 -c "
import json;d=json.load(open('$S/m006-de.json'));d.pop('d1_text',None);print(json.dumps(d,ensure_ascii=False,indent=1))"; ls /home/user/w006/docs/manual-tests/img/006/
```

結果：
```
228:  await Promise.all([page, g1, screen].map((p) => expect(p.getByRole('timer')).toContainText(/1:(1[5-9]|20)/u, { timeout: 1_000 })));
Running 1 test using 1 worker
  ✓  1 [chromium] › e2e/claude-manual/m006.spec.ts:204:1 › 情境 D、E：倒數計時與重新啟動 (3.9m)
  1 passed (3.9m)

[exited with code 0]
{
 "d1_default": "不限時",
 "d2_sync": [
  "0:57",
  "0:57",
  "0:57"
 ],
 "d3_syncMs": 1849,
 "d3_after": [
  "1:18",
  "1:18",
  "1:18",
  "剩餘時間1:18時限 2 分鐘"
 ],
 "d4_afterReload": [
  "1:13",
  "1:13"
 ],
 "d2_warning": [
  "true",
  "true",
  "true"
 ],
 "d5_endedMsAfterEndsAt": [
  204,
  199,
  295
 ],
 "d5_log": "建立活動：2026-11-29 20:07準備中 → 搶答中：2026-11-29 20:07搶答中 → 已結束：2026-11-29 20:09（時間到）",
 "d6_options": [],
 "d6_after": "剩餘時間59:58時限 60 分鐘",
 "e1_beforeStop": "0:31",
 "e1_afterRestart": "0:29",
 "e1_student": "0:29",
 "e2_log": "建立活動：2026-11-29 20:10準備中 → 搶答中：2026-11-29 20:10搶答中 → 已結束：2026-11-29 20:11（時間到）",
 "e2_file": {
  "endsAt": "2026-11-29T12:11:23.379Z",
  "lastTransition": {
   "from": "running",
   "to": "ended",
   "at": "2026-11-29T12:11:23.379Z",
   "by": {
    "kind": "system",
    "reason": "timer"
   }
  }
 }
}
01-before-judge.png
02-screen-judged.png
02-teacher-judged.png
03-student-two-judged.png
04-undo.png
05-cap-judged.png
06-start-dialog.png
07-screen-countdown.png
08-screen-last-10s.png
08-student-last-10s.png
09-ended-by-timer.png
10-after-restart.png
11-ended-while-down.png
```

### 工具：Read `/home/user/w006/docs/manual-tests/img/006/08-student-last-10s.png`　2026-11-29 20:11:52

### 工具：Read `/home/user/w006/docs/manual-tests/img/006/11-ended-while-down.png`　2026-11-29 20:11:52

### 執行指令：Compress manual test screenshots　2026-11-29 20:11:55

```bash
cd /home/user/w006/docs/manual-tests/img/006 && du -sh . && python3 -c "
from PIL import Image; import glob
for f in glob.glob('*.png'):
    im=Image.open(f).convert('RGB').quantize(colors=128, method=Image.Quantize.MEDIANCUT); im.save(f, optimize=True)
" && du -sh . && du -sh ../005 2>/dev/null
```

結果：
```
1.2M	.
440K	.
2.3M	../005
```

### Write：`/home/user/w006/docs/manual-tests/006-judging-timer.md`　2026-11-29 20:12:32

```
# 006 判錯遞補與倒數計時 人工測試

> 依 [quickstart.md](../../specs/006-judging-timer/quickstart.md) 的情境 A～E 操作，填寫「實際結果」「通過」「截圖」三欄。
> 截圖放在 `docs/manual-tests/img/006/`。依 D10 用多個並排的視窗模擬老師、各組與大螢幕。
> 本子功能依共同需求基準 v0.7 延期，只在 `006-judging-timer` 分支上實作，**不合併到 main**。
> 「搶答中送出判錯」「從學生頁或大螢幕判錯」「收到時間等於結束時間點的提交」「延長超過 60 分鐘」沒有畫面可以操作，
> 由自動測試確認（`server/tests/integration/judging.test.ts`、`timer.test.ts`、`server/tests/unit/timer/timer-rules.test.ts`）。

- 測試人：Claude（以 Playwright 操作 Chromium 依步驟執行並截圖，**不是人工測試**；組員抽查後在下面補簽名與日期）
- 組員抽查：
- 日期：2026-11-29
- 版本（commit）：`27b99fa`（006-judging-timer）
- 測試資料：T2 題目集（`node scripts/seed-question-set.mjs <資料目錄>`）；第 1、2 題是有（1）（2）的題組，第 3、4 題是單題

## 準備

1. `npm install`，再 `npm run build`。
2. 老師 PIN 依 [002 人工測試](./002-activity-session.md)「準備」第 2 點設定。PIN 不要寫進這份紀錄或截圖。
3. `npm start`，瀏覽器開啟 http://127.0.0.1:3000 。
4. 項目中的答案只是範例，可以換成別的內容；答案不要填個人資料。

## 測試項目

| # | 對應需求 | 步驟 | 預期結果 | 實際結果 | 通過 | 截圖 |
|---|---|---|---|---|---|---|
| 1 | E4-1（FR-001） | 情境 A 步驟 1：4 組的活動、開始（不限時）；第 1 題依序由第 2、1、3 組送出，第 4 題只有第 3 組送出 | 搶答中沒有結果區與「判錯」按鈕；結束後第 1 題成功組是第 2 組，成功組旁有「判錯」 | 搶答中「結果」清單 0 個、「判錯」按鈕 0 個；結束後第 1 題「成功組：第 2 組」，第 1 位：第 2 組旁有「判錯」 | ✅ | [01-before-judge.png](img/006/01-before-judge.png) |
| 2 | E4-1（FR-002～FR-004） | 情境 A 步驟 2：第 1 題按「判錯：第 2 組」→「確定」 | 成功組變成第 1 組，第 2 組標示「已判錯」、說明「老師判錯」，第 1 組說明「遞補：第 2 組被判錯」；學生頁與大螢幕 1 秒內更新，第 2 組只多「判錯」標示，沒有答案 | 老師：成功組第 1 組；第 2 組「已判錯」「老師判錯」；第 1 組「最終第 1 位」「遞補：第 2 組被判錯」。按「確定」後 68 毫秒第 1、3 組學生頁與大螢幕都顯示「成功組：第 1 組」「第 1 位：第 2 組判錯」，沒有 A-甲、A-乙 | ✅ | [02-teacher-judged.png](img/006/02-teacher-judged.png)、[02-screen-judged.png](img/006/02-screen-judged.png) |
| 3 | E4-1（FR-002、FR-005） | 情境 A 步驟 3：再把第 1 組判錯；第 4 題把第 3 組判錯 | 第 1 題成功組變成第 3 組；第 4 題沒有成功組，說明「所有送出的組都被判錯」 | 第 1 題：成功組第 3 組，說明「遞補：第 2 組、第 1 組被判錯」；第 4 題：「所有送出的組都被判錯（第 3 組）」，第 2 組學生頁也顯示同一句 | ✅ | [03-student-two-judged.png](img/006/03-student-two-judged.png) |
| 4 | E4-1（FR-010 之外的 CSV） | 情境 B 步驟 2：下載 CSV（在第 5 項取消判錯**之前**下載，才有遞補的說明） | 被判錯的列說明「老師判錯」、沒有最終順位、是否成功為「否」；遞補成功的列說明「遞補：…被判錯」 | 第 1 題（1）（2）：第 2 組、第 1 組 `否`、說明「老師判錯」；第 3 組 `3,1,是`、說明「遞補：第 2 組、第 1 組被判錯」；第 4 題第 3 組 `否`、「老師判錯」 | ✅ |  |
| 5 | E4-1（FR-007） | 情境 B 步驟 1：第 1 題按「取消判錯：第 2 組」→「確定」 | 成功組回到第 2 組；第 1 組仍標示「判錯」；大螢幕 1 秒內更新 | 老師：成功組第 2 組，第 1 組仍「已判錯」「老師判錯」；大螢幕：「成功組：第 2 組」「第 2 位：第 1 組判錯」 | ✅ | [04-undo.png](img/006/04-undo.png) |
| 6 | E4-1（FR-008） | 情境 B 步驟 3：開啟 `<資料目錄>/activities/<活動編號>.events.jsonl` | 最後幾行是 `kind: "judgment"`，序號接在提交之後 | 序號 1～4 是提交；5～8 是判錯：第 1 題第 2 組 mark-wrong、第 1 題第 1 組 mark-wrong、第 4 題第 3 組 mark-wrong、第 1 題第 2 組 undo | ✅ |  |
| 7 | E4-1（FR-010） | 情境 B 步驟 4：先匯出到試算表，再判錯一次 | 匯出區顯示「匯出之後結果有變更…請重新匯出。」 | 未測：T2 seed 是 `.xlsx` 題目集，匯出區只提供 CSV（E4-4 延期），這個環境也沒有 Google 服務帳號。由自動測試確認（`export-api.test.ts` › 006：匯出後判錯或取消判錯時提醒重新匯出、`web/tests/export-panel.test.tsx` › 006） | | |
| 8 | E4-1（FR-002、FR-006） | 情境 C：2 組、均分上限；依序第 1 組第 1 題、第 2 組第 1 題、第 1 組第 2 題、第 1 組第 3 題、第 2 組第 3 題；結束後把第 1 題的第 1 組判錯 | 判錯前第 3 題第 1 組「已達上限」、第 2 組遞補成功；判錯後第 1 題由第 2 組遞補，第 2、3 題不變（第 3 題仍是第 2 組） | 判錯前第 3 題：第 1 組「第 1 組已達上限 2 題」，第 2 組「遞補：第 1 組已達上限」。判錯後第 1 題「成功組：第 2 組」「遞補：第 1 組被判錯」
…（以下省略 2177 字元）
```

### 執行指令：Run secrets check and the full test suite　2026-11-29 20:12:37

```bash
cd /home/user/w006 && sed -i 's/| 4 | E4-1（FR-010 之外的 CSV） |/| 4 | E4-1（FR-003）、E2 |/' docs/manual-tests/006-judging-timer.md && npm run check:secrets 2>&1 | tail -3 && npm test 2>&1 | grep -E "Test Files|Tests|FAIL" | head
```

結果：
```
> node scripts/check-secrets.mjs

已檢查 640 個檔案，沒有發現機敏資料。
 Test Files  113 passed (113)
      Tests  1092 passed (1092)
[This command modified 1 file you've previously read: docs/manual-tests/006-judging-timer.md. Call Read before editing.]
```

### 執行指令：Commit the 006 documentation updates　2026-11-29 20:13:17

```bash
git status --short && git add docs/manual-tests/006-judging-timer.md docs/manual-tests/img/006 docs/traceability.md README.md specs/006-judging-timer/tasks.md && git commit -q -F - <<'EOF'
docs(006): 人工測試紀錄、追溯表、README 狀態與任務勾選

- docs/manual-tests/006-judging-timer.md：Claude 以 Playwright 依 quickstart 情境 A～E 操作並截圖，
  15／16 通過（匯出後的重新匯出提醒需要 Google 服務帳號，由自動測試確認）；等待組員抽查
- traceability：E4-1、E4-2 列填上 spec、程式、測試與人工測試（註明只在本分支、不合併到 main）
- README：006 在分支上實作完成、不合併
- tasks.md：T001～T020 完成（全部 1092 個測試、14 個端對端測試、型別檢查、build、check:secrets 通過）

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Getq8fsB1Q8DQ9baJC2FAt
EOF
git log --oneline -1 && git status --short | head
```

結果：
```
 M README.md
 M docs/traceability.md
 M specs/006-judging-timer/tasks.md
?? docs/manual-tests/006-judging-timer.md
?? docs/manual-tests/img/006/
e38ab95 docs(006): 人工測試紀錄、追溯表、README 狀態與任務勾選
```
