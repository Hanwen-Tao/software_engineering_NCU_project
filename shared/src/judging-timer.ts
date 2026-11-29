import { z } from 'zod';
import { TIME_LIMIT_MAX_SECONDS, TIME_LIMIT_MIN_SECONDS, TIME_LIMIT_STEP_SECONDS, type Timer } from './activity';
import type { ActivityEvent } from './buzzing';

/**
 * 006 判錯遞補與倒數計時的共用規則（research R-02、R-05、R-08）：畫面與伺服器用同一份檢查與格式。
 * 本檔只依賴 `activity.ts` 與 `buzzing.ts`，`realtime.ts` 由這裡取得 `TimerViewSchema`。
 */

// ── 判錯 ──────────────────────────────────────────────────────────────

/** 判錯或取消判錯。放在這裡而不是 `buzzing.ts`，避免 buzzing → realtime → 本檔的循環匯入。 */
export const JudgeActionSchema = z.enum(['mark-wrong', 'undo']);
export type JudgeAction = z.infer<typeof JudgeActionSchema>;

/** `teacher:judge`：已結束後把某題某組判錯，或取消判錯（contracts/realtime.md）。 */
export const JudgeRequestSchema = z.object({
  activityId: z.string().min(1).max(64),
  questionNumber: z.number().int().positive(),
  groupId: z.string().min(1).max(16),
  action: JudgeActionSchema,
});
export type JudgeRequest = z.infer<typeof JudgeRequestSchema>;

/** 「題號 × 組別」的鍵。 */
export function judgmentKey(questionNumber: number, groupId: string): string {
  return `${questionNumber}:${groupId}`;
}

/** 目前被判錯的「題號 × 組別」：依序號處理判錯事件，判錯加入、取消移除（data-model「目前被判錯的組」）。 */
export function activeJudgments(events: readonly ActivityEvent[]): Set<string> {
  const active = new Set<string>();
  for (const event of events) {
    if (event.kind !== 'judgment') continue;
    const key = judgmentKey(event.questionNumber, event.groupId);
    if (event.action === 'mark-wrong') active.add(key);
    else active.delete(key);
  }
  return active;
}

// ── 倒數計時 ──────────────────────────────────────────────────────────

/** `teacher:extend-timer`：倒數中延長時限（FR-019）。 */
export const ExtendTimerRequestSchema = z.object({ activityId: z.string().min(1).max(64), addSeconds: z.number().int() });
export type ExtendTimerRequest = z.infer<typeof ExtendTimerRequestSchema>;

/** 快照中的時限：結束時間點與總時限（時限 + 延長）；頁面以快照的 `serverTime` 計算時間差（research R-08）。 */
export const TimerViewSchema = z.strictObject({ endsAt: z.iso.datetime(), totalSeconds: z.number().int().positive() });
export type TimerView = z.infer<typeof TimerViewSchema>;

/** 時限是否在 30 秒～60 分鐘之間，而且是 30 秒的倍數（FR-012）。 */
export function isValidTimeLimit(seconds: number): boolean {
  return Number.isInteger(seconds) && seconds >= TIME_LIMIT_MIN_SECONDS && seconds <= TIME_LIMIT_MAX_SECONDS && seconds % TIME_LIMIT_STEP_SECONDS === 0;
}

/** 延長量是否至少 30 秒，而且是 30 秒的倍數（FR-019）；總時限另外以 `remainingExtensionSeconds` 檢查。 */
export function isValidExtension(seconds: number): boolean {
  return Number.isInteger(seconds) && seconds >= TIME_LIMIT_STEP_SECONDS && seconds % TIME_LIMIT_STEP_SECONDS === 0;
}

/** 目前的總時限（秒）。 */
export function totalTimerSeconds(timer: Pick<Timer, 'startedAt' | 'endsAt'>): number {
  return Math.round((Date.parse(timer.endsAt) - Date.parse(timer.startedAt)) / 1000);
}

/** 還能延長多少秒：總時限不超過 60 分鐘（FR-019）。 */
export function remainingExtensionSeconds(timer: Pick<Timer, 'startedAt' | 'endsAt'>): number {
  return Math.max(0, TIME_LIMIT_MAX_SECONDS - totalTimerSeconds(timer));
}

/** 開始對話框與延長的選項：30 秒、1 分鐘…60 分鐘。 */
export function timeLimitOptions(max = TIME_LIMIT_MAX_SECONDS): number[] {
  const options: number[] = [];
  for (let seconds = TIME_LIMIT_MIN_SECONDS; seconds <= max; seconds += TIME_LIMIT_STEP_SECONDS) options.push(seconds);
  return options;
}

/** 「1 分 30 秒」「30 秒」「60 分鐘」：選項與訊息使用。 */
export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${rest} 秒`;
  if (rest === 0) return `${minutes} 分鐘`;
  return `${minutes} 分 ${rest} 秒`;
}

/** 剩餘時間的「分:秒」，無條件進位到秒（還剩 0.2 秒時顯示 0:01）；負數顯示 0:00（FR-016）。 */
export function formatRemaining(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
