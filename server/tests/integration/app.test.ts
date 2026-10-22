import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { Express } from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from '../helpers/test-app';

describe('伺服器骨架', () => {
  let api: Express;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ app: api, cleanup } = await createTestApp());
  });

  afterAll(async () => {
    await cleanup();
  });

  it('GET /api/health 回傳 200 與 { ok: true }', async () => {
    const res = await request(api).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('未知的 /api 路徑回傳 404 與 NOT_FOUND 錯誤格式', async () => {
    const res = await request(api).get('/api/xxx');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
    expect(typeof res.body.error.message).toBe('string');
    expect(typeof res.body.error.hint).toBe('string');
  });

  it('請求本文不是 JSON 時回傳 400 VALIDATION_ERROR', async () => {
    const res = await request(api).post('/api/xxx').set('Content-Type', 'application/json').send('{');
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('沒有建置前端時，頁面路徑說明要先建置', async () => {
    const res = await request(api).get('/teacher/import');
    expect(res.status).toBe(404);
    expect(res.text).toContain('npm run build');
  });

  describe('有 web/dist 時', () => {
    let distDir: string;
    let app: Express;
    let cleanupApp: () => Promise<void>;

    beforeAll(async () => {
      distDir = await mkdtemp(join(tmpdir(), 'buzzer-web-dist-'));
      await writeFile(join(distDir, 'index.html'), '<!doctype html><title>課堂搶答系統</title><div id="root"></div>');
      await writeFile(join(distDir, 'app.js'), 'console.log("ok");');
      ({ app, cleanup: cleanupApp } = await createTestApp({ webDistDir: distDir }));
    });

    afterAll(async () => {
      await cleanupApp();
      await rm(distDir, { recursive: true, force: true });
    });

    it('/teacher/import 回傳 index.html，交給前端路由', async () => {
      const res = await request(app).get('/teacher/import');
      expect(res.status).toBe(200);
      expect(res.type).toBe('text/html');
      expect(res.text).toContain('<div id="root"></div>');
    });

    it('靜態檔案直接提供', async () => {
      const res = await request(app).get('/app.js');
      expect(res.status).toBe(200);
      expect(res.text).toContain('console.log');
    });

    it('有副檔名但找不到的檔案回傳 404，不回傳 index.html', async () => {
      const res = await request(app).get('/assets/missing.js');
      expect(res.status).toBe(404);
      expect(res.text).not.toContain('<div id="root"></div>');
    });

    it('/api 路徑不會被當成頁面', async () => {
      const res = await request(app).get('/api/xxx');
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
    });
  });
});
