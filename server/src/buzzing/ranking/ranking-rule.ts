import type { ActivityEvent, Group } from '@buzzer/shared';

/**
 * 排名規則的介面（003 research R-06、data-model「RankingRule」、D11）。
 * 輸入是完整的事件紀錄，規則自己挑出被接受的提交；輸出依 `questionNumbers` 的順序每題一筆。
 * 規則必須是純函式：不讀時間、不讀檔、不修改輸入，同一個輸入永遠得到同一個輸出（FR-015）。
 * 判定結果不保存，需要時由「事件紀錄 + 規則」重算。
 */

export interface RankingInput {
  events: readonly ActivityEvent[];
  questionNumbers: readonly number[];
  groups: readonly Group[];
}

/** 某題某組被接受的提交與順位；`position` 從 1 起。 */
export interface RankingEntry {
  groupId: string;
  seq: number;
  position: number;
}

export interface QuestionRanking {
  questionNumber: number;
  /** 該題被接受的提交，依順位排序。 */
  entries: RankingEntry[];
  /** 成功組；沒有被接受的提交時為 `null`（FR-013）。 */
  winner: { groupId: string; seq: number } | null;
}

/** 005 加入「均分上限」規則時把 `id` 改成 union，並可在 `QuestionRanking` 加上跳過的組與原因。 */
export interface RankingRule {
  id: 'speed';
  rank(input: RankingInput): QuestionRanking[];
}
