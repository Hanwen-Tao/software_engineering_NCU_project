import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { JsonFileActivityRepository } from '../../../src/activities/json-file-activity-repository';
import { createLogger } from '../../../src/logger';
import { SAMPLE_ACTIVITY_ID, sampleActivity } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';

const OTHER_ID = '8e2a4d3b-6c7f-4b9a-8d1e-2f3a4b5c6d7e';
const STARTED = { from: 'preparing', to: 'running', at: '2026-11-03T06:05:00.000Z', by: { kind: 'teacher', teacherSessionId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' } } as const;

describe('JsonFileActivityRepository（002 research R-08）', () => {
  let dataDir: string;
  let warnings: Record<string, unknown>[];
  let repository: JsonFileActivityRepository;

  beforeEach(async () => {
    dataDir = await mkdtemp(join(tmpdir(), 'buzzer-activities-'));
    warnings = [];
    const logger = createLogger('warn', { write: (chunk: string) => void warnings.push(JSON.parse(chunk) as Record<string, unknown>) });
    repository = new JsonFileActivityRepository(dataDir, logger);
  });

  afterEach(async () => {
    await rm(dataDir, { recursive: true, force: true });
  });

  it('資料目錄不存在時回傳空陣列', async () => {
    expect((await repository.loadAll()).activities).toEqual([]);
  });

  it('保存後 loadAll 讀回相同內容；檔案為 activities/<id>.json，沒有留下 .tmp', async () => {
    const activity = sampleActivity();
    await repository.save(activity);
    expect(await repository.loadAll()).toEqual({ activities: [{ activity, events: [] }], skippedFiles: [] });
    expect(await readdir(join(dataDir, 'activities'))).toEqual([`${SAMPLE_ACTIVITY_ID}.json`]);
    const text = await readFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`), 'utf8');
    expect(text.endsWith('\n')).toBe(true);
  });

  it('再次保存覆蓋舊版本', async () => {
    await repository.save(sampleActivity());
    await repository.save(sampleActivity({ revision: 2, name: '改過的名稱' }));
    expect((await repository.loadAll()).activities.map((loaded) => loaded.activity)).toEqual([sampleActivity({ revision: 2, name: '改過的名稱' })]);
  });

  it('saveSourceFile 寫出 <id>.source.xlsx 並回傳檔名', async () => {
    const data = Buffer.from('504b0304', 'hex');
    expect(await repository.saveSourceFile(SAMPLE_ACTIVITY_ID, data)).toBe(`${SAMPLE_ACTIVITY_ID}.source.xlsx`);
    expect((await readFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.source.xlsx`))).equals(data)).toBe(true);
    // 原始檔不是活動，不會被當成活動讀回。
    expect((await repository.loadAll()).activities).toEqual([]);
  });

  it('格式錯誤、階段與切換紀錄不一致、檔名與編號不一致的檔案略過並記錄 log，其他活動照常讀回', async () => {
    const good = sampleActivity({ id: OTHER_ID, code: 'P3R8ST' });
    await repository.save(good);
    const dir = join(dataDir, 'activities');
    await writeFile(join(dir, '11111111-1111-4111-8111-111111111111.json'), '{ 不是 JSON');
    await writeFile(join(dir, '22222222-2222-4222-8222-222222222222.json'), JSON.stringify(sampleActivity({ id: '22222222-2222-4222-8222-222222222222', phase: 'running' })));
    await writeFile(join(dir, '33333333-3333-4333-8333-333333333333.json'), JSON.stringify(sampleActivity()));

    expect(await repository.loadAll()).toEqual({
      activities: [{ activity: good, events: [] }],
      skippedFiles: ['11111111-1111-4111-8111-111111111111.json', '22222222-2222-4222-8222-222222222222.json', '33333333-3333-4333-8333-333333333333.json'],
    });
    const messages = warnings.map((line) => line.msg);
    expect(messages.filter((msg) => msg === '活動檔案格式不正確，已略過')).toHaveLength(2);
    expect(messages).toContain('活動檔名與內容的編號不一致，已略過');
    expect(JSON.stringify(warnings)).not.toContain('計算機概論學習單');
    // JSON.parse 的錯誤訊息會帶出檔案內容，log 只寫原因。
    expect(JSON.stringify(warnings)).not.toContain('不是 JSON');
    expect(warnings.map((line) => line.reason)).toContain('不是有效的 JSON');
  });

  describe('事件紀錄（003 research R-04、R-11）', () => {
    const eventsFile = (id = SAMPLE_ACTIVITY_ID) => join(dataDir, 'activities', `${id}.events.jsonl`);

    it('appendEvent 寫到 <id>.events.jsonl，loadAll 讀回相同的事件；沒有事件檔的活動事件為空', async () => {
      const activity = sampleActivity({ phase: 'running', revision: 2, transitions: [STARTED] });
      const other = sampleActivity({ id: OTHER_ID, code: 'P3R8ST' });
      await repository.save(activity);
      await repository.save(other);
      const events = [
        submissionEvent({ seq: 1, groupId: 'g2', questionNumber: 3, answers: ['0'] }),
        submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 3, answers: [''], outcome: { kind: 'rejected', reason: 'ANSWER_EMPTY' } }),
      ];
      for (const event of events) await repository.appendEvent(activity.id, event);

      const text = await readFile(eventsFile(), 'utf8');
      expect(text.split('\n').filter(Boolean).map((line) => JSON.parse(line) as unknown)).toEqual(events);
      const loaded = await repository.loadAll();
      expect(loaded.skippedFiles).toEqual([]);
      expect(loaded.activities).toEqual([
        { activity, events },
        { activity: other, events: [] },
      ]);
    });

    it('序號不連續、組別不在活動中、提交編號重複的事件檔讓該活動被略過，其他活動照常讀回', async () => {
      const ids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333'];
      const broken = [
        [submissionEvent({ seq: 1 }), submissionEvent({ seq: 3 })],
        [submissionEvent({ seq: 1, groupId: 'g9' })],
        [submissionEvent({ seq: 1, submissionId: 'a'.repeat(32) }), submissionEvent({ seq: 2, submissionId: 'a'.repeat(32) })],
      ];
      for (const [index, id] of ids.entries()) {
        await repository.save(sampleActivity({ id, code: ['A2B3C4', 'D5E6F7', 'G8H9J2'][index]! }));
        await writeFile(eventsFile(id), broken[index]!.map((event) => `${JSON.stringify(event)}\n`).join(''));
      }
      const good = sampleActivity({ id: OTHER_ID, code: 'P3R8ST' });
      await repository.save(good);
      await repository.appendEvent(OTHER_ID, submissionEvent({ seq: 1 }));

      const loaded = await repository.loadAll();
      expect(loaded.activities.map((entry) => entry.activity.id)).toEqual([OTHER_ID]);
      expect(loaded.skippedFiles).toEqual(ids.map((id) => `${id}.events.jsonl`));
      expect(warnings.filter((line) => line.msg === '活動的事件紀錄不一致，已略過這個活動')).toHaveLength(3);
    });

    it('1 版的活動檔讀回為 2 版，題目敘述的切換紀錄為空', async () => {
      const { questionTextToggles: _, ...rest } = sampleActivity();
      await repository.save(sampleActivity());
      await writeFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`), JSON.stringify({ ...rest, schemaVersion: 1 }));
      const [loaded] = (await repository.loadAll()).activities;
      expect(loaded?.activity.schemaVersion).toBe(2);
      expect(loaded?.activity.questionTextToggles).toEqual([]);
    });

    it('附加的事件不會改變活動檔', async () => {
      await repository.save(sampleActivity());
      const before = await readFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`));
      await repository.appendEvent(SAMPLE_ACTIVITY_ID, submissionEvent({ seq: 1 }));
      expect((await readFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`))).equals(before)).toBe(true);
      expect((await repository.loadAll()).activities[0]?.events).toHaveLength(1);
    });
  });
});
