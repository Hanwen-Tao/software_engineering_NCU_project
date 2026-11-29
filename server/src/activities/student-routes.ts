import type { StudentActivityResponse } from '@buzzer/shared';
import { Router } from 'express';
import { ApiError } from '../http/api-error';
import type { ActivityService } from './activity-service';
import { ACTIVITY_MESSAGES } from './messages';

/** 學生端 API（002 contracts/http-api.md），掛在 `/api/student`，不需要任何憑證。 */
export function studentRoutes(activities: ActivityService): Router {
  const router = Router();

  /** 學生輸入代碼後查詢活動的公開資訊與組別（FR-012、FR-014）；代碼在伺服器端正規化。 */
  router.get('/activities/:code', (req, res) => {
    const activity = activities.getByCode(req.params.code);
    if (activity === null) {
      throw new ApiError('ACTIVITY_CODE_NOT_FOUND', ACTIVITY_MESSAGES.activityCodeNotFound.message, { hint: ACTIVITY_MESSAGES.activityCodeNotFound.hint });
    }
    res.json({
      activityId: activity.id,
      code: activity.code,
      name: activity.name,
      phase: activity.phase,
      groups: activity.groups.map((group) => ({ id: group.id, order: group.order, name: group.name })),
    } satisfies StudentActivityResponse);
  });

  return router;
}
