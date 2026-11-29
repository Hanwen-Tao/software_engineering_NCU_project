import { readFile } from 'node:fs/promises';
import { lettersToColumn, parseA1 } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import type { CellGrid } from '../../../src/guided-notes/cell-grid';
import { XlsxSource } from '../../../src/guided-notes/xlsx-source';
import { type ExpectedFixture, fixturePath, loadExpectedResults } from '../../helpers/fixtures';

/**
 * 檢查 expected.json 本身和測試資料一致（不經過解析器）：題號格、標籤格、表頭真的在檔案裡的那些位置。
 * 避免預期結果打錯字，讓解析器的比對測試（Phase 3）失去意義。
 */

const fixtures = loadExpectedResults();

async function readGrid(fixture: ExpectedFixture): Promise<CellGrid> {
  const workbook = await new XlsxSource(fixture.file, await readFile(fixturePath(fixture.file))).readWorkbook();
  const sheet = workbook.sheets.find((candidate) => candidate.name === fixture.sheet);
  if (sheet === undefined) throw new Error(`${fixture.file} 沒有工作表「${fixture.sheet}」`);
  return sheet.grid;
}

function valueAt(grid: CellGrid, a1: string) {
  const { row, column } = parseA1(a1);
  return grid.value(row, column);
}

describe('expected.json', () => {
  it('涵蓋 README 列出的七份測試資料', () => {
    expect(fixtures.map((fixture) => fixture.file)).toEqual([
      'T1-single.xlsx',
      'T2-group.xlsx',
      'T3-shifted.xlsx',
      'T4-large.xlsx',
      'T5-errors-no-header.xlsx',
      'T5-errors-duplicate.xlsx',
      'T6-marker.xlsx',
    ]);
  });

  describe.each(fixtures.filter((fixture) => fixture.ok))('$file', (fixture) => {
    if (!fixture.ok) return;

    it('表頭列在預期的欄位寫著「題號」「題目」「作答」', async () => {
      const grid = await readGrid(fixture);
      const { headerRow, numberColumn, questionColumn, answerColumn } = fixture.layout;
      expect(grid.value(headerRow, lettersToColumn(numberColumn))).toBe('題號');
      expect(questionColumn === null ? null : grid.value(headerRow, lettersToColumn(questionColumn))).toBe('題目');
      expect(grid.value(headerRow, lettersToColumn(answerColumn))).toBe('作答');
      expect(grid.mergeAt(headerRow, lettersToColumn(answerColumn))?.right ?? lettersToColumn(answerColumn)).toBe(
        lettersToColumn(fixture.layout.answerColumnEnd),
      );
    });

    it('題號格的原值、標籤格的標籤與作答格的位置都和檔案一致', async () => {
      const grid = await readGrid(fixture);
      const answerStart = lettersToColumn(fixture.layout.answerColumn);
      const answerEnd = lettersToColumn(fixture.layout.answerColumnEnd);
      for (const question of fixture.questions) {
        expect(valueAt(grid, question.numberCell), `第 ${question.number} 題的題號格`).toBe(question.rawNumber);
        expect(parseA1(question.numberCell).column).toBe(lettersToColumn(fixture.layout.numberColumn));
        expect(question.type).toBe(question.subQuestions.length === 1 ? 'single' : 'group');
        for (const sub of question.subQuestions) {
          const answer = parseA1(sub.answerCell);
          expect(answer.column).toBeGreaterThanOrEqual(answerStart);
          expect(answer.column).toBeLessThanOrEqual(answerEnd);
          // 作答格是合併範圍時取左上角（Q5），而且匯入前是空白的。
          expect(grid.topLeft(answer.row, answer.column)).toEqual(answer);
          expect(valueAt(grid, sub.answerCell)).toBe(fixture.layout.mode === 'marker' ? '{{答}}' : null);
          if (sub.labelCell !== null) {
            expect(valueAt(grid, sub.labelCell)).toBe(sub.label);
            expect(parseA1(sub.labelCell).row).toBe(answer.row);
          }
        }
      }
    });

    it('統計數字和題目清單一致', () => {
      const singles = fixture.questions.filter((question) => question.type === 'single').length;
      expect(fixture.stats).toEqual({
        questionCount: fixture.questions.length,
        singleCount: singles,
        groupCount: fixture.questions.length - singles,
        answerCellCount: fixture.questions.reduce((sum, question) => sum + question.subQuestions.length, 0),
      });
    });
  });

  it('T5-errors-duplicate：重複的兩個題號格都是 3', async () => {
    const fixture = fixtures.find((candidate) => candidate.file === 'T5-errors-duplicate.xlsx');
    if (fixture === undefined || fixture.ok) throw new Error('expected.json 缺少 T5-errors-duplicate');
    const grid = await readGrid(fixture);
    const [error] = fixture.errors;
    expect(error?.code).toBe('DUPLICATE_NUMBER');
    expect(error?.cells.map((cell) => valueAt(grid, cell))).toEqual([3, 3]);
  });

  it('T5-errors-no-header：前 20 列沒有「題號」與「作答」', async () => {
    const fixture = fixtures.find((candidate) => candidate.file === 'T5-errors-no-header.xlsx');
    if (fixture === undefined || fixture.ok) throw new Error('expected.json 缺少 T5-errors-no-header');
    const grid = await readGrid(fixture);
    const texts: unknown[] = [];
    for (let row = 1; row <= 20; row++) {
      for (let column = 1; column <= grid.lastColumn; column++) texts.push(grid.value(row, column));
    }
    expect(texts).not.toContain('題號');
    expect(texts).not.toContain('作答');
    expect(fixture.errors.map((error) => error.code)).toEqual(['HEADER_NOT_FOUND']);
  });
});
