import { type FormEvent, useEffect, useId, useState } from 'react';
import { Outlet } from 'react-router';
import { ApiRequestError, checkTeacherSession, createTeacherSession, onTeacherAuthRequired } from '../../api/client';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';
import { PageFrame } from '../../components/Layout';
import { Notice } from '../../components/Notice';
import { primaryButton, secondaryButton, textInput } from '../../components/styles';
import { readTeacherToken } from '../../session/tab-storage';
import { TEACHER_GATE_MESSAGES } from './messages';

type GateState =
  | { kind: 'checking' }
  | { kind: 'locked'; expired: boolean }
  | { kind: 'check-failed'; error: DisplayError }
  | { kind: 'unlocked' };

/**
 * 老師頁面的入口（FR-001～FR-003、002 research R-01）：分頁沒有有效的老師憑證時只顯示 PIN 畫面，
 * 看不到任何老師功能。通過後以 `<Outlet />` 顯示老師頁面；之後任何老師 API 回傳 `TEACHER_AUTH_REQUIRED`
 * （例如系統重新啟動）都回到 PIN 畫面。
 */
export function TeacherGate() {
  const [state, setState] = useState<GateState>(() => (readTeacherToken() === null ? { kind: 'locked', expired: false } : { kind: 'checking' }));

  useEffect(() => onTeacherAuthRequired(() => setState({ kind: 'locked', expired: true })), []);

  useEffect(() => {
    if (state.kind !== 'checking') return undefined;
    let active = true;
    checkTeacherSession().then(
      () => {
        if (active) setState({ kind: 'unlocked' });
      },
      (error: unknown) => {
        if (!active) return;
        if (error instanceof ApiRequestError && error.code === 'TEACHER_AUTH_REQUIRED') {
          setState({ kind: 'locked', expired: true });
        } else {
          setState({ kind: 'check-failed', error: toDisplayError(error) });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [state.kind]);

  if (state.kind === 'unlocked') {
    return <Outlet />;
  }
  return (
    <PageFrame>
      {state.kind === 'checking' ? <p role="status">{TEACHER_GATE_MESSAGES.checking}</p> : null}
      {state.kind === 'check-failed' ? (
        <div className="space-y-4">
          <ErrorMessage error={state.error} />
          <button type="button" className={secondaryButton} onClick={() => setState({ kind: 'checking' })}>
            再試一次
          </button>
        </div>
      ) : null}
      {state.kind === 'locked' ? <PinForm expired={state.expired} onUnlocked={() => setState({ kind: 'unlocked' })} /> : null}
    </PageFrame>
  );
}

function PinForm({ expired, onUnlocked }: { expired: boolean; onUnlocked: () => void }) {
  const inputId = useId();
  const errorId = useId();
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<DisplayError | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await createTeacherSession(pin);
      onUnlocked();
    } catch (caught) {
      setError(toDisplayError(caught));
      setSubmitting(false);
    }
  }

  return (
    <section className="max-w-xl space-y-6">
      <h1 className="text-3xl font-bold">輸入老師 PIN</h1>
      {expired ? <Notice tone="warning">{TEACHER_GATE_MESSAGES.expired}</Notice> : null}
      <p>{TEACHER_GATE_MESSAGES.intro}</p>
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <div>
          <label htmlFor={inputId} className="mb-1 block font-bold">
            老師 PIN
          </label>
          <input
            id={inputId}
            type="password"
            autoComplete="off"
            value={pin}
            onChange={(event) => setPin(event.target.value)}
            aria-invalid={error !== null}
            aria-describedby={error === null ? undefined : errorId}
            className={textInput}
          />
        </div>
        {error === null ? null : (
          <div id={errorId}>
            <ErrorMessage error={error} />
          </div>
        )}
        <button type="submit" className={primaryButton} disabled={submitting || pin.trim() === ''}>
          {submitting ? '確認中…' : '進入老師頁面'}
        </button>
      </form>
    </section>
  );
}
