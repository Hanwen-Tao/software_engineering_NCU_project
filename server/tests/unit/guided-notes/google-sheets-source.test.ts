import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import type { CellGrid } from '../../../src/guided-notes/cell-grid';
import { formatRange } from '../../../src/guided-notes/cell-grid';
import { GoogleSheetsSource, SPREADSHEET_FIELDS } from '../../../src/guided-notes/google-sheets-source';
import { parseGuidedNotes } from '../../../src/guided-notes/parser';
import { SourceError } from '../../../src/guided-notes/source';
import { XlsxSource } from '../../../src/guided-notes/xlsx-source';
import { fixturePath } from '../../helpers/fixtures';
import { fakeSheetsClient, httpError, t2SheetsResponse } from '../../helpers/google-fake';

function cellsOf(grid: CellGrid) {
  const cells: string[] = [];
  for (let row = 1; row <= grid.lastRow; row++) {
    for (let column = 1; column <= grid.lastColumn; column++) cells.push(JSON.stringify(grid.value(row, column)));
  }
  return cells;
}

async function readError(source: GoogleSheetsSource): Promise<SourceError> {
  try {
    await source.readWorkbook();
  } catch (error) {
    if (error instanceof SourceError) return error;
    throw error;
  }
  throw new Error('預期讀取失敗');
}

describe('GoogleSheetsSource（research R-08）', () => {
  it('一次呼叫 spreadsheets.get，帶 includeGridData 與 fields 遮罩', async () => {
    const { client, calls } = fakeSheetsClient(async () => t2SheetsResponse());
    await new GoogleSheetsSource(client, 'abc123').readWorkbook();
    expect(calls).toEqual([{ spreadsheetId: 'abc123', includeGridData: true, fields: SPREADSHEET_FIELDS }]);
    expect(SPREADSHEET_FIELDS).toBe(
      'properties.title,sheets(properties(sheetId,title,index,hidden),merges,data(startRow,startColumn,rowData(values(effectiveValue,formattedValue))))',
    );
  });

  it('轉出的網格與 XlsxSource 讀 T2-group.xlsx 完全相同，解析結果也相同（FR-004）', async () => {
    const { client } = fakeSheetsClient(async () => t2SheetsResponse());
    const google = await new GoogleSheetsSource(client, 'abc123').readWorkbook();
    const xlsx = await new XlsxSource('T2-group.xlsx', await readFile(fixturePath('T2-group.xlsx'))).readWorkbook();

    expect(google.title).toBe('計算機概論基礎 學習單');
    const [googleSheet] = google.sheets;
    const [xlsxSheet] = xlsx.sheets;
    expect(googleSheet).toMatchObject({ name: '學習單', sheetId: 0, hidden: false });
    expect(googleSheet!.grid.lastRow).toBe(xlsxSheet!.grid.lastRow);
    expect(googleSheet!.grid.lastColumn).toBe(xlsxSheet!.grid.lastColumn);
    expect(googleSheet!.grid.merges.map(formatRange).sort()).toEqual(xlsxSheet!.grid.merges.map(formatRange).sort());
    expect(cellsOf(googleSheet!.grid)).toEqual(cellsOf(xlsxSheet!.grid));
    expect(parseGuidedNotes(googleSheet!.grid)).toEqual(parseGuidedNotes(xlsxSheet!.grid));
  });

  it('依 startRow、startColumn 位移；GridRange 轉成從 1 起算且包含結束位置', async () => {
    const { client } = fakeSheetsClient(async () => ({
      properties: { title: '位移' },
      sheets: [
        {
          properties: { sheetId: 7, title: '工作表1', index: 0 },
          merges: [{ sheetId: 7, startRowIndex: 2, endRowIndex: 4, startColumnIndex: 1, endColumnIndex: 2 }],
          data: [{ startRow: 2, startColumn: 1, rowData: [{ values: [{ effectiveValue: { numberValue: 1 }, formattedValue: '1' }] }] }],
        },
      ],
    }));
    const [sheet] = (await new GoogleSheetsSource(client, 'x').readWorkbook()).sheets;
    expect(sheet!.grid.value(3, 2)).toBe(1);
    expect(sheet!.grid.merges.map(formatRange)).toEqual(['B3:B4']);
  });

  it('數值、文字、布林與錯誤值（錯誤值改用 formattedValue）；空字串為 null', async () => {
    const { client } = fakeSheetsClient(async () => ({
      properties: { title: '值' },
      sheets: [
        {
          properties: { sheetId: 0, title: '工作表1', index: 0 },
          data: [
            {
              rowData: [
                {
                  values: [
                    { effectiveValue: { numberValue: 46316 }, formattedValue: '2026/10/21' },
                    { effectiveValue: { stringValue: '  題號 ' }, formattedValue: '  題號 ' },
                    { effectiveValue: { boolValue: false }, formattedValue: 'FALSE' },
                    { effectiveValue: { errorValue: { type: 'REF', message: 'Reference does not exist' } }, formattedValue: '#REF!' },
                    { effectiveValue: { stringValue: '' }, formattedValue: '' },
                    { formattedValue: '' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    }));
    const grid = (await new GoogleSheetsSource(client, 'x').readWorkbook()).sheets[0]!.grid;
    expect([1, 2, 3, 4, 5, 6].map((column) => grid.value(1, column))).toEqual([46316, '  題號 ', false, '#REF!', null, null]);
    expect(grid.lastColumn).toBe(4);
  });

  it('依 index 排序工作表，隱藏的工作表也列出並標示', async () => {
    const { client } = fakeSheetsClient(async () => ({
      properties: { title: '多張' },
      sheets: [
        { properties: { sheetId: 22, title: '第二', index: 1, hidden: true } },
        { properties: { sheetId: 11, title: '第一', index: 0 } },
      ],
    }));
    const workbook = await new GoogleSheetsSource(client, 'x').readWorkbook();
    expect(workbook.sheets.map((sheet) => [sheet.name, sheet.sheetId, sheet.hidden, sheet.grid.lastRow])).toEqual([
      ['第一', 11, false, 0],
      ['第二', 22, true, 0],
    ]);
  });

  it.each([403, 404])('HTTP %i → not-accessible', async (status) => {
    const { client } = fakeSheetsClient(async () => {
      throw httpError(status);
    });
    expect((await readError(new GoogleSheetsSource(client, 'x'))).kind).toBe('not-accessible');
  });

  it('只有 response.status 的錯誤也能判斷', async () => {
    const { client } = fakeSheetsClient(async () => {
      throw Object.assign(new Error('forbidden'), { response: { status: 403 } });
    });
    expect((await readError(new GoogleSheetsSource(client, 'x'))).kind).toBe('not-accessible');
  });

  it('超過逾時時間 → timeout', async () => {
    const { client } = fakeSheetsClient(() => new Promise(() => {}));
    expect((await readError(new GoogleSheetsSource(client, 'x', { timeoutMs: 20 }))).kind).toBe('timeout');
  });

  it('其他錯誤 → unavailable', async () => {
    const { client } = fakeSheetsClient(async () => {
      throw httpError(500);
    });
    expect((await readError(new GoogleSheetsSource(client, 'x'))).kind).toBe('unavailable');
    const network = fakeSheetsClient(async () => {
      throw new Error('getaddrinfo ENOTFOUND sheets.googleapis.com');
    });
    expect((await readError(new GoogleSheetsSource(network.client, 'x'))).kind).toBe('unavailable');
  });
});
