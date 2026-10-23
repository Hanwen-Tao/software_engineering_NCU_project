import { StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

type Ack = { ok: true; answer: unknown } | { ok: false; error: { code: string; details?: Record<string, unknown> } };
type Line = { seq: number; groupId: string; questionNumber: number; outcome: { kind: string; reason?: string } };

/** 重複多次的測試在本機約 1～3 秒；GitHub Actions 的機器較慢，預設的 5 秒不夠。 */
const LOOP_TIMEOUT_MS = 30_000;

/**
 * 先後與同時送出（003 SC-001、SC-004、FR-010）。harness 使用假時鐘，`receivedAt` 都相同，
 * 所以一律以事件檔的序號（伺服器處理的順序）判斷先後。
 */
describe('判定先後（003 research R-03、tasks T044）', () => {
  let harness: RealtimeHarness;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  async function watchingTeacher(activityId: string): Promise<RecordedClient> {
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    return teacher;
  }

  it('兩組在同一個事件迴圈內送出同一題：重複 50 次，成功組都是事件檔中序號較小的那一組（SC-001）', { timeout: LOOP_TIMEOUT_MS }, async () => {
    const winners = new Set<string>();
    for (let round = 0; round < 50; round += 1) {
      const { id, code } = await harness.createActivity({ phase: 'running' });
      const g1 = await harness.joinStudent(code, 'g1');
      const g2 = await harness.joinStudent(code, 'g2');
      const teacher = await watchingTeacher(id);
      // 不等回覆，兩個連線在同一個事件迴圈內送出。
      const acks = (await Promise.all([harness.submit(g1, 1, ['CPU', 'OS']), harness.submit(g2, 1, ['CPU', '作業系統'])])) as Ack[];
      expect(acks.every((ack) => ack.ok)).toBe(true);

      const lines = (await harness.eventLines(id)) as Line[];
      expect(lines.map((line) => line.seq)).toEqual([1, 2]);
      const first = lines[0]!.groupId;
      await harness.waitFor(() => teacher.received('teacher:snapshot').length === 2);
      const matrix = TeacherSnapshotSchema.parse(teacher.received('teacher:snapshot').at(-1)).answers;
      expect(matrix[0]?.winnerGroupId).toBe(first);
      expect(matrix[0]?.entries.map((entry) => [entry.groupId, entry.seq, entry.position])).toEqual([
        [first, 1, 1],
        [lines[1]!.groupId, 2, 2],
      ]);
      winners.add(first);
      for (const client of [g1, g2, teacher]) client.close();
    }
    // 只記錄觀察到的結果；兩組都可能先到，成功組永遠跟著序號。
    expect(winners.size).toBeGreaterThanOrEqual(1);
  });

  it('同組兩個連線同時送出同一題的不同答案：重複 20 次，每次只接受一筆，另一筆是 ALREADY_SUBMITTED，兩頁最後的答案相同（SC-004）', { timeout: LOOP_TIMEOUT_MS }, async () => {
    for (let round = 0; round < 20; round += 1) {
      const { id, code } = await harness.createActivity({ phase: 'running' });
      const a = await harness.joinStudent(code, 'g1');
      const b = await harness.joinStudent(code, 'g1');
      const acks = (await Promise.all([harness.submit(a, 3, ['0']), harness.submit(b, 3, ['1'])])) as Ack[];

      const accepted = acks.filter((ack): ack is Extract<Ack, { ok: true }> => ack.ok);
      const rejected = acks.filter((ack): ack is Extract<Ack, { ok: false }> => !ack.ok);
      expect(accepted).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0]?.error.code).toBe('ALREADY_SUBMITTED');
      expect(rejected[0]?.error.details?.answer).toEqual(accepted[0]?.answer);

      const lines = (await harness.eventLines(id)) as Line[];
      expect(lines.map((line) => line.outcome)).toEqual([{ kind: 'accepted' }, { kind: 'rejected', reason: 'ALREADY_SUBMITTED' }]);
      for (const client of [a, b]) await harness.waitFor(() => client.received('student:snapshot').length === 1);
      const [mineA, mineB] = [a, b].map((client) => StudentSnapshotSchema.parse(client.received('student:snapshot').at(-1)).myAnswers);
      expect(mineA).toEqual(mineB);
      expect(mineA).toEqual([accepted[0]?.answer]);
      for (const client of [a, b]) client.close();
    }
  });

  it('同一個提交編號連續送出兩次（不等回覆）：兩個回覆相同，事件檔只有一行（FR-010）', async () => {
    const { id, code } = await harness.createActivity({ phase: 'running' });
    const a = await harness.joinStudent(code, 'g1');
    const submissionId = 'c0ffee'.padEnd(32, '0');
    const [first, second] = await Promise.all([harness.submit(a, 3, ['0'], submissionId), harness.submit(a, 3, ['0'], submissionId)]);
    expect(second).toEqual(first);
    expect(first).toMatchObject({ ok: true });
    expect(await harness.eventLines(id)).toHaveLength(1);
  });

  describe('結束的邊界（FR-005、US5 情境 3、SC-006、tasks T060）', () => {
    type PhaseAck = { ok: true; snapshot: unknown };

    /** 老師的「結束」與學生的送出在同一個事件迴圈內送出；`submitFirst` 決定誰先送。 */
    async function race(submitFirst: boolean) {
      const { id, code } = await harness.createActivity({ phase: 'running' });
      const student = await harness.joinStudent(code, 'g1');
      const teacher = harness.connectTeacher();
      await harness.connected(teacher);
      await teacher.emit('teacher:watch', { activityId: id });
      const end = () => teacher.emit('teacher:change-phase', { activityId: id, to: 'ended' }) as Promise<PhaseAck>;
      const submit = () => harness.submit(student, 3, ['0']) as Promise<Ack>;
      const [endAck, submitAck] = submitFirst
        ? await Promise.all([submit(), end()]).then(([s, e]) => [e, s] as const)
        : await Promise.all([end(), submit()]);
      for (const client of [student, teacher]) client.close();
      return { endAck, submitAck, lines: (await harness.eventLines(id)) as Line[] };
    }

    it('兩種送出順序各 20 次：被接受時結束的回覆快照含這筆，被拒收時原因是 SUBMISSION_CLOSED 且不含', { timeout: LOOP_TIMEOUT_MS }, async () => {
      const outcomes = { accepted: 0, rejected: 0 };
      for (const submitFirst of [true, false]) {
        for (let round = 0; round < 20; round += 1) {
          const { endAck, submitAck, lines } = await race(submitFirst);
          expect(endAck.ok).toBe(true);
          const matrix = TeacherSnapshotSchema.parse(endAck.snapshot).answers;
          const entries = matrix.find((row) => row.questionNumber === 3)?.entries ?? [];
          if (submitAck.ok) {
            outcomes.accepted += 1;
            expect(entries.map((entry) => entry.groupId)).toEqual(['g1']);
            expect(lines[0]?.outcome).toEqual({ kind: 'accepted' });
          } else {
            outcomes.rejected += 1;
            expect(submitAck.error.code).toBe('SUBMISSION_CLOSED');
            expect(entries).toEqual([]);
            expect(lines[0]?.outcome).toEqual({ kind: 'rejected', reason: 'SUBMISSION_CLOSED' });
          }
        }
      }
      expect(outcomes.accepted + outcomes.rejected).toBe(40);
    });

    it('結束之後再送出 100 筆，100% 被拒收，老師矩陣不變（SC-006）', async () => {
      const { id, code } = await harness.createActivity({ phase: 'running' });
      const students = await Promise.all(['g1', 'g2', 'g3', 'g4'].map((groupId) => harness.joinStudent(code, groupId)));
      await harness.submit(students[1]!, 3, ['0']);
      const teacher = harness.connectTeacher();
      await harness.connected(teacher);
      const ended = (await teacher.emit('teacher:change-phase', { activityId: id, to: 'ended' })) as PhaseAck;
      const before = TeacherSnapshotSchema.parse(ended.snapshot).answers;

      const acks = (await Promise.all(Array.from({ length: 100 }, (_, index) => harness.submit(students[index % 4]!, (index % 4) + 1, index % 4 < 2 ? ['A', 'B'] : ['A'])))) as Ack[];
      expect(acks.filter((ack) => !ack.ok && ack.error.code === 'SUBMISSION_CLOSED')).toHaveLength(100);
      const watch = (await teacher.emit('teacher:watch', { activityId: id })) as PhaseAck;
      expect(TeacherSnapshotSchema.parse(watch.snapshot).answers).toEqual(before);
      expect(teacher.received('teacher:snapshot')).toHaveLength(0);
      expect(await harness.eventLines(id)).toHaveLength(101);
    });
  });
});
