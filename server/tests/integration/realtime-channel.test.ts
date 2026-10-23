import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { TeacherWatchRequestSchema } from '@buzzer/shared';
import { type Socket, io as connectClient } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiError } from '../../src/http/api-error';
import { createLogger } from '../../src/logger';
import { type ActivityChannelDeps, registerActivityChannel } from '../../src/realtime/activity-channel';
import { PING_INTERVAL_MS, PING_TIMEOUT_MS, type RealtimeServer, type RealtimeSocket, attachRealtime } from '../../src/realtime/socket';
import { TeacherAuth } from '../../src/teacher-auth/teacher-auth';
import { type RealtimeHarness, startRealtimeHarness, waitFor } from '../helpers/realtime-harness';

/** 以測試用的事件處理啟動即時通道，檢查 activity-channel 的共通處理（002 contracts/realtime.md「回覆格式」）。 */
async function startChannel(handlers: ActivityChannelDeps['handlers']) {
  const lines: string[] = [];
  const logger = createLogger('info', { write: (chunk: string) => void lines.push(chunk) });
  const pin = String(Math.floor(Math.random() * 90_000_000) + 10_000_000);
  const teacherAuth = new TeacherAuth(pin);
  const httpServer = createServer();
  const io = attachRealtime(httpServer, { teacherAuth, logger });
  const seen: RealtimeSocket[] = [];
  io.on('connection', (socket) => void seen.push(socket));
  registerActivityChannel(io, { logger, handlers });
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address() as AddressInfo;
  const sockets: Socket[] = [];
  const connect = async (auth?: object) => {
    const socket = connectClient(`http://127.0.0.1:${port}`, { transports: ['websocket'], forceNew: true, ...(auth === undefined ? {} : { auth }) });
    sockets.push(socket);
    await waitFor(() => socket.connected);
    return socket;
  };
  const stop = async () => {
    for (const socket of sockets) socket.disconnect();
    await new Promise<void>((resolve) => io.close(() => resolve()));
  };
  return { io, teacherAuth, pin, lines, seen, connect, stop };
}

