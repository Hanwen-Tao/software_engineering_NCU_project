import { mkdir, open, readFile, truncate } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { z } from 'zod';
import { isNotFound } from './json-file';

/**
 * 逐行附加的 JSON 紀錄檔（003 research R-04、R-11），活動的事件紀錄使用。
 * 檔案只以附加模式開啟，每行一筆、以 `\n` 結尾，寫入後 sync 才回傳；本模組沒有改寫或刪除某一行的函式，
 * 「只增不改」由檔案的寫法保證。附加寫入只可能在最後一行中斷，讀取時把這種情況與中間的損壞分開回報。
 */

export type JsonLinesResult<T> =
  | {
      kind: 'ok';
      values: T[];
      /** 完整的行（含結尾的換行）共有幾個位元組；最後一行不完整時，截到這個長度即可修復。 */
      validBytes: number;
      /** `incomplete`：最後一行沒有換行結尾，或不是有效的 JSON（寫到一半就中斷）。 */
      tail: 'complete' | 'incomplete';
    }
  /** 中間有無效的行，或某一行不符合 schema；行號從 1 起。 */
  | { kind: 'invalid'; line: number };

/** 附加一行 JSON 並 sync 到磁碟；目錄不存在時建立。 */
export async function appendJsonLine(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const handle = await open(path, 'a');
  try {
    await handle.write(`${JSON.stringify(value)}\n`);
    await handle.sync();
  } finally {
    await handle.close();
  }
}

/** 讀回每一行並以 schema 驗證；檔案不存在時是空的紀錄。 */
export async function readJsonLines<T extends z.ZodType>(path: string, schema: T): Promise<JsonLinesResult<z.output<T>>> {
  let data: Buffer;
  try {
    data = await readFile(path);
  } catch (error) {
    if (isNotFound(error)) return { kind: 'ok', values: [], validBytes: 0, tail: 'complete' };
    throw error;
  }

  const values: z.output<T>[] = [];
  let start = 0;
  let line = 0;
  while (start < data.length) {
    line += 1;
    const newline = data.indexOf(0x0a, start);
    const end = newline === -1 ? data.length : newline;
    const isLast = newline === -1 || newline + 1 === data.length;
    let parsed: unknown;
    try {
      parsed = JSON.parse(data.subarray(start, end).toString('utf8'));
    } catch {
      if (isLast) return { kind: 'ok', values, validBytes: start, tail: 'incomplete' };
      return { kind: 'invalid', line };
    }
    if (newline === -1) return { kind: 'ok', values, validBytes: start, tail: 'incomplete' };
    const result = schema.safeParse(parsed);
    if (!result.success) return { kind: 'invalid', line };
    values.push(result.data);
    start = newline + 1;
  }
  return { kind: 'ok', values, validBytes: data.length, tail: 'complete' };
}

/** 把檔案截到指定長度（只用來移除寫到一半的最後一行）。 */
export async function truncateFile(path: string, length: number): Promise<void> {
  await truncate(path, length);
}
