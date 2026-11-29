import { z } from 'zod';
import { GroupIdSchema, TeacherBySchema } from './activity';
import { JudgeActionSchema } from './judging-timer';
import { ParticipantIdSchema } from './realtime';

/**
 * 003 的提交與事件紀錄（data-model「SubmissionEvent」「事件紀錄」、contracts/realtime.md）。
 * 事件紀錄的每一行都是一筆 `ActivityEvent`；006 會以新的 `kind` 加入判錯事件，與提交共用序號（D11）。
 */

/** 提交編號：分頁按「送出」時產生，網路重送時沿用（research R-05）。 */
export const SubmissionIdSchema = z.string().regex(/^[0-9a-f]{32}$/, '提交編號格式不正確');

/** 每個答案最多 1,000 個 UTF-16 字元：200 字上限的 5 倍，只用來擋住異常的大量資料（research R-02）。 */
export const RAW_ANSWER_MAX_UTF16 = 1000;
/** 題組最多的小題數；只用來擋住異常的資料。 */
export const MAX_ANSWERS_PER_SUBMISSION = 50;

const RawAnswerSchema = z.string().max(RAW_ANSWER_MAX_UTF16);

/** 一個小題的答案：送出時的原文與正規化後的值（FR-016、FR-023）。 */
export const SubmittedAnswerSchema = z.strictObject({ raw: RawAnswerSchema, normalized: z.string() });
export type SubmittedAnswer = z.infer<typeof SubmittedAnswerSchema>;

/** 拒收原因，判斷順序由上往下（research R-02、data-model「SubmissionOutcome」）。 */
export const RejectReasonSchema = z.enum([
  'SUBMISSION_NOT_OPEN',
  'SUBMISSION_CLOSED',
  /** 006：收到時間晚於或等於結束時間點（FR-014）。 */
  'TIME_UP',
  'QUESTION_NOT_IN_ROUND',
  'ALREADY_SUBMITTED',
  'ANSWER_COUNT_MISMATCH',
  'ANSWER_EMPTY',
  'GROUP_INCOMPLETE',
  'ANSWER_TOO_LONG',
]);
export type RejectReason = z.infer<typeof RejectReasonSchema>;

export const SubmissionOutcomeSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('accepted') }),
  z.strictObject({ kind: z.literal('rejected'), reason: RejectReasonSchema }),
]);
export type SubmissionOutcome = z.infer<typeof SubmissionOutcomeSchema>;

/** 某組對某題的一次送出（事件紀錄的一行）。被拒收的也有序號（FR-012、FR-016）。 */
export const SubmissionEventSchema = z.strictObject({
  kind: z.literal('submission'),
  /** 活動內的序號，從 1 開始、連續、不重複；先後只看它（FR-012）。 */
  seq: z.number().int().positive(),
  /** 伺服器收到時間，只用於顯示與匯出（research R-03）。 */
  receivedAt: z.iso.datetime(),
  submissionId: SubmissionIdSchema,
  /** 取自連線的加入資料，不由送出的內容指定。 */
  groupId: GroupIdSchema,
  /** 送出的頁面（002 的分頁代碼）。 */
  participantId: ParticipantIdSchema,
  questionNumber: z.number().int().positive(),
  answers: z.array(SubmittedAnswerSchema).min(1).max(MAX_ANSWERS_PER_SUBMISSION),
  outcome: SubmissionOutcomeSchema,
});
export type SubmissionEvent = z.infer<typeof SubmissionEventSchema>;

/** 判錯或取消判錯（006 data-model「JudgmentEvent」、FR-008）：與提交共用序號，只增不改。 */
export const JudgmentEventSchema = z.strictObject({
  kind: z.literal('judgment'),
  seq: z.number().int().positive(),
  /** 伺服器時間。 */
  at: z.iso.datetime(),
  questionNumber: z.number().int().positive(),
  groupId: GroupIdSchema,
  action: JudgeActionSchema,
  by: TeacherBySchema,
});
export type JudgmentEvent = z.infer<typeof JudgmentEventSchema>;

/** 事件紀錄的一行：提交（003）或判錯（006）。 */
export const ActivityEventSchema = z.discriminatedUnion('kind', [SubmissionEventSchema, JudgmentEventSchema]);
export type ActivityEvent = z.infer<typeof ActivityEventSchema>;

// ── 用戶端 → 伺服器的事件內容 ───────────────────────────────────────────

/** `student:submit`：組別與活動取自連線，內容裡沒有（contracts/realtime.md）。 */
export const SubmitAnswerRequestSchema = z.object({
  questionNumber: z.number().int().positive(),
  answers: z.array(RawAnswerSchema).min(1).max(MAX_ANSWERS_PER_SUBMISSION),
  submissionId: SubmissionIdSchema,
});
export type SubmitAnswerRequest = z.infer<typeof SubmitAnswerRequestSchema>;

/** `teacher:set-question-text`：老師的「顯示題目敘述」開關（FR-002、D8）。 */
export const SetQuestionTextRequestSchema = z.object({ activityId: z.string().min(1).max(64), show: z.boolean() });
export type SetQuestionTextRequest = z.infer<typeof SetQuestionTextRequestSchema>;
