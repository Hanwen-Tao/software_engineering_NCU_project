import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { type Activity, ActivitySchema } from '@buzzer/shared';
import type { Logger } from '../logger';
import { JsonFileError, isNotFound, readJsonFile, writeFileAtomic, writeJsonAtomic } from '../storage/json-file';
import type { ActivityRepository, LoadedActivities } from './activity-repository';

/**
 * 以 JSON 檔保存活動（002 research R-08、約定 4）：`<DATA_DIR>/activities/<id>.json`，
 * 題目集原始檔的副本為 `<id>.source.xlsx`。讀取時以 `ActivitySchema` 驗證，損毀的檔案略過並記錄 log。
 */
export class JsonFileActivityRepository implements ActivityRepository {
  private readonly dir: string;
  private readonly logger: Logger;

  constructor(dataDir: string, logger: Logger) {
    this.dir = join(dataDir, 'activities');
    this.logger = logger;
  }

  async loadAll(): Promise<LoadedActivities> {
    let files: string[];
    try {
      files = await readdir(this.dir);
    } catch (error) {
      if (isNotFound(error)) return { activities: [], skippedFiles: [] };
      throw error;
    }
    const ids = files
      .filter((file) => file.endsWith('.json'))
      .map((file) => file.slice(0, -'.json'.length))
      .sort();
    const results = await Promise.all(ids.map(async (id) => ({ file: `${id}.json`, activity: await this.read(id) })));
    return {
      activities: results.flatMap((result) => (result.activity === null ? [] : [result.activity])),
      skippedFiles: results.filter((result) => result.activity === null).map((result) => result.file),
    };
  }

  async save(activity: Activity): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    await writeJsonAtomic(join(this.dir, `${activity.id}.json`), activity);
  }

  async saveSourceFile(activityId: string, data: Buffer): Promise<string> {
    await mkdir(this.dir, { recursive: true });
    const fileName = `${activityId}.source.xlsx`;
    await writeFileAtomic(join(this.dir, fileName), data);
    return fileName;
  }

  private async read(id: string): Promise<Activity | null> {
    const file = `${id}.json`;
    let parsed: Activity | null;
    try {
      parsed = await readJsonFile(join(this.dir, file), ActivitySchema);
    } catch (error) {
      if (!(error instanceof JsonFileError)) throw error;
      this.logger.warn({ file, reason: error.reason }, '活動檔案格式不正確，已略過');
      return null;
    }
    if (parsed !== null && parsed.id !== id) {
      this.logger.warn({ file, id: parsed.id }, '活動檔名與內容的編號不一致，已略過');
      return null;
    }
    return parsed;
  }
}
