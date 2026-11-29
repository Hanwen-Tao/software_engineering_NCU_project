import { z } from 'zod';

/**
 * API 錯誤代碼與錯誤格式（contracts/teacher-api.md、plan「全專案共用約定」第 1 點）。
 * 002 起新增的錯誤代碼也加在這裡，並在 `API_ERROR_STATUS` 指定 HTTP 狀態碼。
 */

export const API_ERROR_STATUS = {
  VALIDATION_ERROR: 400,
  INVALID_URL: 400,
  GOOGLE_DISABLED: 409,
  SPREADSHEET_NOT_ACCESSIBLE: 403,
  GOOGLE_TIMEOUT: 504,
  GOOGLE_UNAVAILABLE: 502,
  FILE_TOO_LARGE: 413,
  PREVIEW_NOT_FOUND: 404,
  PREVIEW_HAS_ERRORS: 409,
  SHEET_NOT_FOUND: 404,
  QUESTION_SET_NOT_FOUND: 404,
  NOT_FOUND: 404,
  INTERNAL_ERROR: 500,
  // 002（contracts/http-api.md「新增的錯誤代碼」）。NOT_TEACHER 與 PHASE_* 只出現在 Socket.IO 回覆，HTTP 狀態只用於分類。
  TEACHER_AUTH_REQUIRED: 401,
  PIN_INCORRECT: 401,
  NOT_TEACHER: 403,
  ACTIVITY_NOT_FOUND: 404,
  ACTIVITY_CODE_NOT_FOUND: 404,
  GROUP_NOT_FOUND: 404,
  INVALID_GROUP_COUNT: 422,
  INVALID_GROUP_NAME: 422,
  INVALID_ACTIVITY_NAME: 422,
  PHASE_ALREADY_CURRENT: 409,
  PHASE_SKIPPED: 409,
  PHASE_BACKWARD: 409,
  // 003（contracts/realtime.md「新增的錯誤代碼」）。全部只出現在 Socket.IO 回覆，HTTP 狀態只用於分類。
  NOT_STUDENT: 403,
  SUBMISSION_NOT_OPEN: 409,
  SUBMISSION_CLOSED: 409,
  QUESTION_NOT_IN_ROUND: 404,
  ALREADY_SUBMITTED: 409,
  ANSWER_COUNT_MISMATCH: 422,
  ANSWER_EMPTY: 422,
  GROUP_INCOMPLETE: 422,
  ANSWER_TOO_LONG: 422,
  ACTIVITY_ENDED: 409,
  // 005（contracts/realtime.md「新增的錯誤代碼」）。只出現在 Socket.IO 回覆，HTTP 狀態只用於分類。
  RANKING_RULE_LOCKED: 409,
  // 004（contracts/http-api.md「新增的錯誤代碼」）。
  ACTIVITY_NOT_ENDED: 409,
  EXPORT_NOT_GOOGLE: 409,
  EXPORT_MISMATCH: 409,
  EXPORT_PERMISSION_DENIED: 403,
  EXPORT_PLAN_NOT_FOUND: 404,
  EXPORT_WRITE_FAILED: 502,
  NOTHING_TO_RESTORE: 409,
  // 006（contracts/realtime.md）。只出現在 Socket.IO 回覆，HTTP 狀態只用於分類。
  TIME_UP: 409,
  TIME_LIMIT_INVALID: 422,
  TIMER_NOT_RUNNING: 409,
  TIMER_NOT_SET: 409,
  TIMER_EXTEND_TOO_LONG: 422,
  JUDGE_NOT_ENDED: 409,
  JUDGE_NOT_WINNER: 409,
  JUDGE_NOT_JUDGED: 409,
} as const;

export type ApiErrorCode = keyof typeof API_ERROR_STATUS;

const API_ERROR_CODES = Object.keys(API_ERROR_STATUS) as [ApiErrorCode, ...ApiErrorCode[]];
export const ApiErrorCodeSchema = z.enum(API_ERROR_CODES);

/** 錯誤回應：`message` 說明發生什麼事，`hint` 說明下一步（憲章原則八）。 */
export const ApiErrorBodySchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string().min(1),
    hint: z.string().optional(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBodySchema>;
