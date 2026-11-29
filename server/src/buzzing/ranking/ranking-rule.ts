import type { ActivityEvent, Group, NoWinnerReason, RankingNote, RankingRuleId } from '@buzzer/shared';

/**
 * 排名規則的介面（003 research R-06、data-model「RankingRule」、D11；005 research R-04 擴充）。
 * 輸入是完整的事件紀錄，規則自己挑出被接受的提交；輸出依 `questionNumbers` 的順序每題一筆。
 * 規則必須是純函式：不讀時間、不讀檔、不修改輸入，同一個輸入永遠得到同一個輸出（003 FR-015、005 FR-014）。
 * 判定結果不保存，需要時由「事件紀錄 + 規則」重算。目前有純速度（003）與均分上限（005）兩個規則，
 * 老師矩陣、004 的結果與 CSV、006 的判錯都讀同一個形狀，不需要判斷是哪一個規則。
 */

export interface RankingInput {
  events: readonly ActivityEvent[];
  questionNumbers: readonly number[];
  groups: readonly Group[];
}

/** 某題某組被接受的提交與排名結果（005 FR-010）。 */
export interface RankingEntry {
  groupId: string;
  seq: number;
  /** 原始順位：該題被接受的提交依序號的順位，從 1 起（等於純速度下的順位）。 */
  position: number;
  /** 最終順位：該題中沒有被跳過的提交依序號的順位；被跳過的提交為 `null`。 */
  finalPosition: number | null;
  /** 是否為該題的成功組；每題最多一筆為 `true`，且等於 `winner`。 */
  success: boolean;
  /** 跳過或遞補的原因；沒有時為 `null`（005 FR-011）。 */
  note: RankingNote | null;
  /** 006：老師判錯時才有。 */
  judgedWrong?: true;
}

export interface QuestionRanking {
  questionNumber: number;
  /** 該題被接受的提交，依原始順位排序。 */
  entries: RankingEntry[];
  /** 成功組；沒有被接受的提交、或送出的組都已達上限時為 `null`（003 FR-013、005 FR-008）。 */
  winner: { groupId: string; seq: number } | null;
  /** 有被接受的提交、但全部被跳過時的原因；其他情況為 `null`（005 FR-008）。 */
  noWinnerReason: NoWinnerReason | null;
}

export interface RankingRule {
  id: RankingRuleId;
  rank(input: RankingInput): QuestionRanking[];
}
