import { z } from 'zod';
import { CellRefSchema } from './cell-ref';

/**
 * 學習單解析的共用型別（data-model.md）。伺服器的解析器產生這些資料，
 * 匯入預覽 API 與題目集檔案也直接使用，前後端共用同一份定義（research R-07）。
 */

const PositiveInt = z.number().int().positive();
const NonNegativeInt = z.number().int().nonnegative();

/** 儲存格的值。空字串一律存成 `null`；日期為序列數值；公式取計算結果。 */
export const CellValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
export type CellValue = z.infer<typeof CellValueSchema>;

/** 表頭定位：表頭模式，或 `{{答}}` 標記模式（FR-014）。 */
export const HeaderLayoutSchema = z
  .object({
    mode: z.enum(['header', 'marker']),
    headerRow: PositiveInt,
    numberColumn: PositiveInt,
    questionColumn: PositiveInt.nullable(),
    answerColumn: PositiveInt,
    answerColumnEnd: PositiveInt,
  })
  .refine((layout) => layout.answerColumnEnd >= layout.answerColumn, {
    message: 'answerColumnEnd 不可小於 answerColumn',
    path: ['answerColumnEnd'],
  });
export type HeaderLayout = z.infer<typeof HeaderLayoutSchema>;

/** 題型：單題只有一個小題，題組有兩個以上（Q6、FR-012）。 */
export const QuestionTypeSchema = z.enum(['single', 'group']);
export type QuestionType = z.infer<typeof QuestionTypeSchema>;

export const SubQuestionSchema = z
  .object({
    order: PositiveInt,
    label: z.string().nullable(),
    labelNumber: z.number().nullable(),
    labelCell: CellRefSchema.nullable(),
    answerCell: CellRefSchema,
    originalValue: CellValueSchema,
    description: z.string().nullable(),
  })
  .refine((sub) => (sub.label === null) === (sub.labelCell === null), {
    message: '有標籤時必須有標籤格，沒有標籤時標籤格必須為 null',
    path: ['labelCell'],
  })
  .refine((sub) => sub.label !== null || sub.labelNumber === null, {
    message: '沒有標籤時 labelNumber 必須為 null',
    path: ['labelNumber'],
  });
export type SubQuestion = z.infer<typeof SubQuestionSchema>;

export const QuestionSchema = z
  .object({
    number: PositiveInt,
    rawNumber: CellValueSchema,
    numberCell: CellRefSchema,
    type: QuestionTypeSchema,
    description: z.string(),
    subQuestions: z.array(SubQuestionSchema).min(1),
  })
  .refine((question) => question.type === (question.subQuestions.length === 1 ? 'single' : 'group'), {
    message: '一個小題是 single，兩個以上是 group',
    path: ['type'],
  })
  .refine((question) => question.subQuestions.every((sub, index) => sub.order === index + 1), {
    message: '小題的 order 必須從 1 起依序遞增',
    path: ['subQuestions'],
  });
export type Question = z.infer<typeof QuestionSchema>;

/** 解析訊息的代碼（data-model.md 的表格）。 */
export const IssueCodeSchema = z.enum([
  'HEADER_NOT_FOUND',
  'NO_QUESTIONS',
  'DUPLICATE_NUMBER',
  'NUMBER_GAP',
  'ANSWER_HAS_CONTENT',
  'EMPTY_DESCRIPTION',
  'NO_QUESTION_COLUMN',
  'UNRECOGNIZED_NUMBER',
  'ORPHAN_ROW',
  'ORPHAN_MARKER',
  'QUESTION_WITHOUT_MARKER',
]);
export type IssueCode = z.infer<typeof IssueCodeSchema>;

export const ParseIssueSchema = z.object({
  code: IssueCodeSchema,
  severity: z.enum(['error', 'warning']),
  /** 給老師看的繁體中文訊息：發生什麼事與下一步（憲章原則八）。 */
  message: z.string().min(1),
  cells: z.array(CellRefSchema),
});
export type ParseIssue = z.infer<typeof ParseIssueSchema>;

export const ParseErrorSchema = ParseIssueSchema.extend({ severity: z.literal('error') });
export type ParseError = z.infer<typeof ParseErrorSchema>;
export const ParseWarningSchema = ParseIssueSchema.extend({ severity: z.literal('warning') });
export type ParseWarning = z.infer<typeof ParseWarningSchema>;

export const ParseStatsSchema = z.object({
  questionCount: NonNegativeInt,
  singleCount: NonNegativeInt,
  groupCount: NonNegativeInt,
  answerCellCount: NonNegativeInt,
});
export type ParseStats = z.infer<typeof ParseStatsSchema>;

/** 解析結果：以 `ok` 區分成功與失敗；失敗時沒有題目清單（FR-016）。 */
export const ParseResultSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    layout: HeaderLayoutSchema,
    questions: z.array(QuestionSchema).min(1),
    warnings: z.array(ParseWarningSchema),
    stats: ParseStatsSchema,
  }),
  z.object({
    ok: z.literal(false),
    layout: HeaderLayoutSchema.nullable(),
    errors: z.array(ParseErrorSchema).min(1),
    warnings: z.array(ParseWarningSchema),
  }),
]);
export type ParseResult = z.infer<typeof ParseResultSchema>;
export type ParseSuccess = Extract<ParseResult, { ok: true }>;
export type ParseFailure = Extract<ParseResult, { ok: false }>;
