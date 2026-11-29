import { type Page, expect, test } from '@playwright/test';
import { createActivity, joinAsStudent } from './helpers/activity';

// 006 判錯遞補與倒數計時（tasks T017）：30 秒時限開始 → 學生送出 → 時間到自動結束 → 老師判錯 → 學生頁與大螢幕更新 → 取消判錯。

const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

async function submitSingle(page: Page, questionNumber: number, answer: string): Promise<void> {
  await card(page, questionNumber).getByLabel(`第 ${questionNumber} 題 答案`).fill(answer);
  await card(page, questionNumber).getByRole('button', { name: '送出' }).click();
  await expect(card(page, questionNumber)).toContainText('已送出');
}

const resultOf = (page: Page, questionNumber: number) => page.getByRole('list', { name: '每題結果' }).getByLabel(`第 ${questionNumber} 題`, { exact: true });

test('30 秒時限：三種畫面倒數、時間到自動結束；判錯後由下一組遞補，取消判錯後回到原本', async ({ page, context }) => {
  test.setTimeout(90_000);
  const code = await createActivity(page, `E2E 判錯倒數 ${Date.now()}`, { groupCount: 2 });
  const [first, second, screen] = [await context.newPage(), await context.newPage(), await context.newPage()];
  await joinAsStudent(first, code, '第 1 組');
  await joinAsStudent(second, code, '第 2 組');
  await screen.goto(`/screen/${code}`);
  await expect(screen.getByText('等待老師開始')).toBeVisible();

  // 開始時選 30 秒（FR-011）。
  await page.getByRole('button', { name: '開始' }).click();
  const dialog = page.getByRole('dialog', { name: '要切換到「搶答中」嗎？' });
  await dialog.getByRole('combobox', { name: '時限' }).selectOption({ label: '30 秒' });
  await expect(dialog).toContainText('時間到（30 秒）時會自動結束。');
  await dialog.getByRole('button', { name: '確定' }).click();

  // 三種畫面都倒數（FR-015）。
  for (const viewer of [page, first, screen]) {
    const timer = viewer.getByRole('timer', { name: '剩餘時間' });
    await expect(timer).toBeVisible({ timeout: 1_000 });
    await expect(timer).toContainText(/0:(30|29|28)/u);
    await expect(timer).toContainText('時限 30 秒');
  }

  await submitSingle(first, 3, 'FIRST-ANSWER');
  await submitSingle(second, 3, 'SECOND-ANSWER');

  // 時間到自動結束（FR-013）：不需要老師按「結束」。
  await expect(first.getByRole('heading', { name: '搶答已結束' })).toBeVisible({ timeout: 35_000 });
  await expect(page.getByRole('list', { name: '階段紀錄' })).toContainText('（時間到）');
  await expect(page.getByRole('timer')).toHaveCount(0);
  const teacherResult = page.getByRole('list', { name: '結果' }).getByLabel('第 3 題', { exact: true });
  await expect(teacherResult).toContainText('成功組：第 1 組');

  // 判錯：先確認，再由第 2 組遞補（FR-001～FR-003）。
  await teacherResult.getByRole('button', { name: '判錯：第 3 題 第 1 組' }).click();
  await page.getByRole('dialog', { name: '要把第 1 組在第 3 題判錯嗎？' }).getByRole('button', { name: '確定' }).click();
  await expect(teacherResult).toContainText('成功組：第 2 組');
  await expect(teacherResult).toContainText('已判錯');
  await expect(teacherResult).toContainText('遞補：第 1 組被判錯');

  // 學生與大螢幕 1 秒內更新；被判錯的組只有標示，沒有答案（FR-004）。
  for (const viewer of [first, second, screen]) {
    await expect(resultOf(viewer, 3)).toContainText('SECOND-ANSWER', { timeout: 1_000 });
    await expect(resultOf(viewer, 3)).toContainText(/第 1 位：第 1 組(（本組）)?判錯/u);
    await expect(resultOf(viewer, 3)).not.toContainText('FIRST-ANSWER');
  }
  await expect(resultOf(second, 3)).toContainText('成功組：第 2 組（本組）');

  // 取消判錯後回到原本（FR-007）。
  await teacherResult.getByRole('button', { name: '取消判錯：第 3 題 第 1 組' }).click();
  await page.getByRole('dialog', { name: '要取消第 1 組在第 3 題的判錯嗎？' }).getByRole('button', { name: '確定' }).click();
  await expect(teacherResult).toContainText('成功組：第 1 組');
  await expect(teacherResult).not.toContainText('已判錯');
  await expect(resultOf(screen, 3)).toContainText('FIRST-ANSWER', { timeout: 1_000 });
  await expect(resultOf(screen, 3)).not.toContainText('判錯');
});
