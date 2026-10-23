import { randomInt } from 'node:crypto';
import type { Activity, ActivityEvent } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { ActivityService, type ActivityState, type Decision } from '../../../src/activities/activity-service';
import { ApiError } from '../../../src/http/api-error';
import { toApiError } from '../../../src/http/error-handler';
import { createLogger } from '../../../src/logger';
import { SAMPLE_ACTIVITY_ID, SAMPLE_TEACHER_BY, activityInPhase } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';
import { FakeActivityRepository } from '../../helpers/fake-activity-repository';
import { FakeQuestionSetRepository } from '../../helpers/fake-question-set-repository';
import { RecordingBroadcaster } from '../../helpers/recording-broadcaster';

async function setup(initial: Activity = activityInPhase('running'), initialEvents: ActivityEvent[] = []) {
  const repository = new FakeActivityRepository([initial], { [initial.id]: initialEvents });
  const broadcaster = new RecordingBroadcaster();
  const service = new ActivityService({
    repository,
    questionSets: new FakeQuestionSetRepository(),
    clock: () => new Date('2026-11-03T06:10:00.000Z'),
    newId: () => '00000000-0000-4000-8000-000000000001',
    randomInt,
    logger: createLogger('silent'),
    broadcaster,
  });
  await service.load();
  return { service, repository, broadcaster };
}

/** 附加下一筆事件、只送給老師與該組的 `decide`。 */
function appendNext(groupId = 'g1') {
  return (state: ActivityState): Decision<number> => {
    const seq = state.events.length + 1;
    return { change: { event: submissionEvent({ seq, groupId }), broadcast: { teacherAndGroup: groupId } }, result: seq };
  };
}

/** 失敗時轉成即時通道回覆的錯誤代碼（`activity-channel.ts` 以 `toApiError` 轉換）。 */
async function failureCode(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return toApiError(error).code;
  }
  throw new Error('預期要失敗');
}

