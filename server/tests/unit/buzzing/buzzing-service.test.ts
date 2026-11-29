import { randomInt } from 'node:crypto';
import { type Activity, type ActivityEvent, TeacherSnapshotSchema } from '@buzzer/shared';
import type { SubmissionEvent } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { ActivityService } from '../../../src/activities/activity-service';
import { BuzzingService, type StudentMember } from '../../../src/buzzing/buzzing-service';
import type { ApiError } from '../../../src/http/api-error';
import { toApiError } from '../../../src/http/error-handler';
import { createLogger } from '../../../src/logger';
import { PresenceTracker } from '../../../src/realtime/presence';
import { SAMPLE_ACTIVITY_ID, SAMPLE_TEACHER_BY, activityInPhase } from '../../helpers/activity-sample';
import { SAMPLE_PARTICIPANT_ID, submissionEvent } from '../../helpers/event-sample';
import { FakeActivityRepository } from '../../helpers/fake-activity-repository';
import { FakeQuestionSetRepository } from '../../helpers/fake-question-set-repository';
import { RecordingBroadcaster } from '../../helpers/recording-broadcaster';

const TEACHER = { sessionId: SAMPLE_TEACHER_BY.teacherSessionId };
const RECEIVED_AT = new Date('2026-11-03T06:07:01.120Z');
const MEMBER: StudentMember = { activityId: SAMPLE_ACTIVITY_ID, groupId: 'g1', participantId: SAMPLE_PARTICIPANT_ID };

let idSequence = 0;
const newSubmissionId = () => (++idSequence).toString(16).padStart(32, 'a');

async function setup(initial: Activity = activityInPhase('running'), initialEvents: ActivityEvent[] = []) {
  const repository = new FakeActivityRepository([initial], { [initial.id]: initialEvents });
  const broadcaster = new RecordingBroadcaster();
  const lines: string[] = [];
  const logger = createLogger('info', { write: (chunk: string) => void lines.push(chunk) });
  const clock = () => new Date('2026-11-03T06:08:00.000Z');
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
  const buzzing = new BuzzingService({ activities, presence: new PresenceTracker(), clock, logger });
  const submit = (questionNumber: number, answers: string[], submissionId = newSubmissionId(), member = MEMBER) =>
    buzzing.submit(member, { questionNumber, answers, submissionId }, RECEIVED_AT);
  return { activities, buzzing, repository, broadcaster, lines, submit };
}

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    return toApiError(error);
  }
  throw new Error('預期要失敗');
}

