import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImportPreviewSchema, QuestionSetSchema, XLSX_CONTENT_TYPE, XLSX_MAX_BYTES } from '@buzzer/shared';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { fixturePath } from '../helpers/fixtures';
import { createTestApp } from '../helpers/test-app';

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex');
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const OLE = Buffer.from('d0cf11e0a1b11ae1', 'hex');
/** ZIP 檔頭後面接亂碼：看起來像 .xlsx，實際上無法解析。 */
const BROKEN_ZIP = Buffer.concat([Buffer.from('504b0304', 'hex'), Buffer.from('這不是真的壓縮檔內容'.repeat(20))]);

describe('.xlsx 匯入 API（contracts/teacher-api.md、User Story 3）', () => {
  let cleanup: (() => Promise<void>) | null = null;

  /** 預設沒有設定 Google 憑證：User Story 3 的情境。 */
  async function setup(options: Parameters<typeof createTestApp>[0] = { googleStatus: { enabled: false, reason: 'NO_CREDENTIALS' } }) {
    const testApp = await createTestApp(options);
    cleanup = testApp.cleanup;
    const upload = (data: Buffer, fileName: string | null = 'T2-group.xlsx') => {
      const path = fileName === null ? '/api/teacher/imports/xlsx' : `/api/teacher/imports/xlsx?fileName=${encodeURIComponent(fileName)}`;
      return request(testApp.app).post(path).set('Content-Type', XLSX_CONTENT_TYPE).send(data);
    };
    return { ...testApp, upload };
  }

  afterEach(async () => {
    await cleanup?.();
    cleanup = null;
  });

  it('沒有 Google 憑證也能上傳 T2：預覽與 Google 假資料的解析結果完全相同（FR-004）', async () => {
    const t2 = await readFile(fixturePath('T2-group.xlsx'));
    const { upload } = await setup();
    const res = await upload(t2);
    expect(res.status).toBe(200);
    const preview = ImportPreviewSchema.parse(res.body);
    expect(preview.source).toEqual({ kind: 'xlsx', fileName: 'T2-group.xlsx', title: 'T2-group' });
    expect(preview.selectedSheet).toBe('學習單');
    expect(preview.defaultName).toBe('T2-group - 學習單');

    const google = await createTestApp();
    try {
      const fromGoogle = await request(google.app).post('/api/teacher/imports/google').send({ url: 'https://docs.google.com/spreadsheets/d/abc123/edit' });
      expect(fromGoogle.status).toBe(200);
      expect(preview.result).toEqual(fromGoogle.body.result);
    } finally {
      await google.cleanup();
    }
  });

  it('檔名含中文與空白時照樣保存', async () => {
    const t2 = await readFile(fixturePath('T2-group.xlsx'));
    const { upload } = await setup();
    const res = await upload(t2, '第三週 學習單.xlsx');
    expect(res.status).toBe(200);
    expect(res.body.source).toEqual({ kind: 'xlsx', fileName: '第三週 學習單.xlsx', title: '第三週 學習單' });
  });

  it('超過 5 MB → FILE_TOO_LARGE', async () => {
    const { upload } = await setup();
    const res = await upload(Buffer.alloc(XLSX_MAX_BYTES + 1));
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
    expect(res.body.error.hint).toContain('5 MB');
  });

  it('剛好 5 MB 不算太大（交給檔頭判斷）', async () => {
    const { upload } = await setup();
    const res = await upload(Buffer.alloc(XLSX_MAX_BYTES));
    expect(res.body.error.code).toBe('FILE_NOT_XLSX');
  });

  it('PNG → FILE_NOT_XLSX，說明要上傳 .xlsx', async () => {
    const { upload } = await setup();
    const res = await upload(PNG, 'photo.xlsx');
    expect(res.status).toBe(415);
    expect(res.body.error).toMatchObject({ code: 'FILE_NOT_XLSX', message: '這不是 .xlsx 檔。' });
    expect(res.body.error.hint).toContain('.xlsx');
  });

  it('舊版 .xls → FILE_NOT_XLSX，提示另存為 .xlsx', async () => {
    const { upload } = await setup();
    const res = await upload(OLE, 'old.xls');
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('FILE_NOT_XLSX');
    expect(res.body.error.hint).toContain('另存新檔');
  });

  it('損毀的 ZIP → FILE_UNREADABLE', async () => {
    const { upload } = await setup();
    const res = await upload(BROKEN_ZIP);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('FILE_UNREADABLE');
    expect(res.body.error.hint).toBeTruthy();
  });

  it('沒有上傳內容 → FILE_NOT_XLSX', async () => {
    const { upload } = await setup();
    const res = await upload(Buffer.alloc(0));
    expect(res.status).toBe(415);
  });

  it('缺少 fileName 或空白 → VALIDATION_ERROR', async () => {
    const t2 = await readFile(fixturePath('T2-group.xlsx'));
    const { upload } = await setup();
    expect((await upload(t2, null)).body.error.code).toBe('VALIDATION_ERROR');
    expect((await upload(t2, '   ')).body.error.code).toBe('VALIDATION_ERROR');
  });

  it('建立後保存的 .source.xlsx 與上傳內容逐位元組相同（FR-022）；上傳的檔案前後雜湊相同（FR-005）', async () => {
    const path = fixturePath('T2-group.xlsx');
    const before = sha256(await readFile(path));
    const t2 = await readFile(path);
    const sent = sha256(t2);
    const { app, upload, dataDir, questionSets } = await setup();

    const preview = ImportPreviewSchema.parse((await upload(t2)).body);
    const created = await request(app).post('/api/teacher/question-sets').send({ previewId: preview.previewId });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ sourceKind: 'xlsx', sourceTitle: 'T2-group.xlsx', questionCount: 4, groupCount: 2 });

    const set = QuestionSetSchema.parse((await request(app).get(`/api/teacher/question-sets/${created.body.id}`)).body);
    expect(set.source).toEqual({ kind: 'xlsx', fileName: 'T2-group.xlsx', sheetName: '學習單', storedFile: `${set.id}.source.xlsx` });
    const stored = await readFile(join(dataDir, 'question-sets', `${set.id}.source.xlsx`));
    expect(stored.equals(t2)).toBe(true);
    expect((await questionSets.getSourceFile(set.id))?.equals(t2)).toBe(true);

    expect(sha256(t2)).toBe(sent);
    expect(sha256(await readFile(path))).toBe(before);
  });

  it('取消 .xlsx 預覽後不留下任何檔案', async () => {
    const t2 = await readFile(fixturePath('T2-group.xlsx'));
    const { app, upload, questionSets } = await setup();
    const preview = ImportPreviewSchema.parse((await upload(t2)).body);
    expect((await request(app).delete(`/api/teacher/imports/${preview.previewId}`)).status).toBe(204);
    expect((await request(app).post('/api/teacher/question-sets').send({ previewId: preview.previewId })).body.error.code).toBe('PREVIEW_NOT_FOUND');
    expect(await questionSets.list()).toEqual([]);
  });

  it.each([
    ['T1-single.xlsx', 6, 0],
    ['T3-shifted.xlsx', 4, 2],
    ['T4-large.xlsx', 12, 2],
  ])('%s 預覽成功：%i 題、%i 個題組', async (fileName, questionCount, groupCount) => {
    const { upload } = await setup();
    const res = await upload(await readFile(fixturePath(fileName)), fileName);
    const preview = ImportPreviewSchema.parse(res.body);
    expect(preview.result.ok).toBe(true);
    if (preview.result.ok) {
      expect(preview.result.stats).toMatchObject({ questionCount, groupCount });
    }
  });

  it('T5 題號重複：仍回傳 200 的預覽，結果為錯誤，不能建立（PREVIEW_HAS_ERRORS）', async () => {
    const { app, upload } = await setup();
    const preview = ImportPreviewSchema.parse((await upload(await readFile(fixturePath('T5-errors-duplicate.xlsx')), 'T5-errors-duplicate.xlsx')).body);
    expect(preview.result.ok).toBe(false);
    if (!preview.result.ok) {
      expect(preview.result.errors.map((error) => error.code)).toContain('DUPLICATE_NUMBER');
    }
    const res = await request(app).post('/api/teacher/question-sets').send({ previewId: preview.previewId });
    expect(res.body.error.code).toBe('PREVIEW_HAS_ERRORS');
  });
});
