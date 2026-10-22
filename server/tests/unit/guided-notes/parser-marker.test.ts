import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import type { CellGrid } from '../../../src/guided-notes/cell-grid';
import { parseGuidedNotes } from '../../../src/guided-notes/parser';
import { XlsxSource } from '../../../src/guided-notes/xlsx-source';
import { fixturePath } from '../../helpers/fixtures';
import { buildGrid, editGrid } from '../../helpers/grid-builder';
import { answerMap, expectValidResult, officialSheet, okResult, row } from '../../helpers/guided-notes-sheet';

/** Q8、FR-014、research R-12：表頭以下有 `{{答}}` 時，作答格改由標記決定，題號仍依表頭的題號欄。 */

async function t2Grid(): Promise<CellGrid> {
  const workbook = await new XlsxSource('T2-group.xlsx', await readFile(fixturePath('T2-group.xlsx'))).readWorkbook();
  const sheet = workbook.sheets[0];
  if (sheet === undefined) throw new Error('T2 沒有工作表');
  return sheet.grid;
}

const codes = (result: ReturnType<typeof parseGuidedNotes>) => result.warnings.map((warning) => warning.code);

describe('標記模式', () => {
  it('T2 在作答框填標記（H5、H6、H8、H9、G11、G13）：題數、作答格與標籤都和表頭模式相同', async () => {
    const original = await t2Grid();
    const marked = editGrid(original, { H5: '{{答}}', H6: '{{答}}', H8: '{{答}}', H9: '{{答}}', G11: '{{答}}', G13: '{{答}}' });

    const header = okResult(parseGuidedNotes(original));
    const marker = okResult(parseGuidedNotes(marked));
    expect(header.layout.mode).toBe('header');
    expect(marker.layout).toEqual({ ...header.layout, mode: 'marker' });
    expect(answerMap(marker)).toEqual(answerMap(header));
    expect(answerMap(marker)[0]?.cells).toEqual(['G5（1）→H5', 'G6（2）→H6']);
    expect(marker.stats).toEqual(header.stats);
    expect(marker.warnings).toEqual([]);
    expect(marker.questions.map((question) => question.description)).toEqual(header.questions.map((question) => question.description));
    expect(marker.questions[0]?.subQuestions[1]?.description).toBe(header.questions[0]?.subQuestions[1]?.description);
    expect(marker.questions[0]?.subQuestions[0]?.originalValue).toBe('{{答}}');
  });

  it('標記格寫成「（1）{{答}}」時標籤取自標記格，labelCell 等於 answerCell，不算已有內容', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(1, '題組', '（1）{{答}}'), row(null, null, '（2）{{答}}')], ['B2:B3'])));
    const subs = result.questions[0]?.subQuestions ?? [];
    expect(subs.map((sub) => [sub.label, sub.labelNumber, sub.labelCell?.a1, sub.answerCell.a1])).toEqual([
      ['（1）', 1, 'G2', 'G2'],
      ['（2）', 2, 'G3', 'G3'],
    ]);
    expect(result.warnings).toEqual([]);
  });

  it('標記在合併儲存格時取左上角', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(1, '題目', '{{答}}', null)], ['G2:H2'])));
    expect(answerMap(result)).toEqual([{ number: 1, type: 'single', cells: ['G2'] }]);
  });

  it('同一題內依列、再依欄排序；作答範圍以外的欄也可以放標記', () => {
    const grid = buildGrid(
      [
        [null, '題號', '題目', null, null, null, '作答', null, null, null],
        [null, 1, '題組', null, null, null, '{{答}}', '{{答}}', null, null],
        [null, null, null, null, null, null, null, null, null, '{{答}}'],
        [null, 2, '單題', null, null, null, '{{答}}'],
      ],
      ['G1:H1'],
    );
    const result = okResult(parseGuidedNotes(grid));
    expect(answerMap(result)).toEqual([
      { number: 1, type: 'group', cells: ['G2', 'H2', 'J3'] },
      { number: 2, type: 'single', cells: ['G4'] },
    ]);
  });

  it('標記屬於上方最近一個有題號的列，中間的空白列不影響', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(1, '第一題'), row(null), row(null, null, null, '{{答}}'), row(2, '第二題', '{{答}}')])));
    expect(answerMap(result)).toEqual([
      { number: 1, type: 'single', cells: ['H4'] },
      { number: 2, type: 'single', cells: ['G5'] },
    ]);
  });

  it('全形或含空白的標記也算（｛｛ 答 ｝｝）', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(1, '題目', '｛｛ 答 ｝｝')])));
    expect(result.layout.mode).toBe('marker');
    expect(answerMap(result)[0]?.cells).toEqual(['G2']);
  });

  it('第一個題號之前的標記不匯入，記為 ORPHAN_MARKER', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(null, '範例', '{{答}}'), row(1, '第一題', '{{答}}')])));
    expect(answerMap(result)).toEqual([{ number: 1, type: 'single', cells: ['G3'] }]);
    expect(result.warnings.map((warning) => [warning.code, warning.cells.map((cell) => cell.a1)])).toEqual([['ORPHAN_MARKER', ['G2']]]);
    expect(result.warnings[0]?.message).toContain('G2');
  });

  it('沒有標記的題目不匯入，記為 QUESTION_WITHOUT_MARKER；題號不連續的檢查仍把它算進去', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(1, '第一題', '{{答}}'), row(2, '第二題'), row(3, '第三題', '{{答}}')])));
    expect(result.questions.map((question) => question.number)).toEqual([1, 3]);
    expect(result.warnings.map((warning) => [warning.code, warning.cells.map((cell) => cell.a1)])).toEqual([['QUESTION_WITHOUT_MARKER', ['B3']]]);
    expect(result.warnings[0]?.message).toContain('第 2 題');
  });

  it('無法辨識的題號下面的標記一併略過，列在 UNRECOGNIZED_NUMBER 的位置中', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row('甲', '看不懂的題號', '{{答}}'), row(null, null, null, '{{答}}'), row(1, '第一題', '{{答}}')])));
    expect(answerMap(result)).toEqual([{ number: 1, type: 'single', cells: ['G4'] }]);
    expect(result.warnings.map((warning) => [warning.code, warning.cells.map((cell) => cell.a1)])).toEqual([['UNRECOGNIZED_NUMBER', ['B2', 'G2', 'H3']]]);
  });

  it('標記格除了標記還有其他文字 → ANSWER_HAS_CONTENT', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(1, '題目', '{{答}} CPU'), row(2, '題目', '（1）{{答}}記憶體')])));
    expect(codes(result)).toEqual(['ANSWER_HAS_CONTENT', 'ANSWER_HAS_CONTENT']);
    expect(result.warnings[0]?.message).toContain('{{答}} CPU');
    expect(result.warnings[0]?.cells.map((cell) => cell.a1)).toEqual(['G2']);
  });

  it('所有題目都沒有標記（標記都在第一題之前）→ NO_QUESTIONS，說明標記要放在題目所在的列', () => {
    const result = expectValidResult(parseGuidedNotes(officialSheet([row(null, '範例', '{{答}}'), row(1, '第一題')])));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.layout?.mode).toBe('marker');
    expect(result.errors.map((error) => error.code)).toEqual(['NO_QUESTIONS']);
    expect(result.errors[0]?.message).toContain('{{答}}');
    expect(codes(result)).toEqual(['ORPHAN_MARKER', 'QUESTION_WITHOUT_MARKER']);
  });

  it('沒有表頭時即使有標記也是 HEADER_NOT_FOUND', () => {
    const result = expectValidResult(parseGuidedNotes(buildGrid([[null, 1, '題目', null, null, null, '{{答}}']])));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.map((error) => error.code)).toEqual(['HEADER_NOT_FOUND']);
  });

  it('沒有任何標記時使用表頭模式；表頭以上（例如說明文字）的標記不算', () => {
    const grid = buildGrid(
      [
        ['請在作答格填入 {{答}} 以指定作答位置'],
        [null, '題號', '題目', null, null, null, '作答', null],
        [null, 1, '題目', null, null, null, null, null],
      ],
      ['G2:H2'],
    );
    const result = okResult(parseGuidedNotes(grid));
    expect(result.layout.mode).toBe('header');
    expect(answerMap(result)).toEqual([{ number: 1, type: 'single', cells: ['G3'] }]);
  });

  it('只要有一個標記就是標記模式：其他題目即使有作答欄也不匯入', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(1, '第一題', '{{答}}'), row(2, '第二題')])));
    expect(result.layout.mode).toBe('marker');
    expect(result.questions.map((question) => question.number)).toEqual([1]);
    expect(codes(result)).toEqual(['QUESTION_WITHOUT_MARKER']);
  });
});
