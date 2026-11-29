import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeacherSnapshot } from '@buzzer/shared';
import { App } from '../src/App';
import { readTeacherToken } from '../src/session/tab-storage';
import { ACTIVITY_ID, teacherSnapshot } from './helpers/activity-sample';
import { type FakeSocket, fakeSocketFactory } from './helpers/fake-socket';
import { TEST_TEACHER_TOKEN, stubTeacherFetch } from './helpers/teacher';

const factory = fakeSocketFactory();
vi.mock('../src/realtime/socket', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/realtime/socket')>()),
  createSocket: (auth?: { teacherToken: string }) => factory.createSocket(auth),
}));

beforeEach(() => {
  factory.sockets.length = 0;
});

async function openControlPage(respond: FakeSocket['respond']): Promise<FakeSocket> {
  stubTeacherFetch(() => ({ status: 404 }));
  render(
    <MemoryRouter initialEntries={[`/teacher/activities/${ACTIVITY_ID}`]}>
      <App />
    </MemoryRouter>,
  );
  await screen.findByText('正在取得活動狀態…');
  // 文字出現時，建立連線的 effect 不一定已經執行（老師身分確認完才顯示這一頁），等到連線建立。
  const socket = await waitFor(() => {
    const created = factory.sockets.at(-1);
    if (created === undefined) throw new Error('應該建立連線');
    return created;
  });
  socket.respond = respond;
  await act(async () => {
    socket.fire('connect');
  });
  return socket;
}

describe('ActivityControlPage（FR-009、FR-011）', () => {
  it('以老師憑證連線並送出 teacher:watch；顯示代碼、名稱、階段、組別與題目', async () => {
    const socket = await openControlPage(async () => ({ ok: true, snapshot: teacherSnapshot() }));
    expect(socket.auth).toEqual({ teacherToken: TEST_TEACHER_TOKEN });
    expect(socket.emitted).toEqual([{ event: 'teacher:watch', payload: { activityId: ACTIVITY_ID } }]);

    expect(await screen.findByRole('heading', { level: 1, name: '計算機概論學習單' })).toBeTruthy();
    const code = screen.getByText('K7M2QX');
    expect(code.className).toContain('text-[72px]');
    expect(screen.getByText('準備中')).toBeTruthy();
    expect(screen.getAllByText(/^第 \d 組$/u).map((item) => item.textContent)).toEqual(['第 1 組', '第 2 組', '第 3 組', '第 4 組']);
    expect(screen.getByText('第 1 題')).toBeTruthy();
    expect(screen.getByText('題組（2 小題）')).toBeTruthy();
    expect(screen.getByText('電腦的中央處理器英文縮寫是什麼？')).toBeTruthy();
  });

  it('廣播的快照更新畫面', async () => {
    const socket = await openControlPage(async () => ({ ok: true, snapshot: teacherSnapshot() }));
    await screen.findByText('準備中');
    act(() => {
      socket.fire('teacher:snapshot', teacherSnapshot({ revision: 2, phase: 'running' }));
    });
    expect(screen.getByText('搶答中')).toBeTruthy();
  });

  it('活動不存在時顯示錯誤與回到活動清單的連結', async () => {
    await openControlPage(async () => ({ ok: false, error: { code: 'ACTIVITY_NOT_FOUND', message: '找不到這個活動。', hint: '它可能已被刪除，請回到活動清單重新選擇。' } }));
    expect((await screen.findByRole('alert')).textContent).toContain('找不到這個活動。');
    expect(screen.getByRole('link', { name: '回到活動清單' }).getAttribute('href')).toBe('/teacher/activities');
  });

  it('伺服器回覆 TEACHER_AUTH_REQUIRED（重新啟動）時清掉憑證並回到 PIN 畫面', async () => {
    await openControlPage(async () => ({ ok: false, error: { code: 'TEACHER_AUTH_REQUIRED', message: '需要老師 PIN。', hint: '請重新輸入老師 PIN。' } }));
    expect(await screen.findByRole('heading', { level: 1, name: '輸入老師 PIN' })).toBeTruthy();
    expect(readTeacherToken()).toBeNull();
  });

  it('各組線上人數：快照的人數，之後依 teacher:presence 更新；註明多個分頁分別計算', async () => {
    const socket = await openControlPage(async () => ({ ok: true, snapshot: teacherSnapshot({ presence: { activityId: ACTIVITY_ID, online: { g1: 1, g2: 0, g3: 0, g4: 0 } } }) }));
    const list = await screen.findByRole('list', { name: '各組線上人數' });
    expect(list.textContent).toContain('第 1 組線上 1 個頁面');
    act(() => {
      socket.fire('teacher:presence', { activityId: ACTIVITY_ID, online: { g1: 2, g2: 1, g3: 0, g4: 0 } });
    });
    expect(list.textContent).toContain('第 1 組線上 2 個頁面');
    expect(list.textContent).toContain('第 2 組線上 1 個頁面');
    expect(screen.getByText(/同一位學生開多個分頁會分別計算/)).toBeTruthy();
  });
});

