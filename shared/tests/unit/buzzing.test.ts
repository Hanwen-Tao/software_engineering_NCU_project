import { describe, expect, it } from 'vitest';
import { ActivityEventSchema, RejectReasonSchema, SetQuestionTextRequestSchema, SubmitAnswerRequestSchema } from '../../src';

const ID = '5f0c1d2e3b4a4c5d8e9f0a1b2c3d4e5f';
const PARTICIPANT = '9a1b2c3d4e5f60718293a4b5c6d7e8f9';
const request = (overrides: Record<string, unknown> = {}) => ({ questionNumber: 1, answers: ['CPU'], submissionId: ID, ...overrides });

describe('student:submit 的內容（003 research R-02）', () => {
  it('題號必須是正整數', () => {
    expect(SubmitAnswerRequestSchema.safeParse(request()).success).toBe(true);
    for (const questionNumber of [0, 1.5, '1']) {
      expect(SubmitAnswerRequestSchema.safeParse(request({ questionNumber })).success).toBe(false);
    }
  });

  it('答案 1～50 個，每個最多 1,000 個 UTF-16 字元', () => {
    expect(SubmitAnswerRequestSchema.safeParse(request({ answers: [] })).success).toBe(false);
    expect(SubmitAnswerRequestSchema.safeParse(request({ answers: Array(50).fill('a') })).success).toBe(true);
    expect(SubmitAnswerRequestSchema.safeParse(request({ answers: Array(51).fill('a') })).success).toBe(false);
    expect(SubmitAnswerRequestSchema.safeParse(request({ answers: ['a'.repeat(1000)] })).success).toBe(true);
    expect(SubmitAnswerRequestSchema.safeParse(request({ answers: ['a'.repeat(1001)] })).success).toBe(false);
    expect(SubmitAnswerRequestSchema.safeParse(request({ answers: [42] })).success).toBe(false);
  });

  it('提交編號是 32 個小寫十六進位字元', () => {
    for (const submissionId of [ID.slice(1), `${ID}0`, ID.toUpperCase(), `${ID.slice(0, 31)}g`]) {
      expect(SubmitAnswerRequestSchema.safeParse(request({ submissionId })).success).toBe(false);
    }
  });
});

describe('事件紀錄（003 data-model）', () => {
  const accepted = {
    kind: 'submission',
    seq: 41,
    receivedAt: '2026-11-03T06:07:01.120Z',
    submissionId: ID,
    groupId: 'g2',
    participantId: PARTICIPANT,
    questionNumber: 1,
    answers: [
      { raw: ' CPU', normalized: 'CPU' },
      { raw: '作業系統', normalized: '作業系統' },
    ],
    outcome: { kind: 'accepted' },
  };
  const rejected = {
    ...accepted,
    seq: 43,
    receivedAt: '2026-11-03T06:07:02.004Z',
    submissionId: '7c3d1d2e3b4a4c5d8e9f0a1b2c3d4e5f',
    groupId: 'g1',
    participantId: '2e4f2c3d4e5f60718293a4b5c6d7e8f9',
    answers: [
      { raw: 'GPU', normalized: 'GPU' },
      { raw: 'OS', normalized: 'OS' },
    ],
    outcome: { kind: 'rejected', reason: 'ALREADY_SUBMITTED' },
  };

  it('data-model 的兩行範例通過驗證', () => {
    expect(ActivityEventSchema.safeParse(accepted).success).toBe(true);
    expect(ActivityEventSchema.safeParse(rejected).success).toBe(true);
  });

  it('拒收原因恰好是 data-model 的 8 種，加上 006 的時間到', () => {
    expect(RejectReasonSchema.options).toEqual([
      'SUBMISSION_NOT_OPEN',
      'SUBMISSION_CLOSED',
      'TIME_UP',
      'QUESTION_NOT_IN_ROUND',
      'ALREADY_SUBMITTED',
      'ANSWER_COUNT_MISMATCH',
      'ANSWER_EMPTY',
      'GROUP_INCOMPLETE',
      'ANSWER_TOO_LONG',
    ]);
  });

  it('接受的結果不能帶拒收原因；序號從 1 起；未知的事件種類失敗', () => {
    expect(ActivityEventSchema.safeParse({ ...accepted, outcome: { kind: 'accepted', reason: 'ANSWER_EMPTY' } }).success).toBe(false);
    expect(ActivityEventSchema.safeParse({ ...accepted, seq: 0 }).success).toBe(false);
    expect(ActivityEventSchema.safeParse({ ...accepted, kind: 'judgement' }).success).toBe(false);
    expect(ActivityEventSchema.safeParse({ ...accepted, groupId: 'g11' }).success).toBe(false);
  });
});

describe('teacher:set-question-text 的內容', () => {
  it('show 必須是 boolean', () => {
    expect(SetQuestionTextRequestSchema.safeParse({ activityId: 'a', show: true }).success).toBe(true);
    expect(SetQuestionTextRequestSchema.safeParse({ activityId: 'a', show: 'true' }).success).toBe(false);
  });
});
