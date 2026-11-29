import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/** repo 根目錄 `tests/fixtures/guided-notes/` 下的測試資料（兩組共用，見該資料夾的 README）。 */
export function fixturePath(fileName: string): string {
  return fileURLToPath(new URL(`../../../tests/fixtures/guided-notes/${fileName}`, import.meta.url));
}

const A1 = z.string().regex(/^[A-Z]+[1-9][0-9]*$/);
const Column = z.string().regex(/^[A-Z]+$/);

const ExpectedLayoutSchema = z.object({
  mode: z.enum(['header', 'marker']),
  headerRow: z.number().int().positive(),
  numberColumn: Column,
  questionColumn: Column.nullable(),
  answerColumn: Column,
  answerColumnEnd: Column,
});

const ExpectedQuestionSchema = z.object({
  number: z.number().int().positive(),
  rawNumber: z.union([z.number(), z.string()]),
  numberCell: A1,
  type: z.enum(['single', 'group']),
  subQuestions: z.array(z.object({ label: z.string().nullable(), labelCell: A1.nullable(), answerCell: A1 })).min(1),
});

const ExpectedFixtureSchema = z.discriminatedUnion('ok', [
  z.object({
    file: z.string(),
    sheet: z.string(),
    ok: z.literal(true),
    layout: ExpectedLayoutSchema,
    stats: z.object({
      questionCount: z.number().int(),
      singleCount: z.number().int(),
      groupCount: z.number().int(),
      answerCellCount: z.number().int(),
    }),
    questions: z.array(ExpectedQuestionSchema).min(1),
  }),
  z.object({
    file: z.string(),
    sheet: z.string(),
    ok: z.literal(false),
    layout: ExpectedLayoutSchema.nullable(),
    errors: z.array(z.object({ code: z.string(), cells: z.array(A1) })).min(1),
  }),
]);
export type ExpectedFixture = z.infer<typeof ExpectedFixtureSchema>;

const ExpectedFileSchema = z.object({
  version: z.literal(1),
  description: z.string(),
  fixtures: z.array(ExpectedFixtureSchema),
});

/** 讀取 `expected.json`：T1～T5 的預期解析結果（機器可讀版的 README「預期解析結果」）。 */
export function loadExpectedResults(): ExpectedFixture[] {
  const text = readFileSync(fixturePath('expected.json'), 'utf8');
  return ExpectedFileSchema.parse(JSON.parse(text)).fixtures;
}

/** repo 根目錄 `tests/fixtures/question-sets/` 下的題目集測試資料（002 起的活動測試共用，見該資料夾的 README）。 */
export function questionSetFixturePath(fileName: string): string {
  return fileURLToPath(new URL(`../../../tests/fixtures/question-sets/${fileName}`, import.meta.url));
}
