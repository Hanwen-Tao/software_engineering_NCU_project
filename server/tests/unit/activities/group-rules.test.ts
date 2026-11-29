import { describe, expect, it } from 'vitest';
import { checkGroups } from '../../../src/activities/group-rules';
import { ApiError } from '../../../src/http/api-error';

function caught(names: string[]): ApiError {
  try {
    checkGroups(names);
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('預期要失敗');
}

const groups = (count: number) => Array.from({ length: count }, (_, index) => `第 ${index + 1} 組`);

describe('checkGroups（FR-006、FR-007）', () => {
  it.each([2, 4, 10])('%i 組通過', (count) => {
    expect(checkGroups(groups(count))).toEqual(groups(count));
  });

  it.each([0, 1, 11])('%i 組 → INVALID_GROUP_COUNT，說明要在 2～10 組之間', (count) => {
    const error = caught(groups(count));
    expect(error.code).toBe('INVALID_GROUP_COUNT');
    expect(error.status).toBe(422);
    expect(error.message).toContain('2～10 組');
    expect(error.hint).toBeTruthy();
    expect(error.details).toEqual({ min: 2, max: 10, actual: count });
  });

  it.each([
    ['空字串', ''],
    ['半形空白', '   '],
    ['全形空白', '　　'],
  ])('組名%s → INVALID_GROUP_NAME empty，指出是哪一組', (_label, name) => {
    const error = caught(['A 組', 'B 組', name]);
    expect(error.code).toBe('INVALID_GROUP_NAME');
    expect(error.message).toBe('第 3 組的名稱是空白的。');
    expect(error.details).toEqual({ groupIndex: 2, reason: 'empty' });
  });

  it('20 字通過，21 字 → too-long（以字元計算，不是位元組）', () => {
    expect(checkGroups(['一'.repeat(20), 'B'])).toEqual(['一'.repeat(20), 'B']);
    const error = caught(['A', '一'.repeat(21)]);
    expect(error.code).toBe('INVALID_GROUP_NAME');
    expect(error.message).toBe('第 2 組的名稱超過 20 字。');
    expect(error.details).toEqual({ groupIndex: 1, reason: 'too-long' });
  });

  it('去除前後空白後相同的組名 → duplicate，指出和第幾組重複', () => {
    const error = caught(['A 組', 'B 組', ' A 組 ']);
    expect(error.code).toBe('INVALID_GROUP_NAME');
    expect(error.message).toBe('第 3 組的名稱和第 1 組重複。');
    expect(error.hint).toBe('請把每一組的名稱改成不同的文字。');
    expect(error.details).toEqual({ groupIndex: 2, reason: 'duplicate', duplicateOfIndex: 0 });
  });

  it('組名以去除前後空白後的值保存', () => {
    expect(checkGroups(['  紅隊 ', '　藍隊'])).toEqual(['紅隊', '藍隊']);
  });

  it('組數錯誤優先於組名錯誤', () => {
    expect(caught(['']).code).toBe('INVALID_GROUP_COUNT');
  });
});
