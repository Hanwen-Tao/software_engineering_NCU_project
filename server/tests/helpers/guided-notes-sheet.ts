import type { CellValue, ParseResult } from '@buzzer/shared';
import { ParseResultSchema } from '@buzzer/shared';
import type { CellGrid } from '../../src/guided-notes/cell-grid';
import { buildGrid } from './grid-builder';

/**
 * 依官方範本的欄位合成學習單：A 空白、B 題號、C 題目、G:H 作答（表頭 G1:H1 合併），表頭在第 1 列。
 * 只寫測試需要的格子，讓每個案例專注在一條規則。
 */
export const OFFICIAL_HEADER: CellValue[] = [null, '題號', '題目', null, null, null, '作答', null];

/** 一列：題號、題目、作答欄 G、作答範圍第二欄 H。 */
export function row(number: CellValue, question: CellValue = null, g: CellValue = null, h: CellValue = null): CellValue[] {
  return [null, number, question, null, null, null, g, h];
}

/** 第 1 列是表頭（作答 G1:H1 合併），題目從第 2 列開始。 */
export function officialSheet(rows: CellValue[][], merges: string[] = []): CellGrid {
  return buildGrid([OFFICIAL_HEADER, ...rows], ['G1:H1', ...merges]);
}

/** 解析結果必須符合 shared 的 schema（例如題型與小題數一致、errors 只放錯誤）。 */
export function expectValidResult(result: ParseResult): ParseResult {
  return ParseResultSchema.parse(result);
}

/** 取出成功的結果；失敗時直接讓測試失敗並顯示錯誤。 */
export function okResult(result: ParseResult): Extract<ParseResult, { ok: true }> {
  expectValidResult(result);
  if (!result.ok) {
    throw new Error(`預期解析成功，實際錯誤：${result.errors.map((issue) => issue.message).join('；')}`);
  }
  return result;
}

/** 每題每個小題的作答格與標籤格，方便一次比對。 */
export function answerMap(result: Extract<ParseResult, { ok: true }>) {
  return result.questions.map((question) => ({
    number: question.number,
    type: question.type,
    cells: question.subQuestions.map((sub) => (sub.labelCell === null ? sub.answerCell.a1 : `${sub.labelCell.a1}${sub.label}→${sub.answerCell.a1}`)),
  }));
}
