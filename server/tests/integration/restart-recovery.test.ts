import { readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ActivitySchema } from '@buzzer/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { T2_QUESTION_SET_ID } from '../helpers/fake-question-set-repository';
import { type RealtimeHarness, type RecordedClient, startRealtimeHarness } from '../helpers/realtime-harness';

type Ack = { ok: true; [key: string]: unknown } | { ok: false; error: { code: string } };

/** SC-008：伺服器重新啟動後，仍開著的頁面 10 秒內回到原本的階段與組別。 */
const RESTART_LIMIT_MS = 10_000;

const TEACHER = { sessionId: '6f5e4d3c-2b1a-4098-8f7e-6d5c4b3a2918' };

/** 每次連線成功（包含重新連線）都送出同一個加入事件，記錄每次的回覆。 */
function rejoining(client: RecordedClient, event: string, payload: unknown): Ack[] {
  const acks: Ack[] = [];
  client.socket.on('connect', () => {
    void client.emit(event, payload).then((ack) => acks.push(ack as Ack));
  });
  return acks;
}

describe('伺服器重新啟動後恢復（002 FR-022、SC-008）', () => {
  let harness: RealtimeHarness;

  beforeEach(async () => {
    harness = await startRealtimeHarness();
  });

  afterEach(async () => {
    await harness.stop();
  });

  const create = (groups: string[]) => harness.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups });

  it('「準備中」「搶答中」「已結束」三個活動完全恢復；開著的頁面自動回到原本的階段與組別；舊的老師憑證失效', async () => {
    const preparing = await create(['甲', '乙']);
    const running = await create(['第 1 組', '第 2 組', '第 3 組']);
    const ended = await create(['A', 'B', 'C', 'D']);
    await harness.activities.changePhase(running.id, 'running', TEACHER);
    harness.advance(60_000);
    await harness.activities.changePhase(ended.id, 'running', TEACHER);
    harness.advance(60_000);
    await harness.activities.changePhase(ended.id, 'ended', TEACHER);

    const ids = [preparing.id, running.id, ended.id];
    const before = { list: harness.activities.list(), activities: ids.map((id) => harness.activities.getById(id)) };
    expect(before.activities.map((activity) => activity?.phase)).toEqual(['preparing', 'running', 'ended']);

    const student = harness.connect();
    const studentAcks = rejoining(student, 'student:join', { code: running.code.toLowerCase(), groupId: 'g2', participantId: 'ab'.repeat(16) });
    const screen = harness.connect();
    const screenAcks = rejoining(screen, 'screen:watch', { code: ended.code });
    const teacher = harness.connectTeacher();
    const teacherAcks = rejoining(teacher, 'teacher:watch', { activityId: preparing.id });
    await harness.waitFor(() => studentAcks.length === 1 && screenAcks.length === 1 && teacherAcks.length === 1);
    expect([studentAcks[0], screenAcks[0], teacherAcks[0]]).toMatchObject([{ ok: true }, { ok: true }, { ok: true }]);

    const restartedAt = performance.now();
    await harness.restart();
    await harness.waitFor(() => studentAcks.length === 2 && screenAcks.length === 2 && teacherAcks.length === 2, RESTART_LIMIT_MS);
    expect(performance.now() - restartedAt).toBeLessThan(RESTART_LIMIT_MS);

    // 活動的數量、代碼、組別、階段、切換紀錄與版本號完全相同。
    expect(harness.loadReport).toEqual({ loaded: 3, skippedFiles: [] });
    expect(harness.activities.list()).toEqual(before.list);
    expect(ids.map((id) => harness.activities.getById(id))).toEqual(before.activities);

    expect(studentAcks[1]).toMatchObject({ ok: true, group: { id: 'g2', name: '第 2 組' }, snapshot: { phase: 'running', revision: 2, myGroup: { id: 'g2' } } });
    expect(screenAcks[1]).toMatchObject({ ok: true, snapshot: { phase: 'ended', revision: 3 } });
    expect(teacherAcks[1]).toMatchObject({ ok: false, error: { code: 'TEACHER_AUTH_REQUIRED' } });

    // 重新輸入 PIN 後的新憑證可以繼續操作。
    const fresh = harness.connectTeacher();
    await harness.connected(fresh);
    expect(await fresh.emit('teacher:watch', { activityId: running.id })).toMatchObject({ ok: true, snapshot: { phase: 'running' } });
    expect(await fresh.emit('teacher:change-phase', { activityId: running.id, to: 'ended' })).toMatchObject({ ok: true });
    await harness.waitFor(() => student.received('student:snapshot').length === 1);
    expect(student.received('student:snapshot')[0]).toMatchObject({ phase: 'ended', myGroup: { id: 'g2' } });
  });

  it('切換階段的回覆送出前，活動檔案已經是新的階段', async () => {
    const created = await create(['第 1 組', '第 2 組']);
    const teacher = harness.connectTeacher();
    await harness.connected(teacher);
    await teacher.emit('teacher:watch', { activityId: created.id });
    const file = join(harness.dataDir, 'activities', `${created.id}.json`);
    const phaseOnDisk = () => ActivitySchema.parse(JSON.parse(readFileSync(file, 'utf8'))).phase;

    // 廣播在保存之後、回覆之前送出；收到廣播的當下同步讀檔。
    const seenOnBroadcast: string[] = [];
    teacher.socket.on('teacher:snapshot', () => seenOnBroadcast.push(phaseOnDisk()));
    for (const to of ['running', 'ended'] as const) {
      expect(await teacher.emit('teacher:change-phase', { activityId: created.id, to })).toMatchObject({ ok: true });
      expect(phaseOnDisk()).toBe(to);
    }
    expect(seenOnBroadcast).toEqual(['running', 'ended']);
  });

  it('格式錯誤的活動檔案略過，啟動結果列出檔名；其他活動照常恢復', async () => {
    const kept = await create(['第 1 組', '第 2 組']);
    const broken = '44444444-4444-4444-8444-444444444444.json';
    await writeFile(join(harness.dataDir, 'activities', broken), '{ "id": ');

    await harness.restart();
    expect(harness.loadReport).toEqual({ loaded: 1, skippedFiles: [broken] });
    expect(harness.activities.getById(kept.id)?.code).toBe(kept.code);
  });
});
