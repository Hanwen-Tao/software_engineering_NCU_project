import { appendFile, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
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

    it('1 版的活動檔讀回為 3 版，題目敘述的切換紀錄為空、規則是純速度', async () => {
      const { questionTextToggles: _, rankingRule: _rule, rankingRuleChanges: _changes, ...rest } = sampleActivity();
      await repository.save(sampleActivity());
      await writeFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`), JSON.stringify({ ...rest, schemaVersion: 1 }));
      const [loaded] = (await repository.loadAll()).activities;
      expect(loaded?.activity.schemaVersion).toBe(3);
      expect(loaded?.activity.questionTextToggles).toEqual([]);
      expect(loaded?.activity.rankingRule).toBe('speed');
    });

    it('2 版的活動檔（003 建立，沒有規則欄位）讀回為 3 版純速度；更改規則後保存為 3 版（005 tasks T035）', async () => {
      const { rankingRule: _rule, rankingRuleChanges: _changes, ...rest } = sampleActivity({ questionTextToggles: [{ show: true, at: '2026-11-03T06:01:00.000Z', by: STARTED.by }] });
      const file = join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`);
      await repository.save(sampleActivity());
      await writeFile(file, JSON.stringify({ ...rest, schemaVersion: 2 }));
      const [loaded] = (await repository.loadAll()).activities;
      expect(loaded?.activity).toMatchObject({ schemaVersion: 3, rankingRule: 'speed', rankingRuleChanges: [] });
      expect(loaded?.activity.questionTextToggles).toHaveLength(1);

      const change = { from: 'speed', to: 'cap', at: '2026-11-03T06:02:00.000Z', by: STARTED.by } as const;
      await repository.save({ ...loaded!.activity, revision: 2, rankingRule: 'cap', rankingRuleChanges: [change] });
      const saved = JSON.parse(await readFile(file, 'utf8')) as Record<string, unknown>;
      expect(saved).toMatchObject({ schemaVersion: 3, rankingRule: 'cap', rankingRuleChanges: [change] });
    });

    it('規則的更改紀錄不合法（最後一筆和目前的規則不同、在開始之後更改）的活動檔被略過並列在 skippedFiles', async () => {
      const change = { from: 'speed', to: 'cap', at: '2026-11-03T06:02:00.000Z', by: STARTED.by } as const;
      await repository.save(sampleActivity());
      await writeFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`), JSON.stringify(sampleActivity({ rankingRule: 'speed', rankingRuleChanges: [change] })));
      await writeFile(
        join(dataDir, 'activities', `${OTHER_ID}.json`),
        JSON.stringify(
          sampleActivity({
            id: OTHER_ID,
            code: 'P3R5TW',
            phase: 'running',
            revision: 3,
            transitions: [STARTED],
            rankingRule: 'cap',
            rankingRuleChanges: [{ ...change, at: '2026-11-03T06:06:00.000Z' }],
          }),
        ),
      );
      const loaded = await repository.loadAll();
      expect(loaded.activities).toEqual([]);
      expect(loaded.skippedFiles.toSorted()).toEqual([`${SAMPLE_ACTIVITY_ID}.json`, `${OTHER_ID}.json`].toSorted());
    });

    it('附加的事件不會改變活動檔', async () => {
      await repository.save(sampleActivity());
      const before = await readFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`));
      await repository.appendEvent(SAMPLE_ACTIVITY_ID, submissionEvent({ seq: 1 }));
      expect((await readFile(join(dataDir, 'activities', `${SAMPLE_ACTIVITY_ID}.json`))).equals(before)).toBe(true);
      expect((await repository.loadAll()).activities[0]?.events).toHaveLength(1);
    });
  });

  describe('紀錄修復（003 research R-11、tasks T063）', () => {
    const eventsFile = (id = SAMPLE_ACTIVITY_ID) => join(dataDir, 'activities', `${id}.events.jsonl`);
    const lines = async (id = SAMPLE_ACTIVITY_ID) => (await readFile(eventsFile(id), 'utf8')).split('\n');

    for (const [name, tail] of [
      ['最後一行沒有換行結尾', () => JSON.stringify(submissionEvent({ seq: 3 }))],
      ['最後一行是寫到一半的 JSON', () => JSON.stringify(submissionEvent({ seq: 3, answers: ['不能寫進 log 的答案'] })).slice(0, 40)],
    ] as const) {
      it(`${name}：截掉這一行，前面的事件照常讀回，log 只記下檔名；之後附加的事件接在完整的最後一行後面`, async () => {
        await repository.save(sampleActivity({ phase: 'running', revision: 2, transitions: [STARTED] }));
        await repository.appendEvent(SAMPLE_ACTIVITY_ID, submissionEvent({ seq: 1 }));
        await repository.appendEvent(SAMPLE_ACTIVITY_ID, submissionEvent({ seq: 2, groupId: 'g2' }));
        await appendFile(eventsFile(), tail());

        const loaded = await repository.loadAll();
        expect(loaded.skippedFiles).toEqual([]);
        expect(loaded.activities[0]?.events.map((event) => event.seq)).toEqual([1, 2]);
        const warning = warnings.find((entry) => entry.msg === '活動的事件紀錄最後一行不完整，已截掉這一行');
        expect(warning).toMatchObject({ file: `${SAMPLE_ACTIVITY_ID}.events.jsonl` });
        expect(JSON.stringify(warnings)).not.toContain('不能寫進 log 的答案');

        await repository.appendEvent(SAMPLE_ACTIVITY_ID, submissionEvent({ seq: 3, groupId: 'g3' }));
        const after = await lines();
        expect(after.at(-1)).toBe('');
        expect(after.slice(0, -1).map((line) => (JSON.parse(line) as { seq: number }).seq)).toEqual([1, 2, 3]);
        expect((await repository.loadAll()).activities[0]?.events).toHaveLength(3);
      });
    }

    it('中間有無效的 JSON 或不符合 schema 的行時，略過整個活動並列在 skippedFiles', async () => {
      const broken = [
        `${JSON.stringify(submissionEvent({ seq: 1 }))}\n{不是 JSON\n${JSON.stringify(submissionEvent({ seq: 2 }))}\n`,
        `${JSON.stringify(submissionEvent({ seq: 1 }))}\n${JSON.stringify({ ...submissionEvent({ seq: 2 }), outcome: { kind: 'maybe' } })}\n`,
      ];
      const ids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'];
      for (const [index, id] of ids.entries()) {
        await repository.save(sampleActivity({ id, code: ['A2B3C4', 'D5E6F7'][index]! }));
        await writeFile(eventsFile(id), broken[index]!);
      }
      const loaded = await repository.loadAll();
      expect(loaded.activities).toEqual([]);
      expect(loaded.skippedFiles).toEqual(ids.map((id) => `${id}.events.jsonl`));
      expect(warnings.filter((entry) => entry.msg === '活動的事件紀錄有無效的行，已略過這個活動').map((entry) => entry.line)).toEqual([2, 2]);
    });

    it('只有事件檔、沒有活動檔時忽略並記錄 log', async () => {
      await repository.save(sampleActivity());
      await repository.appendEvent(OTHER_ID, submissionEvent({ seq: 1 }));
      const loaded = await repository.loadAll();
      expect(loaded.activities.map((entry) => entry.activity.id)).toEqual([SAMPLE_ACTIVITY_ID]);
      expect(loaded.skippedFiles).toEqual([]);
      expect(warnings).toContainEqual(expect.objectContaining({ msg: '事件紀錄沒有對應的活動檔，已忽略', file: `${OTHER_ID}.events.jsonl` }));
    });
  });
});
