import { ActivitySchema, type Activity, type TeacherBy } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../src/http/api-error';
import { checkTimeLimit, extendTimer, isDue, millisecondsUntilEnd, startTimer } from '../../../src/timer/timer-rules';
import { activityInPhase } from '../../helpers/activity-sample';

const by: TeacherBy = { kind: 'teacher', teacherSessionId: '0f1e2d3c-4b5a-4968-8776-655443322110' };
/** activityInPhase 的「開始」時間。 */
const STARTED = new Date('2026-11-03T06:05:00.000Z');
const after = (seconds: number) => new Date(STARTED.getTime() + seconds * 1000);

function timed(limitSeconds: number, overrides: Partial<Activity> = {}): Activity {
  return activityInPhase('running', { timer: startTimer(limitSeconds, STARTED), ...overrides });
}

function codeOf(run: () => unknown): { code: string; message: string; details: unknown } | null {
  try {
    run();
    return null;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return { code: error.code, message: error.message, details: error.details };
  }
}

describe('時限（006 FR-012、research R-05）', () => {
  it('30～3600 秒、30 的倍數可以；其他回 TIME_LIMIT_INVALID 並附上範圍', () => {
    for (const seconds of [30, 60, 90, 3600]) expect(codeOf(() => checkTimeLimit(seconds))).toBeNull();
    for (const seconds of [0, 15, 45, 3630, -30]) {
      expect(codeOf(() => checkTimeLimit(seconds))).toEqual({
        code: 'TIME_LIMIT_INVALID',
        message: '時限要在 30 秒～60 分鐘之間，而且是 30 秒的倍數。',
        details: { min: 30, max: 3600, step: 30 },
      });
    }
  });

  it('開始時的時限：結束時間點 = 開始 + 時限，活動通過 schema', () => {
    const timer = startTimer(90, STARTED);
    expect(timer).toEqual({ limitSeconds: 90, startedAt: '2026-11-03T06:05:00.000Z', endsAt: '2026-11-03T06:06:30.000Z', extensions: [] });
    expect(ActivitySchema.safeParse(timed(90)).success).toBe(true);
  });

  it('結束時間點：等於也算已到（FR-014）；剩餘毫秒不會是負數', () => {
    const timer = startTimer(60, STARTED);
    expect(isDue(timer, after(59.999))).toBe(false);
    expect(isDue(timer, after(60))).toBe(true);
    expect(millisecondsUntilEnd(timer, after(45))).toBe(15_000);
    expect(millisecondsUntilEnd(timer, after(75))).toBe(0);
  });
});

describe('延長（006 FR-019）', () => {
  it('延長後結束時間點往後移並加一筆紀錄，活動通過 schema', () => {
    const timer = extendTimer(timed(60), 60, after(40), by);
    expect(timer.endsAt).toBe('2026-11-03T06:07:00.000Z');
    expect(timer.extensions).toEqual([{ at: '2026-11-03T06:05:40.000Z', addSeconds: 60, by }]);
    expect(ActivitySchema.safeParse(timed(60, { timer })).success).toBe(true);
    // 再延長一次
    const twice = extendTimer(timed(60, { timer }), 30, after(100), by);
    expect(twice.endsAt).toBe('2026-11-03T06:07:30.000Z');
    expect(twice.extensions).toHaveLength(2);
  });

  it('不在搶答中、不限時、時間已到時被拒', () => {
    expect(codeOf(() => extendTimer(activityInPhase('preparing'), 30, after(0), by))?.code).toBe('TIMER_NOT_RUNNING');
    expect(codeOf(() => extendTimer(activityInPhase('ended', { timer: startTimer(60, STARTED) }), 30, after(10), by))?.code).toBe('TIMER_NOT_RUNNING');
    expect(codeOf(() => extendTimer(activityInPhase('running'), 30, after(10), by))?.code).toBe('TIMER_NOT_SET');
    expect(codeOf(() => extendTimer(timed(60), 30, after(60), by))?.code).toBe('TIME_UP');
  });

  it('延長量不是 30 的倍數或小於 30 → TIME_LIMIT_INVALID', () => {
    for (const seconds of [0, 20, 45, -30]) expect(codeOf(() => extendTimer(timed(60), seconds, after(10), by))?.code).toBe('TIME_LIMIT_INVALID');
  });

  it('延長後總時限超過 60 分鐘 → TIMER_EXTEND_TOO_LONG，訊息寫出最多還能延長多少', () => {
    expect(codeOf(() => extendTimer(timed(3000), 630, after(10), by))).toEqual({
      code: 'TIMER_EXTEND_TOO_LONG',
      message: '總時限最多 60 分鐘，最多還能延長 10 分鐘。',
      details: { remainingSeconds: 600 },
    });
    expect(codeOf(() => extendTimer(timed(3000), 600, after(10), by))).toBeNull();
    expect(codeOf(() => extendTimer(timed(3600), 30, after(10), by))).toEqual({
      code: 'TIMER_EXTEND_TOO_LONG',
      message: '總時限已經是 60 分鐘，不能再延長。',
      details: { remainingSeconds: 0 },
    });
  });
});
