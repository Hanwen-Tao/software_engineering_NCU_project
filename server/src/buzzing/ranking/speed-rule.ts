import type { SubmissionEvent } from '@buzzer/shared';
import type { RankingInput, RankingRule } from './ranking-rule';

/**
 * 純速度規則（FR-013、D4）：每題被接受的提交依伺服器序號排序，序號最小的那一組成功。
 * 先後只看序號，不看任何時間（R10）。沒有任何跳過，所以最終順位等於原始順位、沒有說明（005 data-model）。
 */
export const speedRule: RankingRule = {
  id: 'speed',
  rank({ events, questionNumbers }: RankingInput) {
    const accepted = events
      .filter((event): event is SubmissionEvent => event.kind === 'submission' && event.outcome.kind === 'accepted')
      .toSorted((a, b) => a.seq - b.seq);
    return questionNumbers.map((questionNumber) => {
      const entries = accepted
        .filter((event) => event.questionNumber === questionNumber)
        .map((event, index) => ({ groupId: event.groupId, seq: event.seq, position: index + 1, finalPosition: index + 1, success: index === 0, note: null }));
      const first = entries[0];
      return { questionNumber, entries, winner: first === undefined ? null : { groupId: first.groupId, seq: first.seq }, noWinnerReason: null };
    });
  },
};
