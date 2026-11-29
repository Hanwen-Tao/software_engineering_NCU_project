# 002 implement：Phase 5 US3 階段切換、Phase 6 US4 重新連線、Phase 7 US5 大螢幕（2026-10-23，Claude）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：本檔涵蓋 tasks.md 的 Phase 5 US3（T057～T070）、Phase 6 US4（T071～T076）與 Phase 7 US5（T077～T081）以及完整流程 e2e（T083）。US4 的 restart-recovery 測試找到切換階段時沒有先驗證就保存的問題，已修正；活動控制頁測試的偶發失敗也已修正。中間因對話過長由系統自動摘要，摘要不列出。

### 進度清單　2026-10-23 02:07:31

```
002 活动与即时同步：implement

✓ Phase 1 Setup：socket.io-client、TEACHER_PIN 设定、T2 题目集测试资料
✓ Phase 2 基础：共用型别、保存工具、老师 PIN 与凭证、PIN 画面与身分选择首页、即时通道骨架与测试工具
✓ Phase 3 US1 老师建立活动：活动服务与 API、活动清单／建立／控制页、端对端测试
✓ Phase 4 US2 学生加入：代码查询、加入／离开、线上人数、学生页面、端对端测试（已推送，CI 通过）
✱ Phase 5 US3 阶段切换与即时同步（进行中）
○ Phase 6～8：大屏幕、重新连线、收尾与 AI 纪录
```

結果：
```
Status updated.
```

### 執行指令：Add phase rules, serial queue, broadcaster, changePhase　2026-10-23 02:08:22

```bash
cd /home/claude/software_engineering_ncu_project/server && cat > src/activities/phase-rules.ts <<'EOF'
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
    throw new ApiError('PHASE_ALREADY_CURRENT', text.message, { hint: text.hint, details: { from, to } });
  }
  if (NEXT[from] === to) return;
  if (ORDER[to] > ORDER[from]) {
    throw new ApiError('PHASE_SKIPPED', ACTIVITY_MESSAGES.phaseSkipped.message, { hint: ACTIVITY_MESSAGES.phaseSkipped.hint, details: { from, to } });
  }
  const text = ACTIVITY_MESSAGES.phaseBackward(from);
  throw new ApiError('PHASE_BACKWARD', text.message, { hint: text.hint, details: { from, to } });
}
EOF
cat > src/activities/keyed-serial-queue.ts <<'EOF'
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
EOF
cat > src/realtime/broadcaster.ts <<'EOF'
import type { Activity, TeacherSnapshot } from '@buzzer/shared';
import { toScreenSnapshot, toStudentSnapshot, toTeacherSnapshot } from '../activities/snapshots';
import type { PresenceTracker } from './presence';
import { groupRoom, screenRoom, teacherRoom } from './rooms';
import type { RealtimeServer } from './socket';

export interface BroadcastResult {
  /** 送給老師房間的快照；切換階段的回覆使用同一份，內容與廣播相同。 */
  teacher: TeacherSnapshot;
}

/** 改變活動狀態的服務在保存成功後呼叫（contracts/realtime.md「廣播器」）。 */
export interface ActivityBroadcast {
  broadcast(activity: Activity): BroadcastResult;
}

/**
 * 產生老師版 1 份、每組學生版各 1 份、大螢幕版 1 份快照，分別送到對應房間（002 research R-03、R-05）。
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

  broadcast(activity: Activity): BroadcastResult {
    const serverTime = this.#clock();
    const teacher = toTeacherSnapshot(activity, this.#presence.countsFor(activity), serverTime);
    const io = this.#io;
    if (io !== null) {
      io.to(teacherRoom(activity.id)).emit('teacher:snapshot', teacher);
      for (const group of activity.groups) {
        io.to(groupRoom(activity.id, group.id)).emit('student:snapshot', toStudentSnapshot(activity, group.id, serverTime));
      }
      io.to(screenRoom(activity.id)).emit('screen:snapshot', toScreenSnapshot(activity, serverTime));
    }
    return { teacher };
  }
}
EOF
python3 - <<'EOF'
p='src/activities/snapshots.ts'
s=open(p).read()
s=s.replace("import type { Activity, Presence, Round, StudentSnapshot, TeacherSnapshot } from '@buzzer/shared';","import type { Activity, Presence, Round, ScreenSnapshot, StudentSnapshot, TeacherSnapshot } from '@buzzer/shared';")
s=s.rstrip()+"""

/** 大螢幕版：只有公開資訊，結束前不含任何答案（FR-028）；004 在結束後加入結果。 */
export function toScreenSnapshot(activity: Activity, serverTime: Date): ScreenSnapshot {
  return publicView(activity, serverTime);
}
"""
open(p,'w').write(s)

p='src/activities/activity-service.ts'
s=open(p).read()
s=s.replace("""import {
  type Activity,
  ActivityNameSchema,
  ActivitySchema,
  type ActivitySummary,
  type CreateActivityRequest,
} from '@buzzer/shared';""","""import {
  type Activity,
  ActivityNameSchema,
  ActivitySchema,
  type ActivitySummary,
  type CreateActivityRequest,
  type Phase,
} from '@buzzer/shared';""")
s=s.replace("""import type { RandomInt } from '../random';
""","""import type { RandomInt } from '../random';
import type { ActivityBroadcast, BroadcastResult } from '../realtime/broadcaster';
import type { TeacherSession } from '../teacher-auth/teacher-auth';
""")
s=s.replace("""import { checkGroups } from './group-rules';
import { ACTIVITY_MESSAGES } from './messages';
""","""import { checkGroups } from './group-rules';
import { KeyedSerialQueue } from './keyed-serial-queue';
import { ACTIVITY_MESSAGES } from './messages';
import { checkTransition } from './phase-rules';
""")
s=s.replace("""  randomInt: RandomInt;
  logger: Logger;
}""","""  randomInt: RandomInt;
  logger: Logger;
  broadcaster: ActivityBroadcast;
}""")
s=s.replace("""  /** 已產生、還在保存中的代碼，避免兩個同時建立的活動拿到同一個代碼。 */
  readonly #reservedCodes = new Set<string>();
""","""  /** 已產生、還在保存中的代碼，避免兩個同時建立的活動拿到同一個代碼。 */
  readonly #reservedCodes = new Set<string>();
  /** 同一個活動的修改依序執行（R-06）。 */
  readonly #queue = new KeyedSerialQueue();
""")
s=s.replace("""  /** 活動清單，依建立時間由新到舊（FR-011）。 */""","""  /**
   * 切換階段（FR-020、FR-023）：在該活動的佇列內「讀目前狀態 → 檢查規則 → 組成新版本 → 保存 → 更新記憶體 → 廣播」。
   * 保存失敗時記憶體不變、不廣播，錯誤交給呼叫端回覆 `INTERNAL_ERROR`（R-08）。
   */
  changePhase(activityId: string, to: Phase, teacher: TeacherSession): Promise<BroadcastResult> {
    return this.#queue.run(activityId, async () => {
      const current = this.getById(activityId);
      if (current === null) {
        throw new ApiError('ACTIVITY_NOT_FOUND', ACTIVITY_MESSAGES.activityNotFound.message, { hint: ACTIVITY_MESSAGES.activityNotFound.hint });
      }
      checkTransition(current.phase, to);
      const next: Activity = {
        ...current,
        revision: current.revision + 1,
        phase: to,
        transitions: [
          ...current.transitions,
          { from: current.phase, to, at: this.#deps.clock().toISOString(), by: { kind: 'teacher', teacherSessionId: teacher.sessionId } },
        ],
      };
      await this.#deps.repository.save(next);
      this.#remember(next);
      this.#deps.logger.info({ id: activityId, from: current.phase, to, revision: next.revision }, '活動階段已切換');
      return this.#deps.broadcaster.broadcast(next);
    });
  }

  /** 活動清單，依建立時間由新到舊（FR-011）。 */""")
open(p,'w').write(s)

p='src/server.ts'
s=open(p).read()
s=s.replace("""import { createActivityHandlers, registerActivityChannel } from './realtime/activity-channel';
import { PresenceTracker } from './realtime/presence';""","""import { createActivityHandlers, registerActivityChannel } from './realtime/activity-channel';
import { ActivityBroadcaster } from './realtime/broadcaster';
import { PresenceTracker } from './realtime/presence';""")
s=s.replace("""export interface BuiltApp {
  app: express.Express;
  importService: ImportService;
  questionSets: QuestionSetRepository;
  activities: ActivityService;
}""","""export interface BuiltApp {
  app: express.Express;
  importService: ImportService;
  questionSets: QuestionSetRepository;
  activities: ActivityService;
  presence: PresenceTracker;
  broadcaster: ActivityBroadcaster;
}""")
s=s.replace("""  const activities = new ActivityService({
    repository: new JsonFileActivityRepository(deps.dataDir, logger),
    questionSets,
    clock,
    newId,
    randomInt: deps.randomInt,
    logger,
  });
  await activities.load();

  const app = createApp({ webDistDir: deps.webDistDir, logger, importService, questionSets, teacherAuth, activities });
  return { app, importService, questionSets, activities };""","""  const presence = new PresenceTracker();
  // 即時通道在 buildServer 才建立，建立後再 attach；只測 HTTP 時廣播器不送出任何事件。
  const broadcaster = new ActivityBroadcaster(presence, clock);
  const activities = new ActivityService({
    repository: new JsonFileActivityRepository(deps.dataDir, logger),
    questionSets,
    clock,
    newId,
    randomInt: deps.randomInt,
    logger,
    broadcaster,
  });
  await activities.load();

  const app = createApp({ webDistDir: deps.webDistDir, logger, importService, questionSets, teacherAuth, activities });
  return { app, importService, questionSets, activities, presence, broadcaster };""")
s=s.replace("""  const io = attachRealtime(httpServer, { teacherAuth: deps.teacherAuth, logger: deps.logger });
  const presence = new PresenceTracker();
  registerActivityChannel(io, { logger: deps.logger, ...createActivityHandlers({ activities: built.activities, presence, clock: deps.clock }) });""","""  const io = attachRealtime(httpServer, { teacherAuth: deps.teacherAuth, logger: deps.logger });
  built.broadcaster.attach(io);
  registerActivityChannel(io, { logger: deps.logger, ...createActivityHandlers({ activities: built.activities, presence: built.presence, clock: deps.clock }) });""")
open(p,'w').write(s)
EOF
cd .. && npm run typecheck 2>&1 | grep "rror TS"
```

結果：
```
tests/unit/activities/activity-service-create.test.ts(20,39): error TS2345: Argument of type '{ repository: FakeActivityRepository; questionSets: FakeQuestionSetRepository; clock: () => Date; newId: () => string; randomInt: { (max: number): number; (min: number, max: number): number; (max: number, callback: (err: Error | null, value: number) => void): void; (min: number, max: number, callback: (err: Error | ...' is not assignable to parameter of type 'ActivityServiceDeps'.
```

### 執行指令：Add recording broadcaster helper and fix create test　2026-10-23 02:08:43

```bash
cd /home/claude/software_engineering_ncu_project/server && cat > tests/helpers/recording-broadcaster.ts <<'EOF'
import type { Activity } from '@buzzer/shared';
import { emptyPresence, toTeacherSnapshot } from '../../src/activities/snapshots';
import type { ActivityBroadcast, BroadcastResult } from '../../src/realtime/broadcaster';

/** 記錄每次廣播的活動（不送出任何事件），用來確認「先保存再廣播」與廣播次數。 */
export class RecordingBroadcaster implements ActivityBroadcast {
  readonly broadcasts: Activity[] = [];
  /** 每次廣播時呼叫，可以檢查當時的保存狀態。 */
  onBroadcast: (activity: Activity) => void = () => undefined;

  broadcast(activity: Activity): BroadcastResult {
    this.broadcasts.push(structuredClone(activity));
    this.onBroadcast(activity);
    return { teacher: toTeacherSnapshot(activity, emptyPresence(activity), new Date(activity.transitions.at(-1)?.at ?? activity.createdAt)) };
  }
}
EOF
python3 - <<'EOF'
p='tests/unit/activities/activity-service-create.test.ts'
s=open(p).read()
s=s.replace("""import { FakeQuestionSetRepository, T2_QUESTION_SET_ID, t2QuestionSet } from '../../helpers/fake-question-set-repository';""","""import { FakeQuestionSetRepository, T2_QUESTION_SET_ID, t2QuestionSet } from '../../helpers/fake-question-set-repository';
import { RecordingBroadcaster } from '../../helpers/recording-broadcaster';""")
s=s.replace("""    randomInt,
    logger,
  });""","""    randomInt,
    logger,
    broadcaster: new RecordingBroadcaster(),
  });""")
open(p,'w').write(s)
EOF
cd .. && npm run typecheck 2>&1 | grep "rror TS"; npx vitest run --project server 2>&1 | grep -E "Test Files|Tests |×"
```

結果：
```
Test Files  37 passed (37)
      Tests  465 passed (465)
```

### 執行指令：Add change-phase and screen:watch handlers　2026-10-23 02:09:19

```bash
cd /home/claude/software_engineering_ncu_project/server && python3 - <<'EOF'
p='src/realtime/activity-channel.ts'
s=open(p).read()
s=s.replace("""  type AckFailure,
  type Activity,
  type ClientToServerEvents,
  StudentJoinRequestSchema,""","""  type AckFailure,
  type Activity,
  ChangePhaseRequestSchema,
  type ClientToServerEvents,
  ScreenWatchRequestSchema,
  StudentJoinRequestSchema,""")
s=s.replace("""import { toStudentSnapshot, toTeacherSnapshot } from '../activities/snapshots';""","""import { toScreenSnapshot, toStudentSnapshot, toTeacherSnapshot } from '../activities/snapshots';""")
s=s.replace("""import { authRequiredError } from '../teacher-auth/teacher-auth-middleware';""","""import { TEACHER_AUTH_MESSAGES } from '../teacher-auth/messages';
import { authRequiredError } from '../teacher-auth/teacher-auth-middleware';""")
s=s.replace("""import { groupRoom, leaveActivityRooms, teacherRoom } from './rooms';""","""import { groupRoom, leaveActivityRooms, screenRoom, teacherRoom } from './rooms';""")
s=s.replace("""  /** 離開目前的活動與角色；原本是學生時更新該活動的線上人數。 */""","""  const findByCode = (code: string) => {
    const activity = activities.getByCode(code);
    if (activity === null) {
      throw new ApiError('ACTIVITY_CODE_NOT_FOUND', ACTIVITY_MESSAGES.activityCodeNotFound.message, { hint: ACTIVITY_MESSAGES.activityCodeNotFound.hint });
    }
    return activity;
  };

  /** 離開目前的活動與角色；原本是學生時更新該活動的線上人數。 */""")
s=s.replace("""          const activity = activities.getByCode(code);
          if (activity === null) {
            throw new ApiError('ACTIVITY_CODE_NOT_FOUND', ACTIVITY_MESSAGES.activityCodeNotFound.message, { hint: ACTIVITY_MESSAGES.activityCodeNotFound.hint });
          }
          const group""","""          const activity = findByCode(code);
          const group""")
s=s.replace("""      'student:join': {""","""      'teacher:change-phase': {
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
      'student:join': {""")
s=s.replace("""    onDisconnect: (socket) => leaveCurrent(socket),""","""    onDisconnect: (socket) => leaveCurrent(socket),""")
s=s.replace("""      'student:leave': {
        schema: StudentLeaveRequestSchema,
        handle: (socket) => {
          if (socket.data.membership?.role === 'student') leaveCurrent(socket);
          return {};
        },
      },""","""      'student:leave': {
        schema: StudentLeaveRequestSchema,
        handle: (socket) => {
          if (socket.data.membership?.role === 'student') leaveCurrent(socket);
          return {};
        },
      },
      'screen:watch': {
        schema: ScreenWatchRequestSchema,
        handle: (socket, { code }) => {
          const activity = findByCode(code);
          leaveCurrent(socket);
          void socket.join(screenRoom(activity.id));
          socket.data.membership = { role: 'screen', activityId: activity.id };
          return { snapshot: toScreenSnapshot(activity, clock()) };
        },
      },""")
open(p,'w').write(s)
EOF
cd .. && npm run typecheck 2>&1 | grep "rror TS"
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Write phase rules, queue, and changePhase unit tests　2026-10-23 02:10:05

```bash
cd /home/claude/software_engineering_ncu_project/server && cat > tests/unit/activities/phase-rules.test.ts <<'EOF'
import type { Phase } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { checkTransition } from '../../../src/activities/phase-rules';
import { ApiError } from '../../../src/http/api-error';

function outcome(from: Phase, to: Phase): string {
  try {
    checkTransition(from, to);
    return 'ok';
  } catch (error) {
    if (error instanceof ApiError) return error.code;
    throw error;
  }
}

function caught(from: Phase, to: Phase): ApiError {
  try {
    checkTransition(from, to);
  } catch (error) {
    if (error instanceof ApiError) return error;
  }
  throw new Error('預期要失敗');
}

describe('checkTransition（002 data-model「Phase」、R-06）', () => {
  it.each<[Phase, Phase, string]>([
    ['preparing', 'preparing', 'PHASE_ALREADY_CURRENT'],
    ['preparing', 'running', 'ok'],
    ['preparing', 'ended', 'PHASE_SKIPPED'],
    ['running', 'preparing', 'PHASE_BACKWARD'],
    ['running', 'running', 'PHASE_ALREADY_CURRENT'],
    ['running', 'ended', 'ok'],
    ['ended', 'preparing', 'PHASE_BACKWARD'],
    ['ended', 'running', 'PHASE_BACKWARD'],
    ['ended', 'ended', 'PHASE_ALREADY_CURRENT'],
  ])('%s → %s：%s', (from, to, expected) => {
    expect(outcome(from, to)).toBe(expected);
  });

  it('準備中直接結束：「要先開始搶答，才能結束」', () => {
    const error = caught('preparing', 'ended');
    expect(error).toMatchObject({ status: 409, message: '要先開始搶答，才能結束。' });
    expect(error.hint).toBeTruthy();
  });

  it('已結束 → 搶答中：「活動已結束，不能重新開始」', () => {
    expect(caught('ended', 'running').message).toBe('活動已結束，不能重新開始。');
    expect(caught('running', 'preparing').message).toBe('活動已經開始，不能回到準備中。');
  });

  it('已經是目標階段：說明畫面會自動更新', () => {
    expect(caught('running', 'running')).toMatchObject({ message: '活動已經在搶答中。', details: { from: 'running', to: 'running' } });
    expect(caught('ended', 'ended').message).toBe('活動已經結束。');
  });
});
EOF
cat > tests/unit/activities/keyed-serial-queue.test.ts <<'EOF'
import { describe, expect, it } from 'vitest';
import { KeyedSerialQueue } from '../../../src/activities/keyed-serial-queue';

