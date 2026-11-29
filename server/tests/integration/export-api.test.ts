import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type ExportPreview, type QuestionSet, QuestionSetSchema, type RestorePreview } from '@buzzer/shared';
import { afterEach, describe, expect, it } from 'vitest';
import type { CellGrid } from '../../src/guided-notes/cell-grid';
import { parseGuidedNotes } from '../../src/guided-notes/parser';
import { submissionEvent } from '../helpers/event-sample';
import { t2QuestionSet } from '../helpers/fake-question-set-repository';
import { FakeSpreadsheet, fixtureGrid, insertRow } from '../helpers/fake-spreadsheet';
import { TEST_SERVICE_ACCOUNT, createTestApp } from '../helpers/test-app';

const SPREADSHEET_ID = 'gsheet-t2';
const TEACHER = { sessionId: '0f1e2d3c-4b5a-4968-8776-655443322110' };

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

/** 以網格建立來自 Google 試算表的題目集（等同 001 匯入後保存的內容）。 */
function googleQuestionSet(grid: CellGrid, id: string): QuestionSet {
  const result = parseGuidedNotes(grid);
  if (!result.ok) throw new Error('解析失敗');
  return QuestionSetSchema.parse({
    schemaVersion: 1,
    id,
    name: 'T2 學習單',
    importedAt: '2026-11-29T05:00:00.000Z',
    source: { kind: 'google', spreadsheetId: SPREADSHEET_ID, spreadsheetTitle: '計算機概論基礎 學習單', sheetName: '學習單', sheetId: 0 },
    layout: result.layout,
    questions: result.questions,
    stats: result.stats,
    warnings: result.warnings,
  });
}

interface Setup {
  app: TestApp;
  sheet: FakeSpreadsheet;
  activityId: string;
}

/**
 * T2 的 Google 題目集、2 組的活動：第 1 題第 2 組先送出（成功）、第 1 組後送出；第 3 題第 1 組送出 `=1+1`；
 * 第 2、4 題沒有人送出。`ended` 為 false 時停在「搶答中」。
 */
async function setup(options: { ended?: boolean; googleEnabled?: boolean } = {}): Promise<Setup> {
  const grid = await fixtureGrid('T2-group.xlsx');
  const sheet = new FakeSpreadsheet(SPREADSHEET_ID, '計算機概論基礎 學習單', [{ name: '學習單', sheetId: 0, grid }]);
  const app = await createTestApp({
    spreadsheets: [sheet],
    ...(options.googleEnabled === false ? { googleStatus: { enabled: false, reason: 'NO_CREDENTIALS' } as const } : {}),
  });
  const set = googleQuestionSet(grid, '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d');
  await app.questionSets.save(set);
  const created = await app.teacher.post('/api/teacher/activities').send({ questionSetId: set.id, groups: ['第 1 組', '第 2 組'] });
  expect(created.status).toBe(201);
  const activityId = created.body.activity.id as string;
  await app.activities.changePhase(activityId, 'running', TEACHER);
  const events = [
    submissionEvent({ seq: 1, groupId: 'g2', questionNumber: 1, answers: ['CPU', '作業系統'], receivedAt: '2026-10-22T06:01:00.000Z' }),
    submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 1, answers: ['GPU', '韌體'], receivedAt: '2026-10-22T06:01:01.000Z' }),
    submissionEvent({ seq: 3, groupId: 'g1', questionNumber: 3, answers: ['=1+1'], receivedAt: '2026-10-22T06:01:02.000Z' }),
  ];
  for (const event of events) await app.activities.transact(activityId, () => ({ change: { event, broadcast: null }, result: null }));
  if (options.ended !== false) await app.activities.changePhase(activityId, 'ended', TEACHER);
  return { app, sheet, activityId };
}

