import type { Question } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { buildWritePlan } from '../../../src/export/write-plan';
import { buildGrid } from '../../helpers/grid-builder';
import { fixtureGrid, parsedQuestions, resultsFor, withValues } from '../../helpers/fake-spreadsheet';

const MARKER = '{{答}}';

/** 每題的成功組答案：題號 n 的第 i 個小題是 `Q{n}-{i}`。 */
function answersFor(questions: readonly Question[]): Record<number, string[]> {
  return Object.fromEntries(questions.map((question) => [question.number, question.subQuestions.map((sub) => `Q${question.number}-${sub.order}`)]));
}

describe('寫回計畫（research R-05）', () => {
  for (const file of ['T1-single.xlsx', 'T2-group.xlsx', 'T3-shifted.xlsx', 'T4-large.xlsx', 'T6-marker.xlsx']) {
    it(`${file}：只寫作答格，位置來自 001 記錄的作答格，標籤格與題號格不在計畫中（SC-001）`, async () => {
      const grid = await fixtureGrid(file);
      const questions = parsedQuestions(grid);
      const plan = buildWritePlan({ results: resultsFor(questions, answersFor(questions)), grid, originals: {}, marker: MARKER });
      const answerCells = questions.flatMap((question) => question.subQuestions.map((sub) => sub.answerCell.a1));
      expect(plan.cells.map((cell) => cell.a1)).toEqual(answerCells);
      const protectedCells = questions.flatMap((question) => [
        question.numberCell.a1,
        ...question.subQuestions.flatMap((sub) => (sub.labelCell === null || sub.labelCell.a1 === sub.answerCell.a1 ? [] : [sub.labelCell.a1])),
      ]);
      for (const a1 of protectedCells) expect(plan.cells.some((cell) => cell.a1 === a1)).toBe(false);
      expect(plan.skipped).toEqual([]);
      for (const question of questions) {
        question.subQuestions.forEach((sub) => {
          const cell = plan.cells.find((candidate) => candidate.a1 === sub.answerCell.a1)!;
          const answer = `Q${question.number}-${sub.order}`;
          const original = sub.originalValue;
          // 標記模式：答案取代標記、保留前後文字（Q8）；其他是答案本身。
          expect(cell.next).toBe(typeof original === 'string' && original.includes(MARKER) ? original.replace(MARKER, answer) : answer);
        });
      }
    });
  }

  it('T6：標記模式的作答格至少有一格以答案取代標記', async () => {
    const grid = await fixtureGrid('T6-marker.xlsx');
    const questions = parsedQuestions(grid);
    const plan = buildWritePlan({ results: resultsFor(questions, answersFor(questions)), grid, originals: {}, marker: MARKER });
    const replaced = plan.cells.filter((cell) => typeof cell.current === 'string' && cell.current.includes(MARKER));
    expect(replaced.length).toBeGreaterThan(0);
    for (const cell of replaced) expect(cell.next).not.toContain(MARKER);
  });

  it('T2：題組的答案寫進「（1）」「（2）」右邊的作答格（Q7）', async () => {
    const grid = await fixtureGrid('T2-group.xlsx');
    const questions = parsedQuestions(grid);
    const plan = buildWritePlan({ results: resultsFor(questions, { 1: ['CPU', '作業系統'] }), grid, originals: {}, marker: MARKER });
    expect(plan.cells.map((cell) => [cell.a1, cell.label, cell.next])).toEqual([
      ['H5', '（1）', 'CPU'],
      ['H6', '（2）', '作業系統'],
    ]);
  });

  it('沒有成功組的題目列在「不寫入」：沒有組別送出、或 005 的原因（Q13）', async () => {
    const grid = await fixtureGrid('T2-group.xlsx');
    const questions = parsedQuestions(grid);
    const results = resultsFor(questions, { 3: ['0'] });
    results[0] = { ...results[0]!, entries: [{ ...resultsFor(questions, { 1: ['x', 'y'] })[0]!.entries[0]!, success: false }], noWinnerNote: '唯一送出的第 1 組已達上限 1 題' };
    const plan = buildWritePlan({ results, grid, originals: {}, marker: MARKER });
    expect(plan.cells.map((cell) => cell.a1)).toEqual(['G11']);
    expect(plan.skipped).toEqual([
      { questionNumber: 1, reason: '唯一送出的第 1 組已達上限 1 題' },
      { questionNumber: 2, reason: '沒有組別送出' },
      { questionNumber: 4, reason: '沒有組別送出' },
    ]);
  });

  it('標籤格就是作答格（作答範圍只有一欄）：寫成「（n）答案」（Q7）', () => {
    const grid = buildGrid(
      [
        [null, '題號', '題目', null, null, null, '作答'],
        [null, 1, '題組', null, null, null, '（1）'],
        [null, null, '第二小題', null, null, null, '（2）'],
      ],
      [],
    );
    const questions = parsedQuestions(grid);
    expect(questions[0]?.subQuestions.map((sub) => [sub.labelCell?.a1, sub.answerCell.a1])).toEqual([
      ['G2', 'G2'],
      ['G3', 'G3'],
    ]);
    const plan = buildWritePlan({ results: resultsFor(questions, { 1: ['甲', '乙'] }), grid, originals: {}, marker: MARKER });
    expect(plan.cells.map((cell) => cell.next)).toEqual(['（1）甲', '（2）乙']);
    // 目前內容是標籤本身，寫入後會不同，所以標示會覆蓋。
    expect(plan.cells.map((cell) => cell.overwrites)).toEqual([true, true]);
  });

  it('標記取代：保留前後文字，答案中的「$&」「$1」不會被當成取代樣式；有備份時以原值為基準（再次匯出）', () => {
    const grid = buildGrid([
      [null, '題號', '題目', null, null, null, '作答'],
      [null, 1, '單題', null, null, null, '答：{{答}}。'],
    ]);
    const questions = parsedQuestions(grid);
    const first = buildWritePlan({ results: resultsFor(questions, { 1: ['$& 與 $1'] }), grid, originals: {}, marker: MARKER });
    expect(first.cells[0]?.next).toBe('答：$& 與 $1。');
    // 第一次匯出後格子變成答案；第二次匯出以備份的原值為基準，結果相同（FR-013）。
    const written = withValues(grid, { G2: first.cells[0]!.next });
    const second = buildWritePlan({ results: resultsFor(questions, { 1: ['$& 與 $1'] }), grid: written, originals: { G2: '答：{{答}}。' }, marker: MARKER });
    expect(second.cells[0]).toMatchObject({ next: '答：$& 與 $1。', current: '答：$& 與 $1。', overwrites: false });
  });

  it('會覆蓋：目前不是空白且與寫入內容不同；目前是數字時以文字比較', async () => {
    const grid = await fixtureGrid('T1-single.xlsx');
    const questions = parsedQuestions(grid);
    const [first, second, third] = questions.map((question) => question.subQuestions[0]!.answerCell.a1);
    const edited = withValues(grid, { [first!]: '舊答案', [second!]: 42, [third!]: '相同' });
    const plan = buildWritePlan({ results: resultsFor(questions, { 1: ['新答案'], 2: ['42'], 3: ['相同'], 4: ['x'] }), grid: edited, originals: {}, marker: MARKER });
    expect(plan.cells.slice(0, 4).map((cell) => [cell.current, cell.overwrites])).toEqual([
      ['舊答案', true],
      [42, false],
      ['相同', false],
      [null, false],
    ]);
  });
});
