import type { ScreenSnapshot } from '@buzzer/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { ACTIVITY_ID } from './helpers/activity-sample';
import { type FakeSocket, fakeSocketFactory } from './helpers/fake-socket';

const factory = fakeSocketFactory();
vi.mock('../src/realtime/socket', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/realtime/socket')>()),
  createSocket: (auth?: { teacherToken: string }) => factory.createSocket(auth),
}));

beforeEach(() => {
  factory.sockets.length = 0;
});

function screenSnapshot(overrides: Partial<ScreenSnapshot> = {}): ScreenSnapshot {
  return {
    activityId: ACTIVITY_ID,
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'preparing',
    groups: [1, 2, 3].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` })),
    round: { id: 'r1', questions: [{ number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] }, { number: 2, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] }] },
    rankingRule: { id: 'speed', cap: null },
    revision: 1,
    serverTime: '2026-11-03T06:00:00.000Z',
    submittedCounts: [],
    results: null,
    ...overrides,
  };
}

/** 顯示目前網址，確認頁面之間的導向。 */
function CurrentPath() {
  return <p aria-label="目前網址">{useLocation().pathname}</p>;
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <CurrentPath />
    </MemoryRouter>,
  );
}

async function connect(respond: FakeSocket['respond']): Promise<FakeSocket> {
  const socket = factory.sockets.at(-1);
  if (socket === undefined) throw new Error('應該建立連線');
  socket.respond = respond;
  await act(async () => {
    socket.fire('connect');
  });
  return socket;
}

const currentPath = () => screen.getByLabelText('目前網址').textContent;

describe('大螢幕（User Story 5、FR-029）', () => {
  it('/screen 輸入代碼（小寫、前後空白）後前往 /screen/<代碼>，不需要老師 PIN', () => {
    renderAt('/screen');
    expect(screen.getByRole('heading', { level: 1, name: '大螢幕' })).toBeTruthy();
    expect((screen.getByRole('button', { name: '顯示' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('活動代碼'), { target: { value: ' k7m2qx ' } });
    fireEvent.click(screen.getByRole('button', { name: '顯示' }));
    expect(currentPath()).toBe('/screen/K7M2QX');
    expect(factory.sockets).toHaveLength(1);
    expect(factory.sockets[0]!.auth).toBeUndefined();
  });

  it('以網址的代碼送出 screen:watch；顯示活動名稱、代碼、階段與組別清單，沒有任何按鈕', async () => {
    renderAt('/screen/K7M2QX');
    expect(screen.getByRole('status').textContent).toContain('正在取得活動狀態');
    const socket = await connect(async () => ({ ok: true, snapshot: screenSnapshot() }));
    expect(socket.emitted).toEqual([{ event: 'screen:watch', payload: { code: 'K7M2QX' } }]);

    expect(screen.getByRole('heading', { level: 1, name: '計算機概論學習單' })).toBeTruthy();
    const code = screen.getByText('K7M2QX');
    expect(code.className).toContain('text-[96px]');
    expect(screen.getByText('準備中').className).toContain('text-[64px]');
    expect(screen.getByText('等待老師開始')).toBeTruthy();
    // 測試環境的網址是 localhost：只有這台電腦連得到，不顯示給學生。
    expect(screen.getByText(/開啟老師提供的網址/)).toBeTruthy();
    expect(screen.queryByText(window.location.origin)).toBeNull();
    expect(within(screen.getByRole('list', { name: '組別' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['第 1 組', '第 2 組', '第 3 組']);
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('廣播的快照更新階段：搶答中顯示題數，已結束顯示「搶答已結束」', async () => {
    renderAt('/screen/K7M2QX');
    const socket = await connect(async () => ({ ok: true, snapshot: screenSnapshot() }));
    act(() => socket.fire('screen:snapshot', screenSnapshot({ phase: 'running', revision: 2 })));
    expect(screen.getByText('搶答中')).toBeTruthy();
    expect(screen.getByText('本回合共 2 題')).toBeTruthy();
    act(() => socket.fire('screen:snapshot', screenSnapshot({ phase: 'ended', revision: 3 })));
    expect(screen.getByText('搶答已結束')).toBeTruthy();
  });

  it('搶答中每題顯示已送出組數，收到新的快照時更新；沒有組名與答案（004 FR-021）', async () => {
    renderAt('/screen/K7M2QX');
    const socket = await connect(async () => ({ ok: true, snapshot: screenSnapshot({ phase: 'running', revision: 2, submittedCounts: [{ questionNumber: 1, count: 0 }, { questionNumber: 2, count: 0 }] }) }));
    const first = () => within(screen.getByRole('list', { name: '已送出組數' })).getByLabelText('第 1 題');
    expect(first().textContent).toContain('已送出 0 組');
    act(() => socket.fire('screen:snapshot', screenSnapshot({ phase: 'running', revision: 4, submittedCounts: [{ questionNumber: 1, count: 2 }, { questionNumber: 2, count: 1 }] })));
    expect(first().textContent).toContain('已送出 2 組');
  });

  it('已結束顯示每題的成功組與答案、其他組的順位、沒有組別送出（004 FR-022）', async () => {
    renderAt('/screen/K7M2QX');
    const results = [
      { questionNumber: 1, winner: { groupId: 'g2', answers: ['CPU'] }, ranking: [{ groupId: 'g2', position: 1 }, { groupId: 'g1', position: 2 }], noWinnerNote: null },
      { questionNumber: 2, winner: null, ranking: [], noWinnerNote: null },
    ];
    await connect(async () => ({ ok: true, snapshot: screenSnapshot({ phase: 'ended', revision: 5, results }) }));
    const list = screen.getByRole('list', { name: '每題結果' });
    const first = within(list).getByLabelText('第 1 題');
    expect(first.textContent).toContain('成功組：第 2 組');
    expect(first.textContent).toContain('CPU');
    expect(first.textContent).toContain('第 2 位：第 1 組');
    expect(within(list).getByLabelText('第 2 題').textContent).toContain('沒有組別送出');
    expect(screen.queryByRole('list', { name: '已送出組數' })).toBeNull();
  });

  it('準備中與搶答中顯示本次活動的排名規則，快照的規則改變時跟著改變（005 FR-003）', async () => {
    renderAt('/screen/K7M2QX');
    const socket = await connect(async () => ({ ok: true, snapshot: screenSnapshot() }));
    expect(await screen.findByText('排名規則：純速度')).toBeTruthy();
    act(() => socket.fire('screen:snapshot', screenSnapshot({ revision: 2, rankingRule: { id: 'cap', cap: 1 } })));
    expect(screen.getByText('排名規則：均分上限（每組最多成功 1 題）')).toBeTruthy();
    act(() => socket.fire('screen:snapshot', screenSnapshot({ phase: 'running', revision: 3, rankingRule: { id: 'cap', cap: 1 } })));
    expect(screen.getByText('排名規則：均分上限（每組最多成功 1 題）')).toBeTruthy();
  });

  it('代碼不存在時回到輸入畫面並顯示「找不到這個活動代碼」', async () => {
    renderAt('/screen/ZZZZZZ');
    await connect(async () => ({ ok: false, error: { code: 'ACTIVITY_CODE_NOT_FOUND', message: '找不到這個活動代碼。', hint: '請向老師確認代碼後重新輸入。' } }));
    expect(currentPath()).toBe('/screen');
    expect(screen.getByRole('alert').textContent).toContain('找不到這個活動代碼。');
    expect(screen.getByLabelText('活動代碼').getAttribute('aria-invalid')).toBe('true');
  });

  it('連線中斷時顯示重新連線提示，保留上一份畫面', async () => {
    renderAt('/screen/K7M2QX');
    const socket = await connect(async () => ({ ok: true, snapshot: screenSnapshot() }));
    act(() => socket.fire('disconnect', 'transport close'));
    expect(screen.getByRole('status').textContent).toContain('連線中斷，正在重新連線');
    expect(screen.getByText('K7M2QX')).toBeTruthy();
  });

  it('首頁的「大螢幕」連到 /screen', () => {
    renderAt('/');
    expect(screen.getByRole('link', { name: /大螢幕/ }).getAttribute('href')).toBe('/screen');
  });
});
