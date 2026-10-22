import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createGoogleImport, inspectGoogleCredentials } from '../../../src/guided-notes/google-auth';
import { createLogger } from '../../../src/logger';

// 假金鑰：值不是真正的私鑰，只用來確認任何輸出都不含它。
const FAKE_KEY_MARK = 'not-a-real-key-for-tests';
const FAKE_EMAIL = 'quiz-import@example-project.iam.gserviceaccount.com';

describe('Google 服務帳號設定（FR-005、FR-006）', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'buzzer-google-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  async function writeKey(content: unknown): Promise<string> {
    const path = join(dir, 'key.json');
    await writeFile(path, typeof content === 'string' ? content : JSON.stringify(content));
    return path;
  }

  it('沒有設定 → NO_CREDENTIALS', () => {
    expect(inspectGoogleCredentials(null)).toEqual({ enabled: false, reason: 'NO_CREDENTIALS' });
  });

  it('檔案不存在 → CREDENTIALS_FILE_MISSING', () => {
    expect(inspectGoogleCredentials(join(dir, 'missing.json'))).toEqual({ enabled: false, reason: 'CREDENTIALS_FILE_MISSING' });
  });

  it.each([
    ['不是 JSON', 'not json'],
    ['OAuth 用戶端檔', { installed: { client_id: 'x' } }],
    ['缺少 client_email', { type: 'service_account', private_key: FAKE_KEY_MARK }],
    ['缺少 private_key', { type: 'service_account', client_email: FAKE_EMAIL }],
  ])('%s → CREDENTIALS_INVALID', async (_name, content) => {
    expect(inspectGoogleCredentials(await writeKey(content))).toEqual({ enabled: false, reason: 'CREDENTIALS_INVALID' });
  });

  it('路徑是資料夾 → CREDENTIALS_INVALID', () => {
    expect(inspectGoogleCredentials(dir)).toEqual({ enabled: false, reason: 'CREDENTIALS_INVALID' });
  });

  it('正常時只取出 client_email，不含 private_key', async () => {
    const path = await writeKey({ type: 'service_account', client_email: FAKE_EMAIL, private_key: FAKE_KEY_MARK, private_key_id: 'id' });
    const status = inspectGoogleCredentials(path);
    expect(status).toEqual({ enabled: true, serviceAccountEmail: FAKE_EMAIL, credentialsPath: path });
    expect(JSON.stringify(status)).not.toContain(FAKE_KEY_MARK);
  });

  it('啟動時的 log 只記錄是否啟用與 email，不含金鑰內容', async () => {
    const path = await writeKey({ type: 'service_account', client_email: FAKE_EMAIL, private_key: FAKE_KEY_MARK });
    const lines: string[] = [];
    const logger = createLogger('info', { write: (chunk: string) => void lines.push(chunk) });
    const google = createGoogleImport(path, logger);
    expect(google.status).toMatchObject({ enabled: true, serviceAccountEmail: FAKE_EMAIL });
    expect(lines.join('')).toContain(FAKE_EMAIL);
    expect(lines.join('')).not.toContain(FAKE_KEY_MARK);
  });

  it('停用時 log 記錄原因', () => {
    const lines: string[] = [];
    const logger = createLogger('info', { write: (chunk: string) => void lines.push(chunk) });
    const google = createGoogleImport(null, logger);
    expect(google.status).toEqual({ enabled: false, reason: 'NO_CREDENTIALS' });
    expect(lines.join('')).toContain('NO_CREDENTIALS');
    expect(() => google.source('abc')).toThrow();
  });
});
