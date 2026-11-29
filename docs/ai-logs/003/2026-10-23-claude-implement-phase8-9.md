# 003 搶答作答與判定：/speckit-implement Phase 8～9（US6 與收尾）

> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。
>
> 說明：tasks.md T063～T075：事件紀錄修復、重新啟動後保留、規模測試、端對端測試、文件、追溯表、人工測試清單與圖表一致性驗證。中途對話過長由系統自動摘要後接續。

### 進度清單　2026-10-23 07:48:57

```
003 implement（搶答作答與判定）

✓ Phase 1 准备：乱数编号共用、e2e 共用步骤
✓ Phase 2 共用基础：答案规则、事件纪录档、transact、广播对象、依角色的版本号
✓ US1 学生作答（MVP）：判断规则、即时事件、作答卡片、老师开关、e2e
✓ US2～US3：纯速度排名规则、重送辨识、先后顺序测试、老师「题 × 组」矩阵
✓ US4～US5：看不到别组（伺服器端过滤有自动测试证明）、依阶段收件（898 个测试通过，已推送）
✱ US6 事件纪录修复与重新启动后保留
○ 收尾：规模测试、完整 e2e、README、追踪表、人工测试纪录、converge、AI 对话纪录、更新 PR #9
```

結果：
```
Status updated.
```

### 執行指令：Read repository source and related tests　2026-10-23 07:48:58

```bash
cat server/src/activities/json-file-activity-repository.ts; grep -n "events\|incomplete\|readEvents" server/tests/unit/activities/json-file-activity-repository.test.ts | head -30; grep -n "skipped\|略過" server/src/index.ts
```

結果：
```
import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { type Activity, type ActivityEvent, ActivityEventSchema, ActivitySchema } from '@buzzer/shared';
import type { Logger } from '../logger';
import { JsonFileError, isNotFound, readJsonFile, writeFileAtomic, writeJsonAtomic } from '../storage/json-file';
import { appendJsonLine, readJsonLines } from '../storage/jsonl-file';
import type { ActivityRepository, LoadedActivities, LoadedActivity } from './activity-repository';

/**
 * 以 JSON 檔保存活動（002 research R-08、約定 4）：`<DATA_DIR>/activities/<id>.json`，
 * 題目集原始檔的副本為 `<id>.source.xlsx`。讀取時以 `ActivitySchema` 驗證，損毀的檔案略過並記錄 log。
 * 003 起每個活動另有逐行附加的事件紀錄 `<id>.events.jsonl`（research R-04）。
 */
export class JsonFileActivityRepository implements ActivityRepository {
  private readonly dir: string;
  private readonly logger: Logger;

  constructor(dataDir: string, logger: Logger) {
    this.dir = join(dataDir, 'activities');
    this.logger = logger;
  }

  async loadAll(): Promise<LoadedActivities> {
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
    const results = await Promise.all(ids.map((id) => this.load(id)));
    return {
      activities: results.flatMap((resu
…（以下省略 4566 字元）
```

### 執行指令：Truncate incomplete event tails and log orphan logs　2026-10-23 07:49:13

```bash
python3 - <<'EOF'
p='server/src/activities/json-file-activity-repository.ts'
s=open(p).read()
s=s.replace("import { appendJsonLine, readJsonLines } from '../storage/jsonl-file';","import { appendJsonLine, readJsonLines, truncateFile } from '../storage/jsonl-file';")
a="""    const ids = files
      .filter((file) => file.endsWith('.json'))
      .map((file) => file.slice(0, -'.json'.length))
      .sort();
"""
b="""    const ids = files
      .filter((file) => file.endsWith('.json'))
      .map((file) => file.slice(0, -'.json'.length))
      .sort();
    const known = new Set(ids);
    for (const file of files.filter((name) => name.endsWith(EVENTS_SUFFIX)).sort()) {
      if (!known.has(file.slice(0, -EVENTS_SUFFIX.length))) this.logger.warn({ file }, '事件紀錄沒有對應的活動檔，已忽略');
    }
"""
assert s.count(a)==1; s=s.replace(a,b)
a="""  /**
   * 讀回事件紀錄並確認「序號從 1 開始連續、組別存在於活動、提交編號不重複」（003 data-model「事件紀錄」）。
   * 不符合時回傳 `null`：判定結果可能和當機前不同，所以不讀回這個活動（research R-11）。
   */
  private async readEvents(activity: Activity): Promise<ActivityEvent[] | null> {
    const file = `${activity.id}.events.jsonl`;
    const result = await readJsonLines(this.eventsPath(activity.id), ActivityEventSchema);
    if (result.kind === 'invalid') {
      this.logger.warn({ file, line: result.line }, '活動的事件紀錄有無效的行，已略過這個活動');
      return null;
    }
    if (result.tail === 'incomplete') {
      this.logger.warn({ file }, '活動的事件紀錄最後一行不完整，已略過這個活動');
      return null;
    }"""
b="""  /**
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
    }"""
assert s.count(a)==1; s=s.replace(a,b)
s=s.replace("""  private eventsPath(activityId: string): string {
    return join(this.dir, `${activityId}.events.jsonl`);
  }""","""  private eventsPath(activityId: string): string {
    return join(this.dir, `${activityId}${EVENTS_SUFFIX}`);
  }""")
s=s.replace("    if (events === null) return { file: `${id}.events.jsonl`, loaded: null };","    if (events === null) return { file: `${id}${EVENTS_SUFFIX}`, loaded: null };")
s=s.replace("""/**
 * 以 JSON 檔保存活動""","""const EVENTS_SUFFIX = '.events.jsonl';

/**
 * 以 JSON 檔保存活動""")
open(p,'w').write(s)
EOF
grep -n "events.jsonl" server/src/activities/json-file-activity-repository.ts; sed -n 120,140p server/tests/unit/activities/json-file-activity-repository.test.ts; sed -n 1,30p server/tests/unit/activities/json-file-activity-repository.test.ts
```

