import type { ActivitySocket, ClientSocket } from '../../src/realtime/socket';

type Listener = (...args: unknown[]) => void;

/** 假的即時連線：測試直接觸發 connect、disconnect 與伺服器廣播。 */
export class FakeSocket {
  connected = false;
  closed = false;
  readonly auth: { teacherToken: string } | undefined;
  /** 頁面以 `timeout().emitWithAck()` 送出的事件，依送出順序。 */
  readonly emitted: { event: string; payload: unknown }[] = [];
  /** 決定伺服器如何回覆；預設永遠不回覆。 */
  respond: (event: string, payload: unknown) => Promise<unknown> = () => new Promise(() => undefined);
  readonly #listeners = new Map<string, Set<Listener>>();

  constructor(auth?: { teacherToken: string }) {
    this.auth = auth;
  }

  on(event: string, listener: Listener): this {
    const set = this.#listeners.get(event) ?? new Set<Listener>();
    set.add(listener);
    this.#listeners.set(event, set);
    return this;
  }

  off(event: string, listener: Listener): this {
    this.#listeners.get(event)?.delete(listener);
    return this;
  }

  /** 模擬伺服器送來的事件或連線狀態事件。 */
  fire(event: string, ...args: unknown[]): void {
    if (event === 'connect') this.connected = true;
    if (event === 'disconnect') this.connected = false;
    for (const listener of [...(this.#listeners.get(event) ?? [])]) listener(...args);
  }

  timeout(_ms: number) {
    return {
      emitWithAck: (event: string, payload: unknown) => {
        this.emitted.push({ event, payload });
        return this.respond(event, payload);
      },
    };
  }

  listenerCount(event: string): number {
    return this.#listeners.get(event)?.size ?? 0;
  }

  asActivitySocket(): ActivitySocket {
    return {
      socket: this as unknown as ClientSocket,
      close: () => {
        this.closed = true;
        this.connected = false;
      },
    };
  }
}

/** 記錄每次建立的假連線，交給 `useActivityChannel` 的 `createSocket`。 */
export function fakeSocketFactory() {
  const sockets: FakeSocket[] = [];
  const createSocket = (auth?: { teacherToken: string }) => {
    const socket = new FakeSocket(auth);
    sockets.push(socket);
    return socket.asActivitySocket();
  };
  return { sockets, createSocket };
}
