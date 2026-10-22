import { z } from 'zod';
import { HeaderLayoutSchema, ParseStatsSchema, ParseWarningSchema, QuestionSchema } from './guided-notes';

/**
 * 題目集（data-model.md 的 QuestionSet）：保存成 `<DATA_DIR>/question-sets/<id>.json`，
 * 讀檔時以這裡的 schema 驗證；002 選用、004 匯出都依這份定義。
 */

/** 題目集名稱：去除前後空白後 1～100 字（以字元計算，不是 UTF-16 單位）。 */
export const QuestionSetNameSchema = z
  .string()
  .trim()
  .refine((name) => name.length > 0, { message: '名稱不可空白' })
  .refine((name) => [...name].length <= 100, { message: '名稱最多 100 字' });

export const SourceInfoSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('google'),
    spreadsheetId: z.string().min(1),
    spreadsheetTitle: z.string(),
    sheetName: z.string().min(1),
    /** Google 的工作表代碼（gid）。 */
    sheetId: z.number().int().nonnegative(),
  }),
  z.object({
    kind: z.literal('xlsx'),
    /** 上傳時的檔名。 */
    fileName: z.string().min(1),
    sheetName: z.string().min(1),
    /** 保存的原始檔名，例如 `<編號>.source.xlsx`。 */
    storedFile: z.string().min(1),
  }),
]);
export type SourceInfo = z.infer<typeof SourceInfoSchema>;

export const QuestionSetSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: z.uuid(),
    name: QuestionSetNameSchema,
    importedAt: z.iso.datetime(),
    source: SourceInfoSchema,
    layout: HeaderLayoutSchema,
    questions: z.array(QuestionSchema).min(1),
    stats: ParseStatsSchema,
    warnings: z.array(ParseWarningSchema),
  })
  .superRefine((set, ctx) => {
    const seen = new Set<number>();
    set.questions.forEach((question, index) => {
      if (seen.has(question.number)) {
        ctx.addIssue({
          code: 'custom',
          message: `題號 ${question.number} 重複`,
          path: ['questions', index, 'number'],
        });
      }
      seen.add(question.number);

      // 所有位置都必須在來源的同一張工作表（004 依這些位置寫回）。
      const cells = [
        question.numberCell,
        ...question.subQuestions.flatMap((sub) => (sub.labelCell === null ? [sub.answerCell] : [sub.answerCell, sub.labelCell])),
      ];
      if (cells.some((cell) => cell.sheet !== set.source.sheetName)) {
        ctx.addIssue({
          code: 'custom',
          message: `第 ${question.number} 題的儲存格不在工作表「${set.source.sheetName}」`,
          path: ['questions', index],
        });
      }
    });
  });
export type QuestionSet = z.infer<typeof QuestionSetSchema>;

/** 題目集清單的一筆（FR-023）。 */
export const QuestionSetSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  importedAt: z.iso.datetime(),
  sourceKind: z.enum(['google', 'xlsx']),
  sourceTitle: z.string(),
  sheetName: z.string(),
  questionCount: z.number().int().nonnegative(),
  groupCount: z.number().int().nonnegative(),
});
export type QuestionSetSummary = z.infer<typeof QuestionSetSummarySchema>;
