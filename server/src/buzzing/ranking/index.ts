import type { Activity } from '@buzzer/shared';
import { capRule } from './cap-rule';
import type { RankingRule } from './ranking-rule';
import { speedRule } from './speed-rule';

export type { QuestionRanking, RankingEntry, RankingInput, RankingRule } from './ranking-rule';
export { capRule } from './cap-rule';
export { speedRule } from './speed-rule';

/**
 * 活動使用的排名規則（003 FR-014、D11；005 FR-001、research R-03）：依活動保存的 `rankingRule` 選擇。
 * 老師矩陣、004 的結果頁與 CSV、006 的判錯都以 `rankingRuleFor(activity).rank(...)` 取得結果（005 research R-11），
 * 不需要判斷是哪一個規則；方案三加入其他規則時只要在這裡選擇。
 */
export function rankingRuleFor(activity: Activity): RankingRule {
  switch (activity.rankingRule) {
    case 'speed':
      return speedRule;
    case 'cap':
      return capRule;
  }
}
