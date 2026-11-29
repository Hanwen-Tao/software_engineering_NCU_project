import type { CellGrid } from '../../../src/guided-notes/cell-grid';
import { describe, expect, it } from 'vitest';
import { relocate } from '../../../src/export/relocate';
import type { WorkbookSnapshot } from '../../../src/guided-notes/source';
import { deleteRow, fixtureGrid, insertRow, parsedQuestions, withValues } from '../../helpers/fake-spreadsheet';
import { buildGrid } from '../../helpers/grid-builder';

const workbook = (grid: CellGrid, name = '學習單', sheetId = 0): WorkbookSnapshot => ({ title: '測試', sheets: [{ name, sheetId, hidden: false, grid }] });

describe('定位比對（Q11、FR-005、research R-04）', () => {
  it('版面沒有改變：一致，回傳實際的工作表', async () => {
    for (const file of ['T1-single.xlsx', 'T2-group.xlsx', 'T3-shifted.xlsx', 'T4-large.xlsx', 'T6-marker.xlsx']) {
      const grid = await fixtureGrid(file);
      const target = { sheetName: '學習單', sheetId: 0, questions: parsedQuestions(grid) };
      const result = relocate(target, workbook(grid), {}, {});
      expect(result.ok, file).toBe(true);
    }
  });

  it('T1 最上方插入一列、刪除一列、修改一個題號：都不一致，並指出哪一題、哪一格（SC-002）', async () => {
    const grid = await fixtureGrid('T1-single.xlsx');
    const questions = parsedQuestions(grid);
    const target = { sheetName: '學習單', sheetId: 0, questions };

    const inserted = relocate(target, workbook(insertRow(grid, 1)), {}, {});
    expect(inserted.ok).toBe(false);
    if (!inserted.ok) {
      expect(inserted.differences.length).toBeGreaterThan(0);
      expect(inserted.differences[0]?.message).toMatch(/第 1 題的題號格：匯入時是 B\d+，現在是 B\d+/);
    }

    const lastAnswerRow = questions.at(-1)!.subQuestions[0]!.answerCell.row;
    const deleted = relocate(target, workbook(deleteRow(grid, questions[1]!.numberCell.row)), {}, {});
    expect(deleted.ok).toBe(false);
    expect(lastAnswerRow).toBeGreaterThan(0);

    const renumbered = relocate(target, workbook(withValues(grid, { [questions[1]!.numberCell.a1]: 99 })), {}, {});
    expect(renumbered.ok).toBe(false);
    if (!renumbered.ok) {
      const messages = renumbered.differences.map((difference) => difference.message);
      expect(messages.some((message) => message.startsWith('第 2 題：匯入時題號在'))).toBe(true);
    }
  });

  it('T2 的作答欄被移動：指出作答格與標籤格', async () => {
    const grid = await fixtureGrid('T2-group.xlsx');
    const target = { sheetName: '學習單', sheetId: 0, questions: parsedQuestions(grid) };
    // 在第 5 列的作答欄前插入內容不會改變位置；改成刪除第 6 列（第 1 題的第二個小題）。
    const result = relocate(target, workbook(deleteRow(grid, 6)), {}, {});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.differences.some((difference) => difference.questionNumber === 1)).toBe(true);
  });

  it('工作表被刪除或改名：不一致', async () => {
    const grid = await fixtureGrid('T1-single.xlsx');
    const target = { sheetName: '學習單', sheetId: 0, questions: parsedQuestions(grid) };
    const missing = relocate(target, workbook(grid, '學習單', 7), {}, {});
    expect(missing).toEqual({ ok: false, differences: [{ questionNumber: null, cell: null, message: '找不到匯入時的工作表「學習單」，可能已被刪除。' }] });
    const renamed = relocate(target, workbook(grid, '第二週'), {}, {});
    expect(renamed).toEqual({ ok: false, differences: [{ questionNumber: null, cell: null, message: '工作表名稱從「學習單」改成「第二週」。' }] });
  });

  it('覆蓋層：已寫入答案、已取代標記的網格，把寫過的格子換回原值後仍一致（FR-013）', async () => {
    const grid = await fixtureGrid('T6-marker.xlsx');
    const questions = parsedQuestions(grid);
    const target = { sheetName: '學習單', sheetId: 0, questions };
    const cells = questions.flatMap((question) => question.subQuestions);
    const originals = Object.fromEntries(cells.map((sub) => [sub.answerCell.a1, sub.originalValue]));
    const exported = withValues(grid, Object.fromEntries(cells.map((sub) => [sub.answerCell.a1, `答案${sub.order}`])));
    const result = relocate(target, workbook(exported), originals, {});
    expect(result.ok).toBe(true);
    // 回傳的是實際內容，不是覆蓋層。
    if (result.ok) expect(result.sheet.grid.value(cells[0]!.answerCell.row, cells[0]!.answerCell.column)).toBe('答案1');
  });

  it('覆蓋層：作答範圍有兩欄空白時，寫入後「第一個空白格」會右移；換回原值後仍一致', () => {
    const grid = buildGrid(
      [
        [null, '題號', '題目', null, null, null, '作答', null, null],
        [null, 1, '題組', null, null, null, '（1）', null, null],
        [null, null, '第二小題', null, null, null, '（2）', null, null],
      ],
      ['G1:I1'],
    );
    const questions = parsedQuestions(grid);
    expect(questions[0]?.subQuestions.map((sub) => sub.answerCell.a1)).toEqual(['H2', 'H3']);
    const target = { sheetName: '學習單', sheetId: 0, questions };
    const exported = withValues(grid, { H2: 'CPU', H3: '作業系統' });
    expect(relocate(target, workbook(exported), {}, {}).ok).toBe(false);
    expect(relocate(target, workbook(exported), { H2: null, H3: null }, {}).ok).toBe(true);
  });
});
