import { type FormEvent, useId, useState } from 'react';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { primaryButton, textInput } from '../../components/styles';
import { STUDENT_MESSAGES } from './messages';

/** 輸入活動代碼（FR-012、FR-014）：大小寫與前後空白由伺服器正規化，這裡不另外檢查格式。 */
export function JoinForm({ error, busy, onSubmit }: { error: DisplayError | null; busy: boolean; onSubmit: (code: string) => void }) {
  const inputId = useId();
  const errorId = useId();
  const [code, setCode] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(code);
  }

  return (
    <section className="max-w-md space-y-6">
      <h1 className="text-3xl font-bold">加入活動</h1>
      <p>{STUDENT_MESSAGES.enterCode}</p>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor={inputId} className="mb-1 block font-bold">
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
            className={`${textInput} font-mono text-3xl tracking-[0.3em] uppercase`}
          />
        </div>
        {error === null ? null : (
          <div id={errorId}>
            <ErrorMessage error={error} />
          </div>
        )}
        <button type="submit" className={`${primaryButton} w-full text-xl`} disabled={busy || code.trim() === ''}>
          {busy ? '查詢中…' : '下一步'}
        </button>
      </form>
    </section>
  );
}
