import { expect, test } from '@playwright/test';
import { enterTeacherPin } from './helpers/teacher';

// 002 的完整流程（quickstart）。題目集由 scripts/seed-question-set.mjs 放入（T2：4 題）。
// User Story 2～5 的學生、大螢幕與階段切換在 T083 加入。

test('老師輸入 PIN → 建立活動 → 控制頁顯示代碼、4 組與準備中，活動清單最前面是這個活動', async ({ page }) => {
  // 名稱加上時間，重複執行（沿用已啟動的伺服器）時也不會和上一次的活動混淆。
  const name = `E2E 活動 ${Date.now()}`;

  await page.goto('/teacher');
  await enterTeacherPin(page);
  await page.getByRole('navigation', { name: '老師功能' }).getByRole('link', { name: '活動' }).click();
  await page.getByRole('link', { name: '建立活動' }).click();

  await page.getByLabel('題目集').selectOption({ label: 'T2-group - 學習單（4 題）' });
  await expect(page.getByLabel('活動名稱')).toHaveValue('T2-group - 學習單');
  await page.getByLabel('活動名稱').fill(name);
  await page.getByRole('button', { name: '建立活動' }).click();

  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('準備中')).toBeVisible();
  const code = (await page.getByText(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u).textContent()) ?? '';
  expect(code).toHaveLength(6);
  await expect(page.getByText(`已建立活動，活動代碼是 ${code}。請把代碼告訴學生。`)).toBeVisible();
  for (const group of ['第 1 組', '第 2 組', '第 3 組', '第 4 組']) {
    await expect(page.getByText(group, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole('heading', { name: '題目（4 題）' })).toBeVisible();

  await page.getByRole('navigation', { name: '老師功能' }).getByRole('link', { name: '活動' }).click();
  const firstRow = page.getByRole('table').getByRole('row').nth(1);
  await expect(firstRow).toContainText(name);
  await expect(firstRow).toContainText(code);
  await expect(firstRow).toContainText('準備中');
});
