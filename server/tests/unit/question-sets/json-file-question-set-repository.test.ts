import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createLogger } from '../../../src/logger';
import { JsonFileQuestionSetRepository } from '../../../src/question-sets/json-file-question-set-repository';
import { toQuestionSetSummary } from '../../../src/question-sets/question-set-repository';
import { sampleQuestionSet } from '../../helpers/question-set-sample';

const ID_A = '11111111-1111-4111-8111-111111111111';
const ID_B = '22222222-2222-4222-8222-222222222222';
const ID_C = '33333333-3333-4333-8333-333333333333';

describe('JsonFileQuestionSetRepository（research R-14、FR-021～FR-023）', () => {
  let dataDir: string;
  let logLines: string[];
  let repository: JsonFileQuestionSetRepository;

  beforeEach(async () => {
    dataDir = await mkdtemp(join(tmpdir(), 'buzzer-data-'));
    logLines = [];
    const logger = createLogger('info', { write: (chunk: string) => void logLines.push(chunk) });
    repository = new JsonFileQuestionSetRepository(dataDir, logger);
  });

  afterEach(async () => {
    await rm(dataDir, { recursive: true, force: true });
  });

  it('儲存後可以取得完整內容，檔案在 <DATA_DIR>/question-sets/<id>.json', async () => {
    const set = sampleQuestionSet({ id: ID_A });
    await repository.save(set);
    expect(await repository.get(ID_A)).toEqual(set);
    const files = await readdir(join(dataDir, 'question-sets'));
    expect(files).toEqual([`${ID_A}.json`]);
    expect(JSON.parse(await readFile(join(dataDir, 'question-sets', `${ID_A}.json`), 'utf8'))).toEqual(set);
  });

  it('清單依匯入時間由新到舊', async () => {
    await repository.save(sampleQuestionSet({ id: ID_A, name: '最舊', importedAt: '2026-10-20T01:00:00.000Z' }));
    await repository.save(sampleQuestionSet({ id: ID_B, name: '最新', importedAt: '2026-10-22T01:00:00.000Z' }));
    await repository.save(sampleQuestionSet({ id: ID_C, name: '中間', importedAt: '2026-10-21T01:00:00.000Z' }));
    expect((await repository.list()).map((item) => item.name)).toEqual(['最新', '中間', '最舊']);
  });

  it('清單項目是 QuestionSetSummary', async () => {
    const set = sampleQuestionSet({ id: ID_A });
    await repository.save(set);
    expect(await repository.list()).toEqual([
      {
        id: ID_A,
        name: 'T2-group - 學習單',
        importedAt: '2026-10-21T06:30:00.000Z',
        sourceKind: 'xlsx',
        sourceTitle: 'T2-group.xlsx',
        sheetName: '學習單',
        questionCount: 2,
        groupCount: 1,
      },
    ]);
    expect(toQuestionSetSummary(sampleQuestionSet({ source: { kind: 'google', spreadsheetId: 'abc', spreadsheetTitle: '計概學習單', sheetName: '學習單', sheetId: 0 } })).sourceTitle).toBe('計概學習單');
  });

  it('沒有資料夾時清單是空的', async () => {
    expect(await repository.list()).toEqual([]);
  });

  it('寫入經由 .tmp 再改名：完成後沒有暫存檔，殘留的暫存檔不會出現在清單', async () => {
    await mkdir(join(dataDir, 'question-sets'), { recursive: true });
    await writeFile(join(dataDir, 'question-sets', `${ID_B}.json.tmp`), '{"半寫入":');
    await repository.save(sampleQuestionSet({ id: ID_A }));
    const files = (await readdir(join(dataDir, 'question-sets'))).sort();
    expect(files).toEqual([`${ID_A}.json`, `${ID_B}.json.tmp`]);
    expect((await repository.list()).map((item) => item.id)).toEqual([ID_A]);
  });

  it('損毀的 JSON 檔被略過並記 log，清單其他項目正常', async () => {
    await repository.save(sampleQuestionSet({ id: ID_A }));
    await writeFile(join(dataDir, 'question-sets', `${ID_B}.json`), '{ 這不是 JSON');
    await writeFile(join(dataDir, 'question-sets', `${ID_C}.json`), JSON.stringify({ schemaVersion: 1, id: ID_C }));
    expect((await repository.list()).map((item) => item.id)).toEqual([ID_A]);
    expect(await repository.get(ID_B)).toBeNull();
    const log = logLines.join('');
    expect(log).toContain(`${ID_B}.json`);
    expect(log).toContain(`${ID_C}.json`);
  });

  it('檔名與內容的編號不一致時略過', async () => {
    await mkdir(join(dataDir, 'question-sets'), { recursive: true });
    await writeFile(join(dataDir, 'question-sets', `${ID_B}.json`), JSON.stringify(sampleQuestionSet({ id: ID_A })));
    expect(await repository.list()).toEqual([]);
    expect(await repository.get(ID_B)).toBeNull();
  });

  it('不存在或格式不對的編號取不到，也不會讀到資料夾以外的檔案', async () => {
    expect(await repository.get(ID_A)).toBeNull();
    expect(await repository.get('../../etc/passwd')).toBeNull();
    expect(await repository.getSourceFile('../secret')).toBeNull();
  });

  it('.xlsx 來源另存原始檔，逐位元組相同（FR-022）', async () => {
    const data = Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2, 3, 255]);
    await repository.save(sampleQuestionSet({ id: ID_A, source: { kind: 'xlsx', fileName: 'T2.xlsx', sheetName: '學習單', storedFile: `${ID_A}.source.xlsx` } }), data);
    const stored = await repository.getSourceFile(ID_A);
    expect(stored?.equals(data)).toBe(true);
    expect((await readdir(join(dataDir, 'question-sets'))).sort()).toEqual([`${ID_A}.json`, `${ID_A}.source.xlsx`]);
    expect(await repository.getSourceFile(ID_B)).toBeNull();
  });
});
