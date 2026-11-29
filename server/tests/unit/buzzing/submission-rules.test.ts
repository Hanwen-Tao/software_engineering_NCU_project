import type { Activity, ActivityEvent } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { type SubmissionInput, decideSubmission } from '../../../src/buzzing/submission-rules';
import { activityInPhase } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';

const running = activityInPhase('running');
const rejected = { kind: 'rejected', reason: 'ANSWER_EMPTY' } as const;

/** 預設：搶答中、沒有事件、第 1 組送出第 3 題（單題）。 */
function input(overrides: Partial<SubmissionInput> = {}): SubmissionInput {
  return { activity: running, events: [], groupId: 'g1', questionNumber: 3, answers: ['0'], ...overrides };
}

const reasonOf = (overrides: Partial<SubmissionInput>) => decideSubmission(input(overrides)).rejection?.reason ?? 'accepted';

describe('decideSubmission（003 research R-02、data-model「SubmissionOutcome」）', () => {
  describe('階段', () => {
    it('準備中 → SUBMISSION_NOT_OPEN；已結束 → SUBMISSION_CLOSED', () => {
      expect(decideSubmission(input({ activity: activityInPhase('preparing') })).rejection).toEqual({ reason: 'SUBMISSION_NOT_OPEN', details: null });
      expect(decideSubmission(input({ activity: activityInPhase('ended') })).rejection).toEqual({ reason: 'SUBMISSION_CLOSED', details: null });
    });
  });

  describe('時間到（006 FR-014、research R-07）', () => {
    const timer = { limitSeconds: 60, startedAt: '2026-11-03T06:05:00.000Z', endsAt: '2026-11-03T06:06:00.000Z', extensions: [] };
    const timed = activityInPhase('running', { timer });
    const at = (iso: string) => new Date(iso);

    it('收到時間早於結束時間點時照常處理；等於或晚於時拒收 TIME_UP、details 為空', () => {
      expect(reasonOf({ activity: timed, receivedAt: at('2026-11-03T06:05:59.999Z') })).toBe('accepted');
      expect(decideSubmission(input({ activity: timed, receivedAt: at('2026-11-03T06:06:00.000Z') })).rejection).toEqual({ reason: 'TIME_UP', details: null });
      expect(reasonOf({ activity: timed, receivedAt: at('2026-11-03T06:07:00.000Z') })).toBe('TIME_UP');
    });

    it('不限時的活動不檢查；已結束仍是 SUBMISSION_CLOSED；時間到排在題號檢查之前', () => {
      expect(reasonOf({ receivedAt: at('2026-11-03T09:00:00.000Z') })).toBe('accepted');
      expect(reasonOf({ activity: activityInPhase('ended', { timer }), receivedAt: at('2026-11-03T06:07:00.000Z') })).toBe('SUBMISSION_CLOSED');
      expect(reasonOf({ activity: timed, questionNumber: 9, receivedAt: at('2026-11-03T06:07:00.000Z') })).toBe('TIME_UP');
    });
  });

  describe('題號與本組已送出', () => {
    it('題號 5 不在本回合 → QUESTION_NOT_IN_ROUND，details 帶題號', () => {
      expect(decideSubmission(input({ questionNumber: 5 })).rejection).toEqual({ reason: 'QUESTION_NOT_IN_ROUND', details: { questionNumber: 5 } });
    });

    it('題目集有、但回合沒有的題號也不在本回合', () => {
      const partial: Activity = { ...running, rounds: [{ id: 'r1', order: 1, questionNumbers: [1, 2] }] };
      expect(reasonOf({ activity: partial, questionNumber: 3 })).toBe('QUESTION_NOT_IN_ROUND');
    });

    it('本組這題已有被接受的提交 → ALREADY_SUBMITTED，details.answer 是被接受的答案', () => {
      const events = [submissionEvent({ seq: 1, answers: [' 0 '] })];
      expect(decideSubmission(input({ events, answers: ['1'] })).rejection).toEqual({
        reason: 'ALREADY_SUBMITTED',
        details: { answer: { questionNumber: 3, answers: ['0'], submittedAt: events[0]!.receivedAt } },
      });
    });

    it('其他組被接受、本組被拒收、本組其他題被接受的紀錄都不算', () => {
      const events: ActivityEvent[] = [
        submissionEvent({ seq: 1, groupId: 'g2' }),
        submissionEvent({ seq: 2, outcome: rejected }),
        submissionEvent({ seq: 3, questionNumber: 4 }),
      ];
      expect(reasonOf({ events })).toBe('accepted');
    });
  });

  describe('判斷順序（research R-02 第 3 步）', () => {
    const accepted = [submissionEvent({ seq: 1 })];

    it('已結束且本組已送出 → SUBMISSION_CLOSED', () => {
      expect(reasonOf({ activity: activityInPhase('ended'), events: accepted })).toBe('SUBMISSION_CLOSED');
    });

    it('本組已送出且答案空白 → ALREADY_SUBMITTED', () => {
      expect(reasonOf({ events: accepted, answers: ['  '] })).toBe('ALREADY_SUBMITTED');
    });

    it('題號不在本回合且答案空白 → QUESTION_NOT_IN_ROUND', () => {
      expect(reasonOf({ questionNumber: 9, answers: [''] })).toBe('QUESTION_NOT_IN_ROUND');
    });

    it('數量不符且空白 → ANSWER_COUNT_MISMATCH（expected 2、actual 1）', () => {
      expect(decideSubmission(input({ questionNumber: 1, answers: [''] })).rejection).toEqual({
        reason: 'ANSWER_COUNT_MISMATCH',
        details: { expected: 2, actual: 1 },
      });
    });
  });

  describe('空白', () => {
    it('單題「 　\\n」→ ANSWER_EMPTY', () => {
      expect(decideSubmission(input({ answers: [' 　\n'] })).rejection).toEqual({ reason: 'ANSWER_EMPTY', details: null });
    });

    it('題組（1）（2）都空白 → GROUP_INCOMPLETE，列出兩個小題', () => {
      expect(decideSubmission(input({ questionNumber: 1, answers: ['', ' '] })).rejection).toEqual({
        reason: 'GROUP_INCOMPLETE',
        details: { missing: ['（1）', '（2）'] },
      });
    });

    it('只有（2）空白 → missing 只有（2）', () => {
      expect(decideSubmission(input({ questionNumber: 2, answers: ['演算法', '\t'] })).rejection).toEqual({
        reason: 'GROUP_INCOMPLETE',
        details: { missing: ['（2）'] },
      });
    });

    it('同時有空白與超過字數 → GROUP_INCOMPLETE', () => {
      expect(reasonOf({ questionNumber: 1, answers: ['字'.repeat(201), ''] })).toBe('GROUP_INCOMPLETE');
    });

    it('小題沒有標籤時以「第 n 小題」表示', () => {
      const activity = withoutLabels(running);
      expect(decideSubmission(input({ activity, questionNumber: 1, answers: ['CPU', ''] })).rejection).toEqual({
        reason: 'GROUP_INCOMPLETE',
        details: { missing: ['第 2 小題'] },
      });
    });
  });

  describe('字數', () => {
    it('單題 201 字 → ANSWER_TOO_LONG，label 為 null', () => {
      expect(decideSubmission(input({ answers: ['字'.repeat(201)] })).rejection).toEqual({
        reason: 'ANSWER_TOO_LONG',
        details: { max: 200, tooLong: [{ label: null, length: 201 }] },
      });
    });

    it('題組兩個小題都超過時兩個都列出，label 為小題標籤', () => {
      expect(decideSubmission(input({ questionNumber: 1, answers: ['a'.repeat(230), 'b'.repeat(201)] })).rejection).toEqual({
        reason: 'ANSWER_TOO_LONG',
        details: { max: 200, tooLong: [{ label: '（1）', length: 230 }, { label: '（2）', length: 201 }] },
      });
    });

    it('題組的小題沒有標籤時 label 為「第 n 小題」', () => {
      const activity = withoutLabels(running);
      expect(decideSubmission(input({ activity, questionNumber: 1, answers: ['CPU', 'x'.repeat(201)] })).rejection?.details).toEqual({
        max: 200,
        tooLong: [{ label: '第 2 小題', length: 201 }],
      });
    });

    it('去掉前後空白後剛好 200 字 → 接受', () => {
      expect(reasonOf({ answers: [`  ${'字'.repeat(200)}\n`] })).toBe('accepted');
    });
  });

  describe('接受', () => {
    it('raw 保留原文、normalized 只去掉前後空白；rejection 為 null', () => {
      const decision = decideSubmission(input({ questionNumber: 1, answers: [' CPU ', '作業 系統　'] }));
      expect(decision).toEqual({
        outcome: { kind: 'accepted' },
        answers: [
          { raw: ' CPU ', normalized: 'CPU' },
          { raw: '作業 系統　', normalized: '作業 系統' },
        ],
        rejection: null,
      });
    });

    it('被拒收時也保存原文與正規化後的答案', () => {
      const decision = decideSubmission(input({ questionNumber: 1, answers: [' CPU '] }));
      expect(decision.outcome).toEqual({ kind: 'rejected', reason: 'ANSWER_COUNT_MISMATCH' });
      expect(decision.answers).toEqual([{ raw: ' CPU ', normalized: 'CPU' }]);
    });

    it('不修改輸入（輸入已凍結）', () => {
      const events = Object.freeze([Object.freeze(submissionEvent({ seq: 1, groupId: 'g2' }))]);
      const frozen = deepFreeze(structuredClone(running));
      const answers = Object.freeze(['0']);
      expect(() => decideSubmission({ activity: frozen, events, groupId: 'g1', questionNumber: 3, answers })).not.toThrow();
      expect(decideSubmission({ activity: frozen, events, groupId: 'g1', questionNumber: 3, answers }).rejection).toBeNull();
    });
  });
});

/** 把 T2 的小題標籤全部拿掉（標籤格也一起拿掉，才符合 schema）。 */
function withoutLabels(activity: Activity): Activity {
  return {
    ...activity,
    questionSet: {
      ...activity.questionSet,
      questions: activity.questionSet.questions.map((question) => ({
        ...question,
        subQuestions: question.subQuestions.map((sub) => ({ ...sub, label: null, labelNumber: null, labelCell: null })),
      })),
    },
  };
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}
