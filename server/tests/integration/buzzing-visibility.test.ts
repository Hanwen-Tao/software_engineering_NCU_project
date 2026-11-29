import { randomBytes } from 'node:crypto';
import { ScreenSnapshotSchema, StudentSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

/** 給廣播送達的時間；R9 要確認「沒有收到」，所以要多等一下。 */
const settle = () => new Promise((resolve) => setTimeout(resolve, 200));

/**
 * 結束前學生看不到別組（003 US4、SC-002、FR-020、FR-021、R9）：記錄第 1 組兩個連線與大螢幕從加入到結束收到的
 * 全部事件與回覆，期間讓其他組送出多筆答案。
 */
describe('學生只收到本組的資料（tasks T054）', () => {
  let harness: RealtimeHarness;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  // 每筆送出後固定等 200 毫秒，共 14 筆，本機約 3 秒；GitHub Actions 較慢，放寬到 30 秒。
  it('別組送出時，第 1 組收不到任何訊息、大螢幕只收到已送出組數（004 FR-021）；結束前收到的內容沒有別組的答案、序號與順位', { timeout: 30_000 }, async () => {
    const { id: activityId, code } = await harness.createActivity({ phase: 'running' });
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });

    // 第 1 組兩個連線；加入的回覆也是收到的資料，一併記錄。
    const mine: RecordedClient[] = [];
    const joinAcks: unknown[] = [];
    for (let i = 0; i < 2; i += 1) {
      const client = harness.connect();
      await harness.connected(client);
      joinAcks.push(await client.emit('student:join', { code, groupId: 'g1', participantId: randomBytes(16).toString('hex') }));
      mine.push(client);
    }
    const screen = harness.connect();
    await harness.connected(screen);
    const screenAck = await screen.emit('screen:watch', { code });
    const others = { g2: await harness.joinStudent(code, 'g2'), g3: await harness.joinStudent(code, 'g3'), g4: await harness.joinStudent(code, 'g4') };

    const secrets: string[] = [];
    const observed = () => mine.map((client) => client.events.length);
    let teacherSnapshots = teacher.received('teacher:snapshot').length;
    let screenSnapshots = screen.received('screen:snapshot').length;

    /**
     * 別組送出一筆，等老師收到（被接受）或回覆（被拒收）後再多等 200 毫秒，確認第 1 組的訊息數不變；
     * 被接受時大螢幕多收到一份快照（004：已送出組數），被拒收時大螢幕也不變。
     */
    const otherSubmits = async (client: RecordedClient, groupId: string, questionNumber: number, answers: string[], accepted: boolean) => {
      const before = observed();
      const ack = (await harness.submit(client, questionNumber, answers)) as { ok: boolean };
      expect(ack.ok).toBe(accepted);
      if (accepted) {
        teacherSnapshots += 1;
        screenSnapshots += 1;
        await harness.waitFor(() => teacher.received('teacher:snapshot').length === teacherSnapshots);
        await harness.waitFor(() => screen.received('screen:snapshot').length === screenSnapshots);
      }
      await settle();
      expect(observed(), `${groupId} 送出第 ${questionNumber} 題後`).toEqual(before);
      expect(screen.received('screen:snapshot').length, `${groupId} 送出第 ${questionNumber} 題後的大螢幕`).toBe(screenSnapshots);
    };

    for (const [groupId, client] of Object.entries(others)) {
      for (const questionNumber of [1, 2, 3, 4]) {
        const tag = () => `${groupId.toUpperCase()}-Q${questionNumber}-${randomBytes(4).toString('hex')}`;
        const answers = questionNumber <= 2 ? [tag(), tag()] : [tag()];
        secrets.push(...answers);
        // 第 2～4 組各送 4 題，共 12 筆被接受。
        await otherSubmits(client, groupId, questionNumber, answers, true);
      }
    }
    // 2 筆被拒收：已送出、空白。
    const rejectedTag = `G2-REJECTED-${randomBytes(4).toString('hex')}`;
    secrets.push(rejectedTag);
    await otherSubmits(others.g2, 'g2', 3, [rejectedTag], false);
    await otherSubmits(others.g3, 'g3', 1, [' ', rejectedTag], false);

    // 第 1 組送出一題：第 1 組的兩個連線與大螢幕收到。
    const screenBefore = screen.events.length;
    await harness.submit(mine[0]!, 3, ['MINE']);
    for (const client of mine) await harness.waitFor(() => client.received('student:snapshot').length === 1);
    await harness.waitFor(() => screen.events.length === screenBefore + 1);
    // 老師打開題目敘述：所有人都收到。
    await teacher.emit('teacher:set-question-text', { activityId, show: true });
    for (const client of mine) await harness.waitFor(() => client.received('student:snapshot').length === 2);
    await harness.waitFor(() => screen.events.length === screenBefore + 2);

    // 結束前收到的資料：別組的答案字串、序號與順位相關的欄位名稱出現 0 次（SC-002）；大螢幕連本組的答案也沒有。
    const text = JSON.stringify([joinAcks, screenAck, ...[...mine, screen].map((client) => [client.events, client.acks])]);
    for (const secret of secrets) expect(text).not.toContain(secret);
    for (const field of ['"seq"', '"position"', '"winnerGroupId"', '"entries"', '"submissionId"', '"participantId"']) expect(text).not.toContain(field);
    expect(text).toContain('MINE');
    expect(JSON.stringify([screenAck, screen.events])).not.toContain('MINE');
    const counts = ScreenSnapshotSchema.parse(screen.received('screen:snapshot').at(-1)).submittedCounts;
    expect(counts).toEqual([
      { questionNumber: 1, count: 3 },
      { questionNumber: 2, count: 3 },
      { questionNumber: 3, count: 4 },
      { questionNumber: 4, count: 3 },
    ]);

    // 結束：所有人都收到（結果的可見性由 004 的 results-visibility.test.ts 檢查）。
    await teacher.emit('teacher:change-phase', { activityId, to: 'ended' });
    for (const client of mine) await harness.waitFor(() => client.received('student:snapshot').length === 3);
    await harness.waitFor(() => screen.events.length === screenBefore + 3);

    // 全部學生快照與回覆以 strict schema 解析通過。
    const studentPayloads = [...joinAcks.map((ack) => (ack as { snapshot: unknown }).snapshot), ...mine.flatMap((client) => client.received('student:snapshot'))];
    for (const payload of studentPayloads) StudentSnapshotSchema.parse(payload);
    for (const payload of [(screenAck as { snapshot: unknown }).snapshot, ...screen.received('screen:snapshot')]) ScreenSnapshotSchema.parse(payload);

    // 第 1 組的版本號只在本組送出、題目敘述切換、階段切換時遞增。
    const revisions = mine[1]!.received('student:snapshot').map((payload) => StudentSnapshotSchema.parse(payload).revision);
    const joinRevision = StudentSnapshotSchema.parse((joinAcks[1] as { snapshot: unknown }).snapshot).revision;
    expect([joinRevision, ...revisions]).toEqual([2, 3, 4, 5]);
  });
});
