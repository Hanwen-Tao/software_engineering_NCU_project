import { type ImportPreview as Preview, type ParseIssue, type Question, QuestionSetNameSchema, formatTaipeiTime } from '@buzzer/shared';
import { type FormEvent, useId, useState } from 'react';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { primaryButton, secondaryButton, textInput } from '../../components/styles';
import { describeLayout, summarize } from '../../format';

export interface ImportPreviewProps {
  preview: Preview;
  /** 有請求進行中（切換工作表、建立、取消）時，所有按鈕停用，避免重複送出。 */
  busy: boolean;
  /** 切換工作表或建立題目集失敗的錯誤。 */
  error: DisplayError | null;
  onSelectSheet: (sheetName: string) => void;
  /** `name` 為 undefined 表示沿用預設名稱，交給伺服器決定（同名時附上匯入時間）。 */
  onCreate: (name: string | undefined) => void;
  onCancel: () => void;
}

/**
 * 匯入預覽（FR-016、FR-020）：老師只能「建立題目集」或「取消」，不能修改辨識結果。
 * 換了工作表時，父元件以 `key` 重新建立這個元件，名稱欄位回到新的建議名稱。
 */
export function ImportPreview({ preview, busy, error, onSelectSheet, onCreate, onCancel }: ImportPreviewProps) {
  const { result } = preview;
  const [name, setName] = useState(preview.defaultName);
  const nameCheck = QuestionSetNameSchema.safeParse(name);
  const nameError = nameCheck.success ? null : (nameCheck.error.issues[0]?.message ?? '名稱不正確');
  const ids = { title: useId(), sheet: useId(), name: useId(), nameError: useId() };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!nameCheck.success || !result.ok || busy) return;
    onCreate(nameCheck.data === preview.defaultName ? undefined : nameCheck.data);
  }

  return (
    <section aria-labelledby={ids.title} className="space-y-6">
      <h2 id={ids.title} className="text-2xl font-bold">
        預覽辨識結果
      </h2>

      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
        <dt className="font-bold">來源</dt>
        <dd>{preview.source.kind === 'google' ? `Google 試算表「${preview.source.title}」` : `.xlsx 檔案「${preview.source.fileName}」`}</dd>
        <dt className="font-bold">
          <label htmlFor={ids.sheet}>工作表</label>
        </dt>
        <dd>
          <select
            id={ids.sheet}
            value={preview.selectedSheet}
            disabled={busy}
            onChange={(event) => onSelectSheet(event.target.value)}
            className="rounded-md border-2 border-slate-700 px-3 py-1"
          >
            {preview.sheets.map((sheet) => (
              <option key={sheet.name} value={sheet.name}>
                {sheet.name}
                {sheet.hasHeader ? '（找得到表頭）' : '（找不到表頭）'}
                {sheet.hidden ? '（隱藏）' : ''}
              </option>
            ))}
          </select>
        </dd>
        <dt className="font-bold">辨識方式</dt>
        <dd>
          {result.layout?.mode === 'marker' ? (
            <>
              <span className="rounded bg-amber-200 px-2 py-0.5 font-bold text-amber-950">標記模式</span>
              <span className="ml-2">學習單有「{'{{答}}'}」標記：作答格是有標記的格子，題號仍依表頭的題號欄；沒有標記的題目不會匯入。</span>
            </>
          ) : (
            '表頭模式（依表頭的「作答」欄找作答格）'
          )}
        </dd>
        <dt className="font-bold">表頭位置</dt>
        <dd>{result.layout === null ? '沒有找到表頭' : describeLayout(result.layout)}</dd>
        {result.ok ? (
          <>
            <dt className="font-bold">題數</dt>
            <dd>
              共 {result.stats.questionCount} 題（單題 {result.stats.singleCount} 題、題組 {result.stats.groupCount} 題），作答格{' '}
              {result.stats.answerCellCount} 格
            </dd>
          </>
        ) : null}
      </dl>

      {result.ok ? null : <IssueList title={`有 ${result.errors.length} 個錯誤，不能建立題目集`} issues={result.errors} tone="error" />}
      {result.warnings.length > 0 ? <IssueList title={`有 ${result.warnings.length} 則警告（仍可建立題目集）`} issues={result.warnings} tone="warning" /> : null}

      {result.ok ? <QuestionTable questions={result.questions} /> : null}

      <p className="rounded-md border-2 border-slate-300 bg-slate-50 p-4">
        辨識結果不能在這裡修改。結果有誤時，請修改試算表後重新讀取，或在作答格填入「{'{{答}}'}」標記後重新讀取。
      </p>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor={ids.name} className="mb-1 block font-bold">
            題目集名稱
          </label>
          <input
            id={ids.name}
            type="text"
            value={name}
            disabled={busy || !result.ok}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={nameError !== null}
            aria-describedby={nameError === null ? undefined : ids.nameError}
            className={textInput}
          />
          {nameError === null ? null : (
            <p id={ids.nameError} className="mt-1 font-bold text-red-800">
              {nameError}
            </p>
          )}
        </div>
        {error === null ? null : <ErrorMessage error={error} />}
        <p>這份預覽保留到 {formatTaipeiTime(new Date(preview.expiresAt))}，超過時間請重新讀取。</p>
        <div className="flex flex-wrap gap-4">
          <button type="submit" disabled={busy || !result.ok || nameError !== null} className={primaryButton}>
            建立題目集
          </button>
          <button type="button" disabled={busy} onClick={onCancel} className={secondaryButton}>
            取消
          </button>
        </div>
      </form>
    </section>
  );
}

