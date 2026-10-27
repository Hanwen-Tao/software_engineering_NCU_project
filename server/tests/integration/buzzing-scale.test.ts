import { performance } from 'node:perf_hooks';
import { GROUP_COUNT_MAX, type RankingRuleId, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

const GROUPS = Array.from({ length: GROUP_COUNT_MAX }, (_, index) => `第 ${index + 1} 組`);
const STUDENTS_PER_GROUP = 5;
const LIMIT_MS = 1_000;

type Ack = { ok: boolean };
/** 某條連線收到的快照與收到的時間（performance.now）。 */
type Arrival = { at: number; payload: unknown };

/** 另外記錄每則快照收到的時間；RecordedClient 只記錄內容。 */
function timed(client: RecordedClient, event: 'student:snapshot' | 'teacher:snapshot'): Arrival[] {
  const arrivals: Arrival[] = [];
  client.socket.on(event as 'student:snapshot', (payload: unknown) => {
    arrivals.push({ at: performance.now(), payload });
  });
  return arrivals;
}

/**
 * 規模（003 SC-003、tasks T067）：10 組各 5 個學生連線，加上兩個老師連線。
 * 「同時作答」定義為 10 組各送出 1 題、在同一個事件迴圈內送出，共兩輪；
 * 從用戶端送出的那一刻開始計時，每筆被接受的提交在 1 秒內出現在老師連線與同組 5 個連線收到的快照中。
 * 005 起純速度與均分上限各跑一次：均分上限在每次產生老師版快照時重算，同樣要在 1 秒內（005 plan Performance Goals）。
 */
describe('10 組、50 個學生頁面同時作答（tasks T067）', () => {
  let harness: RealtimeHarness;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  for (const rankingRule of ['speed', 'cap'] satisfies RankingRuleId[]) {
    it(`${rankingRule}：兩輪各 10 筆同時送出，每筆都在 1 秒內出現在兩個老師連線與同組 5 個連線`, { timeout: 30_000 }, async () => {
      const { id: activityId, code } = await harness.createActivity({ groups: GROUPS, phase: 'running', rankingRule });
      const groupIds = GROUPS.map((_, index) => `g${index + 1}`);
      const students = new Map<string, RecordedClient[]>();
      for (const groupId of groupIds) {
        students.set(groupId, await Promise.all(Array.from({ length: STUDENTS_PER_GROUP }, () => harness.joinStudent(code, groupId))));
      }
      const studentArrivals = new Map(groupIds.map((groupId) => [groupId, students.get(groupId)!.map((client) => timed(client, 'student:snapshot'))]));
      const teachers: Arrival[][] = [];
      for (let i = 0; i < 2; i += 1) {
        const teacher = harness.connectTeacher();
        await harness.connected(teacher);
        await teacher.emit('teacher:watch', { activityId });
        teachers.push(timed(teacher, 'teacher:snapshot'));
      }

      const latencies: number[] = [];
      // 第一輪全部送第 3 題（單題），第二輪全部送第 1 題（題組兩小題）；每輪由每組的不同學生送出。
      const rounds = [
        { questionNumber: 3, answers: (groupId: string) => [`${groupId}-答案`] },
        { questionNumber: 1, answers: (groupId: string) => [`${groupId}-甲`, `${groupId}-乙`] },
      ];
      for (const [roundIndex, round] of rounds.entries()) {
        const sentAt = new Map<string, number>();
        const acks = (await Promise.all(
          groupIds.map((groupId) => {
            sentAt.set(groupId, performance.now());
            return harness.submit(students.get(groupId)![roundIndex]!, round.questionNumber, round.answers(groupId));
          }),
        )) as Ack[];
        expect(acks.every((ack) => ack.ok)).toBe(true);

        const teacherSees = (arrival: Arrival, groupId: string) =>
          TeacherSnapshotSchema.parse(arrival.payload)
            .answers.find((row) => row.questionNumber === round.questionNumber)
            ?.entries.some((entry) => entry.groupId === groupId) ?? false;
        const studentSees = (arrival: Arrival) => StudentSnapshotSchema.parse(arrival.payload).myAnswers.some((answer) => answer.questionNumber === round.questionNumber);

        for (const groupId of groupIds) {
          const sent = sentAt.get(groupId)!;
          const watchers = [
            ...teachers.map((arrivals) => () => arrivals.find((arrival) => teacherSees(arrival, groupId))),
            ...studentArrivals.get(groupId)!.map((arrivals) => () => arrivals.find((arrival) => studentSees(arrival))),
          ];
          for (const firstSeen of watchers) {
            await harness.waitFor(() => firstSeen() !== undefined, LIMIT_MS * 2);
            latencies.push(firstSeen()!.at - sent);
          }
        }
      }

      // 2 輪 × 10 組 × （2 個老師連線 + 5 個同組連線）。
      expect(latencies).toHaveLength(2 * GROUP_COUNT_MAX * (2 + STUDENTS_PER_GROUP));
      expect(Math.max(...latencies)).toBeLessThan(LIMIT_MS);
      const lines = (await harness.eventLines(activityId)) as { seq: number; outcome: { kind: string } }[];
      expect(lines.map((line) => line.seq)).toEqual(Array.from({ length: 20 }, (_, index) => index + 1));
      expect(lines.every((line) => line.outcome.kind === 'accepted')).toBe(true);
    });
  }
});
