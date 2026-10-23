import { ACTIVITY_CODE_ALPHABET } from '@buzzer/shared';
import { randomInt } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { MAX_CODE_ATTEMPTS, generateActivityCode, normalizeActivityCode } from '../../../src/activities/activity-code';

/** 依序回傳指定字元在字元集中的位置，用來產生指定的代碼。 */
function scripted(...codes: string[]) {
  const indexes = codes.flatMap((code) => [...code].map((char) => ACTIVITY_CODE_ALPHABET.indexOf(char)));
  let position = 0;
  return (min: number, max: number) => {
    expect([min, max]).toEqual([0, ACTIVITY_CODE_ALPHABET.length]);
    const value = indexes[position];
    position += 1;
    if (value === undefined || value < 0) throw new Error('測試的亂數用完了');
    return value;
  };
}

describe('活動代碼（002 research R-07）', () => {
  it('字元集是 31 個字元，不含 0、O、1、I、L', () => {
    expect(ACTIVITY_CODE_ALPHABET).toHaveLength(31);
    for (const char of '0O1IL') expect(ACTIVITY_CODE_ALPHABET).not.toContain(char);
  });

  it('產生 6 個字元，全部在字元集中', () => {
    for (let index = 0; index < 200; index += 1) {
      const code = generateActivityCode(() => false, randomInt);
      expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u);
    }
  });

  it('和既有代碼重複時重新產生：前兩次重複，第三次成功', () => {
    const existing = new Set(['AAAAAA', 'BBBBBB']);
    const tried: string[] = [];
    const code = generateActivityCode((candidate) => {
      tried.push(candidate);
      return existing.has(candidate);
    }, scripted('AAAAAA', 'BBBBBB', 'K7M2QX'));
    expect(code).toBe('K7M2QX');
    expect(tried).toEqual(['AAAAAA', 'BBBBBB', 'K7M2QX']);
  });

  it(`連續 ${MAX_CODE_ATTEMPTS} 次重複時丟出錯誤`, () => {
    expect(MAX_CODE_ATTEMPTS).toBe(20);
    let attempts = 0;
    expect(() =>
      generateActivityCode(() => {
        attempts += 1;
        return true;
      }, randomInt),
    ).toThrow('連續 20 次');
    expect(attempts).toBe(20);
  });

  it.each([
    ['K7M2QX', 'K7M2QX'],
    [' k7m2qx ', 'K7M2QX'],
    ['Ｋ７Ｍ２ＱＸ', 'K7M2QX'],
    ['　k7M2qx\n', 'K7M2QX'],
  ])('正規化「%s」→ %s', (input, expected) => {
    expect(normalizeActivityCode(input)).toBe(expected);
  });
});