結果：
```
9:const EVENTS_SUFFIX = '.events.jsonl';
14: * 003 起每個活動另有逐行附加的事件紀錄 `<id>.events.jsonl`（research R-04）。
    });

    it('1 版的活動檔讀回為 2 版，題目敘述的切換紀錄為空', async () => {
      const { questionTextToggles: _, ...rest } = sampleActivity();
      await repository.save(sampleActivity());
      await writeFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`), JSON.stringify({ ...rest, schemaVersion: 1 }));
      const [loaded] = (await repository.loadAll()).activities;
      expect(loaded?.activity.schemaVersion).toBe(2);
      expect(loaded?.activity.questionTextToggles).toEqual([]);
    });

    it('附加的事件不會改變活動檔', async () => {
      await repository.save(sampleActivity());
      const before = await readFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`));
      await repository.appendEvent(SAMPLE_ACTIVITY_ID, submissionEvent({ seq: 1 }));
      expect((await readFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`))).equals(before)).toBe(true);
      expect((await repository.loadAll()).activities[0]?.events).toHaveLength(1);
    });
  });
});
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { JsonFileActivityRepository } from '../../../src/activities/json-file-activity-repository';
import { createLogger } from '../../../src/logger';
import { SAMPLE_ACTIVITY_ID, sampleActivity } from 
…（以下省略 1024 字元）
```

### 執行指令：Add T063 log repair tests and run them　2026-10-23 07:49:29

```bash
python3 - <<'EOF'
p='server/tests/unit/activities/json-file-activity-repository.test.ts'
s=open(p).read()
s=s.replace("import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';","import { appendFile, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';")
s=s.rstrip()
assert s.endswith("  });\n});")
s=s[:-len("});")]
s+='''
  describe('紀錄修復（003 research R-11、tasks T063）', () => {
    const eventsFile = (id = SAMPLE_ACTIVITY_ID) => join(dataDir, 'activities', `${id}.events.jsonl`);
    const lines = async (id = SAMPLE_ACTIVITY_ID) => (await readFile(eventsFile(id), 'utf8')).split('\\n');

    for (const [name, tail] of [
      ['最後一行沒有換行結尾', () => JSON.stringify(submissionEvent({ seq: 3 }))],
      ['最後一行是寫到一半的 JSON', () => JSON.stringify(submissionEvent({ seq: 3, answers: ['不能寫進 log 的答案'] })).slice(0, 40)],
    ] as const) {
      it(`${name}：截掉這一行，前面的事件照常讀回，log 只記下檔名；之後附加的事件接在完整的最後一行後面`, async () => {
        await repository.save(sampleActivity({ phase: 'running', revision: 2, transitions: [STARTED] }));
        await repository.appendEvent(SAMPLE_ACTIVITY_ID, submissionEvent({ seq: 1 }));
        await repository.appendEvent(SAMPLE_ACTIVITY_ID, submissionEvent({ seq: 2, groupId: 'g2' }));
        await appendFile(eventsFile(), tail());

        const loaded = await repository.loadAll();
        expect(loaded.skippedFiles).toEqual([]);
        expect(loaded.activities[0]?.events.map((event) => event.seq)).toEqual([1, 2]);
        const warning = warnings.find((entry) => entry.msg === '活動的事件紀錄最後一行不完整，已截掉這一行');
        expect(warning).toMatchObject({ file: `${SAMPLE_ACTIVITY_ID}.events.jsonl` });
        expect(JSON.stringify(warnings)).not.toContain('不能寫進 log 的答案');

        await repository.appendEvent(SAMPLE_ACTIVITY_ID, submissionEvent({ seq: 3, groupId: 'g3' }));
        const after = await lines();
        expect(after.at(-1)).toBe('');
        expect(after.slice(0, -1).map((line) => (JSON.parse(line) as { seq: number }).seq)).toEqual([1, 2, 3]);
        expect((await repository.loadAll()).activities[0]?.events).toHaveLength(3);
      });
    }

    it('中間有無效的 JSON 或不符合 schema 的行時，略過整個活動並列在 skippedFiles', async () => {
      const broken = [
        `${JSON.stringify(submissionEvent({ seq: 1 }))}\\n{不是 JSON\\n${JSON.stringify(submissionEvent({ seq: 2 }))}\\n`,
        `${JSON.stringify(submissionEvent({ seq: 1 }))}\\n${JSON.stringify({ ...submissionEvent({ seq: 2 }), outcome: { kind: 'maybe' } })}\\n`,
      ];
      const ids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'];
      for (const [index, id] of ids.entries()) {
        await repository.save(sampleActivity({ id, code: ['A2B3C4', 'D5E6F7'][index]! }));
        await writeFile(eventsFile(id), broken[index]!);
      }
      const loaded = await repository.loadAll();
      expect(loaded.activities).toEqual([]);
      expect(loaded.skippedFiles).toEqual(ids.map((id) => `${id}.events.jsonl`));
      expect(warnings.filter((entry) => entry.msg === '活動的事件紀錄有無效的行，已略過這個活動').map((entry) => entry.line)).toEqual([2, 2]);
    });

    it('只有事件檔、沒有活動檔時忽略並記錄 log', async () => {
      await repository.save(sampleActivity());
      await repository.appendEvent(OTHER_ID, submissionEvent({ seq: 1 }));
      const loaded = await repository.loadAll();
      expect(loaded.activities.map((entry) => entry.activity.id)).toEqual([SAMPLE_ACTIVITY_ID]);
      expect(loaded.skippedFiles).toEqual([]);
      expect(warnings).toContainEqual(expect.objectContaining({ msg: '事件紀錄沒有對應的活動檔，已忽略', file: `${OTHER_ID}.events.jsonl` }));
    });
  });
});
'''
open(p,'w').write(s)
EOF
npx vitest run --project server server/tests/unit/activities/json-file-activity-repository.test.ts 2>&1 | grep -E "×|Tests |Error|Expected|Received" | head
```

結果：
```
Tests  13 passed (13)
```

### 執行指令：Read the 002 restart recovery test　2026-10-23 07:49:40

```bash
sed -n 1,80p server/tests/integration/restart-recovery.test.ts
```

結果：
```
import { readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ActivitySchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { T2_QUESTION_SET_ID } from '../helpers/fake-question-set-repository';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

type Ack = { ok: true; [key: string]: unknown } | { ok: false; error: { code: string } };

/** SC-008：伺服器重新啟動後，仍開著的頁面 10 秒內回到原本的階段與組別。 */
const RESTART_LIMIT_MS = 10_000;

const TEACHER = { sessionId: '6f5e4d3c-2b1a-4098-8f7e-6d5c4b3a2918' };

/** 每次連線成功（包含重新連線）都送出同一個加入事件，記錄每次的回覆。 */
function rejoining(client: RecordedClient, event: string, payload: unknown): Ack[] {
  const acks: Ack[] = [];
  client.socket.on('connect', () => {
    void client.emit(event, payload).then((ack) => acks.push(ack as Ack));
  });
  return acks;
}

describe('伺服器重新啟動後恢復（002 FR-022、SC-008）', () => {
  let harness: RealtimeHarness;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  const create = (groups: string[]) => harness.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups });

  it('「準備中」「搶答中」「已結束」三個活動完全恢復；開著的頁面自動回到原本的階段與組別；舊的老師憑證失效', async () => {
    const preparing = await create(['甲', '乙']);
    const running = await create(['第 1 組', '第 2 組', '第 3 組']);
    const ended = aw
…（以下省略 2610 字元）
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/buzzing-restart.test.ts`　2026-10-23 07:49:56

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/buzzing-restart.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Run the restart integration test　2026-10-23 07:49:58

```bash
timeout 300 npx vitest run --project server server/tests/integration/buzzing-restart.test.ts 2>&1 | grep -E "×|Tests |Error|Expected|Received|\+|\-" | head -30
```

結果：
```
Tests  1 passed (1)
```

> （2026-10-23 07:51:12：對話過長，之前的內容由系統自動摘要後接續，摘要不列出。）

### 執行指令：Check working tree and remaining tasks　2026-10-23 07:51:14

```bash
git status --short && grep -n "T06[3-9]\|T07[0-5]" specs/003-buzzing/tasks.md | head -30 && wc -l web/tests/student-page.test.tsx
```

結果：
```
M server/src/activities/json-file-activity-repository.ts
 M server/tests/unit/activities/json-file-activity-repository.test.ts
?? server/tests/integration/buzzing-restart.test.ts
68:- [X] T013 在 `server/tests/unit/activities/json-file-activity-repository.test.ts` 加入：`appendEvent` 後 `loadAll` 讀回相同的事件；沒有事件檔的活動 `events` 為空陣列；事件檔「`seq` 不是從 1 開始連續」「`groupId` 不在活動的組別中」「`submissionId` 在活動內重複」時略過該活動並列在 `skippedFiles`，其他活動照常讀回；1 版的活動檔讀回為 2 版、`questionTextToggles` 為空（最後一行不完整與中間損壞的處理在 US6 的 T063）
229:- [ ] T063 [P] [US6] 在 `server/tests/unit/activities/json-file-activity-repository.test.ts` 加入紀錄修復（R-11）：最後一行沒有換行結尾或是寫到一半的 JSON 時，截掉這一行、前面的事件照常讀回、log 記下檔名，之後附加的事件接在完整的最後一行後面；中間有無效的行或不符合 schema 的行時，略過整個活動並列在 `skippedFiles`；只有事件檔、沒有活動檔時忽略並記錄 log
230:- [ ] T064 [P] [US6] 寫 `server/tests/integration/buzzing-restart.test.ts`：搶答中的活動送出 5 筆被接受與 1 筆被拒收的提交 → 停止伺服器 → 以同一個資料目錄重新啟動：事件數、每筆的序號、老師版快照的 `answers`（成功組與順位）與重新啟動前完全相同；仍開著的學生連線自動重新加入後，`myAnswers` 含本組已送出的題目；已送出的組再送同一題回覆 `ALREADY_SUBMITTED`；下一筆提交的序號是 7；重新啟動前的 `submissionId` 再送一次，回覆與第一次相同（SC-007、FR-017）；事件檔每一行都有 `raw` 與 `normalized`，被拒收的那一行記錄原因（US6 情境 1）
231:- [ ] T065 [P] [US6] 在 `web/tests/student-page.test.tsx` 加入：重新整理（以含 `myAnswers` 的快照重新掛載）後已送出的題目仍顯示「已送出」與答案、不能再送；連線中斷時顯示 002 的「連線中斷，正在重新連線」，「送出」停用並說明恢復後再送出，已輸入的內容保留
235:- [ ] T066 [US6] 在 `server/src/activities/json-file-activity-repository.ts` 的 `loadAll` 加入紀錄修復：`readJsonLines` 回傳 `tail: 'incomplete'` 時以 `truncateFile` 截到 `validBytes` 並以 `logger.warn` 記錄檔名（不記錄內容）；回傳 `invalid` 時略過整個活動並把事件檔名加入 `sk
…（以下省略 2164 字元）
```

### 執行指令：Read student page test file　2026-10-23 07:51:15

```bash
cat web/tests/student-page.test.tsx
```

結果：
```
import type { StudentSnapshot } from '@buzzer/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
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
    round: { id: 'r1', questions: [{ number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] 
…（以下省略 13132 字元）
```

### 執行指令：Find offline messages and fake socket helper　2026-10-23 07:51:18

```bash
grep -n "offline\|連線中斷\|恢復後" web/src/pages/student/*.ts* | head -20 && sed -n 1,80p web/tests/helpers/fake-socket.ts
```

結果：
```
web/src/pages/student/AnswerCard.tsx:115:      {connected ? null : <p className="font-bold">{ANSWER_MESSAGES.offline}</p>}
web/src/pages/student/StudentPage.tsx:77:    // 通知伺服器更新線上人數；連線中斷時送不出去也沒關係，斷線本來就會更新人數。
web/src/pages/student/messages.ts:31:  offline: '連線中斷，恢復後再送出',
web/src/pages/student/useSubmitAnswer.ts:26: * - 只在連線中送出。斷線時清空 Socket.IO 暫存的事件，不在恢復後自動補送（spec Assumptions：系統不替學生自動補送）。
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
    if (event === 'connect') this.co
…（以下省略 1015 字元）
```

### 執行指令：Read StudentPage and AnswerSheet　2026-10-23 07:51:23

```bash
sed -n 1,140p web/src/pages/student/StudentPage.tsx && sed -n 1,60p web/src/pages/student/AnswerSheet.tsx
```

結果：
```
import type { StudentActivityResponse, StudentIdentity } from '@buzzer/shared';
import { useState } from 'react';
import { getStudentActivity } from '../../api/client';
import { ConnectionBanner } from '../../components/ConnectionBanner';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { type ChannelError, useActivityChannel } from '../../realtime/useActivityChannel';
import { newRandomId } from '../../session/random-id';
import { clearStudentIdentity, readStudentIdentity, writeStudentIdentity } from '../../session/tab-storage';
import { GroupPicker } from './GroupPicker';
import { JoinForm } from './JoinForm';
import { StudentPhaseView } from './StudentPhaseView';
import { STUDENT_MESSAGES } from './messages';

type Step = { kind: 'enter-code'; error: DisplayError | null } | { kind: 'pick-group'; activity: StudentActivityResponse } | { kind: 'joined'; identity: StudentIdentity };

/**
 * 學生頁面（User Story 2）：輸入代碼 → 選組 → 依階段顯示。身分保存在這個分頁（R-02），
 * 重新整理或重新連線後直接以原本的組別重新加入（FR-025、FR-026）；活動或組別已不存在時清掉身分、回到輸入代碼。
 */
export function StudentPage() {
  const [step, setStep] = useState<Step>(() => {
    const identity = readStudentIdentity();
    return identity === null ? { kind: 'enter-code', error: null } : { kind: 'joined', identity };
  });
  const [busy, setBusy] = useState(false);

  async function lookUp(code: string) {
    setBusy(true);
    try {
  
…（以下省略 4241 字元）
```

### 執行指令：Check AnswerCard labels and roles　2026-10-23 07:51:34

```bash
grep -n "getByLabelText\|disabled" web/tests/answer-card.test.tsx | head -12 && grep -n "<li\|role=" web/src/pages/student/AnswerCard.tsx web/src/components/ConnectionBanner.tsx
```

結果：
```
22:const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
28:    expect(screen.getByLabelText('第 3 題 答案')).toBeTruthy();
32:    expect(screen.getByLabelText('第 2 題 （1）')).toBeTruthy();
33:    expect(screen.getByLabelText('第 2 題 （2）')).toBeTruthy();
38:    expect(screen.getByLabelText('第 5 題 第 1 小題')).toBeTruthy();
39:    expect(screen.getByLabelText('第 5 題 第 2 小題')).toBeTruthy();
47:    expect(screen.getByLabelText('第 3 題 答案').getAttribute('aria-describedby')).toBe('answer-3-0-count');
52:    expect(submitButton().disabled).toBe(true);
54:    expect(submitButton().disabled).toBe(true);
56:    expect(submitButton().disabled).toBe(false);
63:    expect(submitButton().disabled).toBe(true);
66:    expect(submitButton().disabled).toBe(false);
web/src/pages/student/AnswerCard.tsx:43:    <li className="space-y-3 rounded-lg border-2 border-slate-300 px-4 py-4" aria-labelledby={headingId}>
web/src/pages/student/AnswerCard.tsx:105:            <li key={hint}>{hint}</li>
web/src/pages/student/AnswerCard.tsx:161:/** 送出的結果，以 `role="status"` 告知螢幕閱讀器；區域一直存在，內容改變時才會被唸出。 */
web/src/pages/student/AnswerCard.tsx:172:    <div role="status" className={style}>
web/src/components/ConnectionBanner.tsx:10:    <div role="status" className="sticky top-0 z-10 rounded-md border-2 border-amber-800 bg-amber-100 px-4 py-3 text-amber-950">
```

### 執行指令：Add US6 student page tests and run them　2026-10-23 07:51:50

```bash
python3 - <<'EOF'
p='web/tests/student-page.test.tsx'
s=open(p,encoding='utf-8').read()
s=s.replace("""function renderStudent() {
  render(""","""function renderStudent() {
  return render(""",1)
old="""  describe('依階段（003 US5、tasks T061）', () => {"""
new="""  describe('重新整理與連線中斷（003 US6、tasks T065）', () => {
    const questions: StudentSnapshot['round']['questions'] = [
      { number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] },
      { number: 2, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] },
    ];
    const running = (overrides: Partial<StudentSnapshot> = {}) => studentSnapshot('g1', { phase: 'running', revision: 2, round: { id: 'r1', questions }, ...overrides });
    const joinWith = (snapshot: StudentSnapshot) => async (event: string) =>
      event === 'student:join' ? { ok: true, activityId: ACTIVITY_ID, group: { id: 'g1', name: '第 1 組' }, snapshot } : { ok: true };

    beforeEach(() => {
      writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '23'.repeat(16) });
      stubFetch(() => 'network-error');
    });

    it('重新整理（以含 myAnswers 的快照重新掛載）後已送出的題目仍顯示「已送出」與答案、不能再送；沒送出的題目照常作答', async () => {
      const page = renderStudent();
      await connect(joinWith(running()));
      expect(await screen.findByLabelText('第 1 題 答案')).toBeTruthy();
      page.unmount();

      // 同一個分頁的身分還在：新的連線以原本的組別加入，伺服器回覆的快照含本組已送出的第 1 題。
      renderStudent();
      const myAnswers = [{ questionNumber: 1, answers: ['CPU'], submittedAt: '2026-11-03T06:07:01.120Z' }];
      const socket = await connect(joinWith(running({ revision: 3, myAnswers })));
      expect(socket.emitted[0]).toEqual({ event: 'student:join', payload: { code: 'K7M2QX', groupId: 'g1', participantId: '23'.repeat(16) } });
      const list = await screen.findByRole('list', { name: '本回合的題目' });
      expect(list.textContent).toContain('已送出');
      expect(list.textContent).toContain('送出時間 14:07:01');
      expect(list.textContent).toContain('CPU');
      expect(screen.queryByLabelText('第 1 題 答案')).toBeNull();
      expect(within(list).getAllByRole('button', { name: '送出' })).toHaveLength(1);
      expect(screen.getByLabelText('第 2 題 （1）')).toBeTruthy();
    });

    it('連線中斷時顯示 002 的「連線中斷，正在重新連線」，「送出」停用並說明恢復後再送出，已輸入的內容保留；恢復後可以送出', async () => {
      const socket = await connect(joinWith(running()));
      fireEvent.change(await screen.findByLabelText('第 1 題 答案'), { target: { value: 'CPU' } });
      fireEvent.change(screen.getByLabelText('第 2 題 （1）'), { target: { value: '演算法' } });

      act(() => socket.fire('disconnect', 'transport close'));
      expect(screen.getByText('連線中斷，正在重新連線…')).toBeTruthy();
      for (const button of screen.getAllByRole<HTMLButtonElement>('button', { name: '送出' })) expect(button.disabled).toBe(true);
      expect(screen.getAllByText('連線中斷，恢復後再送出')).toHaveLength(2);
      fireEvent.click(screen.getAllByRole('button', { name: '送出' })[0]!);
      expect(socket.emitted.filter((item) => item.event === 'student:submit')).toEqual([]);
      // 斷線期間仍可以繼續輸入。
      fireEvent.change(screen.getByLabelText('第 2 題 （2）'), { target: { value: '堆疊' } });

      // 恢復連線：以原本的組別重新加入，輸入的內容都還在，「送出」恢復可用。
      await act(async () => {
        socket.fire('connect');
      });
      expect(screen.queryByText('連線中斷，正在重新連線…')).toBeNull();
      expect(screen.queryByText('連線中斷，恢復後再送出')).toBeNull();
      expect(screen.getByLabelText<HTMLInputElement>('第 1 題 答案').value).toBe('CPU');
      expect(screen.getByLabelText<HTMLInputElement>('第 2 題 （1）').value).toBe('演算法');
      expect(screen.getByLabelText<HTMLInputElement>('第 2 題 （2）').value).toBe('堆疊');
      for (const button of screen.getAllByRole<HTMLButtonElement>('button', { name: '送出' })) expect(button.disabled).toBe(false);
    });
  });

  describe('依階段（003 US5、tasks T061）', () => {"""
assert old in s
s=s.replace(old,new,1)
open(p,'w',encoding='utf-8').write(s)
EOF
npx vitest run --project web web/tests/student-page.test.tsx 2>&1 | tail -30
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project

 ❯ |web| tests/student-page.test.tsx (17 tests | 1 failed) 581ms
   ❯ 學生頁面（User Story 2） (17)
     ❯ 重新整理與連線中斷（003 US6、tasks T065） (2)
       × 連線中斷時顯示 002 的「連線中斷，正在重新連線」，「送出」停用並說明恢復後再送出，已輸入的內容保留；恢復後可以送出 4ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  |web| tests/student-page.test.tsx > 學生頁面（User Story 2） > 重新整理與連線中斷（003 US6、tasks T065） > 連線中斷時顯示 002 的「連線中斷，正在重新連線」，「送出」停用並說明恢復後再送出，已輸入的內容保留；恢復後可以送出
Error: 應該建立連線
 ❯ connect tests/student-page.test.tsx:60:35
     58| async function connect(respond: FakeSocket['respond']): Promise<FakeSo…
     59|   const socket = factory.sockets.at(-1);
     60|   if (socket === undefined) throw new Error('應該建立連線');
       |                                   ^
     61|   socket.respond = respond;
     62|   await act(async () => {
 ❯ tests/student-page.test.tsx:280:28

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed (1)
      Tests  1 failed | 16 passed (17)
   Start at  07:51:53
   Duration  2.12s (environment 41%, tests 29%, transform 15%, import 10%, setup 4%)
```

## Claude　2026-10-23 07:51:56

Forgot to render in the second test.

### 執行指令：Fix missing render and rerun　2026-10-23 07:51:58

```bash
python3 - <<'EOF'
p='web/tests/student-page.test.tsx'
s=open(p,encoding='utf-8').read()
old="""恢復後可以送出', async () => {
      const socket = await connect(joinWith(running()));"""
assert old in s
s=s.replace(old,"""恢復後可以送出', async () => {
      renderStudent();
      const socket = await connect(joinWith(running()));""",1)
open(p,'w',encoding='utf-8').write(s)
EOF
npx vitest run --project web web/tests/student-page.test.tsx 2>&1 | tail -20
```

結果：
```
RUN  v5.0.5 /home/claude/software_engineering_ncu_project


 Test Files  1 passed (1)
      Tests  17 passed (17)
   Start at  07:52:01
   Duration  2.15s (tests 45%, environment 29%, transform 12%, import 9%, setup 4%)
```

### 執行指令：Check startup skipped-file message and repository diff　2026-10-23 07:52:05

```bash
grep -n "skipped" server/src/index.ts server/src/server.ts | head && git diff server/src/activities/json-file-activity-repository.ts | head -80
```

結果：
```
server/src/index.ts:42:  if (loadReport.skippedFiles.length > 0) {
server/src/index.ts:44:      `有 ${loadReport.skippedFiles.length} 個活動檔案無法讀取，已略過（檔案仍保留在 ${join(config.dataDir, 'activities')}）：${loadReport.skippedFiles.join('、')}`,
diff --git a/server/src/activities/json-file-activity-repository.ts b/server/src/activities/json-file-activity-repository.ts
index 9901ed3..54efe4f 100644
--- a/server/src/activities/json-file-activity-repository.ts
+++ b/server/src/activities/json-file-activity-repository.ts
@@ -3,9 +3,11 @@ import { join } from 'node:path';
 import { type Activity, type ActivityEvent, ActivityEventSchema, ActivitySchema } from '@buzzer/shared';
 import type { Logger } from '../logger';
 import { JsonFileError, isNotFound, readJsonFile, writeFileAtomic, writeJsonAtomic } from '../storage/json-file';
-import { appendJsonLine, readJsonLines } from '../storage/jsonl-file';
+import { appendJsonLine, readJsonLines, truncateFile } from '../storage/jsonl-file';
 import type { ActivityRepository, LoadedActivities, LoadedActivity } from './activity-repository';
 
+const EVENTS_SUFFIX = '.events.jsonl';
+
 /**
  * 以 JSON 檔保存活動（002 research R-08、約定 4）：`<DATA_DIR>/activities/<id>.json`，
  * 題目集原始檔的副本為 `<id>.source.xlsx`。讀取時以 `ActivitySchema` 驗證，損毀的檔案略過並記錄 log。
@@ -32,6 +34,10 @@ export class JsonFileActivityRepository implements ActivityRepository {
       .filter((file) => file.endsWith('.json'))
       .map((file) => file.slice(0, -'.json'.length))
       .sort();
+    cons
…（以下省略 2322 字元）
```

### 執行指令：Mark US6 tasks, typecheck, run all tests and secret scan　2026-10-23 07:52:08

```bash
for t in 063 064 065 066; do sed -i "s/^- \[ \] T$t /- [X] T$t /" specs/003-buzzing/tasks.md; done && npm run -s typecheck 2>&1 | tail -5 && npx vitest run 2>&1 | tail -6 && npm run -s check:secrets 2>&1 | tail -3
```

結果：
```
Duration  29.20s (tests 41%, import 28%, environment 24%, setup 4%, transform 2%, worker 1%)

Environment  |web| jsdom was created 22 times · 18.24s total, 52% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

已檢查 418 個檔案，沒有發現機敏資料。
```

### 執行指令：Show vitest totals　2026-10-23 07:52:53

```bash
npx vitest run 2>&1 | grep -E "Test Files|Tests " 
```

結果：
```
Test Files  86 passed (86)
      Tests  905 passed (905)
```

### 執行指令：Commit and push US6　2026-10-23 07:53:31

```bash
git add -A && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
feat(003): US6 事件紀錄修復與重新啟動後保留（T063–T066）

- 事件紀錄最後一行寫到一半時截掉這一行並記錄檔名，前面的事件照常讀回；
  中間有無效的行仍略過整個活動；只有事件檔、沒有活動檔時忽略並記錄 log
- 新增重新啟動的整合測試：事件、序號、老師矩陣不變，學生自動重新加入後
  myAnswers 含本組已送出的題目，序號接著編，重送的提交編號回覆相同
- 學生頁測試：重新整理後已送出的題目不能再送；斷線時「送出」停用、輸入保留

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 003-buzzing 2>&1 | tail -2; git log --oneline -1
```

結果：
```
remote: This repository moved. Please use the new location:        
remote:   https://github.com/asdf243/software_engineering_NCU_project.git        
e61a4b7 feat(003): US6 事件紀錄修復與重新啟動後保留（T063–T066）
```

### 進度清單　2026-10-23 07:53:38

```
003 抢答作答：实作（PR #9）

✓ Phase 1–2 基础建设（T001–T021）
✓ US1 学生作答（T022–T041）
✓ US2 + US3 题目叙述与老师矩阵（T042–T053）
✓ US4 + US5 只看本组与依阶段收件（T054–T062）
✓ US6 事件纪录修复与重新启动后保留（T063–T066）
✱ Polish：规模测试、e2e、文件、追踪表、人工测试（T067–T072）
○ 完整验证、图表比对、AI 对话汇出（T073–T075）
○ 更新 PR #9 说明
```

結果：
```
Status updated.
```

### 執行指令：Read realtime harness helper　2026-10-23 07:53:41

```bash
cat server/tests/helpers/realtime-harness.ts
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
…（以下省略 6839 字元）
```

### 執行指令：Check group id scheme and SC-003　2026-10-23 07:53:44

```bash
grep -n "id: \`g" -r server/src | head -3 && grep -n "maxGroups\|max(\|MAX_GROUPS" shared/src/*.ts | head -5 && sed -n 1,40p specs/003-buzzing/spec.md | grep -n "SC-003" ; grep -n "SC-003" specs/003-buzzing/spec.md
```

結果：
```
server/src/activities/activity-service.ts:139:        groups: groupNames.map((groupName, index) => ({ id: `g${index + 1}`, order: index + 1, name: groupName })),
shared/src/activity.ts:42:  order: z.number().int().min(1).max(GROUP_COUNT_MAX),
shared/src/activity.ts:121:    groups: z.array(GroupSchema).min(GROUP_COUNT_MIN).max(GROUP_COUNT_MAX),
shared/src/buzzing.ts:18:const RawAnswerSchema = z.string().max(RAW_ANSWER_MAX_UTF16);
shared/src/buzzing.ts:56:  answers: z.array(SubmittedAnswerSchema).min(1).max(MAX_ANSWERS_PER_SUBMISSION),
shared/src/buzzing.ts:70:  answers: z.array(RawAnswerSchema).min(1).max(MAX_ANSWERS_PER_SUBMISSION),
271:- **SC-003**：10 組、共 50 個學生頁面同時作答時，每筆被接受的提交在 1 秒內出現在所有老師頁面與同組所有學生頁面。
```

### 執行指令：Check group max and test timeouts　2026-10-23 07:53:57

```bash
grep -n "GROUP_COUNT_MAX =" -r shared/src && grep -n "testTimeout\|hookTimeout" vitest.config.* server/vitest.config.* 2>/dev/null
```

結果：
```
Exit code 2
shared/src/activity.ts:17:export const GROUP_COUNT_MAX = 10;
```

### Write：`/home/claude/software_engineering_ncu_project/server/tests/integration/buzzing-scale.test.ts`　2026-10-23 07:54:13

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/server/tests/integration/buzzing-scale.test.ts (file state is current in your context — no need to Read it back)
```

### 執行指令：Run scale test three times　2026-10-23 07:54:18

```bash
for i in 1 2 3; do npx vitest run --project server server/tests/integration/buzzing-scale.test.ts 2>&1 | grep -E "Tests |FAIL|Error|expected" | head -5; done
```

結果：
```
Tests  1 passed (1)
      Tests  1 passed (1)
      Tests  1 passed (1)
```

### 執行指令：Measure max latency once then revert, typecheck　2026-10-23 07:54:31

```bash
f=server/tests/integration/buzzing-scale.test.ts && cp $f $SP_tmp 2>/dev/null; sed -i 's|^    expect(Math.max(...latencies)).toBeLessThan(LIMIT_MS);|    console.log("MAXLAT", Math.max(...latencies).toFixed(1));\n&|' $f && npx vitest run --project server $f 2>&1 | grep MAXLAT; sed -i '/MAXLAT/d' $f && git diff --stat $f; npm run -s typecheck 2>&1 | tail -3
```

結果：
```
[This command modified 1 file you've previously read: server/tests/integration/buzzing-scale.test.ts. Call Read before editing.]
```

### 執行指令：Print max latency via stderr then remove　2026-10-23 07:54:51

```bash
f=server/tests/integration/buzzing-scale.test.ts && grep -c MAXLAT $f; sed -i 's|^    expect(Math.max(...latencies)).toBeLessThan(LIMIT_MS);|    process.stderr.write(`MAXLAT ${Math.max(...latencies).toFixed(1)}\\n`);\n&|' $f && npx vitest run --project server $f --silent=false 2>&1 | grep -E "MAXLAT|Tests "; sed -i '/MAXLAT/d' $f; grep -c MAXLAT $f
```

結果：
```
0
MAXLAT 61.8
      Tests  1 passed (1)
0
[This command modified 1 file you've previously read: server/tests/integration/buzzing-scale.test.ts. Call Read before editing.]
```

### 執行指令：Read e2e spec, helpers, and config　2026-10-23 07:54:58

```bash
npm run -s typecheck 2>&1 | tail -3; cat e2e/buzzing.spec.ts e2e/helpers/activity.ts; ls e2e e2e/helpers; cat playwright.local.config.ts
```

結果：
```
import { type Page, expect, test } from '@playwright/test';
import { changePhase, createActivity, joinAsStudent } from './helpers/activity';

// 003 搶答作答（tasks T068）：老師加兩組學生、跨頁面同步（憲章原則六）。

/** 某一題的作答卡片。 */
const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

test('同組兩個頁面：一頁送出後另一頁 1 秒內顯示「已送出」與同樣的答案；題組只填（1）不能送出；別組仍可作答', async ({ page, context }) => {
  const code = await createActivity(page, `E2E 作答 ${Date.now()}`);
  const [a, b, other] = [await context.newPage(), await context.newPage(), await context.newPage()];
  await joinAsStudent(a, code, '第 1 組');
  await joinAsStudent(b, code, '第 1 組');
  await joinAsStudent(other, code, '第 2 組');
  await changePhase(page, '開始');
  for (const student of [a, b, other]) await expect(student.getByRole('heading', { name: '搶答進行中' })).toBeVisible();

  // 題組只填（1）：「送出」停用並提示（2）還沒填（SC-005）。
  const group = card(other, 2);
  await group.getByLabel('第 2 題 （1）').fill('演算法');
  await expect(group.getByRole('button', { name: '送出' })).toBeDisabled();
  await expect(group).toContainText('（2）還沒填');
  await group.getByLabel('第 2 題 （2）').fill('堆疊');
  await group.getByRole('button', { name: '送出' }).click();
  await expect(group).toContainText('已送出');

  // 同組同步：頁面甲送出第 3 題，頁面乙 1 秒內顯示同樣的答案。
  await card(a, 3).getByLabel('第 3 題 答案').fill(' 0 ');
  await card(a, 3).getByRole('button', { name: '送出
…（以下省略 2317 字元）
```

### 執行指令：Read AnswerMatrix component and seed script　2026-10-23 07:55:17

```bash
cat web/src/pages/teacher/AnswerMatrix.tsx && cat scripts/seed-question-set.mjs | head -60
```

結果：
```
import { type TeacherAnswerEntry, type TeacherSnapshot, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';
import { summarize } from '../../format';
import { ANSWER_MATRIX_MESSAGES } from './messages';

/**
 * 老師的「題 × 組」矩陣（003 FR-019、tasks T052）：列為題目、欄為組別，每格顯示順位與答案，最右邊是每題的成功組。
 * 適合教室投影：答案與順位至少 18px；成功組以底色加「成功」文字標示，不只靠顏色（憲章原則八）。
 * 組別多時表格左右捲動，題號欄固定在左邊。老師頁一律顯示題目敘述（003 spec Assumptions），題號下方是摘要。
 */
export function AnswerMatrix({ snapshot }: { snapshot: TeacherSnapshot }) {
  const rows = new Map(snapshot.answers.map((row) => [row.questionNumber, row]));
  const groupNames = new Map(snapshot.groups.map((group) => [group.id, group.name]));
  const sticky = 'sticky left-0 z-10 border-2 border-slate-400 bg-white px-3 py-2 text-left';

  return (
    <div className="space-y-2">
      <h2 className="text-xl font-bold">{ANSWER_MATRIX_MESSAGES.title}</h2>
      <p className="text-slate-700">{ANSWER_MATRIX_MESSAGES.note}</p>
      <div className="overflow-x-auto" data-testid="answer-matrix-scroll">
        <table className="min-w-full border-collapse text-lg">
          <caption className="sr-only">{ANSWER_MATRIX_MESSAGES.title}</caption>
          <thead>
            <tr>
              <th scope="col" className={sticky}>
                {ANSWER_MATRIX_MESSAGES.question}
              </th>
              {snapshot.groups.map((group) => (
                <th key={group.id} scope="col" className="min-w-36 border-2 border-slate-400 px-3 py-2 text-left">
                
…（以下省略 4190 字元）
```

### 執行指令：Inspect T2 question descriptions and messages　2026-10-23 07:55:19

```bash
python3 -c "
import json
s=json.load(open('tests/fixtures/question-sets/T2-group.json'))
for q in s['questions']: print(q['number'], q['type'], repr(q['description'][:60]), [ (sq.get('label'), (sq.get('description') or '')[:40]) for sq in q['subQuestions']])
" && grep -n "position\|success\|notSubmitted" web/src/pages/teacher/messages.ts && grep -n "questionText\|description" web/src/pages/student/AnswerCard.tsx | head
```

結果：
```
1 group '根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？' [('（1）', '根據文章第一段，小明升級的電腦「大腦」硬體，其英文簡稱是什麼？'), ('（2）', '而他安裝的 Windows 負責管理電腦的軟硬體資源，這種系統軟體統稱為什麼？')]
2 group '為了處理角色移動，小明設計了步驟明確的邏輯，這在程式設計中稱為什麼？' [('（1）', '為了處理角色移動，小明設計了步驟明確的邏輯，這在程式設計中稱為什麼？'), ('（2）', '而他用來實作「上一步／復原」功能，採用了「後進先出」機制的資料結構，中文稱為什麼')]
3 single '無論小明寫的高階語言多麼複雜，最終都會被轉換成由數字 1 和哪一個數字構成的二進位訊號？' [(None, '無論小明寫的高階語言多麼複雜，最終都會被轉換成由數字 1 和哪一個數字構成的二進')]
4 single '專案最後的連線失敗，是因為小明的筆電沒有成功取得一組在網路世界中用來辨識身分的獨一無二之編碼，這個號碼被稱為什麼位址？' [(None, '專案最後的連線失敗，是因為小明的筆電沒有成功取得一組在網路世界中用來辨識身分的獨')]
61:  position: (position: number) => `第 ${position} 位`,
62:  success: '成功',
63:  notSubmitted: '還沒送出',
48:      {text !== null && (question.type === 'single' || text.subQuestions.every((sub) => sub === null)) && text.description !== null ? (
49:        <p className="text-lg">{text.description}</p>
```

### 執行指令：Check matrix title and toggle markup　2026-10-23 07:55:36

```bash
sed -n 50,70p web/src/pages/teacher/messages.ts && grep -n "label\|role" web/src/pages/teacher/QuestionTextToggle.tsx | head
```

結果：
```
message: '沒有收到伺服器的回應，不確定開關是否已經切換。',
    hint: '請確認網路連線；連線恢復後畫面會顯示目前的設定。',
  },
};

/** 老師的「題 × 組」矩陣（003 FR-019）。 */
export const ANSWER_MATRIX_MESSAGES = {
  title: '作答狀況（題 × 組）',
  note: '每格是該組被接受的答案與順位；順位與成功組依伺服器收到的先後，「—」表示還沒送出。時間是台北時間。',
  question: '題目',
  winner: '成功組',
  position: (position: number) => `第 ${position} 位`,
  success: '成功',
  notSubmitted: '還沒送出',
};
37:      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-lg font-bold">
40:          role="switch"
46:        {QUESTION_TEXT_MESSAGES.label}
47:      </label>
```

## Claude　2026-10-23 07:55:37

Now I'll extend the e2e spec for T068.

### 執行指令：Extend buzzing e2e and run it　2026-10-23 07:55:53

```bash
python3 - <<'EOF'
p='e2e/buzzing.spec.ts'
s=open(p,encoding='utf-8').read()
old_head="""/** 某一題的作答卡片。 */
const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });
"""
new_head="""/** 某一題的作答卡片。 */
const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

/** 老師矩陣中某一題的那一列；`cell(0)` 是第 1 組，最後一格是成功組。 */
const matrixRow = (page: Page, questionNumber: number) =>
  page
    .getByRole('table', { name: '作答狀況（題 × 組）' })
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });
"""
assert old_head in s
s=s.replace(old_head,new_head,1)
old_title="test('同組兩個頁面：一頁送出後另一頁 1 秒內顯示「已送出」與同樣的答案；題組只填（1）不能送出；別組仍可作答', async ({ page, context }) => {"
new_title="test('老師加兩組學生：題組只填（1）不能送出；同組兩頁同步；老師矩陣；同組同時送出只接受一筆；題目敘述；結束後鎖住', async ({ page, context }) => {"
assert old_title in s
s=s.replace(old_title,new_title,1)
old_tail="""  // 第 2 組的第 3 題不受影響。
  await expect(card(other, 3).getByLabel('第 3 題 答案')).toBeEditable();
});
"""
new_tail="""  // 第 2 組的第 3 題不受影響。
  await expect(card(other, 3).getByLabel('第 3 題 答案')).toBeEditable();

  // 老師矩陣：第 3 題 × 第 1 組顯示「第 1 位」與「成功」，成功組是第 1 組（FR-019）。
  const row3 = matrixRow(page, 3);
  await expect(row3.getByRole('cell').nth(0)).toContainText('第 1 位');
  await expect(row3.getByRole('cell').nth(0)).toContainText('成功');
  await expect(row3.getByRole('cell').last()).toHaveText('第 1 組');

  // 同組兩個頁面同時送出第 1 題的不同答案：最後兩頁顯示同一個答案，老師矩陣該格只有一個答案（SC-004）。
  await card(a, 1).getByLabel('第 1 題 （1）').fill('CPU');
  await card(a, 1).getByLabel('第 1 題 （2）').fill('作業系統');
  await card(b, 1).getByLabel('第 1 題 （1）').fill('GPU');
  await card(b, 1).getByLabel('第 1 題 （2）').fill('OS');
  await Promise.all([card(a, 1).getByRole('button', { name: '送出' }).click(), card(b, 1).getByRole('button', { name: '送出' }).click()]);
  for (const student of [a, b]) {
    await expect(card(student, 1)).toContainText('已送出');
    await expect(card(student, 1).getByRole('textbox')).toHaveCount(0);
  }
  const accepted = (await card(a, 1).textContent())?.includes('CPU') === true ? ['CPU', '作業系統'] : ['GPU', 'OS'];
  const rejected = accepted[0] === 'CPU' ? ['GPU', 'OS'] : ['CPU', '作業系統'];
  for (const student of [a, b]) {
    for (const answer of accepted) await expect(card(student, 1).getByText(answer, { exact: true })).toBeVisible();
  }
  const cell = matrixRow(page, 1).getByRole('cell').nth(0);
  await expect(cell.getByRole('listitem')).toHaveCount(2);
  await expect(cell).toContainText(accepted[0]!);
  await expect(cell).not.toContainText(rejected[0]!);

  // 老師打開題目敘述：學生頁出現題目敘述，輸入到一半的內容還在（FR-013、FR-014）。
  await card(other, 4).getByLabel('第 4 題 答案').fill('IP 位');
  await expect(other.getByText(/專案最後的連線失敗/u)).toHaveCount(0);
  await page.getByRole('switch', { name: '在學生頁顯示題目敘述' }).click();
  await expect(page.getByRole('switch', { name: '在學生頁顯示題目敘述' })).toBeChecked();
  await expect(card(other, 4)).toContainText('專案最後的連線失敗', { timeout: 1_000 });
  await expect(card(other, 1)).toContainText('Windows');
  await expect(card(other, 4).getByLabel('第 4 題 答案')).toHaveValue('IP 位');

  // 老師結束：所有學生頁顯示「搶答已結束」，沒有「送出」按鈕（FR-005）。
  await changePhase(page, '結束');
  for (const student of [a, b, other]) {
    await expect(student.getByRole('heading', { name: '搶答已結束' })).toBeVisible();
    await expect(student.getByRole('button', { name: '送出' })).toHaveCount(0);
    await expect(student.getByRole('textbox')).toHaveCount(0);
  }
  await expect(other.getByRole('list', { name: '本組送出的答案' })).toContainText('堆疊');
});
"""
assert old_tail in s
s=s.replace(old_tail,new_tail,1)
open(p,'w',encoding='utf-8').write(s)
EOF
timeout 400 npx playwright test -c playwright.local.config.ts e2e/buzzing.spec.ts 2>&1 | tail -30
```

結果：
```
Running 1 test using 1 worker

  ✓  1 [chromium] › e2e/buzzing.spec.ts:17:1 › 老師加兩組學生：題組只填（1）不能送出；同組兩頁同步；老師矩陣；同組同時送出只接受一筆；題目敘述；結束後鎖住 (3.1s)

  1 passed (18.2s)
```

### 執行指令：Repeat e2e and find README DATA_DIR section　2026-10-23 07:56:18

```bash
timeout 400 npx playwright test -c playwright.local.config.ts e2e/buzzing.spec.ts --repeat-each 2 2>&1 | tail -3; grep -n "DATA_DIR\|activities/\|events" README.md | head -20
```

結果：
```
1 failed
    [chromium] › e2e/buzzing.spec.ts:17:1 › 老師加兩組學生：題組只填（1）不能送出；同組兩頁同步；老師矩陣；同組同時送出只接受一筆；題目敘述；結束後鎖住 ─
  1 passed (50.2s)
79:| `DATA_DIR` | `data` | 題目集等資料的資料夾（相對於 repo 根目錄，不進版控） |
```

### 執行指令：Rerun repeated e2e to see failure details　2026-10-23 07:57:14

```bash
timeout 400 npx playwright test -c playwright.local.config.ts e2e/buzzing.spec.ts --repeat-each 2 --reporter=line 2>&1 | grep -vE "^\s*$" | head -60
```

結果：
```
Running 2 tests using 1 worker
[1/2] [chromium] › e2e/buzzing.spec.ts:17:1 › 老師加兩組學生：題組只填（1）不能送出；同組兩頁同步；老師矩陣；同組同時送出只接受一筆；題目敘述；結束後鎖住
[2/2] [chromium] › e2e/buzzing.spec.ts:17:1 › 老師加兩組學生：題組只填（1）不能送出；同組兩頁同步；老師矩陣；同組同時送出只接受一筆；題目敘述；結束後鎖住
  1) [chromium] › e2e/buzzing.spec.ts:17:1 › 老師加兩組學生：題組只填（1）不能送出；同組兩頁同步；老師矩陣；同組同時送出只接受一筆；題目敘述；結束後鎖住 
    Test timeout of 30000ms exceeded.
    Error: locator.click: Test timeout of 30000ms exceeded.
    Call log:
      - waiting for getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: getByRole('heading', { name: /^第 1 題/u }) }).getByRole('button', { name: '送出' })
        - locator resolved to <button type="submit" class="rounded-md border-2 border-blue-900 bg-blue-800 px-5 py-2 font-bold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:border-slate-400 disabled:bg-slate-300 disabled:text-slate-600 min-h-11 text-lg">送出</button>
      - attempting click action
        - waiting for element to be visible, enabled and stable
        - element is not stable
      - retrying click action
        - waiting for element to be visible, enabled and stable
      - element was detached from the DOM, retrying
      55 |   await card(b, 1).getByLabel('第 1 題 （1）').fill('GPU');
      56 |   await card(b, 1).getByLabel('第 1 題 （2）').fill('OS');
    > 57 |   await Promise.all([card(a, 1).getByRole('button', { name: '送出' }).click(), card(b, 1).getByRole('button', { name: '送出' }).click()]);
         |                              
…（以下省略 1087 字元）
```

### 執行指令：Use scheduled simultaneous clicks and repeat e2e 5 times　2026-10-23 07:58:25

```bash
python3 - <<'EOF'
p='e2e/buzzing.spec.ts'
s=open(p,encoding='utf-8').read()
s=s.replace("import { type Page, expect, test } from '@playwright/test';","import { type Locator, type Page, expect, test } from '@playwright/test';",1)
old="""/** 老師矩陣中某一題的那一列；"""
new="""/**
 * 讓幾個頁面在同一個時間點按下按鈕。Playwright 的 click 會先等元素穩定，第一筆被接受後另一頁的按鈕可能已經換成
 * 「已送出」，所以先在每個頁面排好同一個時間點，再由瀏覽器自己按下。
 */
async function clickTogether(buttons: Locator[]): Promise<void> {
  const at = Date.now() + 500;
  await Promise.all(
    buttons.map((button) =>
      button.evaluate((element, time) => {
        setTimeout(() => (element as HTMLButtonElement).click(), time - Date.now());
      }, at),
    ),
  );
}

/** 老師矩陣中某一題的那一列；"""
assert old in s
s=s.replace(old,new,1)
old2="  await Promise.all([card(a, 1).getByRole('button', { name: '送出' }).click(), card(b, 1).getByRole('button', { name: '送出' }).click()]);"
assert old2 in s
s=s.replace(old2,"  await clickTogether([card(a, 1).getByRole('button', { name: '送出' }), card(b, 1).getByRole('button', { name: '送出' })]);",1)
open(p,'w',encoding='utf-8').write(s)
EOF
timeout 500 npx playwright test -c playwright.local.config.ts e2e/buzzing.spec.ts --repeat-each 5 --reporter=line 2>&1 | grep -E "passed|failed|Error" | head
```

結果：
```
Error: Process from config.webServer was not able to start. Exit code: 2
```

### 執行指令：Check for leftover server processes and webServer config　2026-10-23 07:58:32

```bash
(ss -ltnp 2>/dev/null | grep -E ":(3000|5173|4173|8080)" ; ps aux | grep -E "node|vite|tsx" | grep -v grep | head) ; grep -n "webServer" -A8 playwright.config.ts
```

結果：
```
25:  webServer: {
26-    command: 'node scripts/clean-e2e-data.mjs && node scripts/seed-question-set.mjs .e2e-data && npm run build && npm start',
27-    url: `${baseURL}/api/health`,
28-    reuseExistingServer: !isCi,
29-    timeout: 180_000,
30-    env: {
31-      DATA_DIR: '.e2e-data',
32-      PORT: String(port),
33-      HOST: '127.0.0.1',
```

### 執行指令：Run build to see failure　2026-10-23 07:58:36

```bash
npm run -s build 2>&1 | tail -15
```

結果：
```
e2e/buzzing.spec.ts(19,38): error TS2304: Cannot find name 'HTMLButtonElement'.
```

### 進度清單　2026-10-23 07:58:43

```
003 抢答作答：实作（PR #9）

✓ Phase 1–2 基础建设（T001–T021）
✓ US1 学生作答（T022–T041）
✓ US2 + US3 题目叙述与老师矩阵（T042–T053）
✓ US4 + US5 只看本组与依阶段收件（T054–T062）
✓ US6 事件纪录修复与重新启动后保留（T063–T066）
✓ 规模测试：10 组 50 个学生页面，最慢 62 毫秒（T067）
✱ e2e 完整流程（T068）
○ README、追踪表、人工测试、机敏资料检查（T069–T072）
○ 完整验证、图表比对、AI 对话汇出（T073–T075）
○ 更新 PR #9 说明
```

結果：
```
Status updated.
```

### 執行指令：Fix DOM type, typecheck, repeat e2e 5 times　2026-10-23 07:58:45

```bash
sed -i 's/setTimeout(() => (element as HTMLButtonElement).click(), time - Date.now());/setTimeout(() => (element as unknown as { click(): void }).click(), time - Date.now());/' e2e/buzzing.spec.ts && npm run -s typecheck 2>&1 | tail -3 && timeout 500 npx playwright test -c playwright.local.config.ts e2e/buzzing.spec.ts --repeat-each 5 --reporter=line 2>&1 | grep -E "passed|failed|Error" | head
```

結果：
```
5 passed (38.6s)
```

### 執行指令：Read README configuration section　2026-10-23 07:59:40

```bash
sed -n 60,130p README.md
```

結果：
```
'''powershell
npm install
Copy-Item .env.example .env   # 依需要修改；只用 .xlsx 匯入時可以不改
'''

| 用途 | 指令 | 說明 |
|---|---|---|
| 開發 | `npm run dev` | 前端 http://127.0.0.1:5173 （修改後自動重新整理），API 轉給 3000 的伺服器 |
| 正式執行 | `npm run build`，再 `npm start` | 只用一個連接埠：http://127.0.0.1:3000 （首頁選擇身分：老師、學生、大螢幕） |
| 自動測試 | `npm test` | shared、server、web 三個套件，不連線到 Google |
| 型別檢查 | `npm run typecheck` | |
| 端對端測試 | `npm run test:e2e` | 第一次先執行 `npx playwright install chromium`；會自動建置並在 3100 啟動 |
| 機敏資料檢查 | `npm run check:secrets` | 提交前執行，確認沒有金鑰或密碼進入儲存庫 |

`.env` 的設定（範本見 [.env.example](.env.example)）：

| 變數 | 預設 | 說明 |
|---|---|---|
| `PORT`、`HOST` | `3000`、`127.0.0.1` | 伺服器位址；要讓同一網路的其他電腦連線時 `HOST` 改成 `0.0.0.0` |
| `DATA_DIR` | `data` | 題目集等資料的資料夾（相對於 repo 根目錄，不進版控） |
| `LOG_LEVEL` | `info` | 記錄等級 |
| `TEACHER_PIN` | （空白） | 老師 PIN；空白時每次啟動產生新的 6 位數 PIN 並顯示在終端機。要固定時填 4～32 個字元（不能有空白） |
| `GOOGLE_APPLICATION_CREDENTIALS` | （空白） | Google 服務帳號金鑰檔的**完整路徑**；空白時 Google 匯入停用，仍可上傳 .xlsx |
| `GN_NUMBER_KEYWORDS`、`GN_QUESTION_KEYWORDS`、`GN_ANSWER_KEYWORDS` | `題號`、`題目`、`作答` | 辨識學習單表頭的關鍵字，多個用逗號分隔 |

### 頁面與老師 PIN

| 網址 | 誰使用 | 說明 |
|---|---|---|
| `/` | 所有人 | 選擇身分：老師、學生、大螢幕 |
| `/teacher` | 老師 | 先輸入老師 PIN；匯入學習單、建立活動、開始與結束搶答 |
| `/student` | 學生 | 輸入活動代碼並選擇組別；身分只存在這個分頁，重新整理後仍是原本的組別 |
| `/screen` | 教室大螢幕 | 輸入活動代碼後以大字顯示代碼、階段與組別，不需要 PIN，沒有任何控制項 |

啟動後終端機會顯示：系統網址、Google 匯入是否啟用、讀回的活動數量（有無法讀取的活動檔案時另外列出檔名，檔案仍保留），
以及老師 PIN：

- 沒有設定 `TEACHER_PIN`：顯示「老師 PIN（本次啟動產生）：xxxxxx」，每次啟動都不同。
- 有設定 `TEACHER_PIN`：只顯示「已由 .env 的 TEACHER_PIN 設定」，不會
…（以下省略 1251 字元）
```

### 執行指令：Update README DATA_DIR and pages description　2026-10-23 07:59:53

```bash
python3 - <<'EOF'
p='README.md'
s=open(p,encoding='utf-8').read()
old="| `DATA_DIR` | `data` | 題目集等資料的資料夾（相對於 repo 根目錄，不進版控） |"
assert old in s
s=s.replace(old,"| `DATA_DIR` | `data` | 題目集、活動與作答紀錄的資料夾（相對於 repo 根目錄，不進版控），內容見下方說明 |",1)
old2="### 頁面與老師 PIN"
new2="""`DATA_DIR` 資料夾的內容：

| 位置 | 內容 |
|---|---|
| `question-sets/` | 匯入的題目集（`<編號>.json`）與原始的學習單檔案 |
| `activities/<活動編號>.json` | 活動：名稱、組別、目前階段、題目集副本 |
| `activities/<活動編號>.events.jsonl` | 作答事件紀錄：每一行是一筆提交（包括被拒收的），有伺服器收到的序號、答案原文與正規化後的答案、判定結果 |

作答事件紀錄**只增不改，不要手動修改**。重新啟動時依這個檔案還原各組的作答、順位與成功組；
中間任何一行無效或前後不一致時，該活動會被略過（檔案保留，終端機列出檔名）。
只有最後一行寫到一半（例如寫入時當機或停電）會自動截掉這一行，前面的紀錄照常讀回。

### 頁面與老師 PIN"""
assert s.count(old2)==1
s=s.replace(old2,new2,1)
old3="| `/teacher` | 老師 | 先輸入老師 PIN；匯入學習單、建立活動、開始與結束搶答 |"
assert old3 in s
s=s.replace(old3,"| `/teacher` | 老師 | 先輸入老師 PIN；匯入學習單、建立活動、開始與結束搶答，看各組的作答與順位、切換學生頁的題目敘述 |",1)
old4="| `/student` | 學生 | 輸入活動代碼並選擇組別；身分只存在這個分頁，重新整理後仍是原本的組別 |"
assert old4 in s
s=s.replace(old4,"| `/student` | 學生 | 輸入活動代碼並選擇組別；搶答中每題作答一次，送出後同組的頁面都會看到；身分只存在這個分頁，重新整理後仍是原本的組別與已送出的答案 |",1)
open(p,'w',encoding='utf-8').write(s)
EOF
git diff --stat README.md
```

結果：
```
README.md | 18 +++++++++++++++---
 1 file changed, 15 insertions(+), 3 deletions(-)
```

### 執行指令：Read traceability doc　2026-10-23 07:59:57

```bash
wc -l docs/traceability.md && cat docs/traceability.md
```

結果：
```
78 docs/traceability.md
# 需求追溯表

> 每條需求從[共同需求基準](./共同需求基準.md)追到 spec、程式、測試、人工測試與 Demo 影片。
> 「子功能」欄已依[開發手冊](./team/SpecKit開發手冊.md)第 5 節與[提示詞草稿](./team/SpecKit提示詞草稿.md)第 2、9～13 節預先分配；其餘欄位由各子功能的負責人在合併前填寫（路線圖第 3.1 節第 10 步），影片時間點在交付階段補上。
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
| R1 | 老師與學生兩種使用者 | 002 | 002 FR-001～FR-004 | `server/src/teacher-auth/`、`server/src/realtime/socket.ts`（握手驗證）、`web/src/pages/teacher/TeacherGate.tsx`、`web/src/pages/HomePage.tsx` | `server/tests/unit/teacher-auth/`、`server/tests/integration/teacher-auth-api.test.ts`、`realtime-auth.test.ts`、`web/tests/teacher-gate.test.tsx`、`e2e/smoke.spec.ts` | `002-activity-session.md` #1～3、#8、#23 | |
| R2 | 匯入 Guided Notes，題數一致 | 001 | 001 FR-001、FR-002、FR-005、FR-021、FR-023 | `server/src/import/import-service.ts`、`server/src/guided-notes/`、`server/src/question-sets/`、`web/src/pages/teacher/ImportPage.tsx`、`QuestionSetsPage.tsx` | `server/tests/integration/guided-notes-fixtures.test.ts`（T1～T5）、`import-google-api.test.ts`、`question-sets-api.test.ts`、`e2e/import-x
…（以下省略 8813 字元）
```

### 執行指令：List 003 functional requirements　2026-10-23 08:00:01

```bash
grep -nE "^\- \*\*FR-0[0-9]+\*\*" specs/003-buzzing/spec.md | cut -c1-150
```

結果：
```
179:- **FR-001**（R6、D1）：「搶答中」時，學生頁面 MUST 依題目集順序列出本回合全部題目的題號，學生可以任選一�
180:- **FR-002**（D8）：學生頁面預設 MUST 只顯示題號。老師 MUST 能在「準備中」與「搶答中」隨時打開或關閉「顯示
182:- **FR-003**（R6、E1）：單題 MUST 有一個輸入框；題組 MUST 為每個小題提供一個輸入框，並標示小題標籤（例如「�
184:- **FR-004**（R7）：學生還沒送出的輸入內容 MUST NOT 傳給同組其他成員或任何其他頁面。
188:- **FR-005**（R3）：伺服器 MUST 只在活動「搶答中」時接受提交；「準備中」時拒收並說明「搶答還沒開始」，「
190:- **FR-006**（D3）：答案（題組為每個小題的答案）只有空白字元時 MUST 拒收；超過 200 字時 MUST 拒收，訊息顯示�
192:- **FR-007**（E1）：題組 MUST 所有小題都有答案才能送出；只填一部分時，學生頁面 MUST 不能送出並指出哪幾個小
194:- **FR-008**（D3、D4）：每組每題 MUST 只接受第一筆提交。同一組之後對同一題的提交 MUST 拒收，原因為「本組已�
196:- **FR-009**（D3）：提交被接受後，該組該題 MUST 鎖定，不能修改或撤回。
197:- **FR-010**（D4）：同一筆提交因網路重送而重複到達時，伺服器 MUST 只算一次，並回覆與第一次相同的結果。
198:- **FR-011**（R1、R3）：只有已加入該活動某一組的學生頁面 MUST 能送出答案，答案算在該頁面所屬的組別；老師�
204:- **FR-012**（R10、D4）：伺服器 MUST 依收到的先後，給每一筆提交（包含之後被拒收的）一個在該活動內遞增、不
206:- **FR-013**（R10）：每題的「順位」是該題所有被接受的提交依序號由小到大的排序；本子功能的「純速度」規�
208:- **FR-014**（D11）：成功組與順位 MUST 由「排名規則」根據事件紀錄計算；排名規則 MUST 可以替換，005 新增「均�
210:- **FR-015**（D11）：同一份事件紀錄與同一個排名規則，MUST 每次都算出相同的成功組與順位。
214:- **FR-016**（D11）：每一筆提交（被接受或被拒收；「提交」的範圍見 Key Entities，不屬於任何一組的頁面送出的�
219:- **FR-017**（D12）：事件紀錄 MUST 與活動一起保存在本機檔案。伺服器重新啟動後，所有被接受的提交與序號 MUST
224:- **FR-018**（R7）：提交被接受後，同一組所有已開啟的學生頁面（包含送出的那一頁）MUST 在 1 秒內顯示該題「�
225:- **FR-019**（R4）：「搶答中」時，老師頁面 MUST 顯示「題 × 組」矩陣：每一格顯示該組該題是否已送出、送出�
228:- **FR-020**（R9）：活動「已結束」之前，伺服器送給學生頁面的資料 MUST 只包含本組自己的提交狀態（哪些題已
231:- **FR-021**（E4-3）：伺服器送給大螢幕頁面的資料 MUST NOT 包含任何答案或任何一組的提交狀態；「搶答中」的「
233:- **FR-022**（R11、R7）：學生頁面重新整理、中途加入或斷線重連後，MUST 顯示本組已送出的題目與答案，這些題�
2
…（以下省略 67 字元）
```

### 執行指令：Read manual test template and 002 example　2026-10-23 08:00:04

```bash
cat docs/manual-tests/README.md && sed -n 1,40p docs/manual-tests/002-activity-session.md && grep -n "^#" docs/manual-tests/002-activity-session.md
```

結果：
```
# 人工測試紀錄

課程要求「系統除 AI 自動驗證外，亦須人工進行驗證」。每個子功能合併前，由**非負責人**的組員實際操作一遍，依下列範本建立 `00N-<子功能>.md`，截圖放在 `docs/manual-tests/img/00N/`。

## 範本

'''markdown
# 00N <子功能名稱> 人工測試

- 測試人：
- 日期：
- 版本（commit）：
- 測試資料：T1／T2／…

| # | 對應需求 | 步驟 | 預期結果 | 實際結果 | 通過 | 截圖 |
|---|---|---|---|---|---|---|
| 1 | R2 | | | | ✅／❌ | |

## 發現的問題
- （若有，附上 Issue 或 PR 連結）
'''
# 002 活動與即時同步 人工測試

> 由**非負責人**的組員依 [quickstart.md](../../specs/002-activity-session/quickstart.md) 的情境 A～H 實際操作，填寫「實際結果」「通過」「截圖」三欄。
> 截圖放在 `docs/manual-tests/img/002/`，檔名用項目編號，例如 `13-start-sync.png`。
> 依 D10 用多個**並排的視窗**模擬老師、各組與大螢幕；同一個瀏覽器要代表不同組時，用「開新分頁」再輸入網址，不要用「複製分頁」。

- 測試人：
- 日期：
- 版本（commit）：
- 測試資料：T2 題目集（`tests/fixtures/guided-notes/T2-group.xlsx` 匯入，或 `node scripts/seed-question-set.mjs data`）

## 準備

1. `npm install`，再 `npm run build`。
2. 老師 PIN 擇一：`.env` 設定 `TEACHER_PIN=<4～32 個字元>`；或不設定，使用 `npm start` 後終端機顯示的「老師 PIN（本次啟動產生）」。
   PIN 不要寫進這份紀錄或截圖。
3. `npm start`，瀏覽器開啟 http://127.0.0.1:3000 。終端機應顯示系統網址、Google 匯入狀態、讀回的活動數量與老師 PIN 的說明。
4. 計時項目（第 6、8 項）用手機碼錶，記下實際秒數。

## 測試項目

| # | 對應需求 | 步驟 | 預期結果 | 實際結果 | 通過 | 截圖 |
|---|---|---|---|---|---|---|
| 1 | R1（FR-001） | 情境 A：開 `/teacher`，再直接開 `/teacher/import` | 兩者都只看到「輸入老師 PIN」，看不到任何老師功能 | | ✅／❌ | |
| 2 | R1（FR-002） | 情境 A：輸入錯誤的 PIN | 顯示「PIN 不正確」，不出現正確 PIN 的任何部分，仍停在輸入畫面 | | ✅／❌ | |
| 3 | R1（FR-001） | 情境 A：輸入正確的 PIN → 重新整理 → 另開新分頁開 `/teacher` | 進入老師首頁；重新整理不必再輸入；新分頁要重新輸入 | | ✅／❌ | |
| 4 | R3、D6（FR-005、FR-006） | 情境 B：「活動」→「建立活動」 | 題目集可以選擇；活動名稱預設為題目集名稱；預設 4 組「第 1 組」～「第 4 組」 | | ✅／❌ | |
| 5 | D6
…（以下省略 1431 字元）
```

### 執行指令：Read rest of 002 manual test and 003 quickstart　2026-10-23 08:00:06

```bash
sed -n 40,60p docs/manual-tests/002-activity-session.md && cat specs/003-buzzing/quickstart.md
```

結果：
```
| 17 | R9（FR-027）、SC-005 | 情境 E：以第 16 項的活動，第 1 組學生頁開開發者工具 → Network → WS，選 `/socket.io` 看 Messages，再請老師按「開始」 | `student:snapshot` 的 `myGroup` 只有第 1 組，沒有題目敘述 | | ✅／❌ | |
| 18 | R11（FR-025） | 情境 F：活動在「搶答中」時開新的學生頁加入 | 直接看到「搶答中」與題號列表 | | ✅／❌ | |
| 19 | R11（FR-025）、SC-003 | 情境 F：第 3 組的頁面重新整理 10 次 | 每次都回到第 3 組與目前階段 | | ✅／❌ | |
| 20 | R11（FR-026）、SC-007 | 情境 F：第 1 組頁面設成 Offline → 老師按「結束」→ 改回 No throttling | 出現「連線中斷，正在重新連線」；恢復後 3 秒內顯示「已結束」，仍是第 1 組。提示沒有出現時改看第 21 項，並在實際結果註明 | | ✅／❌ | |
| 21 | D12（FR-022）、SC-008 | 情境 G：準備「準備中」「搶答中」（第 2 組學生頁開著）、「已結束」三個活動與大螢幕 → 終端機按 Ctrl+C → 再 `npm start` | 停止時各頁出現「連線中斷，正在重新連線」；重新啟動後 10 秒內學生頁回到「搶答中」與第 2 組、大螢幕恢復；老師頁回到「輸入老師 PIN」，輸入後三個活動的代碼、組別、階段都和之前相同 | | ✅／❌ | |
| 22 | D12（FR-022） | 情境 G：打開 `data/activities/` | 每個活動一個 `.json`；來源是 .xlsx 的活動另有 `.source.xlsx` | | ✅／❌ | |
| 23 | E4-3（FR-029）、R1（FR-004） | 情境 H：首頁選「大螢幕」，輸入代碼 | 網址變成 `/screen/<代碼>`；深色背景大字顯示活動名稱、代碼、階段與組別清單；「準備中」顯示學生的加入方式（以區網位址開啟時顯示該網址）；沒有任何按鈕與答案 | | ✅／❌ | |
| 24 | R11（FR-024）、E4-3（FR-028） | 情境 H：老師切換階段；之後重新整理大螢幕 | 大螢幕 1 秒內更新；重新整理不必再輸入代碼 | | ✅／❌ | |

## 發現的問題

- （若有，附上 Issue 或 PR 連結）
# Quickstart：驗證 003 搶答作答與判定

> 實作完成後，用這份指南確認功能符合 spec。自動測試對應的情境寫在每段最後；人工驗證的步驟、結果與截圖記錄在
> `docs/manual-tests/003-buzzing.md`（憲章原則六）。指令以 Windows PowerShell 為準。
> 事件與錯誤代碼見 [contracts/realtime.md](./contracts/realtime.md)，資料格式見 [data-model.md](./data-model.md)。

## 事前準備

1. 依 [002 的 quickstart「事前準備」](../002-activity-session/quickstart.md#事前準備)：`npm install`、設定老師 PIN、
   準備 T2 題目集（`node scripts/seed-question-set.mjs data`）、`
…（以下省略 3925 字元）
```

### 執行指令：Check already-submitted messaging　2026-10-23 08:00:09

```bash
grep -n "alreadySubmitted\|submissionNotOpen\|submissionClosed" -A3 server/src/buzzing/messages.ts | head -20 && grep -rn "ALREADY_SUBMITTED" web/src | head
```

結果：
```
12:  submissionNotOpen: {
13-    message: '搶答還沒開始。',
14-    hint: '請等老師按「開始」後再送出。',
15-  },
16:  submissionClosed: {
17-    message: '搶答已結束，不能再送出。',
18-    hint: '結果會由老師公布。',
19-  },
--
24:  alreadySubmitted: {
25-    message: '本組已送出，答案如下。',
26-    hint: '送出後不能修改，可以繼續作答其他題目。',
27-  },
web/src/pages/student/AnswerCard.tsx:39:  const alreadySubmitted = status?.kind === 'rejected' && status.error.code === 'ALREADY_SUBMITTED' ? parseAnswer(status.error.details?.answer) : null;
web/src/pages/student/AnswerCard.tsx:166:    const tone = status.error.code === 'ALREADY_SUBMITTED' ? 'info' : 'error';
web/src/pages/student/useSubmitAnswer.ts:11:  /** 伺服器拒收：錯誤代碼、訊息、下一步與 details（`ALREADY_SUBMITTED` 時帶本組被接受的答案）。 */
```

### 執行指令：Verify test file names and normalization location　2026-10-23 08:00:49

```bash
ls web/tests/ server/tests/unit/buzzing server/tests/unit/storage server/tests/integration | tr '\n' ' ' && echo && grep -n "export function normalize\|export const normalize" -r shared/src server/src | head && grep -n "describe(" server/tests/unit/activities/snapshots.test.ts | head
```

結果：
```
server/tests/integration: activities-api.test.ts app.test.ts buzzing-order.test.ts buzzing-question-text.test.ts buzzing-restart.test.ts buzzing-scale.test.ts buzzing-submit.test.ts buzzing-visibility.test.ts guided-notes-fixtures.test.ts import-google-api.test.ts import-xlsx-api.test.ts question-sets-api.test.ts realtime-auth.test.ts realtime-channel.test.ts realtime-filtering.test.ts realtime-reconnect.test.ts realtime-scale.test.ts realtime-sync.test.ts realtime-teacher.test.ts restart-recovery.test.ts teacher-auth-api.test.ts  server/tests/unit/buzzing: answer-views.test.ts buzzing-service.test.ts speed-rule.test.ts submission-rules.test.ts  server/tests/unit/storage: json-file.test.ts jsonl-file.test.ts  web/tests/: ImportPage.test.tsx ImportPreview.test.tsx QuestionSetsPage.test.tsx activities-page.test.tsx activity-control-page.test.tsx activity-create-page.test.tsx answer-card.test.tsx answer-matrix.test.tsx answer-sheet.test.tsx api-client.test.ts app.test.tsx connection-banner.test.tsx helpers question-text-toggle.test.tsx random-id.test.ts realtime-socket.test.ts screen-join-address.test.tsx screen-page.test.tsx setup.ts student-page.test.tsx tab-storage.test.ts teacher-gate.test.tsx use-activity-channel.test.tsx use-submit-answer.test.tsx 
shared/src/answers.ts:13:export function normalizeAnswer(raw: string): string {
server/src/guided-notes/parser/text.ts:6:export function normalizeForMatch(text: string): string {
server/src/guided-notes/parser/question-number.ts
…（以下省略 528 字元）
```

## Claude　2026-10-23 08:00:51

Now the manual test doc (T071).

### Write：`/home/claude/software_engineering_ncu_project/docs/manual-tests/003-buzzing.md`　2026-10-23 08:01:17

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/docs/manual-tests/003-buzzing.md (file state is current in your context — no need to Read it back)
```

### 執行指令：Check snapshot handling in channel hook　2026-10-23 08:01:23

```bash
grep -n "setSnapshot\|revision" web/src/realtime/useActivityChannel.ts | head -20
```

結果：
```
44: * 保存最新的快照。快照的 `revision` 比目前的小就忽略，否則整份取代；換到另一個活動時先清掉快照與版本號。
74:      update((current) => (current.snapshot !== null && snapshot.revision < current.snapshot.revision ? {} : { snapshot }));
```

### 執行指令：Fill 003 entries in traceability table　2026-10-23 08:01:46

```bash
cat > $SP/trace003.py <<'PYEOF'
import sys
p = sys.argv[1]
lines = open(p, encoding='utf-8').read().split('\n')

def cells(line):
    parts = line.split(' | ')
    # first part starts with '| ', last ends with ' |'
    parts[0] = parts[0][2:]
    parts[-1] = parts[-1][:-2]
    return parts

def join(parts):
    return '| ' + ' | '.join(parts) + ' |'

def add(old, new):
    if old.strip() in ('', '—'):
        return new if old.strip() == '' else old + '；' + new
    return old + '；' + new

# key -> (subfn or None, spec, code, tests, manual)
rows = {
 'R1': ('002；003（只有學生能送出）', '003 FR-011', '`server/src/buzzing/buzzing-service.ts`（`submit` 先確認是學生）', '`server/tests/integration/buzzing-submit.test.ts` › NOT_STUDENT', None),
 'R3': (None, '003 FR-005', '`server/src/buzzing/submission-rules.ts`（依階段收件）、`web/src/pages/student/StudentPhaseView.tsx`（已結束時鎖住）', '`buzzing-order.test.ts` › 結束的邊界、`buzzing-submit.test.ts` › 依階段收件、`web/tests/student-page.test.tsx` › 依階段', '`003-buzzing.md` #15'),
 'R4': (None, '003 FR-019', '`server/src/buzzing/answer-views.ts`（`teacherAnswers`）、`web/src/pages/teacher/AnswerMatrix.tsx`', '`server/tests/unit/buzzing/answer-views.test.ts` › 老師的「題 × 組」矩陣、`buzzing-submit.test.ts` › 老師矩陣、`web/tests/answer-matrix.test.tsx`、`e2e/buzzing.spec.ts`', '`003-buzzing.md` #8～10'),
 'R6': (None, '003 FR-001、FR-003', '`web/src/pages/student/AnswerSheet.tsx`、`AnswerCard.tsx`、`server/src/activities/rounds.ts`', '`web/tests/answer-card.test.tsx`、`answer-sheet.test.tsx`、`student-page.test.tsx` › 搶答中', '`003-buzzing.md` #1、#2'),
 'R7': (None, '003 FR-004、FR-009、FR-018、FR-022', '`server/src/buzzing/buzzing-service.ts`（`submit`）、`buzzing-handlers.ts`、`server/src/realtime/broadcaster.ts`（同組廣播）、`web/src/pages/student/useSubmitAnswer.ts`', '`server/tests/integration/buzzing-submit.test.ts`、`server/tests/unit/buzzing/buzzing-service.test.ts`、`web/tests/use-submit-answer.test.tsx`、`e2e/buzzing.spec.ts`', '`003-buzzing.md` #3、#16'),
 'R9': (None, '003 FR-020', '`server/src/buzzing/answer-views.ts`（`myAnswers`）、`shared/src/realtime.ts`（`StudentSnapshotSchema` 不允許多餘欄位）', '`server/tests/integration/buzzing-visibility.test.ts`、`snapshots.test.ts` › 別組與被拒收的提交不改變第 1 組與大螢幕的快照', '`003-buzzing.md` #12、#13'),
 'R10': (None, '003 FR-012、FR-013', '`server/src/buzzing/ranking/speed-rule.ts`、`server/src/activities/activity-service.ts`（`transact` 依序編號）', '`server/tests/unit/buzzing/speed-rule.test.ts`、`server/tests/integration/buzzing-order.test.ts`、`buzzing-scale.test.ts`', '`003-buzzing.md` #8、#9'),
 'R11': (None, '003 FR-022', '`server/src/buzzing/answer-views.ts`（`myAnswers`）、`web/src/pages/student/AnswerCard.tsx`（斷線時停用「送出」）', '`server/tests/integration/buzzing-restart.test.ts`、`web/tests/student-page.test.tsx` › 重新整理與連線中斷', '`003-buzzing.md` #16、#17'),
 'E1': (None, '003 FR-003、FR-007', '`server/src/buzzing/submission-rules.ts`（`GROUP_INCOMPLETE`）、`web/src/pages/student/AnswerCard.tsx`（提示還沒填的小題）', '`buzzing-submit.test.ts` › 只填 T2 第 2 題的（1）、`web/tests/answer-card.test.tsx`、`e2e/buzzing.spec.ts`', '`003-buzzing.md` #5'),
 'E4-3': ('002（大螢幕頁）；003（不送答案）；004；006（倒數）', '003 FR-021', '`server/src/activities/snapshots.ts`（大螢幕版不含答案）', '`buzzing-visibility.test.ts`（大螢幕收到 0 則）、`snapshots.test.ts` › 別組與被拒收的提交不改變第 1 組與大螢幕的快照', '`003-buzzing.md` #14'),
 'D1': (None, '003 FR-001、FR-013', '`server/src/buzzing/ranking/speed-rule.ts`（每題各自判定）', '`speed-rule.test.ts`', '`003-buzzing.md` #8'),
 'D3': (None, '003 FR-006、FR-008、FR-009、FR-023', '`server/src/buzzing/submission-rules.ts`、`shared/src/answers.ts`（答案正規化與上限）、`web/src/pages/student/AnswerCard.tsx`（字數）', '`server/tests/unit/buzzing/submission-rules.test.ts`、`buzzing-submit.test.ts` › 每種拒收、`web/tests/answer-card.test.tsx`', '`003-buzzing.md` #3、#4、#11'),
 'D4': (None, '003 FR-008、FR-010、FR-012', '`server/src/activities/activity-service.ts`（`transact`）、`keyed-serial-queue.ts`、`server/src/buzzing/buzzing-service.ts`（提交編號去重）', '`server/tests/unit/activities/activity-service-transact.test.ts`、`buzzing-order.test.ts`', '`003-buzzing.md` #9、#11'),
 'D8': (None, '003 FR-002', '`server/src/buzzing/buzzing-service.ts`（`setQuestionText`）、`answer-views.ts`（`questionTexts`）、`web/src/pages/teacher/QuestionTextToggle.tsx`', '`server/tests/integration/buzzing-question-text.test.ts`、`web/tests/question-text-toggle.test.tsx`、`answer-sheet.test.tsx`', '`003-buzzing.md` #6、#7'),
 'D11': (None, '003 FR-014～FR-016、FR-023', '`server/src/buzzing/ranking/`（`RankingRule`、`rankingRuleFor`）、`shared/src/buzzing.ts`（事件紀錄）、`shared/src/answers.ts`（答案正規化）', '`speed-rule.test.ts`、`answer-views.test.ts` › 成功組與 rankingRuleFor 相同', '`003-buzzing.md` #19'),
 'D12': (None, '003 FR-016、FR-017', '`server/src/storage/jsonl-file.ts`、`json-file-activity-repository.ts`（事件紀錄與修復）', '`server/tests/unit/storage/jsonl-file.test.ts`、`json-file-activity-repository.test.ts` › 紀錄修復、`buzzing-restart.test.ts`', '`003-buzzing.md` #18、#19'),
}
seen = set()
for i, line in enumerate(lines):
    if not line.startswith('| '):
        continue
    c = cells(line)
    key = c[0]
    if key not in rows or len(c) != 8:
        continue
    sub, spec, code, tests, manual = rows[key]
    if sub is not None:
        c[2] = sub
    c[3] = add(c[3], spec)
    c[4] = add(c[4], code)
    c[5] = add(c[5], tests)
    if manual is not None:
        c[6] = add(c[6], manual)
    lines[i] = join(c)
    seen.add(key)
missing = set(rows) - seen
assert not missing, missing
open(p, 'w', encoding='utf-8').write('\n'.join(lines))
print('updated', sorted(seen))
PYEOF
python3 -I $SP/trace003.py docs/traceability.md && git diff docs/traceability.md | grep "^+" | head -5 | cut -c1-300
```

結果：
```
Exit code 1
Traceback (most recent call last):
  File "/trace003.py", line 58, in <module>
    assert not missing, missing
           ^^^^^^^^^^^
AssertionError: {'D4', 'D3', 'R4', 'R10', 'R7'}
```

### 執行指令：Fix cell parsing and rerun traceability update　2026-10-23 08:01:53

```bash
python3 - <<'EOF'
import re,os
p=os.path.expandvars('/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/trace003.py')
s=open(p).read()
s=s.replace("""def cells(line):
    parts = line.split(' | ')
    # first part starts with '| ', last ends with ' |'
    parts[0] = parts[0][2:]
    parts[-1] = parts[-1][:-2]
    return parts
""","""def cells(line):
    return [part.strip() for part in line.strip()[1:-1].split('|')]
""")
open(p,'w').write(s)
EOF
git diff --quiet docs/traceability.md && echo unchanged; python3 -I $SP/trace003.py docs/traceability.md && git diff --stat docs/traceability.md && grep -n "^| R4 \|^| R1 \|^| D11 " docs/traceability.md | cut -c1-400
```

結果：
```
Exit code 1
Traceback (most recent call last):
  File "<stdin>", line 3, in <module>
FileNotFoundError: [Errno 2] No such file or directory: '/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad/trace003.py'
unchanged
Traceback (most recent call last):
  File "/trace003.py", line 58, in <module>
    assert not missing, missing
           ^^^^^^^^^^^
AssertionError: {'D3', 'D4', 'R7', 'R4', 'R10'}
```

### 執行指令：Move misplaced script into scratchpad　2026-10-23 08:01:59

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; ls $SP | head -20; mv /trace003.py $SP/trace003.py && ls / | grep -i "pr9\|\.py\|\.md" 
```

結果：
```
000-amend.md
bench
cs.mjs
dev.log
dlg.cjs
dump-fixtures.mts
envtest
expected.bak
format.bak
g-data
g-server.log
gen-sheets-json.mts
msg.txt
parse-t2.mts
planfiles.txt
postproc.py
pr4-body.md
pr4_body.md
pr6-body.md
pr6_body.md
```

### 執行指令：Fix parser and update traceability　2026-10-23 08:02:06

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; cd /home/claude/software_engineering_ncu_project && python3 - "$SP/trace003.py" <<'EOF'
import sys
p=sys.argv[1]
s=open(p).read()
old="""def cells(line):
    parts = line.split(' | ')
    # first part starts with '| ', last ends with ' |'
    parts[0] = parts[0][2:]
    parts[-1] = parts[-1][:-2]
    return parts
"""
assert old in s
s=s.replace(old,"""def cells(line):
    return [part.strip() for part in line.strip()[1:-1].split('|')]
""")
s=s.replace("""def join(parts):
    return '| ' + ' | '.join(parts) + ' |'""","""def join(parts):
    return '| ' + ' | '.join(parts) + ' |'.replace('  ', ' ')""")
open(p,'w').write(s)
EOF
python3 -I $SP/trace003.py docs/traceability.md && git diff --stat docs/traceability.md && git diff docs/traceability.md | grep "^[-+]| R1 \|^[-+]| R4 " | cut -c1-500
```

結果：
```
updated ['D1', 'D11', 'D12', 'D3', 'D4', 'D8', 'E1', 'E4-3', 'R1', 'R10', 'R11', 'R3', 'R4', 'R6', 'R7', 'R9']
 docs/traceability.md | 32 ++++++++++++++++----------------
 1 file changed, 16 insertions(+), 16 deletions(-)
-| R1 | 老師與學生兩種使用者 | 002 | 002 FR-001～FR-004 | `server/src/teacher-auth/`、`server/src/realtime/socket.ts`（握手驗證）、`web/src/pages/teacher/TeacherGate.tsx`、`web/src/pages/HomePage.tsx` | `server/tests/unit/teacher-auth/`、`server/tests/integration/teacher-auth-api.test.ts`、`realtime-auth.test.ts`、`web/tests/teacher-gate.test.tsx`、`e2e/smoke.spec.ts` | `002-activity-session.md` #1～3、#8、#23 | |
+| R1 | 老師與學生兩種使用者 | 002；003（只有學生能送出） | 002 FR-001～FR-004；003 FR-011 | `server/src/teacher-auth/`、`server/src/realtime/socket.ts`（握手驗證）、`web/src/pages/teacher/TeacherGate.tsx`、`web/src/pages/HomePage.tsx`；`server/src/buzzing/buzzing-service.ts`（`submit` 先確認是學生） | `server/tests/unit/teacher-auth/`、`server/tests/integration/teacher-auth-api.test.ts`、`realtime-auth.test.ts`、`web/tests/teacher-gate.test.tsx`、`e2e
-| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後） | | | | | |
+| R4 | 老師檢視作答狀況與結果 | 003（搶答中）；004（結束後） | 003 FR-019 | `server/src/buzzing/answer-views.ts`（`teacherAnswers`）、`web/src/pages/teacher/AnswerMatrix.tsx` | `server/tests/unit/buzzing/answer-views.test.ts` › 老師的「題 × 組」矩陣、`buzzing-submit.test.ts` › 老師矩陣、`web/tests/answer-matrix.test.tsx`、`e2e/buzzing.spec.ts` | `003-buzzing.md` #8～10 |  |
```

### 執行指令：Normalize empty cells and verify NOT_STUDENT location　2026-10-23 08:02:14

```bash
git show HEAD:docs/traceability.md | grep -c "|  |"; sed -i 's/|  |/| |/g' docs/traceability.md && grep -c "|  |" docs/traceability.md; grep -n "NOT_STUDENT\|notStudent" server/src/buzzing/*.ts | head -5; grep -n "trailing\|  |" docs/traceability.md | head -2
```

結果：
```
0
0
server/src/buzzing/buzzing-handlers.ts:24:          throw new ApiError('NOT_STUDENT', BUZZING_MESSAGES.notStudent.message, { hint: BUZZING_MESSAGES.notStudent.hint });
server/src/buzzing/messages.ts:8:  notStudent: {
```

### 執行指令：Correct NOT_STUDENT code reference　2026-10-23 08:02:18

```bash
sed -i 's/`server\/src\/buzzing\/buzzing-service.ts`（`submit` 先確認是學生）/`server\/src\/buzzing\/buzzing-handlers.ts`（`student:submit` 先確認是學生）/' docs/traceability.md && grep -c "buzzing-handlers.ts\`（\`student:submit\` 先確認是學生）" docs/traceability.md && git diff --stat
```

結果：
```
1
 README.md            | 18 +++++++++++---
 docs/traceability.md | 32 ++++++++++++------------
 e2e/buzzing.spec.ts  | 70 ++++++++++++++++++++++++++++++++++++++++++++++++++--
 3 files changed, 99 insertions(+), 21 deletions(-)
```

### 執行指令：Scan secrets, logger calls, and PIN literals　2026-10-23 08:02:24

```bash
npm run -s check:secrets | tail -1 && echo "--- logger calls in buzzing/activities/realtime/storage:" && git grep -n "logger\.\(info\|warn\|error\|debug\)" -- server/src/buzzing server/src/activities server/src/realtime server/src/storage | cut -c1-220 && echo "--- PIN literals:" && git grep -nE "teacherPin\s*[:=]\s*['\"][0-9]" -- server web e2e | head; git grep -nE "TEACHER_PIN=[0-9]" -- . ':!*.md' | head
```

結果：
```
已檢查 420 個檔案，沒有發現機敏資料。
--- logger calls in buzzing/activities/realtime/storage:
server/src/activities/activity-service.ts:106:        this.#deps.logger.warn({ id: activity.id, code: activity.code }, '活動代碼和其他活動重複，已略過');
server/src/activities/activity-service.ts:112:    this.#deps.logger.info({ count: this.#states.size, skipped: skipped.length }, '已讀回活動');
server/src/activities/activity-service.ts:154:      this.#deps.logger.info({ id, code, groupCount: activity.groups.length }, '已建立活動');
server/src/activities/activity-service.ts:223:    this.#deps.logger.info({ id: activityId, from: outcome.result.from, to, revision: outcome.state.activity.revision }, '活動階段已切換');
server/src/activities/activity-service.ts:266:      this.#deps.logger.warn({ activityId, questionSetId }, '題目集的原始 .xlsx 不存在，活動不保存原始檔副本');
server/src/activities/json-file-activity-repository.ts:39:      if (!known.has(file.slice(0, -EVENTS_SUFFIX.length))) this.logger.warn({ file }, '事件紀錄沒有對應的活動檔，已忽略');
server/src/activities/json-file-activity-repository.ts:86:      this.logger.warn({ file, line: result.line }, '活動的事件紀錄有無效的行，已略過這個活動');
server/src/activities/json-file-activity-repository.ts:92:      this.logger.warn({ file, events: result.values.length }, '活動的事件紀錄最後一行不完整，已截掉這一行');
server/src/activities/json-file-activity-repository.ts:96:      this.logger.warn({ file, problem }, '活動的事件紀錄不一致，已略過這個活動');
server/src/activities/json-file-activity-repository.ts:109:      this.logger.warn({ file, reason: error.reason }, '活動檔案格式
…（以下省略 897 字元）
```

### 執行指令：Inspect log payloads for answer content　2026-10-23 08:02:30

```bash
sed -n 44,56p server/src/buzzing/buzzing-service.ts && grep -n "function findEventProblem" -A25 server/src/activities/json-file-activity-repository.ts | grep -n "return" && grep -n "function parseOrFail" -A8 server/src/activities/activity-service.ts
```

結果：
```
async submit(member: StudentMember, request: SubmitAnswerRequest, receivedAt: Date): Promise<MyAnswer> {
    const { result, state } = await this.#deps.activities.transact(member.activityId, (current) => this.#decideSubmit(current, member, request, receivedAt));
    // log 只記錄活動、組別、題號、序號與結果，不記錄答案內容（憲章原則五）。
    this.#deps.logger.info(
      {
        activityId: member.activityId,
        groupId: member.groupId,
        questionNumber: request.questionNumber,
        seq: result.seq,
        outcome: result.kind === 'accepted' ? 'accepted' : result.rejection.reason,
        events: state.events.length,
      },
      '已處理提交',
5:125-    if (event.seq !== index + 1) return `第 ${index + 1} 筆的序號是 ${event.seq}，應該是 ${index + 1}`;
6:126-    if (!groupIds.has(event.groupId)) return `序號 ${event.seq} 的組別 ${event.groupId} 不在活動中`;
7:127-    if (submissionIds.has(event.submissionId)) return `序號 ${event.seq} 的提交編號重複`;
10:130-  return null;
289:function parseOrFail<T>(schema: z.ZodType<T>, value: unknown, what: string): T {
290-  const parsed = schema.safeParse(value);
291-  if (!parsed.success) throw new Error(`要保存的${what}不符合格式：${parsed.error.message}`);
292-  return parsed.data;
293-}
294-
295-/** 活動名稱去除前後空白後 1～100 字（FR-005）。 */
296-function checkActivityName(input: string): string {
297-  const parsed = ActivityNameSchema.safeParse(input);
```

### 執行指令：Run typecheck, full vitest, and build　2026-10-23 08:02:35

```bash
npm run -s typecheck 2>&1 | tail -3; echo "typecheck exit $?"; npx vitest run 2>&1 | grep -E "Test Files|Tests |FAIL" ; npm run -s build 2>&1 | tail -4
```

結果：
```
typecheck exit 0
 Test Files  87 passed (87)
      Tests  906 passed (906)
dist/assets/index-DPW69Z2i.css   18.63 kB │ gzip:   4.62 kB
dist/assets/index-DhsFvWsw.js   465.32 kB │ gzip: 142.77 kB

✓ built in 1.04s
```

### 執行指令：Run full e2e suite　2026-10-23 08:03:37

```bash
timeout 580 npx playwright test -c playwright.local.config.ts --reporter=line 2>&1 | grep -E "passed|failed|flaky|✘|Error" | head
```

結果：
```
12 passed (39.5s)
```

### 進度清單　2026-10-23 08:04:25

```
003 抢答作答：实作（PR #9）

✓ Phase 1–2 基础建设（T001–T021）
✓ US1 学生作答（T022–T041）
✓ US2 + US3 题目叙述与老师矩阵（T042–T053）
✓ US4 + US5 只看本组与依阶段收件（T054–T062）
✓ US6 事件纪录修复与重新启动后保留（T063–T066）
✓ 规模测试：10 组 50 个学生页面，最慢 62 毫秒（T067）
✓ e2e 完整流程，连跑 5 次通过（T068）
✓ README、追踪表、人工测试清单、机敏资料检查（T069–T072）
✱ 完整验证：906 个测试、12 个 e2e、build 都通过（T073）
○ 图表比对、AI 对话汇出（T074–T075）
○ 更新 PR #9 说明
```

結果：
```
Status updated.
```

### 執行指令：Mark polish tasks, commit, and push　2026-10-23 08:04:30

```bash
for t in 067 068 069 070 071 072; do sed -i "s/^- \[ \] T$t /- [X] T$t /" specs/003-buzzing/tasks.md; done && git add -A && git status --short && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
test(003): 規模測試、端對端完整流程與文件（T067–T072）

- buzzing-scale：10 組各 5 個學生連線加兩個老師連線，兩輪同時送出，
  每筆被接受的提交都在 1 秒內出現在老師與同組的快照（SC-003）
- e2e/buzzing.spec.ts 補上老師矩陣、同組兩頁同時送出、題目敘述開關、
  結束後鎖住；同時送出改由瀏覽器在同一個時間點按下，避免按鈕換掉後等待逾時
- README 說明 DATA_DIR 的事件紀錄（只增不改、不要手動修改）
- 追溯表填入 003 的 spec 條目、程式、測試與人工測試項目
- 新增 docs/manual-tests/003-buzzing.md（20 個項目，結果欄留給組員）

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 003-buzzing 2>&1 | grep -v "moved\|new location\|software_engineering_NCU" ; git log --oneline -1
```

結果：
```
M  README.md
A  docs/manual-tests/003-buzzing.md
M  docs/traceability.md
M  e2e/buzzing.spec.ts
A  server/tests/integration/buzzing-scale.test.ts
M  specs/003-buzzing/tasks.md
ab10c02 test(003): 規模測試、端對端完整流程與文件（T067–T072）
```

### 執行指令：List diagrams and read 002 verification example　2026-10-23 08:04:36

```bash
ls diagrams/ && ls specs/002-activity-session/ && sed -n 1,60p specs/002-activity-session/diagram-verification.md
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
# 002 活動與即時同步：圖表一致性驗證

> 依憲章原則十與 tasks.md T089，在 implement Phase 1～8 完成後（2026-10-23，commit `5c22fbe` 之後）逐一比對
> `diagrams/002-session-component.puml`、`002-session-class.puml`、`002-session-sequence.puml` 與目前的程式碼。
> 合理的設計變更先改 `.puml` 再以 `java -jar plantuml.jar -charset UTF-8 "./diagrams/*.puml"` 重新產生 PNG；不合理的差異改程式。
> 圖與程式的對照表見 [plan.md「圖與程式的對照」](./plan.md)。

## 比對方法

| 圖 | 比對項目 |
|---|---|
| 組件圖 | 每個組件都找得到對應的模組；相依方向與 import 方向一致；畫面只經由老師 API、學生 API 與即時通道存取伺服器 |
| 類別圖 | 每個類別都有對應的型別或模組；屬性在 `shared/src/activity.ts`、`shared/src/realtime.ts` 的 schema 中存在；關係與欄位一致 |
| 時序圖 | 依 `teacher-auth-middleware.ts`、`activity-routes.ts`、`activity-channel.ts`、`activity-service.ts`、`broadcaster.ts` 與畫面的呼叫順序逐步對照 |

另外以指令確認學生與大螢幕收到的內容只有公開資訊（憲章原則三、FR-027、FR-028）：`realtime-filtering.test.ts`
以 strict schema 解析 4 組各 2 個學生連線收到的全部事件與回覆，其他組別的 `myGroup` 與題目敘述都出現 0 次；
`snapshots.test.ts` 確認大螢幕版只有 8 個公開欄位。

## 差異清單與處理方式

| # | 圖 | 差異 | 判斷 | 處理 |
|---|---|---|---|---|
| 1 | 時序圖 |
…（以下省略 3345 字元）
```

### 執行指令：Read 003 component and class diagrams　2026-10-23 08:04:38

```bash
cat diagrams/003-buzz-component.puml diagrams/003-buzz-class.puml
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
  [提交驗證\n（階段、題號、本組已送出、題組完整、空白、200 字）] as Validator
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
Channel --> Pipeline : 提交（只接受學生連線）
Pipeline --> ActivityService : 在該活動的佇列內處理\n（與階段切換共用）
Pipeline --> Validator
Validator --> Normalizer : 檢查前先正規化
Validator --> ActivityService : 是否「搶答中」
Pipeline --> Sequencer
Pipeline --> EventLog : 附加（接受或拒收）
EventLog --> ActivityRepo : 逐行附加並寫入磁碟\n（活動檔另存）
ActivityRepo --> LocalData
SpeedRule ..|> RankingRule
CapRule ..|> RankingRule
Judge --> EventLog : 讀取
J
…（以下省略 2645 字元）
```

### 執行指令：Read 003 sequence diagram and plan mapping　2026-10-23 08:04:40

```bash
cat diagrams/003-buzz-sequence.puml && grep -n "圖與程式的對照" -A30 specs/003-buzzing/plan.md | head -45
```

結果：
```
@startuml 003-buzz-sequence
skinparam defaultFontName "Microsoft JhengHei"
title 003 搶答作答與判定：時序圖

participant "第 1 組畫面\n（分頁 A）" as G1A
participant "第 1 組畫面\n（分頁 B）" as G1B
participant "第 2 組畫面" as G2
participant "即時通道" as Channel
participant "提交管線\n（活動的依序佇列內）" as Pipeline
participant "事件紀錄" as Log
participant "可見性過濾" as Visibility
participant "判定器\n（純速度規則）" as Judge
participant "老師畫面\n（作答矩陣）" as Teacher

== 兩組幾乎同時送出第 1 題 ==
G2 -> Channel : 送出第 1 題（提交編號）
G1A -> Channel : 送出第 1 題（提交編號）
Channel -> Pipeline : 第 2 組的提交（先到，先進入佇列）
Pipeline -> Pipeline : 提交編號沒出現過；給序號 41
Pipeline -> Pipeline : 判斷：搶答中、題號在本回合、本組未送出、\n題組都填了、不空白、200 字以內 → 接受
Pipeline -> Log : 附加 #41（第 2 組，接受），寫入磁碟
Pipeline -> Visibility : 廣播：老師與第 2 組
Visibility -> Judge : 計算第 1 題的順位
Judge -> Log : 讀取被接受的提交
Judge --> Visibility : 第 2 組順位 1，成功
par 1 秒內送達
  Visibility -> Teacher : 矩陣：第 1 題 × 第 2 組（已送出、順位 1、答案、成功）
  Visibility -> G2 : 本組第 1 題已送出（本組答案，不含序號與順位）
end
Pipeline --> G2 : 回覆：已送出
note over G1A, G1B
  第 1 組收不到任何訊息（R9）：
  不知道有人送出了
end note

Channel -> Pipeline : 第 1 組的提交（後到）
Pipeline -> Pipeline : 給序號 42 → 接受
Pipeline -> Log : 附加 #42（第 1 組，接受），寫入磁碟
Pipeline -> Visibility : 廣播：老師與第 1 組
Visibility -> Judge : 計算第 1 題的順位
Judge --> Visibility : 第 2 組順位 1（成功），第 1 組順位 2
par 1 秒內送達
  Visibility -> Teacher : 矩陣：第 1 題 × 第 1 組（已送出、順位 2、答案）
  Visibility -> G1A : 本組第 1 題已送出（本組答案，不含順位）
  Visibility -> G1B : 本組第 1 題已送出（本組答案，不含順位）
end
Pipeline --> G1A : 回覆：已送出

== 網路重送（同一個提交編號） ==
G1A -> Channel : 再次送出第 1 題（同一個提交編號）
Channel -> Pipeline
…（以下省略 3341 字元）
```

### 執行指令：Check for java, plantuml and CJK fonts　2026-10-23 08:05:09

```bash
which java plantuml 2>&1; find / -name "plantuml*.jar" -not -path "*/proc/*" 2>/dev/null | head -3; fc-list 2>/dev/null | grep -i -E "jhenghei|noto.*cjk|wqy|droid" | head -3
```

結果：
```
/usr/bin/java
/home/claude/software_engineering_ncu_project/plantuml.jar
/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc: WenQuanYi Zen Hei,文泉驛正黑,文泉驿正黑:style=Regular
/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc: WenQuanYi Zen Hei Sharp,文泉驛點陣正黑,文泉驿点阵正黑:style=Regular
/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc: WenQuanYi Zen Hei Mono,文泉驛等寬正黑,文泉驿等宽正黑:style=Regular
```

### 執行指令：Verify event schema, ranking types, transact order　2026-10-23 08:05:24

```bash
sed -n 1,80p shared/src/buzzing.ts | grep -nE "Schema = |z\.(enum|literal)|: z\." | head -30 && grep -n "interface QuestionRanking" -A8 server/src/buzzing/ranking/ranking-rule.ts && grep -n "async transact" -A30 server/src/activities/activity-service.ts | grep -nE "appendEvent|save|broadcast|return" 
```

結果：
```
11:export const SubmissionIdSchema = z.string().regex(/^[0-9a-f]{32}$/, '提交編號格式不正確');
18:const RawAnswerSchema = z.string().max(RAW_ANSWER_MAX_UTF16);
21:export const SubmittedAnswerSchema = z.strictObject({ raw: RawAnswerSchema, normalized: z.string() });
25:export const RejectReasonSchema = z.enum([
37:export const SubmissionOutcomeSchema = z.discriminatedUnion('kind', [
38:  z.strictObject({ kind: z.literal('accepted') }),
39:  z.strictObject({ kind: z.literal('rejected'), reason: RejectReasonSchema }),
44:export const SubmissionEventSchema = z.strictObject({
45:  kind: z.literal('submission'),
47:  seq: z.number().int().positive(),
49:  receivedAt: z.iso.datetime(),
55:  questionNumber: z.number().int().positive(),
56:  answers: z.array(SubmittedAnswerSchema).min(1).max(MAX_ANSWERS_PER_SUBMISSION),
62:export const ActivityEventSchema = z.discriminatedUnion('kind', [SubmissionEventSchema]);
68:export const SubmitAnswerRequestSchema = z.object({
69:  questionNumber: z.number().int().positive(),
70:  answers: z.array(RawAnswerSchema).min(1).max(MAX_ANSWERS_PER_SUBMISSION),
76:export const SetQuestionTextRequestSchema = z.object({ activityId: z.string().min(1).max(64), show: z.boolean() });
23:export interface QuestionRanking {
24-  questionNumber: number;
25-  /** 該題被接受的提交，依順位排序。 */
26-  entries: RankingEntry[];
27-  /** 成功組；沒有被接受的提交時為 `null`（FR-013）。 */
28-  winner: { groupId: string; seq: number } | null;
29-}
30-
31-/** 005 加入「均分上限」規則時把 `id` 改成 union，並可在 `QuestionRanking`
…（以下省略 14 字元）
```

### 執行指令：Read transact implementation and reject reasons　2026-10-23 08:05:26

```bash
grep -n "transact" server/src/activities/activity-service.ts | head -5 && awk '/async transact/,/^  }$/' server/src/activities/activity-service.ts | head -50 && sed -n 25,36p shared/src/buzzing.ts
```

結果：
```
52: * `transact` 的 `decide` 要做的改變（003 research R-01）。一次只會有 `activity` 或 `event` 其中一個：
83: * 修改一律「先保存再更新記憶體」，保存失敗時記憶體不變。003～006 透過 `transact()` 修改活動。
167:  transact<R>(activityId: string, decide: (state: ActivityState) => Decision<R>): Promise<TransactOutcome<R>> {
210:    const outcome = await this.transact(activityId, ({ activity: current }) => {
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
```

### 執行指令：Read transact body and broadcast call sites　2026-10-23 08:05:30

```bash
sed -n 160,205p server/src/activities/activity-service.ts && grep -n "broadcast" server/src/buzzing/buzzing-handlers.ts server/src/buzzing/buzzing-service.ts server/src/realtime/activity-channel.ts | head
```

結果：
```
/**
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
      const broadcast = change.broadcast === null ? null : this.#deps.broadcaster.broadcast(next, change.broadcast);
      return { result, state: next, broadcast };
    });
  }

  /** 驗證並保存一個改變，回傳新的狀態；不更新記憶體。 */
  async #apply(state: ActivityState, change: ActivityChange): Promise<ActivityState> {
    if (change.activity !== undefined && change.event !== undefined) {
      throw new Error('一次只能保存活動或附加事件其中一個');
    }
    if (change.activity !== undefined) {
      // 和建立時一樣先以 schema 驗證，不保存重新啟動後讀不回來的內容。
      const activity = parseOrFail(ActivitySchema, change.activity, '活動');
      await this.#deps.repository.save(activity);
      return { acti
…（以下省略 1155 字元）
```

### 執行指令：Update 003 diagrams and regenerate PNGs　2026-10-23 08:05:52

```bash
python3 - <<'EOF'
import re
p='diagrams/003-buzz-component.puml'
s=open(p,encoding='utf-8').read()
reps=[
("[提交驗證\\n（階段、題號、本組已送出、題組完整、空白、200 字）] as Validator",
 "[提交驗證\\n（階段、題號、本組已送出、答案數量、題組完整、空白、200 字）] as Validator"),
("TextToggle --> Channel : 切換顯示設定\n",
 "TextToggle --> Channel : 切換顯示設定\nChannel --> ActivityService : 切換題目敘述（只接受老師連線；\\n保存切換紀錄後廣播給所有人）\n"),
("""note bottom of LocalData
  伺服器重新啟動後，事件紀錄與活動一起恢復，
  判定結果不變（D12）。
end note""","""note bottom of LocalData
  伺服器重新啟動後，事件紀錄與活動一起恢復，
  判定結果不變（D12）。
  最後一行寫到一半（寫入時當機）時截掉這一行；
  中間有無效的行時略過該活動並列出檔名。
end note"""),
]
for a,b in reps:
    assert s.count(a)==1,a
    s=s.replace(a,b)
open(p,'w',encoding='utf-8').write(s)

p='diagrams/003-buzz-class.puml'
s=open(p,encoding='utf-8').read()
reps=[
("""class "小題答案\\nSubAnswer" as SubAnswer {
  小題標籤
  原始答案
  正規化後的答案
}""","""class "小題答案\\nSubAnswer" as SubAnswer {
  原始答案
  正規化後的答案
  （依順序對應回合題目的小題標籤）
}"""),
("""enum "提交結果\\nSubmissionOutcome" as Outcome {
  接受
  拒收：搶答還沒開始
  拒收：搶答已結束
  拒收：本組已送出
  拒收：答案空白
  拒收：超過 200 字
  拒收：題組沒有填完
  拒收：答案數量和小題數不同
  拒收：題號不在本回合
}""","""enum "提交結果\\nSubmissionOutcome" as Outcome {
  接受
  拒收：搶答還沒開始
  拒收：搶答已結束
  拒收：題號不在本回合
  拒收：本組已送出
  拒收：答案數量和小題數不同
  拒收：答案空白
  拒收：題組沒有填完
  拒收：超過 200 字
  （拒收原因依檢查順序排列，只記錄第一個）
}"""),
]
for a,b in reps:
    assert s.count(a)==1,a
    s=s.replace(a,b)
open(p,'w',encoding='utf-8').write(s)
EOF
java -jar plantuml.jar -charset UTF-8 diagrams/003-buzz-component.puml diagrams/003-buzz-class.puml 2>&1 | tail -3; git status --short diagrams
```

結果：
```
Picked up JAVA_TOOL_OPTIONS: （雲端環境的 Java 代理設定，已省略）
 M diagrams/003-buzz-class.png
 M diagrams/003-buzz-class.puml
 M diagrams/003-buzz-component.png
 M diagrams/003-buzz-component.puml
```

### 工具：Read　2026-10-23 08:06:00

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/003-buzz-component.png"
}
```

### 工具：Read　2026-10-23 08:06:01

```json
{
 "file_path": "/home/claude/software_engineering_ncu_project/diagrams/003-buzz-class.png"
}
```

### Write：`/home/claude/software_engineering_ncu_project/specs/003-buzzing/diagram-verification.md`　2026-10-23 08:06:31

結果：
```
File created successfully at: /home/claude/software_engineering_ncu_project/specs/003-buzzing/diagram-verification.md (file state is current in your context — no need to Read it back)
```

### 執行指令：Verify facts cited in verification doc　2026-10-23 08:06:36

```bash
sed -n 44,60p shared/src/buzzing.ts | grep -oE "^\s+[a-zA-Z]+:" | tr -d ' \n'; echo; grep -n "編號重複\|submissionIdConflict" server/tests/unit/buzzing/buzzing-service.test.ts server/src/buzzing/messages.ts | head -3; grep -n "rank(" server/src/buzzing/ranking/ranking-rule.ts
```

結果：
```
kind:seq:receivedAt:submissionId:groupId:participantId:questionNumber:answers:outcome:
server/src/buzzing/messages.ts:50:  submissionIdConflict: {
server/src/buzzing/messages.ts:51:    message: '這次送出的編號重複。',
34:  rank(input: RankingInput): QuestionRanking[];
```

### 執行指令：Find test covering submission id conflict　2026-10-23 08:06:38

```bash
grep -rn "VALIDATION_ERROR\|submissionIdConflict\|其他組" server/tests/unit/buzzing/buzzing-service.test.ts server/tests/unit/activities/activity-service-transact.test.ts server/tests/integration/buzzing-*.ts | head -5
```

結果：
```
server/tests/unit/buzzing/buzzing-service.test.ts:168:    it('別組送來同一個提交編號：回覆 VALIDATION_ERROR，不回覆別組的答案、不寫紀錄', async () => {
server/tests/unit/buzzing/buzzing-service.test.ts:173:      expect(error.code).toBe('VALIDATION_ERROR');
server/tests/integration/buzzing-submit.test.ts:80:  it('老師、大螢幕與還沒加入的連線送出回覆 NOT_STUDENT；內容不符合 schema 回覆 VALIDATION_ERROR；兩種都不寫進事件檔', async () => {
server/tests/integration/buzzing-submit.test.ts:100:      expect(await a.emit('student:submit', payload)).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } });
server/tests/integration/buzzing-visibility.test.ts:11: * 全部事件與回覆，期間讓其他組送出多筆答案。
```

### 執行指令：Commit diagram verification and push　2026-10-23 08:06:45

```bash
sed -i "s/^- \[ \] T074 /- [X] T074 /" specs/003-buzzing/tasks.md && git add -A && git status --short && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -F - <<'EOF'
docs(003): 圖表一致性驗證（T074）

- 比對組件圖、類別圖、時序圖與程式，11 項差異：5 項是合理的設計細化，
  先改 .puml 再重新產生 PNG；6 項是圖的抽象層級，記錄不改圖；沒有要改程式的差異
- 組件圖：題目敘述開關經由活動服務的佇列保存後廣播、提交驗證加上答案數量、
  事件紀錄的修復方式
- 類別圖：小題答案不保存標籤、拒收原因依檢查順序排列

Co-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_0184oR6sznGuYidFaG2DvXZe
EOF
git push -q origin 003-buzzing 2>&1 | grep -v "moved\|new location\|software_engineering_NCU"; git log --oneline -1
```

結果：
```
M  diagrams/003-buzz-class.png
M  diagrams/003-buzz-class.puml
M  diagrams/003-buzz-component.png
M  diagrams/003-buzz-component.puml
A  specs/003-buzzing/diagram-verification.md
M  specs/003-buzzing/tasks.md
6deff38 docs(003): 圖表一致性驗證（T074）
```

### 進度清單　2026-10-23 08:06:54

```
003 抢答作答：实作（PR #9）

✓ Phase 1–2 基础建设（T001–T021）
✓ US1 学生作答（T022–T041）
✓ US2 + US3 题目叙述与老师矩阵（T042–T053）
✓ US4 + US5 只看本组与依阶段收件（T054–T062）
✓ US6 事件纪录修复与重新启动后保留（T063–T066）
✓ 规模测试：10 组 50 个学生页面，最慢 62 毫秒（T067）
✓ e2e 完整流程，连跑 5 次通过（T068）
✓ README、追踪表、人工测试清单、机敏资料检查（T069–T072）
✓ 完整验证：906 个测试、12 个 e2e、build 都通过（T073）
✓ 图表比对：11 项差异，改 2 张图，不需改程序（T074）
✱ AI 对话汇出到 docs/ai-logs/003/（T075）
○ 更新 PR #9 说明
```

結果：
```
Status updated.
```

### 執行指令：Inspect AI log folders and export tools　2026-10-23 08:06:56

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; cd /home/claude/software_engineering_ncu_project && ls docs/ai-logs/003/ docs/ai-logs/002/ 2>&1; ls $SP/tools; sed -n 1,40p $SP/postproc.py
```

結果：
```
docs/ai-logs/002/:
2026-10-22-claude-checklist-tasks-analyze.md
2026-10-22-claude-clarify.md
2026-10-22-claude-implement-phase1-2.md
2026-10-22-claude-plan.md
2026-10-22-claude-specify.md
2026-10-23-claude-converge.md
2026-10-23-claude-implement-phase3-4.md
2026-10-23-claude-implement-phase5-7.md
2026-10-23-claude-implement-phase8.md

docs/ai-logs/003/:
2026-10-22-claude-clarify.md
2026-10-22-claude-specify.md
2026-10-23-claude-checklist-tasks-analyze.md
2026-10-23-claude-plan.md
export_log.py
export_range.py
import sys, re, pathlib
p = pathlib.Path(sys.argv[1]); note = sys.argv[2]
s = p.read_text(encoding='utf-8')
s = re.sub(r'^Picked up JAVA_TOOL_OPTIONS:.*$', 'Picked up JAVA_TOOL_OPTIONS: （雲端環境的 Java 代理設定，已省略）', s, flags=re.M)
s = s.replace('「（PEM 格式私鑰的開頭標記，為避免誤觸機敏資料掃描而改寫）」', '「（PEM 格式私鑰的開頭標記，為避免誤觸機敏資料掃描而改寫）」')
lines = s.split('\n')
idx = next(i for i,l in enumerate(lines) if l.startswith('> 本檔由'))
lines[idx+1:idx+1] = ['>', '> 說明：' + note]
p.write_text('\n'.join(lines), encoding='utf-8')
```

### 執行指令：Read export script and locate implement start marker　2026-10-23 08:07:00

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; J=/root/.claude/projects/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214.jsonl; sed -n 1,30p $SP/tools/export_range.py; wc -l $J; grep -n "MARK-003-IMPL-START" $J | cut -c1-80 | head
```

結果：
```
import json, re, sys
src, dst, start, end, title = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
rows = [json.loads(l) for l in open(src, encoding='utf-8')]
def trunc(s, n=1500):
    s = s.strip()
    return s if len(s) <= n else s[:n] + f'\n…（以下省略 {len(s)-n} 字元）'
def fence(s, lang=''):
    s = s.replace(''''', "'''")
    return f''''{lang}\n{s}\n''''
out = [f'# {title}', '',
       '> 本檔由 Claude Code 雲端工作階段（claude.ai/code）的對話紀錄轉出，只保留使用者訊息、Claude 的回覆、工具呼叫與結果（過長的輸出已截斷）；不含模型內部思考與系統提示。', '']
SEEN = set()
def relay_parts(txt, ts):
    out = []
    key = txt.strip()
    if key in SEEN:
        return out
    SEEN.add(key)
    for m in re.finditer(r'<message [^>]*author="([^"]+)"[^>]*>(.*?)</message>', txt, re.S):
        out += [f'## 使用者（{m.group(1)}）　{ts}', '', m.group(2).strip(), '']
    for m in re.finditer(r'<cited [^>]*name="([^"]+)"[^>]*>(.*?)</cited>', txt, re.S):
        out += [f'## 使用者（{m.group(1)}，經其他討論串轉達）　{ts}', '', m.group(2).strip(), '']
    for m in re.finditer(r'<note>(.*?)</note>', txt, re.S):
        out += [f'### 其他 Claude 工作階段的附註　{ts}', '', trunc(m.group(1), 1500), '']
    return out
for r in rows[start:end]:
    t = r.get('type'); ts = (r.get('timestamp') or '')[:19].replace('T', ' ')
    if r.get('isCompactSummary'):
        out += [f'> （{ts}：對話過長，之前的內容由系統自動摘要後接續，摘要不列出。）', '']
        continue
12092 /root/.claude/projects/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214.jsonl
10362:{"parentUuid":"
…（以下省略 302 字元）
```

### 執行指令：Inspect transcript rows before implement marker　2026-10-23 08:07:06

```bash
J=/root/.claude/projects/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214.jsonl; python3 -I - "$J" <<'EOF'
import json,sys
rows=[json.loads(l) for l in open(sys.argv[1],encoding='utf-8')]
for i in range(10340,10362):
    r=rows[i]; t=r.get('type'); m=r.get('message',{})
    c=m.get('content') if isinstance(m,dict) else None
    desc=''
    if isinstance(c,list):
        for x in c:
            if x.get('type')=='tool_use': desc+='TOOL '+x.get('name','')+' '+str(x.get('input',{}).get('description',''))[:60]
            elif x.get('type')=='text': desc+='TEXT '+x['text'][:60].replace('\n',' ')
            elif x.get('type')=='tool_result': desc+='RESULT'
    elif isinstance(c,str): desc='STR '+c[:60].replace('\n',' ')
    print(i,t,r.get('timestamp','')[:19],desc)
EOF
```

結果：
```
10340 queue-operation 2026-10-23T03:44:06 
10341 queue-operation 2026-10-23T03:44:06 
10342 attachment 2026-10-23T03:44:06 
10343 attachment 2026-10-23T03:44:10 
10344 assistant 2026-10-23T03:44:10 
10345 assistant 2026-10-23T03:44:12 TOOL mcp__hearthbot__update_progress_checklist 
10346 user 2026-10-23T03:44:12 RESULT
10347 assistant 2026-10-23T03:44:14 TOOL mcp__hearthbot__post_message 
10348 last-prompt  
10349 mode  
10350 atis-latch  
10351 pr-link 2026-10-23T03:44:14 
10352 user 2026-10-23T03:44:14 RESULT
10353 attachment 2026-10-23T03:44:14 
10354 assistant 2026-10-23T03:44:15 
10355 assistant 2026-10-23T03:44:16 TOOL Bash Read speckit-implement skill and hooks
10356 user 2026-10-23T03:44:19 RESULT
10357 attachment 2026-10-23T03:44:19 
10358 attachment 2026-10-23T03:44:22 
10359 assistant 2026-10-23T03:44:22 
10360 assistant 2026-10-23T03:44:22 
10361 assistant 2026-10-23T03:44:23 TOOL Bash MARK-003-IMPL-START check prerequisites and checklist status
```

### 執行指令：Find commit points in transcript for splitting　2026-10-23 08:07:15

```bash
J=/root/.claude/projects/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214.jsonl; python3 -I - "$J" <<'EOF'
import json,sys,re
rows=[json.loads(l) for l in open(sys.argv[1],encoding='utf-8')]
print(len(rows))
for i in range(10354,len(rows)):
    r=rows[i]; m=r.get('message',{})
    c=m.get('content') if isinstance(m,dict) else None
    if r.get('isCompactSummary'): print(i,'COMPACT',r.get('timestamp','')[:19])
    if isinstance(c,list):
        for x in c:
            if x.get('type')=='tool_use' and x.get('name')=='Bash':
                cmd=x['input'].get('command','')
                mm=re.search(r'commit -q -F -.*?\n(\S[^\n]*)',cmd,re.S)
                if 'commit -q' in cmd and mm: print(i,r.get('timestamp','')[:19],mm.group(1)[:70])
EOF
```

結果：
```
12100
10707 COMPACT 2026-10-23T07:16:00
10970 2026-10-23T07:20:47 feat(003): Phase 2 共用基礎（答案規則、事件紀錄、transact、依角色的版本號）
11201 2026-10-23T07:29:05 feat(003): US1 伺服器端（判斷提交、送出與題目敘述開關的即時事件）
11403 2026-10-23T07:36:46 feat(003): US1 學生作答卡片、送出與老師的題目敘述開關
11512 2026-10-23T07:45:47 feat(003): US2 判定先後、US3 老師的「題 × 組」矩陣
11579 2026-10-23T07:48:50 feat(003): US4 結束前學生看不到別組、US5 依階段收件
11626 COMPACT 2026-10-23T07:51:12
11727 2026-10-23T07:53:31 feat(003): US6 事件紀錄修復與重新啟動後保留（T063–T066）
11987 2026-10-23T08:04:30 test(003): 規模測試、端對端完整流程與文件（T067–T072）
12076 2026-10-23T08:06:45 docs(003): 圖表一致性驗證（T074）
12099 2026-10-23T08:07:15 EOF
```

### 執行指令：Find existing scan helpers in scratchpad　2026-10-23 08:07:28

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; ls $SP | grep -iE "scan|private|b64|check" ; ls $SP/tools
```

結果：
```
private-patterns.txt
export_log.py
export_range.py
```

### 執行指令：Export implement AI logs in four parts　2026-10-23 08:07:38

```bash
SP=/tmp/claude-0/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214/scratchpad; J=/root/.claude/projects/-home-claude-software-engineering-ncu-project/c0108b67-1d4e-5801-bc51-c86f3f080214.jsonl; D=/home/claude/software_engineering_ncu_project/docs/ai-logs/003; cd /home/claude/software_engineering_ncu_project
python3 -I $SP/tools/export_range.py $J $D/2026-10-23-claude-implement-phase1-2.md 10354 10972 "003 搶答作答與判定：/speckit-implement Phase 1～2（設定與共用基礎）" && python3 -I $SP/postproc.py $D/2026-10-23-claude-implement-phase1-2.md "tasks.md T001～T021：答案規則、事件紀錄檔、ActivityService.transact、依角色的版本號與測試工具。中途對話過長由系統自動摘要後接續。"
python3 -I $SP/tools/export_range.py $J $D/2026-10-23-claude-implement-phase3.md 10972 11405 "003 搶答作答與判定：/speckit-implement Phase 3（US1 學生作答）" && python3 -I $SP/postproc.py $D/2026-10-23-claude-implement-phase3.md "tasks.md T022～T041：伺服器判斷提交、送出與題目敘述開關的即時事件，學生作答卡片與老師開關。"
python3 -I $SP/tools/export_range.py $J $D/2026-10-23-claude-implement-phase4-7.md 11405 11581 "003 搶答作答與判定：/speckit-implement Phase 4～7（US2～US5）" && python3 -I $SP/postproc.py $D/2026-10-23-claude-implement-phase4-7.md "tasks.md T042～T062：判定先後、老師矩陣、結束前看不到別組、依階段收件。"
python3 -I $SP/tools/export_range.py $J $D/2026-10-23-claude-implement-phase8-9.md 11581 100000 "003 搶答作答與判定：/speckit-implement Phase 8～9（US6 與收尾）" && python3 -I $SP/postproc.py $D/2026-10-23-claude-implement-phase8-9.md "tasks.md T063～T075：事件紀錄修復、重新啟動後保留、規模測試、端對端測試、文件、追溯表、人工測試清單與圖表一致性驗證。中途對話過長由系統自動摘要後接續。"
wc -c $D/2026-10-23-claude-implement-*.md
```

