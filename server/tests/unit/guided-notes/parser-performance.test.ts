import type { CellValue } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { parseGuidedNotes } from '../../../src/guided-notes/parser';
import { buildGrid } from '../../helpers/grid-builder';

/** 100 題：每 5 題中有 1 題是三個小題的題組（共 20 題），其餘是 G:H 合併作答格的單題，題間有整列合併的空白列。 */
function hundredQuestions() {
  const rows: CellValue[][] = [[], [null, '計算機概論 學習單'], [], [null, '題號', '題目', null, null, null, '作答', null]];
  const merges = ['B2:H2', 'C4:F4', 'G4:H4'];
  for (let number = 1; number <= 100; number++) {
    const top = rows.length + 1;
    if (number % 5 === 0) {
      for (let order = 1; order <= 3; order++) {
        rows.push([null, order === 1 ? number : null, `第 ${number} 題第 ${order} 小題`, null, null, null, `（${order}）`, null]);
        merges.push(`C${top + order - 1}:F${top + order - 1}`);
      }
      merges.push(`B${top}:B${top + 2}`);
    } else {
      rows.push([null, number, `第 ${number} 題`, null, null, null, null, null]);
      merges.push(`C${top}:F${top}`, `G${top}:H${top}`);
    }
    rows.push([]);
    merges.push(`B${rows.length}:H${rows.length}`);
  }
  return buildGrid(rows, merges);
}

describe('效能（SC-003）', () => {
  it('100 題（含 20 題三個小題的題組）在 1 秒內解析完成', () => {
    const grid = hundredQuestions();
    const startedAt = performance.now();
    const result = parseGuidedNotes(grid);
    const elapsed = performance.now() - startedAt;

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.stats).toEqual({ questionCount: 100, singleCount: 80, groupCount: 20, answerCellCount: 140 });
      expect(result.warnings).toEqual([]);
    }
    expect(elapsed).toBeLessThan(1000);
  });
});
