import { NO_SUBMISSION_TEXT, type TeacherSnapshot, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';
import { summarize } from '../../format';
import { RESULTS_PANEL_MESSAGES } from './messages';

/**
 * 老師的結果區（004 FR-001、research R-11）：活動「已結束」後每題一張卡片，顯示成功組與答案、所有送出組別的順位、
 * 答案與送出時間。資料是老師快照的「題 × 組」矩陣（由伺服器的排名規則計算，FR-003），不另外請求。
 * 題組的答案依小題標籤分行；沒有組別送出的題目標示「沒有組別送出」，有提交但沒有成功組時顯示 005 的原因。
 */
export function ResultsPanel({ snapshot }: { snapshot: TeacherSnapshot }) {
  const rows = new Map(snapshot.answers.map((row) => [row.questionNumber, row]));
  const names = new Map(snapshot.groups.map((group) => [group.id, group.name]));
  const name = (groupId: string) => names.get(groupId) ?? groupId;

  return (
    <section className="space-y-4" aria-labelledby="results-title">
      <h2 id="results-title" className="text-2xl font-bold">
        {RESULTS_PANEL_MESSAGES.title}
      </h2>
      <p className="text-slate-700">{RESULTS_PANEL_MESSAGES.note}</p>
      <ol className="grid gap-4 lg:grid-cols-2" aria-label={RESULTS_PANEL_MESSAGES.title}>
        {snapshot.round.questions.map((question) => {
          const row = rows.get(question.number);
          const entries = row?.entries ?? [];
          const winner = entries.find((entry) => entry.groupId === row?.winnerGroupId) ?? null;
          const labels = question.type === 'group' ? question.subQuestionLabels : null;
          const answerLines = (answers: string[]) =>
            labels === null ? (
              <p className="break-words">{answers[0]}</p>
            ) : (
              <ul>
                {answers.map((answer, index) => (
                  <li key={index} className="break-words">
                    <span className="mr-2 font-bold">{subQuestionDisplayLabel(labels[index] ?? null, index)}</span>
                    {answer}
                  </li>
                ))}
              </ul>
            );
          return (
            <li key={question.number} className="space-y-3 rounded-lg border-2 border-slate-400 p-4 text-lg" aria-label={`第 ${question.number} 題`}>
              <h3 className="text-xl font-bold">
                第 {question.number} 題
                {question.description === null ? null : <span className="ml-2 text-base font-normal text-slate-700">{summarize(question.description, 40)}</span>}
              </h3>
              {winner !== null ? (
                <div className="rounded border-2 border-green-900 bg-green-50 p-3">
                  <p className="font-bold">
                    {RESULTS_PANEL_MESSAGES.winner}：{name(winner.groupId)}
                  </p>
                  {answerLines(winner.answers)}
                </div>
              ) : (
                <p className="rounded border-2 border-slate-500 bg-slate-50 p-3 font-bold">{entries.length === 0 ? NO_SUBMISSION_TEXT : (row?.noWinnerNote ?? NO_SUBMISSION_TEXT)}</p>
              )}
              {entries.length === 0 ? null : (
                <div>
                  <p className="font-bold">{RESULTS_PANEL_MESSAGES.ranking}</p>
                  <ol className="space-y-2">
                    {entries.map((entry) => (
                      <li key={entry.seq} className="rounded border border-slate-300 px-3 py-2">
                        <p>
                          <span className="font-bold">
                            {RESULTS_PANEL_MESSAGES.position(entry.position)}：{name(entry.groupId)}
                          </span>
                          {entry.finalPosition !== null && entry.finalPosition !== entry.position ? (
                            <span className="ml-2">{RESULTS_PANEL_MESSAGES.finalPosition(entry.finalPosition)}</span>
                          ) : null}
                          {entry.groupId === winner?.groupId ? <span className="ml-2 rounded border-2 border-green-900 px-1">{RESULTS_PANEL_MESSAGES.success}</span> : null}
                          <span className="ml-3 text-base text-slate-700">{formatTaipeiSeconds(new Date(entry.submittedAt))}</span>
                        </p>
                        {entry.note === null ? null : <p className="text-base text-slate-800">{entry.note}</p>}
                        {answerLines(entry.answers)}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
