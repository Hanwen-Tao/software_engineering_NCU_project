import type { CellValue } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { detectHeader, parseGuidedNotes } from '../../../src/guided-notes/parser';
import { buildGrid } from '../../helpers/grid-builder';
import { expectValidResult, okResult } from '../../helpers/guided-notes-sheet';

/** 第 headerRow 列放表頭，下一列放第 1 題。 */
function sheetWithHeaderAt(headerRow: number, header: CellValue[], merges: string[] = []) {
  const rows: CellValue[][] = Array.from({ length: headerRow - 1 }, () => []);
  rows.push(header, [null, 1, '第一題', null, null, null, null, null]);
  return buildGrid(rows, merges);
}

const T1_HEADER: CellValue[] = [null, '題號', '題目', null, null, null, '作答', null];

describe('找表頭（Q1、FR-007）', () => {
  it('表頭在第 4 列：題號 B、題目 C、作答 G:H（T1）', () => {
    const grid = sheetWithHeaderAt(4, T1_HEADER, ['B2:H2', 'C4:F4', 'G4:H4']);
    expect(detectHeader(grid)).toEqual({ mode: 'header', headerRow: 4, numberColumn: 2, questionColumn: 3, answerColumn: 7, answerColumnEnd: 8 });
  });

  it('表頭在第 2 列，整張表右移一欄（T3）', () => {
    const grid = sheetWithHeaderAt(2, [null, null, '題號', '題目', null, null, null, '作答', null], ['H2:I2']);
    expect(detectHeader(grid)).toMatchObject({ headerRow: 2, numberColumn: 3, questionColumn: 4, answerColumn: 8, answerColumnEnd: 9 });
  });

  it('表頭在第 20 列找得到，第 21 列找不到 → HEADER_NOT_FOUND', () => {
    expect(detectHeader(sheetWithHeaderAt(20, T1_HEADER))?.headerRow).toBe(20);

    const grid = sheetWithHeaderAt(21, T1_HEADER);
    expect(detectHeader(grid)).toBeNull();
    const result = expectValidResult(parseGuidedNotes(grid));
    expect(result).toMatchObject({ ok: false, layout: null, warnings: [] });
    if (result.ok) return;
    expect(result.errors.map((issue) => issue.code)).toEqual(['HEADER_NOT_FOUND']);
    expect(result.errors[0]?.message).toContain('題號');
    expect(result.errors[0]?.message).toContain('作答');
  });

  it('掃描列數可以由設定調整（只在測試中使用）', () => {
    expect(detectHeader(sheetWithHeaderAt(4, T1_HEADER), { headerScanRows: 3 })).toBeNull();
  });

  it('關鍵字含空白、全形空白仍找得到', () => {
    const grid = sheetWithHeaderAt(1, [null, '題 號', '題目', null, null, null, '作　答', null]);
    expect(detectHeader(grid)).toMatchObject({ numberColumn: 2, answerColumn: 7 });
  });

  it('儲存格包含關鍵字即符合，例如「題號（必填）」', () => {
    const grid = sheetWithHeaderAt(1, [null, '題號（必填）', '題目', null, null, null, '作答區', null]);
    expect(detectHeader(grid)).toMatchObject({ numberColumn: 2, answerColumn: 7 });
  });

  it('自訂關鍵字「答案」', () => {
    const grid = sheetWithHeaderAt(1, [null, '題號', '題目', null, null, null, '答案', null]);
    expect(detectHeader(grid)).toBeNull();
    expect(detectHeader(grid, { answerKeywords: ['答案'] })).toMatchObject({ answerColumn: 7 });
    expect(detectHeader(grid, { answerKeywords: ['作答', '答案'] })).toMatchObject({ answerColumn: 7 });
  });

  it('標題「請依題號作答」只有一格，不算表頭', () => {
    const titleOnly = buildGrid([[null, '請依題號作答'], [null, 1, '第一題']]);
    expect(detectHeader(titleOnly)).toBeNull();

    const titleThenHeader = buildGrid([[null, '請依題號作答'], [], T1_HEADER], ['B1:H1']);
    expect(detectHeader(titleThenHeader)?.headerRow).toBe(3);
  });

  it('題號、作答、題目三欄必須不同：同一格不會同時算成兩欄', () => {
    const grid = sheetWithHeaderAt(1, [null, '題號', '題目與作答說明', null, null, null, '作答', null]);
    expect(detectHeader(grid)).toMatchObject({ numberColumn: 2, answerColumn: 3, questionColumn: null });
  });

  it('只有題號沒有作答，不算表頭', () => {
    expect(detectHeader(sheetWithHeaderAt(1, [null, '題號', '題目']))).toBeNull();
  });

  it('整張表空白 → HEADER_NOT_FOUND', () => {
    const result = parseGuidedNotes(buildGrid([]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]?.code).toBe('HEADER_NOT_FOUND');
  });
});

describe('欄位（Q2、FR-008）', () => {
  it('表頭格合併時取左上角的欄', () => {
    const grid = sheetWithHeaderAt(1, [null, '題號', null, '題目', null, '作答', null, null], ['B1:C1', 'D1:E1', 'F1:H1']);
    expect(detectHeader(grid)).toMatchObject({ numberColumn: 2, questionColumn: 4, answerColumn: 6, answerColumnEnd: 8 });
  });

  it('「作答」表頭 G4:H4 合併 → 作答範圍 G:H；沒有合併 → 只有一欄', () => {
    expect(detectHeader(sheetWithHeaderAt(1, T1_HEADER, ['G1:H1']))).toMatchObject({ answerColumn: 7, answerColumnEnd: 8 });
    expect(detectHeader(sheetWithHeaderAt(1, T1_HEADER))).toMatchObject({ answerColumn: 7, answerColumnEnd: 7 });
  });

  it('表頭格上下合併時仍以左上角所在的列為表頭列', () => {
    const grid = buildGrid(
      [
        [null, '題號', '題目', null, null, null, '作答', null],
        [],
        [null, 1, '第一題'],
      ],
      ['B1:B2', 'C1:F2', 'G1:H2'],
    );
    expect(detectHeader(grid)).toMatchObject({ headerRow: 1, numberColumn: 2, answerColumn: 7, answerColumnEnd: 8 });
  });

  it('沒有題目欄可以匯入，並有一則 NO_QUESTION_COLUMN 警告', () => {
    const grid = buildGrid([
      [null, '題號', null, '作答'],
      [null, 1, null, null],
      [null, 2, null, null],
    ]);
    const result = okResult(parseGuidedNotes(grid));
    expect(result.layout.questionColumn).toBeNull();
    expect(result.questions.map((question) => [question.number, question.description])).toEqual([
      [1, ''],
      [2, ''],
    ]);
    expect(result.warnings.map((issue) => issue.code)).toEqual(['NO_QUESTION_COLUMN']);
  });
});
