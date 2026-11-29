import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestApp } from '../helpers/test-app';

describe('E4-4 延期：不提供 .xlsx 上傳 API', () => {
  let cleanup: (() => Promise<void>) | null = null;

  afterEach(async () => {
    await cleanup?.();
    cleanup = null;
  });

  it('POST /api/teacher/imports/xlsx 不存在', async () => {
    const testApp = await createTestApp();
    cleanup = testApp.cleanup;
    const response = await request(testApp.app).post('/api/teacher/imports/xlsx').send({});
    expect(response.status).toBe(404);
  });
});