describe('ActivityService.transact（003 research R-01、R-03）', () => {
  it('change 為 null 時不保存、不附加、不廣播，回傳 decide 的結果', async () => {
    const { service, repository, broadcaster } = await setup();
    const outcome = await service.transact(SAMPLE_ACTIVITY_ID, () => ({ change: null, result: 'nothing' }));
    expect(outcome).toEqual({ result: 'nothing', state: service.getState(SAMPLE_ACTIVITY_ID), broadcast: null });
    expect(repository.saves).toEqual([]);
    expect(repository.appends).toEqual([]);
    expect(broadcaster.records).toEqual([]);
  });

  it('附加事件：先寫進事件紀錄再廣播，之後 getState() 包含新事件', async () => {
    const { service, repository, broadcaster } = await setup();
    let appendedBeforeBroadcast = false;
    broadcaster.onBroadcast = (activity) => {
      appendedBeforeBroadcast = repository.events.get(activity.id)?.length === 1;
    };
    const outcome = await service.transact(SAMPLE_ACTIVITY_ID, appendNext('g2'));
    expect(appendedBeforeBroadcast).toBe(true);
    expect(outcome.result).toBe(1);
    expect(outcome.broadcast?.teacher.revision).toBe(3);
    expect(service.getState(SAMPLE_ACTIVITY_ID)?.events).toEqual([submissionEvent({ seq: 1, groupId: 'g2' })]);
    expect(outcome.state).toBe(service.getState(SAMPLE_ACTIVITY_ID));
    expect(repository.appends).toEqual([{ activityId: SAMPLE_ACTIVITY_ID, event: submissionEvent({ seq: 1, groupId: 'g2' }) }]);
    // 附加事件不改寫活動檔（research R-04）。
    expect(repository.saves).toEqual([]);
  });

  it('廣播對象原樣傳給廣播器；broadcast 為 null 時寫入但不廣播', async () => {
    const { service, repository, broadcaster } = await setup();
    await service.transact(SAMPLE_ACTIVITY_ID, appendNext('g3'));
    await service.transact(SAMPLE_ACTIVITY_ID, (state) => ({
      change: { event: submissionEvent({ seq: state.events.length + 1, outcome: { kind: 'rejected', reason: 'ANSWER_EMPTY' } }), broadcast: null },
      result: null,
    }));
    expect(broadcaster.records.map((record) => record.audience)).toEqual([{ teacherAndGroup: 'g3' }]);
    expect(repository.appends).toHaveLength(2);
  });

  it('事件的序號不是上一筆 + 1、或不符合 ActivityEventSchema 時回覆 INTERNAL_ERROR，沒有附加', async () => {
    const { service, repository, broadcaster } = await setup(activityInPhase('running'), [submissionEvent({ seq: 1 })]);
    for (const seq of [1, 3]) {
      const code = await failureCode(service.transact(SAMPLE_ACTIVITY_ID, () => ({ change: { event: submissionEvent({ seq }), broadcast: 'everyone' }, result: null })));
      expect(code).toBe('INTERNAL_ERROR');
    }
    const invalid = { ...submissionEvent({ seq: 2 }), submissionId: 'NOT-HEX' };
    const code = await failureCode(service.transact(SAMPLE_ACTIVITY_ID, () => ({ change: { event: invalid, broadcast: 'everyone' }, result: null })));
    expect(code).toBe('INTERNAL_ERROR');
    expect(repository.appends).toEqual([]);
    expect(broadcaster.records).toEqual([]);
    expect(service.getState(SAMPLE_ACTIVITY_ID)?.events).toHaveLength(1);
  });

  it('寫入失敗時回覆 INTERNAL_ERROR、記憶體不變、不廣播；下一次看到的事件數不變', async () => {
    const { service, repository, broadcaster } = await setup();
    repository.failNextAppend = true;
    expect(await failureCode(service.transact(SAMPLE_ACTIVITY_ID, appendNext()))).toBe('INTERNAL_ERROR');
    expect(service.getState(SAMPLE_ACTIVITY_ID)?.events).toEqual([]);
    expect(broadcaster.records).toEqual([]);
    const outcome = await service.transact(SAMPLE_ACTIVITY_ID, appendNext());
    expect(outcome.result).toBe(1);
  });

  it('保存活動：以 ActivitySchema 驗證後保存；不符合時回覆 INTERNAL_ERROR，什麼都不寫', async () => {
    const { service, repository, broadcaster } = await setup();
    const decide = (state: ActivityState): Decision<null> => {
      const activity: Activity = {
        ...state.activity,
        revision: state.activity.revision + 1,
        questionTextToggles: [{ show: true, at: '2026-11-03T06:10:00.000Z', by: SAMPLE_TEACHER_BY }],
      };
      return { change: { activity, broadcast: 'everyone' }, result: null };
    };
    await service.transact(SAMPLE_ACTIVITY_ID, decide);
    expect(repository.saves.map((saved) => saved.questionTextToggles.length)).toEqual([1]);
    expect(service.getById(SAMPLE_ACTIVITY_ID)?.revision).toBe(3);
    expect(broadcaster.records.map((record) => record.audience)).toEqual(['everyone']);

    // 第一筆是「隱藏」：不符合「show 從 true 開始交替」。
    const invalid = (state: ActivityState): Decision<null> => ({
      change: { activity: { ...state.activity, questionTextToggles: [{ show: false, at: '2026-11-03T06:10:00.000Z', by: SAMPLE_TEACHER_BY }] }, broadcast: 'everyone' },
      result: null,
    });
    expect(await failureCode(service.transact(SAMPLE_ACTIVITY_ID, invalid))).toBe('INTERNAL_ERROR');
    expect(repository.saves).toHaveLength(1);
    expect(broadcaster.records).toHaveLength(1);
  });

  it('同時有 activity 與 event 時是程式錯誤（INTERNAL_ERROR），什麼都不寫', async () => {
    const { service, repository, broadcaster } = await setup();
    const code = await failureCode(
      service.transact(SAMPLE_ACTIVITY_ID, (state) => ({ change: { activity: state.activity, event: submissionEvent({ seq: 1 }), broadcast: 'everyone' }, result: null })),
    );
    expect(code).toBe('INTERNAL_ERROR');
    expect(repository.saves).toEqual([]);
    expect(repository.appends).toEqual([]);
    expect(broadcaster.records).toEqual([]);
  });

  it('decide 丟出 ApiError 時原樣傳出，什麼都不寫', async () => {
    const { service, repository } = await setup();
    const error = new ApiError('SUBMISSION_CLOSED', '已結束');
    await expect(service.transact(SAMPLE_ACTIVITY_ID, () => { throw error; })).rejects.toBe(error);
    expect(repository.appends).toEqual([]);
  });

  it('不存在的活動回覆 ACTIVITY_NOT_FOUND', async () => {
    const { service } = await setup();
    expect(await failureCode(service.transact('00000000-0000-4000-8000-00000000ffff', appendNext()))).toBe('ACTIVITY_NOT_FOUND');
  });

  it('同一個活動的 transact 依送入順序執行，後一個的 decide 看到前一個附加的事件', async () => {
    const { service } = await setup();
    const seen: number[] = [];
    const record = (state: ActivityState) => {
      seen.push(state.events.length);
      return appendNext()(state);
    };
    // 不 await 就連續送入三個。
    const outcomes = await Promise.all([service.transact(SAMPLE_ACTIVITY_ID, record), service.transact(SAMPLE_ACTIVITY_ID, record), service.transact(SAMPLE_ACTIVITY_ID, record)]);
    expect(outcomes.map((outcome) => outcome.result)).toEqual([1, 2, 3]);
    expect(seen).toEqual([0, 1, 2]);
  });

  it('前一個失敗不影響佇列中的下一個', async () => {
    const { service, repository } = await setup();
    repository.failNextAppend = true;
    const [first, second] = await Promise.allSettled([service.transact(SAMPLE_ACTIVITY_ID, appendNext()), service.transact(SAMPLE_ACTIVITY_ID, appendNext())]);
    expect(first.status).toBe('rejected');
    expect(second).toMatchObject({ status: 'fulfilled', value: { result: 1 } });
  });

  it('load() 讀回儲存庫中的事件', async () => {
    const events = [submissionEvent({ seq: 1 }), submissionEvent({ seq: 2, groupId: 'g2' })];
    const { service } = await setup(activityInPhase('ended'), events);
    expect(service.getState(SAMPLE_ACTIVITY_ID)).toEqual({ activity: activityInPhase('ended'), events });
  });
});
