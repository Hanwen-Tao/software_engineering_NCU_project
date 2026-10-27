import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ActivitySchema, ScreenSnapshotSchema, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

type Ack = { ok: true; snapshot?: unknown } | { ok: false; error: { code: string; message: string; hint?: string } };

const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

describe('選擇排名規則（005 contracts/realtime.md `teacher:set-ranking-rule`、US1、SC-004）', () => {
  let harness: RealtimeHarness;
  let activityId: string;
  let code: string;
  let teacher: RecordedClient;
  let students: RecordedClient[];
  let screen: RecordedClient;
  /** 加入時回覆的快照 revision（學生兩個、大螢幕一個）。 */
  let joinRevisions: number[];

  async function setup(phase: 'preparing' | 'running' | 'ended' = 'preparing') {
    ({ id: activityId, code } = await harness.createActivity({ phase }));
    teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    students = [await harness.joinStudent(code, 'g1'), await harness.joinStudent(code, 'g2')];
    screen = harness.connect();
    await harness.connected(screen);
    const watched = (await screen.emit('screen:watch', { code })) as { snapshot: unknown };
    joinRevisions = [
      ...students.map((student) => StudentSnapshotSchema.parse((student.acks[0] as { snapshot: unknown }).snapshot).revision),
      ScreenSnapshotSchema.parse(watched.snapshot).revision,
    ];
  }

  const setRule = (client: RecordedClient, rule: string) => harness.setRankingRule(client, activityId, rule) as Promise<Ack>;
  const snapshotCounts = () => [
    teacher.received('teacher:snapshot').length,
    ...students.map((student) => student.received('student:snapshot').length),
    screen.received('screen:snapshot').length,
  ];

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  it('準備中改成均分上限：1 秒內老師、學生、大螢幕都收到規則與上限，學生版與大螢幕版的 revision 變大', async () => {
    await setup();
    const before = snapshotCounts();
    const started = Date.now();
    const ack = await setRule(teacher, 'cap');
    expect(ack.ok).toBe(true);
    if (ack.ok) expect(TeacherSnapshotSchema.parse(ack.snapshot).rankingRule).toEqual({ id: 'cap', cap: 1 });

    await harness.waitFor(() => snapshotCounts().every((count, index) => count === before[index]! + 1), 1_000);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(TeacherSnapshotSchema.parse(teacher.received('teacher:snapshot').at(-1)).rankingRule).toEqual({ id: 'cap', cap: 1 });
    students.forEach((student, index) => {
      const snapshot = StudentSnapshotSchema.parse(student.received('student:snapshot').at(-1));
      expect(snapshot.rankingRule).toEqual({ id: 'cap', cap: 1 });
      expect(snapshot.revision).toBeGreaterThan(joinRevisions[index]!);
    });
    const screenSnapshot = ScreenSnapshotSchema.parse(screen.received('screen:snapshot').at(-1));
    expect(screenSnapshot.rankingRule).toEqual({ id: 'cap', cap: 1 });
    expect(screenSnapshot.revision).toBeGreaterThan(joinRevisions[2]!);
  });

  it('改成相同的規則：回覆成功，沒有任何連線收到新快照', async () => {
    await setup();
    const before = snapshotCounts();
    expect(await setRule(teacher, 'speed')).toMatchObject({ ok: true });
    await settle();
    expect(snapshotCounts()).toEqual(before);
  });

  it('開始後與結束後各送 20 次：全部 RANKING_RULE_LOCKED，規則不變、沒有廣播', async () => {
    for (const phase of ['running', 'ended'] as const) {
      await setup(phase);
      const before = snapshotCounts();
      const acks = await Promise.all(Array.from({ length: 20 }, () => setRule(teacher, 'cap')));
      for (const ack of acks) {
        expect(ack).toEqual({
          ok: false,
          error: { code: 'RANKING_RULE_LOCKED', message: '搶答開始後不能更改規則。', hint: '規則只能在「準備中」更改，這次活動會繼續使用目前的規則。' },
        });
      }
      await settle();
      expect(harness.activities.getById(activityId)).toMatchObject({ rankingRule: 'speed', rankingRuleChanges: [] });
      expect(snapshotCounts()).toEqual(before);
    }
  });

  it('學生與大螢幕各送 20 次 → NOT_TEACHER；沒有憑證 → TEACHER_AUTH_REQUIRED；規則代碼不正確 → VALIDATION_ERROR', async () => {
    await setup();
    for (const client of [students[0]!, screen]) {
      const acks = await Promise.all(Array.from({ length: 20 }, () => setRule(client, 'cap')));
      for (const ack of acks) expect(ack).toMatchObject({ ok: false, error: { code: 'NOT_TEACHER' } });
    }
    const stranger = harness.connect();
    await harness.connected(stranger);
    expect(await setRule(stranger, 'cap')).toMatchObject({ ok: false, error: { code: 'TEACHER_AUTH_REQUIRED' } });
    expect(await setRule(teacher, 'fastest')).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } });
    expect(harness.activities.getById(activityId)).toMatchObject({ rankingRule: 'speed', rankingRuleChanges: [] });
  });

  it('同一個老師連線連續送出「開始」與「更改」：更改被拒；先「更改」再「開始」：兩者都成功，以新規則開始（research R-02）', async () => {
    await setup();
    const [started, locked] = await Promise.all([
      teacher.emit('teacher:change-phase', { activityId, to: 'running' }) as Promise<Ack>,
      setRule(teacher, 'cap'),
    ]);
    expect(started.ok).toBe(true);
    expect(locked).toMatchObject({ ok: false, error: { code: 'RANKING_RULE_LOCKED' } });
    expect(harness.activities.getById(activityId)).toMatchObject({ phase: 'running', rankingRule: 'speed' });

    await setup();
    const [changed, startedLater] = await Promise.all([setRule(teacher, 'cap'), teacher.emit('teacher:change-phase', { activityId, to: 'running' }) as Promise<Ack>]);
    expect(changed.ok).toBe(true);
    expect(startedLater.ok).toBe(true);
    if (startedLater.ok) expect(TeacherSnapshotSchema.parse(startedLater.snapshot)).toMatchObject({ phase: 'running', rankingRule: { id: 'cap', cap: 1 } });
    const activity = harness.activities.getById(activityId)!;
    expect(activity.rankingRuleChanges.at(-1)!.at <= activity.transitions[0]!.at).toBe(true);
  });

  it('重新啟動伺服器後規則與更改紀錄不變（FR-004）', async () => {
    await setup();
    await setRule(teacher, 'cap');
    harness.advance(1_000);
    await setRule(teacher, 'speed');
    harness.advance(1_000);
    await setRule(teacher, 'cap');
    const before = harness.activities.getById(activityId);
    await harness.restart();
    expect(harness.activities.getById(activityId)).toEqual(before);
    const saved = ActivitySchema.parse(JSON.parse(await readFile(join(harness.dataDir, 'activities', `${activityId}.json`), 'utf8')));
    expect(saved.rankingRule).toBe('cap');
    expect(saved.rankingRuleChanges.map(({ from, to }) => `${from}→${to}`)).toEqual(['speed→cap', 'cap→speed', 'speed→cap']);
  });
});
