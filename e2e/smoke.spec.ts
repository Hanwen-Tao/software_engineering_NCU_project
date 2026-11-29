import { expect, test } from '@playwright/test';

// 骨架的冒煙測試：單一連接埠同時提供前端與 API。匯入頁範圍驗證見 e2e/import-scope.spec.ts。
test('首頁可以開啟，並能前往匯入頁', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('課堂搶答系統');
  await page.getByRole('main').getByRole('link', { name: '匯入學習單' }).click();
  await expect(page).toHaveURL(/\/teacher\/import$/);
  await expect(page.getByRole('heading', { level: 1, name: '匯入學習單' })).toBeVisible();
});

test('直接開啟前端路由的網址也能顯示頁面', async ({ page }) => {
  await page.goto('/teacher/question-sets');
  await expect(page.getByRole('heading', { level: 1, name: '題目集' })).toBeVisible();
});

test('健康檢查 API 回傳 ok', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.ok()).toBe(true);
  expect(await res.json()).toEqual({ ok: true });
});
