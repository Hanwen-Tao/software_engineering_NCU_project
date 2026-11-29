import { z } from 'zod';
import { ActivityCodeSchema, ActivitySummarySchema, PhaseSchema } from '../activity';
import { RankingRuleIdSchema } from '../fairness';
import { GroupViewSchema } from '../realtime';

/** 活動的 HTTP API（002 contracts/http-api.md）。 */

/**
 * 建立活動。`groups` 只限制為最多 50 個字串（避免過大的請求）；組數與組名的規則由活動服務檢查，
 * 才能回傳指出是哪一組的訊息（FR-006、FR-007）。`name` 省略時使用題目集名稱。
 * `rankingRule` 省略時為純速度（005 contracts/http-api.md），舊的呼叫端不用修改。
 */
export const CreateActivityRequestSchema = z.object({
  questionSetId: z.string().min(1).max(64),
  name: z.string().max(1000).optional(),
  groups: z.array(z.string().max(1000)).max(50),
  rankingRule: RankingRuleIdSchema.optional(),
});
export type CreateActivityRequest = z.infer<typeof CreateActivityRequestSchema>;

export const CreateActivityResponseSchema = z.object({ activity: ActivitySummarySchema });
export type CreateActivityResponse = z.infer<typeof CreateActivityResponseSchema>;

/** 活動清單，依建立時間由新到舊（FR-011）。 */
export const ActivityListResponseSchema = z.object({ activities: z.array(ActivitySummarySchema) });
export type ActivityListResponse = z.infer<typeof ActivityListResponseSchema>;

/** 學生以代碼查詢活動的公開資訊與組別清單（FR-012、FR-014）。 */
export const StudentActivityResponseSchema = z.strictObject({
  activityId: z.string().min(1),
  code: ActivityCodeSchema,
  name: z.string(),
  phase: PhaseSchema,
  groups: z.array(GroupViewSchema),
});
export type StudentActivityResponse = z.infer<typeof StudentActivityResponseSchema>;
