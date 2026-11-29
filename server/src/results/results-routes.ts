import { Router } from 'express';
import type { ActivityService } from '../activities/activity-service';
import { ACTIVITY_MESSAGES } from '../activities/messages';
import { ApiError } from '../http/api-error';
import { RESULTS_MESSAGES } from './messages';
import { buildResultsCsv, contentDisposition, resultsCsvFileName } from './results-csv';

/** 結果 CSV（contracts/http-api.md「GET /activities/:id/results.csv」），掛在 `/api/teacher` 之下、老師驗證之後。 */
export function resultsRoutes(activities: ActivityService): Router {
  const router = Router();

  router.get('/activities/:id/results.csv', (req, res) => {
    const state = activities.getState(req.params.id);
    if (state === null) throw new ApiError('ACTIVITY_NOT_FOUND', ACTIVITY_MESSAGES.activityNotFound.message, { hint: ACTIVITY_MESSAGES.activityNotFound.hint });
    if (state.activity.phase !== 'ended') throw new ApiError('ACTIVITY_NOT_ENDED', RESULTS_MESSAGES.notEnded.message, { hint: RESULTS_MESSAGES.notEnded.hint });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', contentDisposition(resultsCsvFileName(state.activity)));
    res.setHeader('Cache-Control', 'no-store');
    res.send(buildResultsCsv(state));
  });

  return router;
}
