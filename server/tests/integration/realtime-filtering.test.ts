import { StudentSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { T2_QUESTION_SET_ID, t2QuestionSet } from '../helpers/fake-question-set-repository';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

let sequence = 0;
const participantId = () => (++sequence).toString(16).padStart(32, '0');

/** 學生連線可能收到的回覆，全部以 strict schema 解析：多出任何欄位都會失敗。 */
const StudentAckSchema = z.union([
  z.strictObject({
    ok: z.literal(true),
    activityId: z.string(),
    group: z.strictObject({ id: z.string(), name: z.string() }),
    snapshot: StudentSnapshotSchema,
  }),
  z.strictObject({ ok: z.literal(true) }),
]);

const GROUPS = ['g1', 'g2', 'g3', 'g4'];

describe('學生只收到自己組別的資料（002 SC-005、FR-027）', () => {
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

  it('4 組各 2 個學生走完加入、開始、結束：所有內容通過 strict schema，沒有其他組別與題目敘述', async () => {
    const students: { groupId: string; client: RecordedClient }[] = [];
    for (const groupId of GROUPS) {
      for (let index = 0; index < 2; index += 1) {
        const client = harness.connect();
        await harness.connected(client);
        expect(await client.emit('student:join', { code, groupId, participantId: participantId() })).toMatchObject({ ok: true });
        students.push({ groupId, client });
      }
    }
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });

    for (const to of ['running', 'ended'] as const) {
      expect(await teacher.emit('teacher:change-phase', { activityId, to })).toMatchObject({ ok: true });
      await harness.waitFor(() => students.every(({ client }) => client.received('student:snapshot').some((payload) => (payload as { phase: string }).phase === to)));
    }
    await students[0]!.client.emit('student:leave', {});

    const descriptions = t2QuestionSet().questions.map((question) => question.description);
    expect(descriptions.every((description) => description.length > 0)).toBe(true);

    for (const { groupId, client } of students) {
      // 只會收到學生版快照：沒有老師版、大螢幕版與線上人數。
      expect(new Set(client.events.map((event) => event.event))).toEqual(new Set(['student:snapshot']));
      const snapshots = client.received('student:snapshot').map((payload) => StudentSnapshotSchema.parse(payload));
      const acks = client.acks.map((ack) => StudentAckSchema.parse(ack));
      expect(snapshots.map((snapshot) => snapshot.phase)).toEqual(['running', 'ended']);

      const myGroups = [...snapshots, ...acks.flatMap((ack) => ('snapshot' in ack ? [ack.snapshot] : []))].map((snapshot) => snapshot.myGroup.id);
      expect(myGroups.filter((id) => id !== groupId)).toHaveLength(0);
      expect(acks.flatMap((ack) => ('group' in ack ? [ack.group.id] : []))).toEqual([groupId]);

      const received = JSON.stringify([client.events, client.acks]);
      for (const description of descriptions) {
        expect(received.includes(description)).toBe(false);
      }
      expect(received.includes('"description"')).toBe(false);
      expect(received.includes('presence')).toBe(false);
      expect(received.includes('transitions')).toBe(false);
    }
  });
});
