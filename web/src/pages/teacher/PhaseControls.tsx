import { PHASE_LABELS, type Phase, type TeacherSnapshot, formatTaipeiMinute } from '@buzzer/shared';
import { useState } from 'react';
import { reportTeacherAuthRequired } from '../../api/client';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { PhaseBadge } from '../../components/PhaseBadge';
import { dangerButton, primaryButton } from '../../components/styles';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { ACTIVITY_PAGE_MESSAGES } from './messages';

type Target = 'running' | 'ended';

/** 每個階段的下一個階段；順序固定，已結束之後沒有下一個（FR-020）。 */
const NEXT: Record<Phase, Target | null> = { preparing: 'running', running: 'ended', ended: null };

const bigButton = 'px-8 py-3 text-xl';

/**
 * 階段與切換（FR-020、FR-021）：目前階段、「開始」「結束」兩個按鈕與每次切換的時間。
 * 只有下一個階段的按鈕可以按；按下後先確認，確定才送出 `teacher:change-phase`。成功時新的快照由廣播送來
 * （伺服器先廣播再回覆），這裡只處理失敗與沒有回應。
 */
export function PhaseControls({ snapshot, socket, connected }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const [confirming, setConfirming] = useState<Target | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);

  const next = NEXT[snapshot.phase];
  const ready = connected && socket !== null && !sending;

  async function change(to: Target) {
    setConfirming(null);
    if (socket === null) return;
    setSending(true);
    setError(null);
    try {
      const ack = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:change-phase', { activityId: snapshot.activityId, to });
      if (!ack.ok) {
        if (ack.error.code === 'TEACHER_AUTH_REQUIRED') reportTeacherAuthRequired();
        setError({ message: ack.error.message, hint: ack.error.hint ?? null });
      }
    } catch {
      setError(ACTIVITY_PAGE_MESSAGES.phaseNoResponse);
    } finally {
      setSending(false);
    }
  }

  const confirm = confirming === null ? null : ACTIVITY_PAGE_MESSAGES.phaseConfirm[confirming];

  return (
    <div className="space-y-4 rounded-lg border-2 border-slate-900 p-6">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="text-xl font-bold">目前階段</h2>
        <PhaseBadge phase={snapshot.phase} size="large" />
      </div>
      <div className="flex flex-wrap gap-4">
        <button type="button" className={`${primaryButton} ${bigButton}`} disabled={!ready || next !== 'running'} onClick={() => setConfirming('running')}>
          開始
        </button>
        <button type="button" className={`${dangerButton} ${bigButton}`} disabled={!ready || next !== 'ended'} onClick={() => setConfirming('ended')}>
          結束
        </button>
      </div>
      {connected ? null : <p className="text-slate-700">{ACTIVITY_PAGE_MESSAGES.phaseOffline}</p>}
      {error === null ? null : <ErrorMessage error={error} />}

      <div>
        <h3 className="mb-2 text-lg font-bold">階段紀錄（台北時間）</h3>
        <ol className="space-y-1" aria-label="階段紀錄">
          <li>建立活動：{formatTaipeiMinute(new Date(snapshot.createdAt))}</li>
          {snapshot.transitions.map((transition) => (
            <li key={`${transition.to}-${transition.at}`}>
              {PHASE_LABELS[transition.from]} → {PHASE_LABELS[transition.to]}：{formatTaipeiMinute(new Date(transition.at))}
            </li>
          ))}
        </ol>
      </div>

      {confirming === null || confirm === null ? null : (
        <ConfirmDialog title={confirm.title} onConfirm={() => void change(confirming)} onCancel={() => setConfirming(null)}>
          <p>{confirm.body}</p>
          <p className="font-bold">{ACTIVITY_PAGE_MESSAGES.irreversible}</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
