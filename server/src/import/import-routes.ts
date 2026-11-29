import { GooglePreviewRequestSchema, SelectSheetRequestSchema } from '@buzzer/shared';
import { Router } from 'express';
import type { ImportService } from './import-service';

/** 老師端匯入 API（contracts/teacher-api.md），掛在 `/api/teacher` 之下。請求一律以 shared 的 zod schema 驗證。 */
export function importRoutes(service: ImportService): Router {
  const router = Router();

  router.get('/imports/capabilities', (_req, res) => {
    res.json(service.capabilities());
  });

  router.post('/imports/google', async (req, res) => {
    const { url } = GooglePreviewRequestSchema.parse(req.body);
    res.json(await service.previewGoogle(url));
  });

  router.put('/imports/:previewId/selected-sheet', async (req, res) => {
    const { sheetName } = SelectSheetRequestSchema.parse(req.body);
    res.json(await service.selectSheet(req.params.previewId, sheetName));
  });

  router.delete('/imports/:previewId', (req, res) => {
    service.cancel(req.params.previewId);
    res.status(204).end();
  });

  return router;
}
