import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ActivitySchema } from '@buzzer/shared';
import type { Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { T2_QUESTION_SET_ID } from '../helpers/fake-question-set-repository';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

let sequence = 0;
const participantId = () => (++sequence).toString(16).padStart(32, '0');

/** 伺服器送給畫面的三種快照。 */
const SNAPSHOT_EVENTS = ['teacher:snapshot', 'student:snapshot', 'screen:snapshot'];

describe('只有老師可以切換階段（002 contracts/realtime.md、SC-004）', () => {
  let harness: RealtimeHarness;
  let activityId: string;
  let code: string;
  /** 旁觀的老師、學生與大螢幕：用來確認失敗的要求沒有造成任何廣播。 */
  let observers: RecordedClient[];

  beforeEach(async () => {
    harness = await startRealtimeHarness();
    const created = await harness.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups: ['第 1 組', '第 2 組'] });
    activityId = created.id;
    code = created.code;
    observers = [await watchingTeacher(), await joinedStudent('g1'), await watchingScreen()];
  });

  afterEach(async () => {
    await harness.stop();
  });

  async function watchingTeacher(): Promise<RecordedClient> {
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId });
    return teacher;
  }

  async function joinedStudent(groupId: string, client = harness.connect()): Promise<RecordedClient> {
    await harness.connected(client);
    expect(await client.emit('student:join', { code, groupId, participantId: participantId() })).toMatchObject({ ok: true });
    return client;
  }

  async function watchingScreen(): Promise<RecordedClient> {
    const screen = harness.connect();
    await harness.connected(screen);
    expect(await screen.emit('screen:watch', { code })).toMatchObject({ ok: true });
    return screen;
  }

  async function connectedWithoutRole(auth?: { teacherToken: string }): Promise<RecordedClient> {
    const client = harness.connect(auth);
    await harness.connected(client);
    return client;
  }

  /** 活動檔案中保存的階段與版本號。 */
  async function savedState(): Promise<{ phase: string; revision: number }> {
    const activity = ActivitySchema.parse(JSON.parse(await readFile(join(harness.dataDir, 'activities', `${activityId}.json`), 'utf8')));
    return { phase: activity.phase, revision: activity.revision };
  }

  /** 等一小段時間，確認沒有任何連線收到快照，記憶體與檔案中的階段都沒有改變。 */
  async function expectNothingChanged(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 100));
    for (const observer of observers) {
      expect(observer.events.filter((event) => SNAPSHOT_EVENTS.includes(event.event))).toEqual([]);
    }
    expect(harness.activities.getById(activityId)).toMatchObject({ phase: 'preparing', revision: 1 });
    expect(await savedState()).toEqual({ phase: 'preparing', revision: 1 });
  }

  it('已加入的學生連線送出 teacher:change-phase → NOT_TEACHER', async () => {
    const studentClient = await joinedStudent('g2');
    for (const to of ['running', 'ended']) {
      expect(await studentClient.emit('teacher:change-phase', { activityId, to })).toMatchObject({
        ok: false,
        error: { code: 'NOT_TEACHER', message: '只有老師頁面可以進行這個操作。' },
      });
    }
    await expectNothingChanged();
  });

  it('大螢幕連線送出 teacher:change-phase → NOT_TEACHER', async () => {
    const screen = await watchingScreen();
    expect(await screen.emit('teacher:change-phase', { activityId, to: 'running' })).toMatchObject({ ok: false, error: { code: 'NOT_TEACHER' } });
    await expectNothingChanged();
  });

  it('帶著老師憑證、但已經以學生身分加入的連線也是 NOT_TEACHER', async () => {
    const client = await joinedStudent('g1', harness.connectTeacher());
    expect(await client.emit('teacher:change-phase', { activityId, to: 'running' })).toMatchObject({ ok: false, error: { code: 'NOT_TEACHER' } });
    await expectNothingChanged();
  });

  it('沒有憑證、憑證無效或格式不對、也還沒有角色的連線 → TEACHER_AUTH_REQUIRED', async () => {
    const clients = [
      await connectedWithoutRole(),
      await connectedWithoutRole({ teacherToken: 'a'.repeat(64) }),
      await connectedWithoutRole({ teacherToken: 'not-a-token' }),
    ];
    for (const client of clients) {
      expect(await client.emit('teacher:change-phase', { activityId, to: 'running' })).toMatchObject({
        ok: false,
        error: { code: 'TEACHER_AUTH_REQUIRED', message: '需要老師 PIN。' },
      });
    }
    await expectNothingChanged();
  });

  it('任何不是老師的連線送出 teacher:watch → TEACHER_AUTH_REQUIRED，不會加入老師房間', async () => {
    const clients = [await joinedStudent('g2'), await watchingScreen(), await connectedWithoutRole(), await connectedWithoutRole({ teacherToken: 'b'.repeat(64) })];
    for (const client of clients) {
      expect(await client.emit('teacher:watch', { activityId })).toMatchObject({ ok: false, error: { code: 'TEACHER_AUTH_REQUIRED' } });
    }
    const teacherRoom = harness.io.sockets.adapter.rooms.get(`a:${activityId}:teacher`);
    expect(teacherRoom?.size).toBe(1);
  });

  it('內容不符合 schema → VALIDATION_ERROR，階段不變', async () => {
    const teacher = observers[0]!;
    for (const bad of [{ activityId, to: 'preparing' }, { activityId, to: 'RUNNING' }, { to: 'running' }, { activityId: '', to: 'running' }, null, 'running']) {
      expect(await teacher.emit('teacher:change-phase', bad)).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } });
    }
    await expectNothingChanged();
  });

  it('活動不存在 → ACTIVITY_NOT_FOUND；跳過或倒退的切換被拒絕', async () => {
    const teacher = observers[0]!;
    expect(await teacher.emit('teacher:change-phase', { activityId: '99999999-9999-4999-8999-999999999999', to: 'running' })).toMatchObject({
      ok: false,
      error: { code: 'ACTIVITY_NOT_FOUND' },
    });
    expect(await teacher.emit('teacher:change-phase', { activityId, to: 'ended' })).toMatchObject({
      ok: false,
      error: { code: 'PHASE_SKIPPED', message: '要先開始搶答，才能結束。' },
    });
    await expectNothingChanged();
  });

  it('沒有附回覆函式的事件不改變任何狀態', async () => {
    const teacher = observers[0]!;
    const untyped = teacher.socket as unknown as Socket;
    untyped.emit('teacher:change-phase', { activityId, to: 'running' });
    untyped.emit('student:join', { code, groupId: 'g2', participantId: participantId() });
    await expectNothingChanged();
    expect(harness.io.sockets.adapter.rooms.get(`a:${activityId}:g:g2`)).toBeUndefined();
  });
});
