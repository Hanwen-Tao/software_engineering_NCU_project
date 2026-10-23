import { GooglePreviewRequestSchema, SelectSheetRequestSchema, XLSX_MAX_BYTES, XlsxUploadQuerySchema } from '@buzzer/shared';
import express, { Router } from 'express';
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

  // 上傳本文就是檔案內容（research R-15）：不看 Content-Type，一律讀成 Buffer，類型由檔頭判斷；超過上限為 FILE_TOO_LARGE。
  router.post('/imports/xlsx', express.raw({ limit: XLSX_MAX_BYTES, type: () => true }), async (req, res) => {
    const { fileName } = XlsxUploadQuerySchema.parse(req.query);
    const data: Buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    res.json(await service.previewXlsx(fileName, data));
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
