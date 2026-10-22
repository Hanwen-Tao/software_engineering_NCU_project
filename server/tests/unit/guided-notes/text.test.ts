import { describe, expect, it } from 'vitest';
import { containsMarker, extractLabel, normalizeForMatch } from '../../../src/guided-notes/parser/text';

describe('normalizeForMatch（research R-11）', () => {
  it('NFKC 正規化：全形轉半形', () => {
    expect(normalizeForMatch('１２．')).toBe('12.');
    expect(normalizeForMatch('Ｑ７')).toBe('Q7');
  });

  it('去除所有空白，包含全形空白、Tab 與換行', () => {
    expect(normalizeForMatch(' 題 號 ')).toBe('題號');
    expect(normalizeForMatch('作　答')).toBe('作答');
    expect(normalizeForMatch('題\t目\n')).toBe('題目');
  });
});

describe('extractLabel（Q7、FR-013）', () => {
  it('全形括號：保留原寫法並取出數字', () => {
    expect(extractLabel('（1）')).toEqual({ label: '（1）', number: 1, rest: '' });
  });

  it('半形括號', () => {
    expect(extractLabel('(2)')).toEqual({ label: '(2)', number: 2, rest: '' });
  });

  it('括號內有空白、數字為全形', () => {
    expect(extractLabel('（ 3 ）')).toEqual({ label: '（ 3 ）', number: 3, rest: '' });
    expect(extractLabel('（１２）')).toEqual({ label: '（１２）', number: 12, rest: '' });
  });

  it('標籤後面還有其他內容時放在 rest', () => {
    expect(extractLabel('（1）已填')).toEqual({ label: '（1）', number: 1, rest: '已填' });
    expect(extractLabel('(1) {{答}}')).toEqual({ label: '(1)', number: 1, rest: ' {{答}}' });
  });

  it('前面的空白不算在標籤裡', () => {
    expect(extractLabel('  （1）')).toEqual({ label: '（1）', number: 1, rest: '' });
  });

  it.each(['1', '答案（1）', '（a）', '()', '（）', '（1', '1）', '', '   '])('「%s」不是標籤', (text) => {
    expect(extractLabel(text)).toBeNull();
  });
});

describe('containsMarker（Q8、FR-014）', () => {
  it('偵測 {{答}}，比對前統一全形與半形並去除空白', () => {
    expect(containsMarker('{{答}}', '{{答}}')).toBe(true);
    expect(containsMarker('（1）｛｛答｝｝', '{{答}}')).toBe(true);
    expect(containsMarker('{ {答} }', '{{答}}')).toBe(true);
  });

  it('沒有標記', () => {
    expect(containsMarker('{{答案}}', '{{答}}')).toBe(false);
    expect(containsMarker('答', '{{答}}')).toBe(false);
  });
});
