import { sheets } from '@googleapis/sheets';
import { GoogleAuth } from 'google-auth-library';
import type { GoogleImportStatus } from '../guided-notes/google-auth';
import { GOOGLE_TIMEOUT_MS, GoogleSheetsSource, type SheetsClient } from '../guided-notes/google-sheets-source';
import type { GuidedNotesSource } from '../guided-notes/source';

/** 004 寫回需要的權限；001 的匯入仍只用唯讀權限（research R-06）。 */
export const SHEETS_WRITE_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

/** 要寫入的一格：值是文字、數字或布林（還原時寫回原值；空白寫成空字串）。 */
export interface CellWrite {
  a1: string;
  value: string | number | boolean;
}

/** 回寫目標（plan「圖與程式的對照」）：之後恢復 E4-4 時可以加 `.xlsx` 實作。 */
export interface SheetsWriter {
  /** 一次寫入所有格子（FR-010）；失敗時拋出 `WriteError`。 */
  writeCells(sheetName: string, cells: readonly CellWrite[]): Promise<void>;
}

export class WriteError extends Error {
  readonly kind: 'permission' | 'failed';

  constructor(kind: 'permission' | 'failed', message: string, options: { cause?: unknown } = {}) {
    super(message, { cause: options.cause });
    this.name = 'WriteError';
    this.kind = kind;
  }
}

/** 匯出服務使用的 Google 介面；測試以假的試算表取代。 */
export interface GoogleExport {
  readonly status: GoogleImportStatus;
  /** 重新讀取試算表（與 001 相同的網格格式）。 */
  source(spreadsheetId: string): GuidedNotesSource;
  writer(spreadsheetId: string): SheetsWriter;
}

export interface BatchUpdateParams {
  spreadsheetId: string;
  requestBody: { valueInputOption: 'RAW'; data: { range: string; values: (string | number | boolean)[][] }[] };
}

/** sheets 用戶端中寫回用到的部分；`@googleapis/sheets` 的用戶端符合這個介面，測試可以換成假物件。 */
export interface SheetsWriteClient extends SheetsClient {
  spreadsheets: SheetsClient['spreadsheets'] & {
    values: { batchUpdate(params: BatchUpdateParams, options?: { timeout?: number }): Promise<unknown> };
  };
}

/** `'工作表'!H5`：工作表名稱一律加單引號，名稱中的單引號重複一次（A1 表示法的規則）。 */
export function a1Range(sheetName: string, a1: string): string {
  return `'${sheetName.replaceAll("'", "''")}'!${a1}`;
}

/**
 * Google 試算表回寫（research R-06）：`spreadsheets.values.batchUpdate` 一次寫入所有格子，`valueInputOption: 'RAW'`，
 * 所以「=1+1」「001」「2026/1/1」都保存為學生輸入的文字（FR-009）。Google 回 403 時是權限不足。
 */
export class GoogleSheetsWriter implements SheetsWriter {
  readonly #client: SheetsWriteClient;
  readonly #spreadsheetId: string;

  constructor(client: SheetsWriteClient, spreadsheetId: string) {
    this.#client = client;
    this.#spreadsheetId = spreadsheetId;
  }

  async writeCells(sheetName: string, cells: readonly CellWrite[]): Promise<void> {
    if (cells.length === 0) return;
    try {
      await this.#client.spreadsheets.values.batchUpdate(
        {
          spreadsheetId: this.#spreadsheetId,
          requestBody: { valueInputOption: 'RAW', data: cells.map((cell) => ({ range: a1Range(sheetName, cell.a1), values: [[cell.value]] })) },
        },
        { timeout: GOOGLE_TIMEOUT_MS },
      );
    } catch (error) {
      const status = httpStatus(error);
      throw new WriteError(status === 403 ? 'permission' : 'failed', status === null ? 'Google 寫入失敗' : `Google 回傳 ${status}`, { cause: error });
    }
  }
}

function httpStatus(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) return null;
  if ('status' in error && typeof error.status === 'number') return error.status;
  if ('response' in error && typeof error.response === 'object' && error.response !== null && 'status' in error.response) {
    return typeof error.response.status === 'number' ? error.response.status : null;
  }
  return null;
}

/**
 * 依 001 檢查過的金鑰設定建立寫入用的 Google 用戶端（`spreadsheets` 權限，只給 004 使用）。
 * 金鑰檔的內容不保存、不記錄（憲章原則五）；停用時呼叫 `source`、`writer` 會拋出錯誤（呼叫前先檢查 `status`）。
 */
export function createGoogleExport(status: GoogleImportStatus): GoogleExport {
  let client: SheetsWriteClient | null = null;
  const ensureClient = (): SheetsWriteClient => {
    if (!status.enabled) throw new Error('Google 試算表停用');
    client ??= sheets({ version: 'v4', auth: new GoogleAuth({ keyFile: status.credentialsPath, scopes: [SHEETS_WRITE_SCOPE] }) }) as unknown as SheetsWriteClient;
    return client;
  };
  return {
    status,
    source: (spreadsheetId) => new GoogleSheetsSource(ensureClient(), spreadsheetId),
    writer: (spreadsheetId) => new GoogleSheetsWriter(ensureClient(), spreadsheetId),
  };
}
