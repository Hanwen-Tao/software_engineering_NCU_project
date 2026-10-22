import { vi } from 'vitest';

export interface StubRequest {
  method: string;
  /** 路徑加查詢字串，例如 `/api/teacher/imports/xlsx?fileName=T2.xlsx`。 */
  path: string;
  /** JSON 本文已解析；其他本文（例如上傳的檔案）原樣保留；沒有本文為 null。 */
  body: unknown;
  /** `Authorization` 標頭；沒有時為 null。 */
  authorization: string | null;
}

export type StubResponse = { status: number; body?: unknown } | 'network-error';

/**
 * 以假的 fetch 取代瀏覽器的 fetch，前端測試不需要啟動伺服器。
 * `handler` 依請求回傳狀態碼與 JSON 本文；回傳 `'network-error'` 模擬連不到伺服器。
 */
export function stubFetch(handler: (request: StubRequest) => StubResponse | Promise<StubResponse>) {
  const requests: StubRequest[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const isJson = typeof init.body === 'string';
    const request: StubRequest = {
      method: init.method ?? 'GET',
      path: `${url.pathname}${url.search}`,
      body: isJson ? JSON.parse(init.body as string) : (init.body ?? null),
      authorization: new Headers(init.headers).get('Authorization'),
    };
    requests.push(request);
    const response = await handler(request);
    if (response === 'network-error') {
      throw new TypeError('Failed to fetch');
    }
    const body = response.body === undefined ? null : JSON.stringify(response.body);
    return new Response(body, { status: response.status, headers: body === null ? {} : { 'Content-Type': 'application/json' } });
  });
  return { requests };
}

/** 伺服器錯誤格式（contracts/teacher-api.md）。 */
export function apiError(status: number, code: string, message: string, hint?: string, details?: Record<string, unknown>): StubResponse {
  return { status, body: { error: { code, message, ...(hint === undefined ? {} : { hint }), ...(details === undefined ? {} : { details }) } } };
}
