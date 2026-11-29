import { describe, expect, it } from 'vitest';
import { parseGuidedNotes } from '../../../src/guided-notes/parser';
import { buildGrid } from '../../helpers/grid-builder';
import { expectValidResult, officialSheet, okResult, row } from '../../helpers/guided-notes-sheet';

function codes(issues: readonly { code: string }[]): string[] {
  return issues.map((issue) => issue.code);
}

describe('錯誤（Q10、FR-017）', () => {
  it('題號重複：每個重複題號一則錯誤，列出所有題號格（T5-errors-duplicate）', () => {
    const grid = officialSheet([row(1, '一'), row(3, '三'), row(3, '三之二'), row(5, '五'), row(5, '五'), row(5, '五')]);
    const result = expectValidResult(parseGuidedNotes(grid));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.layout).toMatchObject({ headerRow: 1, numberColumn: 2 });
    expect(result.errors.map((issue) => [issue.code, issue.cells.map((cell) => cell.a1)])).toEqual([
      ['DUPLICATE_NUMBER', ['B3', 'B4']],
      ['DUPLICATE_NUMBER', ['B5', 'B6', 'B7']],
    ]);
    expect(result.errors[0]?.message).toContain('B3');
    expect(result.errors[0]?.message).toContain('B4');
  });

  it('三個題號都重複 → 三則錯誤', () => {
    const grid = officialSheet([row(1), row(1), row(2), row(2), row(3), row(3)]);
    const result = parseGuidedNotes(grid);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(codes(result.errors)).toEqual(['DUPLICATE_NUMBER', 'DUPLICATE_NUMBER', 'DUPLICATE_NUMBER']);
  });

  it('不同寫法的同一個題號也算重複（1 與「第1題」）', () => {
    const result = parseGuidedNotes(officialSheet([row(1), row('第1題')]));
    expect(result.ok).toBe(false);
  });

  it('表頭以下全空 → NO_QUESTIONS', () => {
    const result = expectValidResult(parseGuidedNotes(officialSheet([])));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(codes(result.errors)).toEqual(['NO_QUESTIONS']);
  });

  it('只有無法辨識的題號 → NO_QUESTIONS，並保留 UNRECOGNIZED_NUMBER 警告', () => {
    const result = expectValidResult(parseGuidedNotes(officialSheet([row('說明', '請作答')])));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(codes(result.errors)).toEqual(['NO_QUESTIONS']);
    expect(codes(result.warnings)).toEqual(['UNRECOGNIZED_NUMBER']);
  });
});

