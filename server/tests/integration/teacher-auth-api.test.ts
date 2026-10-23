import { TeacherSessionResponseSchema, XLSX_CONTENT_TYPE } from '@buzzer/shared';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp } from '../helpers/test-app';

const SOME_ID = '11111111-1111-4111-8111-111111111111';

/**
 * `/api/teacher` 之下的每一個路由（`POST /session` 以外）。新增老師路由時要加進這份清單（SC-004 的 HTTP 部分）。
 */
const TEACHER_ROUTES: { method: 'get' | 'post' | 'put' | 'delete'; path: string }[] = [
  { method: 'get', path: '/api/teacher/session' },
  { method: 'get', path: '/api/teacher/imports/capabilities' },
  { method: 'post', path: '/api/teacher/imports/google' },
  { method: 'post', path: '/api/teacher/imports/xlsx?fileName=a.xlsx' },
  { method: 'put', path: `/api/teacher/imports/${SOME_ID}/selected-sheet` },
  { method: 'delete', path: `/api/teacher/imports/${SOME_ID}` },
  { method: 'post', path: '/api/teacher/question-sets' },
  { method: 'get', path: '/api/teacher/question-sets' },
  { method: 'get', path: `/api/teacher/question-sets/${SOME_ID}` },
  { method: 'get', path: '/api/teacher/activities' },
  { method: 'post', path: '/api/teacher/activities' },
  { method: 'get', path: '/api/teacher/not-a-route' },
];

describe('老師 PIN 與老師憑證（002 contracts/http-api.md、FR-001～FR-003）', () => {
  let testApp: Awaited<ReturnType<typeof createTestApp>>;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.cleanup();
  });

  it('PIN 正確 → 201 與 43 個字元的憑證，憑證可以呼叫老師 API', async () => {
    const res = await request(testApp.app).post('/api/teacher/session').send({ pin: testApp.teacherPin });
    expect(res.status).toBe(201);
    const { token } = TeacherSessionResponseSchema.parse(res.body);

    const check = await request(testApp.app).get('/api/teacher/session').set('Authorization', `Bearer ${token}`);
    expect(check.status).toBe(204);
    const list = await request(testApp.app).get('/api/teacher/question-sets').set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
  });

  it('前後空白不影響 PIN 比對', async () => {
    const res = await request(testApp.app).post('/api/teacher/session').send({ pin: `  ${testApp.teacherPin} ` });
    expect(res.status).toBe(201);
  });

  it('PIN 錯誤 → 401 PIN_INCORRECT，回應不含正確 PIN 的任何部分', async () => {
    const wrong = String((Number(testApp.teacherPin) + 1) % 100_000_000).padStart(8, '0');
    const res = await request(testApp.app).post('/api/teacher/session').send({ pin: wrong });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('PIN_INCORRECT');
    expect(res.body.error.message).toBeTruthy();
    expect(res.body.error.hint).toContain('TEACHER_PIN');
    expect(res.text).not.toContain(testApp.teacherPin);
    expect(res.text).not.toContain(testApp.teacherPin.slice(0, 4));
    expect(res.body).not.toHaveProperty('token');
  });

  it.each([{}, { pin: '' }, { pin: '   ' }, { pin: 'x'.repeat(65) }, { pin: 12345678 }])('PIN 格式錯誤（%j）→ 400 VALIDATION_ERROR', async (body) => {
    const res = await request(testApp.app).post('/api/teacher/session').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  describe.each([
    ['沒有 Authorization', null],
    ['Bearer 後面是亂碼', 'Bearer not-a-real-token'],
    ['格式正確但沒有發出過', `Bearer ${'A'.repeat(43)}`],
    ['Basic 格式', 'Basic dGVhY2hlcjpwaW4='],
    ['只有憑證，沒有 Bearer', 'TOKEN'],
  ])('%s', (_label, header) => {
    it.each(TEACHER_ROUTES)('$method $path → 401 TEACHER_AUTH_REQUIRED', async ({ method, path }) => {
      let req = request(testApp.app)[method](path);
      if (header !== null) {
        req = req.set('Authorization', header === 'TOKEN' ? testApp.teacherToken() : header);
      }
      if (path.includes('imports/xlsx')) {
        req = req.set('Content-Type', XLSX_CONTENT_TYPE).send(Buffer.from('504b0304', 'hex'));
      } else if (method === 'post' || method === 'put') {
        req = req.send({});
      }
      const res = await req;
      expect(res.status).toBe(401);
      expect(res.body.error).toMatchObject({ code: 'TEACHER_AUTH_REQUIRED', message: '需要老師 PIN。' });
      expect(res.body.error.hint).toContain('重新輸入老師 PIN');
    });
  });

  it('另一個伺服器實例發出的憑證無效（模擬重新啟動）', async () => {
    const other = await createTestApp();
    try {
      const res = await request(testApp.app).get('/api/teacher/session').set('Authorization', `Bearer ${other.teacherToken()}`);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('TEACHER_AUTH_REQUIRED');
    } finally {
      await other.cleanup();
    }
  });

  it('/api/health 不需要憑證', async () => {
    const res = await request(testApp.app).get('/api/health');
    expect(res.status).toBe(200);
  });
});
