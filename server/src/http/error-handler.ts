import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import type { Logger } from '../logger';
import { ApiError } from './api-error';
import { HTTP_MESSAGES } from './messages';

/**
 * 所有路由共用的錯誤處理，必須掛在最後（contracts/teacher-api.md「共通規則」）。
 * 未預期的錯誤只回傳通用訊息，細節只寫在伺服器 log。
 */
export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (err: unknown, req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const apiError = toApiError(err);
    if (apiError.code === 'INTERNAL_ERROR') {
      logger.error({ err, method: req.method, path: req.path }, '未預期的錯誤');
    }
    res.status(apiError.status).json(apiError.toBody());
  };
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) {
    return err;
  }
  if (err instanceof ZodError) {
    return new ApiError('VALIDATION_ERROR', HTTP_MESSAGES.validation.message, {
      hint: HTTP_MESSAGES.validation.hint,
      details: { issues: err.issues.map((issue) => ({ path: issue.path.map(String).join('.'), message: issue.message })) },
    });
  }
  // express.json() 與 express.raw() 的錯誤帶有 type 欄位。
  const bodyError = bodyParserError(err);
  if (bodyError?.type === 'entity.too.large') {
    return new ApiError('FILE_TOO_LARGE', HTTP_MESSAGES.tooLarge.message, {
      hint: HTTP_MESSAGES.tooLarge.hint,
      ...(bodyError.limit === undefined ? {} : { details: { limitBytes: bodyError.limit } }),
    });
  }
  if (bodyError?.type === 'entity.parse.failed') {
    return new ApiError('VALIDATION_ERROR', HTTP_MESSAGES.invalidJson.message, { hint: HTTP_MESSAGES.invalidJson.hint });
  }
  return new ApiError('INTERNAL_ERROR', HTTP_MESSAGES.internal.message, { cause: err });
}

function bodyParserError(err: unknown): { type: string; limit: number | undefined } | null {
  if (typeof err !== 'object' || err === null || !('type' in err) || typeof err.type !== 'string') {
    return null;
  }
  const limit = 'limit' in err && typeof err.limit === 'number' ? err.limit : undefined;
  return { type: err.type, limit };
}
