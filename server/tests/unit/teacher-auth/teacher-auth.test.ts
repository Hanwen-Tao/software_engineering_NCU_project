import { randomInt } from 'node:crypto';
import { TeacherTokenSchema } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { TeacherAuth } from '../../../src/teacher-auth/teacher-auth';

/** 測試用 PIN 每次執行時隨機產生，repo 不寫任何 PIN（憲章原則五）。 */
function randomPin(): string {
  return String(randomInt(10_000_000, 100_000_000));
}

describe('TeacherAuth（002 research R-01）', () => {
  it('PIN 正確時發出 43 個字元的 base64url 憑證與 UUID 老師頁面編號', () => {
    const pin = randomPin();
    const auth = new TeacherAuth(pin);
    const session = auth.login(pin);
    expect(session).not.toBeNull();
    expect(TeacherTokenSchema.safeParse(session?.token).success).toBe(true);
    expect(session?.sessionId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u);
  });

  it('每次登入都發出不同的憑證與老師頁面編號', () => {
    const pin = randomPin();
    const auth = new TeacherAuth(pin);
    const first = auth.login(pin);
    const second = auth.login(pin);
    expect(first?.token).not.toBe(second?.token);
    expect(first?.sessionId).not.toBe(second?.sessionId);
  });

  it('錯誤的 PIN、空字串、長度不同的 PIN 都不發出憑證', () => {
    const pin = randomPin();
    const auth = new TeacherAuth(pin);
    const wrong = String((Number(pin) + 1) % 100_000_000).padStart(8, '0');
    for (const attempt of [wrong, '', pin.slice(0, -1), `${pin}0`, pin.toLowerCase().replace(/\d/u, 'x')]) {
      expect(auth.verifyPin(attempt)).toBe(false);
      expect(auth.login(attempt)).toBeNull();
    }
  });

  it('前後空白不影響比對', () => {
    const pin = randomPin();
    const auth = new TeacherAuth(pin);
    expect(auth.verifyPin(`  ${pin}\n`)).toBe(true);
    expect(new TeacherAuth(` ${pin} `).verifyPin(pin)).toBe(true);
  });

  it('verify 對發出的憑證回傳同一個老師頁面編號，對未發出或格式錯誤的憑證回傳 null', () => {
    const pin = randomPin();
    const auth = new TeacherAuth(pin);
    const session = auth.login(pin);
    if (session === null) throw new Error('應該發出憑證');
    expect(auth.verify(session.token)).toEqual({ sessionId: session.sessionId });

    const otherToken = `${session.token.slice(0, -1)}${session.token.endsWith('A') ? 'B' : 'A'}`;
    expect(auth.verify(otherToken)).toBeNull();
    expect(auth.verify('')).toBeNull();
    expect(auth.verify('not a token')).toBeNull();
    expect(auth.verify(`${session.token}x`)).toBeNull();
    expect(auth.verify(undefined)).toBeNull();
    expect(auth.verify(42)).toBeNull();
  });

  it('新的實例不承認舊實例發出的憑證（模擬伺服器重新啟動）', () => {
    const pin = randomPin();
    const before = new TeacherAuth(pin);
    const session = before.login(pin);
    if (session === null) throw new Error('應該發出憑證');
    const after = new TeacherAuth(pin);
    expect(after.verify(session.token)).toBeNull();
  });
});
