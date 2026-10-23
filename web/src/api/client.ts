import {
  ActivityListResponseSchema,
  type ActivitySummary,
  type ApiErrorCode,
  ApiErrorBodySchema,
  type CreateActivityRequest,
  CreateActivityResponseSchema,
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
  type StudentActivityResponse,
  StudentActivityResponseSchema,
  type TeacherSessionRequest,
  TeacherSessionResponseSchema,
  XLSX_CONTENT_TYPE,
} from '@buzzer/shared';
import { clearTeacherToken, readTeacherToken, writeTeacherToken } from '../session/tab-storage';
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

const TEACHER = '/api/teacher';

/** 憑證失效時要回到 PIN 畫面的訂閱者（`TeacherGate`）。 */
const teacherAuthListeners = new Set<() => void>();

/** 老師憑證已失效（HTTP 或即時通道回傳 `TEACHER_AUTH_REQUIRED`）：清掉憑證，通知 `TeacherGate` 回到 PIN 畫面。 */
export function reportTeacherAuthRequired(): void {
  clearTeacherToken();
  for (const listener of teacherAuthListeners) listener();
}

/** 任何老師 API 回傳 `TEACHER_AUTH_REQUIRED` 時通知；回傳取消訂閱的函式（002 research R-01）。 */
export function onTeacherAuthRequired(listener: () => void): () => void {
  teacherAuthListeners.add(listener);
  return () => {
    teacherAuthListeners.delete(listener);
  };
}

/** 老師 API 附上分頁保存的老師憑證；學生與大螢幕的 API 不附上。 */
function withTeacherToken(path: string, init: RequestInit): RequestInit {
  const token = path.startsWith(`${TEACHER}/`) ? readTeacherToken() : null;
  if (token === null) return init;
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return { ...init, headers };
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(path, withTeacherToken(path, init));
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
  if (code === 'TEACHER_AUTH_REQUIRED') {
    reportTeacherAuthRequired();
  }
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

/** 驗證老師 PIN；正確時把老師憑證存在這個分頁（FR-001）。 */
export async function createTeacherSession(pin: string): Promise<void> {
  const { token } = await request(`${TEACHER}/session`, json('POST', { pin } satisfies TeacherSessionRequest), TeacherSessionResponseSchema);
  writeTeacherToken(token);
}

/** 確認分頁保存的老師憑證仍然有效；無效時丟出 `TEACHER_AUTH_REQUIRED`（並清掉憑證）。 */
export function checkTeacherSession(): Promise<void> {
  return requestNoContent(`${TEACHER}/session`, { method: 'GET' });
}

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

/** 活動清單，由新到舊（FR-011）。 */
export async function listActivities(): Promise<ActivitySummary[]> {
  return (await request(`${TEACHER}/activities`, { method: 'GET' }, ActivityListResponseSchema)).activities;
}

/** 建立活動（FR-005～FR-010）；組數與組名以伺服器的檢查為準。 */
export async function createActivity(body: CreateActivityRequest): Promise<ActivitySummary> {
  return (await request(`${TEACHER}/activities`, json('POST', body), CreateActivityResponseSchema)).activity;
}

/** 學生輸入代碼後查詢活動的公開資訊與組別（FR-012、FR-014）；代碼由伺服器正規化。 */
export function getStudentActivity(code: string): Promise<StudentActivityResponse> {
  return request(`/api/student/activities/${encodeURIComponent(code.trim())}`, { method: 'GET' }, StudentActivityResponseSchema);
}