describe('警告（Q9、FR-018）', () => {
  it('題號 1、2、4 → NUMBER_GAP 列出 3', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(1, '一'), row(2, '二'), row(4, '四')])));
    expect(codes(result.warnings)).toEqual(['NUMBER_GAP']);
    expect(result.warnings[0]?.message).toContain('3');
  });

  it('只看缺號，不看排列順序', () => {
    expect(okResult(parseGuidedNotes(officialSheet([row(2, '二'), row(1, '一'), row(3, '三')]))).warnings).toEqual([]);
    const result = okResult(parseGuidedNotes(officialSheet([row(4, '四'), row(1, '一'), row(2, '二')])));
    expect(codes(result.warnings)).toEqual(['NUMBER_GAP']);
  });

  it('只檢查最小到最大題號之間；缺很多號時以範圍表示', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(5, '五'), row(6, '六'), row(10, '十'), row(12, '十二')])));
    expect(codes(result.warnings)).toEqual(['NUMBER_GAP']);
    const message = result.warnings[0]?.message ?? '';
    expect(message).toContain('7～9');
    expect(message).toContain('11');
    expect(message).not.toContain('1、');
  });

  it('作答格已有內容 → ANSWER_HAS_CONTENT，列出作答格', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(1, '一', '範例答案')], ['G2:H2'])));
    expect(result.warnings.map((issue) => [issue.code, issue.cells.map((cell) => cell.a1)])).toEqual([['ANSWER_HAS_CONTENT', ['G2']]]);
    expect(result.questions[0]?.subQuestions[0]?.originalValue).toBe('範例答案');
  });

  it('數值 0 也算已有內容', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(1, '一', 0)], ['G2:H2'])));
    expect(codes(result.warnings)).toEqual(['ANSWER_HAS_CONTENT']);
  });

  it('標籤格右邊的作答格已有內容 → ANSWER_HAS_CONTENT', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(1, '一', '（1）', '寫好了'), row(null, '二', '（2）')], ['B2:B3'])));
    expect(result.warnings.map((issue) => [issue.code, issue.cells.map((cell) => cell.a1)])).toEqual([['ANSWER_HAS_CONTENT', ['H2']]]);
  });

  it('作答格就是標籤格時，只看標籤以外的內容', () => {
    const header = [null, '題號', '題目', '作答'];
    const labelOnly = buildGrid([header, [null, 1, '題組', '（1）'], [null, null, '題組', '（2）']], ['B2:B3']);
    expect(okResult(parseGuidedNotes(labelOnly)).warnings).toEqual([]);

    const filled = buildGrid([header, [null, 1, '題組', '（1）已填'], [null, null, '題組', '（2）']], ['B2:B3']);
    const result = okResult(parseGuidedNotes(filled));
    expect(result.warnings.map((issue) => [issue.code, issue.cells.map((cell) => cell.a1)])).toEqual([['ANSWER_HAS_CONTENT', ['D2']]]);
    expect(result.questions[0]?.subQuestions[0]).toMatchObject({ label: '（1）', originalValue: '（1）已填' });
  });

  it('有題目欄但這一題沒有題目敘述 → EMPTY_DESCRIPTION', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(1, '一'), row(2, null)])));
    expect(result.warnings.map((issue) => [issue.code, issue.cells.map((cell) => cell.a1)])).toEqual([['EMPTY_DESCRIPTION', ['C3']]]);
    expect(result.warnings[0]?.message).toContain('2');
  });

  it('警告依固定順序：表頭、掃描、題號、各題', () => {
    const result = okResult(parseGuidedNotes(officialSheet([row(null, '說明'), row(1, null, '範例'), row(3, '三')], ['G3:H3'])));
    expect(codes(result.warnings)).toEqual(['ORPHAN_ROW', 'NUMBER_GAP', 'EMPTY_DESCRIPTION', 'ANSWER_HAS_CONTENT']);
  });

  it('沒有警告時是空陣列', () => {
    expect(okResult(parseGuidedNotes(officialSheet([row(1, '一'), row(2, '二')]))).warnings).toEqual([]);
  });
});

describe('統計數字（Q9）', () => {
  it('總題數、單題數、題組數、作答格總數', () => {
    const grid = officialSheet(
      [row(1, '組', '（1）'), row(null, '組', '（2）'), row(2, '單'), row(3, '組', '（1）'), row(null, '組', '（2）'), row(null, '組', '（3）')],
      ['B2:B3', 'B5:B7'],
    );
    const result = okResult(parseGuidedNotes(grid));
    expect(result.stats).toEqual({ questionCount: 3, singleCount: 1, groupCount: 2, answerCellCount: 6 });
    expect(result.questions.map((question) => question.type)).toEqual(['group', 'single', 'group']);
  });
});

describe('解析器是純函式', () => {
  it('同樣的輸入得到同樣的輸出，也不修改網格', () => {
    const grid = officialSheet([row(1, '一', '（1）'), row(null, '一', '（2）'), row(2, '二')], ['B2:B3']);
    const before = JSON.stringify([grid.value(2, 7), grid.lastRow, grid.merges]);
    expect(parseGuidedNotes(grid)).toEqual(parseGuidedNotes(grid));
    expect(JSON.stringify([grid.value(2, 7), grid.lastRow, grid.merges])).toBe(before);
  });
});
