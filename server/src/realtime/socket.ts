import type { Server as HttpServer } from 'node:http';
import type { ClientToServerEvents, ServerToClientEvents } from '@buzzer/shared';
import { Server } from 'socket.io';

export type RealtimeServer = Server<ClientToServerEvents, ServerToClientEvents>;

/**
 * 在同一個 HTTP 伺服器上建立 Socket.IO（research R-05）。
 * 001 只記錄連線與斷線，002 起加入活動房間與事件。
 */
export function attachRealtime(httpServer: HttpServer, log: (message: string) => void): RealtimeServer {
  const io: RealtimeServer = new Server(httpServer, { serveClient: false });
  io.on('connection', (socket) => {
    log(`即時連線建立：${socket.id}`);
    socket.on('disconnect', (reason) => {
      log(`即時連線中斷：${socket.id}（${reason}）`);
    });
  });
  return io;
}
