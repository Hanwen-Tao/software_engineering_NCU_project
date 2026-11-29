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

describe('AnswerMatrix 的均分上限說明（005 FR-010、FR-011、tasks T031）', () => {
  /** 2 組、上限 2：第 1 題第 1 組跳過、第 2 組遞補；第 2 題只有已達上限的第 1 組送出。 */
  function capped(): TeacherSnapshot {
    return running({
      groups: teacherSnapshot().groups.slice(0, 2),
      rankingRule: { id: 'cap', cap: 2 },
      answers: [
        {
          questionNumber: 1,
          winnerGroupId: 'g2',
          noWinnerNote: null,
          entries: [
            { groupId: 'g1', position: 1, finalPosition: null, skipped: true, note: '第 1 組已達上限 2 題', seq: 5, answers: ['0'], submittedAt: AT },
            { groupId: 'g2', position: 2, finalPosition: 1, skipped: false, note: '遞補：第 1 組已達上限', seq: 6, answers: ['1'], submittedAt: AT },
          ],
        },
        {
          questionNumber: 2,
          winnerGroupId: null,
          noWinnerNote: '唯一送出的第 1 組已達上限 2 題',
          entries: [{ groupId: 'g1', position: 1, finalPosition: null, skipped: true, note: '第 1 組已達上限 2 題', seq: 7, answers: ['演算法', '堆疊'], submittedAt: AT }],
        },
      ],
    });
  }

  it('被跳過的格子以文字標示「已達上限（跳過）」與說明，不只靠顏色', () => {
    render(<AnswerMatrix snapshot={capped()} />);
    const skipped = cells(1)[0]!;
    expect(skipped.textContent).toContain('第 1 位');
    expect(within(skipped).getByText('已達上限（跳過）').className).toContain('border-2');
    expect(skipped.textContent).toContain('第 1 組已達上限 2 題');
    expect(skipped.textContent).not.toContain('成功');
    expect(skipped.textContent).not.toContain('最終');
  });

  it('遞補成功的格子顯示原始順位、最終順位、「成功」與遞補說明', () => {
    render(<AnswerMatrix snapshot={capped()} />);
    const substitute = cells(1)[1]!;
    expect(substitute.textContent).toContain('第 2 位');
    expect(substitute.textContent).toContain('最終第 1 位');
    expect(substitute.textContent).toContain('成功');
    expect(substitute.textContent).toContain('遞補：第 1 組已達上限');
    expect(cells(1).at(-1)?.textContent).toBe('第 2 組');
  });

  it('沒有成功組的題目在成功組欄顯示「—」與原因；表格說明補上均分上限的意思', () => {
    render(<AnswerMatrix snapshot={capped()} />);
    expect(cells(2).at(-1)?.textContent).toBe('—唯一送出的第 1 組已達上限 2 題');
    expect(screen.getByText(/^均分上限：每組最多成功 2 題。/u)).toBeTruthy();
  });

  it('最終順位等於原始順位時不顯示「最終第 m 位」；純速度的畫面沒有任何 005 的文字', () => {
    render(<AnswerMatrix snapshot={running()} />);
    const text = screen.getByRole('table').parentElement!.parentElement!.textContent ?? '';
    for (const word of ['最終', '已達上限', '遞補', '均分上限']) expect(text).not.toContain(word);
  });
});
