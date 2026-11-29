import { readFileSync } from 'node:fs';
import { type CellValue, type Question, parseA1 } from '@buzzer/shared';
import { CellGrid, type MergedRange } from '../../src/guided-notes/cell-grid';
import type { GoogleImportStatus } from '../../src/guided-notes/google-auth';
import { parseGuidedNotes } from '../../src/guided-notes/parser';
import { SourceError, type WorkbookSnapshot } from '../../src/guided-notes/source';
import { XlsxSource } from '../../src/guided-notes/xlsx-source';
import { type CellWrite, type GoogleExport, WriteError } from '../../src/export/sheets-writer';
import type { QuestionResult, ResultEntry } from '../../src/results/activity-results';
import { fixturePath } from './fixtures';

/** 讀取 `tests/fixtures/guided-notes/` 的 .xlsx，取第一張工作表的網格（004 以它當作試算表的內容）。 */
export async function fixtureGrid(fileName: string): Promise<CellGrid> {
  const workbook = await new XlsxSource(fileName, readFileSync(fixturePath(fileName))).readWorkbook();
  const sheet = workbook.sheets[0];
  if (sheet === undefined) throw new Error(`${fileName} 沒有工作表`);
  return sheet.grid;
}

/** 解析網格並取出題目；解析失敗時讓測試失敗。 */
export function parsedQuestions(grid: CellGrid): Question[] {
  const result = parseGuidedNotes(grid);
  if (!result.ok) throw new Error(`預期解析成功：${result.errors.map((error) => error.message).join('；')}`);
  return result.questions;
}

/** 複製網格的所有值（每列一個陣列）。 */
function gridRows(grid: CellGrid): CellValue[][] {
  const rows: CellValue[][] = [];
  for (let row = 1; row <= grid.lastRow; row++) {
    const cells: CellValue[] = [];
    for (let column = 1; column <= grid.lastColumn; column++) cells.push(grid.value(row, column));
    rows.push(cells);
  }
  return rows;
}

/** 把指定的格子改成新值（A1 → 值），合併範圍不變。 */
export function withValues(grid: CellGrid, values: Readonly<Record<string, CellValue>>): CellGrid {
  const rows = gridRows(grid);
  for (const [a1, value] of Object.entries(values)) {
    const { row, column } = parseA1(a1);
    while (rows.length < row) rows.push([]);
    const cells = rows[row - 1]!;
    while (cells.length < column) cells.push(null);
    cells[column - 1] = value;
  }
  return new CellGrid({ sheetName: grid.sheetName, rows, merges: grid.merges });
}

/** 在第 `at` 列之前插入一列空白列（合併範圍一起下移）。 */
export function insertRow(grid: CellGrid, at: number): CellGrid {
  const rows = gridRows(grid);
  rows.splice(at - 1, 0, []);
  const shift = (range: MergedRange): MergedRange =>
    range.top >= at ? { ...range, top: range.top + 1, bottom: range.bottom + 1 } : range.bottom >= at ? { ...range, bottom: range.bottom + 1 } : range;
  return new CellGrid({ sheetName: grid.sheetName, rows, merges: grid.merges.map(shift) });
}

/** 刪除第 `at` 列（該列的合併範圍一起刪除，下方的上移）。 */
export function deleteRow(grid: CellGrid, at: number): CellGrid {
  const rows = gridRows(grid);
  rows.splice(at - 1, 1);
  const merges = grid.merges
    .filter((range) => !(range.top === at && range.bottom === at))
    .map((range) => (range.top > at ? { ...range, top: range.top - 1, bottom: range.bottom - 1 } : range.bottom >= at ? { ...range, bottom: range.bottom - 1 } : range));
  return new CellGrid({ sheetName: grid.sheetName, rows, merges });
}

