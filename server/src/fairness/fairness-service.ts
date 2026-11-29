import type { Activity, RankingRuleId, TeacherSnapshot } from '@buzzer/shared';
import type { ActivityService, Decision } from '../activities/activity-service';
import { toTeacherSnapshot } from '../activities/snapshots';
import { ApiError } from '../http/api-error';
import type { Logger } from '../logger';
import type { PresenceTracker } from '../realtime/presence';
import type { TeacherSession } from '../teacher-auth/teacher-auth';
import { FAIRNESS_MESSAGES } from './messages';

export interface FairnessServiceDeps {
  activities: ActivityService;
  presence: PresenceTracker;
  clock: () => Date;
  logger: Logger;
}

/**
 * 排名規則的更改（005 research R-02、contracts/realtime.md `teacher:set-ranking-rule`）。
 * 保存、記憶體與廣播交給 `ActivityService.transact`，所以和「開始」在同一個依序佇列內處理：
 * 先處理「開始」，更改就被拒絕；先處理更改，活動就以新規則開始。
 */
export class FairnessService {
  readonly #deps: FairnessServiceDeps;

  constructor(deps: FairnessServiceDeps) {
    this.#deps = deps;
  }

  /**
   * 只在「準備中」可以更改（FR-002）；與目前相同時不寫紀錄、不廣播，回覆目前的老師版快照；
   * 否則加入一筆更改紀錄並廣播給所有人（學生與大螢幕也顯示規則，FR-003）。
   */
  async setRankingRule(activityId: string, rule: RankingRuleId, teacher: TeacherSession): Promise<TeacherSnapshot> {
    const outcome = await this.#deps.activities.transact(activityId, ({ activity }): Decision<RankingRuleId> => {
      if (activity.phase !== 'preparing') {
        const text = FAIRNESS_MESSAGES.rankingRuleLocked;
        throw new ApiError('RANKING_RULE_LOCKED', text.message, { hint: text.hint });
      }
      if (activity.rankingRule === rule) return { change: null, result: activity.rankingRule };
      const next: Activity = {
        ...activity,
        revision: activity.revision + 1,
        rankingRule: rule,
        rankingRuleChanges: [
          ...activity.rankingRuleChanges,
          { from: activity.rankingRule, to: rule, at: this.#deps.clock().toISOString(), by: { kind: 'teacher', teacherSessionId: teacher.sessionId } },
        ],
      };
      return { change: { activity: next, broadcast: 'everyone' }, result: activity.rankingRule };
    });
    if (outcome.broadcast !== null) {
      // log 只記錄活動、規則代碼與 revision。
      this.#deps.logger.info({ activityId, from: outcome.result, to: rule, revision: outcome.state.activity.revision }, '排名規則已更改');
      return outcome.broadcast.teacher;
    }
    return toTeacherSnapshot(outcome.state, this.#deps.presence.countsFor(outcome.state.activity), this.#deps.clock());
  }
}
