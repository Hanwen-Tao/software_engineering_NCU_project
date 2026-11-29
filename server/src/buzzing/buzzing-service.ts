import { type Activity, type MyAnswer, type SubmissionEvent, type SubmitAnswerRequest, type TeacherSnapshot, currentShowQuestionText } from '@buzzer/shared';
import type { ActivityService, ActivityState, Decision } from '../activities/activity-service';
import { toTeacherSnapshot } from '../activities/snapshots';
import { ApiError } from '../http/api-error';
import type { Logger } from '../logger';
import type { PresenceTracker } from '../realtime/presence';
import type { TeacherSession } from '../teacher-auth/teacher-auth';
import { toMyAnswer } from './answer-views';
import { BUZZING_MESSAGES } from './messages';
import { type Rejection, decideSubmission, describeRejection } from './submission-rules';

export interface BuzzingServiceDeps {
  activities: ActivityService;
  presence: PresenceTracker;
  clock: () => Date;
  logger: Logger;
}

/** 送出答案的連線：以學生身分加入的活動、組別與分頁代碼（取自連線，不由送出的內容指定）。 */
export interface StudentMember {
  activityId: string;
  groupId: string;
  participantId: string;
}

type SubmitResult = { kind: 'accepted'; answer: MyAnswer; seq: number } | { kind: 'rejected'; rejection: Rejection; seq: number };

/**
 * 作答與題目敘述開關的流程（003 research R-01～R-05、R-09）。保存、記憶體與廣播交給 `ActivityService.transact`，
 * 這裡只決定要寫什麼、送給誰。
 */
export class BuzzingService {
  readonly #deps: BuzzingServiceDeps;

  constructor(deps: BuzzingServiceDeps) {
    this.#deps = deps;
  }

  /**
   * 處理一筆提交（R-02）：重送辨識 → 給序號 → 判斷結果 → 附加事件 → 被接受才廣播給老師與本組。
   * `receivedAt` 由呼叫端在收到事件時取得；這個方法在第一個 `await` 之前就呼叫 `transact`，
   * 所以進入佇列的順序就是伺服器收到的順序（R-03）。被拒收時丟出 `ApiError`。
   */
  async submit(member: StudentMember, request: SubmitAnswerRequest, receivedAt: Date): Promise<MyAnswer> {
    const { result, state } = await this.#deps.activities.transact(member.activityId, (current) => this.#decideSubmit(current, member, request, receivedAt));
    // log 只記錄活動、組別、題號、序號與結果，不記錄答案內容（憲章原則五）。
    this.#deps.logger.info(
      {
        activityId: member.activityId,
        groupId: member.groupId,
        questionNumber: request.questionNumber,
        seq: result.seq,
        outcome: result.kind === 'accepted' ? 'accepted' : result.rejection.reason,
        events: state.events.length,
      },
      '已處理提交',
    );
    if (result.kind === 'accepted') return result.answer;
    throw rejectionError(result.rejection);
  }

  #decideSubmit(state: ActivityState, member: StudentMember, request: SubmitAnswerRequest, receivedAt: Date): Decision<SubmitResult> {
    const previous = state.events.find((event): event is SubmissionEvent => event.kind === 'submission' && event.submissionId === request.submissionId);
    if (previous !== undefined) return { change: null, result: replay(state, previous, member) };

    const seq = (state.events.at(-1)?.seq ?? 0) + 1;
    const decision = decideSubmission({
      activity: state.activity,
      events: state.events,
      groupId: member.groupId,
      questionNumber: request.questionNumber,
      answers: request.answers,
      receivedAt,
    });
    const event: SubmissionEvent = {
      kind: 'submission',
      seq,
      receivedAt: receivedAt.toISOString(),
      submissionId: request.submissionId,
      groupId: member.groupId,
      participantId: member.participantId,
      questionNumber: request.questionNumber,
      answers: decision.answers,
      outcome: decision.outcome,
    };
    if (decision.rejection !== null) {
      // 被拒收的也寫進事件紀錄（FR-016），但沒有人的畫面改變，所以不廣播。
      return { change: { event, broadcast: null }, result: { kind: 'rejected', rejection: decision.rejection, seq } };
    }
    return { change: { event, broadcast: { teacherAndGroup: member.groupId } }, result: { kind: 'accepted', answer: toMyAnswer(event), seq } };
  }

  /**
   * 學生頁的「顯示題目敘述」開關（FR-002、R-09）：已結束時不能切換；與目前相同時不寫紀錄、不廣播，
   * 回覆目前的老師版快照；否則加入切換紀錄並廣播給所有人。
   */
  async setQuestionText(activityId: string, show: boolean, teacher: TeacherSession): Promise<TeacherSnapshot> {
    const outcome = await this.#deps.activities.transact(activityId, ({ activity }): Decision<null> => {
      if (activity.phase === 'ended') throw new ApiError('ACTIVITY_ENDED', BUZZING_MESSAGES.activityEnded.message);
      if (currentShowQuestionText(activity) === show) return { change: null, result: null };
      const next: Activity = {
        ...activity,
        revision: activity.revision + 1,
        questionTextToggles: [
          ...activity.questionTextToggles,
          { show, at: this.#deps.clock().toISOString(), by: { kind: 'teacher', teacherSessionId: teacher.sessionId } },
        ],
      };
      return { change: { activity: next, broadcast: 'everyone' }, result: null };
    });
    if (outcome.broadcast !== null) {
      this.#deps.logger.info({ activityId, show, revision: outcome.state.activity.revision }, '題目敘述的顯示已切換');
      return outcome.broadcast.teacher;
    }
    return toTeacherSnapshot(outcome.state, this.#deps.presence.countsFor(outcome.state.activity), this.#deps.clock());
  }
}

