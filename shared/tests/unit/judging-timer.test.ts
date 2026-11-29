import { describe, expect, it } from 'vitest';
import {
  type ActivityEvent,
  JudgmentEventSchema,
  TimerSchema,
  activeJudgments,
  describeNoWinnerReason,
  describeRankingNote,
  formatDuration,
  formatRemaining,
  isValidExtension,
  isValidTimeLimit,
  remainingExtensionSeconds,
  timeLimitOptions,
} from '../../src';

const teacher = { kind: 'teacher' as const, teacherSessionId: '11111111-1111-4111-8111-111111111111' };
const judgment = (seq: number, questionNumber: number, groupId: string, action: 'mark-wrong' | 'undo'): ActivityEvent => ({
  kind: 'judgment',
  seq,
  at: '2026-11-29T12:00:00.000Z',
  questionNumber,
  groupId,
  action,
  by: teacher,
});
const names: Record<string, string> = { g1: '第 1 組', g2: '第 2 組', g3: '第 3 組' };
const groupName = (id: string) => names[id];

describe('時限（FR-012、FR-019）', () => {
  it('30 秒～60 分鐘、30 秒的倍數', () => {
    expect([30, 60, 90, 3600].map(isValidTimeLimit)).toEqual([true, true, true, true]);
    expect([0, 15, 45, 3630, 29.5, -30].map(isValidTimeLimit)).toEqual([false, false, false, false, false, false]);
  });

  it('延長至少 30 秒、30 秒的倍數；還能延長的時間讓總時限不超過 60 分鐘', () => {
    expect([30, 600].map(isValidExtension)).toEqual([true, true]);
    expect([0, 20, 45].map(isValidExtension)).toEqual([false, false, false]);
    const startedAt = '2026-11-29T12:00:00.000Z';
    expect(remainingExtensionSeconds({ startedAt, endsAt: '2026-11-29T12:59:30.000Z' })).toBe(30);
    expect(remainingExtensionSeconds({ startedAt, endsAt: '2026-11-29T13:00:00.000Z' })).toBe(0);
  });

  it('選項是 30 秒到上限，每 30 秒一個', () => {
    const options = timeLimitOptions();
    expect(options[0]).toBe(30);
    expect(options.at(-1)).toBe(3600);
    expect(options).toHaveLength(120);
    expect(timeLimitOptions(90)).toEqual([30, 60, 90]);
  });

  it('時間的文字', () => {
    expect([30, 60, 90, 3600].map(formatDuration)).toEqual(['30 秒', '1 分鐘', '1 分 30 秒', '60 分鐘']);
    expect([65_000, 60_000, 200, 0, -5_000, 3_600_000].map(formatRemaining)).toEqual(['1:05', '1:00', '0:01', '0:00', '0:00', '60:00']);
  });

  it('TimerSchema：結束時間點等於開始加上時限與延長，總時限不超過 60 分鐘', () => {
    const base = { limitSeconds: 60, startedAt: '2026-11-29T12:00:00.000Z', extensions: [] };
    expect(TimerSchema.safeParse({ ...base, endsAt: '2026-11-29T12:01:00.000Z' }).success).toBe(true);
    expect(TimerSchema.safeParse({ ...base, endsAt: '2026-11-29T12:02:00.000Z' }).success).toBe(false);
    expect(TimerSchema.safeParse({ ...base, limitSeconds: 45, endsAt: '2026-11-29T12:00:45.000Z' }).success).toBe(false);
    const extended = { ...base, endsAt: '2026-11-29T12:02:00.000Z', extensions: [{ at: '2026-11-29T12:00:40.000Z', addSeconds: 60, by: teacher }] };
    expect(TimerSchema.safeParse(extended).success).toBe(true);
    const tooLong = { limitSeconds: 3600, startedAt: base.startedAt, endsAt: '2026-11-29T13:00:30.000Z', extensions: [{ at: '2026-11-29T12:10:00.000Z', addSeconds: 30, by: teacher }] };
    expect(TimerSchema.safeParse(tooLong).success).toBe(false);
  });
});

describe('判錯事件與目前被判錯的組（FR-008）', () => {
  it('依序號處理判錯與取消', () => {
    const events = [judgment(5, 1, 'g2', 'mark-wrong'), judgment(6, 1, 'g1', 'mark-wrong'), judgment(7, 1, 'g2', 'undo')];
    expect([...activeJudgments(events)]).toEqual(['1:g1']);
    expect(activeJudgments([])).toEqual(new Set());
  });

  it('JudgmentEventSchema 是 strict，動作只有判錯與取消', () => {
    expect(JudgmentEventSchema.safeParse(judgment(1, 1, 'g1', 'mark-wrong')).success).toBe(true);
    expect(JudgmentEventSchema.safeParse({ ...judgment(1, 1, 'g1', 'mark-wrong'), action: 'delete' }).success).toBe(false);
    expect(JudgmentEventSchema.safeParse({ ...judgment(1, 1, 'g1', 'mark-wrong'), answers: [] }).success).toBe(false);
  });
});

describe('說明句子（FR-003、FR-005）', () => {
  it('被判錯與遞補', () => {
    expect(describeRankingNote({ kind: 'judged-wrong' }, groupName)).toBe('老師判錯');
    expect(describeRankingNote({ kind: 'substitute', skippedGroupIds: [], judgedWrongGroupIds: ['g2'] }, groupName)).toBe('遞補：第 2 組被判錯');
    expect(describeRankingNote({ kind: 'substitute', skippedGroupIds: ['g1'], judgedWrongGroupIds: ['g2'] }, groupName)).toBe('遞補：第 2 組被判錯；第 1 組已達上限');
    expect(describeRankingNote({ kind: 'substitute', skippedGroupIds: ['g1'] }, groupName)).toBe('遞補：第 1 組已達上限');
  });

  it('沒有成功組', () => {
    expect(describeNoWinnerReason({ kind: 'excluded', judgedWrongGroupIds: ['g3'], skippedGroupIds: [], cap: null }, groupName)).toBe('所有送出的組都被判錯（第 3 組）');
    expect(describeNoWinnerReason({ kind: 'excluded', judgedWrongGroupIds: ['g2'], skippedGroupIds: ['g1'], cap: 1 }, groupName)).toBe(
      '送出的組都被判錯或已達上限：第 2 組被判錯；第 1 組已達上限 1 題',
    );
  });
});
