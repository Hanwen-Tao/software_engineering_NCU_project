import type { RealtimeSocket } from './socket';

/** 房間名稱（002 contracts/realtime.md「房間」）。沒有包含所有學生的房間（R-05）。 */
export const teacherRoom = (activityId: string) => `a:${activityId}:teacher`;
export const groupRoom = (activityId: string, groupId: string) => `a:${activityId}:g:${groupId}`;
export const screenRoom = (activityId: string) => `a:${activityId}:screen`;

/** 一條連線同時只屬於一個活動、一種角色：加入新房間前先離開所有活動房間。 */
export function leaveActivityRooms(socket: RealtimeSocket): void {
  for (const room of socket.rooms) {
    if (room.startsWith('a:')) void socket.leave(room);
  }
}
