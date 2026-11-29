import { type ActivityEvent, type Group, capFor } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { capRule, rankingRuleFor, speedRule } from '../../../src/buzzing/ranking';
import type { QuestionRanking } from '../../../src/buzzing/ranking';
import { activityInPhase } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';
import { seededRandom } from '../../helpers/seeded-random';

const groupsOf = (count: number): Group[] => Array.from({ length: count }, (_, index) => ({ id: `g${index + 1}`, order: index + 1, name: `第 ${index + 1} 組` }));
const questionsOf = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
const rejected = { kind: 'rejected', reason: 'ALREADY_SUBMITTED' } as const;

/** 依給定順序產生被接受的提交，序號從 1 起。 */
function inOrder(submissions: readonly [groupId: string, questionNumber: number][]): ActivityEvent[] {
  return submissions.map(([groupId, questionNumber], index) => submissionEvent({ seq: index + 1, groupId, questionNumber }));
}

const winnersOf = (rankings: readonly QuestionRanking[]) => rankings.map((ranking) => ranking.winner?.groupId ?? null);

/** spec US2 的範例：4 題、2 組，上限 2。 */
const EXAMPLE = inOrder([
  ['g1', 1],
  ['g2', 1],
  ['g1', 2],
  ['g2', 2],
  ['g1', 3],
  ['g2', 3],
  ['g2', 4],
]);

