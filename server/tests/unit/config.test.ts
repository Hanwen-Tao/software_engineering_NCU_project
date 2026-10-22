import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ConfigError, DEFAULT_HEADER_KEYWORDS, REPO_ROOT, loadConfig, parseConfig } from '../../src/config';

const ROOT = resolve('/srv/buzzer');

describe('parseConfig', () => {
  it('沒有任何設定時使用預設值', () => {
    const config = parseConfig({}, ROOT);
    expect(config).toEqual({
      port: 3000,
      host: '127.0.0.1',
      dataDir: join(ROOT, 'data'),
      logLevel: 'info',
      googleCredentialsPath: null,
      headerKeywords: DEFAULT_HEADER_KEYWORDS,
    });
    expect(DEFAULT_HEADER_KEYWORDS).toEqual({ number: ['題號'], question: ['題目'], answer: ['作答'] });
  });

  it('相對路徑以 repo 根目錄為準，不受目前目錄影響（research R-16）', () => {
    const config = parseConfig({ DATA_DIR: 'runtime/data', GOOGLE_APPLICATION_CREDENTIALS: '../keys/sa.json' }, ROOT);
    expect(config.dataDir).toBe(join(ROOT, 'runtime', 'data'));
    expect(config.googleCredentialsPath).toBe(resolve(ROOT, '../keys/sa.json'));
  });

  it('絕對路徑保持不變', () => {
    const dataDir = resolve('/var/buzzer-data');
    expect(parseConfig({ DATA_DIR: dataDir }, ROOT).dataDir).toBe(dataDir);
  });

  it('空白的設定值視為沒有設定', () => {
    const config = parseConfig({ PORT: ' ', HOST: '', DATA_DIR: '  ', LOG_LEVEL: '', GOOGLE_APPLICATION_CREDENTIALS: '   ' }, ROOT);
    expect(config.port).toBe(3000);
    expect(config.host).toBe('127.0.0.1');
    expect(config.dataDir).toBe(join(ROOT, 'data'));
    expect(config.logLevel).toBe('info');
    expect(config.googleCredentialsPath).toBeNull();
  });

  it('讀取連接埠、綁定位址與記錄等級', () => {
    const config = parseConfig({ PORT: '3100', HOST: '0.0.0.0', LOG_LEVEL: 'debug' }, ROOT);
    expect(config).toMatchObject({ port: 3100, host: '0.0.0.0', logLevel: 'debug' });
  });

  it('表頭關鍵字以逗號分隔（半形或全形），去除空白並略過空項目', () => {
    const config = parseConfig(
      { GN_NUMBER_KEYWORDS: ' 題號 , 編號 ,, ', GN_QUESTION_KEYWORDS: '題目，問題', GN_ANSWER_KEYWORDS: '作答' },
      ROOT,
    );
    expect(config.headerKeywords).toEqual({ number: ['題號', '編號'], question: ['題目', '問題'], answer: ['作答'] });
  });

  it('表頭關鍵字全部是空的時候使用預設值', () => {
    const config = parseConfig({ GN_NUMBER_KEYWORDS: ' , ', GN_ANSWER_KEYWORDS: '' }, ROOT);
    expect(config.headerKeywords.number).toEqual(['題號']);
    expect(config.headerKeywords.answer).toEqual(['作答']);
  });

  it.each(['abc', '-1', '65536', '30.5'])('PORT=%s 無效時拋出 ConfigError，訊息指出設定名稱', (port) => {
    expect(() => parseConfig({ PORT: port }, ROOT)).toThrow(ConfigError);
    expect(() => parseConfig({ PORT: port }, ROOT)).toThrow(/PORT/);
  });

  it('LOG_LEVEL 無效時拋出 ConfigError 並列出可用的值', () => {
    expect(() => parseConfig({ LOG_LEVEL: 'verbose' }, ROOT)).toThrow(/LOG_LEVEL.*info/);
  });
});

describe('loadConfig', () => {
  let dir: string | null = null;
  const touched = ['PORT', 'LOG_LEVEL', 'GN_ANSWER_KEYWORDS'];
  const saved = new Map(touched.map((key) => [key, process.env[key]]));

  afterEach(async () => {
    for (const [key, value] of saved) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    if (dir !== null) {
      await rm(dir, { recursive: true, force: true });
      dir = null;
    }
  });

  it('repo 根目錄是 server 的上一層', () => {
    expect(join(REPO_ROOT, 'server', 'src', 'config.ts')).toBe(join(import.meta.dirname, '..', '..', 'src', 'config.ts'));
  });

  it('讀取 repo 根目錄的 .env；環境變數已設定時以環境變數為準', async () => {
    dir = await mkdtemp(join(tmpdir(), 'buzzer-config-'));
    await writeFile(join(dir, '.env'), 'PORT=3200\nLOG_LEVEL=warn\nGN_ANSWER_KEYWORDS=作答,回答\n');
    process.env.LOG_LEVEL = 'error';
    delete process.env.PORT;
    delete process.env.GN_ANSWER_KEYWORDS;

    const config = loadConfig(dir);
    expect(config.port).toBe(3200);
    expect(config.logLevel).toBe('error');
    expect(config.headerKeywords.answer).toEqual(['作答', '回答']);
    expect(config.dataDir).toBe(join(dir, 'data'));
  });

  it('沒有 .env 時直接使用環境變數', async () => {
    dir = await mkdtemp(join(tmpdir(), 'buzzer-config-'));
    process.env.PORT = '3300';
    expect(loadConfig(dir).port).toBe(3300);
  });
});
