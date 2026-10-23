import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSubmitAnswer } from '../src/pages/student/useSubmitAnswer';
import type { ClientSocket } from '../src/realtime/socket';
import { FakeSocket } from './helpers/fake-socket';

/** 可以由測試決定何時回覆（或逾時）的假連線。 */
function setup() {
  const socket = new FakeSocket();
  socket.connected = true;
  const replies: { resolve: (ack: unknown) => void; reject: (error: Error) => void }[] = [];
  socket.respond = () => new Promise((resolve, reject) => replies.push({ resolve, reject }));
  const hook = renderHook(() => useSubmitAnswer(socket as unknown as ClientSocket));
  const ids = () => socket.emitted.map((item) => (item.payload as { submissionId: string }).submissionId);
  const submit = async (questionNumber: number, answers: string[]) => {
    await act(async () => {
      void hook.result.current.submit(questionNumber, answers);
    });
  };
  const reply = async (index: number, outcome: { ack: unknown } | { timeout: true }) => {
    await act(async () => {
      const pending = replies[index];
      if (pending === undefined) throw new Error('沒有這一次送出');
      if ('ack' in outcome) pending.resolve(outcome.ack);
      else pending.reject(new Error('operation has timed out'));
    });
  };
  return { socket, hook, ids, submit, reply };
}

const ANSWER = { questionNumber: 3, answers: ['0'], submittedAt: '2026-11-03T06:07:01.120Z' };

describe('useSubmitAnswer（003 research R-05、tasks T030）', () => {
  it('以 student:submit 送出題號、原始答案與 32 個十六進位字元的提交編號；回覆前狀態是 sending', async () => {
    const { socket, hook, submit, reply } = setup();
    await submit(3, [' 0 ']);
    expect(socket.emitted).toEqual([{ event: 'student:submit', payload: { questionNumber: 3, answers: [' 0 '], submissionId: expect.stringMatching(/^[0-9a-f]{32}$/u) } }]);
    expect(hook.result.current.statusOf(3)).toEqual({ kind: 'sending' });
    await reply(0, { ack: { ok: true, answer: ANSWER } });
    expect(hook.result.current.statusOf(3)).toEqual({ kind: 'accepted', answer: ANSWER });
  });

  it('送出中再按一次不會重複送出', async () => {
    const { socket, submit } = setup();
    await submit(3, ['0']);
    await submit(3, ['0']);
    expect(socket.emitted).toHaveLength(1);
  });

  it('沒有收到回覆而重試、答案沒改時沿用同一個提交編號；答案改了就產生新的編號', async () => {
    const { hook, ids, submit, reply } = setup();
    await submit(3, ['0']);
    await reply(0, { timeout: true });
    expect(hook.result.current.statusOf(3)).toEqual({ kind: 'no-response' });
    await submit(3, ['0']);
    expect(ids()[1]).toBe(ids()[0]);
    await reply(1, { timeout: true });
    await submit(3, ['1']);
    expect(ids()[2]).not.toBe(ids()[0]);
  });

  it('收到接受或拒收的回覆後，下一次送出產生新的編號', async () => {
    const { ids, submit, reply } = setup();
    await submit(1, ['CPU', '']);
    await reply(0, { ack: { ok: false, error: { code: 'GROUP_INCOMPLETE', message: '（2）還沒填。', hint: '全部小題都填好才能一起送出。' } } });
    await submit(1, ['CPU', '']);
    expect(ids()[1]).not.toBe(ids()[0]);
    await reply(1, { ack: { ok: true, answer: ANSWER } });
    await submit(1, ['CPU', '']);
    expect(new Set(ids()).size).toBe(3);
  });

  it('每一題分開記錄狀態與編號', async () => {
    const { hook, ids, submit, reply } = setup();
    await submit(3, ['0']);
    await submit(4, ['0']);
    expect(ids()[0]).not.toBe(ids()[1]);
    await reply(1, { timeout: true });
    expect(hook.result.current.statusOf(3)).toEqual({ kind: 'sending' });
    expect(hook.result.current.statusOf(4)).toEqual({ kind: 'no-response' });
    expect(hook.result.current.statusOf(1)).toBeNull();
  });

  it('錯誤回覆保留伺服器的代碼、訊息、下一步與 details', async () => {
    const { hook, submit, reply } = setup();
    await submit(3, ['1']);
    const error = { code: 'ALREADY_SUBMITTED', message: '本組已送出，答案如下。', hint: '送出後不能修改，可以繼續作答其他題目。', details: { answer: ANSWER } };
    await reply(0, { ack: { ok: false, error } });
    expect(hook.result.current.statusOf(3)).toEqual({ kind: 'rejected', error });
  });

  it('未連線時不送出', async () => {
    const { socket, submit } = setup();
    socket.connected = false;
    await submit(3, ['0']);
    expect(socket.emitted).toEqual([]);
  });

  it('斷線時清空 Socket.IO 暫存的事件，恢復後不自動補送', async () => {
    const { socket } = setup();
    const buffered = socket as unknown as { sendBuffer: unknown[] };
    buffered.sendBuffer = [{ type: 2, data: ['student:submit', {}] }];
    act(() => socket.fire('disconnect'));
    expect(buffered.sendBuffer).toEqual([]);
  });
});
