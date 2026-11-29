import { afterEach, describe, expect, it, vi } from 'vitest';
import { newRandomId } from '../src/session/random-id';

describe('分頁代碼與提交編號（003 research R-05）', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('是 32 個小寫十六進位字元', () => {
    expect(newRandomId()).toMatch(/^[0-9a-f]{32}$/u);
  });

  it('連續產生 100 次不重複', () => {
    const ids = new Set(Array.from({ length: 100 }, () => newRandomId()));
    expect(ids.size).toBe(100);
  });

  it('不使用 crypto.randomUUID（以區網 IP 開啟的 HTTP 頁面不能使用）', () => {
    vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
      throw new Error('randomUUID 只能在安全環境使用');
    });
    expect(newRandomId()).toMatch(/^[0-9a-f]{32}$/u);
  });
});