describe('ActivityControlPage 階段切換（FR-020、FR-021、User Story 3）', () => {
  type Respond = FakeSocket['respond'];
  /** teacher:watch 回覆指定的快照，teacher:change-phase 交給 `onChange`。 */
  const server =
    (snapshot: TeacherSnapshot, onChange: Respond = async () => ({ ok: true, snapshot })): Respond =>
    async (event, payload) =>
      event === 'teacher:watch' ? { ok: true, snapshot } : onChange(event, payload);

  const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
  const changeRequests = (socket: FakeSocket) => socket.emitted.filter((item) => item.event === 'teacher:change-phase');

  it('準備中只有「開始」可以按、搶答中只有「結束」可以按、已結束兩個都不能按', async () => {
    const socket = await openControlPage(server(teacherSnapshot()));
    await screen.findByRole('button', { name: '開始' });
    expect([button('開始').disabled, button('結束').disabled]).toEqual([false, true]);

    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 2, phase: 'running' })));
    expect([button('開始').disabled, button('結束').disabled]).toEqual([true, false]);

    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 3, phase: 'ended' })));
    expect([button('開始').disabled, button('結束').disabled]).toEqual([true, true]);
  });

  it('按「開始」先出現確認對話方塊：說明切換到「搶答中」與不能復原，焦點在「取消」；取消時不送出', async () => {
    const socket = await openControlPage(server(teacherSnapshot()));
    fireEvent.click(await screen.findByRole('button', { name: '開始' }));

    const dialog = screen.getByRole('dialog', { name: '要切換到「搶答中」嗎？' });
    expect(dialog.textContent).toContain('開始搶答後，學生就可以作答，不能回到準備中。');
    expect(dialog.textContent).toContain('切換後不能復原。');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: '取消' }));

    fireEvent.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(changeRequests(socket)).toEqual([]);
  });

  it('按 Esc（對話方塊的 cancel 事件）等於取消', async () => {
    const socket = await openControlPage(server(teacherSnapshot({ phase: 'running', revision: 2 })));
    fireEvent.click(await screen.findByRole('button', { name: '結束' }));
    const dialog = screen.getByRole('dialog', { name: '要切換到「已結束」嗎？' });
    expect(dialog.textContent).toContain('結束後所有作答都不再接受，不能重新開始。');

    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(changeRequests(socket)).toEqual([]);
  });

  it('確定後送出 teacher:change-phase；廣播的快照更新階段與切換時間（台北時間）', async () => {
    const running = teacherSnapshot({
      revision: 2,
      phase: 'running',
      transitions: [{ from: 'preparing', to: 'running', at: '2026-11-03T06:05:00.000Z', by: { kind: 'teacher', teacherSessionId: 's1' } }],
    });
    const socket = await openControlPage(
      server(teacherSnapshot(), async () => {
        socket.fire('teacher:snapshot', running);
        return { ok: true, snapshot: running };
      }),
    );
    fireEvent.click(await screen.findByRole('button', { name: '開始' }));
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '確定' }));
    });

    expect(changeRequests(socket)).toEqual([{ event: 'teacher:change-phase', payload: { activityId: ACTIVITY_ID, to: 'running' } }]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('搶答中')).toBeTruthy();
    const log = screen.getByRole('list', { name: '階段紀錄' });
    expect(log.textContent).toContain('建立活動：2026-11-03 14:00');
    expect(log.textContent).toContain('準備中 → 搶答中：2026-11-03 14:05');
    expect([button('開始').disabled, button('結束').disabled]).toEqual([true, false]);
  });

  it('伺服器回覆錯誤時顯示訊息與下一步，階段不變', async () => {
    await openControlPage(
      server(teacherSnapshot(), async () => ({
        ok: false,
        error: { code: 'PHASE_ALREADY_CURRENT', message: '活動已經在「搶答中」。', hint: '畫面會自動更新到目前的階段，不需要再按一次。' },
      })),
    );
    fireEvent.click(await screen.findByRole('button', { name: '開始' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '確定' }));
    });
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('活動已經在「搶答中」。');
    expect(alert.textContent).toContain('畫面會自動更新到目前的階段');
    expect(screen.getByText('準備中')).toBeTruthy();
  });

  it('沒有收到回應時說明不確定是否已經切換', async () => {
    await openControlPage(server(teacherSnapshot(), () => Promise.reject(new Error('operation has timed out'))));
    fireEvent.click(await screen.findByRole('button', { name: '開始' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '確定' }));
    });
    expect((await screen.findByRole('alert')).textContent).toContain('沒有收到伺服器的回應，不確定階段是否已經切換。');
    expect(button('開始').disabled).toBe(false);
  });

  it('回覆 TEACHER_AUTH_REQUIRED 時回到 PIN 畫面', async () => {
    await openControlPage(server(teacherSnapshot(), async () => ({ ok: false, error: { code: 'TEACHER_AUTH_REQUIRED', message: '需要老師 PIN。' } })));
    fireEvent.click(await screen.findByRole('button', { name: '開始' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '確定' }));
    });
    expect(await screen.findByRole('heading', { level: 1, name: '輸入老師 PIN' })).toBeTruthy();
  });

  it('連線中斷時兩個按鈕都不能按，並說明連線恢復後才能切換', async () => {
    const socket = await openControlPage(server(teacherSnapshot()));
    await screen.findByRole('button', { name: '開始' });
    act(() => socket.fire('disconnect', 'transport close'));
    expect([button('開始').disabled, button('結束').disabled]).toEqual([true, true]);
    expect(screen.getByText('連線恢復後才能切換階段。')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('連線中斷，正在重新連線');

    await act(async () => {
      socket.fire('connect');
    });
    expect(screen.queryByText('連線中斷，正在重新連線…')).toBeNull();
    expect(button('開始').disabled).toBe(false);
    expect(socket.emitted.filter((item) => item.event === 'teacher:watch')).toHaveLength(2);
  });
});