describe('BuzzingService.submit（003 research R-02～R-05）', () => {
  it('被接受：附加 seq 1 的事件（收到時間、組別與分頁代碼取自加入資料），只廣播給老師與本組，回傳 MyAnswer', async () => {
    const { submit, repository, broadcaster } = await setup();
    const answer = await submit(3, [' 0 '], 'f'.repeat(32));
    expect(answer).toEqual({ questionNumber: 3, answers: ['0'], submittedAt: RECEIVED_AT.toISOString() });
    expect(repository.appends.map((append) => append.event)).toEqual([
      {
        kind: 'submission',
        seq: 1,
        receivedAt: RECEIVED_AT.toISOString(),
        submissionId: 'f'.repeat(32),
        groupId: 'g1',
        participantId: SAMPLE_PARTICIPANT_ID,
        questionNumber: 3,
        answers: [{ raw: ' 0 ', normalized: '0' }],
        outcome: { kind: 'accepted' },
      },
    ]);
    expect(broadcaster.records.map((record) => record.audience)).toEqual([{ teacherAndGroup: 'g1' }]);
  });

  it('被拒收：附加事件並丟出 ApiError（代碼、訊息、下一步、details），不廣播', async () => {
    const { submit, repository, broadcaster } = await setup();
    const error = await caught(submit(2, ['演算法', ' ']));
    expect(error.toBody()).toEqual({
      error: { code: 'GROUP_INCOMPLETE', message: '（2）還沒填。', hint: '全部小題都填好才能一起送出。', details: { missing: ['（2）'] } },
    });
    expect(repository.appends.map((append) => (append.event as SubmissionEvent).outcome)).toEqual([{ kind: 'rejected', reason: 'GROUP_INCOMPLETE' }]);
    expect(broadcaster.records).toEqual([]);
  });

  it('每種拒收的訊息與 details 依 contracts/realtime.md', async () => {
    const { submit } = await setup();
    await submit(3, ['0']);
    expect((await caught(submit(3, ['1']))).toBody().error).toEqual({
      code: 'ALREADY_SUBMITTED',
      message: '本組已送出，答案如下。',
      hint: '送出後不能修改，可以繼續作答其他題目。',
      details: { answer: { questionNumber: 3, answers: ['0'], submittedAt: RECEIVED_AT.toISOString() } },
    });
    expect((await caught(submit(9, ['0']))).toBody().error).toMatchObject({ code: 'QUESTION_NOT_IN_ROUND', message: '這一題不在本次搶答中。', details: { questionNumber: 9 } });
    expect((await caught(submit(1, ['CPU']))).toBody().error).toMatchObject({ code: 'ANSWER_COUNT_MISMATCH', details: { expected: 2, actual: 1 } });
    expect((await caught(submit(4, ['　']))).toBody().error).toEqual({ code: 'ANSWER_EMPTY', message: '答案不能空白。', hint: '請輸入答案後再送出。' });
    expect((await caught(submit(4, ['字'.repeat(230)]))).toBody().error).toEqual({
      code: 'ANSWER_TOO_LONG',
      message: '答案目前 230 字，最多 200 字。',
      hint: '請縮短答案後再送出。',
      details: { max: 200, tooLong: [{ label: null, length: 230 }] },
    });
    expect((await caught(submit(1, ['a'.repeat(230), 'b'.repeat(201)]))).message).toBe('（1）目前 230 字，最多 200 字。（2）目前 201 字，最多 200 字。');
    expect((await caught(submit(1, ['', '']))).message).toBe('（1）、（2）還沒填。');
  });

  it('準備中與已結束的訊息', async () => {
    const preparing = await setup(activityInPhase('preparing'));
    expect((await caught(preparing.submit(3, ['0']))).toBody().error).toEqual({ code: 'SUBMISSION_NOT_OPEN', message: '搶答還沒開始。', hint: '請等老師按「開始」後再送出。' });
    const ended = await setup(activityInPhase('ended'));
    expect((await caught(ended.submit(3, ['0']))).toBody().error).toEqual({ code: 'SUBMISSION_CLOSED', message: '搶答已結束，不能再送出。', hint: '結果會由老師公布。' });
    expect(ended.repository.appends).toHaveLength(1);
  });

  it('序號接在已有的事件之後，被拒收的也佔一個序號', async () => {
    const { submit, repository } = await setup(activityInPhase('running'), [submissionEvent({ seq: 1, groupId: 'g2' })]);
    await caught(submit(3, ['']));
    await submit(3, ['0']);
    expect(repository.appends.map((append) => append.event.seq)).toEqual([2, 3]);
  });

  it('寫入失敗時回覆 INTERNAL_ERROR，下一筆提交仍拿到同一個序號', async () => {
    const { submit, repository } = await setup();
    repository.failNextAppend = true;
    expect((await caught(submit(3, ['0']))).code).toBe('INTERNAL_ERROR');
    await submit(3, ['0']);
    expect(repository.appends.map((append) => append.event.seq)).toEqual([1]);
  });

  describe('網路重送（R-05、FR-010）', () => {
    it('同一個提交編號再送一次：回覆第一次的結果，不給新序號、不寫紀錄、不廣播', async () => {
      const { submit, repository, broadcaster } = await setup();
      const id = 'b'.repeat(32);
      const first = await submit(3, ['0'], id);
      // 重送時內容不同也一樣（只看編號）。
      expect(await submit(3, ['1'], id)).toEqual(first);
      expect(repository.appends).toHaveLength(1);
      expect(broadcaster.records).toHaveLength(1);
    });

    it('第一次被拒收時，重送回覆同樣的錯誤與 details，事件紀錄只有一筆', async () => {
      const { submit, repository } = await setup();
      const id = 'c'.repeat(32);
      const first = await caught(submit(2, ['演算法', ''], id));
      const again = await caught(submit(2, ['演算法', '堆疊'], id));
      expect(again.toBody()).toEqual(first.toBody());
      expect(repository.appends).toHaveLength(1);
    });

    it('第一次是「本組已送出」時，重送回覆同一份被接受的答案', async () => {
      const { submit } = await setup();
      await submit(3, ['0']);
      const id = 'd'.repeat(32);
      const first = await caught(submit(3, ['1'], id));
      expect((await caught(submit(3, ['1'], id))).toBody()).toEqual(first.toBody());
    });

    it('同一組以不同的提交編號再送一次相同內容：是新的一筆提交，回覆 ALREADY_SUBMITTED（有新的序號）', async () => {
      const { submit, repository } = await setup();
      await submit(3, ['0'], '1'.repeat(32));
      expect((await caught(submit(3, ['0'], '2'.repeat(32)))).code).toBe('ALREADY_SUBMITTED');
      expect(repository.appends.map((append) => [append.event.seq, (append.event as SubmissionEvent).outcome.kind])).toEqual([
        [1, 'accepted'],
        [2, 'rejected'],
      ]);
    });

    it('別組送來同一個提交編號：回覆 VALIDATION_ERROR，不回覆別組的答案、不寫紀錄', async () => {
      const { submit, repository } = await setup();
      const id = 'e'.repeat(32);
      await submit(3, ['0'], id);
      const error = await caught(submit(3, ['0'], id, { ...MEMBER, groupId: 'g2' }));
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(error.toBody())).not.toContain('"0"');
      expect(repository.appends).toHaveLength(1);
    });
  });

  it('log 只記錄活動、組別、題號、序號與結果，不含答案內容（憲章原則五）', async () => {
    const { submit, lines } = await setup();
    const secretAnswer = '這是不能寫進紀錄的答案';
    await submit(3, [secretAnswer]);
    await caught(submit(1, [secretAnswer, '']));
    await caught(submit(4, [`${secretAnswer}${'字'.repeat(200)}`]));
    const text = lines.join('');
    expect(text).not.toContain(secretAnswer);
    const records = lines.map((line) => JSON.parse(line) as Record<string, unknown>).filter((record) => record.msg === '已處理提交');
    expect(records.map((record) => [record.groupId, record.questionNumber, record.seq, record.outcome])).toEqual([
      ['g1', 3, 1, 'accepted'],
      ['g1', 1, 2, 'GROUP_INCOMPLETE'],
      ['g1', 4, 3, 'ANSWER_TOO_LONG'],
    ]);
  });
});

