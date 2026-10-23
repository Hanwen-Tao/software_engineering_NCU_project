import type { Activity } from '@buzzer/shared';
import type { ActivityRepository, LoadedActivities } from '../../src/activities/activity-repository';

/** 記憶體中的活動儲存庫；`failNextSave` 模擬寫入失敗（例如磁碟已滿）。 */
export class FakeActivityRepository implements ActivityRepository {
  readonly saved = new Map<string, Activity>();
  readonly sourceFiles = new Map<string, Buffer>();
  /** 每次 `save` 的內容，依呼叫順序。 */
  readonly saves: Activity[] = [];
  failNextSave = false;

  constructor(initial: Activity[] = []) {
    for (const activity of initial) this.saved.set(activity.id, structuredClone(activity));
  }

  async loadAll(): Promise<LoadedActivities> {
    return { activities: [...this.saved.values()].map((activity) => structuredClone(activity)), skippedFiles: [] };
  }

  async save(activity: Activity): Promise<void> {
    if (this.failNextSave) {
      this.failNextSave = false;
      throw new Error('模擬的寫入失敗');
    }
    this.saved.set(activity.id, structuredClone(activity));
    this.saves.push(structuredClone(activity));
  }

  async saveSourceFile(activityId: string, data: Buffer): Promise<string> {
    this.sourceFiles.set(activityId, Buffer.from(data));
    return `${activityId}.source.xlsx`;
  }
}
