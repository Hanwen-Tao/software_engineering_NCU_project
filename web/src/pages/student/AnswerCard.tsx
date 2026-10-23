import {
  type MyAnswer,
  MyAnswerSchema,
  type QuestionText,
  type RoundQuestionView,
  checkAnswers,
  countAnswerCharacters,
  formatTaipeiSeconds,
  normalizeAnswer,
  subQuestionDisplayLabel,
} from '@buzzer/shared';
import type { FormEvent } from 'react';
import { primaryButton, textInput } from '../../components/styles';
import { ANSWER_MESSAGES } from './messages';
import type { SubmitStatus } from './useSubmitAnswer';

export interface AnswerCardProps {
  question: RoundQuestionView;
  /** 這一題的題目敘述；老師沒有打開「顯示題目敘述」時為 `null`。 */
  text: QuestionText | null;
  /** 本組這題被接受的答案（快照的 `myAnswers`）；還沒送出時為 `null`。 */
  submitted: MyAnswer | null;
  /** 還沒送出的輸入，依小題順序。 */
  draft: string[];
  onDraftChange: (draft: string[]) => void;
  status: SubmitStatus | null;
  connected: boolean;
  onSubmit: () => void;
}

/**
 * 一題的作答卡片（003 FR-003～FR-011、tasks T039）。單題一個輸入框，題組每個小題一個；
 * 以 `shared` 的 `checkAnswers` 即時提示沒填的小題與字數並停用「送出」。畫面的檢查只是提示，伺服器的判斷是最後一道
 * （憲章原則三）。本組已送出時只顯示答案與送出時間，不能修改。
 */
export function AnswerCard(props: AnswerCardProps) {
  const { question, text, status } = props;
  const headingId = `question-${question.number}`;
  const alreadySubmitted = status?.kind === 'rejected' && status.error.code === 'ALREADY_SUBMITTED' ? parseAnswer(status.error.details?.answer) : null;
  const submitted = props.submitted ?? (status?.kind === 'accepted' ? status.answer : null) ?? alreadySubmitted;

  return (
    <li className="space-y-3 rounded-lg border-2 border-slate-300 px-4 py-4" aria-labelledby={headingId}>
      <h2 id={headingId} className="text-xl">
        <span className="font-bold">第 {question.number} 題</span>
        {question.type === 'group' ? <span className="ml-2">題組（{question.subQuestionCount} 小題）</span> : null}
      </h2>
      {text !== null && (question.type === 'single' || text.subQuestions.every((sub) => sub === null)) && text.description !== null ? (
        <p className="text-lg">{text.description}</p>
      ) : null}
      {submitted === null ? <AnswerForm {...props} /> : <SubmittedAnswer question={question} answer={submitted} />}
      <StatusLine status={status} submitted={submitted !== null} />
    </li>
  );
}

