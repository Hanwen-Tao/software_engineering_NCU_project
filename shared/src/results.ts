import { z } from 'zod';
import { GroupIdSchema } from './activity';

/**
 * 004 的公開結果（data-model「PublicQuestionResult」、research R-02）：學生頁與大螢幕看到的每題結果。
 * 只有成功組附上答案，其他組只有組別代碼與原始順位（R8、FR-002、FR-022）；伺服器產生時就去掉非成功組的答案，
 * strict schema 保證沒有多出的欄位（SC-007）。`ranking` 是空陣列就是「沒有組別送出」。
 */
export const PublicQuestionResultSchema = z
  .strictObject({
    questionNumber: z.number().int().positive(),
    /** 成功組與它正規化後的答案（依小題順序）；沒有成功組時為 `null`。 */
    winner: z.strictObject({ groupId: GroupIdSchema, answers: z.array(z.string()) }).nullable(),
    /** 所有被接受提交的組（含成功組），依原始順位；沒有答案。 */
    ranking: z.array(
      z.strictObject({
        groupId: GroupIdSchema,
        position: z.number().int().positive(),
        /** 006：老師判錯時才有（FR-004）。 */
        judgedWrong: z.literal(true).optional(),
      }),
    ),
    /** 有提交但沒有成功組時的原因（005 的句子）；其他情況為 `null`。 */
    noWinnerNote: z.string().nullable(),
  })
  .refine((result) => result.winner === null || result.ranking.some((entry) => entry.groupId === result.winner?.groupId), {
    message: '成功組必須出現在順位清單中',
    path: ['winner'],
  })
  .refine((result) => result.winner === null || result.noWinnerNote === null, { message: '有成功組時沒有「沒有成功組」的原因', path: ['noWinnerNote'] });
export type PublicQuestionResult = z.infer<typeof PublicQuestionResultSchema>;

/** 大螢幕「搶答中」每題已送出的組數（E4-3、FR-021）：只計被接受的提交，不含組名、答案與順位。 */
export const SubmittedCountSchema = z.strictObject({
  questionNumber: z.number().int().positive(),
  count: z.number().int().nonnegative(),
});
export type SubmittedCount = z.infer<typeof SubmittedCountSchema>;

/** 沒有任何被接受提交的題目在結果頁、學生頁、大螢幕、CSV 與匯出預覽中的標示（FR-001、FR-015）。 */
export const NO_SUBMISSION_TEXT = '沒有組別送出';
