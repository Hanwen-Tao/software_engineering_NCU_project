import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ApiError } from '../../../src/http/api-error';
import { createErrorHandler } from '../../../src/http/error-handler';
import { requestLog } from '../../../src/http/request-log';
import { createLogger } from '../../../src/logger';

function captureLogger() {
  const lines: Record<string, unknown>[] = [];
  const logger = createLogger('info', {
    write(chunk: string) {
      lines.push(JSON.parse(chunk) as Record<string, unknown>);
    },
  });
  return { logger, lines };
}

function buildApp() {
  const { logger, lines } = captureLogger();
  const app = express();
  app.use(requestLog(logger));
  app.post('/raw', express.raw({ type: () => true, limit: '1kb' }), (_req, res) => {
    res.status(204).end();
  });
  app.use(express.json({ limit: '1kb' }));
  app.get('/api-error', () => {
    throw new ApiError('SPREADSHEET_NOT_ACCESSIBLE', '無法存取這份試算表。', {
      hint: '請把試算表共享給服務帳號。',
      details: { serviceAccountEmail: 'quiz-import@example.iam.gserviceaccount.com' },
    });
  });
  app.post('/zod', (req, res) => {
    z.object({ url: z.string() }).parse(req.body);
    res.status(204).end();
  });
  app.get('/boom', () => {
    throw new Error('資料庫路徑 /secret/place 不存在');
  });
  app.get('/async-boom', async () => {
    await Promise.resolve();
    throw new Error('非同步錯誤');
  });
  app.use(createErrorHandler(logger));
  return { app, lines };
}

describe('錯誤處理（contracts/teacher-api.md 共通規則）', () => {
  it('ApiError 轉成對應的狀態碼與錯誤格式', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/api-error');
    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      error: {
        code: 'SPREADSHEET_NOT_ACCESSIBLE',
        message: '無法存取這份試算表。',
        hint: '請把試算表共享給服務帳號。',
        details: { serviceAccountEmail: 'quiz-import@example.iam.gserviceaccount.com' },
      },
    });
  });

  it('zod 驗證錯誤轉成 400 VALIDATION_ERROR，details 列出欄位', async () => {
    const { app } = buildApp();
    const res = await request(app).post('/zod').send({ url: 3 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toMatch(/格式/);
    expect(res.body.error.details.issues[0].path).toBe('url');
  });

  it('不是 JSON 的請求本文轉成 400 VALIDATION_ERROR', async () => {
    const { app } = buildApp();
    const res = await request(app).post('/zod').set('Content-Type', 'application/json').send('{"url":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('請求本文超過上限轉成 413 FILE_TOO_LARGE', async () => {
    const { app } = buildApp();
    const res = await request(app).post('/raw').set('Content-Type', 'application/octet-stream').send(Buffer.alloc(2048));
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
    expect(res.body.error.hint).toMatch(/5 MB/);
  });

  it('未預期的錯誤只回傳通用訊息，細節只寫在 log', async () => {
    const { app, lines } = buildApp();
    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(res.body.error.message).toBe('系統發生錯誤，請重新整理後再試。');
    expect(JSON.stringify(res.body)).not.toContain('/secret/place');
    const errorLog = lines.find((line) => line.level === 50);
    expect(JSON.stringify(errorLog)).toContain('/secret/place');
  });

  it('非同步路由拋出的錯誤也會被處理（Express 5）', async () => {
    const { app } = buildApp();
    const res = await request(app).get('/async-boom');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
  });
});

describe('請求 log（research R-17）', () => {
  it('只記方法、路徑、狀態碼與耗時，不記查詢字串與本文', async () => {
    const { app, lines } = buildApp();
    await request(app).post('/zod?fileName=%E5%AD%B8%E7%BF%92%E5%96%AE.xlsx').send({ url: 'https://docs.google.com/spreadsheets/d/abc' });
    const entry = lines.find((line) => line.path === '/zod');
    expect(entry).toMatchObject({ method: 'POST', path: '/zod', status: 204 });
    expect(typeof entry?.durationMs).toBe('number');
    const text = JSON.stringify(lines);
    expect(text).not.toContain('fileName');
    expect(text).not.toContain('docs.google.com');
  });
});

describe('ApiError', () => {
  it('狀態碼由錯誤代碼決定，沒有 hint、details 時不輸出這兩個欄位', () => {
    const error = new ApiError('PREVIEW_NOT_FOUND', '預覽已過期。');
    expect(error.status).toBe(404);
    expect(error.toBody()).toEqual({ error: { code: 'PREVIEW_NOT_FOUND', message: '預覽已過期。' } });
    expect(error).toBeInstanceOf(Error);
  });
});
