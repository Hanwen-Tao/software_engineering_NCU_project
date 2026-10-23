import type { TeacherSnapshot } from '@buzzer/shared';
import { useState } from 'react';
import { reportTeacherAuthRequired } from '../../api/client';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { QUESTION_TEXT_MESSAGES } from './messages';

/**
 * 學生頁的「顯示題目敘述」開關（003 FR-002、D8、research R-10）：按下立即送出 `teacher:set-question-text`，
 * 不需要確認（可以隨時切回來）。新的狀態由廣播的快照送來；已結束時不顯示。老師頁本身一律顯示題目敘述。
 */
export function QuestionTextToggle({ snapshot, socket, connected }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);

  if (snapshot.phase === 'ended') return null;

  async function toggle() {
    if (socket === null) return;
    setSending(true);
    setError(null);
    try {
      const ack = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:set-question-text', { activityId: snapshot.activityId, show: !snapshot.showQuestionText });
      if (!ack.ok) {
        if (ack.error.code === 'TEACHER_AUTH_REQUIRED') reportTeacherAuthRequired();
        setError({ message: ack.error.message, hint: ack.error.hint ?? null });
      }
    } catch {
      setError(QUESTION_TEXT_MESSAGES.noResponse);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border-2 border-slate-900 p-4">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-lg font-bold">
        <input
          type="checkbox"
          role="switch"
          className="h-6 w-6"
          checked={snapshot.showQuestionText}
          disabled={!connected || socket === null || sending}
          onChange={() => void toggle()}
        />
        {QUESTION_TEXT_MESSAGES.label}
      </label>
      <p className="text-slate-700">{snapshot.showQuestionText ? QUESTION_TEXT_MESSAGES.on : QUESTION_TEXT_MESSAGES.off}</p>
      {error === null ? null : <ErrorMessage error={error} />}
    </div>
  );
}
