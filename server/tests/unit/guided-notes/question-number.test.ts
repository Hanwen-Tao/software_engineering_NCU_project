import { describe, expect, it } from 'vitest';
import { normalizeQuestionNumber } from '../../../src/guided-notes/parser/question-number';

describe('題號正規化（Q4、FR-010）', () => {
  it.each([
    [1, 1],
    [1.0, 1],
    [12, 12],
    ['1', 1],
    ['1.', 1],
    ['3、', 3],
    ['１', 1],
    ['５．', 5],
    ['Q1', 1],
    ['q1', 1],
    ['Ｑ７', 7],
    ['第1題', 1],
    [' 第 1 題 ', 1],
    ['第８題', 8],
    [' 12 ', 12],
  ])('%j → %i', (raw, expected) => {
    expect(normalizeQuestionNumber(raw)).toBe(expected);
  });

  it.each([1.5, 0, -1, Number.NaN, Number.POSITIVE_INFINITY, '說明', '', '（以下空白）', '0', '-1', '1.5', '第一題', 'Q', '1.0', '1..', null, true, false])(
    '%j 無法辨識',
    (raw) => {
      expect(normalizeQuestionNumber(raw)).toBeNull();
    },
  );
});
