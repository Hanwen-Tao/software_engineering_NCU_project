import type { Activity, ActivityEvent } from '@buzzer/shared';
import type { ActivityState } from '../../src/activities/activity-service';
import { emptyPresence, toTeacherSnapshot } from '../../src/activities/snapshots';
import type { ActivityBroadcast, BroadcastAudience, BroadcastResult } from '../../src/realtime/broadcaster';

/** 記錄每次廣播（不送出任何事件），用來確認「先保存再廣播」、廣播次數與廣播對象。 */
export class RecordingBroadcaster implements ActivityBroadcast {
  /** 每次廣播時的活動（002 的測試使用）。 */
  readonly broadcasts: Activity[] = [];
  /** 每次廣播的活動、事件與對象（003）。 */
  readonly records: { activity: Activity; events: ActivityEvent[]; audience: BroadcastAudience }[] = [];
  /** 每次廣播時呼叫，可以檢查當時的保存狀態。 */
  onBroadcast: (activity: Activity, state: ActivityState) => void = () => undefined;

  broadcast(state: ActivityState, audience: BroadcastAudience): BroadcastResult {
    const { activity } = state;
    this.broadcasts.push(structuredClone(activity));
    this.records.push({ activity: structuredClone(activity), events: structuredClone([...state.events]), audience: structuredClone(audience) });
    this.onBroadcast(activity, state);
    return { teacher: toTeacherSnapshot(state, emptyPresence(activity), new Date(activity.transitions.at(-1)?.at ?? activity.createdAt)) };
  }
}
