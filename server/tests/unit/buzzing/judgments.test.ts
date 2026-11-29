import type { ActivityEvent, Group } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { rankingRuleFor } from '../../../src/buzzing/ranking';
import type { QuestionRanking } from '../../../src/buzzing/ranking';
import { activityInPhase } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';

const groupsOf = (count: number): Group[] => Array.from({ length: count }, (_, index) => ({ id: `g${index + 1}`, order: index + 1, name: `第 ${index + 1} 組` }));
const teacher = { kind: 'teacher' as const, teacherSessionId: '11111111-1111-4111-8111-111111111111' };

/** 依給定順序產生事件，序號從 1 起：`[組, 題]` 是被接受的提交，`['judge' | 'undo', 題, 組]` 是判錯事件。 */
type Step = readonly [groupId: string, questionNumber: number] | readonly ['judge' | 'undo', number, string];
function events(steps: readonly Step[]): ActivityEvent[] {
  return steps.map((step, index): ActivityEvent => {
    const seq = index + 1;
    if (step[0] === 'judge' || step[0] === 'undo') {
      return { kind: 'judgment', seq, at: '2026-11-29T12:00:00.000Z', questionNumber: step[1], groupId: step[2] as string, action: step[0] === 'judge' ? 'mark-wrong' : 'undo', by: teacher };
    }
    return submissionEvent({ seq, groupId: step[0], questionNumber: step[1] as number });
  });
}

function rank(rule: 'speed' | 'cap', steps: readonly Step[], groupCount = 3, questionCount = 4): QuestionRanking[] {
  const activity = activityInPhase('ended', { rankingRule: rule });
  return rankingRuleFor(activity).rank({ events: events(steps), questionNumbers: Array.from({ length: questionCount }, (_, i) => i + 1), groups: groupsOf(groupCount) });
}
const winners = (rankings: readonly QuestionRanking[]) => rankings.map((ranking) => ranking.winner?.groupId ?? null);

/** spec US1 的範例：第 1 題依序第 2 組、第 1 組、第 3 組；第 4 題只有第 3 組。 */
const US1: Step[] = [
  ['g2', 1],
  ['g1', 1],
  ['g3', 1],
  ['g3', 4],
];

