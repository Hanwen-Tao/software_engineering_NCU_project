import { ScreenSnapshotSchema, StudentSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, startRealtimeHarness } from '../helpers/realtime-harness';

/**
 * 004 結果的可見性（FR-002、FR-021、FR-022、SC-006、SC-007、tasks T006、T026）：真實 Socket.IO 伺服器，
 * 記錄學生與大螢幕收到的全部內容，確認結束後只有成功組的答案、搶答中大螢幕只有組數。
 */
describe('結果與已送出組數的可見性（004）', () => {
  let harness: RealtimeHarness;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  it('結束後 1 秒內學生與大螢幕都收到結果；非成功組的答案出現 0 次', { timeout: 15_000 }, async () => {
    const { id: activityId, code } = await harness.createActivity({ phase: 'running', groups: ['紅隊', '藍隊', '綠隊'] });
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    const red = await harness.joinStudent(code, 'g1');
    const blue = await harness.joinStudent(code, 'g2');
    const green = await harness.joinStudent(code, 'g3');
    const screen = harness.connect();
    await harness.connected(screen);
    await screen.emit('screen:watch', { code });

    // 第 1 題：藍隊先、紅隊後；第 3 題：紅隊；第 4 題沒有人送出。
    expect(await harness.submit(blue, 1, ['WIN-B1', 'WIN-B2'])).toMatchObject({ ok: true });
    expect(await harness.submit(red, 1, ['LOSE-R1', 'LOSE-R2'])).toMatchObject({ ok: true });
    expect(await harness.submit(red, 3, ['WIN-R3'])).toMatchObject({ ok: true });
    expect(await harness.submit(green, 2, ['WIN-G1', 'WIN-G2'])).toMatchObject({ ok: true });

    // 搶答中：大螢幕只有組數，沒有任何答案與組別代碼（FR-021、SC-007）。
    await harness.waitFor(() => screen.received('screen:snapshot').length === 4);
    const runningScreen = JSON.stringify(screen.events);
    for (const text of ['WIN-', 'LOSE-', '"groupId"', '"position"']) expect(runningScreen).not.toContain(text);
    expect(ScreenSnapshotSchema.parse(screen.received('screen:snapshot').at(-1)).submittedCounts).toEqual([
      { questionNumber: 1, count: 2 },
      { questionNumber: 2, count: 1 },
      { questionNumber: 3, count: 1 },
      { questionNumber: 4, count: 0 },
    ]);
    // 搶答中學生的結果是 null（R9）。
    for (const payload of red.received('student:snapshot')) expect(StudentSnapshotSchema.parse(payload).results).toBeNull();

    const before = { red: red.received('student:snapshot').length, green: green.received('student:snapshot').length, screen: screen.received('screen:snapshot').length };
    const endedAt = Date.now();
    await teacher.emit('teacher:change-phase', { activityId, to: 'ended' });
    await harness.waitFor(() => red.received('student:snapshot').length === before.red + 1, 1_000);
    await harness.waitFor(() => green.received('student:snapshot').length === before.green + 1, 1_000);
    await harness.waitFor(() => screen.received('screen:snapshot').length === before.screen + 1, 1_000);
    expect(Date.now() - endedAt).toBeLessThan(1_000);

    const redResults = StudentSnapshotSchema.parse(red.received('student:snapshot').at(-1)).results;
    const screenResults = ScreenSnapshotSchema.parse(screen.received('screen:snapshot').at(-1)).results;
    expect(redResults).toEqual(screenResults);
    expect(redResults).toEqual([
      { questionNumber: 1, winner: { groupId: 'g2', answers: ['WIN-B1', 'WIN-B2'] }, ranking: [{ groupId: 'g2', position: 1 }, { groupId: 'g1', position: 2 }], noWinnerNote: null },
      { questionNumber: 2, winner: { groupId: 'g3', answers: ['WIN-G1', 'WIN-G2'] }, ranking: [{ groupId: 'g3', position: 1 }], noWinnerNote: null },
      { questionNumber: 3, winner: { groupId: 'g1', answers: ['WIN-R3'] }, ranking: [{ groupId: 'g1', position: 1 }], noWinnerNote: null },
      { questionNumber: 4, winner: null, ranking: [], noWinnerNote: null },
    ]);

    // 綠隊與大螢幕收到的全部內容：紅隊在第 1 題的答案（非成功組）出現 0 次（SC-007）。
    for (const client of [green, screen, blue]) {
      const text = JSON.stringify([client.events, client.acks]);
      expect(text).not.toContain('LOSE-R1');
      expect(text).not.toContain('LOSE-R2');
    }
    // 紅隊自己的頁面仍有自己送出的答案（本組的作答狀態），但結果中沒有。
    expect(JSON.stringify(redResults)).not.toContain('LOSE-');

    // 重新整理與結束後才加入：直接拿到結果（US1 情境 5）。
    const late = harness.connect();
    await harness.connected(late);
    const joined = (await late.emit('student:join', { code, groupId: 'g3', participantId: 'ab'.repeat(16) })) as { ok: boolean; snapshot: unknown };
    expect(joined.ok).toBe(true);
    expect(StudentSnapshotSchema.parse(joined.snapshot).results).toEqual(redResults);
    expect(JSON.stringify(joined)).not.toContain('LOSE-');
    const lateScreen = harness.connect();
    await harness.connected(lateScreen);
    const watched = (await lateScreen.emit('screen:watch', { code })) as { snapshot: unknown };
    expect(ScreenSnapshotSchema.parse(watched.snapshot).results).toEqual(redResults);
  });

  it('均分上限：沒有成功組的題目附上 005 的原因', { timeout: 10_000 }, async () => {
    // T2 有 4 題，2 組時上限是 2。
    const { id: activityId, code } = await harness.createActivity({ phase: 'running', groups: ['第 1 組', '第 2 組'], rankingRule: 'cap' });
    const first = await harness.joinStudent(code, 'g1');
    for (const questionNumber of [3, 4]) expect(await harness.submit(first, questionNumber, ['X'])).toMatchObject({ ok: true });
    expect(await harness.submit(first, 1, ['A', 'B'])).toMatchObject({ ok: true });
    await harness.activities.changePhase(activityId, 'ended', { sessionId: '0f1e2d3c-4b5a-4968-8776-655443322110' });
    await harness.waitFor(() => first.received('student:snapshot').some((payload) => StudentSnapshotSchema.parse(payload).phase === 'ended'));
    const results = StudentSnapshotSchema.parse(first.received('student:snapshot').at(-1)).results;
    expect(results?.[0]).toEqual({ questionNumber: 1, winner: null, ranking: [{ groupId: 'g1', position: 1 }], noWinnerNote: '唯一送出的第 1 組已達上限 2 題' });
  });
});
