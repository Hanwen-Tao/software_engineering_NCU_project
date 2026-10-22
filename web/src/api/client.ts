import {
  type ApiErrorCode,
  ApiErrorBodySchema,
  type CreateQuestionSetRequest,
  type GooglePreviewRequest,
  type ImportCapabilities,
  ImportCapabilitiesSchema,
  type ImportPreview,
  ImportPreviewSchema,
  QuestionSetListResponseSchema,
  type QuestionSetSummary,
  QuestionSetSummarySchema,
  type SelectSheetRequest,
  XLSX_CONTENT_TYPE,
} from '@buzzer/shared';
import { CLIENT_MESSAGES } from './messages';

/** 伺服器的錯誤代碼，加上前端自己判斷的兩種：連不到伺服器、回應格式不對。 */
export type ClientErrorCode = ApiErrorCode | 'NETWORK_ERROR' | 'BAD_RESPONSE';

/** API 呼叫失敗。`message` 說明發生什麼事，`hint` 說明下一步（憲章原則八）。 */
export class ApiRequestError extends Error {
  readonly code: ClientErrorCode;
  readonly hint: string | null;
  /** HTTP 狀態碼；連不到伺服器時為 null。 */
  readonly status: number | null;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(code: ClientErrorCode, message: string, options: { hint?: string | undefined; status?: number | null; details?: Record<string, unknown> | undefined } = {}) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.hint = options.hint ?? null;
    this.status = options.status ?? null;
    this.details = options.details ?? {};
  }
}

/** 回應以 shared 的 zod schema 驗證，前後端約定不一致時立刻發現。 */
interface ResponseSchema<T> {
  parse(data: unknown): T;
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(path, init);
  } catch {
    throw new ApiRequestError('NETWORK_ERROR', CLIENT_MESSAGES.network.message, { hint: CLIENT_MESSAGES.network.hint });
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text().catch(() => '');
  if (text === '') return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function toRequestError(status: number, body: unknown): ApiRequestError {
  const parsed = ApiErrorBodySchema.safeParse(body);
  if (!parsed.success) {
    const { message, hint } = CLIENT_MESSAGES.badStatus(status);
    return new ApiRequestError('BAD_RESPONSE', message, { hint, status });
  }
  const { code, message, hint, details } = parsed.data.error;
  return new ApiRequestError(code, message, { hint, status, details });
}

async function request<T>(path: string, init: RequestInit, schema: ResponseSchema<T>): Promise<T> {
  const response = await send(path, init);
  const body = await readBody(response);
  if (!response.ok) {
    throw toRequestError(response.status, body);
  }
  try {
    return schema.parse(body);
  } catch {
    throw new ApiRequestError('BAD_RESPONSE', CLIENT_MESSAGES.badResponse.message, { hint: CLIENT_MESSAGES.badResponse.hint, status: response.status });
  }
}

async function requestNoContent(path: string, init: RequestInit): Promise<void> {
  const response = await send(path, init);
  if (!response.ok) {
    throw toRequestError(response.status, await readBody(response));
  }
}

function json(method: 'POST' | 'PUT', body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

const TEACHER = '/api/teacher';

export function getImportCapabilities(): Promise<ImportCapabilities> {
  return request(`${TEACHER}/imports/capabilities`, { method: 'GET' }, ImportCapabilitiesSchema);
}

export function previewGoogle(url: string): Promise<ImportPreview> {
  return request(`${TEACHER}/imports/google`, json('POST', { url } satisfies GooglePreviewRequest), ImportPreviewSchema);
}

/** 上傳 .xlsx：本文直接是檔案內容，檔名放在查詢參數（research R-15）。 */
export function previewXlsx(file: File): Promise<ImportPreview> {
  return request(
    `${TEACHER}/imports/xlsx?fileName=${encodeURIComponent(file.name)}`,
    { method: 'POST', headers: { 'Content-Type': XLSX_CONTENT_TYPE }, body: file },
    ImportPreviewSchema,
  );
}

export function selectSheet(previewId: string, sheetName: string): Promise<ImportPreview> {
  return request(`${TEACHER}/imports/${encodeURIComponent(previewId)}/selected-sheet`, json('PUT', { sheetName } satisfies SelectSheetRequest), ImportPreviewSchema);
}

export function cancelPreview(previewId: string): Promise<void> {
  return requestNoContent(`${TEACHER}/imports/${encodeURIComponent(previewId)}`, { method: 'DELETE' });
}

/** `name` 省略時由伺服器使用預設名稱（與既有題目集同名時會附上匯入時間）。 */
export function createQuestionSet(previewId: string, name?: string): Promise<QuestionSetSummary> {
  const body: CreateQuestionSetRequest = name === undefined ? { previewId } : { previewId, name };
  return request(`${TEACHER}/question-sets`, json('POST', body), QuestionSetSummarySchema);
}

export async function listQuestionSets(): Promise<QuestionSetSummary[]> {
  return (await request(`${TEACHER}/question-sets`, { method: 'GET' }, QuestionSetListResponseSchema)).items;
}