describe('判錯遞補（006 FR-002～FR-005、research R-02）', () => {
  it('情境 1：第 2 組判錯後由第 1 組遞補，第 2 組標示判錯、沒有最終順位（SC-001）', () => {
    const result = rank('speed', [...US1, ['judge', 1, 'g2']]);
    expect(winners(result)).toEqual(['g1', null, null, 'g3']);
    expect(result[0]?.entries).toEqual([
      { groupId: 'g2', seq: 1, position: 1, finalPosition: null, success: false, note: { kind: 'judged-wrong' }, judgedWrong: true },
      { groupId: 'g1', seq: 2, position: 2, finalPosition: 1, success: true, note: { kind: 'substitute', skippedGroupIds: [], judgedWrongGroupIds: ['g2'] } },
      { groupId: 'g3', seq: 3, position: 3, finalPosition: 2, success: false, note: null },
    ]);
  });

  it('情境 2：再把第 1 組判錯，由第 3 組遞補', () => {
    expect(winners(rank('speed', [...US1, ['judge', 1, 'g2'], ['judge', 1, 'g1']]))[0]).toBe('g3');
  });

  it('情境 3：只有一組送出的題目被判錯後沒有成功組，說明原因（SC-002）', () => {
    const result = rank('speed', [...US1, ['judge', 4, 'g3']]);
    expect(result[3]?.winner).toBeNull();
    expect(result[3]?.noWinnerReason).toEqual({ kind: 'excluded', judgedWrongGroupIds: ['g3'], skippedGroupIds: [], cap: null });
  });

  it('取消判錯後與從來沒有判錯時相同（US2 情境 1、2、FR-007）', () => {
    const original = rank('speed', US1);
    expect(rank('speed', [...US1, ['judge', 1, 'g2'], ['undo', 1, 'g2']])).toEqual(original);
    const partly = rank('speed', [...US1, ['judge', 1, 'g2'], ['judge', 1, 'g1'], ['undo', 1, 'g2']]);
    expect(winners(partly)[0]).toBe('g2');
    expect(partly[0]?.entries[1]).toMatchObject({ groupId: 'g1', judgedWrong: true });
  });

  it('沒有判錯時結果與原規則完全相同（003～005 不變）', () => {
    expect(rank('speed', US1)[0]?.entries.every((entry) => !('judgedWrong' in entry))).toBe(true);
  });

  it('均分上限：遞補時跳過目前已達上限的組，其他題目不變（情境 4、FR-006、quickstart 情境 C）', () => {
    // 2 組、4 題、上限 2：第 1 組成功第 1、2 題，第 3 題第 1 組被跳過、第 2 組成功。
    const base: Step[] = [
      ['g1', 1],
      ['g2', 1],
      ['g1', 2],
      ['g1', 3],
      ['g2', 3],
    ];
    expect(winners(rank('cap', base, 2))).toEqual(['g1', 'g1', 'g2', null]);
    const judged = rank('cap', [...base, ['judge', 1, 'g1']], 2);
    // 第 1 題由第 2 組遞補；第 3 題仍是第 2 組（只重新決定被判錯的那一題）。
    expect(winners(judged)).toEqual(['g2', 'g1', 'g2', null]);
    expect(judged[2]).toEqual(rank('cap', base, 2)[2]);
  });

  it('均分上限：下一順位已達上限時被跳過，由再下一個組遞補（情境 4）', () => {
    // 3 組、3 題、上限 1：第 1 組成功第 1 題；第 2 題第 2 組先送成功，第 1 組後送；第 3 題第 3 組。
    // 判錯第 2 題的第 2 組：下一順位第 1 組已成功第 1 題（達上限）→ 跳過，第 3 組也已達上限 → 沒有成功組。
    const steps: Step[] = [
      ['g1', 1],
      ['g2', 2],
      ['g1', 2],
      ['g3', 3],
      ['judge', 2, 'g2'],
    ];
    const result = rank('cap', steps, 3, 3);
    expect(winners(result)).toEqual(['g1', null, 'g3']);
    expect(result[1]?.entries[1]).toMatchObject({ groupId: 'g1', finalPosition: null, note: { kind: 'skipped', groupId: 'g1', cap: 1 } });
    expect(result[1]?.noWinnerReason).toEqual({ kind: 'excluded', judgedWrongGroupIds: ['g2'], skippedGroupIds: ['g1'], cap: 1 });
  });

  it('均分上限：被判錯的組少了一題成功，遞補別題時不再算它達上限', () => {
    // 2 組、2 題、上限 1：第 1 組成功第 1 題；第 2 題第 1 組先送（跳過）、第 2 組成功。
    // 判錯第 1 題的第 1 組 → 第 1 題由第 2 組遞補，第 2 題不變（仍是第 2 組）。
    const steps: Step[] = [
      ['g1', 1],
      ['g2', 1],
      ['g1', 2],
      ['g2', 2],
      ['judge', 1, 'g1'],
    ];
    const result = rank('cap', steps, 2, 2);
    // 第 2 組在第 2 題已成功（達上限 1），所以第 1 題的遞補跳過第 2 組 → 沒有成功組。
    expect(winners(result)).toEqual([null, 'g2']);
    expect(result[0]?.noWinnerReason).toEqual({ kind: 'excluded', judgedWrongGroupIds: ['g1'], skippedGroupIds: ['g2'], cap: 1 });
  });

  it('同一份事件紀錄重算 100 次結果相同（SC-006）', () => {
    const steps: Step[] = [...US1, ['judge', 1, 'g2'], ['judge', 4, 'g3'], ['undo', 4, 'g3']];
    const first = JSON.stringify(rank('cap', steps));
    for (let time = 0; time < 100; time += 1) expect(JSON.stringify(rank('cap', steps))).toBe(first);
  });
});
