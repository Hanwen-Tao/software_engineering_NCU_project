import { type Page, expect, test } from '@playwright/test';
import { enterTeacherPin } from './helpers/teacher';

/** 老師建立活動並停在控制頁，回傳活動代碼。 */
async function createActivity(page: Page, name: string): Promise<string> {
  await page.goto('/teacher/activities/new');
  await enterTeacherPin(page);
  await page.getByLabel('題目集').selectOption({ label: 'T2-group - 學習單（4 題）' });
  await page.getByLabel('活動名稱').fill(name);
  await page.getByRole('button', { name: '建立活動' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  return (await page.getByText(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u).textContent()) ?? '';
}

/** 學生分頁：輸入代碼、選組，等到等待畫面。 */
async function joinAsStudent(page: Page, code: string, group: string): Promise<void> {
  await page.goto('/student');
  await page.getByLabel('活動代碼').fill(code.toLowerCase());
  await page.getByRole('button', { name: '下一步' }).click();
  await page.getByRole('button', { name: group }).click();
  await expect(page.getByRole('heading', { name: '等待老師開始' })).toBeVisible();
}

// 002 的完整流程（quickstart）。題目集由 scripts/seed-question-set.mjs 放入（T2：4 題）。
// 同一個瀏覽器環境中每個分頁有自己的 sessionStorage，所以老師、學生與大螢幕可以開在同一個 context。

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

test('4 個學生分頁分別加入 4 組；老師看到線上人數；重新整理後組別不變；離開後人數減少', async ({ page, context }) => {
  const code = await createActivity(page, `E2E 加入 ${Date.now()}`);
  const presence = page.getByRole('list', { name: '各組線上人數' });

  const students: Page[] = [];
  for (const group of ['第 1 組', '第 2 組', '第 3 組', '第 4 組']) {
    const student = await context.newPage();
    await joinAsStudent(student, code, group);
    await expect(student.getByText(group, { exact: true })).toBeVisible();
    await expect(student.getByRole('button', { name: /開始|結束/ })).toHaveCount(0);
    students.push(student);
  }
  for (const group of ['第 1 組', '第 2 組', '第 3 組', '第 4 組']) {
    await expect(presence.getByRole('listitem').filter({ hasText: group })).toContainText('線上 1 個頁面');
  }

  const second = students[1]!;
  await second.reload();
  await expect(second.getByRole('heading', { name: '等待老師開始' })).toBeVisible();
  await expect(second.getByText('第 2 組', { exact: true })).toBeVisible();
  await expect(presence.getByRole('listitem').filter({ hasText: '第 2 組' })).toContainText('線上 1 個頁面');

  await students[0]!.getByRole('button', { name: '離開活動' }).click();
  await expect(students[0]!.getByLabel('活動代碼')).toBeVisible();
  await expect(presence.getByRole('listitem').filter({ hasText: '第 1 組' })).toContainText('線上 0 個頁面');
});

test('老師開始與結束：確認對話方塊、兩個老師分頁與兩組學生都同步，學生看到題號列表與「搶答已結束」', async ({ page, context }) => {
  const code = await createActivity(page, `E2E 階段 ${Date.now()}`);
  const otherTeacher = await context.newPage();
  await otherTeacher.goto(page.url());
  await enterTeacherPin(otherTeacher);
  await expect(otherTeacher.getByRole('button', { name: '開始' })).toBeEnabled();

  const students: Page[] = [];
  for (const group of ['第 1 組', '第 1 組', '第 2 組', '第 2 組']) {
    const student = await context.newPage();
    await joinAsStudent(student, code, group);
    students.push(student);
  }

  // 按 Esc 取消：不切換。
  await page.getByRole('button', { name: '開始' }).click();
  const startDialog = page.getByRole('dialog', { name: '要切換到「搶答中」嗎？' });
  await expect(startDialog).toContainText('開始搶答後，學生就可以作答，不能回到準備中。');
  await expect(startDialog).toContainText('切換後不能復原。');
  await expect(startDialog.getByRole('button', { name: '取消' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(startDialog).toBeHidden();
  await expect(page.getByRole('button', { name: '開始' })).toBeEnabled();

  await page.getByRole('button', { name: '開始' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  for (const teacher of [page, otherTeacher]) {
    await expect(teacher.getByRole('button', { name: '開始' })).toBeDisabled();
    await expect(teacher.getByRole('button', { name: '結束' })).toBeEnabled();
    await expect(teacher.getByRole('list', { name: '階段紀錄' })).toContainText('準備中 → 搶答中');
  }
  for (const student of students) {
    await expect(student.getByRole('heading', { name: '搶答進行中' })).toBeVisible();
    const questions = student.getByRole('list', { name: '本回合的題目' }).getByRole('listitem');
    await expect(questions).toHaveCount(4);
    await expect(questions.first()).toContainText('題組（2 小題）');
  }

  await otherTeacher.getByRole('button', { name: '結束' }).click();
  await expect(otherTeacher.getByRole('dialog', { name: '要切換到「已結束」嗎？' })).toContainText('結束後所有作答都不再接受，不能重新開始。');
  await otherTeacher.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  for (const teacher of [page, otherTeacher]) {
    await expect(teacher.getByRole('button', { name: '結束' })).toBeDisabled();
    await expect(teacher.getByRole('button', { name: '開始' })).toBeDisabled();
    await expect(teacher.getByRole('list', { name: '階段紀錄' })).toContainText('搶答中 → 已結束');
  }
  for (const student of students) {
    await expect(student.getByRole('heading', { name: '搶答已結束' })).toBeVisible();
  }
});

test('完整流程：4 組學生與大螢幕 → 開始 → 每個學生頁重新整理 10 次仍是原本組別 → 中途加入 → 第二個老師分頁 → 結束（T083）', async ({ page, context }) => {
  test.slow();
  const code = await createActivity(page, `E2E 完整 ${Date.now()}`);
  const groups = ['第 1 組', '第 2 組', '第 3 組', '第 4 組'];
  const students: Page[] = [];
  for (const group of groups) {
    const student = await context.newPage();
    await joinAsStudent(student, code, group);
    students.push(student);
  }

  const screen = await context.newPage();
  await screen.goto('/');
  await screen.getByRole('link', { name: /大螢幕/ }).click();
  await screen.getByLabel('活動代碼').fill(code.toLowerCase());
  await screen.getByRole('button', { name: '顯示' }).click();
  await expect(screen).toHaveURL(new RegExp(`/screen/${code}$`, 'u'));
  await expect(screen.getByText(code, { exact: true })).toBeVisible();
  await expect(screen.getByText('準備中')).toBeVisible();
  await expect(screen.getByRole('list', { name: '組別' }).getByRole('listitem')).toHaveText(groups);
  await expect(screen.getByRole('button')).toHaveCount(0);

  await page.getByRole('button', { name: '開始' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  await expect(screen.getByText('搶答中')).toBeVisible();
  for (const student of students) {
    await expect(student.getByRole('heading', { name: '搶答進行中' })).toBeVisible();
  }

  // SC-003：每個學生頁重新整理 10 次，每次都回到原本的組別與目前階段。
  for (const [index, student] of students.entries()) {
    for (let time = 0; time < 10; time += 1) {
      await student.reload();
      await expect(student.getByRole('heading', { name: '搶答進行中' })).toBeVisible();
      await expect(student.getByText(groups[index]!, { exact: true })).toBeVisible();
    }
  }
  const presence = page.getByRole('list', { name: '各組線上人數' });
  for (const group of groups) {
    await expect(presence.getByRole('listitem').filter({ hasText: group })).toContainText('線上 1 個頁面');
  }

  // 搶答中才加入的學生頁直接看到「搶答中」。
  const late = await context.newPage();
  await late.goto('/student');
  await late.getByLabel('活動代碼').fill(code);
  await late.getByRole('button', { name: '下一步' }).click();
  await late.getByRole('button', { name: '第 3 組' }).click();
  await expect(late.getByRole('heading', { name: '搶答進行中' })).toBeVisible();
  await expect(late.getByRole('list', { name: '本回合的題目' }).getByRole('listitem')).toHaveCount(4);

  // 重新整理大螢幕不必再輸入代碼。
  await screen.reload();
  await expect(screen.getByText('搶答中')).toBeVisible();

  const otherTeacher = await context.newPage();
  await otherTeacher.goto(page.url());
  await enterTeacherPin(otherTeacher);
  await expect(otherTeacher.getByText('搶答中', { exact: true })).toBeVisible();

  await otherTeacher.getByRole('button', { name: '結束' }).click();
  await otherTeacher.getByRole('dialog').getByRole('button', { name: '確定' }).click();
  for (const student of [...students, late]) {
    await expect(student.getByRole('heading', { name: '搶答已結束' })).toBeVisible();
  }
  await expect(screen.getByText('已結束', { exact: true })).toBeVisible();
  await expect(page.getByText('已結束', { exact: true })).toBeVisible();
});

test('學生輸入不存在的代碼時顯示找不到', async ({ page }) => {
  await page.goto('/student');
  await page.getByLabel('活動代碼').fill('ZZZZZZ');
  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.getByRole('alert')).toContainText('找不到這個活動代碼');
});
