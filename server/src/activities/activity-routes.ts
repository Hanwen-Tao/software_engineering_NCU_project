import { type ActivityListResponse, CreateActivityRequestSchema, type CreateActivityResponse } from '@buzzer/shared';
import { Router } from 'express';
import type { ActivityService } from './activity-service';

/** 活動 API（002 contracts/http-api.md），掛在 `/api/teacher` 之下、老師驗證之後。 */
export function activityRoutes(activities: ActivityService): Router {
  const router = Router();

  router.get('/activities', (_req, res) => {
    res.json({ activities: activities.list() } satisfies ActivityListResponse);
  });

  router.post('/activities', async (req, res) => {
    const request = CreateActivityRequestSchema.parse(req.body);
    res.status(201).json({ activity: await activities.create(request) } satisfies CreateActivityResponse);
  });

  return router;
}
