import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
  const socket = factory.sockets.at(-1);
  if (socket === undefined) throw new Error('應該建立連線');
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
