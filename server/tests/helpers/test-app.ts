import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../../src/app';
import type { GoogleImport, GoogleImportStatus } from '../../src/guided-notes/google-auth';
import { GoogleSheetsSource, type SpreadsheetData } from '../../src/guided-notes/google-sheets-source';
import { ImportService } from '../../src/import/import-service';
import { PreviewStore } from '../../src/import/preview-store';
import { createLogger } from '../../src/logger';
import { JsonFileQuestionSetRepository } from '../../src/question-sets/json-file-question-set-repository';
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
}

/**
 * 組裝整個伺服器，外部服務以假物件取代（plan「全專案共用約定」第 8 點）：
 * Google 用假的 sheets 用戶端、時間用可前進的假時鐘、資料放在暫存資料夾、編號依序產生。
 */
export async function createTestApp(options: TestAppOptions = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), 'buzzer-app-'));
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

  const questionSets = new JsonFileQuestionSetRepository(dataDir, logger);
  const importService = new ImportService({
    previews: new PreviewStore(clock),
    questionSets,
    google,
    parseOptions: {},
    clock,
    newId,
    logger,
  });
  const app = createApp({ webDistDir: options.webDistDir ?? null, logger, importService, questionSets });

  return {
    app,
    dataDir,
    questionSets,
    googleCalls: calls,
    advance: (ms: number) => {
      now += ms;
    },
    cleanup: () => rm(dataDir, { recursive: true, force: true }),
  };
}
