import { ScreenSnapshotSchema, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

/** 假時鐘的起點（harness 預設）。 */
const START = Date.parse('2026-11-03T06:00:00.000Z');
const iso = (secondsAfterStart: number) => new Date(START + secondsAfterStart * 1000).toISOString();

/**
 * 倒數計時（006 US3、US4，tasks T013）：真實 Socket.IO 連線，自動結束的計時器跟著假時鐘走。
 * 每個情境都在假時鐘的起點開始搶答。
 */
describe('倒數計時（006 FR-011～FR-019）', () => {
  let harness: RealtimeHarness;
  let activityId: string;
  let code: string;
  let teacher: RecordedClient;
  let student: RecordedClient;
  let screen: RecordedClient;

  async function setup() {
    ({ id: activityId, code } = await harness.createActivity({ groups: ['第 1 組', '第 2 組'] }));
    teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    student = await harness.joinStudent(code, 'g1');
    screen = harness.connect();
    await harness.connected(screen);
    await screen.emit('screen:watch', { code });
  }

  /** 最新收到的廣播快照；加入時的快照在回覆裡，所以還沒有廣播時是 `undefined`。 */
  const lastOf = <T>(schema: { parse(value: unknown): T }, client: RecordedClient, event: string): T | undefined => {
    const payload = client.received(event).at(-1);
    return payload === undefined ? undefined : schema.parse(payload);
  };
  const latest = {
    teacher: () => lastOf(TeacherSnapshotSchema, teacher, 'teacher:snapshot'),
    student: () => lastOf(StudentSnapshotSchema, student, 'student:snapshot'),
    screen: () => lastOf(ScreenSnapshotSchema, screen, 'screen:snapshot'),
  };
  const allEnded = () => latest.teacher()?.phase === 'ended' && latest.student()?.phase === 'ended' && latest.screen()?.phase === 'ended';
  const extend = (client: RecordedClient, addSeconds: number) => client.emit('teacher:extend-timer', { activityId, addSeconds });

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  it('開始時設定時限：三種快照都有結束時間點與總時限；時限不正確或在結束時帶時限被拒', { timeout: 20_000 }, async () => {
    await setup();
    expect(await harness.changePhase(teacher, activityId, 'running', 45)).toMatchObject({
      ok: false,
      error: { code: 'TIME_LIMIT_INVALID', details: { min: 30, max: 3600, step: 30 } },
    });
    expect(harness.activities.getById(activityId)?.phase).toBe('preparing');

    const ack = await harness.changePhase(teacher, activityId, 'running', 60);
    expect(ack).toMatchObject({ ok: true, snapshot: { phase: 'running', timer: { endsAt: iso(60), totalSeconds: 60 } } });
    await harness.waitFor(() => latest.student()?.phase === 'running' && latest.screen()?.phase === 'running');
    expect(latest.student()?.timer).toEqual({ endsAt: iso(60), totalSeconds: 60 });
    expect(latest.screen()?.timer).toEqual({ endsAt: iso(60), totalSeconds: 60 });
    expect(harness.activities.getById(activityId)?.timer).toEqual({ limitSeconds: 60, startedAt: iso(0), endsAt: iso(60), extensions: [] });

    expect(await harness.changePhase(teacher, activityId, 'ended', 60)).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } });
    expect(harness.activities.getById(activityId)?.phase).toBe('running');
  });

  it('不限時的活動沒有 timer，不能延長', { timeout: 20_000 }, async () => {
    await setup();
    const ack = await harness.changePhase(teacher, activityId, 'running');
    expect(ack).toMatchObject({ ok: true });
    expect((ack as { snapshot: object }).snapshot).not.toHaveProperty('timer');
    expect(await extend(teacher, 30)).toMatchObject({ ok: false, error: { code: 'TIMER_NOT_SET' } });
    expect(harness.pendingTimers).toBe(0);
  });

  it('到點自動結束：切換紀錄的時間是結束時間點、發出者是時間到；三種頁面都收到「已結束」', { timeout: 20_000 }, async () => {
    await setup();
    await harness.changePhase(teacher, activityId, 'running', 60);
    harness.advance(59_000);
    expect(await harness.submit(student, 3, ['0'])).toMatchObject({ ok: true });
    expect(harness.activities.getById(activityId)?.phase).toBe('running');

    harness.advance(1_500);
    await harness.waitFor(allEnded);
    expect(harness.activities.getById(activityId)?.transitions.at(-1)).toEqual({ from: 'running', to: 'ended', at: iso(60), by: { kind: 'system', reason: 'timer' } });
    expect(harness.pendingTimers).toBe(0);
    // 結束後的提交照 003 拒收
    expect(await harness.submit(student, 4, ['1'])).toMatchObject({ ok: false, error: { code: 'SUBMISSION_CLOSED' } });
  });

  it('計時器還沒觸發、但收到時間已到結束時間點的提交以 TIME_UP 拒收並寫進事件紀錄', { timeout: 20_000 }, async () => {
    await setup();
    await harness.changePhase(teacher, activityId, 'running', 60);
    harness.advance(60_000, { fireTimers: false });
    expect(await harness.submit(student, 3, ['0'])).toMatchObject({ ok: false, error: { code: 'TIME_UP', message: '時間到，搶答已結束。' } });
    const lines = (await harness.eventLines(activityId)) as { kind: string; outcome?: { kind: string; reason?: string } }[];
    expect(lines.at(-1)).toMatchObject({ kind: 'submission', outcome: { kind: 'rejected', reason: 'TIME_UP' } });
    harness.advance(0);
    await harness.waitFor(allEnded);
  });

  it('延長：結束時間點往後移、三種快照更新，原本的時間點不會結束；延長後到點才結束', { timeout: 20_000 }, async () => {
    await setup();
    await harness.changePhase(teacher, activityId, 'running', 60);
    await harness.waitFor(() => latest.student()?.phase === 'running');
    const studentRevision = latest.student()?.revision ?? 0;
    harness.advance(40_000);
    expect(await extend(student, 30)).toMatchObject({ ok: false, error: { code: 'NOT_TEACHER' } });
    expect(await extend(teacher, 45)).toMatchObject({ ok: false, error: { code: 'TIME_LIMIT_INVALID' } });
    const ack = await extend(teacher, 60);
    expect(ack).toMatchObject({ ok: true, snapshot: { timer: { endsAt: iso(120), totalSeconds: 120 } } });
    await harness.waitFor(() => (latest.student()?.revision ?? 0) > studentRevision);
    expect(latest.student()?.timer).toEqual({ endsAt: iso(120), totalSeconds: 120 });
    await harness.waitFor(() => latest.screen()?.timer?.totalSeconds === 120);

    harness.advance(30_000);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(harness.activities.getById(activityId)?.phase).toBe('running');
    harness.advance(50_000);
    await harness.waitFor(allEnded);
    expect(harness.activities.getById(activityId)?.transitions.at(-1)?.at).toBe(iso(120));
    expect(await extend(teacher, 30)).toMatchObject({ ok: false, error: { code: 'TIMER_NOT_RUNNING' } });
  });

  it('總時限不能超過 60 分鐘：訊息寫出最多還能延長多少', { timeout: 20_000 }, async () => {
    await setup();
    await harness.changePhase(teacher, activityId, 'running', 3_540);
    expect(await extend(teacher, 90)).toMatchObject({
      ok: false,
      error: { code: 'TIMER_EXTEND_TOO_LONG', message: '總時限最多 60 分鐘，最多還能延長 1 分鐘。', details: { remainingSeconds: 60 } },
    });
    expect(await extend(teacher, 60)).toMatchObject({ ok: true, snapshot: { timer: { totalSeconds: 3_600 } } });
    expect(await extend(teacher, 30)).toMatchObject({ ok: false, error: { code: 'TIMER_EXTEND_TOO_LONG', details: { remainingSeconds: 0 } } });
  });

  it('時間到之前老師手動結束：計時器清除，之後不會再切換', { timeout: 20_000 }, async () => {
    await setup();
    await harness.changePhase(teacher, activityId, 'running', 60);
    harness.advance(10_000);
    expect(await harness.changePhase(teacher, activityId, 'ended')).toMatchObject({ ok: true });
    expect(harness.pendingTimers).toBe(0);
    harness.advance(60_000);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const transitions = harness.activities.getById(activityId)?.transitions ?? [];
    expect(transitions.map((transition) => transition.by.kind)).toEqual(['teacher', 'teacher']);
    expect(transitions.at(-1)?.at).toBe(iso(10));
  });

  it('重新啟動時已過結束時間點：直接結束，切換紀錄與正常到點相同（FR-018）', { timeout: 20_000 }, async () => {
    await setup();
    await harness.changePhase(teacher, activityId, 'running', 60);
    harness.advance(30_000);
    await harness.restart({ downtimeMs: 40_000 });
    expect(harness.loadReport).toEqual({ loaded: 1, skippedFiles: [] });
    expect(harness.activities.getById(activityId)?.phase).toBe('ended');
    expect(harness.activities.getById(activityId)?.transitions.at(-1)).toEqual({ from: 'running', to: 'ended', at: iso(60), by: { kind: 'system', reason: 'timer' } });
    expect(harness.pendingTimers).toBe(0);
  });

  it('重新啟動時還沒到結束時間點：重新排程，到點才結束', { timeout: 20_000 }, async () => {
    await setup();
    await harness.changePhase(teacher, activityId, 'running', 60);
    harness.advance(10_000);
    await harness.restart({ downtimeMs: 10_000 });
    expect(harness.activities.getById(activityId)?.phase).toBe('running');
    expect(harness.pendingTimers).toBe(1);
    const fresh = harness.connectTeacher();
    await harness.connected(fresh);
    expect(await fresh.emit('teacher:watch', { activityId })).toMatchObject({ ok: true, snapshot: { timer: { endsAt: iso(60), totalSeconds: 60 } } });
    harness.advance(40_000);
    await harness.waitFor(() => harness.activities.getById(activityId)?.phase === 'ended');
    expect(harness.activities.getById(activityId)?.transitions.at(-1)?.at).toBe(iso(60));
  });
});
