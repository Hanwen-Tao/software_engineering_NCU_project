import { describe, expect, it } from 'vitest';
import { type BatchUpdateParams, GoogleSheetsWriter, type SheetsWriteClient, WriteError, a1Range } from '../../../src/export/sheets-writer';
import { httpError } from '../../helpers/google-fake';

function fakeClient(fail: Error | null = null) {
  const calls: BatchUpdateParams[] = [];
  const client: SheetsWriteClient = {
    spreadsheets: {
      get: async () => ({ data: {} }),
      values: {
        async batchUpdate(params) {
          calls.push(params);
          if (fail !== null) throw fail;
          return {};
        },
      },
    },
  };
  return { client, calls };
}

describe('Google 試算表回寫（research R-06）', () => {
  it('一次 values.batchUpdate、RAW、每格一個範圍；工作表名稱加單引號', async () => {
    const { client, calls } = fakeClient();
    await new GoogleSheetsWriter(client, 'sheet-1').writeCells("老師's 學習單", [
      { a1: 'H5', value: '=1+1' },
      { a1: 'H6', value: '001' },
      { a1: 'G11', value: '' },
    ]);
    expect(calls).toEqual([
      {
        spreadsheetId: 'sheet-1',
        requestBody: {
          valueInputOption: 'RAW',
          data: [
            { range: "'老師''s 學習單'!H5", values: [['=1+1']] },
            { range: "'老師''s 學習單'!H6", values: [['001']] },
            { range: "'老師''s 學習單'!G11", values: [['']] },
          ],
        },
      },
    ]);
  });

  it('沒有格子時不呼叫 Google', async () => {
    const { client, calls } = fakeClient();
    await new GoogleSheetsWriter(client, 's').writeCells('學習單', []);
    expect(calls).toEqual([]);
  });

  it('403 是權限不足，其他錯誤是寫入失敗', async () => {
    await expect(new GoogleSheetsWriter(fakeClient(httpError(403)).client, 's').writeCells('學習單', [{ a1: 'A1', value: 'x' }])).rejects.toMatchObject({ kind: 'permission' });
    const failed = new GoogleSheetsWriter(fakeClient(httpError(500)).client, 's').writeCells('學習單', [{ a1: 'A1', value: 'x' }]);
    await expect(failed).rejects.toBeInstanceOf(WriteError);
    await expect(failed).rejects.toMatchObject({ kind: 'failed' });
  });

  it('A1 範圍', () => {
    expect(a1Range('學習單', 'H5')).toBe("'學習單'!H5");
  });
});
