import type { Activity, Presence } from '@buzzer/shared';

/**
 * 各組線上的學生頁面數（FR-016、002 data-model「Presence」）：記錄每個活動、每一組目前在房間內的連線編號。
 * 只在記憶體，重新啟動後從 0 開始，隨學生頁面重新連線恢復。同一位學生開多個分頁會分別計算。
 */
export class PresenceTracker {
  readonly #members = new Map<string, Map<string, Set<string>>>();

  join(activityId: string, groupId: string, socketId: string): void {
    const groups = this.#members.get(activityId) ?? new Map<string, Set<string>>();
    const sockets = groups.get(groupId) ?? new Set<string>();
    sockets.add(socketId);
    groups.set(groupId, sockets);
    this.#members.set(activityId, groups);
  }

  leave(activityId: string, groupId: string, socketId: string): void {
    const groups = this.#members.get(activityId);
    const sockets = groups?.get(groupId);
    if (groups === undefined || sockets === undefined) return;
    sockets.delete(socketId);
    if (sockets.size === 0) groups.delete(groupId);
    if (groups.size === 0) this.#members.delete(activityId);
  }

  /** 每一組的線上頁面數；沒有人的組別為 0。 */
  countsFor(activity: Activity): Presence {
    const groups = this.#members.get(activity.id);
    return {
      activityId: activity.id,
      online: Object.fromEntries(activity.groups.map((group) => [group.id, groups?.get(group.id)?.size ?? 0])),
    };
  }
}