describe('均分上限規則（005 FR-005～FR-008、research R-03、spec US2）', () => {
  it('範例（情境 1、2）：純速度第 1 組成功第 1～3 題；均分上限第 3 題第 1 組跳過、由第 2 組遞補（SC-001）', () => {
    const input = { events: EXAMPLE, questionNumbers: questionsOf(4), groups: groupsOf(2) };
    expect(winnersOf(speedRule.rank(input))).toEqual(['g1', 'g1', 'g1', 'g2']);

    const result = capRule.rank(input);
    expect(winnersOf(result)).toEqual(['g1', 'g1', 'g2', 'g2']);
    expect(result[0]?.entries).toEqual([
      { groupId: 'g1', seq: 1, position: 1, finalPosition: 1, success: true, note: null },
      { groupId: 'g2', seq: 2, position: 2, finalPosition: 2, success: false, note: null },
    ]);
    expect(result[2]).toEqual({
      questionNumber: 3,
      entries: [
        { groupId: 'g1', seq: 5, position: 1, finalPosition: null, success: false, note: { kind: 'skipped', groupId: 'g1', cap: 2 } },
        { groupId: 'g2', seq: 6, position: 2, finalPosition: 1, success: true, note: { kind: 'substitute', skippedGroupIds: ['g1'] } },
      ],
      winner: { groupId: 'g2', seq: 6 },
      noWinnerReason: null,
    });
    expect(result[3]?.entries).toEqual([{ groupId: 'g2', seq: 7, position: 1, finalPosition: 1, success: true, note: null }]);
  });

  it('情境 3：5 題、2 組（上限 3）', () => {
    const events = inOrder([
      ['g1', 1],
      ['g1', 2],
      ['g1', 3],
      ['g1', 4],
      ['g2', 1],
      ['g2', 2],
      ['g2', 3],
      ['g2', 4],
      ['g2', 5],
    ]);
    const input = { events, questionNumbers: questionsOf(5), groups: groupsOf(2) };
    expect(winnersOf(capRule.rank(input))).toEqual(['g1', 'g1', 'g1', 'g2', 'g2']);
    expect(capRule.rank(input)[3]?.entries.map((entry) => entry.note)).toEqual([
      { kind: 'skipped', groupId: 'g1', cap: 3 },
      { kind: 'substitute', skippedGroupIds: ['g1'] },
    ]);
    expect(winnersOf(speedRule.rank(input))).toEqual(['g1', 'g1', 'g1', 'g1', 'g2']);
  });

  it('情境 4：3 題、3 組（上限 1），第 2 題只有已達上限的第 1 組送出 → 沒有成功組並記錄原因', () => {
    const result = capRule.rank({ events: inOrder([['g1', 1], ['g1', 2]]), questionNumbers: questionsOf(3), groups: groupsOf(3) });
    expect(winnersOf(result)).toEqual(['g1', null, null]);
    expect(result[1]).toEqual({
      questionNumber: 2,
      entries: [{ groupId: 'g1', seq: 2, position: 1, finalPosition: null, success: false, note: { kind: 'skipped', groupId: 'g1', cap: 1 } }],
      winner: null,
      noWinnerReason: { kind: 'all-skipped', groupIds: ['g1'], cap: 1 },
    });
    // 沒有人送出的題目沒有原因。
    expect(result[2]).toEqual({ questionNumber: 3, entries: [], winner: null, noWinnerReason: null });
  });

  it('情境 5：題組成功只加 1 題（T2 的第 2 題有兩個小題）', () => {
    const events = [
      submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 2, answers: ['CPU', 'OS'] }),
      submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 1 }),
    ];
    // 4 題、2 組，上限 2：題組若算 2 題，第 1 題就會被跳過。
    expect(winnersOf(capRule.rank({ events, questionNumbers: questionsOf(4), groups: groupsOf(2) }))).toEqual(['g1', 'g1', null, null]);
  });

  it('情境 6：跨題目依序號處理，不是逐題處理', () => {
    const result = capRule.rank({ events: inOrder([['g1', 2], ['g1', 1], ['g2', 1]]), questionNumbers: questionsOf(2), groups: groupsOf(2) });
    expect(winnersOf(result)).toEqual(['g2', 'g1']);
    expect(result[0]?.entries.map((entry) => entry.note)).toEqual([
      { kind: 'skipped', groupId: 'g1', cap: 1 },
      { kind: 'substitute', skippedGroupIds: ['g1'] },
    ]);
  });

  it('Clarifications：已達上限的組送出別組已經成功的題目也算跳過，後面的組最終順位往前一位', () => {
    const result = capRule.rank({ events: inOrder([['g1', 1], ['g2', 2], ['g1', 2], ['g3', 2]]), questionNumbers: questionsOf(3), groups: groupsOf(3) });
    expect(result[1]?.entries).toEqual([
      { groupId: 'g2', seq: 2, position: 1, finalPosition: 1, success: true, note: null },
      { groupId: 'g1', seq: 3, position: 2, finalPosition: null, success: false, note: { kind: 'skipped', groupId: 'g1', cap: 1 } },
      { groupId: 'g3', seq: 4, position: 3, finalPosition: 2, success: false, note: null },
    ]);
  });

  it('遞補說明依序號列出前面所有被跳過的組', () => {
    // 3 題、3 組（上限 1）：第 1、2 組各成功一題後，第 3 題依序是第 1、2、3 組。
    const result = capRule.rank({ events: inOrder([['g1', 1], ['g2', 2], ['g1', 3], ['g2', 3], ['g3', 3]]), questionNumbers: questionsOf(3), groups: groupsOf(3) });
    expect(result[2]?.entries.at(-1)).toEqual({ groupId: 'g3', seq: 5, position: 3, finalPosition: 1, success: true, note: { kind: 'substitute', skippedGroupIds: ['g1', 'g2'] } });
  });

  it('被拒收的提交不參與：不會讓該組成功，也不會被跳過或出現在 entries', () => {
    const events = [
      submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 1, outcome: rejected }),
      submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 2 }),
      submissionEvent({ seq: 3, groupId: 'g2', questionNumber: 1 }),
    ];
    const result = capRule.rank({ events, questionNumbers: questionsOf(3), groups: groupsOf(3) });
    expect(winnersOf(result)).toEqual(['g2', 'g1', null]);
    expect(result[0]?.entries.map((entry) => entry.seq)).toEqual([3]);
  });

  it('沒有人作答的題目也算在題數內；組數多於題數時上限為 1', () => {
    // 4 題只有 2 題有人作答、2 組：上限仍是 ⌈4 ÷ 2⌉ = 2，不是 ⌈2 ÷ 2⌉ = 1。
    expect(winnersOf(capRule.rank({ events: inOrder([['g1', 1], ['g1', 2]]), questionNumbers: questionsOf(4), groups: groupsOf(2) }))).toEqual(['g1', 'g1', null, null]);
    // 2 題、5 組：上限 1。
    const result = capRule.rank({ events: inOrder([['g1', 1], ['g1', 2]]), questionNumbers: questionsOf(2), groups: groupsOf(5) });
    expect(result[1]?.noWinnerReason).toEqual({ kind: 'all-skipped', groupIds: ['g1'], cap: 1 });
  });

  it('不修改輸入；同一份事件重算 100 次結果完全相同（SC-003）', () => {
    const input = { events: EXAMPLE, questionNumbers: questionsOf(4), groups: groupsOf(2) };
    const copy = structuredClone(input);
    const first = capRule.rank(input);
    for (let round = 0; round < 100; round += 1) expect(capRule.rank(input)).toEqual(first);
    expect(input).toEqual(copy);
  });

  it('rankingRuleFor 依活動保存的規則選擇', () => {
    // 006 起包上判錯：規則代碼相同，沒有判錯時結果與原規則相同。
    expect(rankingRuleFor(activityInPhase('running', { rankingRule: 'cap' })).id).toBe(capRule.id);
    expect(rankingRuleFor(activityInPhase('running')).id).toBe(speedRule.id);
  });
});

