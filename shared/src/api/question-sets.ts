import { z } from 'zod';
import { QuestionSetSummarySchema } from '../question-set';

/** 題目集 API 的回應（contracts/teacher-api.md）。 */

/** GET /api/teacher/question-sets */
export const QuestionSetListResponseSchema = z.object({ items: z.array(QuestionSetSummarySchema) });
export type QuestionSetListResponse = z.infer<typeof QuestionSetListResponseSchema>;
