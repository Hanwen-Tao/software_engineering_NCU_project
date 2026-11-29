import { type Page, expect } from '@playwright/test';
import { enterTeacherPin } from './teacher';

// 002 的 activity-session.spec.ts 與 003 的 buzzing.spec.ts 共用（003 tasks T003）。
// 題目集由 scripts/seed-question-set.mjs 放入（T2：4 題）。

/** 老師建立活動並停在控制頁，回傳活動代碼。 */
export async function createActivity(page: Page, name: string): Promise<string> {
  await page.goto('/teacher/activities/new');
  await enterTeacherPin(page);
  await page.getByLabel('題目集').selectOption({ label: 'T2-group - 學習單（4 題）' });
  await page.getByLabel('活動名稱').fill(name);
  await page.getByRole('button', { name: '建立活動' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  return (await page.getByText(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u).textContent()) ?? '';
}

/** 學生分頁：輸入代碼、選組，等到等待畫面。 */
export async function joinAsStudent(page: Page, code: string, group: string): Promise<void> {
  await page.goto('/student');
  await page.getByLabel('活動代碼').fill(code.toLowerCase());
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: group }).click();
  await expect(page.getByRole('heading', { name: '等待老師開始' })).toBeVisible();
}

/** 老師在控制頁按「開始」或「結束」並確定，等到按鈕狀態更新。 */
export async function changePhase(page: Page, button: '開始' | '結束'): Promise<void> {
  await page.getByRole('button', { name: button }).click();
  await page.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  await expect(page.getByRole('button', { name: button })).toBeDisabled();
}
