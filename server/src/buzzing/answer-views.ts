import type { Activity, ActivityEvent, MyAnswer, Question, QuestionText, SubmissionEvent } from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { roundQuestions } from '../activities/rounds';

/**
 * 作答狀態的檢視（003 research R-08，純函式）。
 *
 * 可見性規則：學生看得到的作答資料一律經過 `toMyAnswer` 產生，只有題號、正規化後的答案與伺服器收到的時間；
 * 序號、順位、成功與否、被拒收的提交與其他組的資料都不會出現在學生版（FR-020、R9）。
 * 老師的「題 × 組」矩陣在 US3 加入。
 */

/** 某組某題被接受的提交；最多一筆（FR-008），沒有時為 `null`。 */
export function acceptedSubmission(events: readonly ActivityEvent[], groupId: string, questionNumber: number): SubmissionEvent | null {
  return (
    events.find(
      (event): event is SubmissionEvent =>
        event.kind === 'submission' && event.outcome.kind === 'accepted' && event.groupId === groupId && event.questionNumber === questionNumber,
    ) ?? null
  );
}

/** 學生看得到的本組作答狀態：不帶序號與順位（FR-020）。 */
export function toMyAnswer(event: SubmissionEvent): MyAnswer {
  return { questionNumber: event.questionNumber, answers: event.answers.map((answer) => answer.normalized), submittedAt: event.receivedAt };
}

/** 本組被接受的提交，依回合題目順序。 */
export function myAnswers(state: ActivityState, groupId: string): MyAnswer[] {
  return roundQuestions(state.activity).flatMap((question) => {
    const accepted = acceptedSubmission(state.events, groupId, question.number);
    return accepted === null ? [] : [toMyAnswer(accepted)];
  });
}

/** 001 的題目敘述是字串，沒有擷取到時為空字串；畫面與快照以 `null` 表示（003 data-model「QuestionText」）。 */
export function questionDescription(question: Question): string | null {
  return question.description === '' ? null : question.description;
}

/** 每題的題目敘述與各小題的敘述，依回合題目順序（「顯示題目敘述」開啟時送給學生，FR-002）。 */
export function questionTexts(activity: Activity): QuestionText[] {
  return roundQuestions(activity).map((question) => ({
    number: question.number,
    description: questionDescription(question),
    subQuestions: question.subQuestions.map((sub) => (sub.description === '' ? null : sub.description)),
  }));
}
