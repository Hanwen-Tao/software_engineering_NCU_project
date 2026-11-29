import { randomInt } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import type { GoogleImport, GoogleImportStatus } from '../../src/guided-notes/google-auth';
import { GoogleSheetsSource, type SpreadsheetData } from '../../src/guided-notes/google-sheets-source';
import { createLogger } from '../../src/logger';
import type { RandomInt } from '../../src/random';
import { buildApp } from '../../src/server';
import { TeacherAuth } from '../../src/teacher-auth/teacher-auth';
import { type FakeSpreadsheet, fakeGoogleExport } from './fake-spreadsheet';
import { fakeSheetsClient, t2SheetsResponse } from './google-fake';

export const TEST_SERVICE_ACCOUNT = 'quiz-import@example-project.iam.gserviceaccount.com';

export interface TestAppOptions {
  /** 預設為啟用、服務帳號為 TEST_SERVICE_ACCOUNT。 */
  googleStatus?: GoogleImportStatus;
  /** 假的 Google 回應；預設回傳 T2。 */
  respond?: (spreadsheetId: string) => Promise<SpreadsheetData>;
  /** Google 逾時（毫秒）；測試逾時時設小一點。 */
  googleTimeoutMs?: number;
  webDistDir?: string | null;
  start?: string;
  /** 產生活動代碼的亂數；預設為 `crypto.randomInt`。 */
  randomInt?: RandomInt;
  /** 使用既有的資料目錄（模擬重新啟動）；清除仍由建立該目錄的一方負責。 */
  dataDirOverride?: string;
  /** 004 匯出使用的假試算表；預設沒有任何試算表。 */
  spreadsheets?: FakeSpreadsheet[];
}

/**
 * 組裝整個伺服器，外部服務以假物件取代（plan「全專案共用約定」第 8 點）：
 * Google 用假的 sheets 用戶端、時間用可前進的假時鐘、資料放在暫存資料夾、編號依序產生。
 * 老師 PIN 每次建立時隨機產生，repo 不寫任何 PIN（憲章原則五）；`teacher` 是已附上老師憑證的 supertest agent，
 * `teacherToken()` 另外取得一張新的老師憑證。
 */
export async function createTestApp(options: TestAppOptions = {}) {
  const dataDir = options.dataDirOverride ?? (await mkdtemp(join(tmpdir(), 'buzzer-app-')));
  let now = new Date(options.start ?? '2026-10-22T06:00:00.000Z').getTime();
  const clock = () => new Date(now);
  let sequence = 0;
  const newId = () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`;
  const logger = createLogger('silent');

  const respond = options.respond ?? (async () => t2SheetsResponse());
  const { client, calls } = fakeSheetsClient((params) => respond(params.spreadsheetId));
  const status: GoogleImportStatus = options.googleStatus ?? { enabled: true, serviceAccountEmail: TEST_SERVICE_ACCOUNT, credentialsPath: '/not/used.json' };
  const google: GoogleImport = {
    status,
    source: (spreadsheetId) => new GoogleSheetsSource(client, spreadsheetId, options.googleTimeoutMs === undefined ? {} : { timeoutMs: options.googleTimeoutMs }),
  };

  const teacherPin = String(randomInt(10_000_000, 100_000_000));
  const teacherAuth = new TeacherAuth(teacherPin);
  const { app, questionSets, activities } = await buildApp({
    dataDir,
    webDistDir: options.webDistDir ?? null,
    logger,
    google,
    parseOptions: {},
    teacherAuth,
    clock,
    newId,
    randomInt: options.randomInt ?? randomInt,
    googleExport: fakeGoogleExport(options.spreadsheets ?? [], status),
  });
  const teacherToken = () => {
    const session = teacherAuth.login(teacherPin);
    if (session === null) throw new Error('測試用 PIN 應該正確');
    return session.token;
  };

  return {
    app,
    dataDir,
    questionSets,
    activities,
    googleCalls: calls,
    teacherPin,
    teacherAuth,
    teacherToken,
    /** 每個請求都附上 `Authorization: Bearer <老師憑證>`，用來呼叫 `/api/teacher` 之下的 API。 */
    teacher: request.agent(app).set('Authorization', `Bearer ${teacherToken()}`),
    /** 假時鐘（006 的判錯事件時間使用）。 */
    clock,
    advance: (ms: number) => {
      now += ms;
    },
    cleanup: () => (options.dataDirOverride === undefined ? rm(dataDir, { recursive: true, force: true }) : Promise.resolve()),
  };
}
