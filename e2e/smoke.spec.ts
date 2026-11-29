import { expect, test } from '@playwright/test';
import { enterTeacherPin } from './helpers/teacher';

// 骨架的冒煙測試：單一連接埠同時提供前端與 API。匯入頁範圍驗證見 e2e/import-scope.spec.ts。
test('首頁選擇老師 → 輸入 PIN → 前往匯入頁', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('課堂搶答系統');
  await expect(page.getByRole('heading', { level: 1, name: '選擇身分' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: /^老師/ }).click();
  await enterTeacherPin(page);
  await expect(page.getByRole('heading', { level: 1, name: '老師功能' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: '匯入學習單' }).click();
  await expect(page).toHaveURL(/\/teacher\/import$/);
  await expect(page.getByRole('heading', { level: 1, name: '匯入學習單' })).toBeVisible();
});

test('直接開啟老師頁面的網址：先輸入 PIN，再顯示該頁面', async ({ page }) => {
  await page.goto('/teacher/question-sets');
  await enterTeacherPin(page);
  await expect(page.getByRole('heading', { level: 1, name: '題目集' })).toBeVisible();
  // 已放入 T2 題目集（scripts/seed-question-set.mjs），清單不是空的。
  await expect(page.getByRole('row', { name: /T2-group - 學習單/ })).toBeVisible();
});

test('PIN 錯誤時停在 PIN 畫面；老師 API 沒有憑證時回 401', async ({ page, request }) => {
  await page.goto('/teacher');
  await page.getByLabel('老師 PIN').fill('wrong-pin');
  await page.getByRole('button', { name: '進入老師頁面' }).click();
  await expect(page.getByRole('alert')).toContainText('PIN 不正確');
  await expect(page.getByRole('navigation', { name: '老師功能' })).toHaveCount(0);

  const res = await request.get('/api/teacher/question-sets');
  expect(res.status()).toBe(401);
  expect((await res.json()).error.code).toBe('TEACHER_AUTH_REQUIRED');
});

test('健康檢查 API 回傳 ok', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.ok()).toBe(true);
  expect(await res.json()).toEqual({ ok: true });
});
