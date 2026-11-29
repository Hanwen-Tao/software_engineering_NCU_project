import { randomInt } from 'node:crypto';
import { type Activity, ActivitySchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { ActivityService } from '../../../src/activities/activity-service';
import { FairnessService } from '../../../src/fairness/fairness-service';
import type { ApiError } from '../../../src/http/api-error';
import { toApiError } from '../../../src/http/error-handler';
import { createLogger } from '../../../src/logger';
import { PresenceTracker } from '../../../src/realtime/presence';
import { SAMPLE_ACTIVITY_ID, SAMPLE_TEACHER_BY, activityInPhase } from '../../helpers/activity-sample';
import { FakeActivityRepository } from '../../helpers/fake-activity-repository';
import { FakeQuestionSetRepository } from '../../helpers/fake-question-set-repository';
import { RecordingBroadcaster } from '../../helpers/recording-broadcaster';

const TEACHER = { sessionId: SAMPLE_TEACHER_BY.teacherSessionId };
const NOW = '2026-11-03T06:02:00.000Z';

async function setup(initial: Activity = activityInPhase('preparing')) {
  const repository = new FakeActivityRepository([initial]);
  const broadcaster = new RecordingBroadcaster();
  const lines: string[] = [];
  const logger = createLogger('info', { write: (chunk: string) => void lines.push(chunk) });
  const clock = () => new Date(NOW);
  const activities = new ActivityService({
    repository,
    questionSets: new FakeQuestionSetRepository(),
    clock,
    newId: () => '00000000-0000-4000-8000-000000000001',
    randomInt,
    logger,
    broadcaster,
  });
  await activities.load();
  const fairness = new FairnessService({ activities, presence: new PresenceTracker(), clock, logger });
  return { activities, fairness, repository, broadcaster, lines };
}

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return toApiError(error);
  }
  throw new Error('預期要失敗');
}

describe('FairnessService.setRankingRule（005 FR-002、contracts/realtime.md）', () => {
  it('準備中改成均分上限：保存一次、寫一筆紀錄、revision + 1、廣播給所有人、回傳老師版快照', async () => {
    const { fairness, activities, repository, broadcaster } = await setup();
    const snapshot = await fairness.setRankingRule(SAMPLE_ACTIVITY_ID, 'cap', TEACHER);

    expect(TeacherSnapshotSchema.parse(snapshot)).toEqual(snapshot);
    // T2 有 4 題、範例活動有 4 組：上限 ⌈4 ÷ 4⌉ = 1。
    expect(snapshot.rankingRule).toEqual({ id: 'cap', cap: 1 });
    expect(snapshot.revision).toBe(2);
    const after = activities.getById(SAMPLE_ACTIVITY_ID)!;
    expect(after.rankingRule).toBe('cap');
    expect(after.revision).toBe(2);
    expect(after.rankingRuleChanges).toEqual([{ from: 'speed', to: 'cap', at: NOW, by: SAMPLE_TEACHER_BY }]);
    expect(repository.saves).toHaveLength(1);
    expect(ActivitySchema.parse(repository.saves[0])).toEqual(after);
    expect(broadcaster.records.map((record) => record.audience)).toEqual(['everyone']);
  });

  it('改了再改回：紀錄兩筆、規則回到純速度', async () => {
    const { fairness, activities, repository } = await setup();
    await fairness.setRankingRule(SAMPLE_ACTIVITY_ID, 'cap', TEACHER);
    const snapshot = await fairness.setRankingRule(SAMPLE_ACTIVITY_ID, 'speed', TEACHER);
    expect(snapshot.rankingRule).toEqual({ id: 'speed', cap: null });
    const after = activities.getById(SAMPLE_ACTIVITY_ID)!;
    expect(after.rankingRule).toBe('speed');
    expect(after.rankingRuleChanges.map(({ from, to }) => [from, to])).toEqual([
      ['speed', 'cap'],
      ['cap', 'speed'],
    ]);
    expect(after.revision).toBe(3);
    expect(repository.saves).toHaveLength(2);
  });

  it('與目前相同：不保存、不廣播，回傳目前的老師版快照', async () => {
    const { fairness, repository, broadcaster } = await setup(activityInPhase('preparing', { rankingRule: 'cap' }));
    const snapshot = await fairness.setRankingRule(SAMPLE_ACTIVITY_ID, 'cap', TEACHER);
    expect(snapshot.rankingRule).toEqual({ id: 'cap', cap: 1 });
    expect(snapshot.revision).toBe(1);
    expect(repository.saves).toEqual([]);
    expect(broadcaster.records).toEqual([]);
  });

  it('搶答中與已結束：RANKING_RULE_LOCKED（訊息與下一步），不保存、不廣播', async () => {
    for (const phase of ['running', 'ended'] as const) {
      const { fairness, activities, repository, broadcaster } = await setup(activityInPhase(phase));
      const before = activities.getById(SAMPLE_ACTIVITY_ID);
      const error = await caught(fairness.setRankingRule(SAMPLE_ACTIVITY_ID, 'cap', TEACHER));
      expect(error.status).toBe(409);
      expect(error.toBody()).toEqual({
        error: {
          code: 'RANKING_RULE_LOCKED',
          message: '搶答開始後不能更改規則。',
          hint: '規則只能在「準備中」更改，這次活動會繼續使用目前的規則。',
        },
      });
      expect(activities.getById(SAMPLE_ACTIVITY_ID)).toEqual(before);
      expect(repository.saves).toEqual([]);
      expect(broadcaster.records).toEqual([]);
    }
  });

  it('搶答中送出與目前相同的規則也回覆 RANKING_RULE_LOCKED', async () => {
    const { fairness } = await setup(activityInPhase('running'));
    expect((await caught(fairness.setRankingRule(SAMPLE_ACTIVITY_ID, 'speed', TEACHER))).code).toBe('RANKING_RULE_LOCKED');
  });

  it('不存在的活動：ACTIVITY_NOT_FOUND', async () => {
    const { fairness } = await setup();
    expect((await caught(fairness.setRankingRule('00000000-0000-4000-8000-00000000ffff', 'cap', TEACHER))).code).toBe('ACTIVITY_NOT_FOUND');
  });

  it('保存失敗：INTERNAL_ERROR，記憶體不變、不廣播', async () => {
    const { fairness, activities, repository, broadcaster } = await setup();
    const before = activities.getById(SAMPLE_ACTIVITY_ID);
    repository.failNextSave = true;
    expect((await caught(fairness.setRankingRule(SAMPLE_ACTIVITY_ID, 'cap', TEACHER))).code).toBe('INTERNAL_ERROR');
    expect(activities.getById(SAMPLE_ACTIVITY_ID)).toEqual(before);
    expect(broadcaster.records).toEqual([]);
  });

  it('log 只記錄活動、規則代碼與 revision', async () => {
    const { fairness, lines } = await setup();
    await fairness.setRankingRule(SAMPLE_ACTIVITY_ID, 'cap', TEACHER);
    const entry = lines.map((line) => JSON.parse(line) as Record<string, unknown>).find((line) => line.msg === '排名規則已更改');
    expect(entry).toMatchObject({ activityId: SAMPLE_ACTIVITY_ID, from: 'speed', to: 'cap', revision: 2 });
    expect(JSON.stringify(entry)).not.toContain(TEACHER.sessionId);
  });
});
