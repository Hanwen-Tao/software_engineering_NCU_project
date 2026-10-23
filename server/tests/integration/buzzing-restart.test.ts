import { StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

type Ack = { ok: true; [key: string]: unknown } | { ok: false; error: { code: string; details?: Record<string, unknown> } };
type Line = { seq: number; groupId: string; questionNumber: number; answers: { raw: string; normalized: string }[]; outcome: { kind: string; reason?: string } };

/** 每次連線成功（包含重新連線）都送出同一個加入事件，記錄每次的回覆（和學生頁的 useActivityChannel 一樣）。 */
function rejoining(client: RecordedClient, event: string, payload: unknown): Ack[] {
  const acks: Ack[] = [];
  client.socket.on('connect', () => {
    void client.emit(event, payload).then((ack) => acks.push(ack as Ack));
  });
  return acks;
}

/** 重新啟動後提交、序號與判定結果都不變（003 US6、SC-007、FR-017）。 */
describe('事件紀錄與重新啟動後保留（tasks T064）', () => {
  let harness: RealtimeHarness;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  // 重新啟動與自動重新連線最多等 10 秒，測試本身的逾時要比它長。
  it('重新啟動前後：事件、序號、老師矩陣相同；已送出的組不能再送；序號接著編；重送回覆相同', { timeout: 30_000 }, async () => {
    const { id: activityId, code } = await harness.createActivity({ phase: 'running' });
    const student = harness.connect();
    const studentAcks = rejoining(student, 'student:join', { code, groupId: 'g1', participantId: 'ab'.repeat(16) });
    await harness.waitFor(() => studentAcks.length === 1);
    const g2 = await harness.joinStudent(code, 'g2');
    const g3 = await harness.joinStudent(code, 'g3');

    // 5 筆被接受、1 筆被拒收。
    const retryId = 'feed'.padEnd(32, '0');
    const firstReply = await harness.submit(student, 3, [' 0 '], retryId);
    await harness.submit(g2, 3, ['1']);
    await harness.submit(g3, 1, ['CPU', '作業系統']);
    await harness.submit(g2, 1, [' GPU', 'OS ']);
    expect(await harness.submit(g3, 3, ['  '])).toMatchObject({ ok: false, error: { code: 'ANSWER_EMPTY' } });
    await harness.submit(student, 2, ['演算法', '堆疊']);

    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    const beforeAck = (await teacher.emit('teacher:watch', { activityId })) as { snapshot: unknown };
    const before = TeacherSnapshotSchema.parse(beforeAck.snapshot);
    const linesBefore = (await harness.eventLines(activityId)) as Line[];
    expect(linesBefore.map((line) => line.seq)).toEqual([1, 2, 3, 4, 5, 6]);

    await harness.restart();
    expect(harness.loadReport).toEqual({ loaded: 1, skippedFiles: [] });
    await harness.waitFor(() => studentAcks.length === 2, 10_000);

    // 事件與老師矩陣（成功組與順位）完全相同。
    expect(await harness.eventLines(activityId)).toEqual(linesBefore);
    const fresh = harness.connectTeacher();
    await harness.connected(fresh);
    const after = TeacherSnapshotSchema.parse(((await fresh.emit('teacher:watch', { activityId })) as { snapshot: unknown }).snapshot);
    expect(after.answers).toEqual(before.answers);
    expect(after.revision).toBe(before.revision);
    expect(after.answers.map((row) => row.winnerGroupId)).toEqual(['g3', 'g1', 'g1', null]);

    // 仍開著的學生連線自動重新加入後，myAnswers 含本組已送出的題目。
    const rejoined = studentAcks[1]!;
    expect(rejoined.ok).toBe(true);
    if (rejoined.ok) {
      const snapshot = StudentSnapshotSchema.parse(rejoined.snapshot);
      expect(snapshot.myAnswers.map((answer) => [answer.questionNumber, answer.answers])).toEqual([
        [2, ['演算法', '堆疊']],
        [3, ['0']],
      ]);
    }

    // 已送出的組再送同一題 → ALREADY_SUBMITTED（序號 7）；重新啟動前的提交編號再送一次，回覆與第一次相同。
    expect(await harness.submit(student, 3, ['9'])).toMatchObject({ ok: false, error: { code: 'ALREADY_SUBMITTED', details: { answer: { answers: ['0'] } } } });
    expect(await harness.submit(student, 3, [' 0 '], retryId)).toEqual(firstReply);
    const linesAfter = (await harness.eventLines(activityId)) as Line[];
    expect(linesAfter.map((line) => line.seq)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(linesAfter[6]).toMatchObject({ groupId: 'g1', outcome: { kind: 'rejected', reason: 'ALREADY_SUBMITTED' } });

    // 事件檔每一行都有原文與正規化後的答案，被拒收的那一行記錄原因（US6 情境 1）。
    expect(linesBefore[0]?.answers).toEqual([{ raw: ' 0 ', normalized: '0' }]);
    expect(linesBefore[3]?.answers).toEqual([
      { raw: ' GPU', normalized: 'GPU' },
      { raw: 'OS ', normalized: 'OS' },
    ]);
    expect(linesBefore[4]?.outcome).toEqual({ kind: 'rejected', reason: 'ANSWER_EMPTY' });
  });
});
