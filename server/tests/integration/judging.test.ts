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
    if (options.end ?? true) {
      expect(await teacher.emit('teacher:change-phase', { activityId, to: 'ended' })).toMatchObject({ ok: true });
      // 等學生與大螢幕都收到「已結束」的快照，之後的版本號比較才準確。
      await harness.waitFor(() => (Object.keys(students) as GroupId[]).every((groupId) => latestStudent(groupId).phase === 'ended'));
      await harness.waitFor(() => (screen.received('screen:snapshot').at(-1) as { phase?: string } | undefined)?.phase === 'ended');
    }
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
    expect(await judge(screen, 3, 'g1', 'mark-wrong')).toMatchObject({ ok: false, error: { code: 'NOT_TEACHER' } });
    // 沒有角色也沒有老師憑證
    const stranger = harness.connect();
    await harness.connected(stranger);
    expect(await judge(stranger, 3, 'g1', 'mark-wrong')).toMatchObject({ ok: false, error: { code: 'TEACHER_AUTH_REQUIRED' } });
    expect((await harness.eventLines(activityId)).filter((line) => (line as { kind: string }).kind === 'judgment')).toEqual([]);
  });

  it('判錯後由第 2 名遞補，再判錯由第 3 名遞補；三種快照的結果都改變，學生版仍沒有非成功組的答案', { timeout: 20_000 }, async () => {
    await setup();
    const studentRevision = latestStudent('g3').revision;
    const screenRevision = (screen.received('screen:snapshot').at(-1) as { revision: number }).revision;

    const first = await judge(teacher, 3, 'g1', 'mark-wrong');
    expect(first).toMatchObject({ ok: true });
    const row = rowOf(first, 3);
    expect(row?.winnerGroupId).toBe('g2');
    expect(row?.entries.map(({ groupId, finalPosition, note, judgedWrong }) => ({ groupId, finalPosition, note, judgedWrong }))).toEqual([
      { groupId: 'g1', finalPosition: null, note: '老師判錯', judgedWrong: true },
      { groupId: 'g2', finalPosition: 1, note: '遞補：第 1 組被判錯', judgedWrong: undefined },
      { groupId: 'g3', finalPosition: 2, note: null, judgedWrong: undefined },
    ]);
    // 其他題目不變（FR-006）
    expect(rowOf(first, 4)?.winnerGroupId).toBe('g1');

    await harness.waitFor(() => latestStudent('g3').revision > studentRevision);
    const g3View = latestStudent('g3');
    const q3 = g3View.results?.find((result) => result.questionNumber === 3);
    expect(q3?.winner).toEqual({ groupId: 'g2', answers: [answerOf('g2', 3)] });
    expect(q3?.ranking).toEqual([
      { groupId: 'g1', position: 1, judgedWrong: true },
      { groupId: 'g2', position: 2 },
      { groupId: 'g3', position: 3 },
    ]);
    // 被判錯的組只多一個標示，第 3 組看不到第 1 組在第 3 題的答案（FR-004、004 FR-002）。
    expect(JSON.stringify(g3View)).not.toContain(answerOf('g1', 3));
    await harness.waitFor(() => (screen.received('screen:snapshot').at(-1) as { revision: number }).revision > screenRevision);
    const screenView = JSON.stringify(screen.received('screen:snapshot').at(-1));
    expect(screenView).toContain('"judgedWrong":true');
    expect(screenView).not.toContain(answerOf('g1', 3));
    expect(screenView).not.toContain(answerOf('g3', 3));

    const second = await judge(teacher, 3, 'g2', 'mark-wrong');
    expect(rowOf(second, 3)?.winnerGroupId).toBe('g3');
    expect(rowOf(second, 3)?.entries.find((entry) => entry.groupId === 'g3')?.note).toBe('遞補：第 1 組、第 2 組被判錯');
  });

  it('只有一組送出的題目判錯後沒有成功組，說明原因', { timeout: 20_000 }, async () => {
    await setup();
    const ack = await judge(teacher, 4, 'g1', 'mark-wrong');
    expect(rowOf(ack, 4)).toMatchObject({ winnerGroupId: null, noWinnerNote: '所有送出的組都被判錯（第 1 組）' });
    await harness.waitFor(() => latestStudent('g2').results?.find((result) => result.questionNumber === 4)?.winner === null);
    expect(latestStudent('g2').results?.find((result) => result.questionNumber === 4)).toMatchObject({ noWinnerNote: '所有送出的組都被判錯（第 1 組）' });
  });

  it('重複判錯、判錯非成功組、無效取消與不在本回合的題號都被拒絕', { timeout: 20_000 }, async () => {
    await setup();
    expect(await judge(teacher, 3, 'g2', 'mark-wrong')).toMatchObject({ ok: false, error: { code: 'JUDGE_NOT_WINNER' } });
    expect(await judge(teacher, 3, 'g1', 'undo')).toMatchObject({ ok: false, error: { code: 'JUDGE_NOT_JUDGED' } });
    expect(await judge(teacher, 1, 'g1', 'mark-wrong')).toMatchObject({ ok: false, error: { code: 'JUDGE_NOT_WINNER' } });
    expect(await judge(teacher, 9, 'g1', 'mark-wrong')).toMatchObject({ ok: false, error: { code: 'QUESTION_NOT_IN_ROUND' } });
    expect(await judge(teacher, 3, 'g1', 'mark-wrong')).toMatchObject({ ok: true });
    expect(await judge(teacher, 3, 'g1', 'mark-wrong')).toMatchObject({
      ok: false,
      error: { code: 'JUDGE_NOT_WINNER', message: '第 1 組目前不是第 3 題的成功組，不能判錯。' },
    });
    expect(await teacher.emit('teacher:judge', { activityId, questionNumber: 3, groupId: 'g1', action: 'nope' })).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } });
  });

  it('兩個老師分頁同時判錯同一組，只有一個成功（FR-009）', { timeout: 20_000 }, async () => {
    await setup();
    const other = harness.connectTeacher();
    await harness.connected(other);
    await other.emit('teacher:watch', { activityId });
    const results = await Promise.all([judge(teacher, 3, 'g1', 'mark-wrong'), judge(other, 3, 'g1', 'mark-wrong')]);
    expect(results.filter((result) => (result as { ok: boolean }).ok)).toHaveLength(1);
    expect(results.filter((result) => (result as { ok: boolean }).ok === false)).toMatchObject([{ error: { code: 'JUDGE_NOT_WINNER' } }]);
  });

  it('取消判錯後回到原本的結果；事件紀錄有判錯與取消；重新啟動後結果相同', { timeout: 20_000 }, async () => {
    await setup();
    const before = rowOf(await teacher.emit('teacher:watch', { activityId }), 3);
    await judge(teacher, 3, 'g1', 'mark-wrong');
    await judge(teacher, 3, 'g2', 'mark-wrong');
    const undo = await judge(teacher, 3, 'g1', 'undo');
    // 第 1 組回到成功組，第 2 組仍被判錯（但不是成功組，所以結果與沒有判錯時相同）。
    expect(rowOf(undo, 3)?.winnerGroupId).toBe('g1');
    expect(rowOf(undo, 3)?.entries.find((entry) => entry.groupId === 'g2')).toMatchObject({ judgedWrong: true, note: '老師判錯' });
    const restored = await judge(teacher, 3, 'g2', 'undo');
    expect(rowOf(restored, 3)).toEqual(before);

    const judgments = (await harness.eventLines(activityId)).filter((line) => (line as { kind: string }).kind === 'judgment');
    expect(judgments.map((line) => {
      const { questionNumber, groupId, action, by } = line as { questionNumber: number; groupId: string; action: string; by: { kind: string } };
      return { questionNumber, groupId, action, by: by.kind };
    })).toEqual([
      { questionNumber: 3, groupId: 'g1', action: 'mark-wrong', by: 'teacher' },
      { questionNumber: 3, groupId: 'g2', action: 'mark-wrong', by: 'teacher' },
      { questionNumber: 3, groupId: 'g1', action: 'undo', by: 'teacher' },
      { questionNumber: 3, groupId: 'g2', action: 'undo', by: 'teacher' },
    ]);
    const seqs = (await harness.eventLines(activityId)).map((line) => (line as { seq: number }).seq);
    expect(seqs).toEqual(seqs.map((_, index) => index + 1));

    await judge(teacher, 3, 'g1', 'mark-wrong');
    const beforeRestart = rowOf(await teacher.emit('teacher:watch', { activityId }), 3);
    await harness.restart();
    expect(harness.loadReport).toEqual({ loaded: 1, skippedFiles: [] });
    const fresh = harness.connectTeacher();
    await harness.connected(fresh);
    const afterRestart = rowOf(await fresh.emit('teacher:watch', { activityId }), 3);
    expect(afterRestart).toEqual(beforeRestart);
    expect(afterRestart?.winnerGroupId).toBe('g2');
  });
});
