import { randomInt } from 'node:crypto';
import { ActivitySchema, type CreateActivityRequest } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { ActivityService } from '../../../src/activities/activity-service';
import { ApiError } from '../../../src/http/api-error';
import { createLogger } from '../../../src/logger';
import { sampleActivity } from '../../helpers/activity-sample';
import { FakeActivityRepository } from '../../helpers/fake-activity-repository';
import { FakeQuestionSetRepository, T2_QUESTION_SET_ID, t2QuestionSet } from '../../helpers/fake-question-set-repository';
import { RecordingBroadcaster } from '../../helpers/recording-broadcaster';

const DEFAULT_GROUPS = ['第 1 組', '第 2 組', '第 3 組', '第 4 組'];

function setup(options: { activities?: FakeActivityRepository; questionSets?: FakeQuestionSetRepository } = {}) {
  const repository = options.activities ?? new FakeActivityRepository();
  const questionSets = options.questionSets ?? new FakeQuestionSetRepository();
  const warnings: Record<string, unknown>[] = [];
  const logger = createLogger('warn', { write: (chunk: string) => void warnings.push(JSON.parse(chunk) as Record<string, unknown>) });
  let now = new Date('2026-11-03T06:00:00.000Z').getTime();
  let sequence = 0;
  const service = new ActivityService({
    repository,
    questionSets,
    clock: () => new Date(now),
    newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`,
    randomInt,
    logger,
    broadcaster: new RecordingBroadcaster(),
  });
  return {
    service,
    repository,
    questionSets,
    warnings,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

const request = (overrides: Partial<CreateActivityRequest> = {}): CreateActivityRequest => ({ questionSetId: T2_QUESTION_SET_ID, groups: DEFAULT_GROUPS, ...overrides });

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('預期要失敗');
}

describe('ActivityService.create（FR-005～FR-010）', () => {
  it('建立後為準備中、revision 1、沒有切換紀錄，一個回合依題目集順序包含全部題號', async () => {
    const { service, repository } = setup();
    const summary = await service.create(request());
    expect(summary).toMatchObject({ name: 'T2-group - 學習單', phase: 'preparing', groupCount: 4, questionCount: 4, createdAt: '2026-11-03T06:00:00.000Z' });
    expect(summary.code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/u);

    const activity = service.getById(summary.id);
    expect(activity).not.toBeNull();
    expect(ActivitySchema.parse(activity)).toEqual(activity);
    expect(activity).toMatchObject({ schemaVersion: 3, revision: 1, phase: 'preparing', transitions: [], questionTextToggles: [], rankingRule: 'speed', rankingRuleChanges: [] });
    expect(activity?.groups).toEqual(DEFAULT_GROUPS.map((name, index) => ({ id: `g${index + 1}`, order: index + 1, name })));
    expect(activity?.rounds).toEqual([{ id: 'r1', order: 1, questionNumbers: t2QuestionSet().questions.map((question) => question.number) }]);
    expect(repository.saved.get(summary.id)).toEqual(activity);
  });

  it('排名規則：省略時為純速度，帶均分上限時為均分上限；建立時的選擇不寫更改紀錄（005 FR-001）', async () => {
    const { service, repository } = setup();
    const speed = service.getById((await service.create(request())).id);
    expect(speed).toMatchObject({ rankingRule: 'speed', rankingRuleChanges: [] });
    const cap = service.getById((await service.create(request({ rankingRule: 'cap' }))).id);
    expect(cap).toMatchObject({ rankingRule: 'cap', rankingRuleChanges: [], revision: 1 });
    expect(repository.saved.get(cap!.id)?.rankingRule).toBe('cap');
  });

  it('複製題目集內容：之後修改題目集不影響活動', async () => {
    const { service, questionSets } = setup();
    const summary = await service.create(request());
    const changed = t2QuestionSet();
    changed.name = '改過的題目集';
    changed.questions[0]!.description = '改過的題目';
    await questionSets.save(changed);

    const copy = service.getById(summary.id)?.questionSet;
    const original = t2QuestionSet();
    expect(copy).toEqual({ id: original.id, name: original.name, importedAt: original.importedAt, source: original.source, layout: original.layout, questions: original.questions });
  });

  it('名稱省略時使用題目集名稱；提供時去除前後空白', async () => {
    const { service } = setup();
    expect((await service.create(request())).name).toBe('T2-group - 學習單');
    expect((await service.create(request({ name: '  第三週搶答  ' }))).name).toBe('第三週搶答');
  });

  it.each([
    ['空白', '   ', '活動名稱是空白的。'],
    ['超過 100 字', '名'.repeat(101), '活動名稱超過 100 字。'],
  ])('名稱%s → INVALID_ACTIVITY_NAME', async (_label, name, message) => {
    const { service, repository } = setup();
    const error = await caught(service.create(request({ name })));
    expect(error).toMatchObject({ code: 'INVALID_ACTIVITY_NAME', status: 422, message });
    expect(repository.saves).toEqual([]);
  });

  it('組別錯誤時不建立', async () => {
    const { service, repository } = setup();
    expect((await caught(service.create(request({ groups: ['只有一組'] })))).code).toBe('INVALID_GROUP_COUNT');
    expect((await caught(service.create(request({ groups: ['A', 'A'] })))).code).toBe('INVALID_GROUP_NAME');
    expect(repository.saves).toEqual([]);
  });

  it('.xlsx 來源：複製原始檔並記錄 sourceFile', async () => {
    const { service, repository, questionSets } = setup();
    const summary = await service.create(request());
    expect(service.getById(summary.id)?.sourceFile).toBe(`${summary.id}.source.xlsx`);
    expect(repository.sourceFiles.get(summary.id)?.equals((await questionSets.getSourceFile(T2_QUESTION_SET_ID)) ?? Buffer.alloc(0))).toBe(true);
  });

  it('原始檔不存在時仍建立，sourceFile 為 null 並記錄 log', async () => {
    const questionSets = new FakeQuestionSetRepository({ withT2: false });
    await questionSets.save(t2QuestionSet());
    const { service, repository, warnings } = setup({ questionSets });
    const summary = await service.create(request());
    expect(service.getById(summary.id)?.sourceFile).toBeNull();
    expect(repository.sourceFiles.size).toBe(0);
    expect(warnings.map((line) => line.msg)).toContain('題目集的原始 .xlsx 不存在，活動不保存原始檔副本');
  });

  it('Google 來源不複製原始檔', async () => {
    const questionSets = new FakeQuestionSetRepository({ withT2: false });
    const set = t2QuestionSet();
    set.source = { kind: 'google', spreadsheetId: 'abc123', spreadsheetTitle: 'T2', sheetName: '學習單', sheetId: 0 };
    await questionSets.save(set);
    const { service } = setup({ questionSets });
    const summary = await service.create(request());
    expect(service.getById(summary.id)?.sourceFile).toBeNull();
  });

  it('題目集不存在 → QUESTION_SET_NOT_FOUND', async () => {
    const { service } = setup();
    const error = await caught(service.create(request({ questionSetId: '99999999-9999-4999-8999-999999999999' })));
    expect(error).toMatchObject({ code: 'QUESTION_SET_NOT_FOUND', status: 404 });
  });

  it('保存失敗時不放入記憶體', async () => {
    const { service, repository } = setup();
    repository.failNextSave = true;
    await expect(service.create(request())).rejects.toThrow('模擬的寫入失敗');
    expect(service.list()).toEqual([]);
  });

  it('list 依建立時間由新到舊；getByCode 先正規化', async () => {
    const { service, advance } = setup();
    const first = await service.create(request({ name: '第一個' }));
    advance(60_000);
    const second = await service.create(request({ name: '第二個' }));
    expect(service.list().map((item) => item.name)).toEqual(['第二個', '第一個']);
    expect(first.code).not.toBe(second.code);
    expect(service.getByCode(` ${first.code.toLowerCase()} `)?.id).toBe(first.id);
    expect(service.getByCode('ZZZZZZ')).toBeNull();
    expect(service.getById('not-an-id')).toBeNull();
  });

  it('load 讀回保存的活動；代碼重複的活動略過並記錄 log', async () => {
    const existing = sampleActivity();
    const duplicate = sampleActivity({ id: '8e2a4d3b-6c7f-4b9a-8d1e-2f3a4b5c6d7e', createdAt: '2026-11-03T07:00:00.000Z' });
    const { service, warnings } = setup({ activities: new FakeActivityRepository([existing, duplicate]) });
    await service.load();
    expect(service.list()).toHaveLength(1);
    expect(service.getByCode('K7M2QX')).not.toBeNull();
    expect(warnings.map((line) => line.msg)).toContain('活動代碼和其他活動重複，已略過');
  });
});
