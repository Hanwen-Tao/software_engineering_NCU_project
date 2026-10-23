import { describe, expect, it } from 'vitest';
import { resolveTeacherPin } from '../../../src/teacher-auth/teacher-pin';

describe('resolveTeacherPin（002 research R-01）', () => {
  it('有設定 TEACHER_PIN 時直接使用，不產生亂數', () => {
    let called = false;
    const result = resolveTeacherPin('configured-pin', () => {
      called = true;
      return 0;
    });
    expect(result).toEqual({ pin: 'configured-pin', generated: false });
    expect(called).toBe(false);
  });

  it('沒有設定時以注入的亂數產生 6 位數字，並標示為本次啟動產生', () => {
    const calls: [number, number][] = [];
    const result = resolveTeacherPin(null, (min, max) => {
      calls.push([min, max]);
      return 731_905;
    });
    expect(result).toEqual({ pin: '731905', generated: true });
    expect(calls).toEqual([[0, 1_000_000]]);
  });

  it('亂數較小時前面補 0，仍是 6 位數字', () => {
    expect(resolveTeacherPin(null, () => 4219)).toEqual({ pin: '004219', generated: true });
    expect(resolveTeacherPin(null, () => 0)).toEqual({ pin: '000000', generated: true });
  });
});
