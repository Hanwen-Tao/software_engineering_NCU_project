import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { TeacherTokenSchema } from '@buzzer/shared';

/** 通過 PIN 的老師頁面；`sessionId` 寫進階段切換紀錄（002 data-model「PhaseTransition」）。 */
export interface TeacherSession {
  sessionId: string;
}

export interface IssuedTeacherSession extends TeacherSession {
  /** 老師憑證：32 個隨機位元組的 base64url，前端存在分頁的 sessionStorage。 */
  token: string;
}

const TOKEN_BYTES = 32;

/**
 * 老師 PIN 比對與老師憑證（002 research R-01）。
 * 憑證只存在這個實例的記憶體，伺服器重新啟動後全部失效，老師要重新輸入 PIN。
 */
export class TeacherAuth {
  readonly #pinDigest: Buffer;
  readonly #sessions = new Map<string, TeacherSession>();

  constructor(pin: string) {
    this.#pinDigest = digest(pin.trim());
  }

  /** 先把兩邊各做 SHA-256 再比對，比對時間不會透露 PIN 的長度或內容。 */
  verifyPin(input: string): boolean {
    return timingSafeEqual(digest(input.trim()), this.#pinDigest);
  }

  /** PIN 正確時發出新的憑證；錯誤時回傳 `null`。 */
  login(pin: string): IssuedTeacherSession | null {
    if (!this.verifyPin(pin)) {
      return null;
    }
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    const session: TeacherSession = { sessionId: randomUUID() };
    this.#sessions.set(token, session);
    return { token, ...session };
  }

  /** 憑證有效時回傳對應的老師頁面；沒有發出過、格式不對或不是字串時回傳 `null`。 */
  verify(token: unknown): TeacherSession | null {
    if (!TeacherTokenSchema.safeParse(token).success) {
      return null;
    }
    return this.#sessions.get(token as string) ?? null;
  }
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}
