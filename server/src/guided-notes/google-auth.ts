import { readFileSync, statSync } from 'node:fs';
import type { GoogleDisabledReason } from '@buzzer/shared';
import { sheets } from '@googleapis/sheets';
import { GoogleAuth } from 'google-auth-library';
import type { Logger } from '../logger';
import { GoogleSheetsSource, type SheetsClient } from './google-sheets-source';
import type { GuidedNotesSource } from './source';

/** 本子功能只要求唯讀權限，從權限層面保證不會修改試算表（FR-005）。004 需要寫入時另外建立用戶端。 */
export const SHEETS_READONLY_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';

export type GoogleImportStatus =
  | { enabled: true; serviceAccountEmail: string; credentialsPath: string }
  | { enabled: false; reason: GoogleDisabledReason };

/** 匯入服務使用的 Google 介面；測試以假物件取代。 */
export interface GoogleImport {
  readonly status: GoogleImportStatus;
  /** 建立讀取這份試算表的來源；Google 匯入停用時拋出錯誤（呼叫前先檢查 `status`）。 */
  source(spreadsheetId: string): GuidedNotesSource;
}

/**
 * 檢查服務帳號金鑰檔（FR-006）：只確認格式並取出 `client_email`，
 * 金鑰檔的其他內容不保存、不記錄、不回傳（research R-08、憲章原則五）。
 */
export function inspectGoogleCredentials(credentialsPath: string | null): GoogleImportStatus {
  if (credentialsPath === null) {
    return { enabled: false, reason: 'NO_CREDENTIALS' };
  }
  let isFile: boolean;
  try {
    isFile = statSync(credentialsPath).isFile();
  } catch {
    return { enabled: false, reason: 'CREDENTIALS_FILE_MISSING' };
  }
  if (!isFile) {
    return { enabled: false, reason: 'CREDENTIALS_INVALID' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(credentialsPath, 'utf8'));
  } catch {
    return { enabled: false, reason: 'CREDENTIALS_INVALID' };
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('type' in parsed) ||
    parsed.type !== 'service_account' ||
    !('client_email' in parsed) ||
    typeof parsed.client_email !== 'string' ||
    parsed.client_email === '' ||
    !('private_key' in parsed) ||
    typeof parsed.private_key !== 'string'
  ) {
    return { enabled: false, reason: 'CREDENTIALS_INVALID' };
  }
  return { enabled: true, serviceAccountEmail: parsed.client_email, credentialsPath };
}

/** 依設定建立 Google 匯入；啟動時記錄是否啟用與服務帳號 email（或停用原因）。 */
export function createGoogleImport(credentialsPath: string | null, logger: Logger): GoogleImport {
  const status = inspectGoogleCredentials(credentialsPath);
  if (status.enabled) {
    logger.info({ serviceAccountEmail: status.serviceAccountEmail }, 'Google 試算表匯入已啟用');
  } else {
    logger.warn({ reason: status.reason }, 'Google 試算表匯入停用，仍可上傳 .xlsx');
  }

  let client: SheetsClient | null = null;
  return {
    status,
    source(spreadsheetId) {
      if (!status.enabled) {
        throw new Error('Google 試算表匯入停用');
      }
      client ??= sheets({ version: 'v4', auth: new GoogleAuth({ keyFile: status.credentialsPath, scopes: [SHEETS_READONLY_SCOPE] }) });
      return new GoogleSheetsSource(client, spreadsheetId);
    },
  };
}
