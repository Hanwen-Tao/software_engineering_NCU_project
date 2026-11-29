import type { RequestHandler } from 'express';
import type { Logger } from '../logger';

/**
 * 每個請求完成時記一筆 log：只記方法、路徑、狀態碼與耗時（research R-17）。
 * 不記查詢字串、請求本文與上傳的檔案，避免學習單內容或網址出現在 log。
 */
export function requestLog(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const startedAt = performance.now();
    res.on('finish', () => {
      logger.info(
        {
          method: req.method,
          path: req.originalUrl.split('?')[0],
          status: res.statusCode,
          durationMs: Math.round(performance.now() - startedAt),
        },
        '請求完成',
      );
    });
    next();
  };
}
