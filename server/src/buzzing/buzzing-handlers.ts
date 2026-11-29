import { SetQuestionTextRequestSchema, SubmitAnswerRequestSchema } from '@buzzer/shared';
import { ApiError } from '../http/api-error';
import type { ActivityHandlers } from '../realtime/activity-channel';
import { TEACHER_AUTH_MESSAGES } from '../teacher-auth/messages';
import { authRequiredError } from '../teacher-auth/teacher-auth-middleware';
import type { BuzzingService } from './buzzing-service';
import { BUZZING_MESSAGES } from './messages';

export interface BuzzingHandlerDeps {
  buzzing: BuzzingService;
  clock: () => Date;
}

/** 003 的即時事件（contracts/realtime.md「用戶端 → 伺服器」）：`student:submit` 與 `teacher:set-question-text`。 */
export function createBuzzingHandlers(deps: BuzzingHandlerDeps): ActivityHandlers {
  const { buzzing, clock } = deps;
  return {
    'student:submit': {
      schema: SubmitAnswerRequestSchema,
      handle: (socket, request) => {
        // 只有以學生身分加入某一組的連線可以送出；這種送出不屬於任何一組，不寫進事件紀錄（research R-02 第 2 步）。
        const membership = socket.data.membership;
        if (membership?.role !== 'student') {
          throw new ApiError('NOT_STUDENT', BUZZING_MESSAGES.notStudent.message, { hint: BUZZING_MESSAGES.notStudent.hint });
        }
        // 收到時間在進入佇列前取得；不經過 await 直接呼叫，進入佇列的順序就是收到的順序（research R-03）。
        const receivedAt = clock();
        return buzzing.submit(membership, request, receivedAt).then((answer) => ({ answer }));
      },
    },
    'teacher:set-question-text': {
      schema: SetQuestionTextRequestSchema,
      handle: async (socket, { activityId, show }) => {
        // 角色檢查同 002 的 teacher:change-phase。
        const role = socket.data.membership?.role;
        if (role === 'student' || role === 'screen') {
          throw new ApiError('NOT_TEACHER', TEACHER_AUTH_MESSAGES.notTeacher.message, { hint: TEACHER_AUTH_MESSAGES.notTeacher.hint });
        }
        const teacher = socket.data.teacher;
        if (teacher === null) throw authRequiredError();
        return { snapshot: await buzzing.setQuestionText(activityId, show, teacher) };
      },
    },
  };
}