/**
 * 網路重送（R-05、FR-010）：回覆與第一次相同的結果，不給新序號、不寫紀錄、不廣播。
 * 提交編號是分頁產生的 16 個隨機位元組，正常情況不會和別組的重複；萬一重複，不回覆別組的答案（R9）。
 */
function replay(state: ActivityState, previous: SubmissionEvent, member: StudentMember): SubmitResult {
  if (previous.groupId !== member.groupId) {
    const text = BUZZING_MESSAGES.submissionIdConflict;
    throw new ApiError('VALIDATION_ERROR', text.message, { hint: text.hint });
  }
  if (previous.outcome.kind === 'accepted') return { kind: 'accepted', answer: toMyAnswer(previous), seq: previous.seq };
  const rejection = describeRejection(previous.outcome.reason, {
    activity: state.activity,
    events: state.events,
    groupId: previous.groupId,
    questionNumber: previous.questionNumber,
    answers: previous.answers.map((answer) => answer.raw),
  });
  return { kind: 'rejected', rejection, seq: previous.seq };
}

/** 拒收的回覆：錯誤代碼、繁體中文訊息、下一步與 `details`（contracts/realtime.md、憲章原則八）。 */
export function rejectionError(rejection: Rejection): ApiError {
  const text = rejectionText(rejection);
  return new ApiError(rejection.reason, text.message, {
    hint: text.hint,
    ...(rejection.details === null ? {} : { details: rejection.details }),
  });
}

function rejectionText(rejection: Rejection): { message: string; hint: string } {
  switch (rejection.reason) {
    case 'SUBMISSION_NOT_OPEN':
      return BUZZING_MESSAGES.submissionNotOpen;
    case 'SUBMISSION_CLOSED':
      return BUZZING_MESSAGES.submissionClosed;
    case 'TIME_UP':
      return BUZZING_MESSAGES.timeUp;
    case 'QUESTION_NOT_IN_ROUND':
      return BUZZING_MESSAGES.questionNotInRound;
    case 'ALREADY_SUBMITTED':
      return BUZZING_MESSAGES.alreadySubmitted;
    case 'ANSWER_COUNT_MISMATCH':
      return BUZZING_MESSAGES.answerCountMismatch;
    case 'ANSWER_EMPTY':
      return BUZZING_MESSAGES.answerEmpty;
    case 'GROUP_INCOMPLETE':
      return BUZZING_MESSAGES.groupIncomplete(rejection.details.missing);
    case 'ANSWER_TOO_LONG':
      return BUZZING_MESSAGES.answerTooLong(rejection.details.tooLong);
  }
}
