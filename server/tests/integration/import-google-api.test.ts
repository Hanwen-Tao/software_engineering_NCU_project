import { ImportPreviewSchema, QuestionSetSchema, QuestionSetSummarySchema } from '@buzzer/shared';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import type { SpreadsheetData } from '../../src/guided-notes/google-sheets-source';
import { httpError, t2SheetsResponse } from '../helpers/google-fake';
import { TEST_SERVICE_ACCOUNT, createTestApp } from '../helpers/test-app';

const SPREADSHEET_ID = '1AbC-xyz_0123456789';
const URL_BASE = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/edit`;
const MINUTE = 60 * 1000;

/** 三張工作表：沒有表頭的「說明」、T2 的「學習單」（gid 0）、T2 的副本「第二單元」（gid 123）。 */
function threeSheets(): SpreadsheetData {
  const t2 = t2SheetsResponse();
  const sheet = t2.sheets?.[0];
  if (sheet === undefined) throw new Error('T2 測試資料缺少工作表');
  return {
    properties: { title: '計算機概論基礎 學習單' },
    sheets: [
      { properties: { sheetId: 5, title: '說明', index: 0 }, data: [{ rowData: [{ values: [{ effectiveValue: { stringValue: '請先閱讀課文' }, formattedValue: '請先閱讀課文' }] }] }] },
      { ...sheet, properties: { sheetId: 0, title: '學習單', index: 1 } },
      { ...structuredClone(sheet), properties: { sheetId: 123, title: '第二單元', index: 2 } },
    ],
  };
}

function noHeaderSheets(): SpreadsheetData {
  return {
    properties: { title: '沒有表頭' },
    sheets: [{ properties: { sheetId: 0, title: '工作表1', index: 0 }, data: [{ rowData: [{ values: [{ effectiveValue: { stringValue: '只有標題' } }] }] }] }],
  };
}

describe('Google 匯入 API（contracts/teacher-api.md）', () => {
  let cleanup: (() => Promise<void>) | null = null;
  const responses: string[] = [];

  async function setup(options: Parameters<typeof createTestApp>[0] = {}) {
    const testApp = await createTestApp(options);
    cleanup = testApp.cleanup;
    const record = (res: request.Response) => {
      responses.push(res.text);
      return res;
    };
    return {
      ...testApp,
      get: async (path: string) => record(await request(testApp.app).get(path)),
      post: async (path: string, body?: object) => record(await request(testApp.app).post(path).send(body)),
      put: async (path: string, body: object) => record(await request(testApp.app).put(path).send(body)),
      del: async (path: string) => record(await request(testApp.app).delete(path)),
    };
  }

  afterEach(async () => {
    await cleanup?.();
    cleanup = null;
  });

  describe('capabilities', () => {
    it('啟用時回傳服務帳號 email 與 .xlsx 上限', async () => {
      const api = await setup();
      const res = await api.get('/api/teacher/imports/capabilities');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ google: { enabled: true, serviceAccountEmail: TEST_SERVICE_ACCOUNT }, xlsx: { maxBytes: 5242880 } });
    });

    it('停用時說明原因與下一步', async () => {
      const api = await setup({ googleStatus: { enabled: false, reason: 'CREDENTIALS_FILE_MISSING' } });
      const res = await api.get('/api/teacher/imports/capabilities');
      expect(res.body.google).toMatchObject({ enabled: false, reason: 'CREDENTIALS_FILE_MISSING' });
      expect(res.body.google.message).toMatch(/金鑰檔/);
      expect(res.body.google.hint).toMatch(/\.xlsx/);
    });
  });

  describe('POST /api/teacher/imports/google', () => {
    it('T2 預覽成功：4 題、預設工作表「學習單」、建議名稱', async () => {
      const api = await setup();
      const res = await api.post('/api/teacher/imports/google', { url: `${URL_BASE}#gid=0` });
      expect(res.status).toBe(200);
      const preview = ImportPreviewSchema.parse(res.body);
      expect(preview.source).toEqual({ kind: 'google', spreadsheetId: SPREADSHEET_ID, title: '計算機概論基礎 學習單' });
      expect(preview.sheets).toEqual([{ name: '學習單', hidden: false, hasHeader: true }]);
      expect(preview.selectedSheet).toBe('學習單');
      expect(preview.defaultName).toBe('計算機概論基礎 學習單 - 學習單');
      expect(preview.expiresAt).toBe('2026-10-22T06:30:00.000Z');
      expect(preview.result.ok && preview.result.stats).toEqual({ questionCount: 4, singleCount: 2, groupCount: 2, answerCellCount: 6 });
      expect(api.googleCalls).toHaveLength(1);
    });

    it('沒有 gid 時預選第一個找得到表頭的工作表', async () => {
      const api = await setup({ respond: async () => threeSheets() });
      const res = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      expect(res.body.selectedSheet).toBe('學習單');
      expect(res.body.sheets).toEqual([
        { name: '說明', hidden: false, hasHeader: false },
        { name: '學習單', hidden: false, hasHeader: true },
        { name: '第二單元', hidden: false, hasHeader: true },
      ]);
    });

    it('網址帶 gid 時預選該工作表；找不到該 gid 時改選第一個有表頭的', async () => {
      const api = await setup({ respond: async () => threeSheets() });
      expect((await api.post('/api/teacher/imports/google', { url: `${URL_BASE}#gid=123` })).body.selectedSheet).toBe('第二單元');
      expect((await api.post('/api/teacher/imports/google', { url: `${URL_BASE}?gid=999#gid=999` })).body.selectedSheet).toBe('學習單');
    });

    it('所有工作表都找不到表頭：選第一個，預覽顯示錯誤（不是 HTTP 錯誤）', async () => {
      const api = await setup({ respond: async () => noHeaderSheets() });
      const res = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      expect(res.status).toBe(200);
      expect(res.body.selectedSheet).toBe('工作表1');
      expect(res.body.result).toMatchObject({ ok: false, errors: [{ code: 'HEADER_NOT_FOUND' }] });
    });

    it('INVALID_URL：附正確網址範例', async () => {
      const api = await setup();
      const res = await api.post('/api/teacher/imports/google', { url: 'https://docs.google.com/document/d/abc/edit' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_URL');
      expect(res.body.error.hint).toContain('https://docs.google.com/spreadsheets/d/');
      expect(api.googleCalls).toHaveLength(0);
    });

    it('缺少 url → VALIDATION_ERROR', async () => {
      const api = await setup();
      const res = await api.post('/api/teacher/imports/google', {});
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('GOOGLE_DISABLED', async () => {
      const api = await setup({ googleStatus: { enabled: false, reason: 'NO_CREDENTIALS' } });
      const res = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('GOOGLE_DISABLED');
      expect(res.body.error.hint).toMatch(/\.xlsx/);
    });

    it('SPREADSHEET_NOT_ACCESSIBLE：details 與 hint 含服務帳號 email', async () => {
      const api = await setup({
        respond: async () => {
          throw httpError(403);
        },
      });
      const res = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      expect(res.status).toBe(403);
      expect(res.body.error).toMatchObject({ code: 'SPREADSHEET_NOT_ACCESSIBLE', details: { serviceAccountEmail: TEST_SERVICE_ACCOUNT } });
      expect(res.body.error.hint).toContain(TEST_SERVICE_ACCOUNT);
    });

    it('GOOGLE_TIMEOUT', async () => {
      const api = await setup({ respond: () => new Promise(() => {}), googleTimeoutMs: 20 });
      const res = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      expect(res.status).toBe(504);
      expect(res.body.error.code).toBe('GOOGLE_TIMEOUT');
    });

    it('GOOGLE_UNAVAILABLE', async () => {
      const api = await setup({
        respond: async () => {
          throw httpError(500);
        },
      });
      const res = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      expect(res.status).toBe(502);
      expect(res.body.error.code).toBe('GOOGLE_UNAVAILABLE');
    });
  });

  describe('切換工作表與取消', () => {
    it('切換工作表以快照重新解析，不再呼叫 Google；到期時間重新計算', async () => {
      const api = await setup({ respond: async () => threeSheets() });
      const first = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      api.advance(10 * MINUTE);
      const res = await api.put(`/api/teacher/imports/${first.body.previewId}/selected-sheet`, { sheetName: '說明' });
      expect(res.status).toBe(200);
      expect(res.body.previewId).toBe(first.body.previewId);
      expect(res.body.selectedSheet).toBe('說明');
      expect(res.body.result.ok).toBe(false);
      expect(res.body.expiresAt).toBe('2026-10-22T06:40:00.000Z');
      expect(api.googleCalls).toHaveLength(1);
    });

    it('SHEET_NOT_FOUND 與 PREVIEW_NOT_FOUND', async () => {
      const api = await setup();
      const first = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      const missingSheet = await api.put(`/api/teacher/imports/${first.body.previewId}/selected-sheet`, { sheetName: '不存在' });
      expect(missingSheet.status).toBe(404);
      expect(missingSheet.body.error.code).toBe('SHEET_NOT_FOUND');
      const missingPreview = await api.put('/api/teacher/imports/00000000-0000-4000-8000-999999999999/selected-sheet', { sheetName: '學習單' });
      expect(missingPreview.status).toBe(404);
      expect(missingPreview.body.error.code).toBe('PREVIEW_NOT_FOUND');
    });

    it('取消回傳 204，重複取消也是 204；取消後預覽不存在', async () => {
      const api = await setup();
      const first = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      expect((await api.del(`/api/teacher/imports/${first.body.previewId}`)).status).toBe(204);
      expect((await api.del(`/api/teacher/imports/${first.body.previewId}`)).status).toBe(204);
      const res = await api.post('/api/teacher/question-sets', { previewId: first.body.previewId });
      expect(res.body.error.code).toBe('PREVIEW_NOT_FOUND');
      expect((await api.get('/api/teacher/question-sets')).body).toEqual({ items: [] });
    });
  });

  describe('POST /api/teacher/question-sets', () => {
    it('建立回傳 201 與摘要，出現在清單，完整內容符合 schema', async () => {
      const api = await setup();
      const preview = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      api.advance(5 * MINUTE);
      const res = await api.post('/api/teacher/question-sets', { previewId: preview.body.previewId });
      expect(res.status).toBe(201);
      const summary = QuestionSetSummarySchema.parse(res.body);
      expect(summary).toMatchObject({
        name: '計算機概論基礎 學習單 - 學習單',
        importedAt: '2026-10-22T06:05:00.000Z',
        sourceKind: 'google',
        sourceTitle: '計算機概論基礎 學習單',
        sheetName: '學習單',
        questionCount: 4,
        groupCount: 2,
      });

      const list = await api.get('/api/teacher/question-sets');
      expect(list.body.items).toEqual([summary]);
      const full = QuestionSetSchema.parse((await api.get(`/api/teacher/question-sets/${summary.id}`)).body);
      expect(full.source).toEqual({ kind: 'google', spreadsheetId: SPREADSHEET_ID, spreadsheetTitle: '計算機概論基礎 學習單', sheetName: '學習單', sheetId: 0 });
      expect(full.questions.map((question) => question.number)).toEqual([1, 2, 3, 4]);
    });

    it('同一個預覽不能建立兩次', async () => {
      const api = await setup();
      const preview = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      expect((await api.post('/api/teacher/question-sets', { previewId: preview.body.previewId })).status).toBe(201);
      const second = await api.post('/api/teacher/question-sets', { previewId: preview.body.previewId });
      expect(second.status).toBe(404);
      expect(second.body.error.code).toBe('PREVIEW_NOT_FOUND');
    });

    it('解析失敗的預覽 → PREVIEW_HAS_ERRORS，預覽仍保留', async () => {
      const api = await setup({ respond: async () => noHeaderSheets() });
      const preview = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      const res = await api.post('/api/teacher/question-sets', { previewId: preview.body.previewId });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('PREVIEW_HAS_ERRORS');
      expect((await api.put(`/api/teacher/imports/${preview.body.previewId}/selected-sheet`, { sheetName: '工作表1' })).status).toBe(200);
    });

    it('預覽超過 30 分鐘 → PREVIEW_NOT_FOUND', async () => {
      const api = await setup();
      const preview = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      api.advance(31 * MINUTE);
      const res = await api.post('/api/teacher/question-sets', { previewId: preview.body.previewId });
      expect(res.body.error.code).toBe('PREVIEW_NOT_FOUND');
      expect(res.body.error.hint).toMatch(/30 分鐘/);
    });

    it('自訂名稱去除前後空白；空白名稱 → VALIDATION_ERROR', async () => {
      const api = await setup();
      const preview = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      const blank = await api.post('/api/teacher/question-sets', { previewId: preview.body.previewId, name: '   ' });
      expect(blank.status).toBe(400);
      expect(blank.body.error.code).toBe('VALIDATION_ERROR');
      const res = await api.post('/api/teacher/question-sets', { previewId: preview.body.previewId, name: '  第三週學習單 ' });
      expect(res.body.name).toBe('第三週學習單');
    });

    it('同名題目集的預設名稱加上匯入時間（台北時間）', async () => {
      const api = await setup({ start: '2026-10-22T06:30:00.000Z' });
      const first = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      await api.post('/api/teacher/question-sets', { previewId: first.body.previewId });

      const second = await api.post('/api/teacher/imports/google', { url: URL_BASE });
      expect(second.body.defaultName).toBe('計算機概論基礎 學習單 - 學習單（2026-10-22 14:30）');
      const created = await api.post('/api/teacher/question-sets', { previewId: second.body.previewId });
      expect(created.body.name).toBe('計算機概論基礎 學習單 - 學習單（2026-10-22 14:30）');
      expect((await api.get('/api/teacher/question-sets')).body.items).toHaveLength(2);
    });
  });

  it('所有回應都不含 private_key', () => {
    expect(responses.length).toBeGreaterThan(20);
    expect(responses.join('\n')).not.toContain('private_key');
  });
});