describe('匯出到 Google 試算表與還原（004 US2、contracts/http-api.md）', () => {
  let current: Setup | null = null;
  afterEach(async () => {
    await current?.app.cleanup();
    current = null;
  });

  const api = (path: string) => `/api/teacher/activities/${current!.activityId}${path}`;
  const previewExport = async (): Promise<ExportPreview> => {
    const response = await current!.app.teacher.post(api('/export/preview')).send({});
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    return response.body.preview as ExportPreview;
  };
  const previewRestore = async (): Promise<RestorePreview> => {
    const response = await current!.app.teacher.post(api('/restore/preview')).send({});
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    return response.body.preview as RestorePreview;
  };

  it('狀態：已結束、Google 題目集時可以匯出；需要老師憑證', async () => {
    current = await setup();
    const response = await current.app.teacher.get(api('/export'));
    expect(response.status).toBe(200);
    expect(response.body.status).toEqual({
      available: true,
      reason: null,
      message: null,
      serviceAccountEmail: TEST_SERVICE_ACCOUNT,
      spreadsheetTitle: '計算機概論基礎 學習單',
      sheetName: '學習單',
      canRestore: false,
      history: [],
    });
    const { default: request } = await import('supertest');
    expect((await request(current.app.app).post(api('/export/preview')).send({})).status).toBe(401);
  });

  it('預覽只列作答格與不寫入的題目；確認後一次寫入，只改作答格（SC-001、FR-006～FR-010）', async () => {
    current = await setup();
    const preview = await previewExport();
    expect(preview.cells.map((cell) => [cell.a1, cell.label, cell.current, cell.next, cell.overwrites])).toEqual([
      ['H5', '（1）', null, 'CPU', false],
      ['H6', '（2）', null, '作業系統', false],
      ['G11', null, null, '=1+1', false],
    ]);
    expect(preview.skipped).toEqual([
      { questionNumber: 2, reason: '沒有組別送出' },
      { questionNumber: 4, reason: '沒有組別送出' },
    ]);
    expect(current.sheet.writes).toEqual([]);

    const before = current.sheet.read();
    const confirmed = await current.app.teacher.post(api('/export/confirm')).send({ planId: preview.planId });
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.result.cellCount).toBe(3);
    expect(current.sheet.writes).toHaveLength(1);
    expect(current.sheet.value('H5')).toBe('CPU');
    expect(current.sheet.value('H6')).toBe('作業系統');
    // RAW：公式也以文字保存（FR-009）。
    expect(current.sheet.value('G11')).toBe('=1+1');
    // 其他格子（含標籤格 G5、G6 與題號格）完全不變。
    const after = current.sheet.read().sheets[0]!.grid;
    const original = before.sheets[0]!.grid;
    for (let row = 1; row <= Math.max(after.lastRow, original.lastRow); row++) {
      for (let column = 1; column <= Math.max(after.lastColumn, original.lastColumn); column++) {
        const a1 = `${String.fromCharCode(64 + column)}${row}`;
        if (['H5', 'H6', 'G11'].includes(a1)) continue;
        expect(after.value(row, column), a1).toEqual(original.value(row, column));
      }
    }

    // 備份：第一次匯出前的原值與寫入的內容（D12）。
    const record = JSON.parse(await readFile(join(current.app.dataDir, 'exports', `${current.activityId}.json`), 'utf8'));
    expect(record).toMatchObject({ originals: { H5: null, H6: null, G11: null }, written: { H5: 'CPU', H6: '作業系統', G11: '=1+1' } });
    expect((await current.app.teacher.get(api('/export'))).body.status.canRestore).toBe(true);

    // 計畫用過即失效。
    const again = await current.app.teacher.post(api('/export/confirm')).send({ planId: preview.planId });
    expect(again.status).toBe(404);
    expect(again.body.error.code).toBe('EXPORT_PLAN_NOT_FOUND');
  });

  it('插入一列後停止匯出，指出哪一題哪一格，試算表沒有任何改變（SC-002）', async () => {
    current = await setup();
    current.sheet.sheet().grid = insertRow(current.sheet.sheet().grid, 1);
    const response = await current.app.teacher.post(api('/export/preview')).send({});
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EXPORT_MISMATCH');
    expect(response.body.error.details.differences[0].message).toBe('第 1 題的題號格：匯入時是 B5，現在是 B6。');
    expect(current.sheet.writes).toEqual([]);
  });

  it('連續匯出兩次與匯出一次相同；還原預覽標出人工修改，確認後回到第一次匯出前；再匯出也相同（SC-003、FR-011～FR-013）', async () => {
    current = await setup();
    current.sheet.edit({ H6: '老師原本寫的' });
    const first = await previewExport();
    expect(first.cells.find((cell) => cell.a1 === 'H6')).toMatchObject({ current: '老師原本寫的', overwrites: true });
    await current.app.teacher.post(api('/export/confirm')).send({ planId: first.planId }).expect(200);
    const afterFirst = current.sheet.read().sheets[0]!.grid;

    const second = await previewExport();
    expect(second.cells.every((cell) => !cell.overwrites && cell.current === cell.next)).toBe(true);
    await current.app.teacher.post(api('/export/confirm')).send({ planId: second.planId }).expect(200);
    expect(current.sheet.read().sheets[0]!.grid).toEqual(afterFirst);

    // 匯出後老師手動改了 H5。
    current.sheet.edit({ H5: 'CPU（老師改過）' });
    const restore = await previewRestore();
    expect(restore.modifiedCount).toBe(1);
    expect(restore.cells).toEqual([
      { a1: 'H5', current: 'CPU（老師改過）', written: 'CPU', original: null, modified: true },
      { a1: 'H6', current: '作業系統', written: '作業系統', original: '老師原本寫的', modified: false },
      { a1: 'G11', current: '=1+1', written: '=1+1', original: null, modified: false },
    ]);
    await current.app.teacher.post(api('/restore/confirm')).send({ planId: restore.planId }).expect(200);
    expect([current.sheet.value('H5'), current.sheet.value('H6'), current.sheet.value('G11')]).toEqual([null, '老師原本寫的', null]);
    expect((await current.app.teacher.post(api('/restore/preview')).send({})).body.error.code).toBe('NOTHING_TO_RESTORE');

    // 還原後再匯出：與只匯出一次相同。
    const third = await previewExport();
    await current.app.teacher.post(api('/export/confirm')).send({ planId: third.planId }).expect(200);
    expect(current.sheet.read().sheets[0]!.grid).toEqual(afterFirst);
    const status = (await current.app.teacher.get(api('/export'))).body.status;
    expect(status.history.map((entry: { kind: string }) => entry.kind)).toEqual(['export', 'export', 'restore', 'export']);
  });

  it('服務帳號沒有編輯權限：回覆權限錯誤與服務帳號 email，試算表沒有改變，備份仍在', async () => {
    current = await setup();
    const preview = await previewExport();
    current.sheet.failNextWrite = 403;
    const response = await current.app.teacher.post(api('/export/confirm')).send({ planId: preview.planId });
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('EXPORT_PERMISSION_DENIED');
    expect(response.body.error.hint).toContain(TEST_SERVICE_ACCOUNT);
    expect(response.body.error.hint).toContain('編輯者');
    expect(current.sheet.value('H5')).toBeNull();
    const record = JSON.parse(await readFile(join(current.app.dataDir, 'exports', `${current.activityId}.json`), 'utf8'));
    expect(record.written).toBeNull();

    // 其他寫入失敗：502，提示備份已保存。
    const retry = await previewExport();
    current.sheet.failNextWrite = 500;
    const failed = await current.app.teacher.post(api('/export/confirm')).send({ planId: retry.planId });
    expect(failed.status).toBe(502);
    expect(failed.body.error.code).toBe('EXPORT_WRITE_FAILED');

    // 寫入失敗後（可能只寫了一部分）可以還原：回到寫入前的內容。
    expect((await current.app.teacher.get(api('/export'))).body.status.canRestore).toBe(true);
    const restore = await previewRestore();
    expect(restore.cells.map((cell) => cell.a1)).toEqual(['H5', 'H6', 'G11']);
    current.sheet.edit({ H5: '寫到一半的答案' });
    const again = await previewRestore();
    await current.app.teacher.post(api('/restore/confirm')).send({ planId: again.planId }).expect(200);
    expect([current.sheet.value('H5'), current.sheet.value('H6'), current.sheet.value('G11')]).toEqual([null, null, null]);
  });

  it('預覽之後、確認之前作答格被人工修改：備份的是確認當下的內容，還原後回到修改後的內容', async () => {
    current = await setup();
    const preview = await previewExport();
    expect(preview.cells.find((cell) => cell.a1 === 'H6')).toMatchObject({ current: null });
    current.sheet.edit({ H6: '預覽後才寫的' });
    await current.app.teacher.post(api('/export/confirm')).send({ planId: preview.planId }).expect(200);
    expect(current.sheet.value('H6')).toBe('作業系統');
    const restore = await previewRestore();
    await current.app.teacher.post(api('/restore/confirm')).send({ planId: restore.planId }).expect(200);
    expect(current.sheet.value('H6')).toBe('預覽後才寫的');
  });

  it('預覽之後、確認之前版面被改動：停止寫入，試算表沒有任何改變（Q11）', async () => {
    current = await setup();
    const preview = await previewExport();
    current.sheet.sheet().grid = insertRow(current.sheet.sheet().grid, 1);
    const response = await current.app.teacher.post(api('/export/confirm')).send({ planId: preview.planId });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EXPORT_MISMATCH');
    expect(current.sheet.writes).toEqual([]);
  });

  it('006：匯出後判錯或取消判錯時提醒重新匯出；重新匯出或還原後不再提醒（006 FR-010、research R-09）', async () => {
    current = await setup();
    const judge = (action: 'mark-wrong' | 'undo', seq: number) => {
      current!.app.advance(1_000);
      const event = { kind: 'judgment', seq, at: current!.app.clock().toISOString(), questionNumber: 1, groupId: 'g2', action, by: { kind: 'teacher', teacherSessionId: TEACHER.sessionId } } as const;
      return current!.app.activities.transact(current!.activityId, () => ({ change: { event, broadcast: null }, result: null }));
    };
    const status = async () => (await current!.app.teacher.get(api('/export'))).body.status as { resultsChangedSinceExport?: true };
    const exportNow = async () => {
      current!.app.advance(1_000);
      const preview = await previewExport();
      expect((await current!.app.teacher.post(api('/export/confirm')).send({ planId: preview.planId })).status).toBe(200);
      return preview;
    };

    // 還沒匯出過：判錯也不提醒
    await judge('mark-wrong', 4);
    expect(await status()).not.toHaveProperty('resultsChangedSinceExport');
    // 匯出（第 1 題已由第 1 組遞補）後沒有新的判錯：不提醒
    const first = await exportNow();
    expect(first.cells.slice(0, 2).map((cell) => cell.next)).toEqual(['GPU', '韌體']);
    expect(await status()).not.toHaveProperty('resultsChangedSinceExport');
    // 匯出後取消判錯：提醒
    await judge('undo', 5);
    expect((await status()).resultsChangedSinceExport).toBe(true);
    // 重新匯出：不再提醒，寫入的是取消後的結果
    const second = await exportNow();
    expect(second.cells.slice(0, 2).map((cell) => cell.next)).toEqual(['CPU', '作業系統']);
    expect(await status()).not.toHaveProperty('resultsChangedSinceExport');
    // 再判錯之後還原：試算表已經沒有結果，不提醒
    await judge('mark-wrong', 6);
    expect((await status()).resultsChangedSinceExport).toBe(true);
    current.app.advance(1_000);
    const restore = await previewRestore();
    expect((await current.app.teacher.post(api('/restore/confirm')).send({ planId: restore.planId })).status).toBe(200);
    expect(await status()).not.toHaveProperty('resultsChangedSinceExport');
  });

  it('還沒結束、Google 停用時不能匯出；沒有匯出過不能還原', async () => {
    current = await setup({ ended: false });
    const notEnded = await current.app.teacher.post(api('/export/preview')).send({});
    expect([notEnded.status, notEnded.body.error.code]).toEqual([409, 'ACTIVITY_NOT_ENDED']);
    expect((await current.app.teacher.get(api('/export'))).body.status).toMatchObject({ available: false, reason: 'NOT_ENDED' });
    await current.app.cleanup();

    current = await setup({ googleEnabled: false });
    const disabled = await current.app.teacher.post(api('/export/preview')).send({});
    expect([disabled.status, disabled.body.error.code]).toEqual([409, 'GOOGLE_DISABLED']);
    expect((await current.app.teacher.get(api('/export'))).body.status).toMatchObject({ available: false, reason: 'GOOGLE_DISABLED', serviceAccountEmail: null });
    await current.app.cleanup();

    current = await setup();
    const nothing = await current.app.teacher.post(api('/restore/preview')).send({});
    expect([nothing.status, nothing.body.error.code]).toEqual([409, 'NOTHING_TO_RESTORE']);
    const missing = await current.app.teacher.post('/api/teacher/activities/00000000-0000-4000-8000-999999999999/export/preview').send({});
    expect(missing.body.error.code).toBe('ACTIVITY_NOT_FOUND');
  });

  it('.xlsx 題目集（v0.7 之前的舊資料）：不提供匯出（E4-4 延期）', async () => {
    const app = await createTestApp();
    current = { app, sheet: new FakeSpreadsheet('x', 'x', []), activityId: '' };
    const set = t2QuestionSet();
    expect(set.source.kind).toBe('xlsx');
    await app.questionSets.save(set);
    const created = await app.teacher.post('/api/teacher/activities').send({ questionSetId: set.id, groups: ['第 1 組', '第 2 組'] });
    expect(created.status).toBe(201);
    current.activityId = created.body.activity.id;
    await app.activities.changePhase(current.activityId, 'running', TEACHER);
    await app.activities.changePhase(current.activityId, 'ended', TEACHER);
    const response = await app.teacher.post(api('/export/preview')).send({});
    expect([response.status, response.body.error.code]).toEqual([409, 'EXPORT_NOT_GOOGLE']);
    const status = (await app.teacher.get(api('/export'))).body.status;
    expect(status).toMatchObject({ available: false, reason: 'NOT_GOOGLE', spreadsheetTitle: null });
    expect(status.message).toContain('延期');
  });
});
