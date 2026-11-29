import { describe, expect, it } from 'vitest';
import { ActivityBroadcaster } from '../../../src/realtime/broadcaster';
import { PresenceTracker } from '../../../src/realtime/presence';
import { groupRoom, screenRoom, teacherRoom } from '../../../src/realtime/rooms';
import type { RealtimeServer } from '../../../src/realtime/socket';
import { SAMPLE_ACTIVITY_ID, activityInPhase, stateOf } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';

/** 只記錄 `io.to(room).emit(event, payload)` 的假 `io`。 */
function recordingIo() {
  const sent: { room: string; event: string; payload: unknown }[] = [];
  const io = {
    to: (room: string) => ({
      emit: (event: string, payload: unknown) => {
        sent.push({ room, event, payload });
        return true;
      },
    }),
  };
  return { io: io as unknown as RealtimeServer, sent };
}

function setup() {
  const broadcaster = new ActivityBroadcaster(new PresenceTracker(), () => new Date('2026-11-03T06:10:00.000Z'));
  const { io, sent } = recordingIo();
  broadcaster.attach(io);
  return { broadcaster, sent, rooms: () => sent.map((message) => message.room) };
}

describe('ActivityBroadcaster（003 research R-08）', () => {
  const state = stateOf(activityInPhase('running'), [submissionEvent({ seq: 1, groupId: 'g2' })]);

  it("'everyone'：老師房間、每一組的房間與大螢幕房間各收到一次", () => {
    const { broadcaster, rooms } = setup();
    broadcaster.broadcast(state, 'everyone');
    expect(rooms().sort()).toEqual(
      [teacherRoom(SAMPLE_ACTIVITY_ID), ...['g1', 'g2', 'g3', 'g4'].map((groupId) => groupRoom(SAMPLE_ACTIVITY_ID, groupId)), screenRoom(SAMPLE_ACTIVITY_ID)].sort(),
    );
  });

  it('{ teacherAndGroup: g2 }：老師房間、g2 的房間與大螢幕收到（004：已送出組數），其他組 0 次', () => {
    const { broadcaster, sent, rooms } = setup();
    broadcaster.broadcast(state, { teacherAndGroup: 'g2' });
    expect(rooms()).toEqual([teacherRoom(SAMPLE_ACTIVITY_ID), groupRoom(SAMPLE_ACTIVITY_ID, 'g2'), screenRoom(SAMPLE_ACTIVITY_ID)]);
    expect(sent.map((message) => message.event)).toEqual(['teacher:snapshot', 'student:snapshot', 'screen:snapshot']);
    expect(sent[1]?.payload).toMatchObject({ myGroup: { id: 'g2' }, revision: 3 });
    expect(Object.keys(sent[2]?.payload as object)).toContain('submittedCounts');
  });

  it('回傳的老師版快照與送到老師房間的內容相同', () => {
    const { broadcaster, sent } = setup();
    const result = broadcaster.broadcast(state, { teacherAndGroup: 'g2' });
    expect(sent[0]).toEqual({ room: teacherRoom(SAMPLE_ACTIVITY_ID), event: 'teacher:snapshot', payload: result.teacher });
    expect(result.teacher.revision).toBe(3);
  });

  it('還沒有 attach 時只產生老師版快照，不送出', () => {
    const broadcaster = new ActivityBroadcaster(new PresenceTracker(), () => new Date('2026-11-03T06:10:00.000Z'));
    expect(broadcaster.broadcast(state, 'everyone').teacher.activityId).toBe(SAMPLE_ACTIVITY_ID);
  });
});
