import { type JudgeRequest, type JudgmentEvent, type TeacherSnapshot, activeJudgments, judgmentKey } from '@buzzer/shared';
import type { ActivityService, Decision } from '../activities/activity-service';
import { currentRound } from '../activities/rounds';
import { ApiError } from '../http/api-error';
import type { Logger } from '../logger';
import { questionResults } from '../results/activity-results';
import type { TeacherSession } from '../teacher-auth/teacher-auth';
import { JUDGING_MESSAGES } from './messages';

export interface JudgingServiceDeps {
  activities: ActivityService;
  clock: () => Date;
  logger: Logger;
}

/**
 * 判錯與取消判錯（006 research R-03、contracts/realtime.md `teacher:judge`）。
 * 檢查與附加都在 `ActivityService.transact` 的依序佇列內：兩個老師分頁同時判錯同一組時，
 * 第二個看到的已經是判錯後的結果而被拒絕（FR-009）。結果不保存，判錯只是事件紀錄多一筆（R-01）。
 */
export class JudgingService {
  readonly #deps: JudgingServiceDeps;

  constructor(deps: JudgingServiceDeps) {
    this.#deps = deps;
  }

  async judge(request: JudgeRequest, teacher: TeacherSession): Promise<TeacherSnapshot> {
    const { activityId, questionNumber, groupId, action } = request;
    const outcome = await this.#deps.activities.transact(activityId, (state): Decision<null> => {
      const { activity, events } = state;
      if (activity.phase !== 'ended') {
        const text = JUDGING_MESSAGES.notEnded;
        throw new ApiError('JUDGE_NOT_ENDED', text.message, { hint: text.hint });
      }
      if (!currentRound(activity).questionNumbers.includes(questionNumber)) {
        const text = JUDGING_MESSAGES.questionNotInRound;
        throw new ApiError('QUESTION_NOT_IN_ROUND', text.message, { hint: text.hint, details: { questionNumber } });
      }
      const groupName = activity.groups.find((group) => group.id === groupId)?.name ?? groupId;
      if (action === 'mark-wrong') {
        // 只能判錯「目前的」成功組：已被判錯的組不是成功組，所以重複判錯也在這裡被拒絕。
        const winner = questionResults(state).find((result) => result.question.number === questionNumber)?.winner ?? null;
        if (winner?.groupId !== groupId) {
          const text = JUDGING_MESSAGES.notWinner(questionNumber, groupName);
          throw new ApiError('JUDGE_NOT_WINNER', text.message, { hint: text.hint });
        }
      } else if (!activeJudgments(events).has(judgmentKey(questionNumber, groupId))) {
        const text = JUDGING_MESSAGES.notJudged(questionNumber, groupName);
        throw new ApiError('JUDGE_NOT_JUDGED', text.message, { hint: text.hint });
      }
      const event: JudgmentEvent = {
        kind: 'judgment',
        seq: (events.at(-1)?.seq ?? 0) + 1,
        at: this.#deps.clock().toISOString(),
        questionNumber,
        groupId,
        action,
        by: { kind: 'teacher', teacherSessionId: teacher.sessionId },
      };
      // 結果對所有人都改變（學生頁與大螢幕顯示結果）。
      return { change: { event, broadcast: 'everyone' }, result: null };
    });
    // log 只記錄活動、題號、組別代碼與動作，不記錄答案（原則五）。
    this.#deps.logger.info({ activityId, questionNumber, groupId, action }, action === 'mark-wrong' ? '老師判錯' : '老師取消判錯');
    if (outcome.broadcast === null) throw new Error('判錯必須廣播');
    return outcome.broadcast.teacher;
  }
}
