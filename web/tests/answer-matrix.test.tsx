import type { TeacherSnapshot } from '@buzzer/shared';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AnswerMatrix } from '../src/pages/teacher/AnswerMatrix';
import { teacherSnapshot } from './helpers/activity-sample';

const AT = '2026-11-03T06:07:01.120Z';

function running(overrides: Partial<TeacherSnapshot> = {}): TeacherSnapshot {
  return teacherSnapshot({
    phase: 'running',
    revision: 5,
    answers: [
      { questionNumber: 1, winnerGroupId: 'g2', noWinnerNote: null, entries: [{ groupId: 'g2', position: 1, finalPosition: 1, skipped: false, note: null, seq: 2, answers: ['CPU'], submittedAt: AT }, { groupId: 'g1', position: 2, finalPosition: 2, skipped: false, note: null, seq: 3, answers: ['GPU'], submittedAt: AT }] },
      { questionNumber: 2, winnerGroupId: 'g3', noWinnerNote: null, entries: [{ groupId: 'g3', position: 1, finalPosition: 1, skipped: false, note: null, seq: 1, answers: ['演算法', '堆疊'], submittedAt: AT }] },
    ],
    ...overrides,
  });
}

const rows = () => within(screen.getByRole('table')).getAllByRole('row');
const cells = (rowIndex: number) => within(rows()[rowIndex]!).getAllByRole('cell');

describe('AnswerMatrix（003 FR-019、tasks T049）', () => {
  it('列為題目、欄為組別，最右邊是成功組', () => {
    render(<AnswerMatrix snapshot={running()} />);
    const headers = within(rows()[0]!).getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers).toEqual(['題目', '第 1 組', '第 2 組', '第 3 組', '第 4 組', '成功組']);
    expect(within(rows()[1]!).getByRole('rowheader').textContent).toContain('第 1 題');
    expect(within(rows()[2]!).getByRole('rowheader').textContent).toContain('第 2 題');
  });

  it('已送出的格子顯示「第 n 位」與答案；成功組的格子有「成功」文字；沒送出的格子顯示「—」', () => {
    render(<AnswerMatrix snapshot={running()} />);
    const [g1, g2, g3, g4, winner] = cells(1);
    expect(g2?.textContent).toContain('第 1 位');
    expect(g2?.textContent).toContain('成功');
    expect(g2?.textContent).toContain('CPU');
    expect(g2?.className).toContain('bg-green-100');
    expect(g1?.textContent).toContain('第 2 位');
    expect(g1?.textContent).not.toContain('成功');
    expect(g1?.textContent).toContain('GPU');
    expect(g3?.textContent).toBe('—');
    expect(g4?.textContent).toBe('—');
    expect(winner?.textContent).toBe('第 2 組');
  });

  it('題組的答案依小題標籤分行，並顯示送出時間（台北時間）', () => {
    render(<AnswerMatrix snapshot={running()} />);
    const cell = cells(2)[2]!;
    expect(within(cell).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['（1） 演算法', '（2） 堆疊']);
    expect(cell.textContent).toContain('14:07:01');
  });

  it('沒有成功組時最右邊顯示「—」', () => {
    render(<AnswerMatrix snapshot={running({ answers: [{ questionNumber: 1, winnerGroupId: null, noWinnerNote: null, entries: [] }, { questionNumber: 2, winnerGroupId: null, noWinnerNote: null, entries: [] }] })} />);
    expect(cells(1).at(-1)?.textContent).toBe('—');
    expect(cells(2).map((cell) => cell.textContent)).toEqual(['—', '—', '—', '—', '—']);
  });

  it('10 組時表格可以左右捲動、題號欄固定', () => {
    const groups = Array.from({ length: 10 }, (_, index) => ({ id: `g${index + 1}`, order: index + 1, name: `第 ${index + 1} 組` }));
    render(<AnswerMatrix snapshot={running({ groups })} />);
    expect(screen.getByTestId('answer-matrix-scroll').className).toContain('overflow-x-auto');
    expect(within(rows()[0]!).getAllByRole('columnheader')).toHaveLength(12);
    expect(within(rows()[1]!).getByRole('rowheader').className).toContain('sticky');
  });

  it('題號下方顯示題目敘述的摘要（老師頁一律顯示題目敘述）', () => {
    render(<AnswerMatrix snapshot={running()} />);
    expect(within(rows()[1]!).getByRole('rowheader').textContent).toContain('電腦的中央處理器英文縮寫是什麼？');
  });
});
