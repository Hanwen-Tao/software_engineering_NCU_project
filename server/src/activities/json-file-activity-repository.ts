import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { type Activity, type ActivityEvent, ActivityEventSchema, ActivitySchema } from '@buzzer/shared';
import type { Logger } from '../logger';
import { JsonFileError, isNotFound, readJsonFile, writeJsonAtomic } from '../storage/json-file';
import { appendJsonLine, readJsonLines, truncateFile } from '../storage/jsonl-file';
import type { ActivityRepository, LoadedActivities, LoadedActivity } from './activity-repository';

const EVENTS_SUFFIX = '.events.jsonl';

/**
 * 以 JSON 檔保存活動（002 research R-08、約定 4）：`<DATA_DIR>/activities/<id>.json`。
 * 共同需求基準 v0.7 將 E4-4 `.xlsx` 備援延期，不再保存題目集原始檔的副本。讀取時以 `ActivitySchema` 驗證，損毀的檔案略過並記錄 log。
 * 003 起每個活動另有逐行附加的事件紀錄 `<id>.events.jsonl`（research R-04）。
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
    const known = new Set(ids);
    for (const file of files.filter((name) => name.endsWith(EVENTS_SUFFIX)).sort()) {
      if (!known.has(file.slice(0, -EVENTS_SUFFIX.length))) this.logger.warn({ file }, '事件紀錄沒有對應的活動檔，已忽略');
    }
    const results = await Promise.all(ids.map((id) => this.load(id)));
    return {
      activities: results.flatMap((result) => (result.loaded === null ? [] : [result.loaded])),
      skippedFiles: results.flatMap((result) => (result.loaded === null ? [result.file] : [])),
    };
  }

  async save(activity: Activity): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    await writeJsonAtomic(join(this.dir, `${activity.id}.json`), activity);
  }

  async appendEvent(activityId: string, event: ActivityEvent): Promise<void> {
    await appendJsonLine(this.eventsPath(activityId), event);
  }

  private eventsPath(activityId: string): string {
    return join(this.dir, `${activityId}${EVENTS_SUFFIX}`);
  }

  /** 讀回一個活動與它的事件紀錄；任何一個有問題就略過整個活動，回傳要提示的檔名。 */
  private async load(id: string): Promise<{ file: string; loaded: LoadedActivity | null }> {
    const activity = await this.read(id);
    if (activity === null) return { file: `${id}.json`, loaded: null };
    const events = await this.readEvents(activity);
    if (events === null) return { file: `${id}${EVENTS_SUFFIX}`, loaded: null };
    return { file: `${id}.json`, loaded: { activity, events } };
  }

  /**
   * 讀回事件紀錄並確認「序號從 1 開始連續、組別存在於活動、提交編號不重複」（003 data-model「事件紀錄」）。
   * 最後一行寫到一半（寫入時當機）：那一筆還沒有回覆給任何人，截掉後照常讀回（research R-11）。
   * 中間有無效的行或不一致時回傳 `null`：判定結果可能和當機前不同，所以不讀回這個活動。
   */
  private async readEvents(activity: Activity): Promise<ActivityEvent[] | null> {
    const file = `${activity.id}${EVENTS_SUFFIX}`;
    const result = await readJsonLines(this.eventsPath(activity.id), ActivityEventSchema);
    if (result.kind === 'invalid') {
      this.logger.warn({ file, line: result.line }, '活動的事件紀錄有無效的行，已略過這個活動');
      return null;
    }
    if (result.tail === 'incomplete') {
      // 只記錄檔名，不記錄內容（可能含答案，憲章原則五）。
      await truncateFile(this.eventsPath(activity.id), result.validBytes);
      this.logger.warn({ file, events: result.values.length }, '活動的事件紀錄最後一行不完整，已截掉這一行');
    }
    const problem = findEventProblem(activity, result.values);
    if (problem !== null) {
      this.logger.warn({ file, problem }, '活動的事件紀錄不一致，已略過這個活動');
      return null;
    }
    return result.values;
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

/**
 * 事件紀錄的驗證規則（003 data-model；006 的判錯事件另外檢查題號在本回合）；回傳可以寫進 log 的說明（不含答案），
 * 沒有問題時回傳 `null`。
 */
function findEventProblem(activity: Activity, events: readonly ActivityEvent[]): string | null {
  const groupIds = new Set(activity.groups.map((group) => group.id));
  const roundNumbers = new Set(activity.rounds.flatMap((round) => round.questionNumbers));
  const submissionIds = new Set<string>();
  for (const [index, event] of events.entries()) {
    if (event.seq !== index + 1) return `第 ${index + 1} 筆的序號是 ${event.seq}，應該是 ${index + 1}`;
    if (!groupIds.has(event.groupId)) return `序號 ${event.seq} 的組別 ${event.groupId} 不在活動中`;
    if (event.kind === 'judgment') {
      if (!roundNumbers.has(event.questionNumber)) return `序號 ${event.seq} 的判錯題號 ${event.questionNumber} 不在本回合`;
      continue;
    }
    if (submissionIds.has(event.submissionId)) return `序號 ${event.seq} 的提交編號重複`;
    submissionIds.add(event.submissionId);
  }
  return null;
}
