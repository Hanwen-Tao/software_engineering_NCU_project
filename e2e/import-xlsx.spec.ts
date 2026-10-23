import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { enterTeacherPin, teacherHeaders } from './helpers/teacher';

// User Story 3 的完整流程（quickstart 情境 A 的 T2）：不需要 Google 憑證，CI 也能執行。
const T2 = fileURLToPath(new URL('../tests/fixtures/guided-notes/T2-group.xlsx', import.meta.url));

test('上傳 T2 → 預覽 4 題、2 題題組 → 建立題目集 → 題目集清單出現該項目', async ({ page }) => {
  // 名稱加上時間，重複執行（沿用已啟動的伺服器）時也不會和上一次的題目集混淆。
  const name = `E2E T2 學習單 ${Date.now()}`;

  await page.goto('/teacher/import');
  await enterTeacherPin(page);
  await page.getByLabel('選擇 .xlsx 檔案').setInputFiles(T2);
  await page.getByRole('button', { name: '上傳並讀取' }).click();

  await expect(page.getByRole('heading', { name: '預覽辨識結果' })).toBeVisible();
  await expect(page.getByText('.xlsx 檔案「T2-group.xlsx」')).toBeVisible();
  await expect(page.getByText(/共 4 題（單題 2 題、題組 2 題）/)).toBeVisible();
  const rows = page.getByRole('table').getByRole('row');
  await expect(rows).toHaveCount(5);
  await expect(rows.nth(1)).toContainText('（1） H5（標籤格 G5）');
  await expect(rows.nth(1)).toContainText('（2） H6（標籤格 G6）');
  await expect(rows.nth(3)).toContainText('G11');
  await expect(rows.nth(4)).toContainText('G13');

  await page.getByLabel('題目集名稱').fill(name);
  await page.getByRole('button', { name: '建立題目集' }).click();

  await expect(page).toHaveURL(/\/teacher\/question-sets$/);
  await expect(page.getByText(`已建立題目集「${name}」，共 4 題。`)).toBeVisible();
  const row = page.getByRole('row', { name: new RegExp(name) });
  await expect(row).toContainText('.xlsx「T2-group.xlsx」');
  await expect(row).toContainText('學習單');
});

test('取消預覽後回到匯入頁，不建立題目集', async ({ page }) => {
  const headers = await teacherHeaders(page.request);
  await page.goto('/teacher/import');
  await enterTeacherPin(page);
  await page.getByLabel('選擇 .xlsx 檔案').setInputFiles(T2);
  await page.getByRole('button', { name: '上傳並讀取' }).click();
  await expect(page.getByRole('heading', { name: '預覽辨識結果' })).toBeVisible();
  const before = await page.request.get('/api/teacher/question-sets', { headers }).then((res) => res.json());

  await page.getByRole('button', { name: '取消' }).click();
  await expect(page.getByText('已取消匯入，沒有建立題目集。')).toBeVisible();
  const after = await page.request.get('/api/teacher/question-sets', { headers }).then((res) => res.json());
  expect(after.items).toHaveLength(before.items.length);
});
