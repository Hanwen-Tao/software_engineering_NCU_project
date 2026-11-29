import type { Activity, TeacherSnapshot } from '@buzzer/shared';
import { toScreenSnapshot, toStudentSnapshot, toTeacherSnapshot } from '../activities/snapshots';
import type { PresenceTracker } from './presence';
import { groupRoom, screenRoom, teacherRoom } from './rooms';
import type { RealtimeServer } from './socket';

export interface BroadcastResult {
  /** 送給老師房間的快照；切換階段的回覆使用同一份，內容與廣播相同。 */
  teacher: TeacherSnapshot;
}

/** 改變活動狀態的服務在保存成功後呼叫（contracts/realtime.md「廣播器」）。 */
export interface ActivityBroadcast {
  broadcast(activity: Activity): BroadcastResult;
}

/**
 * 產生老師版 1 份、每組學生版各 1 份、大螢幕版 1 份快照，分別送到對應房間（002 research R-03、R-05）。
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

  broadcast(activity: Activity): BroadcastResult {
    const serverTime = this.#clock();
    const teacher = toTeacherSnapshot(activity, this.#presence.countsFor(activity), serverTime);
    const io = this.#io;
    if (io !== null) {
      io.to(teacherRoom(activity.id)).emit('teacher:snapshot', teacher);
      for (const group of activity.groups) {
        io.to(groupRoom(activity.id, group.id)).emit('student:snapshot', toStudentSnapshot(activity, group.id, serverTime));
      }
      io.to(screenRoom(activity.id)).emit('screen:snapshot', toScreenSnapshot(activity, serverTime));
    }
    return { teacher };
  }
}
