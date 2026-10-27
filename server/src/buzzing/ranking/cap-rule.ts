import { type RankingNote, type SubmissionEvent, capFor } from '@buzzer/shared';
import type { QuestionRanking, RankingInput, RankingRule } from './ranking-rule';

/** 逐筆處理時每一筆提交的結果。 */
interface Decision {
  skipped: boolean;
  success: boolean;
  note: RankingNote | null;
}

/**
 * 均分上限規則（005 FR-005～FR-008、D7、research R-03）：每組最多成功 ⌈題數 ÷ 組數⌉ 題。
 *
 * 被接受的提交依伺服器序號由小到大逐筆處理，**跨所有題目**，不是逐題處理（spec US2 情境 6）：
 * - 送出的組已達上限 → 這一筆跳過（保留原始順位、沒有最終順位）；
 * - 否則該題還沒有成功組 → 這一筆成功，該組的成功題數加 1（題組也只加 1）；排在它前面的提交一定都已跳過，說明為遞補；
 * - 否則 → 不成功，照常有最終順位。
 *
 * 「已達上限」看的是處理到這一筆時該組已經成功的題數：組別達到上限之後的每一筆都跳過，不論該題是否已有成功組
 * （spec Clarifications）。每一筆的結果只依賴序號比它小的提交，所以搶答中後來的提交不會改變已經算出的成功組。
 * 純函式：不讀時間、不修改輸入；判定結果不保存，每次需要時重算（FR-014）。
 */
export const capRule: RankingRule = {
  id: 'cap',
  rank({ events, questionNumbers, groups }: RankingInput): QuestionRanking[] {
    // 題數是本回合的題數（沒有人作答的題目也算），組數是活動的組數（R-06）。
    const cap = capFor(questionNumbers.length, groups.length);
    const inRound = new Set(questionNumbers);
    const accepted = events
      .filter((event): event is SubmissionEvent => event.kind === 'submission' && event.outcome.kind === 'accepted' && inRound.has(event.questionNumber))
      .toSorted((a, b) => a.seq - b.seq);

    const wins = new Map<string, number>();
    const winners = new Map<number, SubmissionEvent>();
    /** 每題已處理的提交（依序號），用來產生遞補說明。 */
    const processed = new Map<number, SubmissionEvent[]>();
    const decisions = new Map<number, Decision>();

    for (const event of accepted) {
      const earlier = processed.get(event.questionNumber) ?? [];
      processed.set(event.questionNumber, [...earlier, event]);
      if ((wins.get(event.groupId) ?? 0) >= cap) {
        decisions.set(event.seq, { skipped: true, success: false, note: { kind: 'skipped', groupId: event.groupId, cap } });
      } else if (!winners.has(event.questionNumber)) {
        winners.set(event.questionNumber, event);
        wins.set(event.groupId, (wins.get(event.groupId) ?? 0) + 1);
        // 該題還沒有成功組，表示前面的提交都被跳過了。
        const note: RankingNote | null = earlier.length === 0 ? null : { kind: 'substitute', skippedGroupIds: earlier.map((item) => item.groupId) };
        decisions.set(event.seq, { skipped: false, success: true, note });
      } else {
        decisions.set(event.seq, { skipped: false, success: false, note: null });
      }
    }

    return questionNumbers.map((questionNumber) => {
      const submitted = processed.get(questionNumber) ?? [];
      let finalPosition = 0;
      const entries = submitted.map((event, index) => {
        const decision = decisions.get(event.seq)!;
        if (!decision.skipped) finalPosition += 1;
        return {
          groupId: event.groupId,
          seq: event.seq,
          position: index + 1,
          finalPosition: decision.skipped ? null : finalPosition,
          success: decision.success,
          note: decision.note,
        };
      });
      const winner = winners.get(questionNumber);
      return {
        questionNumber,
        entries,
        winner: winner === undefined ? null : { groupId: winner.groupId, seq: winner.seq },
        // 有提交卻沒有成功組，只會是全部被跳過（FR-008）。
        noWinnerReason: winner === undefined && submitted.length > 0 ? { kind: 'all-skipped', groupIds: submitted.map((event) => event.groupId), cap } : null,
      };
    });
  },
};
