import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { T2_QUESTION_SET_ID } from '../helpers/fake-question-set-repository';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

/** SC-002：10 組、共 50 個學生頁面，加上老師與大螢幕時，切換後全部頁面仍在 1 秒內更新。 */
const GROUP_COUNT = 10;
const STUDENTS_PER_GROUP = 5;
const SYNC_LIMIT_MS = 1_000;

describe('規模（002 SC-002）', () => {
  let harness: RealtimeHarness;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  it('10 組各 5 個學生、老師與大螢幕共 52 個連線：開始與結束時全部在 1 秒內收到新的快照', async () => {
    const groups = Array.from({ length: GROUP_COUNT }, (_, index) => `第 ${index + 1} 組`);
    const { id: activityId, code } = await harness.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups });

    let sequence = 0;
    const students = await Promise.all(
      Array.from({ length: GROUP_COUNT * STUDENTS_PER_GROUP }, async (_, index) => {
        const client = harness.connect();
        await harness.connected(client);
        const participantId = (++sequence).toString(16).padStart(32, '0');
        const ack = await client.emit('student:join', { code, groupId: `g${(index % GROUP_COUNT) + 1}`, participantId });
        expect(ack).toMatchObject({ ok: true });
        return client;
      }),
    );
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    const screen = harness.connect();
    await harness.connected(screen);
    await screen.emit('screen:watch', { code });
    expect(harness.io.sockets.sockets.size).toBe(52);
    await harness.waitFor(() => (teacher.received('teacher:presence').at(-1) as { online: Record<string, number> } | undefined)?.online.g10 === STUDENTS_PER_GROUP);

    const phaseOf = (client: RecordedClient, event: string) => (client.received(event).at(-1) as { phase?: string } | undefined)?.phase;
    for (const to of ['running', 'ended'] as const) {
      const startedAt = performance.now();
      expect(await teacher.emit('teacher:change-phase', { activityId, to })).toMatchObject({ ok: true });
      await harness.waitFor(
        () => phaseOf(teacher, 'teacher:snapshot') === to && phaseOf(screen, 'screen:snapshot') === to && students.every((client) => phaseOf(client, 'student:snapshot') === to),
        SYNC_LIMIT_MS * 3,
      );
      expect(performance.now() - startedAt).toBeLessThan(SYNC_LIMIT_MS);
    }
  });
});
