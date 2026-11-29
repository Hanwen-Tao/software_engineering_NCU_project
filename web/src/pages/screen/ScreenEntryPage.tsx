import { type FormEvent, useId, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { primaryButton, textInput } from '../../components/styles';
import { SCREEN_MESSAGES } from './messages';

/** 大螢幕頁回到輸入畫面時帶回來的錯誤（例如代碼不存在）。 */
export const SCREEN_ERROR_STATE_KEY = 'screenError';

function readError(state: unknown): DisplayError | null {
  if (typeof state !== 'object' || state === null || !(SCREEN_ERROR_STATE_KEY in state)) return null;
  const value = (state as Record<string, unknown>)[SCREEN_ERROR_STATE_KEY];
  if (typeof value !== 'object' || value === null) return null;
  const { message, hint } = value as Record<string, unknown>;
  return typeof message === 'string' ? { message, hint: typeof hint === 'string' ? hint : null } : null;
}

/**
 * 大螢幕的輸入畫面（`/screen`，FR-029）：不需要登入，輸入代碼後前往 `/screen/<代碼>`，
 * 之後重新整理不必再輸入。代碼是否存在由大螢幕頁連線時確認。
 */
export function ScreenEntryPage() {
  const inputId = useId();
  const errorId = useId();
  const navigate = useNavigate();
  const error = readError(useLocation().state);
  const [code, setCode] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const normalized = code.trim().toUpperCase();
    if (normalized !== '') void navigate(`/screen/${encodeURIComponent(normalized)}`);
  }

  return (
    <div className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <section className="mx-auto max-w-xl space-y-6">
        <h1 className="text-4xl font-bold">大螢幕</h1>
        <p className="text-xl">{SCREEN_MESSAGES.enterCode}</p>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor={inputId} className="mb-2 block text-xl font-bold">
              活動代碼
            </label>
            <input
              id={inputId}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              maxLength={32}
              aria-invalid={error !== null}
              aria-describedby={error === null ? undefined : errorId}
              className={`${textInput} bg-white font-mono text-4xl tracking-[0.3em] text-slate-900 uppercase`}
            />
          </div>
          {error === null ? null : (
            <div id={errorId}>
              <ErrorMessage error={error} />
            </div>
          )}
          <button type="submit" className={`${primaryButton} w-full text-2xl`} disabled={code.trim() === ''}>
            顯示
          </button>
        </form>
        <Link to="/" className="inline-block text-lg font-bold text-sky-300 hover:text-sky-200">
          回到選擇身分
        </Link>
      </section>
    </div>
  );
}
