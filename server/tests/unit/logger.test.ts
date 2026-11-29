import { describe, expect, it } from 'vitest';
import { createLogger } from '../../src/logger';

function captureLogger() {
  const lines: Record<string, unknown>[] = [];
  const logger = createLogger('info', {
    write(chunk: string) {
      lines.push(JSON.parse(chunk) as Record<string, unknown>);
    },
  });
  return { logger, lines };
}

describe('logger 遮蔽機敏資料（research R-17）', () => {
  it('金鑰檔內容的 private_key 與 client_secret 被遮蔽，服務帳號 email 保留', () => {
    const { logger, lines } = captureLogger();
    logger.info({ key: { client_email: 'quiz-import@example.iam.gserviceaccount.com', private_key: 'not-a-real-key', client_secret: 'not-a-real-secret' } }, '測試');
    const text = JSON.stringify(lines);
    expect(text).not.toContain('not-a-real-key');
    expect(text).not.toContain('not-a-real-secret');
    expect(text).toContain('quiz-import@example.iam.gserviceaccount.com');
  });

  it('最上層的 private_key 也被遮蔽', () => {
    const { logger, lines } = captureLogger();
    logger.info({ private_key: 'not-a-real-key' }, '測試');
    expect(JSON.stringify(lines)).not.toContain('not-a-real-key');
  });

  it('整個 credentials 物件被遮蔽', () => {
    const { logger, lines } = captureLogger();
    logger.info({ credentials: { token: 'not-a-real-token' } }, '測試');
    expect(JSON.stringify(lines)).not.toContain('not-a-real-token');
  });

  it('請求的 authorization 與 cookie 標頭被遮蔽', () => {
    const { logger, lines } = captureLogger();
    logger.info({ req: { headers: { authorization: 'Bearer not-a-real-token', cookie: 'sid=not-a-real-cookie', host: 'localhost' } } }, '測試');
    const text = JSON.stringify(lines);
    expect(text).not.toContain('not-a-real-token');
    expect(text).not.toContain('not-a-real-cookie');
    expect(text).toContain('localhost');
  });

  it('老師 PIN 與老師憑證被遮蔽（002 research R-01）', () => {
    const { logger, lines } = captureLogger();
    logger.info({ pin: 'not-a-real-pin-1', body: { pin: 'not-a-real-pin-2' } }, '測試');
    logger.info({ teacherToken: 'not-a-real-token-1', auth: { teacherToken: 'not-a-real-token-2' } }, '測試');
    const text = JSON.stringify(lines);
    for (const secret of ['not-a-real-pin-1', 'not-a-real-pin-2', 'not-a-real-token-1', 'not-a-real-token-2']) {
      expect(text).not.toContain(secret);
    }
  });

  it('依記錄等級過濾', () => {
    const lines: string[] = [];
    const logger = createLogger('warn', { write: (chunk: string) => void lines.push(chunk) });
    logger.info('不會出現');
    logger.warn('會出現');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('會出現');
  });
});
