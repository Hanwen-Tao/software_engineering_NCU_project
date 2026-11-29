import type { MyAnswer } from '@buzzer/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import type { ChannelError } from '../../realtime/useActivityChannel';
import { newRandomId } from '../../session/random-id';

/** 某一題最近一次送出的狀態。 */
export type SubmitStatus =
  | { kind: 'sending' }
  | { kind: 'accepted'; answer: MyAnswer }
  /** 伺服器拒收：錯誤代碼、訊息、下一步與 details（`ALREADY_SUBMITTED` 時帶本組被接受的答案）。 */
  | { kind: 'rejected'; error: ChannelError }
  /** 沒有在時間內收到回覆：不知道伺服器有沒有收到，請學生再按一次（同一個提交編號，不會算兩次）。 */
  | { kind: 'no-response' };

export interface SubmitAnswer {
  statusOf(questionNumber: number): SubmitStatus | null;
  /** 送出某一題；未連線或這一題正在送出時不做任何事。 */
  submit(questionNumber: number, answers: string[]): Promise<void>;
}

/**
 * 送出答案（003 research R-05、tasks T038）：
 * - 提交編號在按「送出」時產生；沒有收到回覆而再按一次、答案也沒改時沿用同一個編號，伺服器只算一次（FR-010）。
 *   收到接受或拒收的回覆後、或答案改了，下一次產生新的編號。
 * - 只在連線中送出。斷線時清空 Socket.IO 暫存的事件，不在恢復後自動補送（spec Assumptions：系統不替學生自動補送）。
 */
export function useSubmitAnswer(socket: ClientSocket | null): SubmitAnswer {
  const [statuses, setStatuses] = useState<ReadonlyMap<number, SubmitStatus>>(() => new Map());
  /** 每一題還沒收到回覆的送出：答案與提交編號。 */
  const pending = useRef(new Map<number, { answers: string; submissionId: string }>());
  const sending = useRef(new Set<number>());

  useEffect(() => {
    if (socket === null) return undefined;
    const dropBuffered = () => {
      socket.sendBuffer = [];
    };
    socket.on('disconnect', dropBuffered);
    return () => {
      socket.off('disconnect', dropBuffered);
    };
  }, [socket]);

  const setStatus = useCallback((questionNumber: number, status: SubmitStatus) => {
    setStatuses((current) => new Map(current).set(questionNumber, status));
  }, []);

  const submit = useCallback(
    async (questionNumber: number, answers: string[]) => {
      if (socket === null || !socket.connected || sending.current.has(questionNumber)) return;
      const key = JSON.stringify(answers);
      const previous = pending.current.get(questionNumber);
      const submissionId = previous !== undefined && previous.answers === key ? previous.submissionId : newRandomId();
      pending.current.set(questionNumber, { answers: key, submissionId });
      sending.current.add(questionNumber);
      setStatus(questionNumber, { kind: 'sending' });
      try {
        const ack = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('student:submit', { questionNumber, answers, submissionId });
        pending.current.delete(questionNumber);
        setStatus(questionNumber, ack.ok ? { kind: 'accepted', answer: ack.answer } : { kind: 'rejected', error: ack.error });
      } catch {
        setStatus(questionNumber, { kind: 'no-response' });
      } finally {
        sending.current.delete(questionNumber);
      }
    },
    [socket, setStatus],
  );

  const statusOf = useCallback((questionNumber: number) => statuses.get(questionNumber) ?? null, [statuses]);
  return { statusOf, submit };
}
