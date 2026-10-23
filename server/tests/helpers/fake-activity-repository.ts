import type { Activity, ActivityEvent } from '@buzzer/shared';
import type { ActivityRepository, LoadedActivities } from '../../src/activities/activity-repository';

/** 記憶體中的活動儲存庫；`failNextSave`、`failNextAppend` 模擬寫入失敗（例如磁碟已滿）。 */
export class FakeActivityRepository implements ActivityRepository {
  readonly saved = new Map<string, Activity>();
  readonly sourceFiles = new Map<string, Buffer>();
  /** 每個活動已附加的事件。 */
  readonly events = new Map<string, ActivityEvent[]>();
  /** 每次 `save` 的內容，依呼叫順序。 */
  readonly saves: Activity[] = [];
  /** 每次 `appendEvent` 的內容，依呼叫順序。 */
  readonly appends: { activityId: string; event: ActivityEvent }[] = [];
  failNextSave = false;
  failNextAppend = false;

  constructor(initial: Activity[] = [], initialEvents: Record<string, ActivityEvent[]> = {}) {
    for (const activity of initial) this.saved.set(activity.id, structuredClone(activity));
    for (const [activityId, events] of Object.entries(initialEvents)) this.events.set(activityId, structuredClone(events));
  }

  async loadAll(): Promise<LoadedActivities> {
    return {
      activities: [...this.saved.values()].map((activity) => ({
        activity: structuredClone(activity),
        events: structuredClone(this.events.get(activity.id) ?? []),
      })),
      skippedFiles: [],
    };
  }

  async save(activity: Activity): Promise<void> {
    if (this.failNextSave) {
      this.failNextSave = false;
      throw new Error('模擬的寫入失敗');
    }
    this.saved.set(activity.id, structuredClone(activity));
    this.saves.push(structuredClone(activity));
  }

  async appendEvent(activityId: string, event: ActivityEvent): Promise<void> {
    if (this.failNextAppend) {
      this.failNextAppend = false;
      throw new Error('模擬的寫入失敗');
    }
    const events = this.events.get(activityId) ?? [];
    events.push(structuredClone(event));
    this.events.set(activityId, events);
    this.appends.push({ activityId, event: structuredClone(event) });
  }

  async saveSourceFile(activityId: string, data: Buffer): Promise<string> {
    this.sourceFiles.set(activityId, Buffer.from(data));
    return `${activityId}.source.xlsx`;
  }
}
