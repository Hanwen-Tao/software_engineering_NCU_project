import { describe, expect, it } from 'vitest';
import { CellRefSchema, cellRef, columnToLetters, lettersToColumn, parseA1, toA1 } from '../../src/cell-ref';

describe('欄號與欄字母', () => {
  it.each([
    [1, 'A'],
    [7, 'G'],
    [26, 'Z'],
    [27, 'AA'],
    [52, 'AZ'],
    [53, 'BA'],
    [702, 'ZZ'],
    [703, 'AAA'],
    [16384, 'XFD'],
  ])('%i ↔ %s', (column, letters) => {
    expect(columnToLetters(column)).toBe(letters);
    expect(lettersToColumn(letters)).toBe(column);
  });

  it('1～2000 往返轉換結果不變', () => {
    for (let column = 1; column <= 2000; column++) {
      expect(lettersToColumn(columnToLetters(column))).toBe(column);
    }
  });

  it('欄字母不分大小寫', () => {
    expect(lettersToColumn('aa')).toBe(27);
  });

  it.each([0, -1, 1.5, Number.NaN])('欄號 %s 不是正整數時拋出錯誤', (column) => {
    expect(() => columnToLetters(column)).toThrow(RangeError);
  });

  it.each(['', 'A1', '題號'])('欄字母「%s」無效時拋出錯誤', (letters) => {
    expect(() => lettersToColumn(letters)).toThrow(RangeError);
  });
});

describe('A1 表示法', () => {
  it('解析 G5、H11、AA100', () => {
    expect(parseA1('G5')).toEqual({ row: 5, column: 7 });
    expect(parseA1('h11')).toEqual({ row: 11, column: 8 });
    expect(parseA1('AA100')).toEqual({ row: 100, column: 27 });
  });

  it('產生 A1 後再解析，結果不變', () => {
    expect(parseA1(toA1(13, 703))).toEqual({ row: 13, column: 703 });
  });

  it.each(['', 'G', '5', 'G0', 'G05', 'G5:H5', '$G$5'])('「%s」不是有效的儲存格位置', (a1) => {
    expect(() => parseA1(a1)).toThrow(RangeError);
  });
});

describe('cellRef', () => {
  it('a1 由列與欄產生', () => {
    expect(cellRef('學習單', 5, 7)).toEqual({ sheet: '學習單', row: 5, column: 7, a1: 'G5' });
  });

  it('工作表名稱不可為空', () => {
    expect(() => cellRef('', 1, 1)).toThrow(RangeError);
  });

  it('schema 接受 cellRef 產生的位置', () => {
    expect(CellRefSchema.safeParse(cellRef('學習單', 11, 8)).success).toBe(true);
  });

  it('schema 拒絕 a1 與列欄不一致的位置', () => {
    const result = CellRefSchema.safeParse({ sheet: '學習單', row: 5, column: 7, a1: 'H5' });
    expect(result.success).toBe(false);
  });

  it('schema 拒絕從 0 起算的座標', () => {
    expect(CellRefSchema.safeParse({ sheet: '學習單', row: 0, column: 1, a1: 'A0' }).success).toBe(false);
  });
});
