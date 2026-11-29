import type { TeacherAnswerEntry, TeacherSnapshot } from '@buzzer/shared';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ResultsPanel } from '../src/pages/teacher/ResultsPanel';
import { teacherSnapshot } from './helpers/activity-sample';

function entry(groupId: string, position: number, answers: string[], overrides: Partial<TeacherAnswerEntry> = {}): TeacherAnswerEntry {
  return { groupId, position, finalPosition: position, skipped: false, note: null, seq: position, answers, submittedAt: '2026-11-03T06:07:01.000Z', ...overrides };
}

function ended(overrides: Partial<TeacherSnapshot> = {}): TeacherSnapshot {
  return teacherSnapshot({
    phase: 'ended',
    answers: [
      { questionNumber: 1, winnerGroupId: 'g2', noWinnerNote: null, entries: [entry('g2', 1, ['CPU']), entry('g1', 2, ['GPU'])] },
      { questionNumber: 2, winnerGroupId: 'g3', noWinnerNote: null, entries: [entry('g3', 1, ['作業系統', '韌體'])] },
    ],
    ...overrides,
  });
}

describe('老師的結果區（004 FR-001）', () => {
  it('每題的成功組與答案，以及所有送出組別的順位、答案與送出時間', () => {
    render(<ResultsPanel snapshot={ended()} />);
    const first = within(screen.getByRole('list', { name: '結果' })).getByLabelText('第 1 題');
    expect(first.textContent).toContain('成功組：第 2 組');
    expect(first.textContent).toContain('第 1 位：第 2 組');
    expect(first.textContent).toContain('第 2 位：第 1 組');
    // 老師看得到所有組的答案。
    expect(first.textContent).toContain('GPU');
    expect(first.textContent).toContain('14:07:01');
  });

  it('題組的答案依小題標籤分行', () => {
    render(<ResultsPanel snapshot={ended()} />);
    const second = within(screen.getByRole('list', { name: '結果' })).getByLabelText('第 2 題');
    const items = within(second).getAllByRole('listitem').map((item) => item.textContent);
    expect(items).toContain('（1）作業系統');
    expect(items).toContain('（2）韌體');
  });

  it('沒有組別送出；有提交但沒有成功組時顯示 005 的原因', () => {
    const snapshot = ended({
      answers: [
        { questionNumber: 1, winnerGroupId: null, noWinnerNote: null, entries: [] },
        { questionNumber: 2, winnerGroupId: null, noWinnerNote: '唯一送出的第 3 組已達上限 1 題', entries: [entry('g3', 1, ['a', 'b'], { finalPosition: null, skipped: true, note: '第 3 組已達上限 1 題' })] },
      ],
    });
    render(<ResultsPanel snapshot={snapshot} />);
    const list = screen.getByRole('list', { name: '結果' });
    expect(within(list).getByLabelText('第 1 題').textContent).toContain('沒有組別送出');
    const second = within(list).getByLabelText('第 2 題').textContent ?? '';
    expect(second).toContain('唯一送出的第 3 組已達上限 1 題');
    expect(second).toContain('第 3 組已達上限 1 題');
    expect(second).not.toContain('成功組：');
  });
});
