import type { PublicQuestionResult, TeacherAnswerEntry, TeacherSnapshot } from '@buzzer/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PublicResultList } from '../src/components/PublicResultList';
import { ResultsPanel } from '../src/pages/teacher/ResultsPanel';
import type { ClientSocket } from '../src/realtime/socket';
import { ACTIVITY_ID, teacherSnapshot } from './helpers/activity-sample';
import { FakeSocket } from './helpers/fake-socket';

function entry(groupId: string, position: number, answers: string[], overrides: Partial<TeacherAnswerEntry> = {}): TeacherAnswerEntry {
  return { groupId, position, finalPosition: position, skipped: false, note: null, seq: position, answers, submittedAt: '2026-11-03T06:07:01.000Z', ...overrides };
}

/** 第 1 題：第 2 組被判錯、第 1 組遞補；第 2 題：第 3 組成功。 */
function judged(): TeacherSnapshot {
  return teacherSnapshot({
    phase: 'ended',
    answers: [
      {
        questionNumber: 1,
        winnerGroupId: 'g1',
        noWinnerNote: null,
        entries: [
          entry('g2', 1, ['CPU'], { finalPosition: null, note: '老師判錯', judgedWrong: true }),
          entry('g1', 2, ['GPU'], { finalPosition: 1, note: '遞補：第 2 組被判錯' }),
        ],
      },
      { questionNumber: 2, winnerGroupId: 'g3', noWinnerNote: null, entries: [entry('g3', 1, ['作業系統', '韌體'])] },
    ],
  });
}

function setup(snapshot: TeacherSnapshot, respond: FakeSocket['respond'] = async () => ({ ok: true, snapshot })) {
  const socket = new FakeSocket();
  socket.connected = true;
  socket.respond = respond;
  const view = render(<ResultsPanel snapshot={snapshot} socket={socket as unknown as ClientSocket} connected />);
  return { socket, view };
}

const card = (questionNumber: number) => within(screen.getByRole('list', { name: '結果' })).getByLabelText(`第 ${questionNumber} 題`);

describe('結果區的判錯與取消判錯（006 FR-001、FR-007、tasks T009）', () => {
  it('每題只有成功組有「判錯」，被判錯的組有「已判錯」與「取消判錯」', () => {
    setup(judged());
    expect(within(card(1)).getAllByRole('button', { name: /^判錯/u }).map((button) => button.getAttribute('aria-label'))).toEqual(['判錯：第 1 題 第 1 組']);
    expect(within(card(1)).getByRole('button', { name: '取消判錯：第 1 題 第 2 組' })).toBeDefined();
    expect(card(1).textContent).toContain('已判錯');
    expect(card(1).textContent).toContain('遞補：第 2 組被判錯');
    expect(within(card(2)).getByRole('button', { name: '判錯：第 2 題 第 3 組' })).toBeDefined();
    expect(within(card(2)).queryByRole('button', { name: /取消判錯/u })).toBeNull();
  });

  it('按「判錯」先確認，確定後送出 teacher:judge；取消時不送出', async () => {
    const { socket } = setup(judged());
    fireEvent.click(within(card(2)).getByRole('button', { name: '判錯：第 2 題 第 3 組' }));
    let dialog = screen.getByRole('dialog', { name: '要把第 3 組在第 2 題判錯嗎？' });
    expect(dialog.textContent).toContain('由下一順位的組遞補');
    fireEvent.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(socket.emitted).toEqual([]);

    fireEvent.click(within(card(2)).getByRole('button', { name: '判錯：第 2 題 第 3 組' }));
    dialog = screen.getByRole('dialog', { name: '要把第 3 組在第 2 題判錯嗎？' });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: '確定' }));
    });
    expect(socket.emitted).toEqual([{ event: 'teacher:judge', payload: { activityId: ACTIVITY_ID, questionNumber: 2, groupId: 'g3', action: 'mark-wrong' } }]);
  });

  it('「取消判錯」確認後送出 undo', async () => {
    const { socket } = setup(judged());
    fireEvent.click(within(card(1)).getByRole('button', { name: '取消判錯：第 1 題 第 2 組' }));
    const dialog = screen.getByRole('dialog', { name: '要取消第 2 組在第 1 題的判錯嗎？' });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: '確定' }));
    });
    expect(socket.emitted).toEqual([{ event: 'teacher:judge', payload: { activityId: ACTIVITY_ID, questionNumber: 1, groupId: 'g2', action: 'undo' } }]);
  });

  it('錯誤回覆顯示訊息與下一步；斷線時按鈕停用並說明', async () => {
    const { view } = setup(judged(), async () => ({
      ok: false,
      error: { code: 'JUDGE_NOT_WINNER', message: '第 3 組目前不是第 2 題的成功組，不能判錯。', hint: '只能把目前的成功組判錯；畫面可能不是最新的，請看更新後的結果。' },
    }));
    fireEvent.click(within(card(2)).getByRole('button', { name: '判錯：第 2 題 第 3 組' }));
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '確定' }));
    });
    expect(screen.getByRole('alert').textContent).toContain('第 3 組目前不是第 2 題的成功組，不能判錯。');
    view.rerender(<ResultsPanel snapshot={judged()} socket={null} connected={false} />);
    expect(within(card(2)).getByRole<HTMLButtonElement>('button', { name: '判錯：第 2 題 第 3 組' }).disabled).toBe(true);
    expect(screen.getByText('連線恢復後才能判錯。')).toBeDefined();
  });

  it('沒有給連線時（唯讀）沒有判錯按鈕', () => {
    render(<ResultsPanel snapshot={judged()} />);
    expect(screen.queryAllByRole('button')).toEqual([]);
  });
});

describe('學生頁與大螢幕的「判錯」標示（006 FR-004）', () => {
  const snapshot = teacherSnapshot();
  const results: PublicQuestionResult[] = [
    {
      questionNumber: 1,
      winner: { groupId: 'g1', answers: ['GPU'] },
      ranking: [
        { groupId: 'g2', position: 1, judgedWrong: true },
        { groupId: 'g1', position: 2 },
      ],
      noWinnerNote: null,
    },
  ];

  it.each(['page', 'screen'] as const)('%s：被判錯的組只多一個「判錯」標示，沒有答案', (variant) => {
    render(<PublicResultList results={results} questions={snapshot.round.questions} groups={snapshot.groups} variant={variant} />);
    const others = screen.getByRole('list', { name: '第 1 題的其他組' });
    expect(others.textContent).toBe('第 1 位：第 2 組判錯');
    expect(screen.getByLabelText('第 1 題').textContent).toContain('成功組：第 1 組');
    expect(screen.getByLabelText('第 1 題').textContent).not.toContain('CPU');
  });
});
