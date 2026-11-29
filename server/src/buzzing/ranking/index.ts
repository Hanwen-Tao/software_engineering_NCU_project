import { type Activity, capFor } from '@buzzer/shared';
import { capRule } from './cap-rule';
import { applyJudgments } from './judgments';
import type { RankingRule } from './ranking-rule';
import { speedRule } from './speed-rule';

export type { QuestionRanking, RankingEntry, RankingInput, RankingRule } from './ranking-rule';
export { capRule } from './cap-rule';
export { applyJudgments } from './judgments';
export { speedRule } from './speed-rule';

/** 包上 006 的判錯（research R-01）：先照原規則排名，再對有判錯的題目重新決定成功組；沒有判錯時結果不變。 */
function withJudgments(rule: RankingRule): RankingRule {
  return {
    id: rule.id,
    rank: (input) => applyJudgments(rule.rank(input), input.events, rule.id === 'cap' ? capFor(input.questionNumbers.length, input.groups.length) : null),
  };
}

const JUDGED_RULES = { speed: withJudgments(speedRule), cap: withJudgments(capRule) } as const;

/**
 * 活動使用的排名規則（003 FR-014、D11；005 FR-001、research R-03）：依活動保存的 `rankingRule` 選擇，並包上 006 的判錯。
 * 老師矩陣、004 的結果頁與 CSV、寫回計畫都以 `rankingRuleFor(activity).rank(...)` 取得結果（005 research R-11），
 * 不需要判斷是哪一個規則；方案三加入其他規則時只要在這裡選擇。
 */
export function rankingRuleFor(activity: Activity): RankingRule {
  return JUDGED_RULES[activity.rankingRule];
}
