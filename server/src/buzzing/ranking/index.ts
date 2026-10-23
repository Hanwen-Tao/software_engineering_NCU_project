import type { Activity } from '@buzzer/shared';
import type { RankingRule } from './ranking-rule';
import { speedRule } from './speed-rule';

export type { QuestionRanking, RankingEntry, RankingInput, RankingRule } from './ranking-rule';
export { speedRule } from './speed-rule';

/**
 * 活動使用的排名規則（FR-014、D11）。本次一律是純速度規則；005 在活動加入規則設定與「均分上限」規則後，
 * 只要在這裡選擇，判定流程與快照都不需要修改。
 */
export function rankingRuleFor(_activity: Activity): RankingRule {
  return speedRule;
}
