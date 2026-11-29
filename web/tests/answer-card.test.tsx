import type { MyAnswer, RoundQuestionView } from '@buzzer/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AnswerCard, type AnswerCardProps } from '../src/pages/student/AnswerCard';

const single: RoundQuestionView = { number: 3, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] };
const group: RoundQuestionView = { number: 2, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] };
const unlabeled: RoundQuestionView = { number: 5, type: 'group', subQuestionCount: 2, subQuestionLabels: [null, null] };

/** 以元件狀態保存輸入，和 AnswerSheet 一樣。 */
function Harness(props: Partial<AnswerCardProps> & { question: RoundQuestionView }) {
  const [draft, setDraft] = useState<string[]>(props.draft ?? props.question.subQuestionLabels.map(() => ''));
  return (
    <ol>
      <AnswerCard text={null} submitted={null} status={null} connected onSubmit={() => undefined} {...props} draft={draft} onDraftChange={setDraft} />
    </ol>
  );
}

const submitButton = () => screen.getByRole<HTMLButtonElement>('button', { name: '送出' });
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('AnswerCard（003 FR-003～FR-011、tasks T028）', () => {
  it('單題一個輸入框；題組每個小題一個，標示（1）（2）', () => {
    const { unmount } = render(<Harness question={single} />);
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(screen.getByLabelText('第 3 題 答案')).toBeTruthy();
    unmount();
    render(<Harness question={group} />);
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
    expect(screen.getByLabelText('第 2 題 （1）')).toBeTruthy();
    expect(screen.getByLabelText('第 2 題 （2）')).toBeTruthy();
  });

  it('小題沒有標籤時標示「第 n 小題」', () => {
    render(<Harness question={unlabeled} />);
    expect(screen.getByLabelText('第 5 題 第 1 小題')).toBeTruthy();
    expect(screen.getByLabelText('第 5 題 第 2 小題')).toBeTruthy();
  });

  it('輸入框下方顯示「已輸入 n / 200 字」，以字素計算、不算前後空白', () => {
    render(<Harness question={single} />);
    expect(screen.getByText('已輸入 0 / 200 字')).toBeTruthy();
    type('第 3 題 答案', ' 中央處理器👨‍👩‍👧 ');
    expect(screen.getByText('已輸入 6 / 200 字')).toBeTruthy();
    expect(screen.getByLabelText('第 3 題 答案').getAttribute('aria-describedby')).toBe('answer-3-0-count');
  });

  it('只有空白時「送出」停用；按鈕旁註明「送出後不能修改」', () => {
    render(<Harness question={single} />);
    expect(submitButton().disabled).toBe(true);
    type('第 3 題 答案', ' 　 ');
    expect(submitButton().disabled).toBe(true);
    type('第 3 題 答案', '0');
    expect(submitButton().disabled).toBe(false);
    expect(screen.getByText('送出後不能修改')).toBeTruthy();
  });

  it('題組只填（1）時停用並顯示「（2）還沒填」', () => {
    render(<Harness question={group} />);
    type('第 2 題 （1）', '演算法');
    expect(submitButton().disabled).toBe(true);
    expect(screen.getByText('（2）還沒填')).toBeTruthy();
    type('第 2 題 （2）', '堆疊');
    expect(submitButton().disabled).toBe(false);
    expect(screen.queryByText(/還沒填/u)).toBeNull();
  });

  it('超過 200 字時停用並顯示目前字數', () => {
    render(<Harness question={single} />);
    type('第 3 題 答案', '字'.repeat(201));
    expect(submitButton().disabled).toBe(true);
    expect(screen.getByText('答案目前 201 字，最多 200 字')).toBeTruthy();
    type('第 3 題 答案', '字'.repeat(200));
    expect(submitButton().disabled).toBe(false);
  });

  it('題組的小題超過字數時以小題標籤說明', () => {
    render(<Harness question={group} draft={['a'.repeat(230), 'b']} />);
    expect(screen.getByText('（1）目前 230 字，最多 200 字')).toBeTruthy();
  });

  it('按「送出」呼叫 onSubmit；送出中按鈕停用並顯示「送出中…」', () => {
    const onSubmit = vi.fn();
    const { rerender } = render(<Harness question={single} draft={['0']} onSubmit={onSubmit} />);
    fireEvent.click(submitButton());
    expect(onSubmit).toHaveBeenCalledTimes(1);
    rerender(<Harness question={single} draft={['0']} onSubmit={onSubmit} status={{ kind: 'sending' }} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: '送出中…' }).disabled).toBe(true);
  });

  it('連線中斷時停用並說明「連線中斷，恢復後再送出」', () => {
    render(<Harness question={single} draft={['0']} connected={false} />);
    expect(submitButton().disabled).toBe(true);
    expect(screen.getByText('連線中斷，恢復後再送出')).toBeTruthy();
  });

  it('已送出時沒有輸入框，顯示「已送出」、台北時間 HH:mm:ss 與本組答案（題組依小題標籤分行）', () => {
    const answer: MyAnswer = { questionNumber: 2, answers: ['演算法', '堆疊'], submittedAt: '2026-11-03T06:07:01.120Z' };
    render(<Harness question={group} submitted={answer} />);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: '送出' })).toBeNull();
    expect(screen.getByText('已送出')).toBeTruthy();
    expect(screen.getByText('送出時間 14:07:01')).toBeTruthy();
    const terms = screen.getAllByRole('term').map((term) => term.textContent);
    const definitions = screen.getAllByRole('definition').map((definition) => definition.textContent);
    expect(terms).toEqual(['（1）', '（2）']);
    expect(definitions).toEqual(['演算法', '堆疊']);
  });

  it('收到 ALREADY_SUBMITTED 時顯示「本組已送出，答案如下」與被接受的答案', () => {
    const answer: MyAnswer = { questionNumber: 3, answers: ['0'], submittedAt: '2026-11-03T06:07:01.120Z' };
    const error = { code: 'ALREADY_SUBMITTED', message: '本組已送出，答案如下。', hint: '送出後不能修改，可以繼續作答其他題目。', details: { answer } } as const;
    render(<Harness question={single} status={{ kind: 'rejected', error }} />);
    expect(screen.getByRole('status').textContent).toContain('本組已送出，答案如下。');
    expect(screen.getByText('0')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('送出的結果以 role="status" 告知：成功、拒收（訊息與下一步）、沒有回應', () => {
    const answer: MyAnswer = { questionNumber: 3, answers: ['0'], submittedAt: '2026-11-03T06:07:01.120Z' };
    const { rerender } = render(<Harness question={single} status={{ kind: 'accepted', answer }} />);
    expect(screen.getByRole('status').textContent).toBe('已送出，同組的其他頁面也會看到這個答案。');
    const error = { code: 'SUBMISSION_CLOSED', message: '搶答已結束，不能再送出。', hint: '結果會由老師公布。' } as const;
    rerender(<Harness question={single} status={{ kind: 'rejected', error }} />);
    expect(screen.getByRole('status').textContent).toBe('搶答已結束，不能再送出。結果會由老師公布。');
    rerender(<Harness question={single} status={{ kind: 'no-response' }} />);
    expect(screen.getByRole('status').textContent).toBe('沒有收到回應，請再按一次送出');
  });

  it('打開題目敘述時，單題在題號下方顯示敘述，題組在每個小題旁顯示該小題的敘述', () => {
    const { unmount } = render(<Harness question={single} text={{ number: 3, description: '二進位由 1 和哪個數字構成？', subQuestions: ['二進位由 1 和哪個數字構成？'] }} />);
    expect(screen.getAllByText('二進位由 1 和哪個數字構成？')).toHaveLength(1);
    unmount();
    render(<Harness question={group} text={{ number: 2, description: '第一小題的敘述', subQuestions: ['第一小題的敘述', null] }} />);
    expect(screen.getAllByText('第一小題的敘述')).toHaveLength(1);
    expect(screen.getByLabelText('第 2 題 （1）').getAttribute('aria-describedby')).toBe('answer-2-0-text answer-2-0-count');
    expect(screen.getByLabelText('第 2 題 （2）').getAttribute('aria-describedby')).toBe('answer-2-1-count');
  });
});
