import { ExtendTimerRequestSchema, type TeacherSnapshot } from '@buzzer/shared';
import type { ActivityService, Decision } from '../activities/activity-service';
import { ApiError } from '../http/api-error';
import type { Logger } from '../logger';
import type { ActivityHandlers } from '../realtime/activity-channel';
import { TEACHER_AUTH_MESSAGES } from '../teacher-auth/messages';
import type { TeacherSession } from '../teacher-auth/teacher-auth';
import { authRequiredError } from '../teacher-auth/teacher-auth-middleware';
import { extendTimer, millisecondsUntilEnd } from './timer-rules';

/** 排程用的計時器；正式執行時是 `setTimeout`，整合測試換成跟著假時鐘走的版本。 */
export interface TimerScheduler {
  schedule(callback: () => void, delayMs: number): unknown;
  cancel(handle: unknown): void;
}

export const realScheduler: TimerScheduler = {
  schedule: (callback, delayMs) => setTimeout(callback, delayMs),
  cancel: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** 自動結束保存失敗時，隔多久再試一次。 */
const RETRY_MS = 1_000;

export interface TimerServiceDeps {
  activities: ActivityService;
  clock: () => Date;
  logger: Logger;
  scheduler: TimerScheduler;
}

/**
 * 倒數計時（006 research R-06）：為每個有時限、「搶答中」的活動排一個計時器，時間到時呼叫 `ActivityService.endByTimer`。
 * 開始、延長之後與啟動時都以 `sync` 重新排程；伺服器關閉時 `close` 清除全部計時器。
 */
export class TimerService {
  readonly #deps: TimerServiceDeps;
  readonly #handles = new Map<string, unknown>();

  constructor(deps: TimerServiceDeps) {
    this.#deps = deps;
  }

  /**
   * 啟動時恢復倒數（FR-018）：已過結束時間點的活動直接結束（切換紀錄的時間是結束時間點），還沒到的重新排程。
   * 在開始接受連線前呼叫。
   */
  async resume(): Promise<void> {
    for (const { activity } of this.#deps.activities.allStates()) {
      if (activity.phase !== 'running' || activity.timer === undefined) continue;
      if (millisecondsUntilEnd(activity.timer, this.#deps.clock()) === 0) {
        try {
          await this.#deps.activities.endByTimer(activity.id);
        } catch (error) {
          this.#deps.logger.error({ err: error, activityId: activity.id }, '啟動時自動結束失敗，稍後再試');
        }
      }
      this.sync(activity.id);
    }
  }

  /** 依目前的狀態重新排程：「搶答中」且有時限時排在結束時間點，其他情況清除。 */
  sync(activityId: string): void {
    this.#clear(activityId);
    const activity = this.#deps.activities.getById(activityId);
    if (activity === null || activity.phase !== 'running' || activity.timer === undefined) return;
    this.#schedule(activityId, millisecondsUntilEnd(activity.timer, this.#deps.clock()));
  }

  /** 延長時限（FR-019）：在活動的依序佇列內檢查與保存，廣播給所有人後重新排程。 */
  async extend(activityId: string, addSeconds: number, teacher: TeacherSession): Promise<TeacherSnapshot> {
    const outcome = await this.#deps.activities.transact(activityId, ({ activity }): Decision<null> => {
      const timer = extendTimer(activity, addSeconds, this.#deps.clock(), { kind: 'teacher', teacherSessionId: teacher.sessionId });
      return { change: { activity: { ...activity, revision: activity.revision + 1, timer }, broadcast: 'everyone' }, result: null };
    });
    this.sync(activityId);
    this.#deps.logger.info({ activityId, addSeconds, endsAt: outcome.state.activity.timer?.endsAt }, '時限已延長');
    if (outcome.broadcast === null) throw new Error('延長時限必須廣播');
    return outcome.broadcast.teacher;
  }

  /** 清除全部計時器（伺服器關閉、測試重新啟動時）。 */
  close(): void {
    for (const activityId of [...this.#handles.keys()]) this.#clear(activityId);
  }

  #schedule(activityId: string, delayMs: number): void {
    const handle = this.#deps.scheduler.schedule(() => void this.#fire(activityId), delayMs);
    this.#handles.set(activityId, handle);
  }

  #clear(activityId: string): void {
    const handle = this.#handles.get(activityId);
    if (handle === undefined) return;
    this.#deps.scheduler.cancel(handle);
    this.#handles.delete(activityId);
  }

  async #fire(activityId: string): Promise<void> {
    this.#handles.delete(activityId);
    try {
      const result = await this.#deps.activities.endByTimer(activityId);
      // 計時器比時鐘早一點觸發，或在排程之後才延長：依新的結束時間點重新排程。
      if (result === 'not-due') this.sync(activityId);
    } catch (error) {
      this.#deps.logger.error({ err: error, activityId }, '自動結束失敗，稍後再試');
      if (!this.#handles.has(activityId)) this.#schedule(activityId, RETRY_MS);
    }
  }
}

export interface TimerHandlerDeps {
  timers: TimerService;
}

/** 006 的即時事件 `teacher:extend-timer`（contracts/realtime.md）；角色檢查同 002 的 `teacher:change-phase`。 */
export function createTimerHandlers(deps: TimerHandlerDeps): ActivityHandlers {
  const { timers } = deps;
  return {
    'teacher:extend-timer': {
      schema: ExtendTimerRequestSchema,
      handle: async (socket, { activityId, addSeconds }) => {
        const role = socket.data.membership?.role;
        if (role === 'student' || role === 'screen') {
          throw new ApiError('NOT_TEACHER', TEACHER_AUTH_MESSAGES.notTeacher.message, { hint: TEACHER_AUTH_MESSAGES.notTeacher.hint });
        }
        const teacher = socket.data.teacher;
        if (teacher === null) throw authRequiredError();
        return { snapshot: await timers.extend(activityId, addSeconds, teacher) };
      },
    },
  };
}
