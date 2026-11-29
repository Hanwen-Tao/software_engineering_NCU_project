import { type GroupView, NO_SUBMISSION_TEXT, type PublicQuestionResult, type RoundQuestionView, subQuestionDisplayLabel } from '@buzzer/shared';

export interface PublicResultListProps {
  results: readonly PublicQuestionResult[];
  questions: readonly RoundQuestionView[];
  groups: readonly GroupView[];
  /** `screen`：大螢幕的深色背景與投影字級。 */
  variant: 'page' | 'screen';
  /** 學生頁：自己的組別加上「（本組）」。 */
  myGroupId?: string;
}

/**
 * 學生頁與大螢幕的結果（004 FR-002、FR-022、R8）：每題的成功組與答案（題組依小題標籤分行），其他組只有「第 n 位：組名」。
 * 資料由伺服器先去掉非成功組的答案（`PublicQuestionResult`），畫面沒有可以隱藏的答案。
 * 006：被老師判錯的組加上「判錯」標示。
 */
export function PublicResultList({ results, questions, groups, variant, myGroupId }: PublicResultListProps) {
  const names = new Map(groups.map((group) => [group.id, group.name]));
  const labelsOf = new Map(questions.map((question) => [question.number, question.type === 'group' ? question.subQuestionLabels : null]));
  const screen = variant === 'screen';
  const name = (groupId: string) => `${names.get(groupId) ?? groupId}${groupId === myGroupId ? '（本組）' : ''}`;
  const card = screen ? 'rounded-xl border-4 border-slate-300 bg-slate-900 p-6 text-3xl' : 'rounded-lg border-2 border-slate-400 p-4 text-lg';
  const winnerBox = screen ? 'rounded-lg border-4 border-green-300 bg-green-950 p-4' : 'rounded border-2 border-green-900 bg-green-50 p-3';
  const noneBox = screen ? 'rounded-lg border-4 border-slate-500 p-4 font-bold' : 'rounded border-2 border-slate-500 bg-slate-50 p-3 font-bold';
  // 006：被判錯的組只多一個標示，仍然沒有答案（FR-004）。
  const judgedTag = screen ? 'ml-3 rounded border-2 border-red-300 px-2 font-bold text-red-200' : 'ml-2 rounded border-2 border-red-800 bg-red-50 px-1 font-bold text-red-900';

  return (
    <ol className={screen ? 'grid gap-6 lg:grid-cols-2' : 'space-y-4'} aria-label="每題結果">
      {results.map((result) => {
        const labels = labelsOf.get(result.questionNumber) ?? null;
        const others = result.ranking.filter((entry) => entry.groupId !== result.winner?.groupId);
        return (
          <li key={result.questionNumber} className={`space-y-3 ${card}`} aria-label={`第 ${result.questionNumber} 題`}>
            <h3 className={screen ? 'text-4xl font-bold' : 'text-xl font-bold'}>第 {result.questionNumber} 題</h3>
            {result.winner === null ? (
              <p className={noneBox}>{result.ranking.length === 0 ? NO_SUBMISSION_TEXT : (result.noWinnerNote ?? NO_SUBMISSION_TEXT)}</p>
            ) : (
              <div className={winnerBox}>
                <p className="font-bold">成功組：{name(result.winner.groupId)}</p>
                {labels === null ? (
                  <p className="break-words">{result.winner.answers[0]}</p>
                ) : (
                  <ul>
                    {result.winner.answers.map((answer, index) => (
                      <li key={index} className="break-words">
                        <span className="mr-2 font-bold">{subQuestionDisplayLabel(labels[index] ?? null, index)}</span>
                        {answer}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {others.length === 0 ? null : (
              <ul aria-label={`第 ${result.questionNumber} 題的其他組`}>
                {others.map((entry) => (
                  <li key={entry.groupId}>
                    第 {entry.position} 位：{name(entry.groupId)}
                    {entry.judgedWrong === true ? <span className={judgedTag}>判錯</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
