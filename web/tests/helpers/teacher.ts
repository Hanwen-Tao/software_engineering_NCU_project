import { writeTeacherToken } from '../../src/session/tab-storage';
import { type StubRequest, type StubResponse, stubFetch } from './fetch-stub';

/** 測試用的老師憑證（格式正確即可，不是任何伺服器發的）。 */
export const TEST_TEACHER_TOKEN = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJ0123-_6';

/**
 * 已通過老師 PIN 的分頁：保存測試憑證，`GET /api/teacher/session` 回 204，其他請求交給 `handler`。
 * 用在經過 `TeacherGate` 的老師頁面測試。
 */
export function stubTeacherFetch(handler: (request: StubRequest) => StubResponse | Promise<StubResponse>) {
  writeTeacherToken(TEST_TEACHER_TOKEN);
  return stubFetch((request) => (request.method === 'GET' && request.path === '/api/teacher/session' ? { status: 204 } : handler(request)));
}
