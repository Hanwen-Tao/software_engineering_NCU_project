import type { TeacherSnapshot } from '@buzzer/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { QuestionTextToggle } from '../src/pages/teacher/QuestionTextToggle';
import type { ClientSocket } from '../src/realtime/socket';
import { ACTIVITY_ID, teacherSnapshot } from './helpers/activity-sample';
import { FakeSocket } from './helpers/fake-socket';

function setup(snapshot: TeacherSnapshot, respond: FakeSocket['respond'] = async () => ({ ok: true, snapshot })) {
  const socket = new FakeSocket();
  socket.connected = true;
  socket.respond = respond;
  const view = render(<QuestionTextToggle snapshot={snapshot} socket={socket as unknown as ClientSocket} connected />);
  const rerender = (next: TeacherSnapshot, connected = true) => view.rerender(<QuestionTextToggle snapshot={next} socket={socket as unknown as ClientSocket} connected={connected} />);
  return { socket, rerender };
}

const toggle = () => screen.queryByRole<HTMLInputElement>('switch', { name: '在學生頁顯示題目敘述' });

describe('QuestionTextToggle（003 FR-002、tasks T031）', () => {
  it('準備中與搶答中顯示開關並反映 showQuestionText；已結束時不顯示', () => {
    const { rerender } = setup(teacherSnapshot());
    expect(toggle()?.checked).toBe(false);
    rerender(teacherSnapshot({ phase: 'running', revision: 2, showQuestionText: true }));
    expect(toggle()?.checked).toBe(true);
    expect(screen.getByText('學生頁目前會顯示每題的題目敘述。')).toBeTruthy();
    rerender(teacherSnapshot({ phase: 'ended', revision: 3 }));
    expect(toggle()).toBeNull();
  });

  it('按下立即送出 teacher:set-question-text，不需要確認', async () => {
    const { socket } = setup(teacherSnapshot({ phase: 'running', revision: 2 }));
    await act(async () => {
      fireEvent.click(toggle()!);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(socket.emitted).toEqual([{ event: 'teacher:set-question-text', payload: { activityId: ACTIVITY_ID, show: true } }]);
  });

  it('目前顯示時按下送出 show: false', async () => {
    const { socket } = setup(teacherSnapshot({ showQuestionText: true }));
    await act(async () => {
      fireEvent.click(toggle()!);
    });
    expect(socket.emitted[0]?.payload).toEqual({ activityId: ACTIVITY_ID, show: false });
  });

  it('錯誤回覆以 ErrorMessage 顯示訊息', async () => {
    setup(teacherSnapshot(), async () => ({ ok: false, error: { code: 'ACTIVITY_ENDED', message: '活動已結束，不能再切換。' } }));
    await act(async () => {
      fireEvent.click(toggle()!);
    });
    expect(screen.getByRole('alert').textContent).toContain('活動已結束，不能再切換。');
  });

  it('沒有回應時說明不確定是否已經切換；連線中斷時停用', async () => {
    const { rerender } = setup(teacherSnapshot(), () => Promise.reject(new Error('operation has timed out')));
    await act(async () => {
      fireEvent.click(toggle()!);
    });
    expect(screen.getByRole('alert').textContent).toContain('沒有收到伺服器的回應');
    rerender(teacherSnapshot(), false);
    expect(toggle()?.disabled).toBe(true);
  });
});
