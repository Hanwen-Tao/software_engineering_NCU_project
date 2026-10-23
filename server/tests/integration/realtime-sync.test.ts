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
});
