import { ScreenSnapshotSchema, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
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
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    return teacher;
  }

  /** 老師最後收到的線上人數。 */
  const lastPresence = (teacher: RecordedClient) => (teacher.received('teacher:presence').at(-1) as { online: Record<string, number> } | undefined)?.online;

  describe('學生加入（User Story 2）', () => {
    it('student:join 成功：回覆活動編號、組別與學生版快照，myGroup 是自己的組別', async () => {
      const { ack } = await student('g2', ` ${code.toLowerCase()} `);
      expect(ack.ok).toBe(true);
      if (!ack.ok) return;
      expect(ack.activityId).toBe(activityId);
      expect(ack.group).toEqual({ id: 'g2', name: '第 2 組' });
      const snapshot = StudentSnapshotSchema.parse(ack.snapshot);
      expect(snapshot.myGroup).toEqual({ id: 'g2', name: '第 2 組' });
      expect(snapshot.phase).toBe('preparing');
    });

    it('代碼不存在 → ACTIVITY_CODE_NOT_FOUND；組別不存在 → GROUP_NOT_FOUND', async () => {
      expect((await student('g1', 'ZZZZZZ')).ack).toMatchObject({ ok: false, error: { code: 'ACTIVITY_CODE_NOT_FOUND', message: '找不到這個活動代碼。' } });
      expect((await student('g9')).ack).toMatchObject({ ok: false, error: { code: 'GROUP_NOT_FOUND' } });
    });

    it('participantId 格式錯誤 → VALIDATION_ERROR', async () => {
      const client = harness.connect();
      await harness.connected(client);
      for (const bad of ['short', 'G'.repeat(32), '0'.repeat(33)]) {
        expect(await client.emit('student:join', { code, groupId: 'g1', participantId: bad })).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } });
      }
    });

    it('線上人數：兩個連線加入第 1 組、一個加入第 2 組時，老師收到 { g1: 2, g2: 1 }', async () => {
      const teacher = await watchingTeacher();
      await harness.waitFor(() => teacher.received('teacher:presence').length === 1);
      expect(lastPresence(teacher)).toEqual({ g1: 0, g2: 0, g3: 0, g4: 0 });

      await student('g1');
      await student('g1');
      await student('g2');
      await harness.waitFor(() => lastPresence(teacher)?.g2 === 1);
      expect(lastPresence(teacher)).toEqual({ g1: 2, g2: 1, g3: 0, g4: 0 });
    });

    it('student:leave 與斷線後人數減少', async () => {
      const teacher = await watchingTeacher();
      const first = await student('g1');
      const second = await student('g1');
      await harness.waitFor(() => lastPresence(teacher)?.g1 === 2);

      expect(await first.client.emit('student:leave', {})).toEqual({ ok: true });
      await harness.waitFor(() => lastPresence(teacher)?.g1 === 1);

      second.client.close();
      await harness.waitFor(() => lastPresence(teacher)?.g1 === 0);
      expect(lastPresence(teacher)).toEqual({ g1: 0, g2: 0, g3: 0, g4: 0 });
    });

    it('同一條連線改加入另一組：先離開原本的房間，人數正確', async () => {
      const teacher = await watchingTeacher();
      const { client } = await student('g1');
      await harness.waitFor(() => lastPresence(teacher)?.g1 === 1);
      await client.emit('student:join', { code, groupId: 'g3', participantId: participantId() });
      await harness.waitFor(() => lastPresence(teacher)?.g3 === 1);
      expect(lastPresence(teacher)).toEqual({ g1: 0, g2: 0, g3: 1, g4: 0 });

      const studentRooms = [...harness.io.sockets.sockets.values()]
        .filter((socket) => socket.data.membership?.role === 'student')
        .map((socket) => [...socket.rooms].filter((room) => room.startsWith('a:')));
      expect(studentRooms).toEqual([[`a:${activityId}:g:g3`]]);
    });

    it('老師連線送出的 teacher:watch 成功後，回覆之後收到一次 teacher:presence', async () => {
      await student('g4');
      const teacher = await watchingTeacher();
      await harness.waitFor(() => teacher.received('teacher:presence').length === 1);
      expect(lastPresence(teacher)).toEqual({ g1: 0, g2: 0, g3: 0, g4: 1 });
      expect(teacher.events.map((event) => event.event)).toEqual(['teacher:presence']);
    });

    it('學生加入不會讓其他學生收到任何事件', async () => {
      const first = await student('g1');
      await student('g2');
      await student('g1');
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(first.client.events).toEqual([]);
    });
  });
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
      if (!ended.ack.ok) return;
      expect(room.teachers[0]!.received('teacher:snapshot').at(-1)).toEqual(ended.ack.snapshot);
    });

    it('SC-001：連續 3 個活動、每個活動開始與結束兩次切換，所有連線每次都在 1 秒內收到；其他活動的連線收不到', async () => {
      const rooms: Awaited<ReturnType<typeof classroom>>[] = [];
      const elapsed: number[] = [];
      for (let index = 0; index < 3; index += 1) {
        if (index > 0) {
          const created = await harness.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups: ['第 1 組', '第 2 組'] });
          activityId = created.id;
          code = created.code;
        }
        const room = await classroom();
        rooms.push(room);
        for (const to of ['running', 'ended'] as const) {
          const result = await changeAndMeasure(room.teachers[0]!, to, room);
          expect(result.ack).toMatchObject({ ok: true, snapshot: { phase: to } });
          elapsed.push(result.elapsed);
        }
      }

      expect(elapsed).toHaveLength(6);
      for (const ms of elapsed) expect(ms).toBeLessThan(SYNC_LIMIT_MS);
      for (const room of rooms) {
        for (const client of room.students) expect(client.received('student:snapshot').map((payload) => (payload as { phase: string }).phase)).toEqual(['running', 'ended']);
        expect(room.screen.received('screen:snapshot')).toHaveLength(2);
      }
    });

    it('學生與大螢幕收到的題號列表為 T2 的第 1～4 題，題組的小題數為 2', async () => {
      const room = await classroom();
      await changeAndMeasure(room.teachers[0]!, 'running', room);

      const expectedQuestions = [
        { number: 1, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] },
        { number: 2, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] },
        { number: 3, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] },
        { number: 4, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] },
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

    it('screen:watch：正確代碼（不分大小寫、前後空白）回覆大螢幕版快照並加入大螢幕房間；代碼不存在回覆 ACTIVITY_CODE_NOT_FOUND', async () => {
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
});
