import {
  type Activity,
  type ActivityEvent,
  ANSWER_MAX_LENGTH,
  type MyAnswer,
  type RejectReason,
  type SubmissionOutcome,
  type SubmittedAnswer,
  checkAnswers,
  normalizeAnswer,
  subQuestionDisplayLabel,
} from '@buzzer/shared';
import { roundQuestion, subQuestionLabels } from '../activities/rounds';
import { acceptedSubmission, toMyAnswer } from './answer-views';

/**
 * 判斷一筆提交的結果（003 research R-02 第 3 步，純函式）：不讀時間、不讀檔、不修改輸入。
 * 判斷順序：階段 → 題號在本回合 → 本組已送出 → 答案數量 → 空白 → 字數，第一個不符合的就是拒收原因。
 * 答案的檢查使用 `shared` 的 `checkAnswers`，和畫面的提示是同一份規則（R-07）。
 */

export interface SubmissionInput {
  activity: Activity;
  events: readonly ActivityEvent[];
  /** 取自連線的加入資料。 */
  groupId: string;
  questionNumber: number;
  /** 送出時的原文，依小題順序。 */
  answers: readonly string[];
  /** 伺服器收到的時間（006 FR-014）；沒有帶時不檢查時限（003 的單元測試）。 */
  receivedAt?: Date;
}

/** 拒收的原因與回覆的 `details`（contracts/realtime.md `student:submit` 的失敗表）。 */
export type Rejection =
  | { reason: 'SUBMISSION_NOT_OPEN' | 'SUBMISSION_CLOSED' | 'TIME_UP' | 'ANSWER_EMPTY'; details: null }
  | { reason: 'QUESTION_NOT_IN_ROUND'; details: { questionNumber: number } }
  | { reason: 'ALREADY_SUBMITTED'; details: { answer: MyAnswer } }
  | { reason: 'ANSWER_COUNT_MISMATCH'; details: { expected: number; actual: number } }
  | { reason: 'GROUP_INCOMPLETE'; details: { missing: string[] } }
  | { reason: 'ANSWER_TOO_LONG'; details: { max: number; tooLong: { label: string | null; length: number }[] } };

export interface SubmissionDecision {
  /** 寫進事件紀錄的結果。 */
  outcome: SubmissionOutcome;
  /** 原文與正規化後的答案（FR-016、FR-023），不論接受或拒收都保存。 */
  answers: SubmittedAnswer[];
  /** 拒收時的原因與 `details`；接受時為 `null`。 */
  rejection: Rejection | null;
}

export function decideSubmission(input: SubmissionInput): SubmissionDecision {
  const answers = input.answers.map((raw) => ({ raw, normalized: normalizeAnswer(raw) }));
  const reason = rejectReason(input);
  if (reason === null) return { outcome: { kind: 'accepted' }, answers, rejection: null };
  return { outcome: { kind: 'rejected', reason }, answers, rejection: describeRejection(reason, input) };
}

function rejectReason({ activity, events, groupId, questionNumber, answers, receivedAt }: SubmissionInput): RejectReason | null {
  if (activity.phase === 'preparing') return 'SUBMISSION_NOT_OPEN';
  if (activity.phase === 'ended') return 'SUBMISSION_CLOSED';
  // 006：自動結束的切換還沒處理時，晚於或等於結束時間點收到的提交也拒收（FR-014、research R-07）。
  if (activity.timer !== undefined && receivedAt !== undefined && receivedAt.getTime() >= Date.parse(activity.timer.endsAt)) return 'TIME_UP';
  const question = roundQuestion(activity, questionNumber);
  if (question === null) return 'QUESTION_NOT_IN_ROUND';
  if (acceptedSubmission(events, groupId, questionNumber) !== null) return 'ALREADY_SUBMITTED';
  const [problem] = checkAnswers(subQuestionLabels(question), answers).problems;
  if (problem === undefined) return null;
  switch (problem.kind) {
    case 'count-mismatch':
      return 'ANSWER_COUNT_MISMATCH';
    case 'empty':
      return question.type === 'single' ? 'ANSWER_EMPTY' : 'GROUP_INCOMPLETE';
    case 'too-long':
      return 'ANSWER_TOO_LONG';
  }
}

/**
 * 某個拒收原因的 `details`。網路重送時也用它重現第一次的回覆（research R-05）：
 * 題目與小題不會改變，本組被接受的提交也只會有一筆，所以重算的結果和第一次相同。
 */
export function describeRejection(reason: RejectReason, input: SubmissionInput): Rejection {
  const { activity, events, groupId, questionNumber, answers } = input;
  switch (reason) {
    case 'SUBMISSION_NOT_OPEN':
    case 'SUBMISSION_CLOSED':
    case 'TIME_UP':
    case 'ANSWER_EMPTY':
      return { reason, details: null };
    case 'QUESTION_NOT_IN_ROUND':
      return { reason, details: { questionNumber } };
    case 'ALREADY_SUBMITTED': {
      // 只回覆本組被接受的答案，而且經過 toMyAnswer：不帶序號與順位（FR-020）。
      const accepted = acceptedSubmission(events, groupId, questionNumber);
      if (accepted === null) throw new Error(`第 ${questionNumber} 題沒有 ${groupId} 被接受的提交`);
      return { reason, details: { answer: toMyAnswer(accepted) } };
    }
    case 'ANSWER_COUNT_MISMATCH':
    case 'GROUP_INCOMPLETE':
    case 'ANSWER_TOO_LONG': {
      const question = roundQuestion(activity, questionNumber);
      if (question === null) throw new Error(`第 ${questionNumber} 題不在本回合`);
      const { problems } = checkAnswers(subQuestionLabels(question), answers);
      if (reason === 'ANSWER_COUNT_MISMATCH') return { reason, details: { expected: question.subQuestions.length, actual: answers.length } };
      if (reason === 'GROUP_INCOMPLETE') {
        const missing = problems.flatMap((problem) => (problem.kind === 'empty' ? [subQuestionDisplayLabel(problem.label, problem.index)] : []));
        return { reason, details: { missing } };
      }
      // 單題沒有小題標籤，訊息寫「答案目前 n 字」；題組寫小題標籤（沒有標籤時「第 n 小題」）。
      const tooLong = problems.flatMap((problem) =>
        problem.kind === 'too-long'
          ? [{ label: question.type === 'single' ? null : subQuestionDisplayLabel(problem.label, problem.index), length: problem.length }]
          : [],
      );
      return { reason, details: { max: ANSWER_MAX_LENGTH, tooLong } };
    }
  }
}
