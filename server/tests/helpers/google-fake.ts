import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { SheetsClient, SpreadsheetData, SpreadsheetsGetParams } from '../../src/guided-notes/google-sheets-source';

/** `tests/fixtures/google-sheets/T2-group.sheets.json`：T2 的 `spreadsheets.get` 回應（每次回傳新的複本）。 */
export function t2SheetsResponse(): SpreadsheetData {
  const path = fileURLToPath(new URL('../../../tests/fixtures/google-sheets/T2-group.sheets.json', import.meta.url));
  return JSON.parse(readFileSync(path, 'utf8')) as SpreadsheetData;
}

/** 假的 sheets 用戶端：記錄每次請求，回傳指定的資料或錯誤。 */
export function fakeSheetsClient(respond: (params: SpreadsheetsGetParams) => Promise<SpreadsheetData>) {
  const calls: SpreadsheetsGetParams[] = [];
  const client: SheetsClient = {
    spreadsheets: {
      async get(params) {
        calls.push(params);
        return { data: await respond(params) };
      },
    },
  };
  return { client, calls };
}

/** 模擬 gaxios 的 HTTP 錯誤（同時有 `status` 與 `response.status`）。 */
export function httpError(status: number): Error {
  return Object.assign(new Error(`Request failed with status code ${status}`), { status, response: { status } });
}