describe('ActivityControlPage 作答矩陣（003 US3、tasks T050）', () => {
  const matrix = () => screen.queryByRole('table');

  it('準備中不顯示矩陣、顯示題目清單；搶答中與已結束顯示矩陣，已結束保留最後的內容', async () => {
    const socket = await openControlPage(async () => ({ ok: true, snapshot: teacherSnapshot() }));
    await screen.findByText('準備中');
    expect(matrix()).toBeNull();
    expect(screen.getByRole('heading', { name: '題目（2 題）' })).toBeTruthy();

    const answers = [
      { questionNumber: 1, winnerGroupId: 'g2', noWinnerNote: null, entries: [{ groupId: 'g2', position: 1, finalPosition: 1, skipped: false, note: null, seq: 1, answers: ['CPU'], submittedAt: '2026-11-03T06:07:01.120Z' }] },
      { questionNumber: 2, winnerGroupId: null, noWinnerNote: null, entries: [] },
    ];
    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 2, phase: 'running' })));
    expect(matrix()).toBeTruthy();
    expect(screen.queryByRole('heading', { name: '題目（2 題）' })).toBeNull();
    expect(within(matrix()!).queryByText('CPU')).toBeNull();

    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 3, phase: 'running', answers })));
    expect(within(matrix()!).getByText('CPU')).toBeTruthy();
    expect(within(matrix()!).getByText('成功')).toBeTruthy();

    expect(screen.queryByRole('heading', { name: '結果' })).toBeNull();
    expect(screen.queryByRole('heading', { name: '匯出' })).toBeNull();

    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 4, phase: 'ended', answers })));
    expect(within(matrix()!).getByText('CPU')).toBeTruthy();
    // 004：已結束時顯示結果區與匯出區（research R-11）。
    expect(screen.getByRole('heading', { name: '結果' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: '匯出' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '下載 CSV' })).toBeTruthy();
  });

  it('排名規則（005 tasks T018）：準備中可以選，搶答中只顯示目前的規則', async () => {
    const socket = await openControlPage(async () => ({ ok: true, snapshot: teacherSnapshot() }));
    const group = await screen.findByRole('group', { name: '排名規則' });
    expect(within(group).getAllByRole('radio')).toHaveLength(2);
    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 2, phase: 'running', rankingRule: { id: 'cap', cap: 1 } })));
    expect(screen.queryByRole('group', { name: '排名規則' })).toBeNull();
    expect(screen.getByText('排名規則：均分上限（每組最多成功 1 題）')).toBeTruthy();
  });

  it('準備中與搶答中顯示「在學生頁顯示題目敘述」開關，已結束時不顯示', async () => {
    const socket = await openControlPage(async () => ({ ok: true, snapshot: teacherSnapshot() }));
    expect(await screen.findByRole('switch', { name: '在學生頁顯示題目敘述' })).toBeTruthy();
    act(() => socket.fire('teacher:snapshot', teacherSnapshot({ revision: 2, phase: 'ended' })));
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
