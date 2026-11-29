import { type DestinationStream, type LevelWithSilent, type Logger, pino } from 'pino';

export type { Logger };

/**
 * 一律遮蔽的欄位（research R-17、憲章原則五）。pino 的 `*` 只代表一層，所以最上層的金鑰欄位另外列出。
 * 原則上不要把金鑰檔或請求標頭整個寫進 log；這裡是最後一道防線。
 */
export const LOG_REDACT_PATHS = [
  'private_key',
  'client_secret',
  '*.private_key',
  '*.client_secret',
  'credentials',
  'req.headers.authorization',
  'req.headers.cookie',
  // 002：老師 PIN 與老師憑證（002 research R-01）
  'pin',
  '*.pin',
  'teacherToken',
  '*.teacherToken',
];

/** 建立 pino logger，輸出 JSON 到標準輸出；測試可以傳入自己的輸出目標。 */
export function createLogger(level: LevelWithSilent, destination?: DestinationStream): Logger {
  const options = { level, redact: { paths: LOG_REDACT_PATHS, censor: '[已遮蔽]' } };
  return destination === undefined ? pino(options) : pino(options, destination);
}
