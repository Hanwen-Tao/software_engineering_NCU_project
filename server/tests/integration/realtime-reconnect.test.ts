import { StudentSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { T2_QUESTION_SET_ID } from '../helpers/fake-question-set-repository';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

type Ack = { ok: true; [key: string]: unknown } | { ok: false; error: { code: string } };

let sequence = 0;
const participantId = () => (++sequence).toString(16).padStart(32, '0');

/** 成功回覆中的快照。 */
const snapshotOf = (ack: Ack | undefined): unknown => (ack?.ok === true ? ack.snapshot : undefined);

/** SC-007：網路恢復後 3 秒內回到目前的階段。 */
const RECOVERY_LIMIT_MS = 3_000;

/** 像瀏覽器的 useActivityChannel 一樣，每次連線成功（包含重新連線）都送出加入事件。 */
interface RejoiningClient {
  client: RecordedClient;
  /** 每次連線成功的時間。 */
  connectedAt: number[];
  /** 每次加入的回覆與收到的時間。 */
  joins: { at: number; ack: Ack }[];
}

describe('斷線重連與中途加入（002 User Story 4、SC-007）', () => {
  let harness: RealtimeHarness;
  let activityId: string;
  let code: string;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
    const created = await harness.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups: ['第 1 組', '第 2 組', '第 3 組'] });
    activityId = created.id;
    code = created.code;
  });

  afterEach(async () => {
    await harness.stop();
  });

  function rejoiningStudent(groupId: string): RejoiningClient {
    const client = harness.connect();
    const request = { code, groupId, participantId: participantId() };
    const result: RejoiningClient = { client, connectedAt: [], joins: [] };
    client.socket.on('connect', () => {
      result.connectedAt.push(performance.now());
      void client.emit('student:join', request).then((ack) => result.joins.push({ at: performance.now(), ack: ack as Ack }));
    });
    return result;
  }

  async function watchingTeacher(): Promise<RecordedClient> {
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    return teacher;
  }

  const changePhase = async (teacher: RecordedClient, to: 'running' | 'ended') => {
    expect(await teacher.emit('teacher:change-phase', { activityId, to })).toMatchObject({ ok: true });
  };

  const lastPresence = (teacher: RecordedClient) => (teacher.received('teacher:presence').at(-1) as { online: Record<string, number> } | undefined)?.online;

  it('中斷期間老師結束活動：自動重新連線並重新加入後 3 秒內收到「已結束」，組別不變', async () => {
    const teacher = await watchingTeacher();
    await changePhase(teacher, 'running');
    const student = rejoiningStudent('g2');
    await harness.waitFor(() => student.joins.length === 1);
    expect(student.joins[0]!.ack).toMatchObject({ ok: true, snapshot: { phase: 'running' } });
    await harness.waitFor(() => lastPresence(teacher)?.g2 === 1);

    // 讓重新連線等 300 毫秒，確定老師是在中斷期間結束活動。
    student.client.socket.io.reconnectionDelay(300).reconnectionDelayMax(300).randomizationFactor(0);
    student.client.socket.io.engine.close();
    await harness.waitFor(() => !student.client.socket.connected);
    await changePhase(teacher, 'ended');
    expect(student.client.received('student:snapshot')).toEqual([]);

    await harness.waitFor(() => student.joins.length === 2, RECOVERY_LIMIT_MS * 2);
    const rejoin = student.joins[1]!;
    expect(rejoin.at - student.connectedAt[1]!).toBeLessThan(RECOVERY_LIMIT_MS);
    expect(rejoin.ack).toMatchObject({ ok: true, group: { id: 'g2', name: '第 2 組' } });
    const snapshot = StudentSnapshotSchema.parse(snapshotOf(rejoin.ack));
    expect(snapshot).toMatchObject({ phase: 'ended', revision: 3, myGroup: { id: 'g2' } });
    await harness.waitFor(() => lastPresence(teacher)?.g2 === 1);
  });

  it('搶答中才加入的連線，第一份快照就是「搶答中」與題號列表（US4 情境 1）', async () => {
    const teacher = await watchingTeacher();
    await changePhase(teacher, 'running');

    const student = rejoiningStudent('g3');
    await harness.waitFor(() => student.joins.length === 1);
    const snapshot = StudentSnapshotSchema.parse(snapshotOf(student.joins[0]?.ack));
    expect(snapshot.phase).toBe('running');
    expect(snapshot.round.questions.map((question) => question.number)).toEqual([1, 2, 3, 4]);
  });

  it('已結束的活動仍可以加入，直接收到「已結束」', async () => {
    const teacher = await watchingTeacher();
    await changePhase(teacher, 'running');
    await changePhase(teacher, 'ended');

    const student = rejoiningStudent('g1');
    await harness.waitFor(() => student.joins.length === 1);
    expect(student.joins[0]!.ack).toMatchObject({ ok: true, snapshot: { phase: 'ended', myGroup: { id: 'g1' } } });
  });

  it('老師連線中斷再恢復：重新送出 teacher:watch 後拿到目前的階段', async () => {
    const teacher = harness.connectTeacher();
    const acks: Ack[] = [];
    teacher.socket.on('connect', () => {
      void teacher.emit('teacher:watch', { activityId }).then((ack) => acks.push(ack as Ack));
    });
    await harness.waitFor(() => acks.length === 1);

    teacher.socket.io.reconnectionDelay(300).reconnectionDelayMax(300).randomizationFactor(0);
    teacher.socket.io.engine.close();
    await harness.waitFor(() => !teacher.socket.connected);
    const other = await watchingTeacher();
    await changePhase(other, 'running');

    await harness.waitFor(() => acks.length === 2, RECOVERY_LIMIT_MS);
    expect(acks[1]).toMatchObject({ ok: true, snapshot: { phase: 'running', revision: 2 } });
  });
});
