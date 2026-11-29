import { type ActivityEvent, type NoWinnerReason, type RankingNote, activeJudgments, judgmentKey } from '@buzzer/shared';
import type { QuestionRanking, RankingEntry } from './ranking-rule';

/**
 * 006 判錯後的結果（research R-02、FR-002、FR-003、FR-006，純函式）。
 *
 * 輸入是原規則（純速度或均分上限）算出的每題順位，以及完整的事件紀錄（含判錯與取消判錯）。
 * 沒有任何判錯時原樣回傳，所以 003～005 的結果完全不變。有判錯時：
 * 1. 依原結果計算每組目前的成功題數；
 * 2. 依回合題目順序，只處理「有組別被判錯」的題目：先從計數扣掉該題原本的成功組，再依原始順位找第一個
 *    「沒有被判錯、而且（均分上限下）目前成功題數小於上限」的組當成功組並加回計數；
 * 3. 其他題目的成功組不變（FR-006 的讀法）。
 * 被判錯的提交 `judgedWrong`、沒有最終順位、說明「老師判錯」；因上限跳過的說明與 005 相同；新的成功組說明遞補的原因。
 * 結果只依賴事件紀錄與規則，取消判錯後與從來沒有判錯時相同（FR-007、FR-008）。
 */
export function applyJudgments(rankings: QuestionRanking[], events: readonly ActivityEvent[], cap: number | null): QuestionRanking[] {
  const judged = activeJudgments(events);
  if (judged.size === 0) return rankings;

  const wins = new Map<string, number>();
  const addWin = (groupId: string, delta: number) => wins.set(groupId, (wins.get(groupId) ?? 0) + delta);
  for (const ranking of rankings) if (ranking.winner !== null) addWin(ranking.winner.groupId, 1);

  return rankings.map((ranking) => {
    const isJudged = (entry: RankingEntry) => judged.has(judgmentKey(ranking.questionNumber, entry.groupId));
    if (!ranking.entries.some(isJudged)) return ranking;
    if (ranking.winner !== null) addWin(ranking.winner.groupId, -1);

    const judgedWrongGroupIds: string[] = [];
    const skippedGroupIds: string[] = [];
    let winner: RankingEntry | null = null;
    let finalPosition = 0;
    const atCap = (groupId: string) => cap !== null && (wins.get(groupId) ?? 0) >= cap;

    const entries = ranking.entries.map((entry): RankingEntry => {
      const { judgedWrong: _previous, ...base } = entry;
      if (isJudged(entry)) {
        judgedWrongGroupIds.push(entry.groupId);
        return { ...base, finalPosition: null, success: false, note: { kind: 'judged-wrong' }, judgedWrong: true };
      }
      if (cap !== null && atCap(entry.groupId)) {
        if (winner === null) skippedGroupIds.push(entry.groupId);
        return { ...base, finalPosition: null, success: false, note: { kind: 'skipped', groupId: entry.groupId, cap } };
      }
      finalPosition += 1;
      if (winner !== null) return { ...base, finalPosition, success: false, note: null };
      const note: RankingNote | null =
        judgedWrongGroupIds.length === 0 && skippedGroupIds.length === 0
          ? null
          : judgedWrongGroupIds.length === 0
            ? { kind: 'substitute', skippedGroupIds: [...skippedGroupIds] }
            : { kind: 'substitute', skippedGroupIds: [...skippedGroupIds], judgedWrongGroupIds: [...judgedWrongGroupIds] };
      winner = { ...base, finalPosition, success: true, note };
      addWin(entry.groupId, 1);
      return winner;
    });

    const chosen = winner as RankingEntry | null;
    const noWinnerReason: NoWinnerReason | null =
      chosen === null && entries.length > 0 ? { kind: 'excluded', judgedWrongGroupIds, skippedGroupIds, cap } : null;
    return {
      questionNumber: ranking.questionNumber,
      entries,
      winner: chosen === null ? null : { groupId: chosen.groupId, seq: chosen.seq },
      noWinnerReason,
    };
  });
}
