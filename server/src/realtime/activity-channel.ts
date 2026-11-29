import {
  type AckCallback,
  type AckFailure,
  type Activity,
  ChangePhaseRequestSchema,
  type ClientToServerEvents,
  ScreenWatchRequestSchema,
  StudentJoinRequestSchema,
  StudentLeaveRequestSchema,
  TeacherWatchRequestSchema,
} from '@buzzer/shared';
import type { z } from 'zod';
import type { ActivityService } from '../activities/activity-service';
import { ACTIVITY_MESSAGES } from '../activities/messages';
import { toScreenSnapshot, toStudentSnapshot, toTeacherSnapshot } from '../activities/snapshots';
import { ApiError } from '../http/api-error';
import { toApiError } from '../http/error-handler';
import type { Logger } from '../logger';
import { TEACHER_AUTH_MESSAGES } from '../teacher-auth/messages';
import { authRequiredError } from '../teacher-auth/teacher-auth-middleware';
import type { PresenceTracker } from './presence';
import { groupRoom, leaveActivityRooms, screenRoom, teacherRoom } from './rooms';
import type { RealtimeServer, RealtimeSocket } from './socket';

type EventName = keyof ClientToServerEvents;
/** 事件的內容型別。 */
export type RequestOf<E extends EventName> = Parameters<ClientToServerEvents[E]>[0];
/** 事件成功時回覆的內容（不含 `ok: true`）。 */
export type ResultOf<E extends EventName> = Parameters<ClientToServerEvents[E]>[1] extends AckCallback<infer T> ? T : never;

/** 處理一個事件：成功時回傳回覆內容；失敗時丟出 `ApiError`。 */
export type EventHandler<E extends EventName> = (socket: RealtimeSocket, request: RequestOf<E>) => Promise<ResultOf<E>> | ResultOf<E>;

export type ActivityHandlers = { [E in EventName]?: { schema: z.ZodType<RequestOf<E>>; handle: EventHandler<E> } };

export interface ActivityChannelDeps {
  logger: Logger;
  /**
   * 各子功能的事件處理：002 的 `teacher:watch`、`teacher:change-phase`、`student:join`、`student:leave`、`screen:watch`
   * （`createActivityHandlers`），003 的 `student:submit`、`teacher:set-question-text`（`createBuzzingHandlers`），
   * 005 的 `teacher:set-ranking-rule`（`createFairnessHandlers`），006 的 `teacher:judge`（`createJudgingHandlers`）
   * 與 `teacher:extend-timer`（`createTimerHandlers`）。
   */
  handlers: ActivityHandlers;
  /** 連線中斷時呼叫（US2 用來更新線上人數）。 */
  onDisconnect?: (socket: RealtimeSocket) => void;
}

/**
 * 活動的即時事件（002 contracts/realtime.md）。每個事件都經過同一套處理：
 * 沒有回覆函式就忽略；內容以 shared 的 schema 驗證，失敗回覆 `VALIDATION_ERROR`；
 * `ApiError` 轉成 `{ ok: false, error }`；其他錯誤回覆 `INTERNAL_ERROR`，細節只寫進 log。
 * 002 沒有定義的事件不註冊，送來也不會有任何處理。
 */
export function registerActivityChannel(io: RealtimeServer, deps: ActivityChannelDeps): void {
  io.on('connection', (socket) => {
    for (const event of Object.keys(deps.handlers) as EventName[]) {
      listen(socket, event, deps);
    }
    if (deps.onDisconnect !== undefined) {
      const onDisconnect = deps.onDisconnect;
      socket.on('disconnect', () => onDisconnect(socket));
    }
  });
}

function listen<E extends EventName>(socket: RealtimeSocket, event: E, deps: ActivityChannelDeps): void {
  const entry = deps.handlers[event] as { schema: z.ZodType<RequestOf<E>>; handle: EventHandler<E> } | undefined;
  if (entry === undefined) return;
  const listener = async (request: unknown, ack: unknown) => {
    if (typeof ack !== 'function') return;
    const respond = ack as (response: unknown) => void;
    const parsed = entry.schema.safeParse(request);
    if (!parsed.success) {
      // 只記錄事件、連線與活動，不記錄送來的內容（可能含答案，憲章原則五）。
      deps.logger.info({ event, socketId: socket.id, activityId: socket.data.membership?.activityId }, '即時事件的內容格式不正確');
      respond(toFailure(parsed.error));
      return;
    }
    try {
      const result = await entry.handle(socket, parsed.data);
      respond({ ok: true, ...result });
    } catch (error) {
      const failure = toFailure(error);
      if (failure.error.code === 'INTERNAL_ERROR') {
        deps.logger.error({ err: error, event, socketId: socket.id }, '即時事件處理失敗');
      }
      respond(failure);
    }
  };
  // socket.io 的事件型別要求精確的監聽函式；這裡自己驗證內容，所以以 unknown 接收。
  socket.on(event, listener as never);
}

function toFailure(error: unknown): AckFailure {
  return { ok: false, ...toApiError(error).toBody() };
}

