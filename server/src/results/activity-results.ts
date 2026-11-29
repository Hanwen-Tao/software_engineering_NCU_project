import {
  type Activity,
  type PublicQuestionResult,
  type Question,
  type SubmissionEvent,
  type SubmittedCount,
  describeNoWinnerReason,
  describeRankingNote,
} from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { currentRound, roundQuestions } from '../activities/rounds';
import { rankingRuleFor } from '../buzzing/ranking';

/**
 * 004 的活動結果（research R-01、R-02，純函式）。結果不保存（FR-003）：每次需要時以活動選定的排名規則根據事件紀錄重算，
 * 所以結果頁、學生與大螢幕、CSV、寫回計畫看到的成功組一定相同。
 *
 * 可見性規則：學生頁與大螢幕的結果只經過 `publicResults` 產生，非成功組只有組別代碼與原始順位、沒有答案（R8、FR-002、FR-022）；
 * 結束前是 `null`，不透露順位與成敗（R9）。
 */

/** 某題某組被接受的提交與排名結果，附上提交內容與說明句子（CSV、寫回計畫使用）。 */
export interface ResultEntry {
  groupId: string;
  groupName: string;
  position: number;
  finalPosition: number | null;
  success: boolean;
  /** 005 的說明句子；沒有時為 `null`。 */
  note: string | null;
  /** 正規化後的答案，依小題順序。 */
  answers: string[];
  submittedAt: string;
  /** 006：老師判錯時才有。 */
  judgedWrong?: true;
}

export interface QuestionResult {
  question: Question;
  /** 依原始順位。 */
  entries: ResultEntry[];
  winner: ResultEntry | null;
  /** 有提交但沒有成功組時的原因（005 的句子）；其他情況為 `null`。 */
  noWinnerNote: string | null;
}

/** 依回合題目順序每題一筆（不論活動是否已結束；呼叫端自己決定何時可以公開）。 */
export function questionResults(state: ActivityState): QuestionResult[] {
  const { activity, events } = state;
  const submissions = new Map(events.flatMap((event) => (event.kind === 'submission' ? [[event.seq, event] as const] : [])));
  const names = new Map(activity.groups.map((group) => [group.id, group.name]));
  const groupName = (groupId: string) => names.get(groupId);
  const questions = new Map(roundQuestions(activity).map((question) => [question.number, question]));
  const rankings = rankingRuleFor(activity).rank({ events, questionNumbers: currentRound(activity).questionNumbers, groups: activity.groups });

  return rankings.map((ranking) => {
    const question = questions.get(ranking.questionNumber);
    if (question === undefined) throw new Error(`活動 ${activity.id} 沒有第 ${ranking.questionNumber} 題`);
    const entries = ranking.entries.map((entry): ResultEntry => {
      const event: SubmissionEvent | undefined = submissions.get(entry.seq);
      if (event === undefined) throw new Error(`找不到序號 ${entry.seq} 的提交`);
      return {
        groupId: entry.groupId,
        groupName: names.get(entry.groupId) ?? entry.groupId,
        position: entry.position,
        finalPosition: entry.finalPosition,
        success: entry.success,
        note: entry.note === null ? null : describeRankingNote(entry.note, groupName),
        answers: event.answers.map((answer) => answer.normalized),
        submittedAt: event.receivedAt,
        ...(entry.judgedWrong === true ? { judgedWrong: true as const } : {}),
      };
    });
    return {
      question,
      entries,
      winner: entries.find((entry) => entry.success) ?? null,
      noWinnerNote: ranking.noWinnerReason === null ? null : describeNoWinnerReason(ranking.noWinnerReason, groupName),
    };
  });
}

/** 學生頁與大螢幕的結果：只有「已結束」時是陣列，非成功組沒有答案（FR-002、FR-022）。 */
export function publicResults(state: ActivityState): PublicQuestionResult[] | null {
  if (state.activity.phase !== 'ended') return null;
  return questionResults(state).map((result) => ({
    questionNumber: result.question.number,
    winner: result.winner === null ? null : { groupId: result.winner.groupId, answers: result.winner.answers },
    // 006：被判錯的組只多一個標示，仍然沒有答案（FR-004、004 FR-002）。
    ranking: result.entries.map((entry) => ({ groupId: entry.groupId, position: entry.position, ...(entry.judgedWrong === true ? { judgedWrong: true as const } : {}) })),
    noWinnerNote: result.noWinnerNote,
  }));
}

/** 每題被接受的提交數，依回合題目順序（E4-3、FR-021）；不含組名、答案與順位。 */
export function submittedCounts(state: ActivityState): SubmittedCount[] {
  const counts = new Map<number, number>();
  for (const event of state.events) {
    if (event.kind === 'submission' && event.outcome.kind === 'accepted') counts.set(event.questionNumber, (counts.get(event.questionNumber) ?? 0) + 1);
  }
  return currentRound(state.activity).questionNumbers.map((questionNumber) => ({ questionNumber, count: counts.get(questionNumber) ?? 0 }));
}

/** 被接受的提交總數（大螢幕版本號使用，research R-03）。 */
export function acceptedSubmissionCount(state: ActivityState): number {
  return state.events.filter((event) => event.kind === 'submission' && event.outcome.kind === 'accepted').length;
}

/** 題目集是否來自 Google 試算表（FR-004）。 */
export function isGoogleQuestionSet(activity: Activity): boolean {
  return activity.questionSet.source.kind === 'google';
}
