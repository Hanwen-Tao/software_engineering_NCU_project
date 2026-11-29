import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { LevelWithSilent } from 'pino';

/**
 * 伺服器設定（research R-16）。新增環境變數時，同時修改這裡、`.env.example` 與 README
 * （plan「全專案共用約定」第 7 點）。
 */

/** repo 根目錄。npm workspaces 執行子套件指令時目前目錄會變成 `server/`，所以相對路徑一律以這裡為準。 */
export const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));

export interface HeaderKeywords {
  number: string[];
  question: string[];
  answer: string[];
}

export interface Config {
  port: number;
  host: string;
  /** 絕對路徑。 */
  dataDir: string;
  logLevel: LevelWithSilent;
  /** Google 服務帳號金鑰檔的絕對路徑；沒有設定時為 `null`，Google 匯入停用（FR-006）。 */
  googleCredentialsPath: string | null;
  /** 辨識學習單表頭的關鍵字（FR-007）。 */
  headerKeywords: HeaderKeywords;
  /** 老師 PIN（002 research R-01）；沒有設定時為 `null`，啟動時自動產生。這個值不得寫進 log。 */
  teacherPin: string | null;
}

export const DEFAULT_HEADER_KEYWORDS: Readonly<HeaderKeywords> = Object.freeze({
  number: ['題號'],
  question: ['題目'],
  answer: ['作答'],
});

const LOG_LEVELS: readonly LevelWithSilent[] = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];

/** 設定值無效。訊息直接顯示在終端機，說明哪個設定錯了、該怎麼改。 */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

/** 讀取 repo 根目錄的 `.env`（存在時），再解析設定。已設定的環境變數優先於 `.env`。 */
export function loadConfig(repoRoot: string = REPO_ROOT): Config {
  const envFile = join(repoRoot, '.env');
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }
  return parseConfig(process.env, repoRoot);
}

/** 由環境變數解析設定；空白的值視為沒有設定。 */
export function parseConfig(env: Readonly<Record<string, string | undefined>>, repoRoot: string): Config {
  const read = (name: string): string | null => {
    const value = env[name]?.trim();
    return value === undefined || value === '' ? null : value;
  };

  const credentials = read('GOOGLE_APPLICATION_CREDENTIALS');
  return {
    port: parsePort(read('PORT')),
    host: read('HOST') ?? '127.0.0.1',
    dataDir: resolve(repoRoot, read('DATA_DIR') ?? 'data'),
    logLevel: parseLogLevel(read('LOG_LEVEL')),
    googleCredentialsPath: credentials === null ? null : resolve(repoRoot, credentials),
    headerKeywords: {
      number: parseKeywords(read('GN_NUMBER_KEYWORDS'), DEFAULT_HEADER_KEYWORDS.number),
      question: parseKeywords(read('GN_QUESTION_KEYWORDS'), DEFAULT_HEADER_KEYWORDS.question),
      answer: parseKeywords(read('GN_ANSWER_KEYWORDS'), DEFAULT_HEADER_KEYWORDS.answer),
    },
    teacherPin: parseTeacherPin(read('TEACHER_PIN')),
  };
}

function parsePort(value: string | null): number {
  if (value === null) {
    return 3000;
  }
  const port = /^\d+$/.test(value) ? Number(value) : Number.NaN;
  if (!Number.isInteger(port) || port > 65535) {
    throw new ConfigError(`PORT 必須是 0～65535 的整數，目前是「${value}」。請修改 .env 的 PORT。`);
  }
  return port;
}

function parseLogLevel(value: string | null): LevelWithSilent {
  if (value === null) {
    return 'info';
  }
  const level = LOG_LEVELS.find((candidate) => candidate === value);
  if (level === undefined) {
    throw new ConfigError(`LOG_LEVEL 必須是 ${LOG_LEVELS.join('、')} 其中之一，目前是「${value}」。`);
  }
  return level;
}

/** 4～32 個字元、不含空白。錯誤訊息不得包含設定的值，避免 PIN 出現在終端機或截圖中。 */
function parseTeacherPin(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  const length = Array.from(value).length;
  if (length < 4 || length > 32 || /\s/u.test(value)) {
    throw new ConfigError('TEACHER_PIN 必須是 4～32 個字元，而且不能有空白。請修改 .env 的 TEACHER_PIN，或刪掉這一行改用啟動時自動產生的 PIN。');
  }
  return value;
}

/** 以半形或全形逗號分隔，去除空白並略過空項目；全部是空的時候使用預設值。 */
function parseKeywords(value: string | null, fallback: readonly string[]): string[] {
  const keywords = (value ?? '')
    .split(/[,，]/)
    .map((keyword) => keyword.trim())
    .filter((keyword) => keyword !== '');
  return keywords.length > 0 ? keywords : [...fallback];
}
