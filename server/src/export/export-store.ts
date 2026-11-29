import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { CellValueSchema, ExportHistoryEntrySchema } from '@buzzer/shared';
import { z } from 'zod';
import type { Logger } from '../logger';
import { JsonFileError, readJsonFile, writeJsonAtomic } from '../storage/json-file';

/**
 * 匯出備份（data-model「ExportRecord」、research R-07、Q12、D12）：`<dataDir>/exports/<活動編號>.json`。
 * `originals` 是每個寫過的格子第一次匯出前的值；`written` 是最後一次匯出寫入的內容，還原後為 `null`。
 */
export const ExportRecordSchema = z.object({
  schemaVersion: z.literal(1),
  activityId: z.string().min(1),
  spreadsheetId: z.string().min(1),
  sheetId: z.number().int().nonnegative(),
  sheetName: z.string().min(1),
  originals: z.record(z.string(), CellValueSchema),
  written: z.record(z.string(), z.string()).nullable(),
  history: z.array(ExportHistoryEntrySchema),
});
export type ExportRecord = z.infer<typeof ExportRecordSchema>;

/** 活動編號只用在檔名；不是安全的檔名時不讀寫（活動編號由伺服器產生，正常不會發生）。 */
const SAFE_ID = /^[A-Za-z0-9-]{1,64}$/;

export class ExportStore {
  readonly #dir: string;
  readonly #logger: Logger;

  constructor(dataDir: string, logger: Logger) {
    this.#dir = join(dataDir, 'exports');
    this.#logger = logger;
  }

  #path(activityId: string): string {
    if (!SAFE_ID.test(activityId)) throw new Error(`活動編號不能當作檔名：${activityId}`);
    return join(this.#dir, `${activityId}.json`);
  }

  /** 讀取備份；沒有備份時為 `null`。格式不對時記錄 log 並視為沒有備份（檔案保留，不刪除）。 */
  async get(activityId: string): Promise<ExportRecord | null> {
    try {
      return await readJsonFile(this.#path(activityId), ExportRecordSchema);
    } catch (error) {
      if (error instanceof JsonFileError) {
        this.#logger.error({ activityId, reason: error.message }, '匯出備份格式不正確，視為沒有備份');
        return null;
      }
      throw error;
    }
  }

  /** 先寫暫存檔再改名（約定 4）。 */
  async save(record: ExportRecord): Promise<void> {
    await mkdir(this.#dir, { recursive: true });
    await writeJsonAtomic(this.#path(record.activityId), ExportRecordSchema.parse(record));
  }
}
