import { afterEach, describe, expect, it } from 'vitest';
import { t2QuestionSet } from '../helpers/fake-question-set-repository';
import { submissionEvent } from '../helpers/event-sample';
import { createTestApp } from '../helpers/test-app';

const TEACHER = { sessionId: '0f1e2d3c-4b5a-4968-8776-655443322110' };

describe('GET /api/teacher/activities/:id/results.csv（FR-014）', () => {
  let app: Awaited<ReturnType<typeof createTestApp>> | null = null;
  afterEach(async () => {
    await app?.cleanup();
    app = null;
  });

  it('結束前 409；結束後下載 CSV，檔名是「活動名稱-結果.csv」；需要老師憑證', async () => {
    app = await createTestApp();
    const set = t2QuestionSet();
    await app.questionSets.save(set);
    const created = await app.teacher.post('/api/teacher/activities').send({ questionSetId: set.id, name: '計概小考', groups: ['第 1 組', '第 2 組'] });
    const id = created.body.activity.id as string;
    await app.activities.changePhase(id, 'running', TEACHER);
    const event = submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 3, answers: ['0'] });
    await app.activities.transact(id, () => ({ change: { event, broadcast: null }, result: null }));

    const running = await app.teacher.get(`/api/teacher/activities/${id}/results.csv`);
    expect([running.status, running.body.error.code]).toEqual([409, 'ACTIVITY_NOT_ENDED']);

    await app.activities.changePhase(id, 'ended', TEACHER);
    const response = await app.teacher.get(`/api/teacher/activities/${id}/results.csv`).buffer(true).parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => done(null, Buffer.concat(chunks)));
    });
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(response.headers['content-disposition']).toBe(`attachment; filename="results.csv"; filename*=UTF-8''${encodeURIComponent('計概小考-結果.csv')}`);
    const body = response.body as Buffer;
    expect([...body.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(body.toString('utf8')).toContain('3,,第 1 組,0,1,1,是,');

    const { default: request } = await import('supertest');
    expect((await request(app.app).get(`/api/teacher/activities/${id}/results.csv`)).status).toBe(401);
    expect((await app.teacher.get('/api/teacher/activities/00000000-0000-4000-8000-999999999999/results.csv')).body.error.code).toBe('ACTIVITY_NOT_FOUND');
  });
});