describe('均分上限的性質測試（005 research R-12）', () => {
  /** 2～10 組、1～20 題；每組每題最多一筆被接受的提交，順序隨機，夾雜被拒收的提交。 */
  function randomCase(seed: number) {
    const random = seededRandom(seed);
    const groups = groupsOf(random.int(2, 10));
    const questionNumbers = questionsOf(random.int(1, 20));
    const density = random.next();
    const pairs: [string, number][] = [];
    for (const group of groups) for (const questionNumber of questionNumbers) if (random.next() < density) pairs.push([group.id, questionNumber]);
    const rejections = Array.from({ length: random.int(0, 5) }, (): [string, number] => [random.pick(groups).id, random.pick(questionNumbers)]);
    const order = random.shuffle([...pairs.map((pair) => ({ pair, accepted: true })), ...rejections.map((pair) => ({ pair, accepted: false }))]);
    const events = order.map(({ pair: [groupId, questionNumber], accepted }, index) =>
      submissionEvent({ seq: index + 1, groupId, questionNumber, ...(accepted ? {} : { outcome: rejected }) }),
    );
    return { events, questionNumbers, groups };
  }

  it('200 個種子：上限、每題一個成功組、最終順位、跳過與遞補說明、沒有成功組的原因、沒有跳過時與純速度相同', () => {
    let casesWithSkips = 0;
    let casesWithoutSkips = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const input = randomCase(seed);
      const cap = capFor(input.questionNumbers.length, input.groups.length);
      const result = capRule.rank(input);
      const context = `種子 ${seed}`;
      const wins = new Map<string, number>();
      for (const ranking of result) {
        const successes = ranking.entries.filter((entry) => entry.success);
        expect(successes.length, context).toBeLessThanOrEqual(1);
        expect(ranking.winner, context).toEqual(successes[0] === undefined ? null : { groupId: successes[0].groupId, seq: successes[0].seq });
        ranking.entries.forEach((entry, index) => {
          expect(entry.position, context).toBe(index + 1);
          if (entry.success) {
            wins.set(entry.groupId, (wins.get(entry.groupId) ?? 0) + 1);
            expect(entry.finalPosition, context).toBe(1);
            const before = ranking.entries.slice(0, index).map((item) => item.groupId);
            expect(entry.note, context).toEqual(before.length === 0 ? null : { kind: 'substitute', skippedGroupIds: before });
          }
          if (entry.note?.kind === 'skipped') {
            expect(entry.finalPosition, context).toBeNull();
            expect(entry.note, context).toEqual({ kind: 'skipped', groupId: entry.groupId, cap });
          } else {
            expect(entry.finalPosition, context).not.toBeNull();
          }
        });
        const nonSkipped = ranking.entries.filter((entry) => entry.finalPosition !== null).map((entry) => entry.finalPosition);
        expect(nonSkipped, context).toEqual(nonSkipped.map((_, index) => index + 1));
        if (ranking.winner === null && ranking.entries.length > 0) {
          expect(ranking.noWinnerReason, context).toEqual({ kind: 'all-skipped', groupIds: ranking.entries.map((entry) => entry.groupId), cap });
        } else {
          expect(ranking.noWinnerReason, context).toBeNull();
        }
      }
      for (const count of wins.values()) expect(count, context).toBeLessThanOrEqual(cap);
      if (result.every((ranking) => ranking.entries.every((entry) => entry.note?.kind !== 'skipped'))) {
        casesWithoutSkips += 1;
        expect(result, context).toEqual(speedRule.rank(input));
      } else {
        casesWithSkips += 1;
      }
    }
    // 隨機資料要同時涵蓋有跳過與沒有跳過的情況，性質才有意義。
    expect(casesWithSkips).toBeGreaterThan(50);
    expect(casesWithoutSkips).toBeGreaterThan(10);
  });
});
