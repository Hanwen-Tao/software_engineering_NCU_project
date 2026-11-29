import { describe, expect, it } from 'vitest';
import { parseGuidedNotes } from '../../../src/guided-notes/parser';
import { buildGrid } from '../../helpers/grid-builder';
import { answerMap, officialSheet, okResult, row } from '../../helpers/guided-notes-sheet';

describe('逐列掃描（Q3、FR-009）', () => {
  it('題號格上下合併的題組：每一列是一個小題（T2 第 1 題）', () => {
    const grid = officialSheet([row(1, '第一小題', '（1）'), row(null, '第二小題', '（2）')], ['B2:B3']);
    const result = okResult(parseGuidedNotes(grid));
    expect(answerMap(result)).toEqual([{ number: 1, type: 'group', cells: ['G2（1）→H2', 'G3（2）→H3'] }]);
    const [question] = result.questions;
    expect(question?.numberCell.a1).toBe('B2');
    expect(question?.rawNumber).toBe(1);
    expect(question?.description).toBe('第一小題');
    expect(question?.subQuestions.map((sub) => [sub.order, sub.labelNumber, sub.description])).toEqual([
      [1, 1, '第一小題'],
      [2, 2, '第二小題'],
    ]);
  });

  it('三個小題的題組（T4 第 3 題）', () => {
    const grid = officialSheet([row(3, '甲', '（1）'), row(null, '乙', '（2）'), row(null, '丙', '（3）')], ['B2:B4']);
    expect(answerMap(okResult(parseGuidedNotes(grid)))).toEqual([{ number: 3, type: 'group', cells: ['G2（1）→H2', 'G3（2）→H3', 'G4（3）→H4'] }]);
  });

  it('題與題之間沒有空白列（T4）', () => {
    const grid = officialSheet([row(1, '一', null), row(2, '二', null), row(3, '三', null)], ['G2:H2', 'G3:H3', 'G4:H4']);
    expect(answerMap(okResult(parseGuidedNotes(grid)))).toEqual([
      { number: 1, type: 'single', cells: ['G2'] },
      { number: 2, type: 'single', cells: ['G3'] },
      { number: 3, type: 'single', cells: ['G4'] },
    ]);
  });

  it('整列合併的空白列略過（T1 的題間空白列）', () => {
    const grid = officialSheet([row(1, '一'), row(null), row(2, '二')], ['G2:H2', 'B3:H3', 'G4:H4']);
    expect(answerMap(okResult(parseGuidedNotes(grid)))).toEqual([
      { number: 1, type: 'single', cells: ['G2'] },
      { number: 2, type: 'single', cells: ['G4'] },
    ]);
  });

  it('沒有合併的空白列也略過', () => {
    const grid = officialSheet([row(1, '一'), row(null), row(null), row(2, '二')]);
    expect(answerMap(okResult(parseGuidedNotes(grid))).map((question) => question.cells)).toEqual([['G2'], ['G5']]);
  });

  it('兩列高的單題：題號格、題目格、作答格都上下合併 → 仍是單題', () => {
    const grid = officialSheet([row(1, '兩列高的題目'), row(null), row(2, '下一題')], ['B2:B3', 'C2:F3', 'G2:H3', 'G4:H4']);
    expect(answerMap(okResult(parseGuidedNotes(grid)))).toEqual([
      { number: 1, type: 'single', cells: ['G2'] },
      { number: 2, type: 'single', cells: ['G4'] },
    ]);
  });

  it('作答格跨兩列但題號格沒有合併：只算一個作答格', () => {
    const grid = officialSheet([row(1, '題目', null), row(null, null, null)], ['G2:H3']);
    expect(answerMap(okResult(parseGuidedNotes(grid)))).toEqual([{ number: 1, type: 'single', cells: ['G2'] }]);
  });

  it('題目敘述寫成兩列、作答格沒有合併 → 第二列是小題（spec 邊界情況）', () => {
    const grid = officialSheet([row(1, '第一行'), row(null, '第二行')]);
    expect(answerMap(okResult(parseGuidedNotes(grid)))).toEqual([{ number: 1, type: 'group', cells: ['G2', 'G3'] }]);
  });

  it('題號欄空白、只有作答欄有標籤的列也是小題', () => {
    const grid = officialSheet([row(1, '題目', '（1）'), row(null, null, '（2）')]);
    expect(answerMap(okResult(parseGuidedNotes(grid)))).toEqual([{ number: 1, type: 'group', cells: ['G2（1）→H2', 'G3（2）→H3'] }]);
  });

  it('題號可以是文字（Q4），rawNumber 保留原值', () => {
    const grid = officialSheet([row('Q7', '題目'), row('第８題', '題目')]);
    const result = okResult(parseGuidedNotes(grid));
    expect(result.questions.map((question) => [question.number, question.rawNumber])).toEqual([
      [7, 'Q7'],
      [8, '第８題'],
    ]);
  });

  it('題目敘述去除前後空白；小題沒有題目欄文字時為 null', () => {
    const grid = officialSheet([row(1, '  題目  ', '（1）'), row(null, null, '（2）')], ['B2:B3']);
    const [question] = okResult(parseGuidedNotes(grid)).questions;
    expect(question?.description).toBe('題目');
    expect(question?.subQuestions.map((sub) => sub.description)).toEqual(['題目', null]);
  });
});