/** 依題號給成功組的答案，產生寫回計畫的輸入（其他欄位填固定值）。沒有給答案的題目沒有組別送出。 */
export function resultsFor(questions: readonly Question[], winners: Readonly<Record<number, string[]>>): QuestionResult[] {
  return questions.map((question) => {
    const answers = winners[question.number];
    if (answers === undefined) return { question, entries: [], winner: null, noWinnerNote: null };
    const entry: ResultEntry = {
      groupId: 'g1',
      groupName: '第 1 組',
      position: 1,
      finalPosition: 1,
      success: true,
      note: null,
      answers,
      submittedAt: '2026-11-29T06:00:00.000Z',
    };
    return { question, entries: [entry], winner: entry, noWinnerNote: null };
  });
}

export interface FakeSheet {
  name: string;
  sheetId: number;
  grid: CellGrid;
}

/**
 * 假的 Google 試算表（004 的整合測試）：讀取回傳目前的網格，寫入直接改網格並記錄每次寫入的內容。
 * 寫入的值一律以 RAW 保存（文字就是文字），與真正的 `valueInputOption: 'RAW'` 相同。
 */
export class FakeSpreadsheet {
  readonly id: string;
  title: string;
  sheets: FakeSheet[];
  readonly writes: { sheetName: string; cells: CellWrite[] }[] = [];
  reads = 0;
  /** 設定後下一次寫入以這個 HTTP 狀態失敗（403 是權限不足）。 */
  failNextWrite: number | null = null;
  /** 設定後讀取以這個種類失敗。 */
  failRead: SourceError['kind'] | null = null;

  constructor(id: string, title: string, sheets: FakeSheet[]) {
    this.id = id;
    this.title = title;
    this.sheets = sheets;
  }

  sheet(name = this.sheets[0]?.name): FakeSheet {
    const found = this.sheets.find((sheet) => sheet.name === name);
    if (found === undefined) throw new Error(`沒有工作表 ${name}`);
    return found;
  }

  value(a1: string, sheetName?: string): CellValue {
    const { row, column } = parseA1(a1);
    return this.sheet(sheetName).grid.value(row, column);
  }

  /** 人工修改（例如老師手動改一格）。 */
  edit(values: Readonly<Record<string, CellValue>>, sheetName?: string): void {
    const sheet = this.sheet(sheetName);
    sheet.grid = withValues(sheet.grid, values);
  }

  read(): WorkbookSnapshot {
    this.reads += 1;
    if (this.failRead !== null) throw new SourceError(this.failRead, '假的讀取失敗');
    return { title: this.title, sheets: this.sheets.map((sheet) => ({ name: sheet.name, sheetId: sheet.sheetId, hidden: false, grid: sheet.grid })) };
  }

  write(sheetName: string, cells: readonly CellWrite[]): void {
    if (this.failNextWrite !== null) {
      const status = this.failNextWrite;
      this.failNextWrite = null;
      throw new WriteError(status === 403 ? 'permission' : 'failed', `假的寫入失敗 ${status}`);
    }
    this.writes.push({ sheetName, cells: [...cells] });
    const sheet = this.sheet(sheetName);
    // RAW：空字串清除內容，其餘照原樣保存。
    sheet.grid = withValues(sheet.grid, Object.fromEntries(cells.map((cell) => [cell.a1, cell.value === '' ? null : cell.value])));
  }
}

/** 以假的試算表提供 004 的 Google 讀寫。 */
export function fakeGoogleExport(spreadsheets: readonly FakeSpreadsheet[], status: GoogleImportStatus): GoogleExport {
  const find = (id: string) => {
    const spreadsheet = spreadsheets.find((candidate) => candidate.id === id);
    if (spreadsheet === undefined) throw new SourceError('not-accessible', `沒有試算表 ${id}`);
    return spreadsheet;
  };
  return {
    status,
    source: (id) => ({ readWorkbook: async () => find(id).read() }),
    writer: (id) => ({ writeCells: async (sheetName, cells) => find(id).write(sheetName, cells) }),
  };
}
