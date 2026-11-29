import { describe, expect, it } from 'vitest';
import { CellGrid, formatRange, parseRange } from '../../../src/guided-notes/cell-grid';
import { buildGrid } from '../../helpers/grid-builder';

describe('合併範圍的 A1 表示法', () => {
  it('解析 B5:B6 與 G11:H11', () => {
    expect(parseRange('B5:B6')).toEqual({ top: 5, left: 2, bottom: 6, right: 2 });
    expect(parseRange('G11:H11')).toEqual({ top: 11, left: 7, bottom: 11, right: 8 });
  });

  it('單一格子與反向寫法也能解析', () => {
    expect(parseRange('C3')).toEqual({ top: 3, left: 3, bottom: 3, right: 3 });
    expect(parseRange('H6:G5')).toEqual({ top: 5, left: 7, bottom: 6, right: 8 });
  });

  it('產生 A1 表示法', () => {
    expect(formatRange({ top: 4, left: 7, bottom: 4, right: 8 })).toBe('G4:H4');
  });

  it('無效的範圍拋出錯誤', () => {
    expect(() => parseRange('B5:')).toThrow(RangeError);
  });
});

describe('CellGrid', () => {
  it('座標從 1 起算，超出範圍回傳 null', () => {
    const grid = buildGrid([
      ['標題', null],
      [null, 2],
    ]);
    expect(grid.value(1, 1)).toBe('標題');
    expect(grid.value(2, 2)).toBe(2);
    expect(grid.value(0, 1)).toBeNull();
    expect(grid.value(1, 0)).toBeNull();
    expect(grid.value(3, 1)).toBeNull();
    expect(grid.value(1, 99)).toBeNull();
    expect(grid.value(1.5, 1)).toBeNull();
  });

  it('lastRow、lastColumn 只計算有值的格子；整張表空白時為 0', () => {
    const grid = buildGrid([
      [null, null, null],
      [null, '題號', null],
      [null, null, null],
      [null, null, null],
    ]);
    expect(grid.lastRow).toBe(2);
    expect(grid.lastColumn).toBe(2);
    const empty = buildGrid([[null], [null]]);
    expect(empty.lastRow).toBe(0);
    expect(empty.lastColumn).toBe(0);
  });

  it('空字串視為 null，其他文字不做修剪', () => {
    const grid = buildGrid([['', '  作答 ', 0, false]]);
    expect(grid.value(1, 1)).toBeNull();
    expect(grid.value(1, 2)).toBe('  作答 ');
    expect(grid.value(1, 3)).toBe(0);
    expect(grid.value(1, 4)).toBe(false);
  });

  it('合併範圍內只有左上角有值，其餘格子一律是 null', () => {
    const grid = buildGrid(
      [
        [null, 1, null, '（1）', null],
        [null, 1, null, '（2）', null],
      ],
      ['B1:B2'],
    );
    expect(grid.value(1, 2)).toBe(1);
    expect(grid.value(2, 2)).toBeNull();
    expect(grid.value(2, 4)).toBe('（2）');
  });

  it('topLeft 與 mergeAt 找出所屬的合併範圍', () => {
    const grid = buildGrid([[null, '作答', null]], ['B1:C2']);
    expect(grid.topLeft(2, 3)).toEqual({ row: 1, column: 2 });
    expect(grid.mergeAt(2, 3)).toEqual({ top: 1, left: 2, bottom: 2, right: 3 });
    expect(grid.topLeft(1, 1)).toEqual({ row: 1, column: 1 });
    expect(grid.mergeAt(1, 1)).toBeNull();
  });

  it('重疊的合併範圍以先出現的為準，並回報被略過的範圍', () => {
    const overlaps: string[] = [];
    const grid = new CellGrid({
      sheetName: '學習單',
      rows: [[1, 2, 3]],
      merges: [parseRange('A1:B1'), parseRange('B1:C1'), parseRange('A3:A4')],
      onOverlap: (kept, dropped) => overlaps.push(`${formatRange(dropped)} 與 ${formatRange(kept)}`),
    });
    expect(grid.merges.map(formatRange)).toEqual(['A1:B1', 'A3:A4']);
    expect(overlaps).toEqual(['B1:C1 與 A1:B1']);
    expect(grid.value(1, 3)).toBe(3);
  });

  it('不保留建立時傳入陣列的參照', () => {
    const rows: (string | null)[][] = [['題號']];
    const grid = buildGrid(rows);
    const [first] = rows;
    if (first !== undefined) first[0] = '改掉';
    expect(grid.value(1, 1)).toBe('題號');
  });
});
