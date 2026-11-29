import { describe, expect, it } from 'vitest';
import { formatTaipeiMinute, formatTaipeiSeconds, formatTaipeiTime } from '../../src/taipei-time';

describe('台北時間', () => {
  it('UTC 06:00 是台北 14:00', () => {
    const date = new Date('2026-10-22T06:00:00.000Z');
    expect(formatTaipeiMinute(date)).toBe('2026-10-22 14:00');
    expect(formatTaipeiTime(date)).toBe('14:00');
  });

  it('跨日：UTC 16:30 已是台北隔天 00:30（不是 24:30）', () => {
    const date = new Date('2026-10-22T16:30:00.000Z');
    expect(formatTaipeiMinute(date)).toBe('2026-10-23 00:30');
    expect(formatTaipeiTime(date)).toBe('00:30');
  });

  it('秒數直接捨去', () => {
    expect(formatTaipeiMinute(new Date('2026-12-31T15:59:59.999Z'))).toBe('2026-12-31 23:59');
  });

  it('HH:mm:ss 含秒數（003 送出時間）', () => {
    expect(formatTaipeiSeconds(new Date('2026-11-03T06:07:01.120Z'))).toBe('14:07:01');
    expect(formatTaipeiSeconds(new Date('2026-12-31T15:59:59.999Z'))).toBe('23:59:59');
  });
});