/** 可以由測試決定何時完成的工作。 */
function deferred() {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('KeyedSerialQueue（002 research R-06）', () => {
  it('同一個鍵的工作依送入順序一個一個執行', async () => {
    const queue = new KeyedSerialQueue();
    const log: string[] = [];
    const first = deferred();
    const a = queue.run('k', async () => {
      log.push('a 開始');
      await first.promise;
      log.push('a 結束');
      return 'a';
    });
    const b = queue.run('k', () => {
      log.push('b');
      return 'b';
    });
    await tick();
    expect(log).toEqual(['a 開始']);
    first.resolve();
    expect(await Promise.all([a, b])).toEqual(['a', 'b']);
    expect(log).toEqual(['a 開始', 'a 結束', 'b']);
  });

  it('前一個失敗不影響下一個，失敗只交給它自己的呼叫端', async () => {
    const queue = new KeyedSerialQueue();
    const failed = queue.run('k', () => {
      throw new Error('第一個失敗');
    });
    const next = queue.run('k', () => '第二個成功');
    await expect(failed).rejects.toThrow('第一個失敗');
    await expect(next).resolves.toBe('第二個成功');
  });

  it('不同鍵可以同時執行', async () => {
    const queue = new KeyedSerialQueue();
    const blocker = deferred();
    const log: string[] = [];
    const slow = queue.run('a', async () => {
      await blocker.promise;
      log.push('a');
    });
    await queue.run('b', () => {
      log.push('b');
    });
    expect(log).toEqual(['b']);
    blocker.resolve();
    await slow;
    expect(log).toEqual(['b', 'a']);
  });

  it('完成後不留下空的佇列', async () => {
    const queue = new KeyedSerialQueue();
    await Promise.all([queue.run('a', () => 1), queue.run('a', () => 2), queue.run('b', () => 3)]);
    await tick();
    expect(queue.pendingKeys).toBe(0);
  });
});
EOF
cat > tests/unit/activities/activity-service-phase.test.ts <<'EOF'
import { randomInt } from 'node:crypto';
import type { Activity } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { ActivityService } from '../../../src/activities/activity-service';
import { ApiError } from '../../../src/http/api-error';
import { createLogger } from '../../../src/logger';
import { SAMPLE_ACTIVITY_ID, sampleActivity } from '../../helpers/activity-sample';
import { FakeActivityRepository } from '../../helpers/fake-activity-repository';
import { FakeQuestionSetRepository } from '../../helpers/fake-question-set-repository';
import { RecordingBroadcaster } from '../../helpers/recording-broadcaster';

const TEACHER = { sessionId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' };
const OTHER_TEACHER = { sessionId: '1b2c3d4e-5f60-4718-8293-a4b5c6d7e8f9' };

async function setup(initial: Activity = sampleActivity()) {
  const repository = new FakeActivityRepository([initial]);
  const broadcaster = new RecordingBroadcaster();
  let now = new Date('2026-11-03T06:05:12.345Z').getTime();
  const service = new ActivityService({
    repository,
    questionSets: new FakeQuestionSetRepository(),
    clock: () => new Date(now),
    newId: () => '00000000-0000-4000-8000-000000000001',
    randomInt,
    logger: createLogger('silent'),
    broadcaster,
  });
  await service.load();
  return {
    service,
    repository,
    broadcaster,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('預期要失敗');
}

describe('ActivityService.changePhase（FR-020、FR-023、R-06）', () => {
  it('開始：revision 加 1，加入切換紀錄（伺服器時間與老師頁面編號），先保存再廣播', async () => {
    const { service, repository, broadcaster } = await setup();
    broadcaster.onBroadcast = (activity) => {
      // 廣播時，檔案裡已經是新的版本。
      expect(repository.saved.get(activity.id)).toEqual(activity);
    };
    const result = await service.changePhase(SAMPLE_ACTIVITY_ID, 'running', TEACHER);
    const activity = service.getById(SAMPLE_ACTIVITY_ID);
    expect(activity).toMatchObject({ phase: 'running', revision: 2 });
    expect(activity?.transitions).toEqual([{ from: 'preparing', to: 'running', at: '2026-11-03T06:05:12.345Z', by: { kind: 'teacher', teacherSessionId: TEACHER.sessionId } }]);
    expect(broadcaster.broadcasts).toEqual([activity]);
    expect(result.teacher).toMatchObject({ phase: 'running', revision: 2 });
  });

  it('開始再結束：兩筆切換紀錄依時間排序，revision 為 3', async () => {
    const { service, advance } = await setup();
    await service.changePhase(SAMPLE_ACTIVITY_ID, 'running', TEACHER);
    advance(90_000);
    await service.changePhase(SAMPLE_ACTIVITY_ID, 'ended', OTHER_TEACHER);
    const activity = service.getById(SAMPLE_ACTIVITY_ID);
    expect(activity?.revision).toBe(3);
    expect(activity?.transitions.map((transition) => [transition.from, transition.to, transition.at, transition.by])).toEqual([
      ['preparing', 'running', '2026-11-03T06:05:12.345Z', { kind: 'teacher', teacherSessionId: TEACHER.sessionId }],
      ['running', 'ended', '2026-11-03T06:06:42.345Z', { kind: 'teacher', teacherSessionId: OTHER_TEACHER.sessionId }],
    ]);
  });

  it('不合法的切換：回傳規則錯誤，不保存、不廣播', async () => {
    const { service, repository, broadcaster } = await setup();
    expect((await caught(service.changePhase(SAMPLE_ACTIVITY_ID, 'ended', TEACHER))).code).toBe('PHASE_SKIPPED');
    expect(repository.saves).toEqual([]);
    expect(broadcaster.broadcasts).toEqual([]);
  });

  it('保存失敗：錯誤交給呼叫端，記憶體中的階段與版本號不變，不廣播', async () => {
    const { service, repository, broadcaster } = await setup();
    repository.failNextSave = true;
    await expect(service.changePhase(SAMPLE_ACTIVITY_ID, 'running', TEACHER)).rejects.toThrow('模擬的寫入失敗');
    expect(service.getById(SAMPLE_ACTIVITY_ID)).toMatchObject({ phase: 'preparing', revision: 1, transitions: [] });
    expect(broadcaster.broadcasts).toEqual([]);
    // 之後重試可以成功。
    await service.changePhase(SAMPLE_ACTIVITY_ID, 'running', TEACHER);
    expect(service.getById(SAMPLE_ACTIVITY_ID)?.revision).toBe(2);
  });

  it('兩個切換要求同時送入：只有一個成功，另一個為 PHASE_ALREADY_CURRENT', async () => {
    const { service, broadcaster } = await setup();
    const results = await Promise.allSettled([service.changePhase(SAMPLE_ACTIVITY_ID, 'running', TEACHER), service.changePhase(SAMPLE_ACTIVITY_ID, 'running', OTHER_TEACHER)]);
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected']);
    const rejected = results[1];
    expect(rejected?.status === 'rejected' && rejected.reason instanceof ApiError ? rejected.reason.code : null).toBe('PHASE_ALREADY_CURRENT');
    expect(service.getById(SAMPLE_ACTIVITY_ID)?.revision).toBe(2);
    expect(broadcaster.broadcasts).toHaveLength(1);
  });

  it('活動不存在 → ACTIVITY_NOT_FOUND', async () => {
    const { service } = await setup();
    expect((await caught(service.changePhase('99999999-9999-4999-8999-999999999999', 'running', TEACHER))).code).toBe('ACTIVITY_NOT_FOUND');
  });
});
EOF
cd .. && npx vitest run server/tests/unit/activities 2>&1 | grep -E "×|Tests|Error|FAIL" | head -20; npm run typecheck 2>&1 | grep "rror TS"
```

結果：
```
Tests  68 passed (68)
```

> （2026-10-23 02:11:42：對話過長，之前的內容由系統自動摘要後接續，摘要不列出。）

### 執行指令：Check repo status and Phase 5 tasks　2026-10-23 02:11:45

```bash
git status --short | head -40 && git log --oneline -3 && sed -n '/Phase 5/,/Phase 6/p' specs/002-activity-session/tasks.md
```

結果：
```
M server/src/activities/activity-service.ts
 M server/src/activities/snapshots.ts
 M server/src/realtime/activity-channel.ts
 M server/src/server.ts
 M server/tests/unit/activities/activity-service-create.test.ts
?? server/src/activities/keyed-serial-queue.ts
?? server/src/activities/phase-rules.ts
?? server/src/realtime/broadcaster.ts
?? server/tests/helpers/recording-broadcaster.ts
?? server/tests/unit/activities/activity-service-phase.test.ts
?? server/tests/unit/activities/keyed-serial-queue.test.ts
?? server/tests/unit/activities/phase-rules.test.ts
68df6b0 feat(002): US2 學生加入活動（T047～T056）
d94f5c0 feat(002): US1 老師建立活動（T031～T046）
4a5a957 feat(002): Phase 2 老師 PIN 畫面、身分選擇首頁與即時通道骨架（T020～T030）
## Phase 5: User Story 3 - 階段切換與即時同步（Priority: P1）

**Goal**：只有老師可以依序切換「準備中 → 搶答中 → 已結束」，所有頁面 1 秒內同步

**Independent Test**：老師加上 2 組學生（每組 2 個分頁）共 5 個頁面，老師按「開始」再按「結束」，每次 5 個頁面都在 1 秒內
更新；從學生頁面送出切換要求，伺服器拒絕

### Tests for User Story 3

- [ ] T057 [P] [US3] 寫 `server/tests/unit/activities/phase-rules.test.ts`：3 × 3 全部組合依 data-model 的表格回傳成功、`PHASE_ALREADY_CURRENT`、`PHASE_SKIPPED`（「要先開始搶答，才能結束」）或 `PHASE_BACKWARD`（已結束 → 搶答中為「活動已結束，不能重新開始」）
- [ ] T058 [P] [US3] 寫 `server/tests/unit/activities/keyed-serial-queue.test.ts`：同一個鍵的工作依送入順序一個一個執行、前一個失敗不影響下一個、不同鍵可以同時執行、完成後不留下空的佇列
- [ ] T059 [P] [US3] 寫 `server/tests/unit/activities/activity-service-phase.test.ts`：切換成功時 `revision` 加 1、新增 `{ from, to, at: 注入的時鐘時間, by: { kind: 'teacher', teacherSessionId } }`、先保存再呼叫廣播器；活動儲存庫保存失敗時回傳 `INTERNAL_ERROR`、記憶體中的階段
…（以下省略 2788 字元）
```

### 執行指令：Read realtime sync test and harness　2026-10-23 02:11:48

```bash
cat server/tests/integration/realtime-sync.test.ts && cat server/tests/helpers/realtime-harness.ts
```

結果：
```
import { StudentSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { T2_QUESTION_SET_ID } from '../helpers/fake-question-set-repository';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

type Ack = { ok: true; [key: string]: unknown } | { ok: false; error: { code: string; message: string; hint?: string } };

let sequence = 0;
/** 每個學生分頁各自的分頁代碼（32 個十六進位字元）。 */
const participantId = () => (++sequence).toString(16).padStart(32, '0');

describe('即時同步（002 contracts/realtime.md）', () => {
  let harness: RealtimeHarness;
  let activityId: string;
  let code: string;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
    const created = await harness.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups: ['第 1 組', '第 2 組', '第 3 組', '第 4 組'] });
    activityId = created.id;
    code = created.code;
  });

  afterEach(async () => {
    await harness.stop();
  });

  async function student(groupId: string, input = code): Promise<{ client: RecordedClient; ack: Ack }> {
    const client = harness.connect();
    await harness.connected(client);
    const ack = (await client.emit('student:join', { code: input, groupId, participantId: participantId() })) as Ack;
    return { client, ack };
  }

  async function watchingTeacher(): Promise<RecordedClient> {
    const teacher = harness.connectTeacher();
    await harness.connected(teacher)
…（以下省略 10002 字元）
```

### 執行指令：Read activity channel and shared schema list　2026-10-23 02:11:51

```bash
cat server/src/realtime/activity-channel.ts && ls shared/src && grep -n "Snapshot\|Schema = " shared/src/*.ts | head -80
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
…（以下省略 11768 字元）
```

### 執行指令：Read shared realtime schemas, broadcaster, fake repo　2026-10-23 02:11:53

```bash
sed -n 36,150p shared/src/realtime.ts && cat server/src/realtime/broadcaster.ts && cat server/tests/helpers/fake-question-set-repository.ts | head -80
```

結果：
```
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

/** 回合中的一題：只有題號、類型與小題數，作答格資訊留在伺服器（004 使用）。 */
export const RoundQuestionViewSchema = z.strictObject({
  number: z.number().int().positive(),
  type: QuestionTypeSchema,
  subQuestionCount: z.number().int().positive(),
});
export type RoundQuestionView = z.infer<typeof RoundQuestionViewSchema>;

/** 三種角色都看得到的公開資訊。 */
const publicShape = {
  activityId: z.string().min(1),
  code: ActivityCodeSchema,
  name: z.string(),
  phase: PhaseSchema,
  groups: z.array(GroupViewSchema),
  round: z.strictObject({ id: z.string().min(1), questions: z.array(RoundQuestionViewSchema) }),
  /** 活動的版本號；用戶端收到比目前小的就忽略（002 research R-04）。 */
  revision: z.number().int().positive(),
  /** 產生快照時的伺服器時間（006 用來計算時間
…（以下省略 6101 字元）
```

### 執行指令：Inspect T2 fixture questions　2026-10-23 02:11:55

```bash
python3 -c "
import json;d=json.load(open('server/tests/fixtures/question-sets/T2-group.json'))
for q in d['questions']: print(q['number'],q['type'],len(q.get('subQuestions',[]) or []), q.get('description'))
" 2>/dev/null || ls server/tests/fixtures; grep -rn "questionSetFixturePath" server/tests/helpers/fixtures.ts
```

結果：
```
ls: cannot access 'server/tests/fixtures': No such file or directory
67:export function questionSetFixturePath(fileName: string): string {
```

### 執行指令：Locate and inspect T2 fixture　2026-10-23 02:11:59

```bash
sed -n 55,75p server/tests/helpers/fixtures.ts; f=$(find tests -name T2-group.json | head -1); echo $f; python3 -c "
import json,sys;d=json.load(open('$f'))
for q in d['questions']: print(q['number'],q['type'],len(q.get('subQuestions') or []), repr(q.get('description'))[:60])
"
```

結果：
```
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
tests/fixtures/question-sets/T2-group.json
1 group 2 '根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？'
2 group 2 '為了處理角色移動，小明設計了步驟明確的邏輯，這在程式設計中稱為什麼？'
3 single 1 '無論小明寫的高階語言多麼複雜，最終都會被轉換成由數字 1 和哪一個數字構成的二進位訊號？'
4 single 1 '專案最後的連線失敗，是因為小明的筆電沒有成功取得一組在網路世界中用來辨識身分的獨一無二之編碼，這個號碼被稱為什麼位址？
```

### 執行指令：Check repository paths, teacher tests, contract　2026-10-23 02:12:09

```bash
grep -n "join(\|dir" server/src/activities/json-file-activity-repository.ts | head -20 && cat server/tests/integration/realtime-teacher.test.ts | head -80 && sed -n '/teacher:change-phase/,/^##/p' specs/002-activity-session/contracts/realtime.md | head -60
```

結果：
```
1:import { mkdir, readdir } from 'node:fs/promises';
13:  private readonly dir: string;
17:    this.dir = join(dataDir, 'activities');
24:      files = await readdir(this.dir);
35:    await mkdir(this.dir, { recursive: true });
36:    await writeJsonAtomic(join(this.dir, `${activity.id}.json`), activity);
40:    await mkdir(this.dir, { recursive: true });
42:    await writeFileAtomic(join(this.dir, fileName), data);
50:      parsed = await readJsonFile(join(this.dir, file), ActivitySchema);
import { TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { T2_QUESTION_SET_ID } from '../helpers/fake-question-set-repository';
import { type RealtimeHarness, startRealtimeHarness } from '../helpers/realtime-harness';

type WatchAck = { ok: true; snapshot: unknown } | { ok: false; error: { code: string; message: string } };

describe('teacher:watch（002 contracts/realtime.md、User Story 1）', () => {
  let harness: RealtimeHarness;
  let activityId: string;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
    activityId = (await harness.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups: ['第 1 組', '第 2 組', '第 3 組', '第 4 組'] })).id;
  });

  afterEach(async () => {
    await harness.stop();
  });

  it('老師連線：回覆老師版快照，並加入老師房間', async () => {
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    const ack = (await teacher.emit('teacher:watch', { activityI
…（以下省略 3344 字元）
```

### 執行指令：Read changePhase implementation　2026-10-23 02:12:13

```bash
grep -n "changePhase" -A40 server/src/activities/activity-service.ts | head -60
```

結果：
```
116:  changePhase(activityId: string, to: Phase, teacher: TeacherSession): Promise<BroadcastResult> {
117-    return this.#queue.run(activityId, async () => {
118-      const current = this.getById(activityId);
119-      if (current === null) {
120-        throw new ApiError('ACTIVITY_NOT_FOUND', ACTIVITY_MESSAGES.activityNotFound.message, { hint: ACTIVITY_MESSAGES.activityNotFound.hint });
121-      }
122-      checkTransition(current.phase, to);
123-      const next: Activity = {
124-        ...current,
125-        revision: current.revision + 1,
126-        phase: to,
127-        transitions: [
128-          ...current.transitions,
129-          { from: current.phase, to, at: this.#deps.clock().toISOString(), by: { kind: 'teacher', teacherSessionId: teacher.sessionId } },
130-        ],
131-      };
132-      await this.#deps.repository.save(next);
133-      this.#remember(next);
134-      this.#deps.logger.info({ id: activityId, from: current.phase, to, revision: next.revision }, '活動階段已切換');
135-      return this.#deps.broadcaster.broadcast(next);
136-    });
137-  }
138-
139-  /** 活動清單，依建立時間由新到舊（FR-011）。 */
140-  list(): ActivitySummary[] {
141-    return [...this.#byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)).map(toActivitySummary);
142-  }
143-
144-  getById(id: string): Activity | null {
145-    return this.#byId.get(id) ?? null;
146-  }
147-
148-  /** 以使用者輸入的代碼查詢；先正規化（R-07）。 */
149-  getByCode(input: string): Activi
…（以下省略 299 字元）
```

### 執行指令：Add US3 phase sync tests and run them　2026-10-23 02:12:34

```bash
python3 - <<'EOF'
p='server/tests/integration/realtime-sync.test.ts'
s=open(p).read()
s=s.replace("import { StudentSnapshotSchema } from '@buzzer/shared';","import { ScreenSnapshotSchema, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';")
block = r"""
  describe('階段切換（User Story 3）', () => {
    /** SC-001：老師切換後，所有頁面都要在 1 秒內收到新的快照。 */
    const SYNC_LIMIT_MS = 1_000;

    async function watchingScreen(): Promise<RecordedClient> {
      const screen = harness.connect();
      await harness.connected(screen);
      await screen.emit('screen:watch', { code });
      return screen;
    }

    /** 老師 2 個連線、第 1 組與第 2 組各 2 個學生連線、大螢幕 1 個，共 7 個連線。 */
    async function classroom() {
      const teachers = [await watchingTeacher(), await watchingTeacher()];
      const students = [(await student('g1')).client, (await student('g1')).client, (await student('g2')).client, (await student('g2')).client];
      const screen = await watchingScreen();
      return { teachers, students, screen };
    }

    /** 送出切換並量測到所有連線都收到對應快照為止的時間（毫秒）。 */
    async function changeAndMeasure(
      sender: RecordedClient,
      to: 'running' | 'ended',
      room: { teachers: RecordedClient[]; students: RecordedClient[]; screen: RecordedClient },
    ): Promise<{ ack: Ack; elapsed: number }> {
      const count = (client: RecordedClient, event: string) => client.received(event).filter((payload) => (payload as { phase: string }).phase === to).length;
      const startedAt = performance.now();
      const ack = (await sender.emit('teacher:change-phase', { activityId, to })) as Ack;
      await harness.waitFor(
        () =>
          room.teachers.every((client) => count(client, 'teacher:snapshot') === 1) &&
          room.students.every((client) => count(client, 'student:snapshot') === 1) &&
          count(room.screen, 'screen:snapshot') === 1,
        SYNC_LIMIT_MS * 2,
      );
      return { ack, elapsed: performance.now() - startedAt };
    }

    it('開始與結束：7 個連線都在 1 秒內收到新的快照，回覆的快照和廣播相同', async () => {
      const room = await classroom();

      const started = await changeAndMeasure(room.teachers[1]!, 'running', room);
      expect(started.ack.ok).toBe(true);
      expect(started.elapsed).toBeLessThan(SYNC_LIMIT_MS);
      if (!started.ack.ok) return;
      const ackSnapshot = TeacherSnapshotSchema.parse(started.ack.snapshot);
      expect(ackSnapshot).toMatchObject({ phase: 'running', revision: 2 });
      expect(ackSnapshot.transitions).toEqual([{ from: 'preparing', to: 'running', at: '2026-11-03T06:00:00.000Z', by: { kind: 'teacher', teacherSessionId: expect.any(String) } }]);
      for (const teacher of room.teachers) {
        expect(teacher.received('teacher:snapshot')).toEqual([started.ack.snapshot]);
      }

      harness.advance(60_000);
      const ended = await changeAndMeasure(room.teachers[0]!, 'ended', room);
      expect(ended.ack).toMatchObject({ ok: true, snapshot: { phase: 'ended', revision: 3 } });
      expect(ended.elapsed).toBeLessThan(SYNC_LIMIT_MS);
      expect(room.teachers[0]!.received('teacher:snapshot').at(-1)).toEqual((ended.ack as { snapshot: unknown }).snapshot);
    });

    it('學生與大螢幕收到的題號列表為 T2 的第 1～4 題，題組的小題數為 2', async () => {
      const room = await classroom();
      await changeAndMeasure(room.teachers[0]!, 'running', room);

      const expectedQuestions = [
        { number: 1, type: 'group', subQuestionCount: 2 },
        { number: 2, type: 'group', subQuestionCount: 2 },
        { number: 3, type: 'single', subQuestionCount: 1 },
        { number: 4, type: 'single', subQuestionCount: 1 },
      ];
      for (const [index, client] of room.students.entries()) {
        const snapshot = StudentSnapshotSchema.parse(client.received('student:snapshot').at(-1));
        expect(snapshot.phase).toBe('running');
        expect(snapshot.round.questions).toEqual(expectedQuestions);
        expect(snapshot.myGroup.id).toBe(index < 2 ? 'g1' : 'g2');
      }
      const screenSnapshot = ScreenSnapshotSchema.parse(room.screen.received('screen:snapshot').at(-1));
      expect(screenSnapshot.round.questions).toEqual(expectedQuestions);
    });

    it('兩個老師連線同時送出開始：只有一個成功，另一個回覆 PHASE_ALREADY_CURRENT，只廣播一次', async () => {
      const room = await classroom();
      const acks = (await Promise.all(room.teachers.map((teacher) => teacher.emit('teacher:change-phase', { activityId, to: 'running' })))) as Ack[];

      expect(acks.filter((ack) => ack.ok)).toHaveLength(1);
      expect(acks.filter((ack) => !ack.ok)).toMatchObject([{ ok: false, error: { code: 'PHASE_ALREADY_CURRENT' } }]);
      await harness.waitFor(() => room.students.every((client) => client.received('student:snapshot').length === 1));
      await new Promise((resolve) => setTimeout(resolve, 100));
      for (const teacher of room.teachers) expect(teacher.received('teacher:snapshot')).toHaveLength(1);
      for (const client of room.students) expect(client.received('student:snapshot')).toHaveLength(1);
      expect(room.screen.received('screen:snapshot')).toHaveLength(1);
      expect(harness.activities.getById(activityId)).toMatchObject({ phase: 'running', revision: 2 });
    });

    it('沒有加入的組別、其他活動的連線都不會收到廣播', async () => {
      const otherId = (await harness.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups: ['A', 'B'] })).id;
      const otherTeacher = harness.connectTeacher();
      await harness.connected(otherTeacher);
      await otherTeacher.emit('teacher:watch', { activityId: otherId });
      const idle = harness.connect();
      await harness.connected(idle);
      const room = await classroom();

      await changeAndMeasure(room.teachers[0]!, 'running', room);
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(otherTeacher.received('teacher:snapshot')).toEqual([]);
      expect(idle.events).toEqual([]);
    });
  });
"""
idx=s.rstrip().rfind('});')
s=s[:idx]+block.lstrip('\n')+'});\n'
open(p,'w').write(s)
EOF
npx vitest run --project server server/tests/integration/realtime-sync.test.ts 2>&1 | tail -30
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  02:12:37
   Duration  2.30s (tests 60%, import 28%, transform 11%)
```

### 進度清單　2026-10-23 02:12:43

```
002 活动与即时同步（implement）

✓ Phase 1–2 基础建设、老师 PIN、即时通道骨架
✓ Phase 3 US1 老师建立活动
✓ Phase 4 US2 学生加入活动
✱ Phase 5 US3 阶段切换与即时同步（伺服器端与同步测试已完成，正在做权限/过滤测试与网页）
○ Phase 6 US4 重新整理与断线重连
○ Phase 7 US5 大屏幕
○ Phase 8 收尾（e2e、README、AI log）
```

結果：
```
Status updated.
```

### 執行指令：Read attachRealtime middleware　2026-10-23 02:12:47

```bash
sed -n '/export function attachRealtime/,$p' server/src/realtime/socket.ts; ls server/tests/integration/
```

結果：
```
export function attachRealtime(httpServer: HttpServer, deps: RealtimeDeps): RealtimeServer {
  const io: RealtimeServer = new Server(httpServer, { serveClient: false, pingInterval: PING_INTERVAL_MS, pingTimeout: PING_TIMEOUT_MS });

  io.use((socket, next) => {
    const auth: unknown = socket.handshake.auth;
    const token = typeof auth === 'object' && auth !== null && 'teacherToken' in auth ? auth.teacherToken : undefined;
    socket.data.teacher = deps.teacherAuth.verify(token);
    socket.data.membership = null;
    next();
  });

  io.on('connection', (socket) => {
    deps.logger.debug({ socketId: socket.id, teacher: socket.data.teacher !== null }, '即時連線建立');
    socket.on('disconnect', (reason) => {
      deps.logger.debug({ socketId: socket.id, reason }, '即時連線中斷');
    });
  });
  return io;
}
activities-api.test.ts
app.test.ts
guided-notes-fixtures.test.ts
import-google-api.test.ts
import-xlsx-api.test.ts
question-sets-api.test.ts
realtime-channel.test.ts
realtime-sync.test.ts
realtime-teacher.test.ts
teacher-auth-api.test.ts
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/realtime-auth.test.ts`　2026-10-23 02:13:14

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/realtime-auth.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/realtime-filtering.test.ts`　2026-10-23 02:13:28

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/realtime-filtering.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Run auth and filtering realtime tests　2026-10-23 02:13:32

```bash
npx vitest run --project server server/tests/integration/realtime-auth.test.ts server/tests/integration/realtime-filtering.test.ts 2>&1 | tail -40
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  2 passed (2)
      Tests  9 passed (9)
   Start at  02:13:36
   Duration  2.47s (tests 48%, import 39%, transform 13%)
```

### 執行指令：Read control page and messages　2026-10-23 02:13:42

```bash
cat web/src/pages/teacher/ActivityControlPage.tsx && cat web/src/pages/teacher/messages.ts && ls web/src/components web/src/pages/student
```

結果：
```
import { type ActivitySummary, ActivitySummarySchema, type Presence, type TeacherSnapshot } from '@buzzer/shared';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { reportTeacherAuthRequired } from '../../api/client';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { PhaseBadge } from '../../components/PhaseBadge';
import { summarize } from '../../format';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { useActivityChannel } from '../../realtime/useActivityChannel';
import { readTeacherToken } from '../../session/tab-storage';
import { CREATED_ACTIVITY_STATE_KEY } from './ActivityCreatePage';
import { ACTIVITY_PAGE_MESSAGES } from './messages';

/** 從建立頁帶過來的「剛建立的活動」；網址直接開啟或狀態格式不對時為 null。 */
function readCreated(state: unknown): ActivitySummary | null {
  if (typeof state !== 'object' || state === null || !(CREATED_ACTIVITY_STATE_KEY in state)) return null;
  const parsed = ActivitySummarySchema.safeParse((state as Record<string, unknown>)[CREATED_ACTIVITY_STATE_KEY]);
  return parsed.success ? parsed.data : null;
}

/**
 * 活動控制頁（FR-009～FR-011、FR-016～FR-021）：以即時通道取得老師版快照，顯示活動代碼（至少 72px）、
 * 階段、組別與題號。開始與結束由 US3 加入，各組線上人數由 US2 加入。
 */
export function ActivityControlPage() {
  const { activityId = '' } = useParams();
  const created = readCreated(useLocation().state);
  const teacherToken = useMemo(() =
…（以下省略 5568 字元）
```

### 執行指令：Read styles, error message, student view, spec FRs　2026-10-23 02:13:44

```bash
cat web/src/components/styles.ts web/src/components/ErrorMessage.tsx web/src/pages/student/StudentPhaseView.tsx web/src/pages/student/messages.ts && cat shared/src/taipei-time.ts | head -40 && grep -rn "FR-021\|FR-018\|FR-019\|FR-020" specs/002-activity-session/spec.md
```

結果：
```
/** 共用的按鈕與輸入框樣式：字級大、對比高、停用時明顯（憲章原則八）。 */
export const primaryButton =
  'rounded-md border-2 border-blue-900 bg-blue-800 px-5 py-2 font-bold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:border-slate-400 disabled:bg-slate-300 disabled:text-slate-600';

export const secondaryButton =
  'rounded-md border-2 border-slate-900 bg-white px-5 py-2 font-bold text-slate-900 hover:bg-slate-100 disabled:cursor-not-allowed disabled:border-slate-400 disabled:text-slate-500';

export const textInput = 'w-full rounded-md border-2 border-slate-700 px-3 py-2 aria-[invalid=true]:border-red-800';
import { ApiRequestError } from '../api/client';

/** 畫面上顯示的錯誤：發生什麼事與下一步（憲章原則八）。 */
export interface DisplayError {
  message: string;
  hint: string | null;
}

/** 把任何例外轉成可以顯示的錯誤；不是 API 錯誤的例外只顯示通用訊息，細節留在瀏覽器主控台。 */
export function toDisplayError(error: unknown): DisplayError {
  if (error instanceof ApiRequestError) {
    return { message: error.message, hint: error.hint };
  }
  console.error(error);
  return { message: '畫面發生未預期的錯誤。', hint: '請重新整理頁面再試一次；如果一直發生，請把這個畫面截圖給開發組員。' };
}

/** 紅色高對比的錯誤框，投影時也看得清楚。`role="alert"` 讓螢幕閱讀器立即唸出。 */
export function ErrorMessage({ error, title }: { error: DisplayError; title?: string }) {
  return (
    <div role="alert" className="rounded-md border-2 border-red-800 bg-red-50 p-4 text-red-950">
      {title === undefined ? null : <p className="mb-1 text-lg font-bold">{title}</p>}
      <p className="font-bold">{error.message}</p>
      {error.hint 
…（以下省略 3056 字元）
```

### 執行指令：Read FR-018–FR-021 and US3 acceptance scenarios　2026-10-23 02:13:48

```bash
sed -n 190,206p specs/002-activity-session/spec.md && grep -n "User Story 3" -A28 specs/002-activity-session/spec.md | head -45 && grep -rn "開始搶答\|結束搶答" specs/002-activity-session/*.md | head
```

結果：
```
- **FR-015**（D5）：學生 MUST 能從學生頁面「離開活動」，回到輸入代碼的畫面。
- **FR-016**（D5、D6）：老師的活動控制畫面 MUST 顯示每一組目前線上的學生頁面數。

**依階段顯示的學生畫面**

- **FR-017**（R6）：「準備中」時，學生頁面 MUST 只顯示等待畫面：活動名稱、自己的組別與「等待老師開始」，以及 FR-015 的「離開活動」。
- **FR-018**（R6、D1）：「搶答中」時，學生頁面 MUST 顯示本回合的全部題號（題組標示小題數），並預留每題作答區給 003；
  題目敘述是否顯示由 003 依 D8 處理。
- **FR-019**（R11）：「已結束」時，學生頁面 MUST 自動切換到結果畫面；本子功能只顯示「搶答已結束」，結果內容由 004（R8）補上。

**階段切換**

- **FR-020**（D2、R3）：只有老師可以切換階段，順序固定為「準備中 → 搶答中 → 已結束」。伺服器 MUST 拒絕跳過（準備中直接結束）、
  倒退（搶答中回到準備中、已結束回到搶答中）與重複（已經是目標階段）的要求，並回覆清楚的原因；被拒絕的要求不改變任何頁面的階段。
- **FR-021**（D2）：老師按「開始」或「結束」時，畫面 MUST 先請老師確認，並說明切換後不能復原。
- **FR-022**（R3、R11、D12）：活動（題目、組別、代碼、階段與每次切換的時間）MUST 保存在本機檔案。伺服器重新啟動後，
  MUST 恢復所有活動（「準備中」「搶答中」「已結束」都保留），每個活動回到重新啟動前最後的階段；已經通知各頁面的階段切換
71:### User Story 3 - 階段切換與即時同步 (Priority: P1)
72-
73-只有老師可以切換階段，順序固定為「準備中 → 搶答中 → 已結束」，不能跳過，也不能從「已結束」回到「搶答中」。
74-老師切換後，所有已開啟的老師、學生、大螢幕頁面都在 1 秒內顯示新階段。學生在「搶答中」看到題號列表（作答功能由 003
75-補上）；「已結束」時自動切換到結果畫面（結果內容由 004 補上）。
76-
77-**Why this priority**: 階段一致是搶答公平的前提（R11）；003～006 都依賴這裡的階段與同步機制。
78-
79-**Independent Test**: 老師加上 2 組學生（每組 2 個分頁）共 5 個頁面，老師按「開始」再按「結束」，每次 5 個頁面都在
80-1 秒內更新；再從學生頁面送出切換要求，確認伺服器拒絕。
81-
82-**Acceptance Scenarios**:
83-
84-1. **Given** 活動在「準備中」、5 個頁面都已開啟，**When** 老師按「開始」並確認，**Then** 5 個頁面都在 1 秒內顯示「搶答中」，
85-   學生頁面出現本回合的題號列表。
86-2. **Given** 活動在「搶答中」，**When** 老師按「結束」並確認，**Then** 所有頁面在 1 秒內顯示「已結束」，學生頁面自動切換到
87-   結果畫面。
88-3. **Given** 活動在「已結束」，**When** 任何人要求回到「搶答中」，**Then** 伺服器拒絕並說明「活動已結束，不能重新開始」。
89-4. **Given** 活動在「準備中」，**When** 老師要求直接結束，**Then** 伺服器拒絕並說明要先開
…（以下省略 968 字元）
```

### 執行指令：Read quickstart scenarios around phase switching　2026-10-23 02:13:51

```bash
sed -n 40,75p specs/002-activity-session/quickstart.md
```

結果：
```
## 情境 C：學生加入（US2；FR-012～FR-017）

1. 開 4 個學生頁面 `/student`，輸入代碼（試著輸入小寫、前後加空白），分別選第 1～4 組：每頁顯示活動名稱、自己的組別與
   「等待老師開始」，沒有任何老師按鈕。
2. 老師控制頁：每組線上人數變成 1。第 5 個學生頁面也加入第 1 組：第 1 組變成 2。
3. 輸入不存在的代碼：顯示「找不到這個活動代碼」，可以重新輸入。
4. 第 2 組的頁面按「離開活動」：回到輸入代碼畫面，老師畫面第 2 組的線上人數減 1。

自動測試：`server/tests/integration/realtime-sync.test.ts`（線上人數）、`web/tests/student-page.test.tsx`。

## 情境 D：階段切換與同步（US3；FR-018～FR-024；SC-001）

準備：老師 1 頁、第 1 組 2 頁、第 2 組 2 頁，共 5 頁；另開第二個老師分頁（輸入 PIN）進入同一個活動。

1. 老師按「開始」：先出現確認對話方塊，說明切換後不能復原。確認後 5 頁（加上第二個老師分頁）都在 1 秒內顯示「搶答中」，
   學生頁出現本回合的題號列表（T2：第 1～4 題，題組標示小題數）。
2. 在第二個老師分頁再按「開始」：被拒絕，說明活動已經在搶答中，兩個老師分頁顯示相同的階段。
3. 老師按「結束」並確認：所有頁面在 1 秒內顯示「已結束」，學生頁自動切換到「搶答已結束」。
4. 再按一次「開始」（例如從另一個還沒更新的分頁）：被拒絕，說明「活動已結束，不能重新開始」。
5. 新建一個活動，在「準備中」時按「結束」：被拒絕，說明要先開始搶答。

自動測試：`server/tests/unit/activities/phase-rules.test.ts`、`server/tests/integration/realtime-sync.test.ts`、
`realtime-auth.test.ts`（學生與大螢幕送出切換被拒絕，SC-004）、`realtime-scale.test.ts`（10 組 50 個學生頁面，SC-002）。

## 情境 E：學生只收到自己組別的資料（FR-027；SC-005）

人工無法完整檢查，以自動測試為準：`server/tests/integration/realtime-filtering.test.ts` 記錄每個學生連線收到的全部內容，
確認沒有其他組別的資料。人工抽查：在第 1 組的頁面開開發者工具 → Network → WS，選取 `/socket.io` 連線看 Messages，
`student:snapshot` 的 `myGroup` 只有第 1 組，也沒有題目敘述。

## 情境 F：重新整理、中途加入、斷線重連（US4 情境 1～4；FR-025、FR-026；SC-003、SC-007）

1. 活動在「搶答中」時開一個新學生頁面加入：直接看到「搶答中」與題號列表。
2. 第 3 組的頁面重新整理 10 次：每次都回到第 3 組與目前階段（SC-003）。
3. 第 1 組的頁面開開發者工具 → Network → 把 Throttling 設成 Offline：頁面上方出現「連線中斷，正在重新連線」。
   這時老師按「結束」。把 Offline 改回 No throttling：3 秒內頁面自動顯示「已結束」，仍是第 1 組，不需要任何操作（SC-007
…（以下省略 2 字元）
```

### 執行指令：Check jsdom version and helpers　2026-10-23 02:14:09

```bash
node -e "console.log(require('jsdom/package.json').version)" ; grep -rn "formatTaipei" web/src | head; cat web/tests/setup.ts; grep -rn "environment" web/vitest.config.* vitest.config.* 2>/dev/null | head
```

結果：
```
29.1.1
web/src/pages/teacher/QuestionSetsPage.tsx:1:import { type QuestionSetSummary, QuestionSetSummarySchema, formatTaipeiMinute } from '@buzzer/shared';
web/src/pages/teacher/QuestionSetsPage.tsx:82:              <td className="px-3 py-2 whitespace-nowrap">{formatTaipeiMinute(new Date(item.importedAt))}</td>
web/src/pages/teacher/ActivitiesPage.tsx:1:import { type ActivitySummary, formatTaipeiMinute } from '@buzzer/shared';
web/src/pages/teacher/ActivitiesPage.tsx:67:              <td className="px-3 py-2 whitespace-nowrap">{formatTaipeiMinute(new Date(item.createdAt))}</td>
web/src/pages/teacher/ImportPreview.tsx:1:import { type ImportPreview as Preview, type ParseIssue, type Question, QuestionSetNameSchema, formatTaipeiTime } from '@buzzer/shared';
web/src/pages/teacher/ImportPreview.tsx:120:        <p>這份預覽保留到 {formatTaipeiTime(new Date(preview.expiresAt))}，超過時間請重新讀取。</p>
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// 沒有開啟 Vitest 的 globals，Testing Library 不會自動清除畫面，要在每個測試後手動清除。
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});
vitest.config.ts:11:          environment: 'node',
vitest.config.ts:19:          environment: 'node',
vitest.config.ts:28:          environment: 'jsdom',
```

### 執行指令：Test whether jsdom supports dialog showModal　2026-10-23 02:14:16

```bash
cat > /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/dlg.cjs <<'EOF'
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<dialog id=d><button>a</button></dialog>');
const d = dom.window.document.getElementById('d');
console.log(typeof d.showModal, typeof d.close);
try { d.showModal(); console.log('open', d.open); d.close(); console.log('closed', d.open); } catch (e) { console.log('err', e.message); }
EOF
node /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/dlg.cjs
```

結果：
```
Exit code 1
node:internal/modules/cjs/loader:1386
  throw err;
  ^

Error: Cannot find module 'jsdom'
Require stack:
- /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/dlg.cjs
    at Function._resolveFilename (node:internal/modules/cjs/loader:1383:15)
    at defaultResolveImpl (node:internal/modules/cjs/loader:1025:19)
    at resolveForCJSWithHooks (node:internal/modules/cjs/loader:1030:22)
    at Function._load (node:internal/modules/cjs/loader:1192:37)
    at TracingChannel.traceSync (node:diagnostics_channel:328:14)
    at wrapModuleLoad (node:internal/modules/cjs/loader:237:24)
    at Module.require (node:internal/modules/cjs/loader:1463:12)
    at require (node:internal/modules/helpers:147:16)
    at Object.<anonymous> (/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/dlg.cjs:1:19)
    at Module._compile (node:internal/modules/cjs/loader:1706:14) {
  code: 'MODULE_NOT_FOUND',
  requireStack: [
    '/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/dlg.cjs'
  ]
}

Node.js v22.22.0
```

### 執行指令：Run dialog support check with project node_modules　2026-10-23 02:14:21

```bash
NODE_PATH=$PWD/node_modules node /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/dlg.cjs
```

結果：
```
undefined undefined
err d.showModal is not a function
```

### 執行指令：Check jsdom dialog open property and display　2026-10-23 02:14:53

```bash
cat > /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/dlg.cjs <<'EOF'
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<dialog id=d><button>a</button></dialog>');
const w = dom.window;
const d = w.document.getElementById('d');
console.log('open prop' , 'open' in d, d.open, typeof w.HTMLDialogElement);
d.setAttribute('open',''); console.log(d.open, w.getComputedStyle(d).display);
d.removeAttribute('open'); console.log(d.open, w.getComputedStyle(d).display);
EOF
NODE_PATH=$PWD/node_modules node /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/dlg.cjs; grep -n '"react"' web/package.json package.json
```

結果：
```
open prop true false function
true block
false none
web/package.json:14:    "react": "^19.3.1",
```

### Write：`/home/claude/software_engineering_ncu_project/web/src/components/ConfirmDialog.tsx`　2026-10-23 02:15:06

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/web/src/components/ConfirmDialog.tsx (file state is current in your context — no need to Read it back)
```

### 執行指令：Add dialog polyfill; read control page test and helpers　2026-10-23 02:15:10

```bash
cat >> web/tests/setup.ts <<'EOF'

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
EOF
cat web/tests/activity-control-page.test.tsx; cat web/tests/helpers/fake-socket.ts web/tests/helpers/activity-sample.ts
```

結果：
```
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
  const socket = factory.sockets.at(-1);
  if (socket === undefined) throw new Error('應該建立連線');
  socket.respond = respond;
  await act(async () => {
    socket.fire('connect');
  });
  return socket;
}

describe('ActivityControlPage（FR-009、FR-011）', () => {
  it('以老師憑證連線並送出 teacher:watch；顯示代碼、名稱、階段、組別與題目', async () => {
    const socket = await openControlPage(async () => ({ ok: true, snapshot: 
…（以下省略 5881 字元）
```

### 執行指令：Read PhaseBadge and channel hook　2026-10-23 02:15:23

```bash
cat web/src/components/PhaseBadge.tsx && sed -n 1,60p web/src/realtime/useActivityChannel.ts
```

結果：
```
import { PHASE_LABELS, type Phase } from '@buzzer/shared';

const STYLES: Record<Phase, string> = {
  preparing: 'border-amber-700 bg-amber-50 text-amber-950',
  running: 'border-green-900 bg-green-700 text-white',
  ended: 'border-slate-700 bg-slate-200 text-slate-900',
};

const SIZES = {
  normal: 'px-3 py-0.5 text-base',
  large: 'px-5 py-1 text-2xl',
  screen: 'px-8 py-2 text-[64px] leading-tight',
} as const;

/** 階段標籤：準備中、搶答中、已結束三種顏色，文字一定同時顯示（不只靠顏色區分）。 */
export function PhaseBadge({ phase, size = 'normal' }: { phase: Phase; size?: keyof typeof SIZES }) {
  return <span className={`inline-block rounded-full border-2 font-bold whitespace-nowrap ${STYLES[phase]} ${SIZES[size]}`}>{PHASE_LABELS[phase]}</span>;
}
import type { Ack, AckFailure, ServerToClientEvents } from '@buzzer/shared';
import { useEffect, useRef, useState } from 'react';
import { type ActivitySocket, type ClientSocket, createSocket as createDefaultSocket } from './socket';

/** 連線狀態：第一次連線中、已連線、斷線後重新連線中（FR-026）。 */
export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting';

export type SnapshotEvent = 'teacher:snapshot' | 'student:snapshot' | 'screen:snapshot';
export type SnapshotOf<E extends SnapshotEvent> = Parameters<ServerToClientEvents[E]>[0];
export type ChannelError = AckFailure['error'];

export interface UseActivityChannelOptions<E extends SnapshotEvent, R extends { snapshot: SnapshotOf<E> }> {
  /** 目前的活動（例如老師頁面的活動編號、學生的代碼與組別）；改變時清掉快照並重新連線。`null` 表示不連線。 */
  key: string | null;
…（以下省略 1431 字元）
```

### 執行指令：Find phase-text usages in student tests and e2e　2026-10-23 02:15:45

```bash
grep -n "已結束\|搶答進行中\|開始搶答\|studentSnapshot\|it(" web/tests/student-page.test.tsx | head -40; grep -rn "活動已結束\|開始搶答\|搶答進行中" e2e web/src | grep -v messages.ts | head
```

結果：
```
24:function studentSnapshot(groupId: string, overrides: Partial<StudentSnapshot> = {}): StudentSnapshot {
44:  return { ok: true, activityId: ACTIVITY_ID, group: { id: groupId, name: `第 ${groupId.slice(1)} 組` }, snapshot: studentSnapshot(groupId) };
66:  it('輸入代碼 → 組別按鈕 → 選組後保存身分並顯示等待畫面，沒有老師控制項', async () => {
86:    for (const teacherControl of ['開始搶答', '結束搶答', '建立活動']) {
92:  it('代碼不存在時顯示「找不到這個活動代碼」並可以重新輸入', async () => {
107:  it('分頁已有身分時直接以該身分加入（重新整理後仍是原本的組別）', async () => {
128:  it('按「離開活動」送出 student:leave、清掉身分並回到輸入代碼畫面', async () => {
140:  it('階段改變時畫面跟著更新', async () => {
147:      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'running', revision: 2 }));
149:    expect(screen.getByRole('heading', { name: '搶答進行中' })).toBeTruthy();
151:      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'ended', revision: 3 }));
153:    expect(screen.getByRole('heading', { name: '活動已結束' })).toBeTruthy();
```

### 執行指令：Read student page test setup　2026-10-23 02:15:47

```bash
sed -n 1,66p web/tests/student-page.test.tsx && sed -n 80,92p web/tests/student-page.test.tsx && sed -n 136,160p web/tests/student-page.test.tsx
```

結果：
```
import type { StudentSnapshot } from '@buzzer/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { readStudentIdentity, writeStudentIdentity } from '../src/session/tab-storage';
import { ACTIVITY_ID } from './helpers/activity-sample';
import { type FakeSocket, fakeSocketFactory } from './helpers/fake-socket';
import { apiError, stubFetch } from './helpers/fetch-stub';

const factory = fakeSocketFactory();
vi.mock('../src/realtime/socket', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/realtime/socket')>()),
  createSocket: (auth?: { teacherToken: string }) => factory.createSocket(auth),
}));

beforeEach(() => {
  factory.sockets.length = 0;
});

const GROUPS = [1, 2, 3, 4].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` }));
const ACTIVITY = { activityId: ACTIVITY_ID, code: 'K7M2QX', name: '計算機概論學習單', phase: 'preparing', groups: GROUPS };

function studentSnapshot(groupId: string, overrides: Partial<StudentSnapshot> = {}): StudentSnapshot {
  const group = GROUPS.find((item) => item.id === groupId) ?? GROUPS[0]!;
  return {
    activityId: ACTIVITY_ID,
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'preparing',
    groups: GROUPS,
    round: { id: 'r1', questions: [{ number: 1, type: 'single', subQuestionCount: 1 }] },
    revision: 1,
    serverTi
…（以下省略 2537 字元）
```

### 執行指令：Add phase messages and danger button style　2026-10-23 02:15:54

```bash
python3 - <<'EOF'
p='web/src/pages/teacher/messages.ts'
s=open(p).read()
s=s.replace("""  presenceNote: '線上人數是開著學生頁面的分頁數；同一位學生開多個分頁會分別計算。',
};""","""  presenceNote: '線上人數是開著學生頁面的分頁數；同一位學生開多個分頁會分別計算。',
  /** 切換階段前的確認（FR-021）：說明切換到哪個階段、會發生什麼事與不能復原。 */
  phaseConfirm: {
    running: { title: '要切換到「搶答中」嗎？', body: '開始搶答後，學生就可以作答，不能回到準備中。' },
    ended: { title: '要切換到「已結束」嗎？', body: '結束後所有作答都不再接受，不能重新開始。' },
  },
  irreversible: '切換後不能復原。',
  phaseOffline: '連線恢復後才能切換階段。',
  phaseNoResponse: {
    message: '沒有收到伺服器的回應，不確定階段是否已經切換。',
    hint: '請確認網路連線；連線恢復後畫面會自動顯示目前的階段，再決定要不要重按。',
  },
};""")
open(p,'w').write(s)

p='web/src/components/styles.ts'
s=open(p).read()
s=s.replace("""export const textInput""","""/** 不能復原的操作（例如結束搶答）。 */
export const dangerButton =
  'rounded-md border-2 border-red-950 bg-red-800 px-5 py-2 font-bold text-white hover:bg-red-900 disabled:cursor-not-allowed disabled:border-slate-400 disabled:bg-slate-300 disabled:text-slate-600';

export const textInput""")
open(p,'w').write(s)
EOF
grep -n "PHASE_LABELS" shared/src/*.ts | head -3
```

結果：
```
shared/src/activity.ts:25:export const PHASE_LABELS: Readonly<Record<Phase, string>> = Object.freeze({
shared/src/activity.ts:107:        ctx.addIssue({ code: 'custom', message: `第 ${index + 1} 筆切換紀錄應該從「${PHASE_LABELS[expected]}」開始`, path: ['transitions', index, 'from'] });
```

### Write：`/home/claude/software_engineering_ncu_project/web/src/pages/teacher/PhaseControls.tsx`　2026-10-23 02:16:16

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/web/src/pages/teacher/PhaseControls.tsx (file state is current in your context — no need to Read it back)
```

### 執行指令：Wire PhaseControls into control page; update student messages　2026-10-23 02:16:32

```bash
python3 - <<'EOF'
p='web/src/pages/teacher/ActivityControlPage.tsx'
s=open(p).read()
s=s.replace("""import { PhaseBadge } from '../../components/PhaseBadge';
""","")
s=s.replace("""import { ACTIVITY_PAGE_MESSAGES } from './messages';
""","""import { ACTIVITY_PAGE_MESSAGES } from './messages';
import { PhaseControls } from './PhaseControls';
""")
s=s.replace(""" * 活動控制頁（FR-009～FR-011、FR-016～FR-021）：以即時通道取得老師版快照，顯示活動代碼（至少 72px）、
 * 階段、組別與題號。開始與結束由 US3 加入，各組線上人數由 US2 加入。""",""" * 活動控制頁（FR-009～FR-011、FR-016、FR-020、FR-021）：以即時通道取得老師版快照，顯示活動代碼（至少 72px）、
 * 階段與切換按鈕、各組線上人數與題號。""")
s=s.replace("""    <ControlView
      snapshot={channel.snapshot}
      presence={presence ?? channel.snapshot.presence}
      notice={created !== null && created.id === activityId ? ACTIVITY_PAGE_MESSAGES.created(created.code) : null}
    />""","""    <ControlView
      snapshot={channel.snapshot}
      presence={presence ?? channel.snapshot.presence}
      notice={created !== null && created.id === activityId ? ACTIVITY_PAGE_MESSAGES.created(created.code) : null}
      controls={<PhaseControls snapshot={channel.snapshot} socket={channel.socket} connected={channel.status === 'connected'} />}
    />""")
s=s.replace("""function ControlView({ snapshot, presence, notice }: { snapshot: TeacherSnapshot; presence: Presence; notice: string | null }) {
  return (
    <section className="space-y-8">
      {notice === null ? null : <Notice tone="success">{notice}</Notice>}
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-3xl font-bold">{snapshot.name}</h1>
        <PhaseBadge phase={snapshot.phase} size="large" />
      </div>
""","""function ControlView({ snapshot, presence, notice, controls }: { snapshot: TeacherSnapshot; presence: Presence; notice: string | null; controls: ReactNode }) {
  return (
    <section className="space-y-8">
      {notice === null ? null : <Notice tone="success">{notice}</Notice>}
      <h1 className="text-3xl font-bold">{snapshot.name}</h1>
      {controls}
""")
s=s.replace("import { useEffect, useMemo, useState } from 'react';","import { type ReactNode, useEffect, useMemo, useState } from 'react';")
open(p,'w').write(s)

p='web/src/pages/student/messages.ts'
s=open(p).read()
s=s.replace("""  waitingHint: '老師按下「開始搶答」後，這個畫面會自動更新。',
  running: '搶答進行中',
  runningHint: '搶答已經開始。',
  ended: '活動已結束',
  endedHint: '謝謝參與！',""","""  waitingHint: '老師開始搶答後，這個畫面會自動更新。',
  running: '搶答進行中',
  runningHint: (count: number) => `本回合共 ${count} 題。`,
  answerComingSoon: '作答功能即將開放',
  ended: '搶答已結束',
  endedHint: '謝謝參與！結果會由老師公布。',""")
open(p,'w').write(s)
EOF
grep -n "PHASE_TEXT\|text\." web/src/pages/student/StudentPhaseView.tsx
```

結果：
```
6:const PHASE_TEXT = {
17:  const text = PHASE_TEXT[snapshot.phase];
31:        <h1 className="text-4xl font-bold">{text.title}</h1>
32:        <p className="text-lg">{text.hint}</p>
```

### Write：`/home/claude/software_engineering_ncu_project/web/src/pages/student/StudentPhaseView.tsx`　2026-10-23 02:16:43

結果：
```
The file /home/claude/software_engineering_ncu_project/web/src/pages/student/StudentPhaseView.tsx has been updated successfully. (file state is current in your context — no need to Read it back)
```

### 執行指令：Add web US3 tests and run web test project　2026-10-23 02:17:17

```bash
python3 - <<'EOF'
p='web/tests/activity-control-page.test.tsx'
s=open(p).read()
s=s.replace("import { act, render, screen } from '@testing-library/react';","import { act, fireEvent, render, screen, within } from '@testing-library/react';")
s=s.replace("""    expect(screen.getByText(/同一位學生開多個分頁會分別計算/)).toBeTruthy();
  });
});""","""    expect(screen.getByText(/同一位學生開多個分頁會分別計算/)).toBeTruthy();
  });
});

describe('ActivityControlPage 階段切換（FR-020、FR-021、User Story 3）', () => {
  type Respond = FakeSocket['respond'];
  /** teacher:watch 回覆指定的快照，teacher:change-phase 交給 `onChange`。 */
  const server =
    (snapshot: TeacherSnapshot, onChange: Respond = async () => ({ ok: true, snapshot })): Respond =>
    async (event, payload) =>
      event === 'teacher:watch' ? { ok: true, snapshot } : onChange(event, payload);

  const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
  const changeRequests = (socket: FakeSocket) => socket.emitted.filter((item) => item.event === 'teacher:change-phase');

  it('準備中只有「開始」可以按、搶答中只有「結束」可以按、已結束兩個都不能按', async () => {
    const socket = await openControlPage(server(teacherSnapshot()));
    await screen.findByRole('button', { name: '開始' });
    expect([button('開始').disabled, button('結束').disabled]).toEqual([false, true]);

    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 2, phase: 'running' })));
    expect([button('開始').disabled, button('結束').disabled]).toEqual([true, false]);

    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 3, phase: 'ended' })));
    expect([button('開始').disabled, button('結束').disabled]).toEqual([true, true]);
  });

  it('按「開始」先出現確認對話方塊：說明切換到「搶答中」與不能復原，焦點在「取消」；取消時不送出', async () => {
    const socket = await openControlPage(server(teacherSnapshot()));
    fireEvent.click(await screen.findByRole('button', { name: '開始' }));

    const dialog = screen.getByRole('dialog', { name: '要切換到「搶答中」嗎？' });
    expect(dialog.textContent).toContain('開始搶答後，學生就可以作答，不能回到準備中。');
    expect(dialog.textContent).toContain('切換後不能復原。');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: '取消' }));

    fireEvent.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(changeRequests(socket)).toEqual([]);
  });

  it('按 Esc（對話方塊的 cancel 事件）等於取消', async () => {
    const socket = await openControlPage(server(teacherSnapshot({ phase: 'running', revision: 2 })));
    fireEvent.click(await screen.findByRole('button', { name: '結束' }));
    const dialog = screen.getByRole('dialog', { name: '要切換到「已結束」嗎？' });
    expect(dialog.textContent).toContain('結束後所有作答都不再接受，不能重新開始。');

    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(changeRequests(socket)).toEqual([]);
  });

  it('確定後送出 teacher:change-phase；廣播的快照更新階段與切換時間（台北時間）', async () => {
    const running = teacherSnapshot({
      revision: 2,
      phase: 'running',
      transitions: [{ from: 'preparing', to: 'running', at: '2026-11-03T06:05:00.000Z', by: { kind: 'teacher', teacherSessionId: 's1' } }],
    });
    const socket = await openControlPage(
      server(teacherSnapshot(), async () => {
        socket.fire('teacher:snapshot', running);
        return { ok: true, snapshot: running };
      }),
    );
    fireEvent.click(await screen.findByRole('button', { name: '開始' }));
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '確定' }));
    });

    expect(changeRequests(socket)).toEqual([{ event: 'teacher:change-phase', payload: { activityId: ACTIVITY_ID, to: 'running' } }]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('搶答中')).toBeTruthy();
    const log = screen.getByRole('list', { name: '階段紀錄' });
    expect(log.textContent).toContain('建立活動：2026-11-03 14:00');
    expect(log.textContent).toContain('準備中 → 搶答中：2026-11-03 14:05');
    expect([button('開始').disabled, button('結束').disabled]).toEqual([true, false]);
  });

  it('伺服器回覆錯誤時顯示訊息與下一步，階段不變', async () => {
    await openControlPage(
      server(teacherSnapshot(), async () => ({
        ok: false,
        error: { code: 'PHASE_ALREADY_CURRENT', message: '活動已經在「搶答中」。', hint: '畫面會自動更新到目前的階段，不需要再按一次。' },
      })),
    );
    fireEvent.click(await screen.findByRole('button', { name: '開始' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '確定' }));
    });
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('活動已經在「搶答中」。');
    expect(alert.textContent).toContain('畫面會自動更新到目前的階段');
    expect(screen.getByText('準備中')).toBeTruthy();
  });

  it('沒有收到回應時說明不確定是否已經切換', async () => {
    await openControlPage(server(teacherSnapshot(), () => Promise.reject(new Error('operation has timed out'))));
    fireEvent.click(await screen.findByRole('button', { name: '開始' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '確定' }));
    });
    expect(screen.getByRole('alert').textContent).toContain('沒有收到伺服器的回應，不確定階段是否已經切換。');
    expect(button('開始').disabled).toBe(false);
  });

  it('回覆 TEACHER_AUTH_REQUIRED 時回到 PIN 畫面', async () => {
    await openControlPage(server(teacherSnapshot(), async () => ({ ok: false, error: { code: 'TEACHER_AUTH_REQUIRED', message: '需要老師 PIN。' } })));
    fireEvent.click(await screen.findByRole('button', { name: '開始' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '確定' }));
    });
    expect(await screen.findByRole('heading', { level: 1, name: '輸入老師 PIN' })).toBeTruthy();
  });

  it('連線中斷時兩個按鈕都不能按，並說明連線恢復後才能切換', async () => {
    const socket = await openControlPage(server(teacherSnapshot()));
    await screen.findByRole('button', { name: '開始' });
    act(() => socket.fire('disconnect', 'transport close'));
    expect([button('開始').disabled, button('結束').disabled]).toEqual([true, true]);
    expect(screen.getByText('連線恢復後才能切換階段。')).toBeTruthy();
  });
});""")
s=s.replace("import { App } from '../src/App';","import type { TeacherSnapshot } from '@buzzer/shared';\nimport { App } from '../src/App';",1)
open(p,'w').write(s)

p='web/tests/student-page.test.tsx'
s=open(p).read()
s=s.replace("for (const teacherControl of ['開始搶答', '結束搶答', '建立活動'])","for (const teacherControl of ['開始', '結束', '建立活動'])")
s=s.replace("""    expect(screen.getByRole('heading', { name: '搶答進行中' })).toBeTruthy();
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'ended', revision: 3 }));
    });
    expect(screen.getByRole('heading', { name: '活動已結束' })).toBeTruthy();
  });""","""    expect(screen.getByRole('heading', { name: '搶答進行中' })).toBeTruthy();
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'ended', revision: 3 }));
    });
    expect(screen.getByRole('heading', { name: '搶答已結束' })).toBeTruthy();
    expect(screen.queryByRole('list', { name: '本回合的題目' })).toBeNull();
  });

  it('搶答中顯示本回合的全部題號，題組標示小題數，每題保留作答區（FR-018）', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '01'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const socket = await connect(joinOk);
    await screen.findByRole('heading', { name: '等待老師開始' });
    expect(screen.queryByRole('list', { name: '本回合的題目' })).toBeNull();

    const questions = [
      { number: 1, type: 'group', subQuestionCount: 2 },
      { number: 2, type: 'group', subQuestionCount: 2 },
      { number: 3, type: 'single', subQuestionCount: 1 },
      { number: 4, type: 'single', subQuestionCount: 1 },
    ] as const;
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'running', revision: 2, round: { id: 'r1', questions: [...questions] } }));
    });
    expect(screen.getByText('本回合共 4 題。')).toBeTruthy();
    const items = within(screen.getByRole('list', { name: '本回合的題目' })).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      '第 1 題題組（2 小題）作答功能即將開放',
      '第 2 題題組（2 小題）作答功能即將開放',
      '第 3 題作答功能即將開放',
      '第 4 題作答功能即將開放',
    ]);
  });""")
s=s.replace("import { act, fireEvent, render, screen } from '@testing-library/react';","import { act, fireEvent, render, screen, within } from '@testing-library/react';")
open(p,'w').write(s)
EOF
npx vitest run --project web 2>&1 | tail -40
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  13 passed (13)
      Tests  111 passed (111)
   Start at  02:17:20
   Duration  10.04s (environment 51%, tests 27%, import 10%, setup 8%, transform 3%)

Environment  |web| jsdom was created 13 times · 13.72s total, 51% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments
```

### 執行指令：Typecheck and run all tests; check lint scripts　2026-10-23 02:17:33

```bash
npm run typecheck 2>&1 | grep -E "rror TS" ; npx vitest run 2>&1 | tail -8; npx biome --version 2>/dev/null; grep -n '"lint\|"check\|"format' package.json
```

結果：
```
tests/integration/realtime-sync.test.ts(182,78): error TS2352: Conversion of type 'Ack' to type '{ snapshot: unknown; }' may be a mistake because neither type sufficiently overlaps with the other. If this was intentional, convert the expression to 'unknown' first.
      Tests  685 passed (685)
   Start at  02:17:48
   Duration  22.41s (import 35%, tests 32%, environment 26%, setup 4%, transform 3%, worker 1%)

Environment  |web| jsdom was created 13 times · 14.23s total, 51% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

0.3.3
22:    "check:secrets": "node scripts/check-secrets.mjs"
```

### 執行指令：View the line with type error　2026-10-23 02:18:21

```bash
sed -n 175,185p server/tests/integration/realtime-sync.test.ts
```

結果：
```
expect(teacher.received('teacher:snapshot')).toEqual([started.ack.snapshot]);
      }

      harness.advance(60_000);
      const ended = await changeAndMeasure(room.teachers[0]!, 'ended', room);
      expect(ended.ack).toMatchObject({ ok: true, snapshot: { phase: 'ended', revision: 3 } });
      expect(ended.elapsed).toBeLessThan(SYNC_LIMIT_MS);
      expect(room.teachers[0]!.received('teacher:snapshot').at(-1)).toEqual((ended.ack as { snapshot: unknown }).snapshot);
    });

    it('學生與大螢幕收到的題號列表為 T2 的第 1～4 題，題組的小題數為 2', async () => {
```

### 執行指令：Fix type error, re-typecheck, run biome　2026-10-23 02:18:25

```bash
python3 - <<'EOF'
p='server/tests/integration/realtime-sync.test.ts'
s=open(p).read()
s=s.replace("""      expect(ended.ack).toMatchObject({ ok: true, snapshot: { phase: 'ended', revision: 3 } });
      expect(ended.elapsed).toBeLessThan(SYNC_LIMIT_MS);
      expect(room.teachers[0]!.received('teacher:snapshot').at(-1)).toEqual((ended.ack as { snapshot: unknown }).snapshot);""","""      expect(ended.ack).toMatchObject({ ok: true, snapshot: { phase: 'ended', revision: 3 } });
      expect(ended.elapsed).toBeLessThan(SYNC_LIMIT_MS);
      if (!ended.ack.ok) return;
      expect(room.teachers[0]!.received('teacher:snapshot').at(-1)).toEqual(ended.ack.snapshot);""")
open(p,'w').write(s)
EOF
npm run typecheck 2>&1 | grep -E "rror TS"; npx biome check . 2>&1 | tail -20
```

### 進度清單　2026-10-23 02:18:27

```
002 活动与即时同步（implement）

✓ Phase 1–2 基础建设、老师 PIN、即时通道骨架
✓ Phase 3 US1 老师建立活动
✓ Phase 4 US2 学生加入活动
✱ Phase 5 US3 阶段切换与即时同步（伺服器、网页与测试已完成，正在跑 lint 与 e2e）
○ Phase 6 US4 重新整理与断线重连
○ Phase 7 US5 大屏幕
○ Phase 8 收尾（e2e、README、AI log）
```

結果：
```
(Bash completed with no output)
```

結果：
```
Status updated.
```

### 執行指令：Check CI steps and scripts　2026-10-23 02:18:45

```bash
cat .github/workflows/*.yml | grep -n "run:" ; sed -n 1,40p package.json | grep -n '"[a-z:]*":' | head -30
```

結果：
```
31:        run: npm ci
34:        run: npm run check:secrets
37:        run: npm run typecheck
40:        run: npm test
43:        run: npm run build
46:        run: npx playwright install --with-deps chromium
49:        run: npm run test:e2e
2:  "name": "classroom-buzzer",
3:  "version": "0.1.0",
4:  "private": true,
5:  "description": "Vibe Coding 課堂搶答系統（SpecKit 組）",
6:  "type": "module",
7:  "workspaces": [
12:  "engines": {
13:    "node": ">=22.22"
15:  "scripts": {
16:    "dev": "concurrently --kill-others-on-fail --names server,web --prefix-colors blue,green \"npm run dev -w server\" \"npm run dev -w web\"",
17:    "build": "npm run typecheck && npm run build -w web",
18:    "start": "npm run start -w server",
19:    "test": "vitest run",
21:    "typecheck": "tsc --noEmit -p tsconfig.json && npm run typecheck --workspaces",
22:    "check:secrets": "node scripts/check-secrets.mjs"
27:    "concurrently": "^10.0.6",
28:    "typescript": "~6.0.3",
29:    "vitest": "^5.0.5"
31:  "overrides": {
32:    "exceljs": {
33:      "uuid": "^11.1.1"
```

### 執行指令：Read activity session e2e spec　2026-10-23 02:18:47

```bash
cat e2e/activity-session.spec.ts
```

結果：
```
import { type Page, expect, test } from '@playwright/test';
import { enterTeacherPin } from './helpers/teacher';

/** 老師建立活動並停在控制頁，回傳活動代碼。 */
async function createActivity(page: Page, name: string): Promise<string> {
  await page.goto('/teacher/activities/new');
  await enterTeacherPin(page);
  await page.getByLabel('題目集').selectOption({ label: 'T2-group - 學習單（4 題）' });
  await page.getByLabel('活動名稱').fill(name);
  await page.getByRole('button', { name: '建立活動' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  return (await page.getByText(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u).textContent()) ?? '';
}

/** 學生分頁：輸入代碼、選組，等到等待畫面。 */
async function joinAsStudent(page: Page, code: string, group: string): Promise<void> {
  await page.goto('/student');
  await page.getByLabel('活動代碼').fill(code.toLowerCase());
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: group }).click();
  await expect(page.getByRole('heading', { name: '等待老師開始' })).toBeVisible();
}

// 002 的完整流程（quickstart）。題目集由 scripts/seed-question-set.mjs 放入（T2：4 題）。
// User Story 2～5 的學生、大螢幕與階段切換在 T083 加入。

test('老師輸入 PIN → 建立活動 → 控制頁顯示代碼、4 組與準備中，活動清單最前面是這個活動', async ({ page }) => {
  // 名稱加上時間，重複執行（沿用已啟動的伺服器）時也不會和上一次的活動混淆。
  const name = `E2E 活動 ${Date.now()}`;

  await page.goto('/teacher');
  await enterTeacherPin(page);
  await page.getByRole('navigation', { name: '老師功能' }).getByRole('link', { name: '活動' }).click();
  await page
…（以下省略 2736 字元）
```

### 執行指令：Add US3 e2e test and run local e2e　2026-10-23 02:19:04

```bash
python3 - <<'EOF'
p='e2e/activity-session.spec.ts'
s=open(p).read()
s=s.replace("""// User Story 2～5 的學生、大螢幕與階段切換在 T083 加入。""","""// User Story 4～5 的重新連線與大螢幕在 T083 加入。""")
s=s.replace("""test('學生輸入不存在的代碼時顯示找不到'""","""test('老師開始與結束：確認對話方塊、兩個老師分頁與兩組學生都同步，學生看到題號列表與「搶答已結束」', async ({ page, context }) => {
  const code = await createActivity(page, `E2E 階段 ${Date.now()}`);
  const otherTeacher = await context.newPage();
  await otherTeacher.goto(page.url());
  await enterTeacherPin(otherTeacher);
  await expect(otherTeacher.getByRole('button', { name: '開始' })).toBeEnabled();

  const students: Page[] = [];
  for (const group of ['第 1 組', '第 1 組', '第 2 組', '第 2 組']) {
    const student = await context.newPage();
    await joinAsStudent(student, code, group);
    students.push(student);
  }

  // 按 Esc 取消：不切換。
  await page.getByRole('button', { name: '開始' }).click();
  const startDialog = page.getByRole('dialog', { name: '要切換到「搶答中」嗎？' });
  await expect(startDialog).toContainText('開始搶答後，學生就可以作答，不能回到準備中。');
  await expect(startDialog).toContainText('切換後不能復原。');
  await expect(startDialog.getByRole('button', { name: '取消' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(startDialog).toBeHidden();
  await expect(page.getByRole('button', { name: '開始' })).toBeEnabled();

  await page.getByRole('button', { name: '開始' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  for (const teacher of [page, otherTeacher]) {
    await expect(teacher.getByRole('button', { name: '開始' })).toBeDisabled();
    await expect(teacher.getByRole('button', { name: '結束' })).toBeEnabled();
    await expect(teacher.getByRole('list', { name: '階段紀錄' })).toContainText('準備中 → 搶答中');
  }
  for (const student of students) {
    await expect(student.getByRole('heading', { name: '搶答進行中' })).toBeVisible();
    const questions = student.getByRole('list', { name: '本回合的題目' }).getByRole('listitem');
    await expect(questions).toHaveCount(4);
    await expect(questions.first()).toContainText('題組（2 小題）');
  }

  await otherTeacher.getByRole('button', { name: '結束' }).click();
  await expect(otherTeacher.getByRole('dialog', { name: '要切換到「已結束」嗎？' })).toContainText('結束後所有作答都不再接受，不能重新開始。');
  await otherTeacher.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  for (const teacher of [page, otherTeacher]) {
    await expect(teacher.getByRole('button', { name: '結束' })).toBeDisabled();
    await expect(teacher.getByRole('button', { name: '開始' })).toBeDisabled();
    await expect(teacher.getByRole('list', { name: '階段紀錄' })).toContainText('搶答中 → 已結束');
  }
  for (const student of students) {
    await expect(student.getByRole('heading', { name: '搶答已結束' })).toBeVisible();
  }
});

test('學生輸入不存在的代碼時顯示找不到'""")
open(p,'w').write(s)
EOF
cat > playwright.local.config.ts <<'EOF'
import base from './playwright.config';
import { defineConfig } from '@playwright/test';
export default defineConfig({ ...base, projects: [{ name: 'chromium', use: { ...(base.projects?.[0]?.use ?? {}), launchOptions: { executablePath: '/opt/pw-browsers/chromium' } } }] });
EOF
timeout 400 npx playwright test -c playwright.local.config.ts 2>&1 | tail -30
```

結果：
```
Running 10 tests using 1 worker

  ✓   1 [chromium] › e2e/activity-session.spec.ts:27:1 › 老師輸入 PIN → 建立活動 → 控制頁顯示代碼、4 組與準備中，活動清單最前面是這個活動 (1.2s)
  ✓   2 [chromium] › e2e/activity-session.spec.ts:58:1 › 4 個學生分頁分別加入 4 組；老師看到線上人數；重新整理後組別不變；離開後人數減少 (3.2s)
  ✓   3 [chromium] › e2e/activity-session.spec.ts:85:1 › 老師開始與結束：確認對話方塊、兩個老師分頁與兩組學生都同步，學生看到題號列表與「搶答已結束」 (3.7s)
  ✓   4 [chromium] › e2e/activity-session.spec.ts:136:1 › 學生輸入不存在的代碼時顯示找不到 (441ms)
  ✓   5 [chromium] › e2e/import-xlsx.spec.ts:8:1 › 上傳 T2 → 預覽 4 題、2 題題組 → 建立題目集 → 題目集清單出現該項目 (840ms)
  ✓   6 [chromium] › e2e/import-xlsx.spec.ts:37:1 › 取消預覽後回到匯入頁，不建立題目集 (667ms)
  ✓   7 [chromium] › e2e/smoke.spec.ts:5:1 › 首頁選擇老師 → 輸入 PIN → 前往匯入頁 (605ms)
  ✓   8 [chromium] › e2e/smoke.spec.ts:17:1 › 直接開啟老師頁面的網址：先輸入 PIN，再顯示該頁面 (496ms)
  ✓   9 [chromium] › e2e/smoke.spec.ts:25:1 › PIN 錯誤時停在 PIN 畫面；老師 API 沒有憑證時回 401 (497ms)
  ✓  10 [chromium] › e2e/smoke.spec.ts:37:1 › 健康檢查 API 回傳 ok (15ms)

  10 passed (29.1s)
```

### 執行指令：Capture screenshots of dialog and running views　2026-10-23 02:19:45

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad && cat > e2e/zz-shot.spec.ts <<EOF
import { expect, test } from '@playwright/test';
import { enterTeacherPin } from './helpers/teacher';
test('shot', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/teacher/activities/new');
  await enterTeacherPin(page);
  await page.getByLabel('題目集').selectOption({ label: 'T2-group - 學習單（4 題）' });
  await page.getByRole('button', { name: '建立活動' }).click();
  const code = (await page.getByText(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u).textContent()) ?? '';
  const student = await context.newPage();
  await student.setViewportSize({ width: 420, height: 900 });
  await student.goto('/student');
  await student.getByLabel('活動代碼').fill(code);
  await student.getByRole('button', { name: '下一步' }).click();
  await student.getByRole('button', { name: '第 1 組' }).click();
  await page.getByRole('button', { name: '開始' }).click();
  await page.screenshot({ path: '$SP/shot-dialog.png' });
  await page.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  await expect(student.getByRole('heading', { name: '搶答進行中' })).toBeVisible();
  await page.screenshot({ path: '$SP/shot-running.png', fullPage: true });
  await student.screenshot({ path: '$SP/shot-student.png', fullPage: true });
});
EOF
timeout 200 npx playwright test -c playwright.local.config.ts e2e/zz-shot.spec.ts 2>&1 | tail -5; rm e2e/zz-shot.spec.ts
```

結果：
```
Running 1 test using 1 worker

  ✓  1 [chromium] › e2e/zz-shot.spec.ts:3:1 › shot (1.7s)

  1 passed (19.0s)
```

### 工具：Read　2026-10-23 02:20:10

```json
{
 "file_path": "/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shot-dialog.png"
}
```

### 工具：Read　2026-10-23 02:20:11

```json
{
 "file_path": "/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shot-student.png"
}
```

### 工具：Read　2026-10-23 02:20:11

```json
{
 "file_path": "/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shot-running.png"
}
```

### 執行指令：Update quickstart scenario D wording　2026-10-23 02:20:25

```bash
python3 - <<'EOF'
p='specs/002-activity-session/quickstart.md'
s=open(p).read()
old="""1. 老師按「開始」：先出現確認對話方塊，說明切換後不能復原。確認後 5 頁（加上第二個老師分頁）都在 1 秒內顯示「搶答中」，
   學生頁出現本回合的題號列表（T2：第 1～4 題，題組標示小題數）。
2. 在第二個老師分頁再按「開始」：被拒絕，說明活動已經在搶答中，兩個老師分頁顯示相同的階段。
3. 老師按「結束」並確認：所有頁面在 1 秒內顯示「已結束」，學生頁自動切換到「搶答已結束」。
4. 再按一次「開始」（例如從另一個還沒更新的分頁）：被拒絕，說明「活動已結束，不能重新開始」。
5. 新建一個活動，在「準備中」時按「結束」：被拒絕，說明要先開始搶答。"""
new="""1. 老師按「開始」：先出現確認對話方塊，說明切換後不能復原，焦點在「取消」；按 Esc 或「取消」不切換。按「確定」後 5 頁
   （加上第二個老師分頁）都在 1 秒內顯示「搶答中」，學生頁出現本回合的題號列表（T2：第 1～4 題，題組標示小題數），
   老師頁的「階段紀錄」出現切換時間（台北時間）。
2. 第二個老師分頁的「開始」已經不能按，只有「結束」可以按，兩個老師分頁顯示相同的階段。兩個分頁幾乎同時按下「開始」時，
   只有一個成功，另一個顯示活動已經在「搶答中」（自動測試：`realtime-sync.test.ts`）。
3. 老師按「結束」並確認：所有頁面在 1 秒內顯示「已結束」，學生頁自動切換到「搶答已結束」，老師頁兩個按鈕都不能按。
4. 已結束的活動送出「開始」（例如從還沒更新的分頁）：伺服器拒絕，說明「活動已結束，不能重新開始」
   （自動測試：`phase-rules.test.ts`、`activity-service-phase.test.ts`）。
5. 新建一個活動：「準備中」時「結束」不能按；直接送出結束時伺服器拒絕，說明要先開始搶答（自動測試：`realtime-auth.test.ts`）。"""
assert old in s
s=s.replace(old,new)
open(p,'w').write(s)
EOF
grep -n "realtime-scale\|SC-002" specs/002-activity-session/tasks.md | head
```

結果：
```
236:- [ ] T082 [P] 寫 `server/tests/integration/realtime-scale.test.ts`：10 組各 5 個學生連線，加上老師與大螢幕共 52 個連線；老師開始與結束時，全部連線都在 1 秒內收到新的快照（SC-002）
```

### 執行指令：Mark US3 tasks done, secret scan, status　2026-10-23 02:20:32

```bash
sed -i -E 's/^- \[ \] (T0(5[7-9]|6[0-9]|70) )/- [X] \1/' specs/002-activity-session/tasks.md && grep -c "^- \[X\]" specs/002-activity-session/tasks.md && grep -n "^- \[ \] T0[5-7]" specs/002-activity-session/tasks.md | head -3; rm -f playwright.local.config.ts; npm run check:secrets 2>&1 | tail -2; git status --short
```

結果：
```
70
196:- [ ] T071 [P] [US4] 寫 `server/tests/integration/realtime-reconnect.test.ts`：學生連線以 `socket.io.engine.close()` 中斷（R-11），中斷期間老師結束活動；用戶端自動重新連線並重新送出 `student:join` 後，3 秒內收到「已結束」的快照，組別不變（SC-007）；搶答中才加入的連線第一份快照就是「搶答中」（US4 情境 1）；已結束的活動仍可以加入，直接收到「已結束」
197:- [ ] T072 [P] [US4] 寫 `server/tests/integration/restart-recovery.test.ts`：同一個暫存資料目錄建立「準備中」「搶答中」「已結束」三個活動 → 停止伺服器 → 用同一個資料目錄啟動新的伺服器 → 活動的數量、代碼、組別、階段、切換紀錄與 `revision` 完全相同；仍開著的學生與大螢幕連線在 10 秒內自動重新加入並收到重新啟動前的階段與組別（SC-008）；舊的老師憑證收到 `TEACHER_AUTH_REQUIRED`；切換階段的回覆送出前，活動檔案已經是新的階段（FR-022）
198:- [ ] T073 [P] [US4] 寫 `web/tests/connection-banner.test.tsx`：連線狀態為「重新連線中」時顯示「連線中斷，正在重新連線」（`role="status"`），恢復後消失；並在 `web/tests/use-activity-channel.test.tsx` 加入：重新連線後重新送出加入事件，收到快照前保留上一份快照

已檢查 341 個檔案，沒有發現機敏資料。
 M e2e/activity-session.spec.ts
 M server/src/activities/activity-service.ts
 M server/src/activities/snapshots.ts
 M server/src/realtime/activity-channel.ts
 M server/src/server.ts
 M server/tests/integration/realtime-sync.test.ts
 M server/tests/unit/activities/activity-service-create.test.ts
 M specs/002-activity-session/quickstart.md
 M specs/002-activity-session/tasks.md
 M web/src/components/styles.ts
 M web/src/pages/student/StudentPhaseView.tsx
 M web/src/pages/student/messages.ts
 M web/src/pages/teacher/ActivityControlPage.tsx
 M web/src/pages/teacher/messages.ts
 M web/tests/activity-control-page.test.tsx
 M web/tests/setup.ts
 M web/tests/student-page.test.tsx
?? server/src/activities/keyed-serial-queue.ts
?? server/src/acti
…（以下省略 470 字元）
```

### 執行指令：Commit US3 and push　2026-10-23 02:20:41

```bash
git add -A && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(002): US3 階段切換與即時同步（T057～T070）

- 伺服器：phase-rules 檢查切換順序、KeyedSerialQueue 讓同一個活動的切換依序執行、
  ActivityService.changePhase（保存成功才更新記憶體並廣播）、ActivityBroadcaster 送出老師版、
  各組學生版與大螢幕版快照；即時通道加入 teacher:change-phase 與 screen:watch
- 網頁：ConfirmDialog（<dialog>、焦點在「取消」、Esc 等於取消）；活動控制頁的「開始」「結束」、
  確認對話方塊、錯誤訊息與階段紀錄（台北時間）；學生頁搶答中顯示題號列表、已結束顯示「搶答已結束」
- 測試：phase-rules、keyed-serial-queue、activity-service-phase 單元測試；realtime-sync 階段同步
  （7 個連線 1 秒內收到）、realtime-auth（學生與大螢幕不能切換）、realtime-filtering（學生只收到自己組別）；
  網頁測試與 e2e 開始／結束流程
- quickstart 情境 D 依按鈕停用的行為更新說明

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 002-activity-session 2>&1 | tail -2; git log --oneline -1
```

結果：
```
remote: This repository moved. Please use the new location:        
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
147b0d1 feat(002): US3 階段切換與即時同步（T057～T070）
```

### 進度清單　2026-10-23 02:20:47

```
002 活动与即时同步（implement）

✓ Phase 1–2 基础建设、老师 PIN、即时通道骨架
✓ Phase 3 US1 老师建立活动
✓ Phase 4 US2 学生加入活动
✓ Phase 5 US3 阶段切换与即时同步（147b0d1，685 个单元/整合测试 + 10 个 e2e 通过）
✱ Phase 6 US4 重新整理与断线重连
○ Phase 7 US5 大屏幕
○ Phase 8 收尾（e2e、README、AI log）
```

結果：
```
Status updated.
```

### 執行指令：Read Phase 6 tasks　2026-10-23 02:20:49

```bash
sed -n '/## Phase 6/,/## Phase 7/p' specs/002-activity-session/tasks.md
```

結果：
```
## Phase 6: User Story 4 - 重新整理、中途加入、斷線重連、伺服器重新啟動（Priority: P2）

**Goal**：任何情況下頁面都直接顯示伺服器上目前的階段，學生仍是原本的組別；伺服器重新啟動後活動全部恢復

**Independent Test**：搶答中才加入的分頁直接看到「搶答中」；重新整理後組別與階段正確；中斷再恢復網路後自動回到目前階段；
重新啟動伺服器後活動清單與各活動的階段不變，學生分頁自動回到原本的組別

### Tests for User Story 4

- [ ] T071 [P] [US4] 寫 `server/tests/integration/realtime-reconnect.test.ts`：學生連線以 `socket.io.engine.close()` 中斷（R-11），中斷期間老師結束活動；用戶端自動重新連線並重新送出 `student:join` 後，3 秒內收到「已結束」的快照，組別不變（SC-007）；搶答中才加入的連線第一份快照就是「搶答中」（US4 情境 1）；已結束的活動仍可以加入，直接收到「已結束」
- [ ] T072 [P] [US4] 寫 `server/tests/integration/restart-recovery.test.ts`：同一個暫存資料目錄建立「準備中」「搶答中」「已結束」三個活動 → 停止伺服器 → 用同一個資料目錄啟動新的伺服器 → 活動的數量、代碼、組別、階段、切換紀錄與 `revision` 完全相同；仍開著的學生與大螢幕連線在 10 秒內自動重新加入並收到重新啟動前的階段與組別（SC-008）；舊的老師憑證收到 `TEACHER_AUTH_REQUIRED`；切換階段的回覆送出前，活動檔案已經是新的階段（FR-022）
- [ ] T073 [P] [US4] 寫 `web/tests/connection-banner.test.tsx`：連線狀態為「重新連線中」時顯示「連線中斷，正在重新連線」（`role="status"`），恢復後消失；並在 `web/tests/use-activity-channel.test.tsx` 加入：重新連線後重新送出加入事件，收到快照前保留上一份快照

### Implementation for User Story 4

- [ ] T074 [P] [US4] 建立 `web/src/components/ConnectionBanner.tsx`，放在老師控制頁、學生頁與大螢幕頁的最上方（FR-026）
- [ ] T075 [US4] 在 `web/src/realtime/useActivityChannel.ts`、`web/src/pages/teacher/ActivityControlPage.tsx` 與 `web/src/pages/student/StudentPage.tsx` 處理身分失效：`teacher:watch`、`teacher:change-phase` 回覆 `TEACHER_AUTH_REQUIRED` 時，前端清掉憑證並通知 `TeacherGate` 回到 PIN 畫面（與 HTTP 的 401 同一條路，T021）；學生頁加入回覆 `ACTIVITY_CODE_NOT_FOUND`、`GROUP_NOT_FOUND` 時清掉身分並說明「這個活動已經不存在，請向老師確認代碼」
- [ ] T076 [US4] 確認 `server/s
…（以下省略 200 字元）
```

### 執行指令：Read index.ts, repository load, and service load　2026-10-23 02:21:12

```bash
cat server/src/index.ts && sed -n 1,80p server/src/activities/json-file-activity-repository.ts && grep -n "load()" -A25 server/src/activities/activity-service.ts | head -40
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

const { httpServer } = await buildServer({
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
      : `Google 試算表匯入：停用（${google.status.reason}），仍可上傳 .xlsx`,
  );
  // PIN 只用 console.log 印在終端機，不經過 pino，不會寫進 log 檔（002 research R
…（以下省略 3977 字元）
```

### 執行指令：Find loadAll usages, JsonFileError, logger setup　2026-10-23 02:21:22

```bash
grep -rn "loadAll\|\.load()" server/src server/tests | grep -v "^.*://" | head -20; grep -n "class JsonFileError" -A15 server/src/storage/json-file.ts; cat server/src/logger.ts | head -30
```

結果：
```
server/src/activities/json-file-activity-repository.ts:21:  async loadAll(): Promise<Activity[]> {
server/src/activities/activity-service.ts:55:    const activities = await this.#deps.repository.loadAll();
server/src/activities/activity-repository.ts:6:  loadAll(): Promise<Activity[]>;
server/src/server.ts:78:  await activities.load();
server/tests/helpers/fake-activity-repository.ts:16:  async loadAll(): Promise<Activity[]> {
server/tests/unit/activities/json-file-activity-repository.test.ts:28:    expect(await repository.loadAll()).toEqual([]);
server/tests/unit/activities/json-file-activity-repository.test.ts:31:  it('保存後 loadAll 讀回相同內容；檔案為 activities/<id>.json，沒有留下 .tmp', async () => {
server/tests/unit/activities/json-file-activity-repository.test.ts:34:    expect(await repository.loadAll()).toEqual([activity]);
server/tests/unit/activities/json-file-activity-repository.test.ts:43:    expect(await repository.loadAll()).toEqual([sampleActivity({ revision: 2, name: '改過的名稱' })]);
server/tests/unit/activities/json-file-activity-repository.test.ts:51:    expect(await repository.loadAll()).toEqual([]);
server/tests/unit/activities/json-file-activity-repository.test.ts:62:    expect(await repository.loadAll()).toEqual([good]);
server/tests/unit/activities/activity-service-phase.test.ts:28:  await service.load();
server/tests/unit/activities/activity-service-create.test.ts:161:    await service.load();
12:export class JsonFileError extends Error {
13-  readonly path: string;
14-
…（以下省略 1242 字元）
```

### 執行指令：Read repository interface, fake, tests, server build　2026-10-23 02:21:34

```bash
cat server/src/activities/activity-repository.ts server/tests/helpers/fake-activity-repository.ts && sed -n 40,70p server/tests/unit/activities/json-file-activity-repository.test.ts && sed -n 60,110p server/src/server.ts
```

結果：
```
import type { Activity } from '@buzzer/shared';

/** 活動的保存方式（002 data-model「Activity」）。003～006 透過 `ActivityService` 修改活動，不直接使用。 */
export interface ActivityRepository {
  /** 讀回全部活動；格式錯誤的檔案略過並記錄 log。 */
  loadAll(): Promise<Activity[]>;
  /** 保存整個活動（覆蓋舊版本）；寫入完成後才回傳。 */
  save(activity: Activity): Promise<void>;
  /** 保存題目集原始 .xlsx 的副本，回傳檔名（記在 `Activity.sourceFile`）。 */
  saveSourceFile(activityId: string, data: Buffer): Promise<string>;
}
import type { Activity } from '@buzzer/shared';
import type { ActivityRepository } from '../../src/activities/activity-repository';

/** 記憶體中的活動儲存庫；`failNextSave` 模擬寫入失敗（例如磁碟已滿）。 */
export class FakeActivityRepository implements ActivityRepository {
  readonly saved = new Map<string, Activity>();
  readonly sourceFiles = new Map<string, Buffer>();
  /** 每次 `save` 的內容，依呼叫順序。 */
  readonly saves: Activity[] = [];
  failNextSave = false;

  constructor(initial: Activity[] = []) {
    for (const activity of initial) this.saved.set(activity.id, structuredClone(activity));
  }

  async loadAll(): Promise<Activity[]> {
    return [...this.saved.values()].map((activity) => structuredClone(activity));
  }

  async save(activity: Activity): Promise<void> {
    if (this.failNextSave) {
      this.failNextSave = false;
      throw new Error('模擬的寫入失敗');
    }
    this.saved.set(activity.id, structuredClone(activity));
    this.saves.push(structuredClone(activity));
  }

  async saveSourceFile(activityId: string, data: Buffer): Promise<string> {
    this.
…（以下省略 3115 字元）
```

### 執行指令：Read readJsonFile and JsonFileError usages　2026-10-23 02:21:42

```bash
sed -n 40,90p server/src/storage/json-file.ts; grep -rn "JsonFileError" server/src --include=*.ts | grep -v "^server/src/storage" 
```

結果：
```
export async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
  await writeFileAtomic(path, `${JSON.stringify(value, null, 2)}\n`);
}

/** 讀取並以 schema 驗證；檔案不存在時回傳 `null`。 */
export async function readJsonFile<T extends z.ZodType>(path: string, schema: T): Promise<z.output<T> | null> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
  try {
    return schema.parse(JSON.parse(text));
  } catch (error) {
    throw new JsonFileError(path, error);
  }
}

export function isNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}
server/src/question-sets/json-file-question-set-repository.ts:6:import { JsonFileError, isNotFound, readJsonFile, writeFileAtomic, writeJsonAtomic } from '../storage/json-file';
server/src/question-sets/json-file-question-set-repository.ts:70:      if (!(error instanceof JsonFileError)) throw error;
server/src/activities/json-file-activity-repository.ts:5:import { JsonFileError, isNotFound, readJsonFile, writeFileAtomic, writeJsonAtomic } from '../storage/json-file';
server/src/activities/json-file-activity-repository.ts:52:      if (!(error instanceof JsonFileError)) throw error;
```

### 執行指令：Read json-file imports　2026-10-23 02:21:45

```bash
sed -n 1,12p server/src/storage/json-file.ts
```

結果：
```
import { open, readFile, rename, rm } from 'node:fs/promises';
import { basename } from 'node:path';
import type { z } from 'zod';

/**
 * 本機 JSON 檔的保存工具（002 research R-08、約定 4），題目集與活動的儲存庫共用。
 * 寫入一律「先寫暫存檔、sync 到磁碟、再改名覆蓋」：寫到一半當機時，原本的檔案仍然完整；
 * 已經通知各頁面的狀態，也一定已經在磁碟上（FR-022）。
 */

/** 檔案存在，但不是 JSON 或不符合 schema。訊息含檔名，不含內容。 */
export class JsonFileError extends Error {
```

### 執行指令：Return skipped files from repository and sanitize log reason　2026-10-23 02:22:01

```bash
python3 - <<'EOF'
import re
p='server/src/storage/json-file.ts'
s=open(p).read()
s=s.replace("""import type { z } from 'zod';""","""import { z } from 'zod';""")
s=s.replace("""    super(`檔案「${basename(path)}」的格式不正確`, { cause });
    this.name = 'JsonFileError';
    this.path = path;
  }
}""","""    super(`檔案「${basename(path)}」的格式不正確`, { cause });
    this.name = 'JsonFileError';
    this.path = path;
  }

  /**
   * 可以寫進 log 的原因：不是 JSON，或不符合 schema 的欄位與說明（最多 5 項）。
   * JSON.parse 的錯誤訊息會帶出一段檔案內容，所以不使用原本的訊息。
   */
  get reason(): string {
    if (this.cause instanceof z.ZodError) {
      return this.cause.issues
        .slice(0, 5)
        .map((issue) => `${issue.path.join('.') || '(整個檔案)'}：${issue.message}`)
        .join('；');
    }
    return this.cause instanceof SyntaxError ? '不是有效的 JSON' : '無法解析';
  }
}""")
open(p,'w').write(s)

p='server/src/activities/activity-repository.ts'
s=open(p).read()
s=s.replace("""/** 活動的保存方式""","""/** 讀回的活動與無法讀取而略過的檔案。 */
export interface LoadedActivities {
  activities: Activity[];
  /** 略過的檔名（不含內容），啟動時在終端機提示（002 T076）。 */
  skippedFiles: string[];
}

/** 活動的保存方式""")
s=s.replace("""  /** 讀回全部活動；格式錯誤的檔案略過並記錄 log。 */
  loadAll(): Promise<Activity[]>;""","""  /** 讀回全部活動；格式錯誤的檔案略過並記錄 log。 */
  loadAll(): Promise<LoadedActivities>;""")
open(p,'w').write(s)

p='server/src/activities/json-file-activity-repository.ts'
s=open(p).read()
s=s.replace("""import type { ActivityRepository } from './activity-repository';""","""import type { ActivityRepository, LoadedActivities } from './activity-repository';""")
s=s.replace("""  async loadAll(): Promise<Activity[]> {
    let files: string[];
    try {
      files = await readdir(this.dir);
    } catch (error) {
      if (isNotFound(error)) return [];
      throw error;
    }
    const ids = files.filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -'.json'.length));
    const activities = await Promise.all(ids.map((id) => this.read(id)));
    return activities.filter((activity) => activity !== null);
  }""","""  async loadAll(): Promise<LoadedActivities> {
    let files: string[];
    try {
      files = await readdir(this.dir);
    } catch (error) {
      if (isNotFound(error)) return { activities: [], skippedFiles: [] };
      throw error;
    }
    const ids = files
      .filter((file) => file.endsWith('.json'))
      .map((file) => file.slice(0, -'.json'.length))
      .sort();
    const results = await Promise.all(ids.map(async (id) => ({ file: `${id}.json`, activity: await this.read(id) })));
    return {
      activities: results.flatMap((result) => (result.activity === null ? [] : [result.activity])),
      skippedFiles: results.filter((result) => result.activity === null).map((result) => result.file),
    };
  }""")
s=s.replace("""      this.logger.warn({ file, err: error.cause }, '活動檔案格式不正確，已略過');""","""      this.logger.warn({ file, reason: error.reason }, '活動檔案格式不正確，已略過');""")
open(p,'w').write(s)

p='server/tests/helpers/fake-activity-repository.ts'
s=open(p).read()
s=s.replace("""import type { ActivityRepository } from '../../src/activities/activity-repository';""","""import type { ActivityRepository, LoadedActivities } from '../../src/activities/activity-repository';""")
s=s.replace("""  async loadAll(): Promise<Activity[]> {
    return [...this.saved.values()].map((activity) => structuredClone(activity));
  }""","""  async loadAll(): Promise<LoadedActivities> {
    return { activities: [...this.saved.values()].map((activity) => structuredClone(activity)), skippedFiles: [] };
  }""")
open(p,'w').write(s)

p='server/tests/unit/activities/json-file-activity-repository.test.ts'
s=open(p).read()
s=s.replace("(await repository.loadAll())","(await repository.loadAll()).activities").replace("await repository.loadAll())","(await repository.loadAll()).activities)")
s=s.replace("""    expect((await repository.loadAll()).activities).toEqual([good]);
    const messages""","""    expect(await repository.loadAll()).toEqual({
      activities: [good],
      skippedFiles: ['11111111-1111-4111-8111-111111111111.json', '22222222-2222-4222-8222-222222222222.json', '33333333-3333-4333-8333-333333333333.json'],
    });
    const messages""")
s=s.replace("""    expect(JSON.stringify(warnings)).not.toContain('計算機概論學習單');""","""    expect(JSON.stringify(warnings)).not.toContain('計算機概論學習單');
    // JSON.parse 的錯誤訊息會帶出檔案內容，log 只寫原因。
    expect(JSON.stringify(warnings)).not.toContain('不是 JSON');
    expect(warnings.map((line) => line.reason)).toContain('不是有效的 JSON');""")
open(p,'w').write(s)
EOF
grep -n "loadAll" server/tests/unit/activities/json-file-activity-repository.test.ts; grep -n "warnings" server/tests/unit/activities/json-file-activity-repository.test.ts | head -5
```

結果：
```
28:    expect((await repository.loadAll()).activities).activities.toEqual([]);
31:  it('保存後 loadAll 讀回相同內容；檔案為 activities/<id>.json，沒有留下 .tmp', async () => {
34:    expect((await repository.loadAll()).activities).activities.toEqual([activity]);
43:    expect((await repository.loadAll()).activities).activities.toEqual([sampleActivity({ revision: 2, name: '改過的名稱' })]);
51:    expect((await repository.loadAll()).activities).activities.toEqual([]);
62:    expect((await repository.loadAll()).activities).activities.toEqual([good]);
13:  let warnings: Record<string, unknown>[];
18:    warnings = [];
19:    const logger = createLogger('warn', { write: (chunk: string) => void warnings.push(JSON.parse(chunk) as Record<string, unknown>) });
63:    const messages = warnings.map((line) => line.msg);
66:    expect(JSON.stringify(warnings)).not.toContain('計算機概論學習單');
```

### 執行指令：Fix repository test edits　2026-10-23 02:22:08

```bash
python3 - <<'EOF'
p='server/tests/unit/activities/json-file-activity-repository.test.ts'
s=open(p).read()
s=s.replace(".activities).activities.toEqual(",".activities).toEqual(")
s=s.replace("""    expect((await repository.loadAll()).activities).toEqual([good]);
    const messages""","""    expect(await repository.loadAll()).toEqual({
      activities: [good],
      skippedFiles: ['11111111-1111-4111-8111-111111111111.json', '22222222-2222-4222-8222-222222222222.json', '33333333-3333-4333-8333-333333333333.json'],
    });
    const messages""")
s=s.replace("""    expect(JSON.stringify(warnings)).not.toContain('計算機概論學習單');
    expect""","""    expect(JSON.stringify(warnings)).not.toContain('計算機概論學習單');
    // JSON.parse 的錯誤訊息會帶出檔案內容，log 只寫原因。
    expect(JSON.stringify(warnings)).not.toContain('不是 JSON');
    expect(warnings.map((line) => line.reason)).toContain('不是有效的 JSON');
    expect""",1) if "不是有效的 JSON" not in s else s
open(p,'w').write(s)
EOF
sed -n 50,80p server/tests/unit/activities/json-file-activity-repository.test.ts
```

結果：
```
// 原始檔不是活動，不會被當成活動讀回。
    expect((await repository.loadAll()).activities).toEqual([]);
  });

  it('格式錯誤、階段與切換紀錄不一致、檔名與編號不一致的檔案略過並記錄 log，其他活動照常讀回', async () => {
    const good = sampleActivity({ id: OTHER_ID, code: 'P3R8ST' });
    await repository.save(good);
    const dir = join(dataDir, 'activities');
    await writeFile(join(dir, '11111111-1111-4111-8111-111111111111.json'), '{ 不是 JSON');
    await writeFile(join(dir, '22222222-2222-4222-8222-222222222222.json'), JSON.stringify(sampleActivity({ id: '22222222-2222-4222-8222-222222222222', phase: 'running' })));
    await writeFile(join(dir, '33333333-3333-4333-8333-333333333333.json'), JSON.stringify(sampleActivity()));

    expect(await repository.loadAll()).toEqual({
      activities: [good],
      skippedFiles: ['11111111-1111-4111-8111-111111111111.json', '22222222-2222-4222-8222-222222222222.json', '33333333-3333-4333-8333-333333333333.json'],
    });
    const messages = warnings.map((line) => line.msg);
    expect(messages.filter((msg) => msg === '活動檔案格式不正確，已略過')).toHaveLength(2);
    expect(messages).toContain('活動檔名與內容的編號不一致，已略過');
    expect(JSON.stringify(warnings)).not.toContain('計算機概論學習單');
    // JSON.parse 的錯誤訊息會帶出檔案內容，log 只寫原因。
    expect(JSON.stringify(warnings)).not.toContain('不是 JSON');
    expect(warnings.map((line) => line.reason)).toContain('不是有效的 JSON');
  });
});
```

### 執行指令：Make load return a report　2026-10-23 02:22:16

```bash
python3 - <<'EOF'
p='server/src/activities/activity-service.ts'
s=open(p).read()
old="""  async load(): Promise<void> {
    const activities = await this.#deps.repository.loadAll();
    this.#byId.clear();
    this.#idByCode.clear();
    for (const activity of activities) {
      if (this.#idByCode.has(activity.code)) {
        this.#deps.logger.warn({ id: activity.id, code: activity.code }, '活動代碼和其他活動重複，已略過');
        continue;
      }
      this.#remember(activity);
    }
    this.#deps.logger.info({ count: this.#byId.size }, '已讀回活動');
  }"""
new="""  async load(): Promise<ActivityLoadReport> {
    const { activities, skippedFiles } = await this.#deps.repository.loadAll();
    const skipped = [...skippedFiles];
    this.#byId.clear();
    this.#idByCode.clear();
    for (const activity of activities) {
      if (this.#idByCode.has(activity.code)) {
        this.#deps.logger.warn({ id: activity.id, code: activity.code }, '活動代碼和其他活動重複，已略過');
        skipped.push(`${activity.id}.json`);
        continue;
      }
      this.#remember(activity);
    }
    this.#deps.logger.info({ count: this.#byId.size, skipped: skipped.length }, '已讀回活動');
    return { loaded: this.#byId.size, skippedFiles: skipped };
  }"""
assert old in s
s=s.replace(old,new)
open(p,'w').write(s)
EOF
grep -n "^export\|^/\*\*\|  /\*\* 從檔案\|async load" server/src/activities/activity-service.ts | head -20; sed -n 40,56p server/src/activities/activity-service.ts
```

結果：
```
23:export interface ActivityServiceDeps {
33:/** 本次只有一個回合（D1、D11）。 */
36:/**
40:export class ActivityService {
54:  async load(): Promise<ActivityLoadReport> {
174:export function toActivitySummary(activity: Activity): ActivitySummary {
186:/** 活動名稱去除前後空白後 1～100 字（FR-005）。 */
export class ActivityService {
  readonly #deps: ActivityServiceDeps;
  readonly #byId = new Map<string, Activity>();
  readonly #idByCode = new Map<string, string>();
  /** 已產生、還在保存中的代碼，避免兩個同時建立的活動拿到同一個代碼。 */
  readonly #reservedCodes = new Set<string>();
  /** 同一個活動的修改依序執行（R-06）。 */
  readonly #queue = new KeyedSerialQueue();

  constructor(deps: ActivityServiceDeps) {
    this.#deps = deps;
  }

  /** 讀回保存的全部活動；開始接受連線前呼叫（R-08）。 */
  async load(): Promise<ActivityLoadReport> {
    const { activities, skippedFiles } = await this.#deps.repository.loadAll();
    const skipped = [...skippedFiles];
```

### 執行指令：Wire load report into server and startup output　2026-10-23 02:22:26

```bash
python3 - <<'EOF'
p='server/src/activities/activity-service.ts'
s=open(p).read()
s=s.replace("""/** 本次只有一個回合（D1、D11）。 */""","""/** 啟動時讀回活動的結果；`index.ts` 在終端機顯示數量與略過的檔名（002 T076）。 */
export interface ActivityLoadReport {
  loaded: number;
  /** 格式錯誤、檔名不一致或代碼重複而略過的檔名（不含內容）。 */
  skippedFiles: string[];
}

/** 本次只有一個回合（D1、D11）。""",1)
open(p,'w').write(s)

p='server/src/server.ts'
s=open(p).read()
s=s.replace("""  await activities.load();
""","""  const loadReport = await activities.load();
""")
s=s.replace("""  return { app, importService, questionSets, activities, presence, broadcaster };""","""  return { app, importService, questionSets, activities, presence, broadcaster, loadReport };""")
open(p,'w').write(s)

p='server/src/index.ts'
s=open(p).read()
s=s.replace("""const { httpServer } = await buildServer({""","""// buildServer 讀回全部活動之後才回傳，所以開始監聽前活動都已經在記憶體中（FR-022、T076）。
const { httpServer, loadReport } = await buildServer({""")
s=s.replace("""import { join } from 'node:path';""","""import { join } from 'node:path';""")
s=s.replace("""      : `Google 試算表匯入：停用（${google.status.reason}），仍可上傳 .xlsx`,
  );""","""      : `Google 試算表匯入：停用（${google.status.reason}），仍可上傳 .xlsx`,
  );
  console.log(`已讀回 ${loadReport.loaded} 個活動。`);
  if (loadReport.skippedFiles.length > 0) {
    console.warn(
      `有 ${loadReport.skippedFiles.length} 個活動檔案無法讀取，已略過（檔案仍保留在 ${join(config.dataDir, 'activities')}）：${loadReport.skippedFiles.join('、')}`,
    );
  }""")
open(p,'w').write(s)
EOF
grep -n "BuiltServer\|BuiltApp\|interface\|type " server/src/server.ts | head
```

結果：
```
1:import { type Server as HttpServer, createServer } from 'node:http';
2:import type express from 'express';
6:import type { GoogleImport } from './guided-notes/google-auth';
7:import type { ParseOptions } from './guided-notes/parser';
10:import type { Logger } from './logger';
12:import type { QuestionSetRepository } from './question-sets/question-set-repository';
13:import type { RandomInt } from './random';
17:import { type RealtimeServer, attachRealtime } from './realtime/socket';
18:import type { TeacherAuth } from './teacher-auth/teacher-auth';
20:export interface ServerDeps {
```

### 執行指令：Read server.ts types　2026-10-23 02:22:36

```bash
sed -n 20,58p server/src/server.ts
```

結果：
```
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
```

### 執行指令：Add loadReport to BuiltApp　2026-10-23 02:22:39

```bash
python3 - <<'EOF'
p='server/src/server.ts'
s=open(p).read()
s=s.replace("""  broadcaster: ActivityBroadcaster;
}

export interface BuiltServer""","""  broadcaster: ActivityBroadcaster;
  /** 啟動時讀回活動的結果。 */
  loadReport: ActivityLoadReport;
}

export interface BuiltServer""")
open(p,'w').write(s)
EOF
grep -n "ActivityService" server/src/server.ts | head -3
```

結果：
```
3:import { ActivityService } from './activities/activity-service';
40:  activities: ActivityService;
71:  const activities = new ActivityService({
```

### 執行指令：Fix import, typecheck, run activity unit tests　2026-10-23 02:22:43

```bash
sed -i "3s/.*/import { type ActivityLoadReport, ActivityService } from '.\/activities\/activity-service';/" server/src/server.ts && npm run typecheck 2>&1 | grep -E "rror TS"; npx vitest run --project server server/tests/unit/activities 2>&1 | tail -5
```

結果：
```
src/activities/activity-service.ts(102,24): error TS2304: Cannot find name 'FIRST_ROUND_ID'.
 Test Files  1 failed | 7 passed (8)
      Tests  8 failed | 60 passed (68)
   Start at  02:22:58
   Duration  1.27s (import 59%, transform 23%, tests 16%, worker 2%)
[This command modified 1 file you've previously read: server/src/server.ts. Call Read before editing.]
```

### 執行指令：Inspect damaged section　2026-10-23 02:23:01

```bash
sed -n 30,46p server/src/activities/activity-service.ts
```

結果：
```
broadcaster: ActivityBroadcast;
}

/** 啟動時讀回活動的結果；`index.ts` 在終端機顯示數量與略過的檔名（002 T076）。 */
export interface ActivityLoadReport {
  loaded: number;
  /** 格式錯誤、檔名不一致或代碼重複而略過的檔名（不含內容）。 */
  skippedFiles: string[];
}

/** 本次只有一個回合（D1、D11）。
const FIRST_ROUND_ID = 'r1';

/**
 * 活動的建立、查詢與狀態（002 plan）。啟動時讀回全部活動放在記憶體（R-08），之後的查詢都不讀檔；
 * 修改一律「先保存再更新記憶體」，保存失敗時記憶體不變。003～006 透過這個服務修改活動。
 */
```

### 執行指令：Fix comment, typecheck, run server tests　2026-10-23 02:23:04

```bash
sed -i 's|^/\*\* 本次只有一個回合（D1、D11）。$|/** 本次只有一個回合（D1、D11）。 */|' server/src/activities/activity-service.ts && npm run typecheck 2>&1 | grep -E "rror TS"; npx vitest run --project server 2>&1 | tail -5
```

結果：
```
Duration  10.91s (import 58%, tests 37%, transform 4%, worker 1%)

    Isolate  42 workers spawned · ~154ms startup each (spawn + environment, per file)
             at least ~2.00s faster with isolate: false — reuses workers across files instead of one per file
[This command modified 1 file you've previously read: server/src/activities/activity-service.ts. Call Read before editing.]
```

### 執行指令：Show server test summary　2026-10-23 02:23:32

```bash
npx vitest run --project server 2>&1 | grep -E "Tests|Test Files|FAIL"
```

結果：
```
Test Files  42 passed (42)
      Tests  500 passed (500)
```

### 執行指令：Check TeacherSession type; expose loadReport in harness　2026-10-23 02:23:51

```bash
grep -n "export interface TeacherSession" -A6 server/src/teacher-auth/teacher-auth.ts; python3 - <<'EOF'
p='server/tests/helpers/realtime-harness.ts'
s=open(p).read()
s=s.replace("""    /** 目前這個伺服器實例的活動服務（重新啟動後是新的實例）。 */
    get activities() {
      return server.activities;
    },""","""    /** 目前這個伺服器實例的活動服務（重新啟動後是新的實例）。 */
    get activities() {
      return server.activities;
    },
    /** 目前這個伺服器實例啟動時讀回活動的結果。 */
    get loadReport() {
      return server.loadReport;
    },""")
open(p,'w').write(s)
EOF
```

結果：
```
5:export interface TeacherSession {
6-  sessionId: string;
7-}
8-
9-export interface IssuedTeacherSession extends TeacherSession {
10-  /** 老師憑證：32 個隨機位元組的 base64url，前端存在分頁的 sessionStorage。 */
11-  token: string;
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/realtime-reconnect.test.ts`　2026-10-23 02:24:27

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/realtime-reconnect.test.ts (file state is current in your context — no need to Read it back)
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/restart-recovery.test.ts`　2026-10-23 02:24:47

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/restart-recovery.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Run reconnect and restart tests　2026-10-23 02:24:49

```bash
npx vitest run --project server server/tests/integration/realtime-reconnect.test.ts server/tests/integration/restart-recovery.test.ts 2>&1 | grep -vE "^\s*$" | tail -40
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project
 ❯ |server| tests/integration/restart-recovery.test.ts (3 tests | 1 failed) 353ms
   ❯ 伺服器重新啟動後恢復（002 FR-022、SC-008） (3)
     × 「準備中」「搶答中」「已結束」三個活動完全恢復；開著的頁面自動回到原本的階段與組別；舊的老師憑證失效 292ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |server| tests/integration/restart-recovery.test.ts > 伺服器重新啟動後恢復（002 FR-022、SC-008） > 「準備中」「搶答中」「已結束」三個活動完全恢復；開著的頁面自動回到原本的階段與組別；舊的老師憑證失效
AssertionError: expected { loaded: 1, skippedFiles: [ …(2) ] } to deeply equal { loaded: 3, skippedFiles: [] }
- Expected
+ Received
  {
-   "loaded": 3,
-   "skippedFiles": [],
+   "loaded": 1,
+   "skippedFiles": [
+     "00000000-0000-4000-8000-000000000002.json",
+     "00000000-0000-4000-8000-000000000003.json",
+   ],
  }
 ❯ tests/integration/restart-recovery.test.ts:67:32
     65|
     66|     // 活動的數量、代碼、組別、階段、切換紀錄與版本號完全相同。
     67|     expect(harness.loadReport).toEqual({ loaded: 3, skippedFiles: [] }…
       |                                ^
     68|     expect(harness.activities.list()).toEqual(before.list);
     69|     expect(ids.map((id) => harness.activities.getById(id))).toEqual(be…
⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
 Test Files  1 failed | 1 passed (2)
      Tests  1 failed | 6 passed (7)
   Start at  02:24:52
   Duration  2.05s (import 44%, tests 38%, transform 18%)
```

### 執行指令：Read Activity schema refinements　2026-10-23 02:24:58

```bash
sed -n 50,70p shared/src/activity.ts && sed -n 85,145p shared/src/activity.ts && grep -n "sessionId" server/src/teacher-auth/teacher-auth.ts | head
```

結果：
```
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

/** 建立活動時複製的題目集內容；之後題目集被修改或刪除都不影響活動（spec 假設）。 */
export const ActivitySchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.uuid(),
    code: ActivityCodeSchema,
    name: ActivityNameSchema,
    createdAt: z.iso.datetime(),
    /** 每次保存遞增，重新啟動後延續（002 research R-04）。 */
    revision: z.number().int().positive(),
    phase: PhaseSchema,
    transitions: z.array(PhaseTransitionSchema),
    groups: z.array(GroupSchema).min(GROUP_COUNT_MIN).max(GROUP_COUNT_MAX),
    rounds: z.array(RoundSchema).min(1),
    questionSet: ActivityQuestionSetSchema,
    /** 原始 .xlsx 副本的檔名；來源是 Google 試算表或原始檔已不存在時為 `null`。 */
    sourceFile: z.string().min(1).nullable(),
  })
  .superRefine((activity, ctx) => {
    let expected: Phase = 'preparing';
    let previousAt = '';
    activity.transitions.forEach((transition, index) => {
   
…（以下省略 1801 字元）
```

### 執行指令：Check sessionId used in phase unit tests　2026-10-23 02:25:02

```bash
grep -n "sessionId" server/tests/unit/activities/activity-service-phase.test.ts server/tests/helpers/*.ts | head
```

結果：
```
server/tests/unit/activities/activity-service-phase.test.ts:12:const TEACHER = { sessionId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' };
server/tests/unit/activities/activity-service-phase.test.ts:13:const OTHER_TEACHER = { sessionId: '1b2c3d4e-5f60-4718-8293-a4b5c6d7e8f9' };
server/tests/unit/activities/activity-service-phase.test.ts:59:    expect(activity?.transitions).toEqual([{ from: 'preparing', to: 'running', at: '2026-11-03T06:05:12.345Z', by: { kind: 'teacher', teacherSessionId: TEACHER.sessionId } }]);
server/tests/unit/activities/activity-service-phase.test.ts:72:      ['preparing', 'running', '2026-11-03T06:05:12.345Z', { kind: 'teacher', teacherSessionId: TEACHER.sessionId }],
server/tests/unit/activities/activity-service-phase.test.ts:73:      ['running', 'ended', '2026-11-03T06:06:42.345Z', { kind: 'teacher', teacherSessionId: OTHER_TEACHER.sessionId }],
```

### 執行指令：Validate before save in changePhase; rerun server tests　2026-10-23 02:25:08

```bash
python3 - <<'EOF'
p='server/src/activities/activity-service.ts'
s=open(p).read()
old="""      checkTransition(current.phase, to);
      const next: Activity = {
        ...current,
        revision: current.revision + 1,
        phase: to,
        transitions: [
          ...current.transitions,
          { from: current.phase, to, at: this.#deps.clock().toISOString(), by: { kind: 'teacher', teacherSessionId: teacher.sessionId } },
        ],
      };"""
new="""      checkTransition(current.phase, to);
      // 和建立時一樣先以 schema 驗證，不保存重新啟動後讀不回來的內容。
      const next = ActivitySchema.parse({
        ...current,
        revision: current.revision + 1,
        phase: to,
        transitions: [
          ...current.transitions,
          { from: current.phase, to, at: this.#deps.clock().toISOString(), by: { kind: 'teacher', teacherSessionId: teacher.sessionId } },
        ],
      } satisfies Activity);"""
assert old in s
s=s.replace(old,new)
open(p,'w').write(s)
p='server/tests/integration/restart-recovery.test.ts'
s=open(p).read()
s=s.replace("const TEACHER = { sessionId: 'restart-test-session' };","const TEACHER = { sessionId: '6f5e4d3c-2b1a-4098-8f7e-6d5c4b3a2918' };")
open(p,'w').write(s)
EOF
grep -n "ActivitySchema" server/src/activities/activity-service.ts | head -3; npm run typecheck 2>&1 | grep -E "rror TS"; npx vitest run --project server 2>&1 | grep -E "Tests |Test Files|FAIL|✗|×"
```

結果：
```
4:  ActivitySchema,
92:      const activity = ActivitySchema.parse({
134:      const next = ActivitySchema.parse({
tests/integration/realtime-reconnect.test.ts(82,51): error TS2352: Conversion of type 'Ack' to type '{ snapshot: unknown; }' may be a mistake because neither type sufficiently overlaps with the other. If this was intentional, convert the expression to 'unknown' first.
tests/integration/realtime-reconnect.test.ts(93,51): error TS2352: Conversion of type 'Ack' to type '{ snapshot: unknown; }' may be a mistake because neither type sufficiently overlaps with the other. If this was intentional, convert the expression to 'unknown' first.
 Test Files  44 passed (44)
      Tests  507 passed (507)
```

### 執行指令：Fix types; run reconnect/restart tests 3 times for flakiness　2026-10-23 02:25:46

```bash
python3 - <<'EOF'
p='server/tests/integration/realtime-reconnect.test.ts'
s=open(p).read()
s=s.replace("""/** SC-007：網路恢復後 3 秒內回到目前的階段。 */""","""/** 成功回覆中的快照。 */
const snapshotOf = (ack: Ack | undefined): unknown => (ack?.ok === true ? ack.snapshot : undefined);

/** SC-007：網路恢復後 3 秒內回到目前的階段。 */""")
s=s.replace("StudentSnapshotSchema.parse((rejoin.ack as { snapshot: unknown }).snapshot)","StudentSnapshotSchema.parse(snapshotOf(rejoin.ack))")
s=s.replace("StudentSnapshotSchema.parse((student.joins[0]!.ack as { snapshot: unknown }).snapshot)","StudentSnapshotSchema.parse(snapshotOf(student.joins[0]?.ack))")
open(p,'w').write(s)
EOF
npm run typecheck 2>&1 | grep -E "rror TS"; for i in 1 2 3; do npx vitest run --project server server/tests/integration/realtime-reconnect.test.ts server/tests/integration/restart-recovery.test.ts 2>&1 | grep -E "Tests "; done
```

結果：
```
Tests  7 passed (7)
      Tests  7 passed (7)
      Tests  7 passed (7)
```

### 進度清單　2026-10-23 02:26:12

```
002 活动与即时同步（implement）

✓ Phase 1–2 基础建设、老师 PIN、即时通道骨架
✓ Phase 3 US1 老师建立活动
✓ Phase 4 US2 学生加入活动
✓ Phase 5 US3 阶段切换与即时同步（147b0d1）
✱ Phase 6 US4 重新整理与断线重连（伺服器端测试已完成，还找到并修了一个保存前没验证的问题；正在做网页连线提示）
○ Phase 7 US5 大屏幕
○ Phase 8 收尾（e2e、README、AI log）
```

結果：
```
Status updated.
```

### 執行指令：Read rest of channel hook and its tests　2026-10-23 02:26:15

```bash
sed -n 60,200p web/src/realtime/useActivityChannel.ts && grep -n "it(" web/tests/use-activity-channel.test.tsx
```

結果：
```
if (key === null) return undefined;
    const create = callbacks.current.createSocket ?? createDefaultSocket;
    const channel = create(teacherToken === undefined ? undefined : { teacherToken });
    const { socket } = channel;
    let active = true;

    const update = (change: (current: ChannelState<SnapshotOf<E>>) => Partial<ChannelState<SnapshotOf<E>>>) => {
      if (!active) return;
      setState((current) => {
        const base = current.key === key ? current : initialState<SnapshotOf<E>>(key);
        return { ...base, ...change(base), key };
      });
    };
    const apply = (snapshot: SnapshotOf<E>) => {
      update((current) => (current.snapshot !== null && snapshot.revision < current.snapshot.revision ? {} : { snapshot }));
    };

    const onConnect = () => {
      update(() => ({ status: 'connected' }));
      callbacks.current.join(socket).then(
        (ack) => {
          if (!active) return;
          if (ack.ok) {
            apply(ack.snapshot);
            update(() => ({ error: null }));
            callbacks.current.onJoined?.(ack);
          } else {
            update(() => ({ error: ack.error }));
            callbacks.current.onJoinError?.(ack.error);
          }
        },
        () => {
          // 回覆逾時：連線多半已中斷，重新連線後會再送一次加入事件。
        },
      );
    };
    const onDisconnect = () => update(() => ({ status: 'reconnecting' }));

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', on
…（以下省略 1310 字元）
```

### 執行指令：Read channel hook tests　2026-10-23 02:26:19

```bash
sed -n 1,130p web/tests/use-activity-channel.test.tsx
```

結果：
```
import type { Ack, ScreenSnapshot } from '@buzzer/shared';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { type UseActivityChannelOptions, useActivityChannel } from '../src/realtime/useActivityChannel';
import { type FakeSocket, fakeSocketFactory } from './helpers/fake-socket';

type JoinResult = { snapshot: ScreenSnapshot };

function screenSnapshot(overrides: Partial<ScreenSnapshot> = {}): ScreenSnapshot {
  return {
    activityId: '7d1f2a3b-4c5d-4e6f-8a7b-9c0d1e2f3a4b',
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'preparing',
    groups: [
      { id: 'g1', order: 1, name: '第 1 組' },
      { id: 'g2', order: 2, name: '第 2 組' },
    ],
    round: { id: 'r1', questions: [{ number: 1, type: 'single', subQuestionCount: 1 }] },
    revision: 1,
    serverTime: '2026-11-03T06:00:00.000Z',
    ...overrides,
  };
}

/** 可以由測試決定何時回覆的加入事件。 */
function controllableJoin() {
  const pending: ((ack: Ack<JoinResult>) => void)[] = [];
  const calls: unknown[] = [];
  const join = (socket: unknown) => {
    calls.push(socket);
    return new Promise<Ack<JoinResult>>((resolve) => pending.push(resolve));
  };
  /** 回覆最早一個還沒回覆的加入事件。 */
  const reply = async (ack: Ack<JoinResult>) => {
    const resolve = pending.shift();
    if (resolve === undefined) throw new Error('沒有等待中的加入事件');
    await act(async () => {
      resolve(ack);
    });
  };
  return { join, reply, calls };
}

function setup(initialKey: string | null 
…（以下省略 3394 字元）
```

### 執行指令：Check status role usage and StudentPage　2026-10-23 02:26:26

```bash
grep -rn "'status'" web/tests e2e | head; sed -n 1,200p web/src/pages/student/StudentPage.tsx
```

結果：
```
web/tests/teacher-gate.test.tsx:76:    expect(screen.getByRole('status').textContent).toContain('正在確認老師身分');
web/tests/student-page.test.tsx:112:    expect(screen.getByRole('status').textContent).toContain('正在加入活動');
import type { StudentActivityResponse, StudentIdentity } from '@buzzer/shared';
import { useState } from 'react';
import { getStudentActivity } from '../../api/client';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { type ChannelError, useActivityChannel } from '../../realtime/useActivityChannel';
import { newParticipantId } from '../../session/participant-id';
import { clearStudentIdentity, readStudentIdentity, writeStudentIdentity } from '../../session/tab-storage';
import { GroupPicker } from './GroupPicker';
import { JoinForm } from './JoinForm';
import { StudentPhaseView } from './StudentPhaseView';
import { STUDENT_MESSAGES } from './messages';

type Step = { kind: 'enter-code'; error: DisplayError | null } | { kind: 'pick-group'; activity: StudentActivityResponse } | { kind: 'joined'; identity: StudentIdentity };

/**
 * 學生頁面（User Story 2）：輸入代碼 → 選組 → 依階段顯示。身分保存在這個分頁（R-02），
 * 重新整理後直接以原本的組別重新加入；活動或組別已不存在時清掉身分、回到輸入代碼。
 */
export function StudentPage() {
  const [step, setStep] = useState<Step>(() => {
    const identity = readStudentIdentity();
    return identity === null ? { kind: 'enter-code', error: null } : { kind: 'joine
…（以下省略 2679 字元）
```

### 執行指令：Find rejoin failure handling in tests　2026-10-23 02:26:31

```bash
grep -n "rejoinFailed\|已經不存在\|ACTIVITY_CODE_NOT_FOUND" -n web/tests/student-page.test.tsx web/src -r | head; sed -n 92,128p web/tests/student-page.test.tsx
```

結果：
```
web/tests/student-page.test.tsx:94:    stubFetch(() => (exists ? { status: 200, body: ACTIVITY } : apiError(404, 'ACTIVITY_CODE_NOT_FOUND', '找不到這個活動代碼。', '請向老師確認代碼後重新輸入。')));
web/tests/student-page.test.tsx:118:  it.each(['GROUP_NOT_FOUND', 'ACTIVITY_CODE_NOT_FOUND'])('加入回覆 %s 時清掉身分、回到輸入代碼畫面', async (code) => {
web/src/pages/student/StudentPage.tsx:67:      if (result.activityId !== identity.activityId) onReset({ message: STUDENT_MESSAGES.rejoinFailed, hint: null });
web/src/pages/student/StudentPage.tsx:70:      if (error.code === 'ACTIVITY_CODE_NOT_FOUND' || error.code === 'GROUP_NOT_FOUND') {
web/src/pages/student/messages.ts:13:  rejoinFailed: '原本加入的活動已經不存在，請重新輸入活動代碼。',
  it('代碼不存在時顯示「找不到這個活動代碼」並可以重新輸入', async () => {
    let exists = false;
    stubFetch(() => (exists ? { status: 200, body: ACTIVITY } : apiError(404, 'ACTIVITY_CODE_NOT_FOUND', '找不到這個活動代碼。', '請向老師確認代碼後重新輸入。')));
    renderStudent();
    fireEvent.change(screen.getByLabelText('活動代碼'), { target: { value: 'ZZZZZZ' } });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect((await screen.findByRole('alert')).textContent).toContain('找不到這個活動代碼。');
    expect(screen.getByLabelText('活動代碼').getAttribute('aria-invalid')).toBe('true');

    exists = true;
    fireEvent.change(screen.getByLabelText('活動代碼'), { target: { value: 'K7M2QX' } });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(await screen.findByRole('button', { name: '第 1 組' })).toBeTruthy();
  });

  it
…（以下省略 1226 字元）
```

### 執行指令：Add ConnectionBanner and wire into pages; update rejoin message　2026-10-23 02:26:55

```bash
cat > web/src/components/ConnectionBanner.tsx <<'EOF'
import type { ConnectionStatus } from '../realtime/useActivityChannel';

/**
 * 連線中斷時顯示在頁面最上方（FR-026）：說明正在自動重新連線，恢復後畫面會自動回到目前的階段。
 * 第一次連線與已連線時不顯示。
 */
export function ConnectionBanner({ status }: { status: ConnectionStatus }) {
  if (status !== 'reconnecting') return null;
  return (
    <div role="status" className="sticky top-0 z-10 rounded-md border-2 border-amber-800 bg-amber-100 px-4 py-3 text-amber-950">
      <p className="text-lg font-bold">連線中斷，正在重新連線…</p>
      <p>恢復後畫面會自動更新到目前的階段，不需要重新整理。</p>
    </div>
  );
}
EOF
python3 - <<'EOF'
p='web/src/pages/teacher/ActivityControlPage.tsx'
s=open(p).read()
s=s.replace("""import { ErrorMessage } from '../../components/ErrorMessage';""","""import { ConnectionBanner } from '../../components/ConnectionBanner';
import { ErrorMessage } from '../../components/ErrorMessage';""")
s=s.replace("""  return (
    <ControlView
      snapshot={channel.snapshot}
      presence={presence ?? channel.snapshot.presence}
      notice={created !== null && created.id === activityId ? ACTIVITY_PAGE_MESSAGES.created(created.code) : null}
      controls={<PhaseControls snapshot={channel.snapshot} socket={channel.socket} connected={channel.status === 'connected'} />}
    />
  );""","""  return (
    <div className="space-y-6">
      <ConnectionBanner status={channel.status} />
      <ControlView
        snapshot={channel.snapshot}
        presence={presence ?? channel.snapshot.presence}
        notice={created !== null && created.id === activityId ? ACTIVITY_PAGE_MESSAGES.created(created.code) : null}
        controls={<PhaseControls snapshot={channel.snapshot} socket={channel.socket} connected={channel.status === 'connected'} />}
      />
    </div>
  );""")
open(p,'w').write(s)

p='web/src/pages/student/StudentPage.tsx'
s=open(p).read()
s=s.replace("""import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';""","""import { ConnectionBanner } from '../../components/ConnectionBanner';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';""")
s=s.replace("""      if (result.activityId !== identity.activityId) onReset({ message: STUDENT_MESSAGES.rejoinFailed, hint: null });
    },
    onJoinError: (error: ChannelError) => {
      if (error.code === 'ACTIVITY_CODE_NOT_FOUND' || error.code === 'GROUP_NOT_FOUND') {
        onReset({ message: error.message, hint: error.hint ?? null });
      }
    },""","""      if (result.activityId !== identity.activityId) onReset(STUDENT_MESSAGES.rejoinFailed);
    },
    onJoinError: (error: ChannelError) => {
      if (error.code === 'ACTIVITY_CODE_NOT_FOUND' || error.code === 'GROUP_NOT_FOUND') onReset(STUDENT_MESSAGES.rejoinFailed);
    },""")
s=s.replace("""  if (channel.snapshot === null) {
    return (
      <section className="space-y-4">
        {channel.error === null ? <p role="status">{STUDENT_MESSAGES.joining}</p> : <ErrorMessage error={{ message: channel.error.message, hint: channel.error.hint ?? null }} />}
      </section>
    );
  }
  return <StudentPhaseView snapshot={channel.snapshot} onLeave={leave} />;""","""  if (channel.snapshot === null) {
    return (
      <section className="space-y-4">
        {channel.error === null ? <p role="status">{STUDENT_MESSAGES.joining}</p> : <ErrorMessage error={{ message: channel.error.message, hint: channel.error.hint ?? null }} />}
      </section>
    );
  }
  return (
    <div className="space-y-6">
      <ConnectionBanner status={channel.status} />
      <StudentPhaseView snapshot={channel.snapshot} onLeave={leave} />
    </div>
  );""")
s=s.replace(""" * 重新整理後直接以原本的組別重新加入；活動或組別已不存在時清掉身分、回到輸入代碼。""",""" * 重新整理或重新連線後直接以原本的組別重新加入（FR-025、FR-026）；活動或組別已不存在時清掉身分、回到輸入代碼。""")
open(p,'w').write(s)

p='web/src/pages/student/messages.ts'
s=open(p).read()
s=s.replace("""  rejoinFailed: '原本加入的活動已經不存在，請重新輸入活動代碼。',""","""  /** 以分頁中保存的身分重新加入，但活動或組別已經不存在（例如資料被清除）。 */
  rejoinFailed: { message: '這個活動已經不存在。', hint: '請向老師確認活動代碼後重新輸入。' },""")
open(p,'w').write(s)

p='web/tests/student-page.test.tsx'
s=open(p).read()
s=s.replace("""    expect(await screen.findByLabelText('活動代碼')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('找不到這個活動代碼。');
    expect(readStudentIdentity()).toBeNull();""","""    expect(await screen.findByLabelText('活動代碼')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('這個活動已經不存在。請向老師確認活動代碼後重新輸入。');
    expect(readStudentIdentity()).toBeNull();""")
open(p,'w').write(s)
EOF
grep -n "rejoinFailed\|activityId !== " web/tests/student-page.test.tsx | head
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Add web US4 tests and run web suite　2026-10-23 02:27:13

```bash
cat > web/tests/connection-banner.test.tsx <<'EOF'
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ConnectionBanner } from '../src/components/ConnectionBanner';

describe('ConnectionBanner（FR-026）', () => {
  it('重新連線中時顯示「連線中斷，正在重新連線」（role="status"）', () => {
    render(<ConnectionBanner status="reconnecting" />);
    const banner = screen.getByRole('status');
    expect(banner.textContent).toContain('連線中斷，正在重新連線');
    expect(banner.textContent).toContain('不需要重新整理');
  });

  it('第一次連線與已連線時不顯示；恢復後消失', () => {
    const { rerender } = render(<ConnectionBanner status="connecting" />);
    expect(screen.queryByRole('status')).toBeNull();
    rerender(<ConnectionBanner status="reconnecting" />);
    expect(screen.getByRole('status')).toBeTruthy();
    rerender(<ConnectionBanner status="connected" />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
EOF
python3 - <<'EOF'
p='web/tests/use-activity-channel.test.tsx'
s=open(p).read()
anchor="""  it('加入回覆錯誤時提供錯誤給畫面並呼叫 onJoinError；之後成功時清除錯誤'"""
new="""  it('重新連線後重新送出加入事件；收到回覆前保留上一份快照，回覆後換成伺服器上目前的狀態', async () => {
    const { hook, join, fire } = setup();
    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 2, phase: 'running' }) });

    fire('disconnect', 'transport close');
    fire('connect');
    expect(join.calls).toHaveLength(2);
    expect(hook.result.current.status).toBe('connected');
    expect(hook.result.current.snapshot).toMatchObject({ revision: 2, phase: 'running' });

    // 中斷期間老師結束了活動：重新加入的回覆是較新的版本。
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 3, phase: 'ended' }) });
    expect(hook.result.current.snapshot).toMatchObject({ revision: 3, phase: 'ended' });
  });

"""
assert anchor in s
s=s.replace(anchor,new+anchor)
open(p,'w').write(s)

p='web/tests/student-page.test.tsx'
s=open(p).read()
anchor="""  it('按「離開活動」送出 student:leave、清掉身分並回到輸入代碼畫面'"""
new="""  it('連線中斷時顯示「連線中斷，正在重新連線」並保留畫面；恢復後以原本的組別重新加入，提示消失', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g2', participantId: 'ef'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const socket = await connect(joinOk);
    await screen.findByRole('heading', { name: '等待老師開始' });
    expect(screen.queryByText('連線中斷，正在重新連線…')).toBeNull();

    act(() => socket.fire('disconnect', 'transport close'));
    expect(screen.getByRole('status').textContent).toContain('連線中斷，正在重新連線');
    expect(screen.getByText('第 2 組')).toBeTruthy();

    socket.respond = async () => ({ ok: true, activityId: ACTIVITY_ID, group: { id: 'g2', name: '第 2 組' }, snapshot: studentSnapshot('g2', { phase: 'ended', revision: 3 }) });
    await act(async () => {
      socket.fire('connect');
    });
    expect(socket.emitted.map((item) => item.payload)).toEqual([
      { code: 'K7M2QX', groupId: 'g2', participantId: 'ef'.repeat(16) },
      { code: 'K7M2QX', groupId: 'g2', participantId: 'ef'.repeat(16) },
    ]);
    expect(screen.getByRole('heading', { name: '搶答已結束' })).toBeTruthy();
    expect(screen.queryByText('連線中斷，正在重新連線…')).toBeNull();
  });

"""
assert anchor in s
s=s.replace(anchor,new+anchor)
open(p,'w').write(s)

p='web/tests/activity-control-page.test.tsx'
s=open(p).read()
old="""    act(() => socket.fire('disconnect', 'transport close'));
    expect([button('開始').disabled, button('結束').disabled]).toEqual([true, true]);
    expect(screen.getByText('連線恢復後才能切換階段。')).toBeTruthy();
  });"""
new="""    act(() => socket.fire('disconnect', 'transport close'));
    expect([button('開始').disabled, button('結束').disabled]).toEqual([true, true]);
    expect(screen.getByText('連線恢復後才能切換階段。')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('連線中斷，正在重新連線');

    await act(async () => {
      socket.fire('connect');
    });
    expect(screen.queryByText('連線中斷，正在重新連線…')).toBeNull();
    expect(button('開始').disabled).toBe(false);
    expect(socket.emitted.filter((item) => item.event === 'teacher:watch')).toHaveLength(2);
  });"""
assert old in s
s=s.replace(old,new)
open(p,'w').write(s)
EOF
npx vitest run --project web 2>&1 | grep -E "Tests |Test Files|FAIL|×|Error" | head -20
```

結果：
```
Test Files  14 passed (14)
      Tests  115 passed (115)
```

### 執行指令：Typecheck, full tests, read Phase 7–8 tasks　2026-10-23 02:27:39

```bash
npm run typecheck 2>&1 | grep -E "rror TS"; npx vitest run 2>&1 | grep -E "Tests |Test Files|FAIL"; sed -n '/## Phase 7/,/## Phase 8/p' specs/002-activity-session/tasks.md; sed -n '/## Phase 8/,/## Dependencies/p' specs/002-activity-session/tasks.md | head -30
```

結果：
```
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |web| tests/activity-control-page.test.tsx > ActivityControlPage 階段切換（FR-020、FR-021、User Story 3） > 伺服器回覆錯誤時顯示訊息與下一步，階段不變
 Test Files  1 failed | 62 passed (63)
      Tests  1 failed | 695 passed (696)
## Phase 7: User Story 5 - 大螢幕（Priority: P3）

**Goal**：教室投影用的唯讀頁面，輸入代碼後顯示活動名稱、代碼、階段與組別，與其他頁面同步

**Independent Test**：開大螢幕頁輸入代碼，顯示活動名稱、代碼、階段與組別；老師切換階段時大螢幕 1 秒內更新；畫面沒有任何
控制項與答案

### Tests for User Story 5

- [ ] T077 [P] [US5] 在 `server/tests/unit/activities/snapshots.test.ts` 加入大螢幕版：只有公開資訊，沒有題目敘述、`myGroup`、`presence`，以 `ScreenSnapshotSchema`（strict）解析通過（FR-028）
- [ ] T078 [P] [US5] 在 `server/tests/integration/realtime-sync.test.ts` 加入 `screen:watch`：正確代碼回覆大螢幕版快照、不存在回覆 `ACTIVITY_CODE_NOT_FOUND`；老師切換階段時大螢幕 1 秒內收到；大螢幕連線送出任何老師事件都被拒絕
- [ ] T079 [P] [US5] 寫 `web/tests/screen-page.test.tsx`：`/screen` 輸入代碼後前往 `/screen/<代碼>`；顯示活動名稱、代碼、階段與組別清單，沒有任何按鈕；代碼不存在時顯示「找不到這個活動代碼」並回到輸入畫面

### Implementation for User Story 5

- [ ] T080 [US5] 在 `server/src/activities/snapshots.ts` 加入 `toScreenSnapshot(activity, serverTime)`，`broadcaster.ts` 改用它；在 `activity-channel.ts` 加入 `screen:watch`（正規化代碼 → 離開原本的房間 → 加入 `a:<activityId>:screen` → 回覆快照）
- [ ] T081 [US5] 建立 `web/src/pages/screen/ScreenEntryPage.tsx`（`/screen`）與 `web/src/pages/screen/ScreenPage.tsx`（`/screen/:code`，網址帶代碼，重新整理不必再輸入）：深色背景、高對比，階段與代碼至少 64px（憲章原則八），不在老師 `Layout` 之內；首頁的「大螢幕」按鈕連到 `/screen`

**Checkpoint**：五個 user story 都可以獨立操作

---

## Phase 8: Polish & Cross-Cutting Concerns
## Phase 8: Polish & Cross-C
…（以下省略 1807 字元）
```

### 執行指令：See failing control-page test details　2026-10-23 02:28:22

```bash
npx vitest run --project web web/tests/activity-control-page.test.tsx 2>&1 | grep -B5 -A30 "FAIL" | head -60
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Run full suite three times to catch flakiness　2026-10-23 02:28:31

```bash
for i in 1 2 3; do npx vitest run 2>&1 > /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/run$i.txt; grep -E "Tests " /tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/run$i.txt; done
```

結果：
```
Tests  696 passed (696)
      Tests  696 passed (696)
      Tests  696 passed (696)
```

### 執行指令：Harden alert assertions; rerun full suite 4 times　2026-10-23 02:30:04

```bash
python3 - <<'EOF'
p='web/tests/activity-control-page.test.tsx'
s=open(p).read()
s=s.replace("""    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('活動已經在「搶答中」。');""","""    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('活動已經在「搶答中」。');""")
s=s.replace("""    expect(screen.getByRole('alert').textContent).toContain('沒有收到伺服器的回應，不確定階段是否已經切換。');""","""    expect((await screen.findByRole('alert')).textContent).toContain('沒有收到伺服器的回應，不確定階段是否已經切換。');""")
open(p,'w').write(s)
EOF
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; for i in 4 5 6 7; do npx vitest run > $SP/run$i.txt 2>&1; grep -E "Tests " $SP/run$i.txt; grep -A30 "FAIL" $SP/run$i.txt | head -40; done
```

結果：
```
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
      Tests  1 failed | 695 passed (696)
 FAIL  |web| tests/activity-control-page.test.tsx > ActivityControlPage 階段切換（FR-020、FR-021、User Story 3） > 回覆 TEACHER_AUTH_REQUIRED 時回到 PIN 畫面
Error: 應該建立連線
 ❯ openControlPage tests/activity-control-page.test.tsx:30:35
     28|   await screen.findByText('正在取得活動狀態…');
     29|   const socket = factory.sockets.at(-1);
     30|   if (socket === undefined) throw new Error('應該建立連線');
       |                                   ^
     31|   socket.respond = respond;
     32|   await act(async () => {
 ❯ tests/activity-control-page.test.tsx:190:5

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed | 62 passed (63)
      Tests  1 failed | 695 passed (696)
   Start at  02:30:08
   Duration  25.12s (import 35%, tests 32%, environment 25%, setup 4%, transform 3%, worker 1%)

Environment  |web| jsdom was created 14 times · 15.74s total, 51% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

      Tests  696 passed (696)
      Tests  696 passed (696)
      Tests  696 passed (696)
```

### 執行指令：Wait for socket creation in control page tests; rerun 5 times　2026-10-23 02:32:00

```bash
python3 - <<'EOF'
p='web/tests/activity-control-page.test.tsx'
s=open(p).read()
old="""  await screen.findByText('正在取得活動狀態…');
  const socket = factory.sockets.at(-1);
  if (socket === undefined) throw new Error('應該建立連線');"""
new="""  await screen.findByText('正在取得活動狀態…');
  // 文字出現時，建立連線的 effect 不一定已經執行（老師身分確認完才顯示這一頁），等到連線建立。
  const socket = await waitFor(() => {
    const created = factory.sockets.at(-1);
    if (created === undefined) throw new Error('應該建立連線');
    return created;
  });"""
assert old in s
s=s.replace(old,new)
s=s.replace("import { act, fireEvent, render, screen, within } from '@testing-library/react';","import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';")
open(p,'w').write(s)
EOF
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; for i in 8 9 10 11 12; do npx vitest run > $SP/run$i.txt 2>&1; grep -E "Tests " $SP/run$i.txt; grep -A12 "FAIL" $SP/run$i.txt | head -16; done
```

### 進度清單　2026-10-23 02:32:02

```
002 活动与即时同步（implement）

✓ Phase 1–2 基础建设、老师 PIN、即时通道骨架
✓ Phase 3 US1 老师建立活动
✓ Phase 4 US2 学生加入活动
✓ Phase 5 US3 阶段切换与即时同步（147b0d1）
✱ Phase 6 US4 重新整理与断线重连（程式与测试完成，正在修一个偶发失败的测试后提交）
○ Phase 7 US5 大屏幕
○ Phase 8 收尾（e2e、README、AI log）
```

結果：
```
Tests  696 passed (696)
      Tests  696 passed (696)
      Tests  696 passed (696)
      Tests  696 passed (696)
      Tests  696 passed (696)
```

結果：
```
Status updated.
```

### 執行指令：Typecheck and run local e2e　2026-10-23 02:34:14

```bash
cat > playwright.local.config.ts <<'EOF'
import base from './playwright.config';
import { defineConfig } from '@playwright/test';
export default defineConfig({ ...base, projects: [{ name: 'chromium', use: { ...(base.projects?.[0]?.use ?? {}), launchOptions: { executablePath: '/opt/pw-browsers/chromium' } } }] });
EOF
npm run typecheck 2>&1 | grep -E "rror TS"; timeout 400 npx playwright test -c playwright.local.config.ts 2>&1 | tail -4
```

結果：
```
✓   9 [chromium] › e2e/smoke.spec.ts:25:1 › PIN 錯誤時停在 PIN 畫面；老師 API 沒有憑證時回 401 (550ms)
  ✓  10 [chromium] › e2e/smoke.spec.ts:37:1 › 健康檢查 API 回傳 ok (17ms)

  10 passed (34.0s)
```

### 執行指令：Mark US4 tasks, commit, and push　2026-10-23 02:35:14

```bash
sed -i -E 's/^- \[ \] (T07[1-6] )/- [X] \1/' specs/002-activity-session/tasks.md && grep -c "^- \[X\]" specs/002-activity-session/tasks.md && npm run check:secrets 2>&1 | tail -1 && git add -A && git status --short && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(002): US4 重新整理、斷線重連與伺服器重新啟動（T071～T076）

- 伺服器：活動儲存庫回報略過的檔名，log 只寫原因不寫內容（JSON 解析錯誤會帶出檔案內容）；
  ActivityService.load() 回傳讀回數量與略過的檔名，index.ts 在終端機顯示；
  changePhase 保存前先以 ActivitySchema 驗證，避免保存重新啟動後讀不回來的內容
- 網頁：ConnectionBanner（連線中斷，正在重新連線…）放在老師控制頁與學生頁最上方；
  學生以保存的身分重新加入失敗時說明「這個活動已經不存在」
- 測試：realtime-reconnect（中斷期間結束活動，恢復後 3 秒內收到已結束、組別不變；中途加入）、
  restart-recovery（三種階段的活動完全恢復、開著的頁面 10 秒內回到原本的階段、舊老師憑證失效、
  回覆前檔案已是新階段、損毀檔案略過）；網頁的連線提示與重新加入測試
- 活動控制頁測試等待連線建立後再操作，修正偶發失敗

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 002-activity-session 2>&1 | grep -v "moved\|new location\|software_engineering_NCU" ; git log --oneline -1
```

結果：
```
76
已檢查 346 個檔案，沒有發現機敏資料。
A  playwright.local.config.ts
M  server/src/activities/activity-repository.ts
M  server/src/activities/activity-service.ts
M  server/src/activities/json-file-activity-repository.ts
M  server/src/index.ts
M  server/src/server.ts
M  server/src/storage/json-file.ts
M  server/tests/helpers/fake-activity-repository.ts
M  server/tests/helpers/realtime-harness.ts
A  server/tests/integration/realtime-reconnect.test.ts
A  server/tests/integration/restart-recovery.test.ts
M  server/tests/unit/activities/json-file-activity-repository.test.ts
M  specs/002-activity-session/tasks.md
A  web/src/components/ConnectionBanner.tsx
M  web/src/pages/student/StudentPage.tsx
M  web/src/pages/student/messages.ts
M  web/src/pages/teacher/ActivityControlPage.tsx
M  web/tests/activity-control-page.test.tsx
A  web/tests/connection-banner.test.tsx
M  web/tests/student-page.test.tsx
M  web/tests/use-activity-channel.test.tsx
0b2b6cd feat(002): US4 重新整理、斷線重連與伺服器重新啟動（T071～T076）
```

### 執行指令：Untrack local playwright config and check gitignore　2026-10-23 02:35:26

```bash
git rm -q --cached playwright.local.config.ts && grep -n "playwright" .gitignore
```

結果：
```
10:playwright-report/
```

### 執行指令：View gitignore　2026-10-23 02:35:30

```bash
sed -n 1,20p .gitignore
```

結果：
```
# 相依套件與建置產物
node_modules/
dist/
build/
coverage/
*.tsbuildinfo

# 測試報告
test-results/
playwright-report/
blob-report/

# 環境變數與機敏資料（絕不提交）
.env
.env.*
!.env.example
secrets/
*.pem
*.key
*service-account*.json
```

### 執行指令：Ignore local config, amend commit, force-with-lease push　2026-10-23 02:35:33

```bash
sed -i 's|^blob-report/$|blob-report/\n# 個人電腦上的 Playwright 設定（例如指定已安裝的瀏覽器位置）\nplaywright.local.config.ts|' .gitignore && git add .gitignore && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q --amend --no-edit && git show --stat HEAD | grep -E "playwright|gitignore"; git push -q --force-with-lease origin 002-activity-session 2>&1 | grep -v "moved\|new location\|software_engineering_NCU"; git log --oneline -2; git status --short
```

結果：
```
.gitignore                                         |   2 +
9a11a21 feat(002): US4 重新整理、斷線重連與伺服器重新啟動（T071～T076）
147b0d1 feat(002): US3 階段切換與即時同步（T057～T070）
[This command modified 1 file you've previously read: .gitignore. Call Read before editing.]
```

### 執行指令：Read App routes, HomePage, Layout, snapshot tests　2026-10-23 02:35:43

```bash
cat web/src/App.tsx web/src/pages/HomePage.tsx && sed -n 1,60p web/src/components/Layout.tsx && grep -n "describe\|it(" server/tests/unit/activities/snapshots.test.ts
```

結果：
```
import { Route, Routes } from 'react-router';
import { Layout, PlainLayout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { StudentPage } from './pages/student/StudentPage';
import { ActivitiesPage } from './pages/teacher/ActivitiesPage';
import { ActivityControlPage } from './pages/teacher/ActivityControlPage';
import { ActivityCreatePage } from './pages/teacher/ActivityCreatePage';
import { ImportPage } from './pages/teacher/ImportPage';
import { QuestionSetsPage } from './pages/teacher/QuestionSetsPage';
import { TeacherGate } from './pages/teacher/TeacherGate';
import { TeacherHomePage } from './pages/teacher/TeacherHomePage';

/**
 * 路由（002 research R-10）：`/` 選擇身分；`/teacher` 開頭的頁面全部包在 `TeacherGate` 裡，
 * 通過老師 PIN 後才以老師版面顯示。學生與大螢幕畫面另有自己的版面。
 */
export function App() {
  return (
    <Routes>
      <Route path="teacher" element={<TeacherGate />}>
        <Route element={<Layout />}>
          <Route index element={<TeacherHomePage />} />
          <Route path="activities" element={<ActivitiesPage />} />
          <Route path="activities/new" element={<ActivityCreatePage />} />
          <Route path="activities/:activityId" element={<ActivityControlPage />} />
          <Route path="import" element={<ImportPage />} />
          <Route path="question-sets" element={<QuestionSetsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
      <Route
…（以下省略 3584 字元）
```

### 執行指令：Read snapshot test setup, quickstart G, screen FRs　2026-10-23 02:35:45

```bash
sed -n 1,9p server/tests/unit/activities/snapshots.test.ts && sed -n 54,85p server/tests/unit/activities/snapshots.test.ts && grep -n "情境 G" -A14 specs/002-activity-session/quickstart.md && grep -n "FR-028\|FR-029\|大螢幕" specs/002-activity-session/spec.md | head -20
```

結果：
```
import { StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { emptyPresence, toStudentSnapshot, toTeacherSnapshot } from '../../../src/activities/snapshots';
import { sampleActivity } from '../../helpers/activity-sample';
import { t2QuestionSet } from '../../helpers/fake-question-set-repository';

const SERVER_TIME = new Date('2026-11-03T06:10:00.000Z');

describe('狀態快照（002 data-model「狀態快照」）', () => {
  describe('學生版', () => {
    it('只含公開資訊與自己的組別；以 strict schema 解析通過', () => {
      const activity = sampleActivity({ revision: 2 });
      const snapshot = toStudentSnapshot(activity, 'g3', SERVER_TIME);
      expect(StudentSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(Object.keys(snapshot).sort()).toEqual(['activityId', 'code', 'groups', 'myGroup', 'name', 'phase', 'revision', 'round', 'serverTime']);
      expect(snapshot.myGroup).toEqual({ id: 'g3', name: '第 3 組' });
      expect(snapshot.revision).toBe(2);
    });

    it('不含題目敘述、線上人數、切換紀錄與題目集名稱', () => {
      const activity = sampleActivity();
      const snapshot = toStudentSnapshot(activity, 'g1', SERVER_TIME);
      const text = JSON.stringify(snapshot);
      for (const question of t2QuestionSet().questions) {
        expect(text).not.toContain(question.description);
      }
      expect(text).not.toContain('presence');
      expect(text).not.toContain('transitions');
      expect(text).not.toContain('T2-group - 學習單');
      exp
…（以下省略 2671 字元）
```

### 執行指令：Read screen requirements and JoinForm　2026-10-23 02:35:48

```bash
sed -n 95,105p specs/002-activity-session/quickstart.md; sed -n 218,230p specs/002-activity-session/spec.md; cat web/src/pages/student/JoinForm.tsx | head -60; grep -n "getStudentActivity" -A12 web/src/api/client.ts | head -20
```

結果：
```
## 情境 H：大螢幕（US5；FR-028、FR-029）

1. 開 `/screen` 輸入代碼：網址變成 `/screen/<代碼>`，以大字顯示活動名稱、代碼、目前階段與組別清單，沒有任何按鈕與答案。
2. 老師切換階段：大螢幕在 1 秒內更新。重新整理大螢幕：不必再輸入代碼。

自動測試：`server/tests/integration/realtime-sync.test.ts`、`e2e/activity-session.spec.ts`。

## 自動測試指令

'''powershell
npm run typecheck
- **FR-027**（R9）：伺服器送給學生頁面的資料 MUST 只包含活動的公開資訊（名稱、階段、組別清單、題號列表）與該學生自己組別的資訊，
  MUST NOT 包含其他組別的任何作答資料；此限制 MUST 在伺服器端實施（憲章原則三），為 003 的作答資料預留。
- **FR-028**（E4-3）：活動結束前，伺服器送給大螢幕頁面的資料 MUST NOT 包含任何答案內容；本子功能只送公開資訊與階段，
  搶答中的「已送出組數」由 003 加入，結束後的結果（每題成功組與答案）由 004 依 E4-3 加入。

**大螢幕**

- **FR-029**（R11、E4-3）：大螢幕頁面 MUST 不需登入，輸入活動代碼後以唯讀方式顯示活動名稱、活動代碼、目前階段與組別清單，
  並依 FR-024 同步。

### 憲章約束（不屬於功能需求）

依憲章原則一，功能需求必須有共同需求基準的來源編號。下列項目是憲章本身的規定，直接適用：
import { type FormEvent, useId, useState } from 'react';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { primaryButton, textInput } from '../../components/styles';
import { STUDENT_MESSAGES } from './messages';

/** 輸入活動代碼（FR-012、FR-014）：大小寫與前後空白由伺服器正規化，這裡不另外檢查格式。 */
export function JoinForm({ error, busy, onSubmit }: { error: DisplayError | null; busy: boolean; onSubmit: (code: string) => void }) {
  const inputId = useId();
  const errorId = useId();
  const [code, setCode] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(code);
  }

  return (
    <section className="max-w-md space-y-6">
      <h1 className="text-3xl font-bold">加入活動</h1>
      <p>{STUDENT_MESSAGES.enterCode}</p>
      <form o
…（以下省略 1206 字元）
```

### 執行指令：Add screen snapshot and screen:watch server tests　2026-10-23 02:36:14

```bash
python3 - <<'EOF'
p='server/tests/unit/activities/snapshots.test.ts'
s=open(p).read()
s=s.replace("import { StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';","import { ScreenSnapshotSchema, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';")
s=s.replace("import { emptyPresence, toStudentSnapshot, toTeacherSnapshot } from '../../../src/activities/snapshots';","import { emptyPresence, toScreenSnapshot, toStudentSnapshot, toTeacherSnapshot } from '../../../src/activities/snapshots';")
old="""    it('組別不存在時丟出錯誤', () => {
      expect(() => toStudentSnapshot(sampleActivity(), 'g9', SERVER_TIME)).toThrow('沒有組別 g9');
    });
  });
});"""
new="""    it('組別不存在時丟出錯誤', () => {
      expect(() => toStudentSnapshot(sampleActivity(), 'g9', SERVER_TIME)).toThrow('沒有組別 g9');
    });
  });

  describe('大螢幕版（FR-028、FR-029）', () => {
    it('只有公開資訊：名稱、代碼、階段、組別、題號與版本號；以 strict schema 解析通過', () => {
      const activity = sampleActivity({ revision: 4 });
      const snapshot = toScreenSnapshot(activity, SERVER_TIME);
      expect(ScreenSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(Object.keys(snapshot).sort()).toEqual(['activityId', 'code', 'groups', 'name', 'phase', 'revision', 'round', 'serverTime']);
      expect(snapshot).toMatchObject({ code: activity.code, name: activity.name, phase: 'preparing', revision: 4, serverTime: SERVER_TIME.toISOString() });
      expect(snapshot.groups.map((group) => group.name)).toEqual(['第 1 組', '第 2 組', '第 3 組', '第 4 組']);
    });

    it('不含題目敘述、作答格、myGroup、線上人數、切換紀錄與題目集名稱', () => {
      const snapshot = toScreenSnapshot(sampleActivity(), SERVER_TIME);
      const text = JSON.stringify(snapshot);
      for (const question of t2QuestionSet().questions) {
        expect(text).not.toContain(question.description);
      }
      for (const key of ['myGroup', 'presence', 'transitions', 'description', 'cells', 'answer']) {
        expect(text).not.toContain(key);
      }
      expect(text).not.toContain('T2-group - 學習單');
    });
  });
});"""
assert old in s
s=s.replace(old,new)
open(p,'w').write(s)

p='server/tests/integration/realtime-sync.test.ts'
s=open(p).read()
old="""    it('沒有加入的組別、其他活動的連線都不會收到廣播', async () => {"""
new="""    it('screen:watch：正確代碼（不分大小寫、前後空白）回覆大螢幕版快照並加入大螢幕房間；代碼不存在回覆 ACTIVITY_CODE_NOT_FOUND', async () => {
      const screen = harness.connect();
      await harness.connected(screen);
      const ack = (await screen.emit('screen:watch', { code: `  ${code.toLowerCase()} ` })) as Ack;
      expect(ack.ok).toBe(true);
      if (!ack.ok) return;
      expect(ScreenSnapshotSchema.parse(ack.snapshot)).toMatchObject({ activityId, code, phase: 'preparing', revision: 1 });
      const rooms = [...harness.io.sockets.sockets.values()].map((socket) => [...socket.rooms].filter((room) => room.startsWith('a:')));
      expect(rooms).toEqual([[`a:${activityId}:screen`]]);

      const other = harness.connect();
      await harness.connected(other);
      expect(await other.emit('screen:watch', { code: 'ZZZZZZ' })).toMatchObject({ ok: false, error: { code: 'ACTIVITY_CODE_NOT_FOUND', message: '找不到這個活動代碼。' } });
      expect(await other.emit('screen:watch', { code: '' })).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } });
    });

    it('大螢幕連線送出老師事件都被拒絕，也收不到線上人數', async () => {
      const screen = await watchingScreen();
      expect(await screen.emit('teacher:watch', { activityId })).toMatchObject({ ok: false, error: { code: 'TEACHER_AUTH_REQUIRED' } });
      expect(await screen.emit('teacher:change-phase', { activityId, to: 'running' })).toMatchObject({ ok: false, error: { code: 'NOT_TEACHER' } });
      await student('g1');
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(screen.events).toEqual([]);
    });

"""
assert old in s
s=s.replace(old,new+old)
open(p,'w').write(s)
EOF
npx vitest run --project server server/tests/unit/activities/snapshots.test.ts server/tests/integration/realtime-sync.test.ts 2>&1 | grep -E "Tests |FAIL|×"
```

結果：
```
Tests  23 passed (23)
```

### 執行指令：Create screen entry and screen pages; add routes　2026-10-23 02:36:48

```bash
mkdir -p /home/claude/software_engineering_ncu_project/web/src/pages/screen && cd /home/claude/software_engineering_ncu_project/web/src/pages/screen && cat > messages.ts <<'EOF'
/** 大螢幕頁面自己顯示的訊息；伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const SCREEN_MESSAGES = {
  enterCode: '輸入活動代碼後，這個分頁會以大字顯示活動代碼、目前階段與組別，適合投影在教室前方。',
  connecting: '正在取得活動狀態…',
  joinHint: '學生：開啟這個網址，選「學生」，輸入活動代碼並選擇組別。',
  phaseText: {
    preparing: '等待老師開始',
    running: '搶答進行中',
    ended: '搶答已結束',
  },
  questionCount: (count: number) => `本回合共 ${count} 題`,
};
EOF
cat > ScreenEntryPage.tsx <<'EOF'
import { type FormEvent, useId, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { primaryButton, textInput } from '../../components/styles';
import { SCREEN_MESSAGES } from './messages';

/** 大螢幕頁回到輸入畫面時帶回來的錯誤（例如代碼不存在）。 */
export const SCREEN_ERROR_STATE_KEY = 'screenError';

function readError(state: unknown): DisplayError | null {
  if (typeof state !== 'object' || state === null || !(SCREEN_ERROR_STATE_KEY in state)) return null;
  const value = (state as Record<string, unknown>)[SCREEN_ERROR_STATE_KEY];
  if (typeof value !== 'object' || value === null) return null;
  const { message, hint } = value as Record<string, unknown>;
  return typeof message === 'string' ? { message, hint: typeof hint === 'string' ? hint : null } : null;
}

/**
 * 大螢幕的輸入畫面（`/screen`，FR-029）：不需要登入，輸入代碼後前往 `/screen/<代碼>`，
 * 之後重新整理不必再輸入。代碼是否存在由大螢幕頁連線時確認。
 */
export function ScreenEntryPage() {
  const inputId = useId();
  const errorId = useId();
  const navigate = useNavigate();
  const error = readError(useLocation().state);
  const [code, setCode] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const normalized = code.trim().toUpperCase();
    if (normalized !== '') void navigate(`/screen/${encodeURIComponent(normalized)}`);
  }

  return (
    <div className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <section className="mx-auto max-w-xl space-y-6">
        <h1 className="text-4xl font-bold">大螢幕</h1>
        <p className="text-xl">{SCREEN_MESSAGES.enterCode}</p>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor={inputId} className="mb-2 block text-xl font-bold">
              活動代碼
            </label>
            <input
              id={inputId}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              maxLength={32}
              aria-invalid={error !== null}
              aria-describedby={error === null ? undefined : errorId}
              className={`${textInput} bg-white font-mono text-4xl tracking-[0.3em] text-slate-900 uppercase`}
            />
          </div>
          {error === null ? null : (
            <div id={errorId}>
              <ErrorMessage error={error} />
            </div>
          )}
          <button type="submit" className={`${primaryButton} w-full text-2xl`} disabled={code.trim() === ''}>
            顯示
          </button>
        </form>
        <Link to="/" className="inline-block text-lg font-bold text-sky-300 hover:text-sky-200">
          回到選擇身分
        </Link>
      </section>
    </div>
  );
}
EOF
cat > ScreenPage.tsx <<'EOF'
import type { ScreenSnapshot } from '@buzzer/shared';
import { useNavigate, useParams } from 'react-router';
import { ConnectionBanner } from '../../components/ConnectionBanner';
import { PhaseBadge } from '../../components/PhaseBadge';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { useActivityChannel } from '../../realtime/useActivityChannel';
import { SCREEN_ERROR_STATE_KEY } from './ScreenEntryPage';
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
        {channel.snapshot === null ? (
          <p role="status" className="text-3xl">
            {SCREEN_MESSAGES.connecting}
          </p>
        ) : (
          <ScreenView snapshot={channel.snapshot} />
        )}
      </div>
    </div>
  );
}

function ScreenView({ snapshot }: { snapshot: ScreenSnapshot }) {
  return (
    <section className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <h1 className="text-5xl leading-tight font-bold">{snapshot.name}</h1>
        <PhaseBadge phase={snapshot.phase} size="screen" />
      </div>

      <div className="grid gap-8 lg:grid-cols-[auto_1fr] lg:items-center">
        <div className="rounded-xl border-4 border-white px-8 py-6">
          <p className="text-2xl font-bold">活動代碼</p>
          <p className="font-mono text-[96px] leading-tight font-bold tracking-[0.2em]" aria-label={`活動代碼 ${snapshot.code.split('').join(' ')}`}>
            {snapshot.code}
          </p>
        </div>
        <div className="space-y-3 text-3xl">
          <p className="font-bold">{SCREEN_MESSAGES.phaseText[snapshot.phase]}</p>
          {snapshot.phase === 'running' ? <p>{SCREEN_MESSAGES.questionCount(snapshot.round.questions.length)}</p> : null}
          {snapshot.phase === 'preparing' ? (
            <>
              <p>{SCREEN_MESSAGES.joinHint}</p>
              <p className="font-mono text-4xl font-bold break-all text-sky-300">{window.location.origin}</p>
            </>
          ) : null}
        </div>
      </div>

      <div>
        <h2 className="mb-4 text-3xl font-bold">組別（{snapshot.groups.length} 組）</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" aria-label="組別">
          {snapshot.groups.map((group) => (
            <li key={group.id} className="rounded-lg border-2 border-slate-400 px-5 py-4 text-3xl font-bold">
              {group.name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
EOF
cd /home/claude/software_engineering_ncu_project && python3 - <<'EOF'
p='web/src/App.tsx'
s=open(p).read()
s=s.replace("""import { NotFoundPage } from './pages/NotFoundPage';""","""import { NotFoundPage } from './pages/NotFoundPage';
import { ScreenEntryPage } from './pages/screen/ScreenEntryPage';
import { ScreenPage } from './pages/screen/ScreenPage';""")
s=s.replace("""      <Route element={<PlainLayout />}>""","""      {/* 大螢幕投影用：深色全螢幕，不使用一般頁框。 */}
      <Route path="screen" element={<ScreenEntryPage />} />
      <Route path="screen/:code" element={<ScreenPage />} />
      <Route element={<PlainLayout />}>""")
s=s.replace(""" * 通過老師 PIN 後才以老師版面顯示。學生與大螢幕畫面另有自己的版面。""",""" * 通過老師 PIN 後才以老師版面顯示。學生使用一般頁框；大螢幕（`/screen`）是深色全螢幕，不使用頁框。""")
open(p,'w').write(s)
EOF
npm run typecheck 2>&1 | grep -E "rror TS"
```

結果：
```
(Bash completed with no output)
```

### 執行指令：Write screen page tests and run them　2026-10-23 02:37:22

```bash
cat > web/tests/screen-page.test.tsx <<'EOF'
import type { ScreenSnapshot } from '@buzzer/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { ACTIVITY_ID } from './helpers/activity-sample';
import { type FakeSocket, fakeSocketFactory } from './helpers/fake-socket';

const factory = fakeSocketFactory();
vi.mock('../src/realtime/socket', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/realtime/socket')>()),
  createSocket: (auth?: { teacherToken: string }) => factory.createSocket(auth),
}));

beforeEach(() => {
  factory.sockets.length = 0;
});

function screenSnapshot(overrides: Partial<ScreenSnapshot> = {}): ScreenSnapshot {
  return {
    activityId: ACTIVITY_ID,
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'preparing',
    groups: [1, 2, 3].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` })),
    round: { id: 'r1', questions: [{ number: 1, type: 'single', subQuestionCount: 1 }, { number: 2, type: 'group', subQuestionCount: 2 }] },
    revision: 1,
    serverTime: '2026-11-03T06:00:00.000Z',
    ...overrides,
  };
}

/** 顯示目前網址，確認頁面之間的導向。 */
function CurrentPath() {
  return <output aria-label="目前網址">{useLocation().pathname}</output>;
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <CurrentPath />
    </MemoryRouter>,
  );
}

async function connect(respond: FakeSocket['respond']): Promise<FakeSocket> {
  const socket = factory.sockets.at(-1);
  if (socket === undefined) throw new Error('應該建立連線');
  socket.respond = respond;
  await act(async () => {
    socket.fire('connect');
  });
  return socket;
}

const currentPath = () => screen.getByLabelText('目前網址').textContent;

describe('大螢幕（User Story 5、FR-029）', () => {
  it('/screen 輸入代碼（小寫、前後空白）後前往 /screen/<代碼>，不需要老師 PIN', () => {
    renderAt('/screen');
    expect(screen.getByRole('heading', { level: 1, name: '大螢幕' })).toBeTruthy();
    expect((screen.getByRole('button', { name: '顯示' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('活動代碼'), { target: { value: ' k7m2qx ' } });
    fireEvent.click(screen.getByRole('button', { name: '顯示' }));
    expect(currentPath()).toBe('/screen/K7M2QX');
    expect(factory.sockets).toHaveLength(1);
    expect(factory.sockets[0]!.auth).toBeUndefined();
  });

  it('以網址的代碼送出 screen:watch；顯示活動名稱、代碼、階段與組別清單，沒有任何按鈕', async () => {
    renderAt('/screen/K7M2QX');
    expect(screen.getByRole('status').textContent).toContain('正在取得活動狀態');
    const socket = await connect(async () => ({ ok: true, snapshot: screenSnapshot() }));
    expect(socket.emitted).toEqual([{ event: 'screen:watch', payload: { code: 'K7M2QX' } }]);

    expect(screen.getByRole('heading', { level: 1, name: '計算機概論學習單' })).toBeTruthy();
    const code = screen.getByText('K7M2QX');
    expect(code.className).toContain('text-[96px]');
    expect(screen.getByText('準備中').className).toContain('text-[64px]');
    expect(screen.getByText('等待老師開始')).toBeTruthy();
    expect(within(screen.getByRole('list', { name: '組別' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['第 1 組', '第 2 組', '第 3 組']);
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('廣播的快照更新階段：搶答中顯示題數，已結束顯示「搶答已結束」', async () => {
    renderAt('/screen/K7M2QX');
    const socket = await connect(async () => ({ ok: true, snapshot: screenSnapshot() }));
    act(() => socket.fire('screen:snapshot', screenSnapshot({ phase: 'running', revision: 2 })));
    expect(screen.getByText('搶答中')).toBeTruthy();
    expect(screen.getByText('本回合共 2 題')).toBeTruthy();
    act(() => socket.fire('screen:snapshot', screenSnapshot({ phase: 'ended', revision: 3 })));
    expect(screen.getByText('搶答已結束')).toBeTruthy();
  });

  it('代碼不存在時回到輸入畫面並顯示「找不到這個活動代碼」', async () => {
    renderAt('/screen/ZZZZZZ');
    await connect(async () => ({ ok: false, error: { code: 'ACTIVITY_CODE_NOT_FOUND', message: '找不到這個活動代碼。', hint: '請向老師確認代碼後重新輸入。' } }));
    expect(currentPath()).toBe('/screen');
    expect(screen.getByRole('alert').textContent).toContain('找不到這個活動代碼。');
    expect(screen.getByLabelText('活動代碼').getAttribute('aria-invalid')).toBe('true');
  });

  it('連線中斷時顯示重新連線提示，保留上一份畫面', async () => {
    renderAt('/screen/K7M2QX');
    const socket = await connect(async () => ({ ok: true, snapshot: screenSnapshot() }));
    act(() => socket.fire('disconnect', 'transport close'));
    expect(screen.getByRole('status').textContent).toContain('連線中斷，正在重新連線');
    expect(screen.getByText('K7M2QX')).toBeTruthy();
  });

  it('首頁的「大螢幕」連到 /screen', () => {
    renderAt('/');
    expect(screen.getByRole('link', { name: /大螢幕/ }).getAttribute('href')).toBe('/screen');
  });
});
EOF
npx vitest run --project web web/tests/screen-page.test.tsx 2>&1 | grep -E "Tests |FAIL|×|Error|Expected|Received" | head -20
```

結果：
```
× 以網址的代碼送出 screen:watch；顯示活動名稱、代碼、階段與組別清單，沒有任何按鈕 30ms
     × 連線中斷時顯示重新連線提示，保留上一份畫面 19ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |web| tests/screen-page.test.tsx > 大螢幕（User Story 5、FR-029） > 以網址的代碼送出 screen:watch；顯示活動名稱、代碼、階段與組別清單，沒有任何按鈕
TestingLibraryElementError: Found multiple elements with the role "status"
 ❯ Object.getElementError ../node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ getElementError ../node_modules/@testing-library/dom/dist/query-helpers.js:20:35
 ❯ getMultipleElementsFoundError ../node_modules/@testing-library/dom/dist/query-helpers.js:23:10
 FAIL  |web| tests/screen-page.test.tsx > 大螢幕（User Story 5、FR-029） > 連線中斷時顯示重新連線提示，保留上一份畫面
TestingLibraryElementError: Found multiple elements with the role "status"
 ❯ Object.getElementError ../node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ getElementError ../node_modules/@testing-library/dom/dist/query-helpers.js:20:35
 ❯ getMultipleElementsFoundError ../node_modules/@testing-library/dom/dist/query-helpers.js:23:10
      Tests  2 failed | 4 passed (6)
```

### 執行指令：Avoid output role clash; rerun screen tests　2026-10-23 02:37:31

```bash
sed -i 's|  return <output aria-label="目前網址">{useLocation().pathname}</output>;|  return <p aria-label="目前網址">{useLocation().pathname}</p>;|' web/tests/screen-page.test.tsx && npx vitest run --project web web/tests/screen-page.test.tsx 2>&1 | grep -E "Tests |FAIL|×|Error" | head -20
```

結果：
```
Tests  6 passed (6)
```

### 執行指令：Add full-flow e2e (T083) with screen; run e2e and screenshots　2026-10-23 02:37:57

```bash
python3 - <<'EOF'
p='e2e/activity-session.spec.ts'
s=open(p).read()
s=s.replace("""// 002 的完整流程（quickstart）。題目集由 scripts/seed-question-set.mjs 放入（T2：4 題）。
// User Story 4～5 的重新連線與大螢幕在 T083 加入。""","""// 002 的完整流程（quickstart）。題目集由 scripts/seed-question-set.mjs 放入（T2：4 題）。
// 同一個瀏覽器環境中每個分頁有自己的 sessionStorage，所以老師、學生與大螢幕可以開在同一個 context。""")
old="""test('學生輸入不存在的代碼時顯示找不到'"""
new="""test('完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083）', async ({ page, context }) => {
  test.slow();
  const code = await createActivity(page, `E2E 完整 ${Date.now()}`);
  const groups = ['第 1 組', '第 2 組', '第 3 組', '第 4 組'];
  const students: Page[] = [];
  for (const group of groups) {
    const student = await context.newPage();
    await joinAsStudent(student, code, group);
    students.push(student);
  }

  const screen = await context.newPage();
  await screen.goto('/');
  await screen.getByRole('link', { name: /大螢幕/ }).click();
  await screen.getByLabel('活動代碼').fill(code.toLowerCase());
  await screen.getByRole('button', { name: '顯示' }).click();
  await expect(screen).toHaveURL(new RegExp(`/screen/${code}$`, 'u'));
  await expect(screen.getByText(code, { exact: true })).toBeVisible();
  await expect(screen.getByText('準備中')).toBeVisible();
  await expect(screen.getByRole('list', { name: '組別' }).getByRole('listitem')).toHaveText(groups);
  await expect(screen.getByRole('button')).toHaveCount(0);

  await page.getByRole('button', { name: '開始' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  await expect(screen.getByText('搶答中')).toBeVisible();
  for (const student of students) {
    await expect(student.getByRole('heading', { name: '搶答進行中' })).toBeVisible();
  }

  // SC-003：每個學生頁重新整理 10 次，每次都回到原本的組別與目前階段。
  for (const [index, student] of students.entries()) {
    for (let time = 0; time < 10; time += 1) {
      await student.reload();
      await expect(student.getByRole('heading', { name: '搶答進行中' })).toBeVisible();
      await expect(student.getByText(groups[index]!, { exact: true })).toBeVisible();
    }
  }
  const presence = page.getByRole('list', { name: '各組線上人數' });
  for (const group of groups) {
    await expect(presence.getByRole('listitem').filter({ hasText: group })).toContainText('線上 1 個頁面');
  }

  // 搶答中才加入的學生頁直接看到「搶答中」。
  const late = await context.newPage();
  await late.goto('/student');
  await late.getByLabel('活動代碼').fill(code);
  await late.getByRole('button', { name: '下一步' }).click();
  await late.getByRole('button', { name: '第 3 組' }).click();
  await expect(late.getByRole('heading', { name: '搶答進行中' })).toBeVisible();
  await expect(late.getByRole('list', { name: '本回合的題目' }).getByRole('listitem')).toHaveCount(4);

  // 重新整理大螢幕不必再輸入代碼。
  await screen.reload();
  await expect(screen.getByText('搶答中')).toBeVisible();

  const otherTeacher = await context.newPage();
  await otherTeacher.goto(page.url());
  await enterTeacherPin(otherTeacher);
  await expect(otherTeacher.getByText('搶答中', { exact: true })).toBeVisible();

  await otherTeacher.getByRole('button', { name: '結束' }).click();
  await otherTeacher.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  for (const student of [...students, late]) {
    await expect(student.getByRole('heading', { name: '搶答已結束' })).toBeVisible();
  }
  await expect(screen.getByText('已結束', { exact: true })).toBeVisible();
  await expect(page.getByText('已結束', { exact: true })).toBeVisible();
});

"""
assert old in s
s=s.replace(old,new+old)
open(p,'w').write(s)
EOF
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; cat > e2e/zz-shot.spec.ts <<EOF
import { expect, test } from '@playwright/test';
import { enterTeacherPin } from './helpers/teacher';
test('shot', async ({ page, context }) => {
  await page.goto('/teacher/activities/new');
  await enterTeacherPin(page);
  await page.getByLabel('題目集').selectOption({ label: 'T2-group - 學習單（4 題）' });
  await page.getByRole('button', { name: '建立活動' }).click();
  const code = (await page.getByText(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u).textContent()) ?? '';
  const screen = await context.newPage();
  await screen.setViewportSize({ width: 1600, height: 900 });
  await screen.goto('/screen');
  await screen.screenshot({ path: '$SP/shot-screen-entry.png' });
  await screen.goto('/screen/' + code);
  await expect(screen.getByText('準備中')).toBeVisible();
  await screen.screenshot({ path: '$SP/shot-screen.png' });
});
EOF
timeout 400 npx playwright test -c playwright.local.config.ts 2>&1 | tail -18; rm e2e/zz-shot.spec.ts
```

結果：
```
Running 12 tests using 1 worker

  ✓   1 [chromium] › e2e/activity-session.spec.ts:27:1 › 老師輸入 PIN → 建立活動 → 控制頁顯示代碼、4 組與準備中，活動清單最前面是這個活動 (1.4s)
  ✓   2 [chromium] › e2e/activity-session.spec.ts:58:1 › 4 個學生分頁分別加入 4 組；老師看到線上人數；重新整理後組別不變；離開後人數減少 (3.3s)
  ✓   3 [chromium] › e2e/activity-session.spec.ts:85:1 › 老師開始與結束：確認對話方塊、兩個老師分頁與兩組學生都同步，學生看到題號列表與「搶答已結束」 (4.0s)
  ✓   4 [chromium] › e2e/activity-session.spec.ts:136:1 › 完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083） (12.0s)
  ✓   5 [chromium] › e2e/activity-session.spec.ts:205:1 › 學生輸入不存在的代碼時顯示找不到 (462ms)
  ✓   6 [chromium] › e2e/import-xlsx.spec.ts:8:1 › 上傳 T2 → 預覽 4 題、2 題題組 → 建立題目集 → 題目集清單出現該項目 (1.1s)
  ✓   7 [chromium] › e2e/import-xlsx.spec.ts:37:1 › 取消預覽後回到匯入頁，不建立題目集 (777ms)
  ✓   8 [chromium] › e2e/smoke.spec.ts:5:1 › 首頁選擇老師 → 輸入 PIN → 前往匯入頁 (685ms)
  ✓   9 [chromium] › e2e/smoke.spec.ts:17:1 › 直接開啟老師頁面的網址：先輸入 PIN，再顯示該頁面 (491ms)
  ✓  10 [chromium] › e2e/smoke.spec.ts:25:1 › PIN 錯誤時停在 PIN 畫面；老師 API 沒有憑證時回 401 (501ms)
  ✓  11 [chromium] › e2e/smoke.spec.ts:37:1 › 健康檢查 API 回傳 ok (17ms)
  ✓  12 [chromium] › e2e/zz-shot.spec.ts:3:1 › shot (1.3s)

  12 passed (45.9s)
```

### 工具：Read　2026-10-23 02:38:49

```json
{
 "file_path": "/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shot-screen.png"
}
```

### 工具：Read　2026-10-23 02:38:49

```json
{
 "file_path": "/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/shot-screen-entry.png"
}
```

### 執行指令：Hide loopback URL on screen page; rerun tests　2026-10-23 02:39:01

```bash
python3 - <<'EOF'
p='web/src/pages/screen/ScreenPage.tsx'
s=open(p).read()
old="""          {snapshot.phase === 'preparing' ? (
            <>
              <p>{SCREEN_MESSAGES.joinHint}</p>
              <p className="font-mono text-4xl font-bold break-all text-sky-300">{window.location.origin}</p>
            </>
          ) : null}"""
new="""          {snapshot.phase === 'preparing' ? <JoinHint /> : null}"""
assert old in s
s=s.replace(old,new)
s=s.replace("""function ScreenView({ snapshot }""","""/** 本機位址（localhost）只有這台電腦連得到，不顯示給學生。 */
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** 準備中：告訴學生怎麼加入。大螢幕以區網位址開啟時，一併顯示學生要開的網址。 */
function JoinHint() {
  const { hostname, origin } = window.location;
  if (LOOPBACK_HOSTS.has(hostname)) return <p>{SCREEN_MESSAGES.joinHintWithoutAddress}</p>;
  return (
    <>
      <p>{SCREEN_MESSAGES.joinHint}</p>
      <p className="font-mono text-4xl font-bold break-all text-sky-300">{origin}</p>
    </>
  );
}

function ScreenView({ snapshot }""")
open(p,'w').write(s)
p='web/src/pages/screen/messages.ts'
s=open(p).read()
s=s.replace("""  joinHint: '學生：開啟這個網址，選「學生」，輸入活動代碼並選擇組別。',""","""  joinHint: '學生：開啟這個網址，選「學生」，輸入活動代碼並選擇組別。',
  joinHintWithoutAddress: '學生：開啟老師提供的網址，選「學生」，輸入活動代碼並選擇組別。',""")
open(p,'w').write(s)
p='web/tests/screen-page.test.tsx'
s=open(p).read()
s=s.replace("""    expect(screen.getByText('等待老師開始')).toBeTruthy();""","""    expect(screen.getByText('等待老師開始')).toBeTruthy();
    // 測試環境的網址是 localhost：只有這台電腦連得到，不顯示給學生。
    expect(screen.getByText(/開啟老師提供的網址/)).toBeTruthy();
    expect(screen.queryByText(window.location.origin)).toBeNull();""")
open(p,'w').write(s)
EOF
node -e "" ; npx vitest run --project web web/tests/screen-page.test.tsx 2>&1 | grep -E "Tests |FAIL|×"; npm run typecheck 2>&1 | grep -E "rror TS"
```

結果：
```
Tests  6 passed (6)
```

### 進度清單　2026-10-23 02:39:24

```
002 活动与即时同步（implement）

✓ Phase 1–2 基础建设、老师 PIN、即时通道骨架
✓ Phase 3 US1 老师建立活动
✓ Phase 4 US2 学生加入活动
✓ Phase 5 US3 阶段切换与即时同步（147b0d1）
✓ Phase 6 US4 重新整理与断线重连（9a11a21）
✱ Phase 7 US5 大屏幕（页面与测试完成，完整流程 e2e 也通过，正在提交）
○ Phase 8 收尾（规模测试、README、追溯表、人工测试表、AI log）
```

結果：
```
Status updated.
```

### 執行指令：Full tests, mark US5 + T083, stage changes　2026-10-23 02:39:25

```bash
npx vitest run 2>&1 | grep -E "Tests |FAIL"; sed -i -E 's/^- \[ \] (T07[7-9] |T08[01] |T083 )/- [X] \1/' specs/002-activity-session/tasks.md && grep -c "^- \[X\]" specs/002-activity-session/tasks.md && npm run check:secrets 2>&1 | tail -1 && git add -A && git status --short
```

結果：
```
Tests  706 passed (706)
82
已檢查 349 個檔案，沒有發現機敏資料。
M  e2e/activity-session.spec.ts
M  server/tests/integration/realtime-sync.test.ts
M  server/tests/unit/activities/snapshots.test.ts
M  specs/002-activity-session/tasks.md
M  web/src/App.tsx
A  web/src/pages/screen/ScreenEntryPage.tsx
A  web/src/pages/screen/ScreenPage.tsx
A  web/src/pages/screen/messages.ts
A  web/tests/screen-page.test.tsx
```

### 執行指令：Commit US5, push, check CI of previous commits　2026-10-23 02:40:01

```bash
git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(002): US5 大螢幕與完整流程 e2e（T077～T081、T083）

- 網頁：/screen 輸入代碼後前往 /screen/<代碼>（重新整理不必再輸入）；深色高對比、代碼 96px、
  階段 64px，顯示活動名稱、組別清單與加入說明，沒有任何按鈕；代碼不存在時回到輸入畫面並說明；
  以 localhost 開啟時不顯示學生連不到的網址
- 測試：大螢幕版快照只有公開資訊（strict schema）、screen:watch 的成功與錯誤、大螢幕不能送出老師事件；
  網頁大螢幕測試；e2e 完整流程（4 組學生與大螢幕、開始、每個學生頁重新整理 10 次、中途加入、
  第二個老師分頁結束）

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 002-activity-session 2>&1 | grep -v "moved\|new location\|software_engineering_NCU"; git log --oneline -1; sleep 1; gh api repos/asdf243/software_engineering_NCU_project/commits/147b0d1/check-runs --jq '.check_runs[] | "\(.name) \(.status) \(.conclusion)"'; gh api repos/asdf243/software_engineering_NCU_project/commits/9a11a21/check-runs --jq '.check_runs[] | "\(.name) \(.status) \(.conclusion)"'
```

結果：
```
6cc1b2f feat(002): US5 大螢幕與完整流程 e2e（T077～T081、T083）
檢查與測試 completed success
檢查與測試 completed success
```

