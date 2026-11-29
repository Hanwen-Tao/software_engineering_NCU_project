import {
  PHASE_LABELS,
  type Phase,
  TIME_LIMIT_MAX_SECONDS,
  TIME_LIMIT_STEP_SECONDS,
  type TeacherSnapshot,
  formatDuration,
  formatTaipeiMinute,
  timeLimitOptions,
} from '@buzzer/shared';
import { useId, useState } from 'react';
import { reportTeacherAuthRequired } from '../../api/client';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Countdown } from '../../components/Countdown';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { PhaseBadge } from '../../components/PhaseBadge';
import { dangerButton, primaryButton, secondaryButton } from '../../components/styles';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { ACTIVITY_PAGE_MESSAGES } from './messages';

type Target = 'running' | 'ended';

/** 每個階段的下一個階段；順序固定，已結束之後沒有下一個（FR-020）。 */
const NEXT: Record<Phase, Target | null> = { preparing: 'running', running: 'ended', ended: null };

const bigButton = 'px-8 py-3 text-xl';
const select = 'rounded border-2 border-slate-900 bg-white px-3 py-2 text-lg';

/** 失敗回覆的錯誤；沒有老師憑證時回到 PIN 畫面。 */
function failureOf(error: { code: string; message: string; hint?: string }): DisplayError {
  if (error.code === 'TEACHER_AUTH_REQUIRED') reportTeacherAuthRequired();
  return { message: error.message, hint: error.hint ?? null };
}

/**
 * 階段與切換（FR-020、FR-021）：目前階段、「開始」「結束」兩個按鈕與每次切換的時間。
 * 只有下一個階段的按鈕可以按；按下後先確認，確定才送出 `teacher:change-phase`。成功時新的快照由廣播送來
 * （伺服器先廣播再回覆），這裡只處理失敗與沒有回應。
 * 006：「開始」的確認對話框可以選時限（預設不限時）；搶答中有時限時顯示倒數與延長（FR-011、FR-019）。
 */
export function PhaseControls({ snapshot, socket, connected }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const [confirming, setConfirming] = useState<Target | null>(null);
  const [timeLimit, setTimeLimit] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);
  const timeLimitId = useId();

  const next = NEXT[snapshot.phase];
  const ready = connected && socket !== null && !sending;

  async function change(to: Target) {
    setConfirming(null);
    if (socket === null) return;
    setSending(true);
    setError(null);
    try {
      const request = { activityId: snapshot.activityId, to, ...(to === 'running' && timeLimit !== null ? { timeLimitSeconds: timeLimit } : {}) };
      const ack = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:change-phase', request);
      if (!ack.ok) setError(failureOf(ack.error));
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
        <Countdown timer={snapshot.timer} serverTime={snapshot.serverTime} phase={snapshot.phase} variant="page" />
      </div>
      <div className="flex flex-wrap gap-4">
        <button type="button" className={`${primaryButton} ${bigButton}`} disabled={!ready || next !== 'running'} onClick={() => setConfirming('running')}>
          開始
        </button>
        <button type="button" className={`${dangerButton} ${bigButton}`} disabled={!ready || next !== 'ended'} onClick={() => setConfirming('ended')}>
          結束
        </button>
      </div>
      {snapshot.phase === 'running' && snapshot.timer !== undefined ? (
        <ExtendTimer snapshot={snapshot} socket={socket} ready={ready} totalSeconds={snapshot.timer.totalSeconds} />
      ) : null}
      {connected ? null : <p className="text-slate-700">{ACTIVITY_PAGE_MESSAGES.phaseOffline}</p>}
      {error === null ? null : <ErrorMessage error={error} />}

      <div>
        <h3 className="mb-2 text-lg font-bold">階段紀錄（台北時間）</h3>
        <ol className="space-y-1" aria-label="階段紀錄">
          <li>建立活動：{formatTaipeiMinute(new Date(snapshot.createdAt))}</li>
          {snapshot.transitions.map((transition) => (
            <li key={`${transition.to}-${transition.at}`}>
              {PHASE_LABELS[transition.from]} → {PHASE_LABELS[transition.to]}：{formatTaipeiMinute(new Date(transition.at))}
              {transition.by.kind === 'system' ? ACTIVITY_PAGE_MESSAGES.byTimer : null}
            </li>
          ))}
        </ol>
      </div>

      {confirming === null || confirm === null ? null : (
        <ConfirmDialog title={confirm.title} onConfirm={() => void change(confirming)} onCancel={() => setConfirming(null)}>
          <p>{confirm.body}</p>
          {confirming === 'running' ? (
            <div className="space-y-1">
              <label htmlFor={timeLimitId} className="mr-3 font-bold">
                {ACTIVITY_PAGE_MESSAGES.timeLimit}
              </label>
              <select
                id={timeLimitId}
                className={select}
                value={timeLimit ?? ''}
                onChange={(event) => setTimeLimit(event.target.value === '' ? null : Number(event.target.value))}
              >
                <option value="">{ACTIVITY_PAGE_MESSAGES.noTimeLimit}</option>
                {timeLimitOptions().map((seconds) => (
                  <option key={seconds} value={seconds}>
                    {formatDuration(seconds)}
                  </option>
                ))}
              </select>
              <p className="text-base text-slate-700">
                {timeLimit === null ? ACTIVITY_PAGE_MESSAGES.timeLimitNote : ACTIVITY_PAGE_MESSAGES.timeLimitChosen(formatDuration(timeLimit))}
              </p>
            </div>
          ) : null}
          <p className="font-bold">{ACTIVITY_PAGE_MESSAGES.irreversible}</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

/** 搶答中延長時限（FR-019）：選項是 30 秒到「總時限不超過 60 分鐘」為止；按下直接送出，結果由廣播更新倒數。 */
function ExtendTimer({ snapshot, socket, ready, totalSeconds }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; ready: boolean; totalSeconds: number }) {
  const remaining = Math.max(0, TIME_LIMIT_MAX_SECONDS - totalSeconds);
  const [addSeconds, setAddSeconds] = useState(60);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);
  const selectId = useId();

  if (remaining < TIME_LIMIT_STEP_SECONDS) return <p className="text-slate-700">{ACTIVITY_PAGE_MESSAGES.extendMax}</p>;
  const options = timeLimitOptions(remaining);
  const chosen = options.includes(addSeconds) ? addSeconds : options[0]!;

  async function extend() {
    if (socket === null) return;
    setSending(true);
    setError(null);
    try {
      const ack = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:extend-timer', { activityId: snapshot.activityId, addSeconds: chosen });
      if (!ack.ok) setError(failureOf(ack.error));
    } catch {
      setError(ACTIVITY_PAGE_MESSAGES.extendNoResponse);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor={selectId} className="font-bold">
          {ACTIVITY_PAGE_MESSAGES.extendLabel}
        </label>
        <select id={selectId} className={select} value={chosen} onChange={(event) => setAddSeconds(Number(event.target.value))}>
          {options.map((seconds) => (
            <option key={seconds} value={seconds}>
              {formatDuration(seconds)}
            </option>
          ))}
        </select>
        <button type="button" className={secondaryButton} disabled={!ready || sending} onClick={() => void extend()}>
          {ACTIVITY_PAGE_MESSAGES.extendButton}
        </button>
      </div>
      {error === null ? null : <ErrorMessage error={error} />}
    </div>
  );
}
