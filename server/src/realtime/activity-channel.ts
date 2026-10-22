import { type AckCallback, type AckFailure, type ClientToServerEvents, TeacherWatchRequestSchema } from '@buzzer/shared';
import type { z } from 'zod';
import type { ActivityService } from '../activities/activity-service';
import { ACTIVITY_MESSAGES } from '../activities/messages';
import { emptyPresence, toTeacherSnapshot } from '../activities/snapshots';
import { ApiError } from '../http/api-error';
import { toApiError } from '../http/error-handler';
import type { Logger } from '../logger';
import { authRequiredError } from '../teacher-auth/teacher-auth-middleware';
import { leaveActivityRooms, teacherRoom } from './rooms';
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
  /** 各 user story 加入的事件處理（US1 `teacher:watch`、US2 `student:*`、US3 `teacher:change-phase`、US5 `screen:watch`）。 */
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
  clock: () => Date;
}

/** 002 的活動事件（contracts/realtime.md「用戶端 → 伺服器」）。 */
export function createActivityHandlers(deps: ActivityHandlerDeps): ActivityHandlers {
  const { activities, clock } = deps;

  const findActivity = (activityId: string) => {
    const activity = activities.getById(activityId);
    if (activity === null) {
      throw new ApiError('ACTIVITY_NOT_FOUND', ACTIVITY_MESSAGES.activityNotFound.message, { hint: ACTIVITY_MESSAGES.activityNotFound.hint });
    }
    return activity;
  };

  return {
    'teacher:watch': {
      schema: TeacherWatchRequestSchema,
      handle: (socket, { activityId }) => {
        if (socket.data.teacher === null) throw authRequiredError();
        const activity = findActivity(activityId);
        leaveActivityRooms(socket);
        void socket.join(teacherRoom(activity.id));
        return { snapshot: toTeacherSnapshot(activity, emptyPresence(activity), clock()) };
      },
    },
  };
}