function IssueList({ title, issues, tone }: { title: string; issues: ParseIssue[]; tone: 'error' | 'warning' }) {
  const style = tone === 'error' ? 'border-red-800 bg-red-50 text-red-950' : 'border-amber-700 bg-amber-50 text-amber-950';
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={`rounded-md border-2 p-4 ${style}`}>
      <h3 className="mb-2 text-lg font-bold">{title}</h3>
      <ul className="list-disc space-y-2 pl-6">
        {issues.map((issue, index) => (
          <li key={`${issue.code}-${index}`}>
            {issue.message}
            {issue.cells.length > 0 ? <span className="ml-2 font-bold">（位置：{issue.cells.map((cell) => cell.a1).join('、')}）</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function QuestionTable({ questions }: { questions: Question[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <caption className="mb-2 text-left text-lg font-bold">題目（依試算表由上到下）</caption>
        <thead>
          <tr className="border-b-2 border-slate-900">
            {['題號', '類型', '小題數', '作答格', '題目摘要'].map((heading) => (
              <th key={heading} scope="col" className="px-3 py-2 whitespace-nowrap">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {questions.map((question) => (
            <tr key={question.number} className="border-b border-slate-300 align-top">
              <td className="px-3 py-2 whitespace-nowrap">
                <span className="font-bold">{question.number}</span>
                {String(question.rawNumber) === String(question.number) ? null : (
                  <span className="block text-sm text-slate-700">原文「{String(question.rawNumber)}」</span>
                )}
                <span className="block text-sm text-slate-700">{question.numberCell.a1}</span>
              </td>
              <td className="px-3 py-2 whitespace-nowrap">{question.type === 'group' ? '題組' : '單題'}</td>
              <td className="px-3 py-2">{question.subQuestions.length}</td>
              <td className="px-3 py-2 whitespace-nowrap">
                <ul className="space-y-1">
                  {question.subQuestions.map((sub) => (
                    <li key={sub.order}>
                      {sub.label === null ? '' : `${sub.label} `}
                      <span className="font-bold">{sub.answerCell.a1}</span>
                      {sub.labelCell === null ? null : <span className="text-slate-700">（標籤格 {sub.labelCell.a1}）</span>}
                    </li>
                  ))}
                </ul>
              </td>
              <td className="min-w-64 px-3 py-2">{question.description.trim() === '' ? <span className="text-slate-700">（沒有題目敘述）</span> : summarize(question.description)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
