import { z } from 'zod';

/**
 * 005 公平機制的共用規則（005 data-model、research R-05、R-06）：規則代碼與名稱、上限與說明句子，畫面與伺服器共用。
 * 伺服器的排名規則只輸出組別編號與數字（`RankingNote`、`NoWinnerReason`），句子一律由這裡的函式依組名產生；
 * 老師矩陣、004 的結果頁與 CSV 的說明欄都使用同樣的函式，文字一定相同（FR-012、research R-11）。
 * 本檔不匯入 `activity.ts`（`activity.ts` 使用這裡的規則代碼），避免循環相依。
 */

/** 排名規則的代碼；畫面上的名稱一律由 `RANKING_RULE_LABELS` 產生。方案三加入其他規則時在這裡加代碼。 */
export const RankingRuleIdSchema = z.enum(['speed', 'cap']);
export type RankingRuleId = z.infer<typeof RankingRuleIdSchema>;

export const RANKING_RULE_LABELS: Readonly<Record<RankingRuleId, string>> = Object.freeze({
  speed: '純速度',
  cap: '均分上限',
});

/**
 * 每組最多成功的題數 ⌈題數 ÷ 組數⌉（FR-005）。題數是本回合的題數（題組算一題，沒有人作答的題目也算），
 * 組數是活動的組數；兩者建立活動後都不會改變。排名規則、快照與建立活動頁都用這個函式。
 */
export function capFor(questionCount: number, groupCount: number): number {
  return Math.ceil(questionCount / groupCount);
}

/** 規則與上限（三種快照共用的公開資訊）；純速度時 `cap` 為 `null`。 */
export interface RankingRuleSummary {
  id: RankingRuleId;
  cap: number | null;
}

/** 「純速度」或「均分上限（每組最多成功 2 題）」（FR-003）。 */
export function describeRankingRule(rule: RankingRuleSummary): string {
  if (rule.id === 'cap' && rule.cap !== null) return `${RANKING_RULE_LABELS.cap}（每組最多成功 ${rule.cap} 題）`;
  return RANKING_RULE_LABELS[rule.id];
}

/**
 * 某一筆被接受的提交的說明（FR-011）：
 * - `skipped`：送出的組已達上限，這一筆被跳過；
 * - `substitute`：這一筆成功，但排在它前面的組（依序號）都因已達上限被跳過，所以是遞補。
 */
export type RankingNote =
  | { kind: 'skipped'; groupId: string; cap: number }
  | { kind: 'substitute'; skippedGroupIds: string[]; judgedWrongGroupIds?: string[] }
  /** 006：老師判錯（FR-005）。 */
  | { kind: 'judged-wrong' };

/**
 * 某題有被接受的提交、但沒有成功組的原因：送出的組都已達上限（005 FR-008，`groupIds` 依序號排列），
 * 或 006 判錯後送出的組都被判錯或已達上限（FR-003）。
 */
export type NoWinnerReason =
  | { kind: 'all-skipped'; groupIds: string[]; cap: number }
  | { kind: 'excluded'; judgedWrongGroupIds: string[]; skippedGroupIds: string[]; cap: number | null };

/** 由組別編號取得組名（老師建立活動時設定的名稱）；找不到時回傳 `undefined`，句子改用編號本身。 */
export type GroupNameOf = (groupId: string) => string | undefined;

function groupNames(groupIds: readonly string[], groupName: GroupNameOf): string {
  return groupIds.map((groupId) => groupName(groupId) ?? groupId).join('、');
}

/** 「第 1 組已達上限 2 題」或「遞補：第 1 組、第 3 組已達上限」。 */
export function describeRankingNote(note: RankingNote, groupName: GroupNameOf): string {
  switch (note.kind) {
    case 'skipped':
      return `${groupNames([note.groupId], groupName)}已達上限 ${note.cap} 題`;
    case 'substitute': {
      const parts: string[] = [];
      if (note.judgedWrongGroupIds !== undefined && note.judgedWrongGroupIds.length > 0) parts.push(`${groupNames(note.judgedWrongGroupIds, groupName)}被判錯`);
      if (note.skippedGroupIds.length > 0) parts.push(`${groupNames(note.skippedGroupIds, groupName)}已達上限`);
      return `遞補：${parts.join('；')}`;
    }
    case 'judged-wrong':
      return '老師判錯';
  }
}

/** 「唯一送出的第 1 組已達上限 1 題」或「送出的第 1 組、第 2 組都已達上限 1 題」。 */
export function describeNoWinnerReason(reason: NoWinnerReason, groupName: GroupNameOf): string {
  if (reason.kind === 'excluded') {
    const judged = groupNames(reason.judgedWrongGroupIds, groupName);
    if (reason.skippedGroupIds.length === 0) return `所有送出的組都被判錯（${judged}）`;
    return `送出的組都被判錯或已達上限：${judged}被判錯；${groupNames(reason.skippedGroupIds, groupName)}已達上限 ${reason.cap} 題`;
  }
  const names = groupNames(reason.groupIds, groupName);
  return reason.groupIds.length === 1 ? `唯一送出的${names}已達上限 ${reason.cap} 題` : `送出的${names}都已達上限 ${reason.cap} 題`;
}

/** 老師在「準備中」更改排名規則（005 contracts/realtime.md `teacher:set-ranking-rule`）。 */
export const SetRankingRuleRequestSchema = z.object({ activityId: z.string().min(1).max(64), rule: RankingRuleIdSchema });
export type SetRankingRuleRequest = z.infer<typeof SetRankingRuleRequestSchema>;
