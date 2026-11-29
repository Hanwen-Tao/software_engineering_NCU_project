import { type Page, expect, test } from '@playwright/test';
import { changePhase, createActivity, joinAsStudent } from './helpers/activity';

// 005 公平機制（tasks T037）：T2、2 組、均分上限，依 spec US2 的範例送出，確認老師矩陣的跳過與遞補（憲章原則六）。

/** 某一題的作答卡片。 */
const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

/** 老師矩陣中某一題的那一列；`cell(0)` 是第 1 組，最後一格是成功組。 */
const matrixRow = (page: Page, questionNumber: number) =>
  page
    .getByRole('table', { name: '作答狀況（題 × 組）' })
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

/** 填好某一題並送出，等到「已送出」；T2 的第 1、2 題是題組。 */
async function submit(page: Page, questionNumber: number, answer: string): Promise<void> {
  const target = card(page, questionNumber);
  if (questionNumber <= 2) {
    await target.getByLabel(`第 ${questionNumber} 題 （1）`).fill(`${answer}甲`);
    await target.getByLabel(`第 ${questionNumber} 題 （2）`).fill(`${answer}乙`);
  } else {
    await target.getByLabel(`第 ${questionNumber} 題 答案`).fill(answer);
  }
  await target.getByRole('button', { name: '送出' }).click();
  await expect(target).toContainText('已送出');
}

const RULE_TEXT = '排名規則：均分上限（每組最多成功 2 題）';

test('均分上限：學生與大螢幕顯示規則；依範例送出後老師矩陣顯示跳過與遞補，學生頁看不到', async ({ page, context }) => {
  const code = await createActivity(page, `E2E 均分上限 ${Date.now()}`, { groupCount: 2, rankingRule: 'cap' });
  const [first, second, screen] = [await context.newPage(), await context.newPage(), await context.newPage()];
  await joinAsStudent(first, code, '第 1 組');
  await joinAsStudent(second, code, '第 2 組');
  await screen.goto(`/screen/${code}`);
  for (const view of [first, second, screen]) await expect(view.getByText(RULE_TEXT)).toBeVisible();
  // 準備中控制頁可以改規則，均分上限被選取。
  await expect(page.getByRole('group', { name: '排名規則' }).getByRole('radio', { name: /^均分上限/u })).toBeChecked();

  await changePhase(page, '開始');
  // 開始後控制頁只剩唯讀文字。
  await expect(page.getByRole('group', { name: '排名規則' })).toHaveCount(0);
  await expect(page.getByText(RULE_TEXT)).toBeVisible();

  // spec US2 的範例：第 1 組第 1 題、第 2 組第 1 題、第 1 組第 2 題、第 2 組第 2 題、第 1 組第 3 題、第 2 組第 3 題、第 2 組第 4 題。
  const steps: [Page, number, string][] = [
    [first, 1, 'A1'],
    [second, 1, 'B1'],
    [first, 2, 'A2'],
    [second, 2, 'B2'],
    [first, 3, 'A3'],
    [second, 3, 'B3'],
    [second, 4, 'B4'],
  ];
  for (const [student, questionNumber, answer] of steps) await submit(student, questionNumber, answer);

  const row3 = matrixRow(page, 3);
  await expect(row3.getByRole('cell').nth(0)).toContainText('已達上限（跳過）');
  await expect(row3.getByRole('cell').nth(0)).toContainText('第 1 組已達上限 2 題');
  await expect(row3.getByRole('cell').nth(1)).toContainText('最終第 1 位');
  await expect(row3.getByRole('cell').nth(1)).toContainText('遞補：第 1 組已達上限');
  const winners = ['第 1 組', '第 1 組', '第 2 組', '第 2 組'];
  for (const [index, winner] of winners.entries()) await expect(matrixRow(page, index + 1).getByRole('cell').last()).toHaveText(winner);

  // 第 1 組學生頁只看到自己的答案，沒有跳過與遞補的文字（005 FR-013）。
  await expect(card(first, 3)).toContainText('已送出');
  for (const word of ['已達上限', '遞補', '最終第']) {
    await expect(first.getByText(word, { exact: false })).toHaveCount(0);
    await expect(screen.getByText(word, { exact: false })).toHaveCount(0);
  }
});
