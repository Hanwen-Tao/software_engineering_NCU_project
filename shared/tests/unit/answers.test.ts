import { describe, expect, it } from 'vitest';
import { ANSWER_MAX_LENGTH, checkAnswers, countAnswerCharacters, normalizeAnswer, subQuestionDisplayLabel } from '../../src';

const GROUP = ['（1）', '（2）'];

describe('答案正規化（003 research R-07、FR-023）', () => {
  it('去掉前後的半形空白、全形空白、換行、Tab、不換行空白與 BOM', () => {
    expect(normalizeAnswer('  CPU  ')).toBe('CPU');
    expect(normalizeAnswer('　中央處理器　')).toBe('中央處理器');
    expect(normalizeAnswer('\r\n\tCPU\n')).toBe('CPU');
    expect(normalizeAnswer(' CPU ')).toBe('CPU');
    expect(normalizeAnswer('﻿CPU')).toBe('CPU');
  });

  it('中間的空白、換行與全形英數保持原樣', () => {
    expect(normalizeAnswer(' 作業 系統 ')).toBe('作業 系統');
    expect(normalizeAnswer('第一行\n第二行')).toBe('第一行\n第二行');
    expect(normalizeAnswer('ＣＰＵ')).toBe('ＣＰＵ');
  });

  it('零寬空白不是空白字元，不會被去掉', () => {
    expect(normalizeAnswer('​')).toBe('​');
  });
});

describe('字數（D3：看得到的一個字算 1 個字）', () => {
  it('以字素計算', () => {
    expect(countAnswerCharacters('中央處理器')).toBe(5);
    expect(countAnswerCharacters('ＣＰＵ')).toBe(3);
    expect(countAnswerCharacters('é')).toBe(1);
    expect(countAnswerCharacters('👨‍👩‍👧‍👦')).toBe(1);
    expect(countAnswerCharacters('a\r\nb')).toBe(3);
    expect(countAnswerCharacters('')).toBe(0);
  });
});

describe('小題的顯示標籤', () => {
  it('有標籤時用標籤，沒有時用「第 n 小題」', () => {
    expect(subQuestionDisplayLabel('（2）', 1)).toBe('（2）');
    expect(subQuestionDisplayLabel(null, 0)).toBe('第 1 小題');
    expect(subQuestionDisplayLabel(null, 2)).toBe('第 3 小題');
  });
});

describe('checkAnswers（畫面與伺服器共用）', () => {
  it('單題與題組都填好時沒有問題，回傳正規化後的答案', () => {
    expect(checkAnswers([null], [' CPU '])).toEqual({ normalized: ['CPU'], problems: [] });
    expect(checkAnswers(GROUP, ['a', ' b\n'])).toEqual({ normalized: ['a', 'b'], problems: [] });
  });

  it('單題只有空白時是 empty', () => {
    expect(checkAnswers([null], [' 　\n']).problems).toEqual([{ kind: 'empty', index: 0, label: null }]);
  });

  it('題組依小題順序列出全部空白的小題', () => {
    expect(checkAnswers(GROUP, ['', '  ']).problems).toEqual([
      { kind: 'empty', index: 0, label: '（1）' },
      { kind: 'empty', index: 1, label: '（2）' },
    ]);
    expect(checkAnswers(GROUP, ['CPU', '']).problems).toEqual([{ kind: 'empty', index: 1, label: '（2）' }]);
  });

  it('沒有標籤的小題 label 為 null', () => {
    expect(checkAnswers([null, null], ['a', '']).problems).toEqual([{ kind: 'empty', index: 1, label: null }]);
  });

  it('去掉前後空白後剛好 200 字通過，201 字回傳 too-long 與字數', () => {
    expect(ANSWER_MAX_LENGTH).toBe(200);
    expect(checkAnswers([null], [` ${'字'.repeat(200)} `]).problems).toEqual([]);
    expect(checkAnswers([null], ['字'.repeat(201)]).problems).toEqual([{ kind: 'too-long', index: 0, label: null, length: 201 }]);
  });

  it('答案數量和小題數不同時只回傳 count-mismatch', () => {
    expect(checkAnswers(GROUP, ['']).problems).toEqual([{ kind: 'count-mismatch', expected: 2, actual: 1 }]);
    expect(checkAnswers([null], ['a', 'b']).problems).toEqual([{ kind: 'count-mismatch', expected: 1, actual: 2 }]);
  });

  it('同時有空白與超過字數的小題時兩種都列出，空白在前', () => {
    expect(checkAnswers(GROUP, ['字'.repeat(230), '']).problems).toEqual([
      { kind: 'empty', index: 1, label: '（2）' },
      { kind: 'too-long', index: 0, label: '（1）', length: 230 },
    ]);
  });
});