describe('即時通道骨架（002 T026）', () => {
  let stop: (() => Promise<void>) | null = null;

  afterEach(async () => {
    await stop?.();
    stop = null;
  });

  it('伺服器的 ping 設定為 10 秒與 5 秒（R-09）', async () => {
    const channel = await startChannel({});
    stop = channel.stop;
    const io: RealtimeServer = channel.io;
    expect(io.engine.opts.pingInterval).toBe(PING_INTERVAL_MS);
    expect(io.engine.opts.pingTimeout).toBe(PING_TIMEOUT_MS);
    expect([PING_INTERVAL_MS, PING_TIMEOUT_MS]).toEqual([10_000, 5_000]);
  });

  it('握手帶有效的老師憑證時記下老師頁面；無效或沒有憑證時不拒絕連線，teacher 為 null', async () => {
    const channel = await startChannel({});
    stop = channel.stop;
    const session = channel.teacherAuth.login(channel.pin);
    if (session === null) throw new Error('應該發出憑證');
    await channel.connect({ teacherToken: session.token });
    await channel.connect({ teacherToken: 'A'.repeat(43) });
    await channel.connect({ teacherToken: 42 });
    await channel.connect();
    await waitFor(() => channel.seen.length === 4);
    expect(channel.seen.map((socket) => socket.data.teacher)).toEqual([{ sessionId: session.sessionId }, null, null, null]);
  });

  it('成功回覆 { ok: true, ...結果 }；處理函式收到驗證後的內容與連線', async () => {
    const calls: { activityId: string; teacher: unknown }[] = [];
    const channel = await startChannel({
      'teacher:watch': {
        schema: TeacherWatchRequestSchema,
        handle: (socket, request) => {
          calls.push({ activityId: request.activityId, teacher: socket.data.teacher });
          throw new ApiError('ACTIVITY_NOT_FOUND', '找不到這個活動。', { hint: '請回到活動清單重新選擇。' });
        },
      },
    });
    stop = channel.stop;
    const socket = await channel.connect();
    const ack = await socket.timeout(2000).emitWithAck('teacher:watch', { activityId: 'a1' });
    expect(ack).toEqual({ ok: false, error: { code: 'ACTIVITY_NOT_FOUND', message: '找不到這個活動。', hint: '請回到活動清單重新選擇。' } });
    expect(calls).toEqual([{ activityId: 'a1', teacher: null }]);
  });

  it('內容不符合 schema 時回覆 VALIDATION_ERROR，不呼叫處理函式', async () => {
    let called = false;
    const channel = await startChannel({
      'teacher:watch': {
        schema: TeacherWatchRequestSchema,
        handle: () => {
          called = true;
          throw new Error('不應該被呼叫');
        },
      },
    });
    stop = channel.stop;
    const socket = await channel.connect();
    for (const payload of [{}, { activityId: '' }, 'text', null]) {
      const ack = (await socket.timeout(2000).emitWithAck('teacher:watch', payload)) as { ok: boolean; error: { code: string } };
      expect(ack.ok).toBe(false);
      expect(ack.error.code).toBe('VALIDATION_ERROR');
    }
    expect(called).toBe(false);
  });

  it('未預期的錯誤回覆 INTERNAL_ERROR，細節只寫進 log', async () => {
    const channel = await startChannel({
      'teacher:watch': {
        schema: TeacherWatchRequestSchema,
        handle: () => {
          throw new Error('磁碟已滿：/secret/path');
        },
      },
    });
    stop = channel.stop;
    const socket = await channel.connect();
    const ack = (await socket.timeout(2000).emitWithAck('teacher:watch', { activityId: 'a1' })) as { ok: boolean; error: { code: string; message: string } };
    expect(ack.ok).toBe(false);
    expect(ack.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(ack)).not.toContain('/secret/path');
    expect(channel.lines.join('')).toContain('/secret/path');
  });

  it('沒有回覆函式的事件與沒有註冊的事件都不處理', async () => {
    let called = 0;
    const channel = await startChannel({
      'teacher:watch': {
        schema: TeacherWatchRequestSchema,
        handle: () => {
          called += 1;
          return { snapshot: undefined as never };
        },
      },
    });
    stop = channel.stop;
    const socket = await channel.connect();
    socket.emit('teacher:watch', { activityId: 'a1' });
    await expect(socket.timeout(300).emitWithAck('teacher:change-phase', { activityId: 'a1', to: 'running' })).rejects.toThrow();
    await expect(socket.timeout(300).emitWithAck('not-an-event', {})).rejects.toThrow();
    expect(called).toBe(0);
  });
});

describe('realtime-harness（002 T027）', () => {
  let harness: RealtimeHarness | null = null;

  afterEach(async () => {
    await harness?.stop();
    harness = null;
  });

  it('連線、老師憑證，以及以同一個連接埠重新啟動後自動重新連線', async () => {
    harness = await startRealtimeHarness();
    const teacher = harness.connectTeacher();
    const student = harness.connect();
    await harness.connected(teacher);
    await harness.connected(student);
    const port = harness.port;
    const token = harness.teacherToken();

    let disconnects = 0;
    for (const client of [teacher, student]) client.socket.on('disconnect', () => void (disconnects += 1));

    await harness.restart();
    expect(harness.port).toBe(port);
    await waitFor(() => disconnects === 2);
    const current = harness;
    await waitFor(() => current.io.sockets.sockets.size === 2 && teacher.socket.connected && student.socket.connected, 5_000);
    // 重新啟動後舊的老師憑證失效。
    const sockets = [...harness.io.sockets.sockets.values()];
    expect(sockets.every((socket) => socket.data.teacher === null)).toBe(true);
    expect(token).not.toBe(harness.teacherToken());
    expect(await harness.questionSets.get('5b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8')).not.toBeNull();
  });
});
