import type { Phase } from '@buzzer/shared';
import { ApiError } from '../http/api-error';
import { ACTIVITY_MESSAGES } from './messages';

/** 允許的切換：準備中 → 搶答中 → 已結束（D2、FR-020）。 */
const NEXT: Readonly<Record<Phase, Phase | null>> = { preparing: 'running', running: 'ended', ended: null };
const ORDER: Readonly<Record<Phase, number>> = { preparing: 0, running: 1, ended: 2 };

/**
 * 檢查階段切換（002 research R-06、data-model「Phase」的表格）：只允許往下一個階段，
 * 其餘依情況丟出 `PHASE_ALREADY_CURRENT`、`PHASE_SKIPPED` 或 `PHASE_BACKWARD`。
 */
export function checkTransition(from: Phase, to: Phase): void {
  if (from === to) {
    const text = ACTIVITY_MESSAGES.phaseAlreadyCurrent(to);
    throw new ApiError('PHASE_ALREADY_CURRENT', text.message, { hint: text.hint, details: { from, to } });
  }
  if (NEXT[from] === to) return;
  if (ORDER[to] > ORDER[from]) {
    throw new ApiError('PHASE_SKIPPED', ACTIVITY_MESSAGES.phaseSkipped.message, { hint: ACTIVITY_MESSAGES.phaseSkipped.hint, details: { from, to } });
  }
  const text = ACTIVITY_MESSAGES.phaseBackward(from);
  throw new ApiError('PHASE_BACKWARD', text.message, { hint: text.hint, details: { from, to } });
}
