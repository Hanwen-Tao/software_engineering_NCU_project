/**
 * @vitest-environment-options {"url":"http://192.168.1.20:3000/screen/K7M2QX"}
 */
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { studentJoinAddress } from '../src/pages/screen/join-address';
import { ACTIVITY_ID } from './helpers/activity-sample';
import { fakeSocketFactory } from './helpers/fake-socket';

const factory = fakeSocketFactory();
vi.mock('../src/realtime/socket', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/realtime/socket')>()),
  createSocket: (auth?: { teacherToken: string }) => factory.createSocket(auth),
}));

describe('大螢幕的學生加入網址（plan.md「實作補充」、T092）', () => {
  it('本機位址學生連不到，不顯示；區網位址顯示完整網址', () => {
    for (const origin of ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://127.1.2.3:3000', 'http://[::1]:3000', 'http://0.0.0.0:3000']) {
      const { hostname } = new URL(origin);
      expect(studentJoinAddress({ hostname, origin })).toBeNull();
    }
    expect(studentJoinAddress({ hostname: '192.168.1.20', origin: 'http://192.168.1.20:3000' })).toBe('http://192.168.1.20:3000');
    expect(studentJoinAddress({ hostname: 'buzzer.example.edu.tw', origin: 'https://buzzer.example.edu.tw' })).toBe('https://buzzer.example.edu.tw');
  });

  it('以區網位址開啟大螢幕：準備中顯示學生要開的網址；開始後不再顯示', async () => {
    expect(window.location.origin).toBe('http://192.168.1.20:3000');
    render(
      <MemoryRouter initialEntries={['/screen/K7M2QX']}>
        <App />
      </MemoryRouter>,
    );
    const socket = factory.sockets.at(-1);
    if (socket === undefined) throw new Error('應該建立連線');
    const snapshot = {
      activityId: ACTIVITY_ID,
      code: 'K7M2QX',
      name: '計算機概論學習單',
      phase: 'preparing' as const,
      groups: [{ id: 'g1', order: 1, name: '第 1 組' }],
      round: { id: 'r1', questions: [{ number: 1, type: 'single' as const, subQuestionCount: 1 }] },
      rankingRule: { id: 'speed', cap: null },
      revision: 1,
      serverTime: '2026-11-03T06:00:00.000Z',
      submittedCounts: [],
      results: null,
    };
    socket.respond = async () => ({ ok: true, snapshot });
    await act(async () => {
      socket.fire('connect');
    });

    expect(screen.getByText(/學生：開啟這個網址/)).toBeTruthy();
    expect(screen.getByText('http://192.168.1.20:3000')).toBeTruthy();

    act(() => socket.fire('screen:snapshot', { ...snapshot, phase: 'running', revision: 2 }));
    expect(screen.queryByText('http://192.168.1.20:3000')).toBeNull();
  });
});
