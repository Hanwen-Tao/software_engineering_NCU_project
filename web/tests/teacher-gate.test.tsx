import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { listQuestionSets } from '../src/api/client';
import { TeacherGate } from '../src/pages/teacher/TeacherGate';
import { readTeacherToken, writeTeacherToken } from '../src/session/tab-storage';
import { apiError, type StubRequest, type StubResponse, stubFetch } from './helpers/fetch-stub';

const TOKEN = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJ0123-_6';
const PIN = '24680135';

function renderGate() {
  render(
    <MemoryRouter initialEntries={['/teacher']}>
      <Routes>
        <Route path="teacher" element={<TeacherGate />}>
          <Route index element={<h1>老師首頁內容</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

/** 假的伺服器：PIN 正確時發出 TOKEN；`GET /session` 依 `sessionValid` 回 204 或 401。 */
function fakeServer(options: { sessionValid: boolean; other?: (request: StubRequest) => StubResponse }) {
  return stubFetch((request) => {
    if (request.path === '/api/teacher/session' && request.method === 'POST') {
      const pin = (request.body as { pin: string }).pin;
      return pin.trim() === PIN ? { status: 201, body: { token: TOKEN } } : apiError(401, 'PIN_INCORRECT', 'PIN 不正確。', '老師 PIN 是 .env 裡 TEACHER_PIN 的值。');
    }
    if (request.path === '/api/teacher/session') {
      return options.sessionValid ? { status: 204 } : apiError(401, 'TEACHER_AUTH_REQUIRED', '需要老師 PIN。', '請重新輸入老師 PIN。');
    }
    return options.other?.(request) ?? { status: 404 };
  });
}

describe('TeacherGate（FR-001～FR-003）', () => {
  it('沒有憑證時只顯示輸入老師 PIN，看不到任何老師功能，也不呼叫 API', () => {
    const { requests } = fakeServer({ sessionValid: true });
    renderGate();
    expect(screen.getByRole('heading', { level: 1, name: '輸入老師 PIN' })).toBeTruthy();
    expect(screen.queryByText('老師首頁內容')).toBeNull();
    expect(screen.queryByRole('navigation', { name: '老師功能' })).toBeNull();
    const input = screen.getByLabelText('老師 PIN');
    expect(input.getAttribute('type')).toBe('password');
    expect(input.getAttribute('autocomplete')).toBe('off');
    expect((screen.getByRole('button', { name: '進入老師頁面' }) as HTMLButtonElement).disabled).toBe(true);
    expect(requests).toEqual([]);
  });

  it('PIN 錯誤時顯示「PIN 不正確」並停在輸入畫面，不保存憑證', async () => {
    fakeServer({ sessionValid: true });
    renderGate();
    fireEvent.change(screen.getByLabelText('老師 PIN'), { target: { value: '00000000' } });
    fireEvent.click(screen.getByRole('button', { name: '進入老師頁面' }));
    expect((await screen.findByRole('alert')).textContent).toContain('PIN 不正確。');
    expect(screen.getByRole('heading', { level: 1, name: '輸入老師 PIN' })).toBeTruthy();
    expect(screen.queryByText('老師首頁內容')).toBeNull();
    expect(readTeacherToken()).toBeNull();
  });

  it('PIN 正確後顯示老師頁面並保存憑證', async () => {
    fakeServer({ sessionValid: true });
    renderGate();
    fireEvent.change(screen.getByLabelText('老師 PIN'), { target: { value: ` ${PIN} ` } });
    fireEvent.click(screen.getByRole('button', { name: '進入老師頁面' }));
    expect(await screen.findByText('老師首頁內容')).toBeTruthy();
    expect(readTeacherToken()).toBe(TOKEN);
  });

  it('已有有效的憑證時，確認後直接顯示老師頁面', async () => {
    writeTeacherToken(TOKEN);
    const { requests } = fakeServer({ sessionValid: true });
    renderGate();
    expect(screen.getByRole('status').textContent).toContain('正在確認老師身分');
    expect(await screen.findByText('老師首頁內容')).toBeTruthy();
    expect(requests[0]).toMatchObject({ method: 'GET', path: '/api/teacher/session', authorization: `Bearer ${TOKEN}` });
  });

  it('有憑證但伺服器回 401（例如重新啟動）時回到 PIN 畫面，並說明要重新輸入', async () => {
    writeTeacherToken(TOKEN);
    fakeServer({ sessionValid: false });
    renderGate();
    expect(await screen.findByRole('heading', { level: 1, name: '輸入老師 PIN' })).toBeTruthy();
    expect(screen.getByText('老師身分已失效（例如系統重新啟動），請重新輸入老師 PIN。')).toBeTruthy();
    expect(readTeacherToken()).toBeNull();
  });

  it('確認時連不到伺服器：顯示錯誤與再試一次，不顯示老師頁面', async () => {
    writeTeacherToken(TOKEN);
    let reachable = false;
    stubFetch(() => (reachable ? { status: 204 } : 'network-error'));
    renderGate();
    expect((await screen.findByRole('alert')).textContent).toContain('無法連線到系統');
    expect(screen.queryByText('老師首頁內容')).toBeNull();
    reachable = true;
    fireEvent.click(screen.getByRole('button', { name: '再試一次' }));
    expect(await screen.findByText('老師首頁內容')).toBeTruthy();
  });

  it('進入後任何老師 API 回傳 TEACHER_AUTH_REQUIRED 時回到 PIN 畫面', async () => {
    writeTeacherToken(TOKEN);
    let restarted = false;
    fakeServer({
      sessionValid: true,
      other: () => (restarted ? apiError(401, 'TEACHER_AUTH_REQUIRED', '需要老師 PIN。', '請重新輸入老師 PIN。') : { status: 200, body: { items: [] } }),
    });
    renderGate();
    expect(await screen.findByText('老師首頁內容')).toBeTruthy();
    restarted = true;
    await listQuestionSets().catch(() => undefined);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: '輸入老師 PIN' })).toBeTruthy());
    expect(screen.queryByText('老師首頁內容')).toBeNull();
  });
});
