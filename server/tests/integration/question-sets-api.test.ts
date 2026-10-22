import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sampleQuestionSet } from '../helpers/question-set-sample';
import { createTestApp } from '../helpers/test-app';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';

describe('題目集 API（FR-023）', () => {
  let testApp: Awaited<ReturnType<typeof createTestApp>>;

  beforeEach(async () => {
    testApp = await createTestApp();
    await testApp.questionSets.save(sampleQuestionSet({ id: ID_A, name: '第一週', importedAt: '2026-10-20T01:00:00.000Z' }));
    await testApp.questionSets.save(sampleQuestionSet({ id: ID_B, name: '第二週', importedAt: '2026-10-21T01:00:00.000Z' }));
  });

  afterEach(async () => {
    await testApp.cleanup();
  });

  it('清單依匯入時間由新到舊', async () => {
    const res = await request(testApp.app).get('/api/teacher/question-sets');
    expect(res.status).toBe(200);
    expect(res.body.items.map((item: { name: string }) => item.name)).toEqual(['第二週', '第一週']);
  });

  it('取得完整內容', async () => {
    const res = await request(testApp.app).get(`/api/teacher/question-sets/${ID_A}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(sampleQuestionSet({ id: ID_A, name: '第一週', importedAt: '2026-10-20T01:00:00.000Z' }));
  });

  it.each(['33333333-3333-4333-8333-333333333333', 'not-a-uuid'])('不存在（%s）→ 404 QUESTION_SET_NOT_FOUND', async (id) => {
    const res = await request(testApp.app).get(`/api/teacher/question-sets/${id}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('QUESTION_SET_NOT_FOUND');
    expect(res.body.error.hint).toBeTruthy();
  });
});
