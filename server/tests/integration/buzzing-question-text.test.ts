import { ScreenSnapshotSchema, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { t2QuestionSet } from '../helpers/fake-question-set-repository';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

type Ack = { ok: true; snapshot?: unknown } | { ok: false; error: { code: string; message: string } };

const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

describe('題目敘述開關（003 contracts/realtime.md `teacher:set-question-text`、FR-002、D8）', () => {
  let harness: RealtimeHarness;
  let activityId: string;
  let code: string;
  let teacher: RecordedClient;
  let students: RecordedClient[];
  let screen: RecordedClient;

  async function setup(phase: 'preparing' | 'running' | 'ended' = 'running') {
    ({ id: activityId, code } = await harness.createActivity({ phase }));
    teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    students = [await harness.joinStudent(code, 'g1'), await harness.joinStudent(code, 'g2')];
    screen = harness.connect();
    await harness.connected(screen);
    await screen.emit('screen:watch', { code });
  }

  const toggle = (client: RecordedClient, show: boolean) => client.emit('teacher:set-question-text', { activityId, show }) as Promise<Ack>;
  const latestStudent = (client: RecordedClient) => StudentSnapshotSchema.parse(client.received('student:snapshot').at(-1));

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  it('打開後 1 秒內所有學生收到題目敘述，關閉後收到 null；大螢幕的快照不含題目敘述', async () => {
    await setup();
    const started = Date.now();
    const ack = await toggle(teacher, true);
    expect(ack.ok).toBe(true);
    if (ack.ok) expect(TeacherSnapshotSchema.parse(ack.snapshot).showQuestionText).toBe(true);
    for (const student of students) {
      await harness.waitFor(() => student.received('student:snapshot').length === 1, 1_000);
      const snapshot = latestStudent(student);
      expect(snapshot.showQuestionText).toBe(true);
      expect(snapshot.questionTexts?.map((text) => text.description)).toEqual(t2QuestionSet().questions.map((question) => question.description));
    }
    expect(Date.now() - started).toBeLessThan(1_000);
    await harness.waitFor(() => screen.received('screen:snapshot').length === 1);
    const screenSnapshot = ScreenSnapshotSchema.parse(screen.received('screen:snapshot').at(-1));
    for (const question of t2QuestionSet().questions) expect(JSON.stringify(screenSnapshot)).not.toContain(question.description);

    await toggle(teacher, false);
    for (const student of students) {
      await harness.waitFor(() => student.received('student:snapshot').length === 2);
      expect(latestStudent(student)).toMatchObject({ showQuestionText: false, questionTexts: null });
    }
  });

  it('準備中也可以切換', async () => {
    await setup('preparing');
    expect(await toggle(teacher, true)).toMatchObject({ ok: true });
  });

  it('與目前相同時回覆成功，沒有任何連線收到新快照', async () => {
    await setup();
    const before = teacher.received('teacher:snapshot').length;
    expect(await toggle(teacher, false)).toMatchObject({ ok: true });
    await settle();
    expect(teacher.received('teacher:snapshot')).toHaveLength(before);
    for (const client of students) expect(client.received('student:snapshot')).toHaveLength(0);
    expect(screen.received('screen:snapshot')).toHaveLength(0);
  });

  it('學生與大螢幕連線回覆 NOT_TEACHER；沒有老師身分的連線回覆 TEACHER_AUTH_REQUIRED', async () => {
    await setup();
    expect(await toggle(students[0]!, true)).toMatchObject({ ok: false, error: { code: 'NOT_TEACHER' } });
    expect(await toggle(screen, true)).toMatchObject({ ok: false, error: { code: 'NOT_TEACHER' } });
    const stranger = harness.connect();
    await harness.connected(stranger);
    expect(await toggle(stranger, true)).toMatchObject({ ok: false, error: { code: 'TEACHER_AUTH_REQUIRED' } });
  });

  it('已結束時回覆 ACTIVITY_ENDED', async () => {
    await setup('ended');
    expect(await toggle(teacher, true)).toEqual({ ok: false, error: { code: 'ACTIVITY_ENDED', message: '活動已結束，不能再切換。' } });
  });
});
