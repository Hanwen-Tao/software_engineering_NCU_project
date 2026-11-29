import {
  type Activity,
  TIME_LIMIT_MAX_SECONDS,
  TIME_LIMIT_MIN_SECONDS,
  TIME_LIMIT_STEP_SECONDS,
  type TeacherBy,
  type Timer,
  isValidExtension,
  isValidTimeLimit,
  remainingExtensionSeconds,
} from '@buzzer/shared';
import { ApiError } from '../http/api-error';
import { TIMER_MESSAGES } from './messages';

/**
 * 時限與延長的規則（006 research R-05、R-06，純函式）：檢查失敗時丟出 `ApiError`，
 * 可以不經過計時器與即時通道單獨測試。
 */

/** 開始時的時限（FR-012）：不是 30～3600、30 的倍數時丟出 `TIME_LIMIT_INVALID`。 */
export function checkTimeLimit(seconds: number): void {
  if (isValidTimeLimit(seconds)) return;
  const text = TIMER_MESSAGES.timeLimitInvalid;
  throw new ApiError('TIME_LIMIT_INVALID', text.message, {
    hint: text.hint,
    details: { min: TIME_LIMIT_MIN_SECONDS, max: TIME_LIMIT_MAX_SECONDS, step: TIME_LIMIT_STEP_SECONDS },
  });
}

/** 「開始」那一次保存時寫入的時限；`startedAt` 等於開始的切換時間。 */
export function startTimer(limitSeconds: number, startedAt: Date): Timer {
  return {
    limitSeconds,
    startedAt: startedAt.toISOString(),
    endsAt: new Date(startedAt.getTime() + limitSeconds * 1000).toISOString(),
    extensions: [],
  };
}

/** 延長（FR-019）：檢查後回傳延長後的時限；`now` 是伺服器收到延長的時間。 */
export function extendTimer(activity: Activity, addSeconds: number, now: Date, by: TeacherBy): Timer {
  if (activity.phase !== 'running') {
    const text = TIMER_MESSAGES.notRunning;
    throw new ApiError('TIMER_NOT_RUNNING', text.message, { hint: text.hint });
  }
  const { timer } = activity;
  if (timer === undefined) {
    const text = TIMER_MESSAGES.notSet;
    throw new ApiError('TIMER_NOT_SET', text.message, { hint: text.hint });
  }
  if (isDue(timer, now)) {
    const text = TIMER_MESSAGES.timeUp;
    throw new ApiError('TIME_UP', text.message, { hint: text.hint });
  }
  if (!isValidExtension(addSeconds)) {
    const text = TIMER_MESSAGES.extensionInvalid;
    throw new ApiError('TIME_LIMIT_INVALID', text.message, {
      hint: text.hint,
      details: { min: TIME_LIMIT_STEP_SECONDS, max: TIME_LIMIT_MAX_SECONDS, step: TIME_LIMIT_STEP_SECONDS },
    });
  }
  const remainingSeconds = remainingExtensionSeconds(timer);
  if (addSeconds > remainingSeconds) {
    const text = TIMER_MESSAGES.extendTooLong(remainingSeconds);
    throw new ApiError('TIMER_EXTEND_TOO_LONG', text.message, { hint: text.hint, details: { remainingSeconds } });
  }
  return {
    ...timer,
    endsAt: new Date(Date.parse(timer.endsAt) + addSeconds * 1000).toISOString(),
    extensions: [...timer.extensions, { at: now.toISOString(), addSeconds, by }],
  };
}

/** 已到達結束時間點（等於也算，FR-014）。 */
export function isDue(timer: Pick<Timer, 'endsAt'>, now: Date): boolean {
  return now.getTime() >= Date.parse(timer.endsAt);
}

/** 距離結束時間點還有多少毫秒；已過時為 0。 */
export function millisecondsUntilEnd(timer: Pick<Timer, 'endsAt'>, now: Date): number {
  return Math.max(0, Date.parse(timer.endsAt) - now.getTime());
}
