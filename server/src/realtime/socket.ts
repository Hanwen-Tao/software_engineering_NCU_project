import type { Server as HttpServer } from 'node:http';
import type { ClientToServerEvents, ServerToClientEvents } from '@buzzer/shared';
import { Server, type Socket } from 'socket.io';
import type { Logger } from '../logger';
import type { TeacherAuth, TeacherSession } from '../teacher-auth/teacher-auth';

/** 這條連線目前加入的活動與角色（002 research R-02）；只記在連線上，不保存到檔案。 */
export type Membership =
  | { role: 'teacher'; activityId: string }
  | { role: 'student'; activityId: string; groupId: string; participantId: string }
  | { role: 'screen'; activityId: string };

/** 每條連線在伺服器端記下的資料。 */
export interface SocketData {
  /** 握手時以 `auth.teacherToken` 驗證通過的老師頁面；學生、大螢幕或憑證無效時為 `null`（002 research R-01）。 */
  teacher: TeacherSession | null;
  /** 一條連線同時只屬於一個活動、一種角色；還沒有加入時為 `null`。 */
  membership: Membership | null;
}

// 第三個型別參數是伺服器之間的事件，本系統只有一個伺服器，所以沒有。
export type RealtimeServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
export type RealtimeSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

export interface RealtimeDeps {
  teacherAuth: TeacherAuth;
  logger: Logger;
}

/** 伺服器每 10 秒確認一次連線，5 秒沒有回應就當成斷線（002 research R-09）。 */
export const PING_INTERVAL_MS = 10_000;
export const PING_TIMEOUT_MS = 5_000;

/**
 * 在同一個 HTTP 伺服器上建立 Socket.IO（001 research R-05、002 contracts/realtime.md）。
 * 握手時驗證老師憑證，但無效時不拒絕連線：學生與大螢幕本來就不帶憑證，老師事件再個別檢查。
 * 活動事件由 `activity-channel.ts` 的 `registerActivityChannel` 註冊。
 */
export function attachRealtime(httpServer: HttpServer, deps: RealtimeDeps): RealtimeServer {
  const io: RealtimeServer = new Server(httpServer, { serveClient: false, pingInterval: PING_INTERVAL_MS, pingTimeout: PING_TIMEOUT_MS });

  io.use((socket, next) => {
    const auth: unknown = socket.handshake.auth;
    const token = typeof auth === 'object' && auth !== null && 'teacherToken' in auth ? auth.teacherToken : undefined;
    socket.data.teacher = deps.teacherAuth.verify(token);
    socket.data.membership = null;
    next();
  });

  io.on('connection', (socket) => {
    deps.logger.debug({ socketId: socket.id, teacher: socket.data.teacher !== null }, '即時連線建立');
    socket.on('disconnect', (reason) => {
      deps.logger.debug({ socketId: socket.id, reason }, '即時連線中斷');
    });
  });
  return io;
}
