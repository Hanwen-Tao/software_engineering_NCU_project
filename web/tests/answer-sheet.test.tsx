import type { StudentSnapshot } from '@buzzer/shared';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AnswerSheet } from '../src/pages/student/AnswerSheet';
import type { ClientSocket } from '../src/realtime/socket';
import { FakeSocket } from './helpers/fake-socket';

const QUESTIONS: StudentSnapshot['round']['questions'] = [
  { number: 1, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] },
  { number: 3, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] },
];

function snapshot(overrides: Partial<StudentSnapshot> = {}): StudentSnapshot {
  return {
    activityId: '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d',
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'running',
    groups: [{ id: 'g1', order: 1, name: '第 1 組' }],
    round: { id: 'r1', questions: QUESTIONS },
    rankingRule: { id: 'speed', cap: null },
    revision: 2,
    serverTime: '2026-11-03T06:05:00.000Z',
    myGroup: { id: 'g1', name: '第 1 組' },
    myAnswers: [],
    showQuestionText: false,
    questionTexts: null,
    results: null,
    ...overrides,
  };
}

const TEXTS = [
  { number: 1, description: 'CPU 的敘述', subQuestions: ['CPU 的敘述', '作業系統的敘述'] },
  { number: 3, description: '二進位的敘述', subQuestions: ['二進位的敘述'] },
];

function setup() {
  const socket = new FakeSocket();
  socket.connected = true;
  const view = render(<AnswerSheet snapshot={snapshot()} socket={socket as unknown as ClientSocket} connected />);
  const update = (next: StudentSnapshot) => view.rerender(<AnswerSheet snapshot={next} socket={socket as unknown as ClientSocket} connected />);
  return { socket, update };
}

describe('AnswerSheet（003 US1、tasks T029）', () => {
  it('依回合題目順序每題一張卡片', () => {
    setup();
    const cards = within(screen.getByRole('list', { name: '本回合的題目' })).getAllByRole('listitem');
    expect(cards.map((card) => within(card).getByRole('heading').textContent)).toEqual(['第 1 題題組（2 小題）', '第 3 題']);
  });

  it('showQuestionText 為 false 時沒有題目敘述，為 true 時顯示題目與小題的敘述', () => {
    const { update } = setup();
    expect(screen.queryByText('二進位的敘述')).toBeNull();
    update(snapshot({ revision: 3, showQuestionText: true, questionTexts: TEXTS }));
    expect(screen.getByText('二進位的敘述')).toBeTruthy();
    expect(screen.getByText('CPU 的敘述')).toBeTruthy();
    expect(screen.getByText('作業系統的敘述')).toBeTruthy();
  });

  it('收到切換開關的新快照後，已輸入但還沒送出的內容仍在（FR-002）', () => {
    const { update } = setup();
    fireEvent.change(screen.getByLabelText('第 1 題 （1）'), { target: { value: 'CPU' } });
    update(snapshot({ revision: 3, showQuestionText: true, questionTexts: TEXTS }));
    expect(screen.getByLabelText<HTMLInputElement>('第 1 題 （1）').value).toBe('CPU');
    update(snapshot({ revision: 4 }));
    expect(screen.getByLabelText<HTMLInputElement>('第 1 題 （1）').value).toBe('CPU');
  });

  it('同組另一頁送出後，該題變成「已送出」，輸入到一半的內容被本組被接受的答案取代', () => {
    const { update } = setup();
    fireEvent.change(screen.getByLabelText('第 3 題 答案'), { target: { value: '1' } });
    update(snapshot({ revision: 3, myAnswers: [{ questionNumber: 3, answers: ['0'], submittedAt: '2026-11-03T06:07:01.120Z' }] }));
    expect(screen.queryByLabelText('第 3 題 答案')).toBeNull();
    const card = screen.getAllByRole('listitem')[1]!;
    expect(within(card).getByText('已送出')).toBeTruthy();
    expect(within(card).getByText('0')).toBeTruthy();
    // 其他題不受影響。
    expect(screen.getByLabelText('第 1 題 （1）')).toBeTruthy();
  });

  it('在輸入框打字時沒有送出任何事件（未送出的內容只留在這個頁面，FR-004）', () => {
    const { socket } = setup();
    fireEvent.change(screen.getByLabelText('第 1 題 （1）'), { target: { value: 'CPU' } });
    fireEvent.change(screen.getByLabelText('第 1 題 （2）'), { target: { value: '作業系統' } });
    fireEvent.change(screen.getByLabelText('第 3 題 答案'), { target: { value: '0' } });
    expect(socket.emitted).toEqual([]);
  });

  it('按「送出」以該題的輸入送出 student:submit', () => {
    const { socket } = setup();
    fireEvent.change(screen.getByLabelText('第 3 題 答案'), { target: { value: ' 0 ' } });
    fireEvent.click(within(screen.getAllByRole('listitem')[1]!).getByRole('button', { name: '送出' }));
    expect(socket.emitted).toEqual([{ event: 'student:submit', payload: { questionNumber: 3, answers: [' 0 '], submissionId: expect.stringMatching(/^[0-9a-f]{32}$/u) } }]);
  });
});
