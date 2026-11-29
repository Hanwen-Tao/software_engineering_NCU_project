import {
  type Activity,
  type ActivityEvent,
  type MyAnswer,
  type Question,
  type QuestionText,
  type SubmissionEvent,
  type TeacherQuestionAnswers,
  describeNoWinnerReason,
  describeRankingNote,
} from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { currentRound, roundQuestions } from '../activities/rounds';
import { rankingRuleFor } from './ranking';

/**
 * 作答狀態的檢視（003 research R-08，純函式）。
 *
 * 可見性規則：學生看得到的作答資料一律經過 `toMyAnswer` 產生，只有題號、正規化後的答案與伺服器收到的時間；
 * 序號、順位、成功與否、被拒收的提交與其他組的資料都不會出現在學生版（FR-020、R9）。
 * 老師的「題 × 組」矩陣由 `teacherAnswers` 產生，只放進老師版快照。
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

/**
 * 老師的「題 × 組」矩陣（FR-019）：依回合題目順序每題一筆，順位與成功組由活動選定的排名規則計算（R-06，不保存）。
 * 被拒收的提交不出現；還沒送出的組別不在 `entries` 中。005 起每一格另有最終順位、是否跳過與說明句子，
 * 每題另有沒有成功組的原因（005 FR-010、FR-011、FR-015）；句子依活動的組名產生（005 research R-05）。
 */
export function teacherAnswers(state: ActivityState): TeacherQuestionAnswers[] {
  const { activity, events } = state;
  const submissions = new Map(events.flatMap((event) => (event.kind === 'submission' ? [[event.seq, event] as const] : [])));
  const names = new Map(activity.groups.map((group) => [group.id, group.name]));
  const groupName = (groupId: string) => names.get(groupId);
  const rankings = rankingRuleFor(activity).rank({ events, questionNumbers: currentRound(activity).questionNumbers, groups: activity.groups });
  return rankings.map((ranking) => ({
    questionNumber: ranking.questionNumber,
    winnerGroupId: ranking.winner?.groupId ?? null,
    noWinnerNote: ranking.noWinnerReason === null ? null : describeNoWinnerReason(ranking.noWinnerReason, groupName),
    entries: ranking.entries.map((entry) => {
      const event = submissions.get(entry.seq);
      if (event === undefined) throw new Error(`找不到序號 ${entry.seq} 的提交`);
      return {
        groupId: entry.groupId,
        position: entry.position,
        finalPosition: entry.finalPosition,
        skipped: entry.note?.kind === 'skipped',
        note: entry.note === null ? null : describeRankingNote(entry.note, groupName),
        seq: entry.seq,
        answers: event.answers.map((answer) => answer.normalized),
        submittedAt: event.receivedAt,
        // 006：被判錯時才加上，沒有判錯時矩陣與 003～005 相同。
        ...(entry.judgedWrong === true ? { judgedWrong: true as const } : {}),
      };
    }),
  }));
}
