import type { Activity } from '@buzzer/shared';
import { emptyPresence, toTeacherSnapshot } from '../../src/activities/snapshots';
import type { ActivityBroadcast, BroadcastResult } from '../../src/realtime/broadcaster';

/** 記錄每次廣播的活動（不送出任何事件），用來確認「先保存再廣播」與廣播次數。 */
export class RecordingBroadcaster implements ActivityBroadcast {
  readonly broadcasts: Activity[] = [];
  /** 每次廣播時呼叫，可以檢查當時的保存狀態。 */
  onBroadcast: (activity: Activity) => void = () => undefined;

  broadcast(activity: Activity): BroadcastResult {
    this.broadcasts.push(structuredClone(activity));
    this.onBroadcast(activity);
    return { teacher: toTeacherSnapshot(activity, emptyPresence(activity), new Date(activity.transitions.at(-1)?.at ?? activity.createdAt)) };
  }
}
