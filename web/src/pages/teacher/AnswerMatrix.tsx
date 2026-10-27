import { type TeacherAnswerEntry, type TeacherSnapshot, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';
import { summarize } from '../../format';
import { ANSWER_MATRIX_MESSAGES } from './messages';

/**
 * 老師的「題 × 組」矩陣（003 FR-019、tasks T052）：列為題目、欄為組別，每格顯示順位與答案，最右邊是每題的成功組。
 * 適合教室投影：答案與順位至少 18px；成功組以底色加「成功」文字標示，不只靠顏色（憲章原則八）。
 * 組別多時表格左右捲動，題號欄固定在左邊。老師頁一律顯示題目敘述（003 spec Assumptions），題號下方是摘要。
 * 005：均分上限下被跳過的格子標示「已達上限（跳過）」與說明，遞補成功的格子顯示最終順位與遞補說明，
 * 沒有成功組的題目顯示原因（research R-10）；句子由伺服器以 shared 的函式產生。純速度的畫面與 003 相同。
 */
export function AnswerMatrix({ snapshot }: { snapshot: TeacherSnapshot }) {
  const rows = new Map(snapshot.answers.map((row) => [row.questionNumber, row]));
  const groupNames = new Map(snapshot.groups.map((group) => [group.id, group.name]));
  const sticky = 'sticky left-0 z-10 border-2 border-slate-400 bg-white px-3 py-2 text-left';

  return (
    <div className="space-y-2">
      <h2 className="text-xl font-bold">{ANSWER_MATRIX_MESSAGES.title}</h2>
      <p className="text-slate-700">{ANSWER_MATRIX_MESSAGES.note}</p>
      {snapshot.rankingRule.id === 'cap' && snapshot.rankingRule.cap !== null ? <p className="text-slate-700">{ANSWER_MATRIX_MESSAGES.capNote(snapshot.rankingRule.cap)}</p> : null}
      <div className="overflow-x-auto" data-testid="answer-matrix-scroll">
        <table className="min-w-full border-collapse text-lg">
          <caption className="sr-only">{ANSWER_MATRIX_MESSAGES.title}</caption>
          <thead>
            <tr>
              <th scope="col" className={sticky}>
                {ANSWER_MATRIX_MESSAGES.question}
              </th>
              {snapshot.groups.map((group) => (
                <th key={group.id} scope="col" className="min-w-36 border-2 border-slate-400 px-3 py-2 text-left">
                  {group.name}
                </th>
              ))}
              <th scope="col" className="min-w-28 border-2 border-slate-400 px-3 py-2 text-left">
                {ANSWER_MATRIX_MESSAGES.winner}
              </th>
            </tr>
          </thead>
          <tbody>
            {snapshot.round.questions.map((question) => {
              const row = rows.get(question.number);
              const entries = new Map((row?.entries ?? []).map((entry) => [entry.groupId, entry]));
              const winner = row?.winnerGroupId ?? null;
              const noWinnerNote = row?.noWinnerNote ?? null;
              return (
                <tr key={question.number}>
                  <th scope="row" className={`${sticky} min-w-40 align-top`}>
                    第 {question.number} 題
                    {question.description === null ? null : <span className="mt-1 block text-base font-normal text-slate-700">{summarize(question.description, 30)}</span>}
                  </th>
                  {snapshot.groups.map((group) => {
                    const entry = entries.get(group.id);
                    if (entry === undefined) {
                      return (
                        <td key={group.id} className="border-2 border-slate-400 px-3 py-2 text-slate-600">
                          <span aria-label={ANSWER_MATRIX_MESSAGES.notSubmitted}>—</span>
                        </td>
                      );
                    }
                    const won = group.id === winner;
                    const background = won ? 'bg-green-100' : entry.skipped ? 'bg-slate-100' : '';
                    return (
                      <td key={group.id} className={`border-2 border-slate-400 px-3 py-2 align-top ${background}`}>
                        <Cell entry={entry} labels={question.type === 'group' ? question.subQuestionLabels : null} won={won} />
                      </td>
                    );
                  })}
                  <td className="border-2 border-slate-400 px-3 py-2 align-top font-bold">
                    {winner === null ? '—' : (groupNames.get(winner) ?? winner)}
                    {winner === null && noWinnerNote !== null ? <span className="mt-1 block text-base font-normal text-slate-700">{noWinnerNote}</span> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** 一格：順位（與最終順位）、成功或跳過標示、說明、答案（題組依小題標籤分行）與送出時間。 */
function Cell({ entry, labels, won }: { entry: TeacherAnswerEntry; labels: (string | null)[] | null; won: boolean }) {
  const showFinal = entry.finalPosition !== null && entry.finalPosition !== entry.position;
  return (
    <div className="space-y-1">
      <p className="font-bold">
        {ANSWER_MATRIX_MESSAGES.position(entry.position)}
        {showFinal ? <span className="ml-2">{ANSWER_MATRIX_MESSAGES.finalPosition(entry.finalPosition!)}</span> : null}
        {won ? <span className="ml-2 rounded border-2 border-green-900 px-1 text-green-950">{ANSWER_MATRIX_MESSAGES.success}</span> : null}
        {entry.skipped ? <span className="ml-2 rounded border-2 border-slate-700 px-1 text-slate-900">{ANSWER_MATRIX_MESSAGES.skipped}</span> : null}
      </p>
      {entry.note === null ? null : <p className="text-base text-slate-800">{entry.note}</p>}
      {labels === null ? (
        <p className="break-words">{entry.answers[0]}</p>
      ) : (
        <ul>
          {entry.answers.map((answer, index) => (
            <li key={`${entry.seq}-${index}`} className="break-words">
              {subQuestionDisplayLabel(labels[index] ?? null, index)} {answer}
            </li>
          ))}
        </ul>
      )}
      <p className="text-base text-slate-700">{formatTaipeiSeconds(new Date(entry.submittedAt))}</p>
    </div>
  );
}
