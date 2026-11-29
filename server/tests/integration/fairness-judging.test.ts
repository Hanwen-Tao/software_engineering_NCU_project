import { type TeacherQuestionAnswers, TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

/** spec US2 的範例：T2（4 題，第 1、2 題是題組）、2 組，上限 2。 */
const EXAMPLE: [groupId: 'g1' | 'g2', questionNumber: number][] = [
  ['g1', 1],
  ['g2', 1],
  ['g1', 2],
  ['g2', 2],
  ['g1', 3],
  ['g2', 3],
  ['g2', 4],
];
const answersFor = (groupId: string, questionNumber: number) => (questionNumber <= 2 ? [`${groupId}-甲`, `${groupId}-乙`] : [`${groupId}-答案`]);

/** 結束前學生與大螢幕不能收到的欄位與字串（005 FR-013、003 FR-020、R9）。 */
const HIDDEN_KEYS = ['finalPosition', 'skipped', 'noWinnerNote', 'note', 'position', 'seq'];
const HIDDEN_WORDS = ['已達上限', '遞補'];

/**
 * 均分上限的判定與老師矩陣（005 US3、US4、tasks T032、T034）：真實 Socket.IO 連線，
 * 依範例送出後確認老師矩陣的跳過與遞補，以及學生與大螢幕收到的全部內容都沒有這些資料。
 */
describe('均分上限的活動（005 FR-006～FR-013、SC-003）', () => {
  let harness: RealtimeHarness;
  let activityId: string;
  let teacher: RecordedClient;
  let students: Record<'g1' | 'g2', RecordedClient[]>;
  let screen: RecordedClient;
  let screenAck: unknown;

  async function setup() {
    let code: string;
    ({ id: activityId, code } = await harness.createActivity({ groups: ['第 1 組', '第 2 組'], phase: 'running', rankingRule: 'cap' }));
    teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    students = {
      g1: [await harness.joinStudent(code, 'g1'), await harness.joinStudent(code, 'g1')],
      g2: [await harness.joinStudent(code, 'g2'), await harness.joinStudent(code, 'g2')],
    };
    screen = harness.connect();
    await harness.connected(screen);
    screenAck = await screen.emit('screen:watch', { code });
  }

  /** 依範例逐筆送出（第一個學生連線），每筆都等老師收到新的快照。 */
  async function submitExample(upTo = EXAMPLE.length) {
    for (const [groupId, questionNumber] of EXAMPLE.slice(0, upTo)) {
      const before = teacher.received('teacher:snapshot').length;
      expect(await harness.submit(students[groupId][0]!, questionNumber, answersFor(groupId, questionNumber))).toMatchObject({ ok: true });
      await harness.waitFor(() => teacher.received('teacher:snapshot').length > before);
    }
  }

  const latestAnswers = (): TeacherQuestionAnswers[] => TeacherSnapshotSchema.parse(teacher.received('teacher:snapshot').at(-1)).answers;
  const cellsOf = (row: TeacherQuestionAnswers | undefined) => row?.entries.map(({ groupId, position, finalPosition, skipped, note }) => ({ groupId, position, finalPosition, skipped, note }));

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  it('老師矩陣：成功組依序是第 1、1、2、2 組；第 3 題第 1 組跳過、第 2 組遞補', { timeout: 20_000 }, async () => {
    await setup();
    await submitExample();
    const answers = latestAnswers();
    expect(answers.map((row) => row.winnerGroupId)).toEqual(['g1', 'g1', 'g2', 'g2']);
    expect(cellsOf(answers[2])).toEqual([
      { groupId: 'g1', position: 1, finalPosition: null, skipped: true, note: '第 1 組已達上限 2 題' },
      { groupId: 'g2', position: 2, finalPosition: 1, skipped: false, note: '遞補：第 1 組已達上限' },
    ]);
    expect(answers.every((row) => row.noWinnerNote === null)).toBe(true);

    // 只送到第 1 組第 3 題時，第 3 題沒有成功組並說明原因（搶答中就看得到）。
    await harness.stop();
    harness = await startRealtimeHarness();
    await setup();
    await submitExample(5);
    expect(latestAnswers()[2]).toMatchObject({ winnerGroupId: null, noWinnerNote: '唯一送出的第 1 組已達上限 2 題' });
  });

  it('學生與大螢幕收到的全部內容沒有最終順位、跳過、說明與原因（FR-013）', { timeout: 20_000 }, async () => {
    await setup();
    await submitExample();
    await settle();
    const received = [...students.g1, ...students.g2, screen].map((client) => JSON.stringify({ events: client.events, acks: client.acks }));
    received.push(JSON.stringify(screenAck));
    for (const text of received) {
      for (const key of HIDDEN_KEYS) expect(text).not.toContain(`"${key}"`);
      for (const word of HIDDEN_WORDS) expect(text).not.toContain(word);
    }
    // 第 1 組的學生收到過本組送出第 3 題的快照（被跳過的那一筆），仍然只有答案與送出時間。
    expect(students.g1[1]!.received('student:snapshot').length).toBeGreaterThan(0);
  });

  it('按「結束」後老師矩陣保留同樣的內容；重新啟動伺服器後規則與矩陣完全相同（US4、SC-003）', { timeout: 20_000 }, async () => {
    await setup();
    await submitExample();
    const beforeEnd = latestAnswers();
    const ended = (await teacher.emit('teacher:change-phase', { activityId, to: 'ended' })) as { ok: boolean; snapshot: unknown };
    expect(ended.ok).toBe(true);
    const endedSnapshot = TeacherSnapshotSchema.parse(ended.snapshot);
    expect(endedSnapshot.answers).toEqual(beforeEnd);

    await harness.restart();
    const again = harness.connectTeacher();
    await harness.connected(again);
    const watched = (await again.emit('teacher:watch', { activityId })) as { ok: boolean; snapshot: unknown };
    expect(watched.ok).toBe(true);
    const restored = TeacherSnapshotSchema.parse(watched.snapshot);
    expect(restored.rankingRule).toEqual({ id: 'cap', cap: 2 });
    expect(restored.answers).toEqual(endedSnapshot.answers);
  });
});
