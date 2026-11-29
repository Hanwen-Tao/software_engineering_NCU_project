import { expect, test } from '@playwright/test';
import { enterTeacherPin } from './helpers/teacher';

test('E4-4 延期：匯入頁不提供 .xlsx 上傳', async ({ page }) => {
  await page.goto('/teacher/import');
  await enterTeacherPin(page);
  await expect(page.getByRole('heading', { name: '匯入學習單' })).toBeVisible();
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
});
