import type { Ack, ScreenSnapshot } from '@buzzer/shared';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { type UseActivityChannelOptions, useActivityChannel } from '../src/realtime/useActivityChannel';
import { type FakeSocket, fakeSocketFactory } from './helpers/fake-socket';

type JoinResult = { snapshot: ScreenSnapshot };

function screenSnapshot(overrides: Partial<ScreenSnapshot> = {}): ScreenSnapshot {
  return {
    activityId: '7d1f2a3b-4c5d-4e6f-8a7b-9c0d1e2f3a4b',
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'preparing',
    groups: [
      { id: 'g1', order: 1, name: '第 1 組' },
      { id: 'g2', order: 2, name: '第 2 組' },
    ],
    round: { id: 'r1', questions: [{ number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] }] },
    rankingRule: { id: 'speed', cap: null },
    revision: 1,
    serverTime: '2026-11-03T06:00:00.000Z',
    submittedCounts: [],
    results: null,
    ...overrides,
  };
}

/** 可以由測試決定何時回覆的加入事件。 */
function controllableJoin() {
  const pending: ((ack: Ack<JoinResult>) => void)[] = [];
  const calls: unknown[] = [];
  const join = (socket: unknown) => {
    calls.push(socket);
    return new Promise<Ack<JoinResult>>((resolve) => pending.push(resolve));
  };
  /** 回覆最早一個還沒回覆的加入事件。 */
  const reply = async (ack: Ack<JoinResult>) => {
    const resolve = pending.shift();
    if (resolve === undefined) throw new Error('沒有等待中的加入事件');
    await act(async () => {
      resolve(ack);
    });
  };
  return { join, reply, calls };
}

function setup(initialKey: string | null = 'K7M2QX') {
  const factory = fakeSocketFactory();
  const join = controllableJoin();
  const joined: JoinResult[] = [];
  const errors: string[] = [];
  const hook = renderHook(
    ({ key }: { key: string | null }) =>
      useActivityChannel({
        key,
        snapshotEvent: 'screen:snapshot',
        join: join.join as UseActivityChannelOptions<'screen:snapshot', JoinResult>['join'],
        onJoined: (result) => joined.push(result),
        onJoinError: (error) => errors.push(error.code),
        createSocket: factory.createSocket,
      }),
    { initialProps: { key: initialKey } },
  );
  const socket = (index = factory.sockets.length - 1): FakeSocket => {
    const found = factory.sockets[index];
    if (found === undefined) throw new Error('還沒有建立連線');
    return found;
  };
  const fire = (event: string, ...args: unknown[]) =>
    act(() => {
      socket().fire(event, ...args);
    });
  return { hook, factory, join, joined, errors, socket, fire };
}

