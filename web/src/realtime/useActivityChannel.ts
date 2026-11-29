import type { Ack, AckFailure, ServerToClientEvents } from '@buzzer/shared';
import { useEffect, useRef, useState } from 'react';
import { type ActivitySocket, type ClientSocket, createSocket as createDefaultSocket } from './socket';

/** 連線狀態：第一次連線中、已連線、斷線後重新連線中（FR-026）。 */
export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting';

export type SnapshotEvent = 'teacher:snapshot' | 'student:snapshot' | 'screen:snapshot';
export type SnapshotOf<E extends SnapshotEvent> = Parameters<ServerToClientEvents[E]>[0];
export type ChannelError = AckFailure['error'];

export interface UseActivityChannelOptions<E extends SnapshotEvent, R extends { snapshot: SnapshotOf<E> }> {
  /** 目前的活動（例如老師頁面的活動編號、學生的代碼與組別）；改變時清掉快照並重新連線。`null` 表示不連線。 */
  key: string | null;
  /** 伺服器廣播快照的事件名稱。 */
  snapshotEvent: E;
  /** 每次連線成功（包含重新連線）都會呼叫，送出這個角色的加入事件並回傳回覆。 */
  join: (socket: ClientSocket) => Promise<Ack<R>>;
  /** 加入成功時呼叫（例如學生頁面保存身分）。 */
  onJoined?: (result: R) => void;
  /** 加入失敗時呼叫（例如代碼不存在時清掉身分）。 */
  onJoinError?: (error: ChannelError) => void;
  /** 老師頁面的握手資料。 */
  auth?: { teacherToken: string };
  /** 測試時換成假的連線。 */
  createSocket?: (auth?: { teacherToken: string }) => ActivitySocket;
}

export interface ActivityChannel<S> {
  snapshot: S | null;
  status: ConnectionStatus;
  /** 最近一次加入事件的錯誤；加入成功後清除。 */
  error: ChannelError | null;
  /** 目前的連線，頁面用來送出其他事件或監聽其他廣播。 */
  socket: ClientSocket | null;
}

interface ChannelState<S> extends ActivityChannel<S> {
  key: string | null;
}

/**
 * 即時通道的共用 hook（002 research R-04、R-10；003～006 共用）：建立連線，每次連線成功都送出加入事件，
 * 保存最新的快照。快照的 `revision` 比目前的小就忽略，否則整份取代；換到另一個活動時先清掉快照與版本號。
 */
export function useActivityChannel<E extends SnapshotEvent, R extends { snapshot: SnapshotOf<E> }>(
  options: UseActivityChannelOptions<E, R>,
): ActivityChannel<SnapshotOf<E>> {
  const { key, snapshotEvent } = options;
  const teacherToken = options.auth?.teacherToken;
  const [state, setState] = useState<ChannelState<SnapshotOf<E>>>(() => initialState(key));

  // 回呼函式每次畫面更新都可能是新的，放在 ref 裡，避免因此重新連線。
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  });

  useEffect(() => {
    if (key === null) return undefined;
    const create = callbacks.current.createSocket ?? createDefaultSocket;
    const channel = create(teacherToken === undefined ? undefined : { teacherToken });
    const { socket } = channel;
    let active = true;

    const update = (change: (current: ChannelState<SnapshotOf<E>>) => Partial<ChannelState<SnapshotOf<E>>>) => {
      if (!active) return;
      setState((current) => {
        const base = current.key === key ? current : initialState<SnapshotOf<E>>(key);
        return { ...base, ...change(base), key };
      });
    };
    const apply = (snapshot: SnapshotOf<E>) => {
      update((current) => (current.snapshot !== null && snapshot.revision < current.snapshot.revision ? {} : { snapshot }));
    };

    const onConnect = () => {
      update(() => ({ status: 'connected' }));
      callbacks.current.join(socket).then(
        (ack) => {
          if (!active) return;
          if (ack.ok) {
            apply(ack.snapshot);
            update(() => ({ error: null }));
            callbacks.current.onJoined?.(ack);
          } else {
            update(() => ({ error: ack.error }));
            callbacks.current.onJoinError?.(ack.error);
          }
        },
        () => {
          // 回覆逾時：連線多半已中斷，重新連線後會再送一次加入事件。
        },
      );
    };
    const onDisconnect = () => update(() => ({ status: 'reconnecting' }));

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onDisconnect);
    // 廣播的快照型別依事件而定；socket.io 的型別無法表達「E 對應的監聽函式」，所以在這裡轉型。
    socket.on(snapshotEvent, apply as never);
    update(() => ({ socket }));
    if (socket.connected) onConnect();

    return () => {
      active = false;
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onDisconnect);
      socket.off(snapshotEvent, apply as never);
      channel.close();
    };
  }, [key, snapshotEvent, teacherToken]);

  if (state.key !== key) {
    return { snapshot: null, status: 'connecting', error: null, socket: null };
  }
  return { snapshot: state.snapshot, status: state.status, error: state.error, socket: state.socket };
}

function initialState<S>(key: string | null): ChannelState<S> {
  return { key, snapshot: null, status: 'connecting', error: null, socket: null };
}
