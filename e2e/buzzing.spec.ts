import { type Locator, type Page, expect, test } from '@playwright/test';
import { changePhase, createActivity, joinAsStudent } from './helpers/activity';

// 003 搶答作答（tasks T068）：老師加兩組學生、跨頁面同步（憲章原則六）。

/** 某一題的作答卡片。 */
const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

/**
 * 讓幾個頁面在同一個時間點按下按鈕。Playwright 的 click 會先等元素穩定，第一筆被接受後另一頁的按鈕可能已經換成
 * 「已送出」，所以先在每個頁面排好同一個時間點，再由瀏覽器自己按下。
 */
async function clickTogether(buttons: Locator[]): Promise<void> {
  const at = Date.now() + 500;
  await Promise.all(
    buttons.map((button) =>
      button.evaluate((element, time) => {
        setTimeout(() => (element as unknown as { click(): void }).click(), time - Date.now());
      }, at),
    ),
  );
}

/** 老師矩陣中某一題的那一列；`cell(0)` 是第 1 組，最後一格是成功組。 */
const matrixRow = (page: Page, questionNumber: number) =>
  page
    .getByRole('table', { name: '作答狀況（題 × 組）' })
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

test('老師加兩組學生：題組只填（1）不能送出；同組兩頁同步；老師矩陣；同組同時送出只接受一筆；題目敘述；結束後鎖住', async ({ page, context }) => {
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

  // 老師矩陣：第 3 題 × 第 1 組顯示「第 1 位」與「成功」，成功組是第 1 組（FR-019）。
  const row3 = matrixRow(page, 3);
  await expect(row3.getByRole('cell').nth(0)).toContainText('第 1 位');
  await expect(row3.getByRole('cell').nth(0)).toContainText('成功');
  await expect(row3.getByRole('cell').last()).toHaveText('第 1 組');

  // 同組兩個頁面同時送出第 1 題的不同答案：最後兩頁顯示同一個答案，老師矩陣該格只有一個答案（SC-004）。
  await card(a, 1).getByLabel('第 1 題 （1）').fill('CPU');
  await card(a, 1).getByLabel('第 1 題 （2）').fill('作業系統');
  await card(b, 1).getByLabel('第 1 題 （1）').fill('GPU');
  await card(b, 1).getByLabel('第 1 題 （2）').fill('OS');
  await clickTogether([card(a, 1).getByRole('button', { name: '送出' }), card(b, 1).getByRole('button', { name: '送出' })]);
  for (const student of [a, b]) {
    await expect(card(student, 1)).toContainText('已送出');
    await expect(card(student, 1).getByRole('textbox')).toHaveCount(0);
  }
  const accepted = (await card(a, 1).textContent())?.includes('CPU') === true ? ['CPU', '作業系統'] : ['GPU', 'OS'];
  const rejected = accepted[0] === 'CPU' ? ['GPU', 'OS'] : ['CPU', '作業系統'];
  for (const student of [a, b]) {
    for (const answer of accepted) await expect(card(student, 1).getByText(answer, { exact: true })).toBeVisible();
  }
  const cell = matrixRow(page, 1).getByRole('cell').nth(0);
  await expect(cell.getByRole('listitem')).toHaveCount(2);
  await expect(cell).toContainText(accepted[0]!);
  await expect(cell).not.toContainText(rejected[0]!);

  // 老師打開題目敘述：學生頁出現題目敘述，輸入到一半的內容還在（FR-013、FR-014）。
  await card(other, 4).getByLabel('第 4 題 答案').fill('IP 位');
  await expect(other.getByText(/專案最後的連線失敗/u)).toHaveCount(0);
  await page.getByRole('switch', { name: '在學生頁顯示題目敘述' }).click();
  await expect(page.getByRole('switch', { name: '在學生頁顯示題目敘述' })).toBeChecked();
  await expect(card(other, 4)).toContainText('專案最後的連線失敗', { timeout: 1_000 });
  await expect(card(other, 1)).toContainText('Windows');
  await expect(card(other, 4).getByLabel('第 4 題 答案')).toHaveValue('IP 位');

  // 老師結束：所有學生頁顯示「搶答已結束」，沒有「送出」按鈕（FR-005）。
  await changePhase(page, '結束');
  for (const student of [a, b, other]) {
    await expect(student.getByRole('heading', { name: '搶答已結束' })).toBeVisible();
    await expect(student.getByRole('button', { name: '送出' })).toHaveCount(0);
    await expect(student.getByRole('textbox')).toHaveCount(0);
  }
  await expect(other.getByRole('list', { name: '本組送出的答案' })).toContainText('堆疊');
});
