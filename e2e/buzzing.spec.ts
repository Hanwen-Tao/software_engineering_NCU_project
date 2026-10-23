import { type Page, expect, test } from '@playwright/test';
import { changePhase, createActivity, joinAsStudent } from './helpers/activity';

// 003 搶答作答（tasks T068）：老師加兩組學生、跨頁面同步（憲章原則六）。

/** 某一題的作答卡片。 */
const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

test('同組兩個頁面：一頁送出後另一頁 1 秒內顯示「已送出」與同樣的答案；題組只填（1）不能送出；別組仍可作答', async ({ page, context }) => {
  const code = await createActivity(page, `E2E 作答 ${Date.now()}`);
  const [a, b, other] = [await context.newPage(), await context.newPage(), await context.newPage()];
  await joinAsStudent(a, code, '第 1 組');
  await joinAsStudent(b, code, '第 1 組');
  await joinAsStudent(other, code, '第 2 組');
  await changePhase(page, '開始');
  for (const student of [a, b, other]) await expect(student.getByRole('heading', { name: '搶答進行中' })).toBeVisible();

  // 題組只填（1）：「送出」停用並提示（2）還沒填（SC-005）。
  const group = card(other, 2);
  await group.getByLabel('第 2 題 （1）').fill('演算法');
  await expect(group.getByRole('button', { name: '送出' })).toBeDisabled();
  await expect(group).toContainText('（2）還沒填');
  await group.getByLabel('第 2 題 （2）').fill('堆疊');
  await group.getByRole('button', { name: '送出' }).click();
  await expect(group).toContainText('已送出');

  // 同組同步：頁面甲送出第 3 題，頁面乙 1 秒內顯示同樣的答案。
  await card(a, 3).getByLabel('第 3 題 答案').fill(' 0 ');
  await card(a, 3).getByRole('button', { name: '送出' }).click();
  const started = Date.now();
  await expect(card(b, 3)).toContainText('已送出', { timeout: 1_000 });
  expect(Date.now() - started).toBeLessThan(1_000);
  await expect(card(b, 3).getByText('0', { exact: true })).toBeVisible();
  await expect(card(b, 3).getByRole('textbox')).toHaveCount(0);
  // 第 2 組的第 3 題不受影響。
  await expect(card(other, 3).getByLabel('第 3 題 答案')).toBeEditable();
});
