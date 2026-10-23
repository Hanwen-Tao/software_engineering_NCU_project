import { readFile } from 'node:fs/promises';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { formatRange } from '../../../src/guided-notes/cell-grid';
import { SourceError } from '../../../src/guided-notes/source';
import { XlsxSource } from '../../../src/guided-notes/xlsx-source';
import { fixturePath } from '../../helpers/fixtures';

async function readSourceError(source: XlsxSource): Promise<SourceError> {
  try {
    await source.readWorkbook();
  } catch (error) {
    if (error instanceof SourceError) return error;
    throw error;
  }
  throw new Error('預期讀取失敗');
}

describe('XlsxSource 讀取 T2-group.xlsx（research R-09）', () => {
  it('B5 為數值 1，合併範圍內的 B6 為 null；lastRow 為 13 而不是 1000', async () => {
    const data = await readFile(fixturePath('T2-group.xlsx'));
    const workbook = await new XlsxSource('T2-group.xlsx', data).readWorkbook();

    expect(workbook.title).toBe('T2-group');
    const [sheet] = workbook.sheets;
    expect(sheet?.name).toBe('學習單');
    expect(sheet?.sheetId).toBeNull();
    expect(sheet?.hidden).toBe(false);

    const grid = sheet!.grid;
    expect(grid.sheetName).toBe('學習單');
    expect(grid.value(4, 2)).toBe('題號');
    expect(grid.value(5, 2)).toBe(1);
    expect(grid.value(6, 2)).toBeNull();
    expect(grid.value(5, 7)).toBe('（1）');
    expect(grid.value(5, 8)).toBeNull();
    expect(grid.lastRow).toBe(13);

    const merges = grid.merges.map(formatRange);
    expect(merges).toContain('B5:B6');
    expect(merges).toContain('G11:H11');
    expect(merges).toContain('G4:H4');
    expect(grid.topLeft(4, 8)).toEqual({ row: 4, column: 7 });
  });

  it('讀取時不修改傳入的檔案內容（規則 8）', async () => {
    const data = await readFile(fixturePath('T2-group.xlsx'));
    const copy = Buffer.from(data);
    await new XlsxSource('T2-group.xlsx', data).readWorkbook();
    expect(data.equals(copy)).toBe(true);
  });
});

describe('XlsxSource 的值轉換（contracts/guided-notes-source.md 規則 2～7）', () => {
  async function buildWorkbook(): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const first = workbook.addWorksheet('第一單元');
    first.getCell('A1').value = 1;
    first.getCell('B1').value = '  題號  ';
    first.getCell('C1').value = { richText: [{ text: '題' }, { text: '目', font: { bold: true } }] };
    first.getCell('D1').value = { formula: '1+2', result: 3 };
    first.getCell('E1').value = { text: '說明文件', hyperlink: 'https://example.com' };
    first.getCell('F1').value = new Date(Date.UTC(2026, 9, 21));
    first.getCell('G1').value = '';
    first.getCell('H1').value = true;
    first.getCell('A2').value = { formula: 'A1*2', result: '' };
    first.mergeCells('B3:C4');
    first.getCell('B3').value = '合併';
    // 只有格式、沒有值的列，不計入 lastRow（規則 6）。
    first.getCell('A40').border = { top: { style: 'thin' } };
    first.getCell('Z40').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };

    const hidden = workbook.addWorksheet('隱藏的工作表', { state: 'hidden' });
    hidden.getCell('A1').value = '題號';
    workbook.addWorksheet('第三單元');
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  it('依規則轉換每一種值', async () => {
    const workbook = await new XlsxSource('C:\\fakepath\\範例.學習單.xlsx', await buildWorkbook()).readWorkbook();
    expect(workbook.title).toBe('範例.學習單');
    const grid = workbook.sheets[0]!.grid;

    expect(grid.value(1, 1)).toBe(1);
    expect(grid.value(1, 2)).toBe('  題號  ');
    expect(grid.value(1, 3)).toBe('題目');
    expect(grid.value(1, 4)).toBe(3);
    expect(grid.value(1, 5)).toBe('說明文件');
    expect(grid.value(1, 6)).toBe(46316);
    expect(grid.value(1, 7)).toBeNull();
    expect(grid.value(1, 8)).toBe(true);
    expect(grid.value(2, 1)).toBeNull();
    expect(grid.value(3, 2)).toBe('合併');
    expect(grid.value(3, 3)).toBeNull();
    expect(grid.value(4, 2)).toBeNull();
    expect(grid.merges.map(formatRange)).toEqual(['B3:C4']);
    expect(grid.lastRow).toBe(3);
    expect(grid.lastColumn).toBe(8);
  });

  it('依原本的順序列出工作表，隱藏的工作表也列出並標示（規則 7）', async () => {
    const workbook = await new XlsxSource('範例.xlsx', await buildWorkbook()).readWorkbook();
    expect(workbook.sheets.map((sheet) => [sheet.name, sheet.hidden])).toEqual([
      ['第一單元', false],
      ['隱藏的工作表', true],
      ['第三單元', false],
    ]);
    expect(workbook.sheets[2]!.grid.lastRow).toBe(0);
  });
});

describe('XlsxSource 的錯誤（research R-15）', () => {
  it('PNG 檔頭 → not-xlsx', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const error = await readSourceError(new XlsxSource('照片.xlsx', png));
    expect(error.kind).toBe('not-xlsx');
    expect(error.legacyFormat).toBe(false);
  });

  it('OLE 檔頭（舊版 .xls）→ not-xlsx，並標示為舊版格式', async () => {
    const ole = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0]);
    const error = await readSourceError(new XlsxSource('舊版.xls', ole));
    expect(error.kind).toBe('not-xlsx');
    expect(error.legacyFormat).toBe(true);
  });

  it('空檔案 → not-xlsx', async () => {
    const error = await readSourceError(new XlsxSource('空的.xlsx', Buffer.alloc(0)));
    expect(error.kind).toBe('not-xlsx');
  });

  it('ZIP 檔頭但內容損毀 → unreadable', async () => {
    const broken = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(200, 0x41)]);
    const error = await readSourceError(new XlsxSource('損毀.xlsx', broken));
    expect(error.kind).toBe('unreadable');
  });

  it('真正的 .xlsx 截斷一半 → unreadable', async () => {
    const data = await readFile(fixturePath('T2-group.xlsx'));
    const error = await readSourceError(new XlsxSource('截斷.xlsx', data.subarray(0, Math.floor(data.length / 2))));
    expect(error.kind).toBe('unreadable');
  });
});
