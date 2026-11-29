import { JudgeRequestSchema } from '@buzzer/shared';
import { ApiError } from '../http/api-error';
import type { ActivityHandlers } from '../realtime/activity-channel';
import { TEACHER_AUTH_MESSAGES } from '../teacher-auth/messages';
import { authRequiredError } from '../teacher-auth/teacher-auth-middleware';
import type { JudgingService } from './judging-service';

export interface JudgingHandlerDeps {
  judging: JudgingService;
}

/** 006 的即時事件 `teacher:judge`（contracts/realtime.md）；角色檢查同 002 的 `teacher:change-phase`。 */
export function createJudgingHandlers(deps: JudgingHandlerDeps): ActivityHandlers {
  const { judging } = deps;
  return {
    'teacher:judge': {
      schema: JudgeRequestSchema,
      handle: async (socket, request) => {
        const role = socket.data.membership?.role;
        if (role === 'student' || role === 'screen') {
          throw new ApiError('NOT_TEACHER', TEACHER_AUTH_MESSAGES.notTeacher.message, { hint: TEACHER_AUTH_MESSAGES.notTeacher.hint });
        }
        const teacher = socket.data.teacher;
        if (teacher === null) throw authRequiredError();
        return { snapshot: await judging.judge(request, teacher) };
      },
    },
  };
}
