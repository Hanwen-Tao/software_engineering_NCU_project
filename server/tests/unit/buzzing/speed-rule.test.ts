import type { ActivityEvent } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { rankingRuleFor, speedRule } from '../../../src/buzzing/ranking';
import { activityInPhase } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';

const activity = activityInPhase('running');
const groups = activity.groups;
const rejected = { kind: 'rejected', reason: 'ALREADY_SUBMITTED' } as const;

/** 第 1 題：第 2 組 seq 41 先、第 1 組 seq 42 後；中間有被拒收的提交與其他題。 */
const EVENTS: ActivityEvent[] = [
  submissionEvent({ seq: 40, groupId: 'g3', questionNumber: 1, answers: ['', ''], outcome: { kind: 'rejected', reason: 'GROUP_INCOMPLETE' } }),
  submissionEvent({ seq: 41, groupId: 'g2', questionNumber: 1, answers: ['CPU', '作業系統'] }),
  submissionEvent({ seq: 42, groupId: 'g1', questionNumber: 1, answers: ['CPU', 'OS'] }),
  submissionEvent({ seq: 43, groupId: 'g1', questionNumber: 1, answers: ['GPU', 'OS'], outcome: rejected }),
  submissionEvent({ seq: 44, groupId: 'g4', questionNumber: 3 }),
];

describe('純速度規則（003 research R-06、FR-013～FR-015）', () => {
  it('序號最小的被接受提交成功；entries 依序號排列，position 從 1 起；被拒收的不影響順位', () => {
    const [first] = speedRule.rank({ events: EVENTS, questionNumbers: [1], groups });
    expect(first).toEqual({
      questionNumber: 1,
      entries: [
        { groupId: 'g2', seq: 41, position: 1, finalPosition: 1, success: true, note: null },
        { groupId: 'g1', seq: 42, position: 2, finalPosition: 2, success: false, note: null },
      ],
      winner: { groupId: 'g2', seq: 41 },
      noWinnerReason: null,
    });
  });

  it('沒有被接受提交的題目 entries 為空、winner 為 null；輸出依 questionNumbers 的順序每題一筆', () => {
    const result = speedRule.rank({ events: EVENTS, questionNumbers: [4, 3, 2, 1], groups });
    expect(result.map((ranking) => ranking.questionNumber)).toEqual([4, 3, 2, 1]);
    expect(result[0]).toEqual({ questionNumber: 4, entries: [], winner: null, noWinnerReason: null });
    expect(result[1]?.winner).toEqual({ groupId: 'g4', seq: 44 });
    expect(result[2]).toEqual({ questionNumber: 2, entries: [], winner: null, noWinnerReason: null });
  });

  it('輸入的事件順序打亂時仍依序號排序', () => {
    const shuffled = [EVENTS[4]!, EVENTS[2]!, EVENTS[0]!, EVENTS[3]!, EVENTS[1]!];
    expect(speedRule.rank({ events: shuffled, questionNumbers: [1, 3], groups })).toEqual(speedRule.rank({ events: EVENTS, questionNumbers: [1, 3], groups }));
  });

  it('同一個輸入重算 100 次結果完全相同（SC-001 後半）', () => {
    const expected = JSON.stringify(speedRule.rank({ events: EVENTS, questionNumbers: [1, 2, 3, 4], groups }));
    for (let i = 0; i < 100; i += 1) {
      expect(JSON.stringify(speedRule.rank({ events: EVENTS, questionNumbers: [1, 2, 3, 4], groups }))).toBe(expected);
    }
  });

  it('不修改輸入（輸入已凍結）', () => {
    const events = Object.freeze(EVENTS.map((event) => Object.freeze(structuredClone(event))));
    const questionNumbers = Object.freeze([1, 3]);
    expect(() => speedRule.rank({ events, questionNumbers, groups: Object.freeze([...groups]) })).not.toThrow();
    expect(events.map((event) => event.seq)).toEqual([40, 41, 42, 43, 44]);
  });

  it('005 的欄位：最終順位等於原始順位、只有第一筆成功、沒有說明（005 data-model「RankingRule」）', () => {
    const many = Array.from({ length: 4 }, (_, index) => submissionEvent({ seq: index + 1, groupId: `g${index + 1}`, questionNumber: 3 }));
    for (const ranking of speedRule.rank({ events: [...EVENTS, ...many], questionNumbers: [1, 2, 3, 4], groups })) {
      expect(ranking.noWinnerReason).toBeNull();
      for (const entry of ranking.entries) {
        expect(entry.finalPosition).toBe(entry.position);
        expect(entry.success).toBe(entry.position === 1);
        expect(entry.note).toBeNull();
      }
    }
  });

  it('rankingRuleFor(activity)：活動的規則是純速度時回傳純速度規則', () => {
    expect(rankingRuleFor(activity).id).toBe('speed');
    // 006 起包上判錯，規則代碼相同。
    expect(rankingRuleFor(activityInPhase('ended')).id).toBe(speedRule.id);
  });
});
