import { SetRankingRuleRequestSchema } from '@buzzer/shared';
import { ApiError } from '../http/api-error';
import type { ActivityHandlers } from '../realtime/activity-channel';
import { TEACHER_AUTH_MESSAGES } from '../teacher-auth/messages';
import { authRequiredError } from '../teacher-auth/teacher-auth-middleware';
import type { FairnessService } from './fairness-service';

export interface FairnessHandlerDeps {
  fairness: FairnessService;
}

/** 005 的即時事件（contracts/realtime.md「用戶端 → 伺服器」）：`teacher:set-ranking-rule`。 */
export function createFairnessHandlers(deps: FairnessHandlerDeps): ActivityHandlers {
  const { fairness } = deps;
  return {
    'teacher:set-ranking-rule': {
      schema: SetRankingRuleRequestSchema,
      handle: async (socket, { activityId, rule }) => {
        // 角色檢查同 002 的 teacher:change-phase 與 003 的 teacher:set-question-text。
        const role = socket.data.membership?.role;
        if (role === 'student' || role === 'screen') {
          throw new ApiError('NOT_TEACHER', TEACHER_AUTH_MESSAGES.notTeacher.message, { hint: TEACHER_AUTH_MESSAGES.notTeacher.hint });
        }
        const teacher = socket.data.teacher;
        if (teacher === null) throw authRequiredError();
        return { snapshot: await fairness.setRankingRule(activityId, rule, teacher) };
      },
    },
  };
}
