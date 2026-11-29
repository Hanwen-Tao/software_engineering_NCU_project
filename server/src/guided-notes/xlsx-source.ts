import type { CellValue } from '@buzzer/shared';
import ExcelJS from 'exceljs';
import { CellGrid, type MergedRange, formatRange, parseRange } from './cell-grid';
import { type GuidedNotesSource, type SheetSnapshot, SourceError, type WorkbookSnapshot } from './source';

const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];
/** 舊版 Office 檔（.xls，或加了密碼的 .xlsx）的 OLE 檔頭。 */
const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

const MS_PER_DAY = 24 * 60 * 60 * 1000;
/** 1970-01-01 在試算表日期序列中的值（1900 日期系統，與 Google 試算表相同）。 */
const UNIX_EPOCH_SERIAL = 25569;
/** 1904 日期系統比 1900 系統少的天數。 */
const DATE1904_OFFSET = 1462;

export interface XlsxSourceOptions {
  /** 合併範圍重疊等不影響讀取的狀況，由呼叫端記錄 log。 */
  onWarning?: (message: string) => void;
}

/**
 * 讀取本機解析測試 fixture 的 .xlsx（research R-09）。產品匯入不接受檔案上傳；此來源只在測試中使用。
 * 判斷檔案類型時看檔頭，不信任副檔名。
 */
export class XlsxSource implements GuidedNotesSource {
  private readonly fileName: string;
  private readonly data: Buffer;
  private readonly onWarning: (message: string) => void;

  constructor(fileName: string, data: Buffer, options: XlsxSourceOptions = {}) {
    this.fileName = fileName;
    this.data = data;
    this.onWarning = options.onWarning ?? (() => {});
  }

  async readWorkbook(): Promise<WorkbookSnapshot> {
    if (startsWith(this.data, OLE_SIGNATURE)) {
      throw new SourceError('not-xlsx', '檔案是舊版 Office 格式（.xls）或加了密碼', { legacyFormat: true });
    }
    if (!startsWith(this.data, ZIP_SIGNATURE)) {
      throw new SourceError('not-xlsx', '檔頭不是 .xlsx（ZIP）格式');
    }

    const workbook = new ExcelJS.Workbook();
    try {
      // 交給 exceljs 一份複本：保證不改到呼叫端的內容，也符合 exceljs 型別宣告的 ArrayBuffer。
      await workbook.xlsx.load(new Uint8Array(this.data).buffer);
    } catch (cause) {
      throw new SourceError('unreadable', 'exceljs 無法解析這個檔案', { cause });
    }
    if (workbook.worksheets.length === 0) {
      throw new SourceError('unreadable', '檔案裡沒有任何工作表');
    }

    const date1904 = workbook.properties.date1904 === true;
    return {
      title: titleFromFileName(this.fileName),
      sheets: workbook.worksheets.map((worksheet) => this.toSheet(worksheet, date1904)),
    };
  }

  private toSheet(worksheet: ExcelJS.Worksheet, date1904: boolean): SheetSnapshot {
    const rows: CellValue[][] = [];
    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      const cells: CellValue[] = [];
      row.eachCell({ includeEmpty: false }, (cell, columnNumber) => {
        // 合併範圍內非左上角的格子，exceljs 會回傳左上角的值；CellGrid 會把它們設為 null（規則 2）。
        cells[columnNumber - 1] = toCellValue(cell.value, date1904);
      });
      rows[rowNumber - 1] = cells;
    });

    const merges: MergedRange[] = worksheet.model.merges.map((range) => parseRange(range));
    const grid = new CellGrid({
      sheetName: worksheet.name,
      rows,
      merges,
      onOverlap: (kept, dropped) => {
        this.onWarning(`工作表「${worksheet.name}」的合併範圍 ${formatRange(dropped)} 和 ${formatRange(kept)} 重疊，略過 ${formatRange(dropped)}`);
      },
    });
    return { name: worksheet.name, sheetId: null, hidden: worksheet.state !== 'visible', grid };
  }
}

/**
 * exceljs 的值轉成網格的值（規則 3～5）：豐富文字串接、公式取結果、超連結取顯示文字、
 * 日期轉序列數值、錯誤值取錯誤文字（與 Google 的 formattedValue 相同，例如 `#REF!`）。
 */
function toCellValue(raw: unknown, date1904: boolean): CellValue {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') return raw === '' ? null : raw;
  if (typeof raw === 'number' || typeof raw === 'boolean') return raw;
  if (raw instanceof Date) return dateToSerial(raw, date1904);
  if (typeof raw !== 'object') return null;

  if ('richText' in raw && Array.isArray(raw.richText)) {
    return toCellValue(raw.richText.map((part: { text?: unknown }) => (typeof part.text === 'string' ? part.text : '')).join(''), date1904);
  }
  if ('formula' in raw || 'sharedFormula' in raw) {
    return toCellValue('result' in raw ? raw.result : null, date1904);
  }
  if ('hyperlink' in raw && 'text' in raw) {
    return toCellValue(raw.text, date1904);
  }
  if ('error' in raw && typeof raw.error === 'string') {
    return raw.error;
  }
  return null;
}

function dateToSerial(date: Date, date1904: boolean): number {
  return date.getTime() / MS_PER_DAY + UNIX_EPOCH_SERIAL - (date1904 ? DATE1904_OFFSET : 0);
}

/** 檔名去掉資料夾與副檔名，作為活頁簿標題。 */
function titleFromFileName(fileName: string): string {
  const base = fileName.split(/[\\/]/).at(-1) ?? fileName;
  const title = base.replace(/\.[^.]+$/, '');
  return title === '' ? base : title;
}

function startsWith(data: Uint8Array, signature: readonly number[]): boolean {
  return data.length >= signature.length && signature.every((byte, index) => data[index] === byte);
}
