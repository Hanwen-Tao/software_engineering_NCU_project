import type { TeacherSnapshot } from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { toScreenSnapshot, toStudentSnapshot, toTeacherSnapshot } from '../activities/snapshots';
import type { PresenceTracker } from './presence';
import { groupRoom, screenRoom, teacherRoom } from './rooms';
import type { RealtimeServer } from './socket';

export interface BroadcastResult {
  /** 送給老師房間的快照；切換階段的回覆使用同一份，內容與廣播相同。 */
  teacher: TeacherSnapshot;
}

/**
 * 廣播對象（003 research R-08、004 research R-03）：階段切換與題目敘述切換送給所有人；被接受的提交送給老師、送出的那一組
 * 與大螢幕，其他組收不到任何訊息，連「有人送出了」都不知道（R9）。大螢幕是公開投影，只多了每題已送出的組數（E4-3）。
 */
export type BroadcastAudience = 'everyone' | { teacherAndGroup: string };

/** 改變活動狀態的服務在保存成功後呼叫（contracts/realtime.md「廣播」）。 */
export interface ActivityBroadcast {
  broadcast(state: ActivityState, audience: BroadcastAudience): BroadcastResult;
}

/**
 * 產生老師版 1 份、每組學生版各 1 份、大螢幕版 1 份快照，依廣播對象送到對應房間（002 research R-03、R-05）。
 * 沒有包含所有學生的房間，學生只會收到自己組別的快照。即時通道建立後才 `attach`，在那之前只產生不送出
 * （只測 HTTP API 時）。
 */
export class ActivityBroadcaster implements ActivityBroadcast {
  #io: RealtimeServer | null = null;
  readonly #presence: PresenceTracker;
  readonly #clock: () => Date;

  constructor(presence: PresenceTracker, clock: () => Date) {
    this.#presence = presence;
    this.#clock = clock;
  }

  attach(io: RealtimeServer): void {
    this.#io = io;
  }

  broadcast(state: ActivityState, audience: BroadcastAudience): BroadcastResult {
    const { activity } = state;
    const serverTime = this.#clock();
    const teacher = toTeacherSnapshot(state, this.#presence.countsFor(activity), serverTime);
    const io = this.#io;
    if (io !== null) {
      io.to(teacherRoom(activity.id)).emit('teacher:snapshot', teacher);
      const groups = audience === 'everyone' ? activity.groups : activity.groups.filter((group) => group.id === audience.teacherAndGroup);
      for (const group of groups) {
        io.to(groupRoom(activity.id, group.id)).emit('student:snapshot', toStudentSnapshot(state, group.id, serverTime));
      }
      io.to(screenRoom(activity.id)).emit('screen:snapshot', toScreenSnapshot(state, serverTime));
    }
    return { teacher };
  }
}
