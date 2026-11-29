import type { StudentSnapshot } from '@buzzer/shared';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StudentPhaseView } from '../src/pages/student/StudentPhaseView';

function snapshot(overrides: Partial<StudentSnapshot> = {}): StudentSnapshot {
  return {
    activityId: '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d',
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'ended',
    groups: [1, 2, 3].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` })),
    round: {
      id: 'r1',
      questions: [
        { number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] },
        { number: 2, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] },
        { number: 3, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] },
      ],
    },
    rankingRule: { id: 'speed', cap: null },
    revision: 4,
    serverTime: '2026-11-03T06:20:00.000Z',
    myGroup: { id: 'g1', name: '第 1 組' },
    myAnswers: [{ questionNumber: 1, answers: ['GPU'], submittedAt: '2026-11-03T06:07:02.000Z' }],
    showQuestionText: false,
    questionTexts: null,
    results: [
      { questionNumber: 1, winner: { groupId: 'g2', answers: ['CPU'] }, ranking: [{ groupId: 'g2', position: 1 }, { groupId: 'g1', position: 2 }], noWinnerNote: null },
      { questionNumber: 2, winner: { groupId: 'g3', answers: ['作業系統', '韌體'] }, ranking: [{ groupId: 'g3', position: 1 }], noWinnerNote: null },
      { questionNumber: 3, winner: null, ranking: [], noWinnerNote: null },
    ],
    ...overrides,
  };
}

const view = (value: StudentSnapshot) => render(<StudentPhaseView snapshot={value} onLeave={() => undefined} socket={null} connected />);

describe('學生結果畫面（004 FR-002）', () => {
  it('已結束：每題顯示成功組與答案，其他組只有「第 n 位：組名」；自己的組加上「（本組）」', () => {
    view(snapshot());
    const list = screen.getByRole('list', { name: '每題結果' });
    const first = within(list).getByLabelText('第 1 題').textContent ?? '';
    expect(first).toContain('成功組：第 2 組');
    expect(first).toContain('CPU');
    expect(first).toContain('第 2 位：第 1 組（本組）');
    // 結果區沒有本組的答案（只有成功組的答案）；本組答案在下方「本組送出的答案」。
    expect(first).not.toContain('GPU');
    const second = within(list).getByLabelText('第 2 題');
    expect(within(second).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['（1）作業系統', '（2）韌體']);
    expect(within(list).getByLabelText('第 3 題').textContent).toContain('沒有組別送出');
    expect(screen.getByRole('list', { name: '本組送出的答案' }).textContent).toContain('GPU');
  });

  it('結束前沒有結果區', () => {
    view(snapshot({ phase: 'running', results: null }));
    expect(screen.queryByRole('list', { name: '每題結果' })).toBeNull();
  });

  it('有提交但沒有成功組時顯示 005 的原因', () => {
    view(snapshot({ results: [{ questionNumber: 1, winner: null, ranking: [{ groupId: 'g1', position: 1 }], noWinnerNote: '唯一送出的第 1 組已達上限 1 題' }] }));
    const first = within(screen.getByRole('list', { name: '每題結果' })).getByLabelText('第 1 題').textContent ?? '';
    expect(first).toContain('唯一送出的第 1 組已達上限 1 題');
    expect(first).toContain('第 1 位：第 1 組（本組）');
  });
});
