import { StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

type Ack = { ok: true; [key: string]: unknown } | { ok: false; error: { code: string; message: string; hint?: string; details?: Record<string, unknown> } };

/** 給其他連線處理廣播的時間；拒收不廣播，等一下才確認「沒有收到」。 */
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

describe('學生作答（003 contracts/realtime.md `student:submit`）', () => {
  let harness: RealtimeHarness;
  let activityId: string;
  let code: string;
  let a: RecordedClient;
  let b: RecordedClient;
  let other: RecordedClient;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
    ({ id: activityId, code } = await harness.createActivity({ phase: 'running' }));
    a = await harness.joinStudent(code, 'g1');
    b = await harness.joinStudent(code, 'g1');
    other = await harness.joinStudent(code, 'g2');
  });

  afterEach(async () => {
    await harness.stop();
  });

  const snapshotsOf = (client: RecordedClient) => client.received('student:snapshot').map((payload) => StudentSnapshotSchema.parse(payload));

  it('被接受：回覆本組的作答狀態；同組另一個分頁 1 秒內收到含這題的快照，別組收到 0 則（FR-018）', async () => {
    const started = Date.now();
    const ack = (await harness.submit(a, 3, ['  0 '])) as Ack;
    expect(ack).toEqual({ ok: true, answer: { questionNumber: 3, answers: ['0'], submittedAt: expect.any(String) } });
    await harness.waitFor(() => snapshotsOf(b).some((snapshot) => snapshot.myAnswers.length === 1), 1_000);
    expect(Date.now() - started).toBeLessThan(1_000);
    const latest = snapshotsOf(b).at(-1)!;
    expect(latest.myAnswers).toEqual([ack.ok ? ack.answer : null]);
    expect(snapshotsOf(a).at(-1)?.myAnswers).toEqual(latest.myAnswers);
    await settle();
    expect(other.received('student:snapshot')).toHaveLength(0);
    expect(await harness.eventLines(activityId)).toHaveLength(1);
  });

  it('每種拒收：回覆錯誤、事件檔多一行並記錄原因，任何連線都沒有收到新快照', async () => {
    await harness.submit(a, 3, ['0']);
    await harness.waitFor(() => b.received('student:snapshot').length === 1);
    const counts = () => [a, b, other].map((client) => client.received('student:snapshot').length);
    const before = counts();

    const cases: [number, string[], string, Record<string, unknown> | undefined][] = [
      [9, ['0'], 'QUESTION_NOT_IN_ROUND', { questionNumber: 9 }],
      [3, ['1'], 'ALREADY_SUBMITTED', { answer: { questionNumber: 3, answers: ['0'], submittedAt: expect.any(String) } }],
      [1, ['CPU'], 'ANSWER_COUNT_MISMATCH', { expected: 2, actual: 1 }],
      [4, [' 　'], 'ANSWER_EMPTY', undefined],
      [2, ['演算法', ''], 'GROUP_INCOMPLETE', { missing: ['（2）'] }],
      [4, ['字'.repeat(201)], 'ANSWER_TOO_LONG', { max: 200, tooLong: [{ label: null, length: 201 }] }],
    ];
    for (const [questionNumber, answers, reason, details] of cases) {
      const ack = (await harness.submit(b, questionNumber, answers)) as Ack;
      expect(ack).toMatchObject({ ok: false, error: { code: reason, message: expect.any(String), hint: expect.any(String) } });
      if (!ack.ok) expect(ack.error.details).toEqual(details);
    }
    await settle();
    expect(counts()).toEqual(before);
    const lines = (await harness.eventLines(activityId)) as { seq: number; outcome: { kind: string; reason?: string } }[];
    expect(lines.map((line) => line.seq)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(lines.slice(1).map((line) => line.outcome)).toEqual(cases.map(([, , reason]) => ({ kind: 'rejected', reason })));
  });

  it('只填 T2 第 2 題的（1）：GROUP_INCOMPLETE，訊息指出（2）還沒填（SC-005 的伺服器部分）', async () => {
    const ack = (await harness.submit(a, 2, ['演算法', ''])) as Ack;
    expect(ack).toEqual({
      ok: false,
      error: { code: 'GROUP_INCOMPLETE', message: '（2）還沒填。', hint: '全部小題都填好才能一起送出。', details: { missing: ['（2）'] } },
    });
  });

  it('老師、大螢幕與還沒加入的連線送出回覆 NOT_STUDENT；內容不符合 schema 回覆 VALIDATION_ERROR；兩種都不寫進事件檔', async () => {
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    const screen = harness.connect();
    await harness.connected(screen);
    await screen.emit('screen:watch', { code });
    const stranger = harness.connect();
    await harness.connected(stranger);

    for (const client of [teacher, screen, stranger]) {
      expect(await harness.submit(client, 3, ['0'])).toMatchObject({ ok: false, error: { code: 'NOT_STUDENT', message: '只有學生頁面可以送出答案。' } });
    }
    const invalid = [
      { questionNumber: 0, answers: ['0'], submissionId: 'a'.repeat(32) },
      { questionNumber: 3, answers: [], submissionId: 'a'.repeat(32) },
      { questionNumber: 3, answers: ['x'.repeat(1001)], submissionId: 'a'.repeat(32) },
      { questionNumber: 3, answers: ['0'], submissionId: 'not-hex' },
    ];
    for (const payload of invalid) {
      expect(await a.emit('student:submit', payload)).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } });
    }
    expect(await harness.eventLines(activityId)).toEqual([]);
  });

  it('同一個提交編號重送：回覆相同，事件檔只有一行，同組只收到一次快照（FR-010）', async () => {
    const id = 'ab'.repeat(16);
    const first = await harness.submit(a, 3, ['0'], id);
    const again = await harness.submit(a, 3, ['0'], id);
    expect(again).toEqual(first);
    await settle();
    expect(await harness.eventLines(activityId)).toHaveLength(1);
    expect(b.received('student:snapshot')).toHaveLength(1);
  });

  it('新的連線加入第 1 組時，回覆的快照含本組已送出的第 3 題，不含別組的（FR-022）', async () => {
    await harness.submit(a, 3, ['0']);
    await harness.submit(other, 4, ['IP']);
    const late = harness.connect();
    await harness.connected(late);
    const ack = (await late.emit('student:join', { code, groupId: 'g1', participantId: 'f'.repeat(32) })) as Ack;
    expect(ack.ok).toBe(true);
    if (!ack.ok) return;
    const snapshot = StudentSnapshotSchema.parse(ack.snapshot);
    expect(snapshot.myAnswers).toEqual([{ questionNumber: 3, answers: ['0'], submittedAt: expect.any(String) }]);
  });

  it('換組：離開第 1 組後送出回覆 NOT_STUDENT；改加入第 2 組後的提交算在第 2 組，之後收不到第 1 組的訊息（spec Edge Cases、FR-011、FR-020、tasks T076）', async () => {
    const switcher = await harness.joinStudent(code, 'g1');
    await harness.submit(other, 4, ['IP']);
    expect(await harness.submit(switcher, 3, ['甲'])).toMatchObject({ ok: true });
    expect(await switcher.emit('student:leave', {})).toMatchObject({ ok: true });
    expect(await harness.submit(switcher, 4, ['乙'])).toMatchObject({ ok: false, error: { code: 'NOT_STUDENT' } });

    // 加入第 2 組：回覆的快照只有第 2 組送出的第 4 題，沒有剛才在第 1 組送出的第 3 題。
    const joined = (await switcher.emit('student:join', { code, groupId: 'g2', participantId: 'e'.repeat(32) })) as Ack;
    expect(joined.ok).toBe(true);
    if (!joined.ok) return;
    expect(StudentSnapshotSchema.parse(joined.snapshot).myAnswers.map((answer) => [answer.questionNumber, answer.answers])).toEqual([[4, ['IP']]]);
    expect(await harness.submit(switcher, 3, ['丙'])).toMatchObject({ ok: true, answer: { questionNumber: 3, answers: ['丙'] } });
    await harness.waitFor(() => snapshotsOf(other).some((snapshot) => snapshot.myAnswers.some((answer) => answer.questionNumber === 3)));

    // 第 1 組再送出一題：第 1 組的兩個連線收到，換到第 2 組的連線收不到。
    await harness.waitFor(() => snapshotsOf(switcher).length === 2);
    const received = switcher.events.length;
    await harness.submit(a, 1, ['CPU', 'OS']);
    await harness.waitFor(() => b.received('student:snapshot').length === 2);
    await settle();
    expect(switcher.events.length).toBe(received);

    const lines = (await harness.eventLines(activityId)) as { seq: number; groupId: string; questionNumber: number }[];
    expect(lines.map((line) => [line.seq, line.groupId, line.questionNumber])).toEqual([
      [1, 'g2', 4],
      [2, 'g1', 3],
      [3, 'g2', 3],
      [4, 'g1', 1],
    ]);
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    const watched = (await teacher.emit('teacher:watch', { activityId })) as { snapshot: unknown };
    expect(TeacherSnapshotSchema.parse(watched.snapshot).answers[2]?.entries.map((entry) => [entry.groupId, entry.answers])).toEqual([
      ['g1', ['甲']],
      ['g2', ['丙']],
    ]);
  });

  describe('老師矩陣（FR-019、tasks T048）', () => {
    async function watchingTeacher(): Promise<RecordedClient> {
      const teacher = harness.connectTeacher();
      await harness.connected(teacher);
      await teacher.emit('teacher:watch', { activityId });
      return teacher;
    }
    const latestMatrix = (teacher: RecordedClient) => TeacherSnapshotSchema.parse(teacher.received('teacher:snapshot').at(-1)).answers;

    it('提交被接受後 1 秒內兩個老師連線都收到相同的矩陣；順位與成功組依伺服器序號', async () => {
      const teachers = [await watchingTeacher(), await watchingTeacher()];
      const started = Date.now();
      await harness.submit(other, 3, ['0']);
      for (const teacher of teachers) await harness.waitFor(() => teacher.received('teacher:snapshot').length === 1, 1_000);
      expect(Date.now() - started).toBeLessThan(1_000);
      const [first, second] = teachers.map(latestMatrix);
      expect(first).toEqual(second);
      expect(first?.[2]).toEqual({
        questionNumber: 3,
        winnerGroupId: 'g2',
        noWinnerNote: null,
        entries: [{ groupId: 'g2', position: 1, finalPosition: 1, skipped: false, note: null, seq: 1, answers: ['0'], submittedAt: expect.any(String) }],
      });

      const fourth = await harness.joinStudent(code, 'g4');
      await harness.submit(fourth, 3, ['1']);
      await harness.waitFor(() => teachers[0]!.received('teacher:snapshot').length === 2);
      expect(latestMatrix(teachers[0]!)[2]).toMatchObject({ winnerGroupId: 'g2', noWinnerNote: null, entries: [{ groupId: 'g2', position: 1 }, { groupId: 'g4', position: 2 }] });

      await harness.submit(a, 2, ['演算法', ' 堆疊 ']);
      await harness.waitFor(() => teachers[0]!.received('teacher:snapshot').length === 3);
      expect(latestMatrix(teachers[0]!)[1]?.entries).toEqual([{ groupId: 'g1', position: 1, finalPosition: 1, skipped: false, note: null, seq: 3, answers: ['演算法', '堆疊'], submittedAt: expect.any(String) }]);
    });

    it('teacher:watch 的回覆快照含完整矩陣（FR-022）', async () => {
      await harness.submit(a, 3, ['0']);
      await harness.submit(other, 3, ['0']);
      const teacher = harness.connectTeacher();
      await harness.connected(teacher);
      const ack = (await teacher.emit('teacher:watch', { activityId })) as { ok: true; snapshot: unknown };
      const snapshot = TeacherSnapshotSchema.parse(ack.snapshot);
      expect(snapshot.answers[2]?.entries.map((entry) => [entry.groupId, entry.position])).toEqual([
        ['g1', 1],
        ['g2', 2],
      ]);
      expect(snapshot.revision).toBe(2 + 2);
    });
  });

  describe('依階段收件（FR-005、tasks T059）', () => {
    it('準備中回覆 SUBMISSION_NOT_OPEN、已結束回覆 SUBMISSION_CLOSED；都寫進事件檔，任何連線都沒有收到新快照', async () => {
      const cases = [
        { phase: 'preparing', code: 'SUBMISSION_NOT_OPEN', message: '搶答還沒開始。' },
        { phase: 'ended', code: 'SUBMISSION_CLOSED', message: '搶答已結束，不能再送出。' },
      ] as const;
      for (const expected of cases) {
        const created = await harness.createActivity({ phase: expected.phase });
        const student = await harness.joinStudent(created.code, 'g1');
        const teammate = await harness.joinStudent(created.code, 'g1');
        const teacher = harness.connectTeacher();
        await harness.connected(teacher);
        await teacher.emit('teacher:watch', { activityId: created.id });
        expect(await harness.submit(student, 3, ['0'])).toMatchObject({ ok: false, error: { code: expected.code, message: expected.message } });
        await settle();
        for (const client of [student, teammate, teacher]) expect(client.received(client === teacher ? 'teacher:snapshot' : 'student:snapshot')).toHaveLength(0);
        expect(await harness.eventLines(created.id)).toMatchObject([{ seq: 1, groupId: 'g1', outcome: { kind: 'rejected', reason: expected.code } }]);
      }
    });
  });
});
