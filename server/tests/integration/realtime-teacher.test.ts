import { TeacherSnapshotSchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { T2_QUESTION_SET_ID } from '../helpers/fake-question-set-repository';
import { type RealtimeHarness, startRealtimeHarness } from '../helpers/realtime-harness';

type WatchAck = { ok: true; snapshot: unknown } | { ok: false; error: { code: string; message: string } };

describe('teacher:watch（002 contracts/realtime.md、User Story 1）', () => {
  let harness: RealtimeHarness;
  let activityId: string;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
    activityId = (await harness.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups: ['第 1 組', '第 2 組', '第 3 組', '第 4 組'] })).id;
  });

  afterEach(async () => {
    await harness.stop();
  });

  it('老師連線：回覆老師版快照，並加入老師房間', async () => {
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    const ack = (await teacher.emit('teacher:watch', { activityId })) as WatchAck;
    expect(ack.ok).toBe(true);
    if (!ack.ok) return;
    const snapshot = TeacherSnapshotSchema.parse(ack.snapshot);
    expect(snapshot).toMatchObject({ activityId, phase: 'preparing', revision: 1, questionSetName: 'T2-group - 學習單' });
    expect(snapshot.groups.map((group) => group.name)).toEqual(['第 1 組', '第 2 組', '第 3 組', '第 4 組']);
    expect(snapshot.round.questions).toHaveLength(4);
    expect(snapshot.presence).toEqual({ activityId, online: { g1: 0, g2: 0, g3: 0, g4: 0 } });

    const rooms = [...harness.io.sockets.sockets.values()].map((socket) => [...socket.rooms].filter((room) => room.startsWith('a:')));
    expect(rooms).toEqual([[`a:${activityId}:teacher`]]);
  });

  it('沒有老師憑證的連線 → TEACHER_AUTH_REQUIRED，不加入任何房間', async () => {
    const student = harness.connect();
    await harness.connected(student);
    const ack = (await student.emit('teacher:watch', { activityId })) as WatchAck;
    expect(ack).toMatchObject({ ok: false, error: { code: 'TEACHER_AUTH_REQUIRED', message: '需要老師 PIN。' } });
    const rooms = [...harness.io.sockets.sockets.values()].flatMap((socket) => [...socket.rooms].filter((room) => room.startsWith('a:')));
    expect(rooms).toEqual([]);
  });

  it('活動不存在 → ACTIVITY_NOT_FOUND', async () => {
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    const ack = (await teacher.emit('teacher:watch', { activityId: '99999999-9999-4999-8999-999999999999' })) as WatchAck;
    expect(ack).toMatchObject({ ok: false, error: { code: 'ACTIVITY_NOT_FOUND' } });
  });

  it('改看另一個活動時離開原本的房間', async () => {
    const other = (await harness.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups: ['A', 'B'] })).id;
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    await teacher.emit('teacher:watch', { activityId: other });
    const rooms = [...harness.io.sockets.sockets.values()].map((socket) => [...socket.rooms].filter((room) => room.startsWith('a:')));
    expect(rooms).toEqual([[`a:${other}:teacher`]]);
  });

  it('重新啟動後讀回活動；舊的老師憑證失效，要重新輸入 PIN', async () => {
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await harness.restart();
    await harness.waitFor(() => harness.io.sockets.sockets.size === 1 && teacher.socket.connected, 5_000);
    const stale = (await teacher.emit('teacher:watch', { activityId })) as WatchAck;
    expect(stale).toMatchObject({ ok: false, error: { code: 'TEACHER_AUTH_REQUIRED' } });

    const fresh = harness.connectTeacher();
    await harness.connected(fresh);
    const ack = (await fresh.emit('teacher:watch', { activityId })) as WatchAck;
    expect(ack.ok).toBe(true);
  });
});
