import { open, readFile, rename, rm } from 'node:fs/promises';
import { basename } from 'node:path';
import { z } from 'zod';

/**
 * 本機 JSON 檔的保存工具（002 research R-08、約定 4），題目集與活動的儲存庫共用。
 * 寫入一律「先寫暫存檔、sync 到磁碟、再改名覆蓋」：寫到一半當機時，原本的檔案仍然完整；
 * 已經通知各頁面的狀態，也一定已經在磁碟上（FR-022）。
 */

/** 檔案存在，但不是 JSON 或不符合 schema。訊息含檔名，不含內容。 */
export class JsonFileError extends Error {
  readonly path: string;

  constructor(path: string, cause: unknown) {
    super(`檔案「${basename(path)}」的格式不正確`, { cause });
    this.name = 'JsonFileError';
    this.path = path;
  }

  /**
   * 可以寫進 log 的原因：不是 JSON，或不符合 schema 的欄位與說明（最多 5 項）。
   * JSON.parse 的錯誤訊息會帶出一段檔案內容，所以不使用原本的訊息。
   */
  get reason(): string {
    if (this.cause instanceof z.ZodError) {
      return this.cause.issues
        .slice(0, 5)
        .map((issue) => `${issue.path.join('.') || '(整個檔案)'}：${issue.message}`)
        .join('；');
    }
    return this.cause instanceof SyntaxError ? '不是有效的 JSON' : '無法解析';
  }
}

export async function writeFileAtomic(path: string, data: string | Uint8Array): Promise<void> {
  const tmp = `${path}.tmp`;
  try {
    const handle = await open(tmp, 'w');
    try {
      await handle.writeFile(data);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(tmp, path);
  } catch (error) {
    await rm(tmp, { force: true, recursive: true });
    throw error;
  }
}

/** 以 2 格縮排、結尾換行寫出 JSON，方便人工查看與比對。 */
export async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
  await writeFileAtomic(path, `${JSON.stringify(value, null, 2)}\n`);
}

/** 讀取並以 schema 驗證；檔案不存在時回傳 `null`。 */
export async function readJsonFile<T extends z.ZodType>(path: string, schema: T): Promise<z.output<T> | null> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
  try {
    return schema.parse(JSON.parse(text));
  } catch (error) {
    throw new JsonFileError(path, error);
  }
}

export function isNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}
