import { readFile } from 'node:fs/promises';
import { type Page, expect, test } from '@playwright/test';
import { changePhase, createActivity, joinAsStudent } from './helpers/activity';

// 004 結果與匯出（tasks T029）：老師加兩組學生與大螢幕，跨頁面同步（憲章原則六）。

/** 學生頁某一題的作答卡片。 */
const card = (page: Page, questionNumber: number) =>
  page.getByRole('list', { name: '本回合的題目' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: new RegExp(`^第 ${questionNumber} 題`, 'u') }) });

async function submitSingle(page: Page, questionNumber: number, answer: string): Promise<void> {
  await card(page, questionNumber).getByLabel(`第 ${questionNumber} 題 答案`).fill(answer);
  await card(page, questionNumber).getByRole('button', { name: '送出' }).click();
  await expect(card(page, questionNumber)).toContainText('已送出');
}

const resultOf = (page: Page, questionNumber: number) => page.getByRole('list', { name: '每題結果' }).getByLabel(`第 ${questionNumber} 題`, { exact: true });

test('大螢幕搶答中只顯示已送出組數；結束後三種畫面顯示結果，學生與大螢幕沒有非成功組的答案；下載 CSV', async ({ page, context }) => {
  const code = await createActivity(page, `E2E 結果 ${Date.now()}`, { groupCount: 2 });
  const [first, second, screen] = [await context.newPage(), await context.newPage(), await context.newPage()];
  await joinAsStudent(first, code, '第 1 組');
  await joinAsStudent(second, code, '第 2 組');
  await screen.goto(`/screen/${code}`);
  await expect(screen.getByText('等待老師開始')).toBeVisible();
  await changePhase(page, '開始');

  const counts = screen.getByRole('list', { name: '已送出組數' });
  await expect(counts.getByLabel('第 3 題')).toContainText('已送出 0 組');
  await submitSingle(second, 3, 'WINNER-ANSWER');
  await expect(counts.getByLabel('第 3 題')).toContainText('已送出 1 組', { timeout: 1_000 });
  await submitSingle(first, 3, 'LOSER-ANSWER');
  await expect(counts.getByLabel('第 3 題')).toContainText('已送出 2 組', { timeout: 1_000 });
  // 搶答中大螢幕沒有答案（FR-021）。
  await expect(screen.getByText('WINNER-ANSWER')).toHaveCount(0);

  await changePhase(page, '結束');
  // 老師的結果區：成功組與所有組的答案（FR-001）。
  const teacherResult = page.getByRole('list', { name: '結果' }).getByLabel('第 3 題', { exact: true });
  await expect(teacherResult).toContainText('成功組：第 2 組');
  await expect(teacherResult).toContainText('LOSER-ANSWER');
  await expect(page.getByRole('list', { name: '結果' }).getByLabel('第 1 題', { exact: true })).toContainText('沒有組別送出');

  // 學生與大螢幕 1 秒內自動切到結果；第 1 組只看到自己的順位，沒有自己被比下去的答案（FR-002、FR-022）。
  for (const viewer of [first, screen]) {
    await expect(resultOf(viewer, 3)).toContainText('成功組：第 2 組', { timeout: 1_000 });
    await expect(resultOf(viewer, 3)).toContainText('WINNER-ANSWER');
    await expect(resultOf(viewer, 3)).toContainText('第 2 位：第 1 組');
    await expect(resultOf(viewer, 3)).not.toContainText('LOSER-ANSWER');
  }
  await expect(screen.getByText('LOSER-ANSWER')).toHaveCount(0);

  // 重新整理後直接看到結果。
  await second.reload();
  await expect(resultOf(second, 3)).toContainText('成功組：第 2 組（本組）');

  // T2 seed 是 .xlsx 題目集：只提供 CSV（E4-4 延期）。
  await expect(page.getByText(/延期/u)).toBeVisible();
  // 記錄畫面交給瀏覽器的檔名：測試用的 headless Chromium 對非 ASCII 的 download 屬性一律回報「download」，
  // 一般的 Chrome、Edge 會使用這個檔名，所以檢查畫面設定的檔名。
  await page.evaluate(`(() => { const o = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__names = [...(window.__names || []), this.download]; o.call(this); }; })()`);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '下載 CSV' }).click()]);
  const names = (await page.evaluate('window.__names')) as string[];
  expect(names).toHaveLength(1);
  expect(names[0]).toMatch(/^E2E 結果 \d+-結果\.csv$/u);
  const path = await download.path();
  const text = await readFile(path, 'utf8');
  expect(text.startsWith('﻿題號,小題,組別,答案,原始順位,最終順位,是否成功,送出時間,說明\r\n')).toBe(true);
  expect(text).toMatch(/3,,第 2 組,WINNER-ANSWER,1,1,是,\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00,\r\n/u);
  expect(text).toContain('1,,,,,,,,沒有組別送出');
});