describe('BuzzingService.setQuestionText（FR-002、research R-09）', () => {
  it('準備中與搶答中：加入切換紀錄、revision + 1、廣播給所有人、回傳老師版快照', async () => {
    for (const phase of ['preparing', 'running'] as const) {
      const { buzzing, activities, broadcaster, repository } = await setup(activityInPhase(phase));
      const before = activities.getById(SAMPLE_ACTIVITY_ID)!;
      const snapshot = await buzzing.setQuestionText(SAMPLE_ACTIVITY_ID, true, TEACHER);
      expect(TeacherSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(snapshot.showQuestionText).toBe(true);
      const after = activities.getById(SAMPLE_ACTIVITY_ID)!;
      expect(after.revision).toBe(before.revision + 1);
      expect(after.questionTextToggles).toEqual([{ show: true, at: '2026-11-03T06:08:00.000Z', by: SAMPLE_TEACHER_BY }]);
      expect(repository.saves).toHaveLength(1);
      expect(broadcaster.records.map((record) => record.audience)).toEqual(['everyone']);

      await buzzing.setQuestionText(SAMPLE_ACTIVITY_ID, false, TEACHER);
      expect(activities.getById(SAMPLE_ACTIVITY_ID)?.questionTextToggles.map((toggle) => toggle.show)).toEqual([true, false]);
    }
  });

  it('與目前相同時不保存、不廣播，回覆目前的老師版快照', async () => {
    const { buzzing, broadcaster, repository } = await setup();
    const snapshot = await buzzing.setQuestionText(SAMPLE_ACTIVITY_ID, false, TEACHER);
    expect(snapshot.showQuestionText).toBe(false);
    expect(snapshot.revision).toBe(2);
    expect(repository.saves).toEqual([]);
    expect(broadcaster.records).toEqual([]);
  });

  it('已結束時回覆 ACTIVITY_ENDED', async () => {
    const { buzzing, repository } = await setup(activityInPhase('ended'));
    const error = await caught(buzzing.setQuestionText(SAMPLE_ACTIVITY_ID, true, TEACHER));
    expect(error.toBody()).toEqual({ error: { code: 'ACTIVITY_ENDED', message: '活動已結束，不能再切換。' } });
    expect(repository.saves).toEqual([]);
  });

  it('不存在的活動回覆 ACTIVITY_NOT_FOUND', async () => {
    const { buzzing } = await setup();
    expect((await caught(buzzing.setQuestionText('00000000-0000-4000-8000-00000000ffff', true, TEACHER))).code).toBe('ACTIVITY_NOT_FOUND');
  });
});
