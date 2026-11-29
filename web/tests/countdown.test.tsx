import type { TeacherSnapshot } from '@buzzer/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Countdown } from '../src/components/Countdown';
import { PhaseControls } from '../src/pages/teacher/PhaseControls';
import type { ClientSocket } from '../src/realtime/socket';
import { ACTIVITY_ID, teacherSnapshot } from './helpers/activity-sample';
import { FakeSocket } from './helpers/fake-socket';

const SERVER_TIME = '2026-11-03T06:05:00.000Z';
const timer = { endsAt: '2026-11-03T06:06:05.000Z', totalSeconds: 90 };
const remainingText = () => within(screen.getByRole('timer', { name: '剩餘時間' })).getAllByText(/^\d+:\d{2}$|^時間到$/u)[0]?.textContent;

describe('倒數計時（006 US3、US4、tasks T015）', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('以快照的 serverTime 計算時間差：本機時鐘快 5 分鐘仍顯示正確的剩餘時間', () => {
    vi.setSystemTime(new Date(Date.parse(SERVER_TIME) + 5 * 60_000));
    render(<Countdown timer={timer} serverTime={SERVER_TIME} phase="running" variant="page" />);
    expect(remainingText()).toBe('1:05');
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(remainingText()).toBe('1:00');
    expect(screen.getByRole('timer').textContent).toContain('時限 1 分 30 秒');
  });

  it('本機時鐘慢 2 分鐘也一樣；收到新的快照時重新校正', () => {
    vi.setSystemTime(new Date(Date.parse(SERVER_TIME) - 2 * 60_000));
    const view = render(<Countdown timer={timer} serverTime={SERVER_TIME} phase="running" variant="screen" />);
    expect(remainingText()).toBe('1:05');
    // 30 秒後收到的快照：伺服器時間也前進 30 秒
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    view.rerender(<Countdown timer={timer} serverTime="2026-11-03T06:05:30.000Z" phase="running" variant="screen" />);
    expect(remainingText()).toBe('0:35');
  });

  it('最後 10 秒改成警示樣式；歸零時顯示「時間到」', () => {
    vi.setSystemTime(new Date(SERVER_TIME));
    render(<Countdown timer={timer} serverTime={SERVER_TIME} phase="running" variant="page" />);
    const box = () => screen.getByRole('timer');
    act(() => {
      vi.advanceTimersByTime(54_000);
    });
    expect(remainingText()).toBe('0:11');
    expect(box().dataset.warning).toBe('false');
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(remainingText()).toBe('0:10');
    expect(box().dataset.warning).toBe('true');
    act(() => {
      vi.advanceTimersByTime(9_800);
    });
    expect(remainingText()).toBe('0:01');
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(remainingText()).toBe('時間到');
  });

  it('不限時或不在搶答中時不顯示', () => {
    vi.setSystemTime(new Date(SERVER_TIME));
    const view = render(<Countdown timer={undefined} serverTime={SERVER_TIME} phase="running" variant="page" />);
    expect(screen.queryByRole('timer')).toBeNull();
    view.rerender(<Countdown timer={timer} serverTime={SERVER_TIME} phase="ended" variant="page" />);
    expect(screen.queryByRole('timer')).toBeNull();
  });
});

function setupControls(snapshot: TeacherSnapshot) {
  const socket = new FakeSocket();
  socket.connected = true;
  socket.respond = async () => ({ ok: true, snapshot });
  render(<PhaseControls snapshot={snapshot} socket={socket as unknown as ClientSocket} connected />);
  return socket;
}

describe('PhaseControls 的時限與延長（006 FR-011、FR-019）', () => {
  it('開始的確認對話框預設不限時，送出時不帶時限', async () => {
    const socket = setupControls(teacherSnapshot());
    fireEvent.click(screen.getByRole('button', { name: '開始' }));
    const dialog = screen.getByRole('dialog', { name: '要切換到「搶答中」嗎？' });
    const select = within(dialog).getByRole<HTMLSelectElement>('combobox', { name: '時限' });
    expect(select.value).toBe('');
    expect(within(select).getAllByRole('option').map((option) => option.textContent).slice(0, 4)).toEqual(['不限時', '30 秒', '1 分鐘', '1 分 30 秒']);
    expect(within(select).getAllByRole('option').at(-1)?.textContent).toBe('60 分鐘');
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: '確定' }));
    });
    expect(socket.emitted).toEqual([{ event: 'teacher:change-phase', payload: { activityId: ACTIVITY_ID, to: 'running' } }]);
  });

  it('選了時限時說明時間到會自動結束，並送出 timeLimitSeconds', async () => {
    const socket = setupControls(teacherSnapshot());
    fireEvent.click(screen.getByRole('button', { name: '開始' }));
    const dialog = screen.getByRole('dialog', { name: '要切換到「搶答中」嗎？' });
    fireEvent.change(within(dialog).getByRole('combobox', { name: '時限' }), { target: { value: '90' } });
    expect(dialog.textContent).toContain('時間到（1 分 30 秒）時會自動結束。');
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: '確定' }));
    });
    expect(socket.emitted).toEqual([{ event: 'teacher:change-phase', payload: { activityId: ACTIVITY_ID, to: 'running', timeLimitSeconds: 90 } }]);
  });

  it('搶答中有時限時顯示倒數與延長；選項到總時限 60 分鐘為止，按「延長」送出 teacher:extend-timer', async () => {
    const running = teacherSnapshot({ phase: 'running', timer: { endsAt: '2026-11-03T07:00:00.000Z', totalSeconds: 3_480 } });
    const socket = setupControls(running);
    expect(screen.getByRole('timer', { name: '剩餘時間' })).toBeDefined();
    const select = screen.getByRole<HTMLSelectElement>('combobox', { name: '延長時限' });
    expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual(['30 秒', '1 分鐘', '1 分 30 秒', '2 分鐘']);
    fireEvent.change(select, { target: { value: '120' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '延長' }));
    });
    expect(socket.emitted).toEqual([{ event: 'teacher:extend-timer', payload: { activityId: ACTIVITY_ID, addSeconds: 120 } }]);
  });

  it('總時限已經 60 分鐘時說明不能再延長；不限時沒有延長控制', () => {
    setupControls(teacherSnapshot({ phase: 'running', timer: { endsAt: '2026-11-03T07:00:00.000Z', totalSeconds: 3_600 } }));
    expect(screen.queryByRole('button', { name: '延長' })).toBeNull();
    expect(screen.getByText('總時限已經是 60 分鐘，不能再延長。')).toBeDefined();
  });

  it('時間到自動結束的切換紀錄標示「（時間到）」', () => {
    const by = { kind: 'teacher', teacherSessionId: '0f1e2d3c-4b5a-4968-8776-655443322110' } as const;
    setupControls(
      teacherSnapshot({
        phase: 'ended',
        transitions: [
          { from: 'preparing', to: 'running', at: '2026-11-03T06:05:00.000Z', by },
          { from: 'running', to: 'ended', at: '2026-11-03T06:06:00.000Z', by: { kind: 'system', reason: 'timer' } },
        ],
      }),
    );
    expect(screen.getByRole('list', { name: '階段紀錄' }).textContent).toContain('搶答中 → 已結束：2026-11-03 14:06（時間到）');
  });
});
