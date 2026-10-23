import { beforeEach, describe, expect, it, vi } from 'vitest';

const created: { options: Record<string, unknown>; socket: { connected: boolean; active: boolean; disconnect: ReturnType<typeof vi.fn>; connect: ReturnType<typeof vi.fn> } }[] = [];

vi.mock('socket.io-client', () => ({
  io: (options: Record<string, unknown>) => {
    const socket = { connected: false, active: true, disconnect: vi.fn(), connect: vi.fn() };
    created.push({ options, socket });
    return socket;
  },
}));

const { createSocket, RECONNECTION_OPTIONS } = await import('../src/realtime/socket');

beforeEach(() => {
  created.length = 0;
});

describe('createSocket（002 research R-09）', () => {
  it('使用 0.5～1.5 秒的重試間隔；老師頁面帶憑證，學生與大螢幕不帶', () => {
    createSocket({ teacherToken: 'token-for-test' }).close();
    createSocket().close();
    expect(RECONNECTION_OPTIONS).toEqual({ reconnectionDelay: 500, reconnectionDelayMax: 1500, randomizationFactor: 0.3 });
    expect(created[0]?.options).toEqual({ ...RECONNECTION_OPTIONS, auth: { teacherToken: 'token-for-test' } });
    expect(created[1]?.options).toEqual(RECONNECTION_OPTIONS);
  });

  it('網路恢復或頁面回到前景時，若仍未連線就立刻重新連線', () => {
    const channel = createSocket();
    const socket = created[0]?.socket;
    if (socket === undefined) throw new Error('應該建立連線');

    window.dispatchEvent(new Event('online'));
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
    expect(socket.connect).toHaveBeenCalledTimes(1);

    document.dispatchEvent(new Event('visibilitychange'));
    expect(socket.connect).toHaveBeenCalledTimes(2);

    socket.connected = true;
    window.dispatchEvent(new Event('online'));
    expect(socket.connect).toHaveBeenCalledTimes(2);
    channel.close();
  });

  it('關閉後不再因頁面事件重新連線', () => {
    const channel = createSocket();
    const socket = created[0]?.socket;
    if (socket === undefined) throw new Error('應該建立連線');
    channel.close();
    expect(socket.disconnect).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('online'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(socket.connect).not.toHaveBeenCalled();
  });
});