describe('useActivityChannel（002 research R-04、R-10）', () => {
  it('每次 connect 都送出加入事件；加入回覆的快照成為目前快照', async () => {
    const { hook, join, joined, fire } = setup();
    expect(hook.result.current.status).toBe('connecting');
    expect(join.calls).toHaveLength(0);

    fire('connect');
    expect(hook.result.current.status).toBe('connected');
    expect(join.calls).toHaveLength(1);
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 3 }) });
    expect(hook.result.current.snapshot?.revision).toBe(3);
    expect(joined).toHaveLength(1);

    fire('disconnect');
    fire('connect');
    expect(join.calls).toHaveLength(2);
  });

  it('廣播的快照：revision 比目前小就忽略，相同或較大就整份取代', async () => {
    const { hook, join, fire } = setup();
    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 5 }) });

    fire('screen:snapshot', screenSnapshot({ revision: 4, phase: 'ended' }));
    expect(hook.result.current.snapshot).toMatchObject({ revision: 5, phase: 'preparing' });

    fire('screen:snapshot', screenSnapshot({ revision: 6, phase: 'running' }));
    expect(hook.result.current.snapshot).toMatchObject({ revision: 6, phase: 'running' });

    fire('screen:snapshot', screenSnapshot({ revision: 6, name: '改名' }));
    expect(hook.result.current.snapshot?.name).toBe('改名');
  });

  it('加入回覆比廣播晚到而且比較舊時，保留較新的廣播', async () => {
    const { hook, join, fire } = setup();
    fire('connect');
    fire('screen:snapshot', screenSnapshot({ revision: 8, phase: 'running' }));
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 7 }) });
    expect(hook.result.current.snapshot).toMatchObject({ revision: 8, phase: 'running' });
  });

  it('連線狀態：disconnect 與 connect_error 變成重新連線中，connect 後恢復；斷線期間保留上一份快照', async () => {
    const { hook, join, fire } = setup();
    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 2 }) });
    fire('disconnect');
    expect(hook.result.current.status).toBe('reconnecting');
    expect(hook.result.current.snapshot?.revision).toBe(2);
    fire('connect_error', new Error('xhr poll error'));
    expect(hook.result.current.status).toBe('reconnecting');
    fire('connect');
    expect(hook.result.current.status).toBe('connected');
  });

  it('重新連線後重新送出加入事件；收到回覆前保留上一份快照，回覆後換成伺服器上目前的狀態', async () => {
    const { hook, join, fire } = setup();
    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 2, phase: 'running' }) });

    fire('disconnect', 'transport close');
    fire('connect');
    expect(join.calls).toHaveLength(2);
    expect(hook.result.current.status).toBe('connected');
    expect(hook.result.current.snapshot).toMatchObject({ revision: 2, phase: 'running' });

    // 中斷期間老師結束了活動：重新加入的回覆是較新的版本。
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 3, phase: 'ended' }) });
    expect(hook.result.current.snapshot).toMatchObject({ revision: 3, phase: 'ended' });
  });

  it('加入回覆錯誤時提供錯誤給畫面並呼叫 onJoinError；之後成功時清除錯誤', async () => {
    const { hook, join, errors, fire } = setup();
    fire('connect');
    await join.reply({ ok: false, error: { code: 'ACTIVITY_CODE_NOT_FOUND', message: '找不到這個活動代碼。', hint: '請向老師確認代碼後重新輸入。' } });
    expect(hook.result.current.error).toMatchObject({ code: 'ACTIVITY_CODE_NOT_FOUND', message: '找不到這個活動代碼。' });
    expect(errors).toEqual(['ACTIVITY_CODE_NOT_FOUND']);
    expect(hook.result.current.snapshot).toBeNull();

    fire('disconnect');
    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot() });
    expect(hook.result.current.error).toBeNull();
  });

  it('切換到另一個活動時關閉舊連線、清掉快照與版本號，以新連線重新加入', async () => {
    const { hook, join, fire, factory, socket } = setup();
    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 9 }) });

    hook.rerender({ key: 'P3R8ST' });
    expect(factory.sockets).toHaveLength(2);
    expect(socket(0).closed).toBe(true);
    expect(socket(0).listenerCount('screen:snapshot')).toBe(0);
    expect(hook.result.current.snapshot).toBeNull();
    expect(hook.result.current.status).toBe('connecting');

    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot({ code: 'P3R8ST', revision: 1 }) });
    expect(hook.result.current.snapshot).toMatchObject({ code: 'P3R8ST', revision: 1 });
  });

  it('學生改加入另一組（key 含組別）時先清掉快照與版本號，新組別的版本號比原本的小也會被採用（003 research R-08）', async () => {
    const { hook, join, fire } = setup('activity-1:g1:participant');
    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 7 }) });
    expect(hook.result.current.snapshot?.revision).toBe(7);

    hook.rerender({ key: 'activity-1:g2:participant' });
    expect(hook.result.current.snapshot).toBeNull();
    fire('connect');
    await join.reply({ ok: true, snapshot: screenSnapshot({ revision: 2 }) });
    expect(hook.result.current.snapshot?.revision).toBe(2);
    // 之後的廣播仍依新組別的版本號比較。
    fire('screen:snapshot', screenSnapshot({ revision: 3, phase: 'running' }));
    expect(hook.result.current.snapshot).toMatchObject({ revision: 3, phase: 'running' });
  });

  it('key 為 null 時不連線；卸載時關閉連線', () => {
    const idle = setup(null);
    expect(idle.factory.sockets).toHaveLength(0);
    expect(idle.hook.result.current).toEqual({ snapshot: null, status: 'connecting', error: null, socket: null });

    const { hook, socket } = setup();
    expect(hook.result.current.socket).not.toBeNull();
    hook.unmount();
    expect(socket().closed).toBe(true);
    expect(socket().listenerCount('connect')).toBe(0);
  });

  it('老師頁面的憑證交給連線', () => {
    const factory = fakeSocketFactory();
    renderHook(() =>
      useActivityChannel({
        key: 'a1',
        snapshotEvent: 'teacher:snapshot',
        join: () => new Promise(() => undefined),
        auth: { teacherToken: 'token-for-test' },
        createSocket: factory.createSocket,
      }),
    );
    expect(factory.sockets[0]?.auth).toEqual({ teacherToken: 'token-for-test' });
  });
});
