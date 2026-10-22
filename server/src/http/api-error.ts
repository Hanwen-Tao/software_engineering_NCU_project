import { API_ERROR_STATUS, type ApiErrorBody, type ApiErrorCode } from '@buzzer/shared';

export interface ApiErrorOptions {
  hint?: string;
  details?: Record<string, unknown>;
  cause?: unknown;
}

/**
 * 要回傳給畫面的錯誤。服務與路由直接拋出，由 `error-handler.ts` 轉成
 * `{ error: { code, message, hint, details } }`；HTTP 狀態碼由錯誤代碼決定（shared 的 `API_ERROR_STATUS`）。
 */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly hint: string | undefined;
  readonly details: Record<string, unknown> | undefined;

  constructor(code: ApiErrorCode, message: string, options: ApiErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = 'ApiError';
    this.code = code;
    this.status = API_ERROR_STATUS[code];
    this.hint = options.hint;
    this.details = options.details;
  }

  toBody(): ApiErrorBody {
    const error: ApiErrorBody['error'] = { code: this.code, message: this.message };
    if (this.hint !== undefined) error.hint = this.hint;
    if (this.details !== undefined) error.details = this.details;
    return { error };
  }
}
