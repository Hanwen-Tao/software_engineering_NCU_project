import type { ClientToServerEvents, ServerToClientEvents } from '@buzzer/shared';
import { type Socket, io } from 'socket.io-client';

export type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** 斷線後 0.5 秒開始重試，最長每 1.5 秒一次（002 research R-09）。 */
export const RECONNECTION_OPTIONS = { reconnectionDelay: 500, reconnectionDelayMax: 1500, randomizationFactor: 0.3 } as const;

/** 等待伺服器回覆的上限；逾時通常表示連線已中斷，重新連線後會再送一次加入事件。 */
export const ACK_TIMEOUT_MS = 5_000;

export interface ActivitySocket {
  socket: ClientSocket;
  /** 中斷連線並移除頁面事件的監聽。 */
  close(): void;
}

/**
 * 建立即時連線（與網頁同一個網址的 `/socket.io`）。老師頁面帶 `auth.teacherToken`；學生與大螢幕不帶。
 * 頁面回到前景或網路恢復時，若仍未連線就立刻重新連線，不等重試間隔（R-09：手機切回瀏覽器時盡快恢復）。
 */
export function createSocket(auth?: { teacherToken: string }): ActivitySocket {
  const socket: ClientSocket = io({ ...RECONNECTION_OPTIONS, ...(auth === undefined ? {} : { auth }) });

  const reconnectNow = () => {
    if (document.visibilityState === 'hidden' || socket.connected || !socket.active) return;
    // 正在等待重試時，先停掉等待再立刻連線。
    socket.disconnect();
    socket.connect();
  };
  document.addEventListener('visibilitychange', reconnectNow);
  window.addEventListener('online', reconnectNow);

  return {
    socket,
    close() {
      document.removeEventListener('visibilitychange', reconnectNow);
      window.removeEventListener('online', reconnectNow);
      socket.disconnect();
    },
  };
}
