import { describe, expect, it } from 'vitest';
import { PublicQuestionResultSchema, SubmittedCountSchema, formatTaipeiIsoSeconds } from '../../src';

const result = {
  questionNumber: 1,
  winner: { groupId: 'g2', answers: ['CPU', '作業系統'] },
  ranking: [
    { groupId: 'g2', position: 1 },
    { groupId: 'g1', position: 2 },
  ],
  noWinnerNote: null,
};

describe('004 的公開結果（data-model「PublicQuestionResult」）', () => {
  it('只允許成功組的答案；其他組只有代碼與原始順位（strict，SC-007）', () => {
    expect(PublicQuestionResultSchema.safeParse(result).success).toBe(true);
    expect(PublicQuestionResultSchema.safeParse({ ...result, ranking: [{ groupId: 'g1', position: 2, answers: ['GPU'] }] }).success).toBe(false);
    for (const extra of [{ seq: 1 }, { finalPosition: 1 }, { entries: [] }]) {
      expect(PublicQuestionResultSchema.safeParse({ ...result, ...extra }).success).toBe(false);
      expect(PublicQuestionResultSchema.safeParse({ ...result, ranking: [{ groupId: 'g2', position: 1, ...extra }] }).success).toBe(false);
    }
    expect(PublicQuestionResultSchema.safeParse({ ...result, winner: { ...result.winner, submittedAt: '2026-11-29T06:00:00.000Z' } }).success).toBe(false);
  });

  it('成功組必須在順位清單中；有成功組時沒有「沒有成功組」的原因', () => {
    expect(PublicQuestionResultSchema.safeParse({ ...result, ranking: [{ groupId: 'g1', position: 1 }] }).success).toBe(false);
    expect(PublicQuestionResultSchema.safeParse({ ...result, noWinnerNote: '唯一送出的第 1 組已達上限 1 題' }).success).toBe(false);
    expect(PublicQuestionResultSchema.safeParse({ questionNumber: 4, winner: null, ranking: [], noWinnerNote: null }).success).toBe(true);
  });

  it('已送出組數不能是負數，也不能附上組別', () => {
    expect(SubmittedCountSchema.safeParse({ questionNumber: 1, count: 0 }).success).toBe(true);
    expect(SubmittedCountSchema.safeParse({ questionNumber: 1, count: -1 }).success).toBe(false);
    expect(SubmittedCountSchema.safeParse({ questionNumber: 1, count: 1, groupIds: ['g1'] }).success).toBe(false);
  });

  it('CSV 的送出時間：台灣時間、到秒、+08:00', () => {
    expect(formatTaipeiIsoSeconds(new Date('2026-11-27T13:47:01.123Z'))).toBe('2026-11-27T21:47:01+08:00');
  });
});
