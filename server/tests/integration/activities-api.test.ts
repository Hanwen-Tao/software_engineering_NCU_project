import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { ActivityListResponseSchema, ActivitySchema, CreateActivityResponseSchema, type QuestionSet, StudentActivityResponseSchema } from '@buzzer/shared';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { t2QuestionSet } from '../helpers/fake-question-set-repository';
import { fixturePath } from '../helpers/fixtures';
import { createTestApp } from '../helpers/test-app';

const GROUPS = ['第 1 組', '第 2 組', '第 3 組', '第 4 組'];

describe('活動 API（002 contracts/http-api.md、User Story 1）', () => {
  let testApp: Awaited<ReturnType<typeof createTestApp>>;
  let t2: QuestionSet;

  beforeEach(async () => {
    testApp = await createTestApp({ start: '2026-11-03T06:00:00.000Z' });
    t2 = t2QuestionSet();
    await testApp.questionSets.save(t2, await readFile(fixturePath('T2-group.xlsx')));
  });

  afterEach(async () => {
    await testApp.cleanup();
  });

  it('POST 建立活動 → 201 與 ActivitySummary；資料目錄出現活動檔與原始檔副本', async () => {
    const res = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, groups: GROUPS });
    expect(res.status).toBe(201);
    const { activity } = CreateActivityResponseSchema.parse(res.body);
    expect(activity).toMatchObject({ name: t2.name, phase: 'preparing', groupCount: 4, questionCount: 4, createdAt: '2026-11-03T06:00:00.000Z' });

    const dir = join(testApp.dataDir, 'activities');
    expect((await readdir(dir)).sort()).toEqual([`${activity.id}.json`, `${activity.id}.source.xlsx`]);
    const saved = ActivitySchema.parse(JSON.parse(await readFile(join(dir, `${activity.id}.json`), 'utf8')));
    expect(saved).toMatchObject({ id: activity.id, code: activity.code, revision: 1, sourceFile: `${activity.id}.source.xlsx` });
    expect((await readFile(join(dir, `${activity.id}.source.xlsx`))).equals(await readFile(fixturePath('T2-group.xlsx')))).toBe(true);
  });

  it('名稱可以修改，去除前後空白', async () => {
    const res = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, name: '  第三週搶答 ', groups: GROUPS });
    expect(res.body.activity.name).toBe('第三週搶答');
  });

  it('組數錯誤 → 422 INVALID_GROUP_COUNT', async () => {
    const res = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, groups: ['只有一組'] });
    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({ code: 'INVALID_GROUP_COUNT', details: { min: 2, max: 10, actual: 1 } });
    expect(res.body.error.hint).toBeTruthy();
  });

  it('組名重複 → 422 INVALID_GROUP_NAME，指出是哪一組', async () => {
    const res = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, groups: ['A 組', 'B 組', 'A 組'] });
    expect(res.status).toBe(422);
    expect(res.body).toEqual({
      error: {
        code: 'INVALID_GROUP_NAME',
        message: '第 3 組的名稱和第 1 組重複。',
        hint: '請把每一組的名稱改成不同的文字。',
        details: { groupIndex: 2, reason: 'duplicate', duplicateOfIndex: 0 },
      },
    });
  });

  it('活動名稱空白 → 422 INVALID_ACTIVITY_NAME', async () => {
    const res = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, name: ' ', groups: GROUPS });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_ACTIVITY_NAME');
  });

  it('題目集不存在 → 404 QUESTION_SET_NOT_FOUND', async () => {
    const res = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: '99999999-9999-4999-8999-999999999999', groups: GROUPS });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('QUESTION_SET_NOT_FOUND');
  });

  it('排名規則（005 contracts/http-api.md）：帶 cap → 201、活動檔為均分上限；省略 → 純速度', async () => {
    const dir = join(testApp.dataDir, 'activities');
    const capRes = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, groups: GROUPS, rankingRule: 'cap' });
    expect(capRes.status).toBe(201);
    const cap = CreateActivityResponseSchema.parse(capRes.body).activity;
    expect(ActivitySchema.parse(JSON.parse(await readFile(join(dir, `${cap.id}.json`), 'utf8')))).toMatchObject({ rankingRule: 'cap', rankingRuleChanges: [] });

    const speedRes = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, groups: GROUPS });
    const speed = CreateActivityResponseSchema.parse(speedRes.body).activity;
    expect(ActivitySchema.parse(JSON.parse(await readFile(join(dir, `${speed.id}.json`), 'utf8'))).rankingRule).toBe('speed');
  });

  it('排名規則不正確 → 400 VALIDATION_ERROR，沒有建立活動', async () => {
    const res = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, groups: GROUPS, rankingRule: 'fastest' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect((await testApp.teacher.get('/api/teacher/activities')).body).toEqual({ activities: [] });
  });

  it.each([
    ['groups 超過 50 個', { groups: Array.from({ length: 51 }, (_, index) => `${index}`) }],
    ['groups 不是陣列', { groups: '第 1 組' }],
    ['沒有 questionSetId', { questionSetId: undefined }],
  ])('%s → 400 VALIDATION_ERROR', async (_label, overrides) => {
    const res = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, groups: GROUPS, ...overrides });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET 沒有活動時為空陣列；有活動時由新到舊', async () => {
    const empty = await testApp.teacher.get('/api/teacher/activities');
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual({ activities: [] });

    await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, name: '第一個', groups: GROUPS });
    testApp.advance(60_000);
    await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, name: '第二個', groups: GROUPS });
    const res = await testApp.teacher.get('/api/teacher/activities');
    const { activities } = ActivityListResponseSchema.parse(res.body);
    expect(activities.map((activity) => activity.name)).toEqual(['第二個', '第一個']);
  });

  it('沒有老師憑證時兩個路由都回 401', async () => {
    expect((await request(testApp.app).get('/api/teacher/activities')).status).toBe(401);
    expect((await request(testApp.app).post('/api/teacher/activities').send({ questionSetId: t2.id, groups: GROUPS })).status).toBe(401);
    expect(testApp.activities.list()).toEqual([]);
  });

  it('重新啟動（以同一個資料目錄重新組裝）後讀回活動', async () => {
    const created = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, groups: GROUPS });
    const restarted = await createTestApp({ dataDirOverride: testApp.dataDir });
    const res = await restarted.teacher.get('/api/teacher/activities');
    expect(res.body.activities).toEqual([created.body.activity]);
  });

  describe('GET /api/student/activities/{code}（FR-012、FR-014）', () => {
    it('代碼的大小寫、前後空白、全形都找得到；回應只有公開資訊，不需要憑證', async () => {
      const created = await testApp.teacher.post('/api/teacher/activities').send({ questionSetId: t2.id, groups: GROUPS });
      const { id, code } = created.body.activity as { id: string; code: string };
      const fullWidth = [...code].map((char) => String.fromCodePoint(char.codePointAt(0)! + 0xfee0)).join('');
      for (const input of [code, code.toLowerCase(), ` ${code} `, fullWidth]) {
        const res = await request(testApp.app).get(`/api/student/activities/${encodeURIComponent(input)}`);
        expect(res.status).toBe(200);
        expect(StudentActivityResponseSchema.parse(res.body)).toEqual({
          activityId: id,
          code,
          name: t2.name,
          phase: 'preparing',
          groups: GROUPS.map((name, index) => ({ id: `g${index + 1}`, order: index + 1, name })),
        });
      }
    });

    it('不存在 → 404 ACTIVITY_CODE_NOT_FOUND', async () => {
      const res = await request(testApp.app).get('/api/student/activities/ZZZZZZ');
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: { code: 'ACTIVITY_CODE_NOT_FOUND', message: '找不到這個活動代碼。', hint: '請向老師確認代碼後重新輸入。' } });
    });
  });
});