describe('作答格與標籤（Q5、Q7、FR-011、FR-013）', () => {
  it('單題的作答格 G:H 合併 → 取左上角，沒有標籤', () => {
    const grid = officialSheet([row(3, '單題')], ['G2:H2']);
    const sub = okResult(parseGuidedNotes(grid)).questions[0]?.subQuestions[0];
    expect(sub).toMatchObject({ order: 1, label: null, labelNumber: null, labelCell: null, originalValue: null });
    expect(sub?.answerCell).toEqual({ sheet: '學習單', row: 2, column: 7, a1: 'G2' });
  });

  it('標籤格 G5「（1）」與右邊空白的作答格 H5', () => {
    const grid = officialSheet([row(1, '題組', '（1）'), row(null, '題組', '（2）')], ['B2:B3']);
    const [first] = okResult(parseGuidedNotes(grid)).questions[0]?.subQuestions ?? [];
    expect(first).toMatchObject({ label: '（1）', labelNumber: 1, originalValue: null });
    expect(first?.labelCell?.a1).toBe('G2');
    expect(first?.answerCell.a1).toBe('H2');
  });

  it('半形標籤 (2)，保留原寫法', () => {
    const grid = officialSheet([row(1, '題組', '(1)'), row(null, '題組', '(2)')], ['B2:B3']);
    const subs = okResult(parseGuidedNotes(grid)).questions[0]?.subQuestions ?? [];
    expect(subs.map((sub) => [sub.label, sub.labelNumber])).toEqual([
      ['(1)', 1],
      ['(2)', 2],
    ]);
  });

  it('作答範圍只有一欄：作答格就是標籤格', () => {
    const grid = buildGrid(
      [
        [null, '題號', '題目', '作答'],
        [null, 1, '題組', '（1）'],
        [null, null, '題組', '（2）'],
      ],
      ['B2:B3'],
    );
    const subs = okResult(parseGuidedNotes(grid)).questions[0]?.subQuestions ?? [];
    expect(subs.map((sub) => [sub.labelCell?.a1, sub.answerCell.a1, sub.originalValue])).toEqual([
      ['D2', 'D2', '（1）'],
      ['D3', 'D3', '（2）'],
    ]);
  });

  it('標籤格右邊的格子已有內容：取該格（警告由檢查產生）', () => {
    const grid = officialSheet([row(1, '題組', '（1）', '已經寫了'), row(null, '題組', '（2）')], ['B2:B3']);
    const subs = okResult(parseGuidedNotes(grid)).questions[0]?.subQuestions ?? [];
    expect(subs.map((sub) => [sub.answerCell.a1, sub.originalValue])).toEqual([
      ['H2', '已經寫了'],
      ['H3', null],
    ]);
  });

  it('作答範圍有三欄：取標籤格右邊第一個空白格', () => {
    const grid = buildGrid(
      [
        [null, '題號', '題目', '作答', null, null],
        [null, 1, '題組', '（1）', '範例', null],
        [null, null, '題組', '（2）', null, null],
      ],
      ['D1:F1', 'B2:B3'],
    );
    const subs = okResult(parseGuidedNotes(grid)).questions[0]?.subQuestions ?? [];
    expect(subs.map((sub) => sub.answerCell.a1)).toEqual(['F2', 'E3']);
  });

  it('標籤格本身是合併儲存格時，從合併範圍右邊開始找', () => {
    const grid = buildGrid(
      [
        [null, '題號', '題目', '作答', null, null],
        [null, 1, '題組', '（1）', null, null],
        [null, null, '題組', '（2）', null, null],
      ],
      ['D1:F1', 'B2:B3', 'D2:E2', 'D3:E3'],
    );
    const subs = okResult(parseGuidedNotes(grid)).questions[0]?.subQuestions ?? [];
    expect(subs.map((sub) => [sub.labelCell?.a1, sub.answerCell.a1])).toEqual([
      ['D2', 'F2'],
      ['D3', 'F3'],
    ]);
  });

  it('同一個作答格不會重複：上下合併的作答格屬於第一個小題', () => {
    const grid = officialSheet([row(1, '題組', '（1）'), row(null, '題組', '（2）')], ['B2:B3', 'H2:H3']);
    const subs = okResult(parseGuidedNotes(grid)).questions[0]?.subQuestions ?? [];
    // H3 屬於 H2:H3，左上角不在第 3 列，所以第 2 個小題右邊沒有可用的格子，作答格就是標籤格。
    expect(subs.map((sub) => [sub.labelCell?.a1, sub.answerCell.a1])).toEqual([
      ['G2', 'H2'],
      ['G3', 'G3'],
    ]);
  });
});

