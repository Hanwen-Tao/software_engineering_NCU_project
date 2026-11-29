import { readFile } from 'node:fs/promises';
import { type CellRef, type HeaderLayout, type ParseResult, ParseResultSchema, columnToLetters } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { parseGuidedNotes } from '../../src/guided-notes/parser';
import { XlsxSource } from '../../src/guided-notes/xlsx-source';
import { fixturePath, loadExpectedResults } from '../helpers/fixtures';

/**
 * T1～T6 經 XlsxSource 與解析器的結果，與 tests/fixtures/guided-notes/expected.json 逐項比對（SC-001、SC-002）。
 * 不需要網路與憑證。
 */

function layoutInLetters(layout: HeaderLayout | null) {
  if (layout === null) return null;
  return {
    mode: layout.mode,
    headerRow: layout.headerRow,
    numberColumn: columnToLetters(layout.numberColumn),
    questionColumn: layout.questionColumn === null ? null : columnToLetters(layout.questionColumn),
    answerColumn: columnToLetters(layout.answerColumn),
    answerColumnEnd: columnToLetters(layout.answerColumnEnd),
  };
}

const a1 = (cell: CellRef) => cell.a1;

/** 把解析結果轉成 expected.json 的格式。 */
function toExpectedShape(result: ParseResult) {
  if (!result.ok) {
    return {
      ok: false,
      layout: layoutInLetters(result.layout),
      errors: result.errors.map((issue) => ({ code: issue.code, cells: issue.cells.map(a1) })),
    };
  }
  return {
    ok: true,
    layout: layoutInLetters(result.layout),
    stats: result.stats,
    questions: result.questions.map((question) => ({
      number: question.number,
      rawNumber: question.rawNumber,
      numberCell: question.numberCell.a1,
      type: question.type,
      subQuestions: question.subQuestions.map((sub) => ({
        label: sub.label,
        labelCell: sub.labelCell === null ? null : sub.labelCell.a1,
        answerCell: sub.answerCell.a1,
      })),
    })),
  };
}

describe('測試資料 T1～T6 的解析結果與 expected.json 完全相同', () => {
  it.each(loadExpectedResults())('$file', async (fixture) => {
    const workbook = await new XlsxSource(fixture.file, await readFile(fixturePath(fixture.file))).readWorkbook();
    const sheet = workbook.sheets.find((candidate) => candidate.name === fixture.sheet);
    expect(sheet, `找不到工作表「${fixture.sheet}」`).toBeDefined();

    const result = parseGuidedNotes(sheet!.grid);
    ParseResultSchema.parse(result);
    const { file: _file, sheet: _sheet, ...expected } = fixture;
    expect(toExpectedShape(result)).toEqual(expected);

    // 每個儲存格位置都在這張工作表（004 依這些位置寫回）。
    if (result.ok) {
      const cells = result.questions.flatMap((question) => [question.numberCell, ...question.subQuestions.map((sub) => sub.answerCell)]);
      expect(cells.every((cell) => cell.sheet === fixture.sheet)).toBe(true);
    }
  });

  it('T1～T4 與 T6 沒有錯誤也沒有警告', async () => {
    for (const file of ['T1-single.xlsx', 'T2-group.xlsx', 'T3-shifted.xlsx', 'T4-large.xlsx', 'T6-marker.xlsx']) {
      const workbook = await new XlsxSource(file, await readFile(fixturePath(file))).readWorkbook();
      const result = parseGuidedNotes(workbook.sheets[0]!.grid);
      expect(result.ok, file).toBe(true);
      expect(result.warnings, file).toEqual([]);
    }
  });
});