function AnswerForm({ question, text, draft, onDraftChange, status, connected, onSubmit }: AnswerCardProps) {
  const labels = question.subQuestionLabels;
  const values = labels.map((_, index) => draft[index] ?? '');
  const { problems } = checkAnswers(labels, values);
  const sending = status?.kind === 'sending';
  const hints = problemHints(question, values, problems);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (problems.length === 0 && connected && !sending) onSubmit();
  }

  return (
    <form className="space-y-3" onSubmit={submit} noValidate>
      {labels.map((label, index) => {
        const id = `answer-${question.number}-${index}`;
        const display = subQuestionDisplayLabel(label, index);
        const subText = question.type === 'group' && text !== null ? (text.subQuestions[index] ?? null) : null;
        return (
          <div key={id} className="flex flex-col gap-1">
            <label htmlFor={id} className="text-lg font-bold">
              <span className="sr-only">第 {question.number} 題 </span>
              {question.type === 'single' ? ANSWER_MESSAGES.singleLabel : display}
            </label>
            {subText === null ? null : (
              <p id={`${id}-text`} className="text-lg">
                {subText}
              </p>
            )}
            <input
              id={id}
              type="text"
              className={`${textInput} min-h-11 text-lg`}
              value={values[index]}
              autoComplete="off"
              aria-describedby={subText === null ? `${id}-count` : `${id}-text ${id}-count`}
              disabled={sending}
              onChange={(event) => onDraftChange(values.map((value, position) => (position === index ? event.target.value : value)))}
            />
            <p id={`${id}-count`} className="text-slate-700">
              {ANSWER_MESSAGES.charCount(countAnswerCharacters(normalizeAnswer(values[index] ?? '')))}
            </p>
          </div>
        );
      })}
      {hints.length === 0 ? null : (
        <ul className="font-bold text-red-900">
          {hints.map((hint) => (
            <li key={hint}>{hint}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <button type="submit" className={`${primaryButton} min-h-11 text-lg`} disabled={problems.length > 0 || !connected || sending}>
          {sending ? ANSWER_MESSAGES.sending : ANSWER_MESSAGES.submit}
        </button>
        <span className="text-slate-700">{ANSWER_MESSAGES.noEdit}</span>
      </div>
      {connected ? null : <p className="font-bold">{ANSWER_MESSAGES.offline}</p>}
    </form>
  );
}

/**
 * 沒填與超過字數的提示。題組只要有一個小題填了內容，就列出還沒填的小題（只填（1）時提示「（2）還沒填」）；
 * 全部空白時「送出」停用就夠清楚，不另外提示。
 */
function problemHints(question: RoundQuestionView, values: string[], problems: ReturnType<typeof checkAnswers>['problems']): string[] {
  const hints: string[] = [];
  const missing = problems.flatMap((problem) => (problem.kind === 'empty' ? [subQuestionDisplayLabel(problem.label, problem.index)] : []));
  const anyFilled = values.some((value) => normalizeAnswer(value) !== '');
  if (question.type === 'group' && missing.length > 0 && anyFilled) hints.push(ANSWER_MESSAGES.missing(missing));
  for (const problem of problems) {
    if (problem.kind !== 'too-long') continue;
    const label = question.type === 'single' ? null : subQuestionDisplayLabel(problem.label, problem.index);
    hints.push(ANSWER_MESSAGES.tooLong(label, problem.length));
  }
  return hints;
}

/** 已送出：送出時間（台北時間）與本組的答案，題組依小題標籤分行。 */
function SubmittedAnswer({ question, answer }: { question: RoundQuestionView; answer: MyAnswer }) {
  return (
    <div className="space-y-2 rounded-md border-2 border-green-800 bg-green-50 px-4 py-3 text-green-950">
      <p className="text-lg font-bold">
        {ANSWER_MESSAGES.submitted}
        <span className="ml-3 font-normal">{ANSWER_MESSAGES.submittedAt(formatTaipeiSeconds(new Date(answer.submittedAt)))}</span>
      </p>
      {question.type === 'single' ? (
        <p className="text-lg break-words">{answer.answers[0]}</p>
      ) : (
        <dl className="space-y-1 text-lg">
          {answer.answers.map((value, index) => (
            <div key={`${question.number}-${index}`} className="flex gap-2">
              <dt className="font-bold">{subQuestionDisplayLabel(question.subQuestionLabels[index] ?? null, index)}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** 送出的結果，以 `role="status"` 告知螢幕閱讀器；區域一直存在，內容改變時才會被唸出。 */
function StatusLine({ status, submitted }: { status: SubmitStatus | null; submitted: boolean }) {
  let content: { message: string; hint: string | null; tone: 'info' | 'error' } | null = null;
  if (status?.kind === 'no-response' && !submitted) content = { message: ANSWER_MESSAGES.noResponse, hint: null, tone: 'error' };
  if (status?.kind === 'rejected') {
    const tone = status.error.code === 'ALREADY_SUBMITTED' ? 'info' : 'error';
    content = { message: status.error.message, hint: status.error.hint ?? null, tone };
  }
  if (status?.kind === 'accepted') content = { message: ANSWER_MESSAGES.accepted, hint: null, tone: 'info' };
  const style = content?.tone === 'error' ? 'rounded-md border-2 border-red-800 bg-red-50 p-3 text-red-950' : '';
  return (
    <div role="status" className={style}>
      {content === null ? null : (
        <>
          <p className="font-bold">{content.message}</p>
          {content.hint === null ? null : <p>{content.hint}</p>}
        </>
      )}
    </div>
  );
}

function parseAnswer(value: unknown): MyAnswer | null {
  const parsed = MyAnswerSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
