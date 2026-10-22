import { readFile } from 'node:fs/promises';
import { QuestionSetSchema } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { parseGuidedNotes } from '../../../src/guided-notes/parser';
import { XlsxSource } from '../../../src/guided-notes/xlsx-source';
import { fixturePath, questionSetFixturePath } from '../../helpers/fixtures';

/**
 * 002 起的活動測試共用的 T2 題目集（tests/fixtures/question-sets/T2-group.json）。
 * 001 的題目集格式或解析規則改變時，這個測試會失敗，提醒重新產生測試資料（002 research R-11）。
 */
describe('題目集測試資料 T2-group.json', () => {
  it('符合 001 的 QuestionSet 格式', async () => {
    const json: unknown = JSON.parse(await readFile(questionSetFixturePath('T2-group.json'), 'utf8'));
    const set = QuestionSetSchema.parse(json);
    expect(set.source).toMatchObject({ kind: 'xlsx', fileName: 'T2-group.xlsx', storedFile: `${set.id}.source.xlsx` });
    expect(set.stats).toEqual({ questionCount: 4, singleCount: 2, groupCount: 2, answerCellCount: 6 });
  });

  it('題目、表頭定位與統計和重新解析 T2-group.xlsx 的結果相同', async () => {
    const set = QuestionSetSchema.parse(JSON.parse(await readFile(questionSetFixturePath('T2-group.json'), 'utf8')));
    const workbook = await new XlsxSource('T2-group.xlsx', await readFile(fixturePath('T2-group.xlsx'))).readWorkbook();
    const sheet = workbook.sheets.find((candidate) => candidate.name === set.source.sheetName);
    expect(sheet).toBeDefined();
    const result = parseGuidedNotes(sheet!.grid);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(set.layout).toEqual(result.layout);
    expect(set.questions).toEqual(result.questions);
    expect(set.stats).toEqual(result.stats);
    expect(set.warnings).toEqual(result.warnings);
  });
});
