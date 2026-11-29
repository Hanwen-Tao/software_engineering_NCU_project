import {
  ConfirmPlanRequestSchema,
  type ExportPreviewResponse,
  type ExportStatusResponse,
  type RestorePreviewResponse,
  type WriteResultResponse,
} from '@buzzer/shared';
import { Router } from 'express';
import type { ExportService } from './export-service';

/** 匯出到試算表與還原（contracts/http-api.md），掛在 `/api/teacher` 之下、老師驗證之後。 */
export function exportRoutes(exports: ExportService): Router {
  const router = Router();

  router.get('/activities/:id/export', async (req, res) => {
    res.json({ status: await exports.status(req.params.id) } satisfies ExportStatusResponse);
  });

  router.post('/activities/:id/export/preview', async (req, res) => {
    res.json({ preview: await exports.previewExport(req.params.id) } satisfies ExportPreviewResponse);
  });

  router.post('/activities/:id/export/confirm', async (req, res) => {
    const { planId } = ConfirmPlanRequestSchema.parse(req.body);
    res.json({ result: await exports.confirmExport(req.params.id, planId) } satisfies WriteResultResponse);
  });

  router.post('/activities/:id/restore/preview', async (req, res) => {
    res.json({ preview: await exports.previewRestore(req.params.id) } satisfies RestorePreviewResponse);
  });

  router.post('/activities/:id/restore/confirm', async (req, res) => {
    const { planId } = ConfirmPlanRequestSchema.parse(req.body);
    res.json({ result: await exports.confirmRestore(req.params.id, planId) } satisfies WriteResultResponse);
  });

  return router;
}
