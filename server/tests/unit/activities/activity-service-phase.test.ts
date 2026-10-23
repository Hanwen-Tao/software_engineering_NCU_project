import { randomInt } from 'node:crypto';
import type { Activity } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { ActivityService } from '../../../src/activities/activity-service';
import { ApiError } from '../../../src/http/api-error';
import { createLogger } from '../../../src/logger';
import { SAMPLE_ACTIVITY_ID, sampleActivity } from '../../helpers/activity-sample';
import { FakeActivityRepository } from '../../helpers/fake-activity-repository';
import { FakeQuestionSetRepository } from '../../helpers/fake-question-set-repository';
import { RecordingBroadcaster } from '../../helpers/recording-broadcaster';

const TEACHER = { sessionId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' };
const OTHER_TEACHER = { sessionId: '1b2c3d4e-5f60-4718-8293-a4b5c6d7e8f9' };

async function setup(initial: Activity = sampleActivity()) {
  const repository = new FakeActivityRepository([initial]);
  const broadcaster = new RecordingBroadcaster();
  let now = new Date('2026-11-03T06:05:12.345Z').getTime();
  const service = new ActivityService({
    repository,
    questionSets: new FakeQuestionSetRepository(),
    clock: () => new Date(now),
    newId: () => '00000000-0000-4000-8000-000000000001',
    randomInt,
    logger: createLogger('silent'),
    broadcaster,
  });
  await service.load();
  return {
    service,
    repository,
    broadcaster,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('預期要失敗');
}

describe('ActivityService.changePhase（FR-020、FR-023、R-06）', () => {
  it('開始：revision 加 1，加入切換紀錄（伺服器時間與老師頁面編號），先保存再廣播', async () => {
    const { service, repository, broadcaster } = await setup();
    broadcaster.onBroadcast = (activity) => {
      // 廣播時，檔案裡已經是新的版本。
      expect(repository.saved.get(activity.id)).toEqual(activity);
    };
    const result = await service.changePhase(SAMPLE_ACTIVITY_ID, 'running', TEACHER);
    const activity = service.getById(SAMPLE_ACTIVITY_ID);
    expect(activity).toMatchObject({ phase: 'running', revision: 2 });
    expect(activity?.transitions).toEqual([{ from: 'preparing', to: 'running', at: '2026-11-03T06:05:12.345Z', by: { kind: 'teacher', teacherSessionId: TEACHER.sessionId } }]);
    expect(broadcaster.broadcasts).toEqual([activity]);
    expect(result.teacher).toMatchObject({ phase: 'running', revision: 2 });
  });

  it('開始再結束：兩筆切換紀錄依時間排序，revision 為 3', async () => {
    const { service, advance } = await setup();
    await service.changePhase(SAMPLE_ACTIVITY_ID, 'running', TEACHER);
    advance(90_000);
    await service.changePhase(SAMPLE_ACTIVITY_ID, 'ended', OTHER_TEACHER);
    const activity = service.getById(SAMPLE_ACTIVITY_ID);
    expect(activity?.revision).toBe(3);
    expect(activity?.transitions.map((transition) => [transition.from, transition.to, transition.at, transition.by])).toEqual([
      ['preparing', 'running', '2026-11-03T06:05:12.345Z', { kind: 'teacher', teacherSessionId: TEACHER.sessionId }],
      ['running', 'ended', '2026-11-03T06:06:42.345Z', { kind: 'teacher', teacherSessionId: OTHER_TEACHER.sessionId }],
    ]);
  });

  it('不合法的切換：回傳規則錯誤，不保存、不廣播', async () => {
    const { service, repository, broadcaster } = await setup();
    expect((await caught(service.changePhase(SAMPLE_ACTIVITY_ID, 'ended', TEACHER))).code).toBe('PHASE_SKIPPED');
    expect(repository.saves).toEqual([]);
    expect(broadcaster.broadcasts).toEqual([]);
  });

  it('保存失敗：錯誤交給呼叫端，記憶體中的階段與版本號不變，不廣播', async () => {
    const { service, repository, broadcaster } = await setup();
    repository.failNextSave = true;
    await expect(service.changePhase(SAMPLE_ACTIVITY_ID, 'running', TEACHER)).rejects.toThrow('模擬的寫入失敗');
    expect(service.getById(SAMPLE_ACTIVITY_ID)).toMatchObject({ phase: 'preparing', revision: 1, transitions: [] });
    expect(broadcaster.broadcasts).toEqual([]);
    // 之後重試可以成功。
    await service.changePhase(SAMPLE_ACTIVITY_ID, 'running', TEACHER);
    expect(service.getById(SAMPLE_ACTIVITY_ID)?.revision).toBe(2);
  });

  it('兩個切換要求同時送入：只有一個成功，另一個為 PHASE_ALREADY_CURRENT', async () => {
    const { service, broadcaster } = await setup();
    const results = await Promise.allSettled([service.changePhase(SAMPLE_ACTIVITY_ID, 'running', TEACHER), service.changePhase(SAMPLE_ACTIVITY_ID, 'running', OTHER_TEACHER)]);
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected']);
    const rejected = results[1];
    expect(rejected?.status === 'rejected' && rejected.reason instanceof ApiError ? rejected.reason.code : null).toBe('PHASE_ALREADY_CURRENT');
    expect(service.getById(SAMPLE_ACTIVITY_ID)?.revision).toBe(2);
    expect(broadcaster.broadcasts).toHaveLength(1);
  });

  it('活動不存在 → ACTIVITY_NOT_FOUND', async () => {
    const { service } = await setup();
    expect((await caught(service.changePhase('99999999-9999-4999-8999-999999999999', 'running', TEACHER))).code).toBe('ACTIVITY_NOT_FOUND');
  });
});
