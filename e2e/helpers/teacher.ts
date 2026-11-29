import { type APIRequestContext, type Page, expect } from '@playwright/test';

/** playwright.config.ts 每次執行時隨機產生的老師 PIN，和測試用伺服器共用。 */
function teacherPin(): string {
  const pin = process.env.E2E_TEACHER_PIN;
  if (pin === undefined || pin === '') {
    throw new Error('沒有 E2E_TEACHER_PIN：請用 npm run test:e2e 執行（playwright.config.ts 會產生 PIN）');
  }
  return pin;
}

/** 在 PIN 畫面輸入老師 PIN，等到 PIN 畫面消失、出現老師導覽。 */
export async function enterTeacherPin(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: '輸入老師 PIN' })).toBeVisible();
  await page.getByLabel('老師 PIN').fill(teacherPin());
  await page.getByRole('button', { name: '進入老師頁面' }).click();
  await expect(page.getByRole('navigation', { name: '老師功能' })).toBeVisible();
}

/** 直接呼叫老師 API 時使用的標頭：先以 PIN 取得一張老師憑證。 */
export async function teacherHeaders(request: APIRequestContext): Promise<Record<string, string>> {
  const res = await request.post('/api/teacher/session', { data: { pin: teacherPin() } });
  expect(res.status()).toBe(201);
  const { token } = (await res.json()) as { token: string };
  return { Authorization: `Bearer ${token}` };
}