export interface ActivityHandlerDeps {
  activities: ActivityService;
  presence: PresenceTracker;
  clock: () => Date;
  /** 006：階段切換後重新排程自動結束（`TimerService.sync`）；只測 002 的情境可以省略。 */
  timers?: { sync(activityId: string): void };
}

/** 002 的活動事件（contracts/realtime.md「用戶端 → 伺服器」）與斷線時的處理。 */
export function createActivityHandlers(deps: ActivityHandlerDeps): Pick<ActivityChannelDeps, 'handlers' | 'onDisconnect'> {
  const { activities, presence, clock, timers } = deps;

  const findActivity = (activityId: string) => {
    const state = activities.getState(activityId);
    if (state === null) {
      throw new ApiError('ACTIVITY_NOT_FOUND', ACTIVITY_MESSAGES.activityNotFound.message, { hint: ACTIVITY_MESSAGES.activityNotFound.hint });
    }
    return state;
  };

  /** 老師房間收到最新的各組線上人數（FR-016）。 */
  const sendPresence = (socket: RealtimeSocket, activity: Activity) => {
    socket.nsp.to(teacherRoom(activity.id)).emit('teacher:presence', presence.countsFor(activity));
  };

  const findByCode = (code: string) => {
    const state = activities.getStateByCode(code);
    if (state === null) {
      throw new ApiError('ACTIVITY_CODE_NOT_FOUND', ACTIVITY_MESSAGES.activityCodeNotFound.message, { hint: ACTIVITY_MESSAGES.activityCodeNotFound.hint });
    }
    return state;
  };

  /** 離開目前的活動與角色；原本是學生時更新該活動的線上人數。 */
  const leaveCurrent = (socket: RealtimeSocket) => {
    const membership = socket.data.membership;
    leaveActivityRooms(socket);
    socket.data.membership = null;
    if (membership?.role !== 'student') return;
    presence.leave(membership.activityId, membership.groupId, socket.id);
    const activity = activities.getById(membership.activityId);
    if (activity !== null) sendPresence(socket, activity);
  };

  return {
    handlers: {
      'teacher:watch': {
        schema: TeacherWatchRequestSchema,
        handle: (socket, { activityId }) => {
          if (socket.data.teacher === null) throw authRequiredError();
          const state = findActivity(activityId);
          const { activity } = state;
          leaveCurrent(socket);
          void socket.join(teacherRoom(activity.id));
          socket.data.membership = { role: 'teacher', activityId: activity.id };
          // 回覆送出之後再送一次線上人數（contracts/realtime.md）；setImmediate 會排在回覆之後。
          setImmediate(() => socket.emit('teacher:presence', presence.countsFor(activity)));
          return { snapshot: toTeacherSnapshot(state, presence.countsFor(activity), clock()) };
        },
      },
      'teacher:change-phase': {
        schema: ChangePhaseRequestSchema,
        handle: async (socket, { activityId, to, timeLimitSeconds }) => {
          // 已經以學生或大螢幕身分加入的連線不能切換（SC-004）；還沒有角色的連線要先有老師憑證。
          const role = socket.data.membership?.role;
          if (role === 'student' || role === 'screen') {
            throw new ApiError('NOT_TEACHER', TEACHER_AUTH_MESSAGES.notTeacher.message, { hint: TEACHER_AUTH_MESSAGES.notTeacher.hint });
          }
          const teacher = socket.data.teacher;
          if (teacher === null) throw authRequiredError();
          const result = await activities.changePhase(activityId, to, teacher, timeLimitSeconds);
          timers?.sync(activityId);
          return { snapshot: result.teacher };
        },
      },
      'student:join': {
        schema: StudentJoinRequestSchema,
        handle: (socket, { code, groupId, participantId }) => {
          const state = findByCode(code);
          const { activity } = state;
          const group = activity.groups.find((candidate) => candidate.id === groupId);
          if (group === undefined) {
            throw new ApiError('GROUP_NOT_FOUND', ACTIVITY_MESSAGES.groupNotFound.message, { hint: ACTIVITY_MESSAGES.groupNotFound.hint });
          }
          leaveCurrent(socket);
          void socket.join(groupRoom(activity.id, group.id));
          socket.data.membership = { role: 'student', activityId: activity.id, groupId: group.id, participantId };
          presence.join(activity.id, group.id, socket.id);
          sendPresence(socket, activity);
          return {
            activityId: activity.id,
            group: { id: group.id, name: group.name },
            snapshot: toStudentSnapshot(state, group.id, clock()),
          };
        },
      },
      'student:leave': {
        schema: StudentLeaveRequestSchema,
        handle: (socket) => {
          if (socket.data.membership?.role === 'student') leaveCurrent(socket);
          return {};
        },
      },
      'screen:watch': {
        schema: ScreenWatchRequestSchema,
        handle: (socket, { code }) => {
          const state = findByCode(code);
          const { activity } = state;
          leaveCurrent(socket);
          void socket.join(screenRoom(activity.id));
          socket.data.membership = { role: 'screen', activityId: activity.id };
          return { snapshot: toScreenSnapshot(state, clock()) };
        },
      },
    },
    onDisconnect: (socket) => leaveCurrent(socket),
  };
}
