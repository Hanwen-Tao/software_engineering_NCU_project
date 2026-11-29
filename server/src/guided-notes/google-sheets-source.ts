import type { CellValue } from '@buzzer/shared';
import type { sheets_v4 } from '@googleapis/sheets';
import { CellGrid, type MergedRange } from './cell-grid';
import { type GuidedNotesSource, type SheetSnapshot, SourceError, type WorkbookSnapshot } from './source';

/** 一次取得所有工作表的值與合併範圍，只要需要的欄位（research R-08）。 */
export const SPREADSHEET_FIELDS =
  'properties.title,sheets(properties(sheetId,title,index,hidden),merges,data(startRow,startColumn,rowData(values(effectiveValue,formattedValue))))';

/** Google 超過 15 秒沒有回應就視為逾時（spec 邊界情況）。 */
export const GOOGLE_TIMEOUT_MS = 15_000;

export type SpreadsheetData = sheets_v4.Schema$Spreadsheet;

export interface SpreadsheetsGetParams {
  spreadsheetId: string;
  includeGridData: true;
  fields: string;
}

/** sheets 用戶端中本來源用到的部分；`@googleapis/sheets` 的用戶端符合這個介面，測試可以換成假物件。 */
export interface SheetsClient {
  spreadsheets: {
    get(params: SpreadsheetsGetParams, options?: { timeout?: number; signal?: AbortSignal }): Promise<{ data: SpreadsheetData }>;
  };
}

export interface GoogleSheetsSourceOptions {
  timeoutMs?: number;
}

/**
 * 讀取 Google 試算表（contracts/guided-notes-source.md）。一次呼叫 `spreadsheets.get`，
 * 把 Google 的格式轉成與 xlsx 來源相同的儲存格網格。只用唯讀權限，不會修改試算表（FR-005）。
 */
export class GoogleSheetsSource implements GuidedNotesSource {
  private readonly client: SheetsClient;
  private readonly spreadsheetId: string;
  private readonly timeoutMs: number;

  constructor(client: SheetsClient, spreadsheetId: string, options: GoogleSheetsSourceOptions = {}) {
    this.client = client;
    this.spreadsheetId = spreadsheetId;
    this.timeoutMs = options.timeoutMs ?? GOOGLE_TIMEOUT_MS;
  }

  async readWorkbook(): Promise<WorkbookSnapshot> {
    const data = await this.fetch();
    const sheets = [...(data.sheets ?? [])].sort((a, b) => (a.properties?.index ?? 0) - (b.properties?.index ?? 0));
    return {
      title: data.properties?.title ?? '',
      sheets: sheets.map(toSheetSnapshot),
    };
  }

  private async fetch(): Promise<SpreadsheetData> {
    const controller = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new SourceError('timeout', `Google 超過 ${this.timeoutMs} 毫秒沒有回應`));
      }, this.timeoutMs);
    });
    try {
      const request = this.client.spreadsheets.get(
        { spreadsheetId: this.spreadsheetId, includeGridData: true, fields: SPREADSHEET_FIELDS },
        { timeout: this.timeoutMs, signal: controller.signal },
      );
      const response = await Promise.race([request, timeout]);
      return response.data;
    } catch (error) {
      throw toSourceError(error);
    } finally {
      clearTimeout(timer);
    }
  }
}

function toSheetSnapshot(sheet: sheets_v4.Schema$Sheet): SheetSnapshot {
  const name = sheet.properties?.title ?? '';
  const rows: CellValue[][] = [];
  for (const block of sheet.data ?? []) {
    const startRow = block.startRow ?? 0;
    const startColumn = block.startColumn ?? 0;
    (block.rowData ?? []).forEach((rowData, rowOffset) => {
      const row = (rows[startRow + rowOffset] ??= []);
      (rowData.values ?? []).forEach((cell, columnOffset) => {
        row[startColumn + columnOffset] = toCellValue(cell);
      });
    });
  }
  // Google 的 GridRange 從 0 起算、結束位置不包含；網格從 1 起算、包含結束位置。
  const merges: MergedRange[] = (sheet.merges ?? []).map((range) => {
    const top = (range.startRowIndex ?? 0) + 1;
    const left = (range.startColumnIndex ?? 0) + 1;
    return { top, left, bottom: range.endRowIndex ?? top, right: range.endColumnIndex ?? left };
  });
  return {
    name,
    sheetId: sheet.properties?.sheetId ?? 0,
    hidden: sheet.properties?.hidden === true,
    grid: new CellGrid({ sheetName: name, rows, merges }),
  };
}

/** `effectiveValue` 對應數值、文字、布林；錯誤值改用 `formattedValue`（例如 `#REF!`），和 xlsx 來源一致。 */
function toCellValue(cell: sheets_v4.Schema$CellData): CellValue {
  const value = cell.effectiveValue;
  if (value === undefined || value === null) return null;
  if (typeof value.numberValue === 'number') return value.numberValue;
  if (typeof value.stringValue === 'string') return value.stringValue === '' ? null : value.stringValue;
  if (typeof value.boolValue === 'boolean') return value.boolValue;
  if (value.errorValue !== undefined && value.errorValue !== null) return cell.formattedValue ?? '#ERROR!';
  return null;
}

/** HTTP 403、404 → 無法存取；逾時 → timeout；其他 → unavailable（contracts/guided-notes-source.md「錯誤」）。 */
function toSourceError(error: unknown): SourceError {
  if (error instanceof SourceError) return error;
  const status = httpStatus(error);
  if (status === 403 || status === 404) {
    return new SourceError('not-accessible', `Google 回傳 ${status}`, { cause: error });
  }
  if (isTimeout(error)) {
    return new SourceError('timeout', 'Google 讀取逾時', { cause: error });
  }
  return new SourceError('unavailable', status === null ? 'Google 讀取失敗' : `Google 回傳 ${status}`, { cause: error });
}

function httpStatus(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) return null;
  if ('status' in error && typeof error.status === 'number') return error.status;
  if ('response' in error && typeof error.response === 'object' && error.response !== null && 'status' in error.response) {
    return typeof error.response.status === 'number' ? error.response.status : null;
  }
  return null;
}

function isTimeout(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = 'code' in error ? error.code : undefined;
  return error.name === 'TimeoutError' || error.name === 'AbortError' || code === 'ETIMEDOUT' || code === 'ECONNABORTED';
}