describe('不屬於題目的列', () => {
  it('第一題之前的說明列 → ORPHAN_ROW，不影響題目', () => {
    const grid = officialSheet([row(null, '請先閱讀課文再作答'), row(null), row(1, '第一題')], ['G4:H4']);
    const result = okResult(parseGuidedNotes(grid));
    expect(answerMap(result)).toEqual([{ number: 1, type: 'single', cells: ['G4'] }]);
    expect(result.warnings.map((issue) => [issue.code, issue.cells.map((cell) => cell.a1)])).toEqual([['ORPHAN_ROW', ['C2']]]);
  });

  it('無法辨識的題號：略過該列與其後的小題列，警告列出這些儲存格與原值（FR-019）', () => {
    const grid = officialSheet([
      row(1, '第一題'),
      row('說明', '以下兩題為延伸題'),
      row(null, '延伸一'),
      row(null, '延伸二'),
      row(2, '第二題'),
    ]);
    const result = okResult(parseGuidedNotes(grid));
    expect(answerMap(result)).toEqual([
      { number: 1, type: 'single', cells: ['G2'] },
      { number: 2, type: 'single', cells: ['G6'] },
    ]);
    const warning = result.warnings.find((issue) => issue.code === 'UNRECOGNIZED_NUMBER');
    expect(warning?.cells.map((cell) => cell.a1)).toEqual(['B3', 'C4', 'C5']);
    expect(warning?.message).toContain('B3');
    expect(warning?.message).toContain('說明');
  });

  it('最後一題之後的「（以下空白）」→ 警告，不變成小題', () => {
    const grid = officialSheet([row(1, '第一題'), row(2, '第二題'), row('（以下空白）')]);
    const result = okResult(parseGuidedNotes(grid));
    expect(answerMap(result).map((question) => question.cells)).toEqual([['G2'], ['G3']]);
    expect(result.warnings.map((issue) => [issue.code, issue.cells.map((cell) => cell.a1)])).toEqual([['UNRECOGNIZED_NUMBER', ['B4']]]);
  });

  it('兩個無法辨識的題號各自一則警告', () => {
    const grid = officialSheet([row(1, '一'), row('說明'), row('備註'), row(2, '二')]);
    const result = okResult(parseGuidedNotes(grid));
    expect(result.warnings.filter((issue) => issue.code === 'UNRECOGNIZED_NUMBER').map((issue) => issue.cells.map((cell) => cell.a1))).toEqual([['B3'], ['B4']]);
  });
});
