import type { CellValue } from '@buzzer/shared';
import { CellGrid, parseRange } from '../../src/guided-notes/cell-grid';

/**
 * 以「每列一個陣列」加上 A1 合併範圍字串建立儲存格網格，供解析器測試合成各種版型。
 *
 * ```ts
 * buildGrid(
 *   [
 *     [null, '題號', '題目', null, null, null, '作答', null],
 *     [null, 1, '第一題', null, null, null, '（1）', null],
 *   ],
 *   ['G1:H1'],
 * );
 * ```
 *
 * 合併範圍內非左上角的格子由 `CellGrid` 一律設為 `null`，所以測試寫成什麼值都不影響結果，
 * 和兩種來源的規則 2 相同（contracts/guided-notes-source.md）。
 */
export function buildGrid(rows: readonly (readonly (CellValue | undefined)[])[], merges: readonly string[] = [], sheetName = '學習單'): CellGrid {
  return new CellGrid({ sheetName, rows, merges: merges.map(parseRange) });
}
