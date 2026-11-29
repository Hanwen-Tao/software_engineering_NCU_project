import { GROUP_COUNT_MAX, GROUP_COUNT_MIN, GROUP_NAME_MAX_LENGTH } from '@buzzer/shared';
import { ApiError } from '../http/api-error';
import { ACTIVITY_MESSAGES } from './messages';

/**
 * 檢查建立活動時的組別（FR-006、FR-007）：組數 2～10 組；組名去除前後空白後 1～20 字，而且彼此不重複。
 * 依序檢查，遇到第一個問題就丟出 `ApiError`，訊息指出是第幾組。通過時回傳去除前後空白後的組名。
 */
export function checkGroups(names: readonly string[]): string[] {
  if (names.length < GROUP_COUNT_MIN || names.length > GROUP_COUNT_MAX) {
    throw new ApiError('INVALID_GROUP_COUNT', ACTIVITY_MESSAGES.groupCount(names.length).message, {
      hint: ACTIVITY_MESSAGES.groupCount(names.length).hint,
      details: { min: GROUP_COUNT_MIN, max: GROUP_COUNT_MAX, actual: names.length },
    });
  }
  const trimmed = names.map((name) => name.trim());
  trimmed.forEach((name, groupIndex) => {
    if (name.length === 0) {
      throw groupNameError(ACTIVITY_MESSAGES.groupNameEmpty(groupIndex), { groupIndex, reason: 'empty' });
    }
    if ([...name].length > GROUP_NAME_MAX_LENGTH) {
      throw groupNameError(ACTIVITY_MESSAGES.groupNameTooLong(groupIndex), { groupIndex, reason: 'too-long' });
    }
    const duplicateOfIndex = trimmed.indexOf(name);
    if (duplicateOfIndex < groupIndex) {
      throw groupNameError(ACTIVITY_MESSAGES.groupNameDuplicate(groupIndex, duplicateOfIndex), { groupIndex, reason: 'duplicate', duplicateOfIndex });
    }
  });
  return trimmed;
}

function groupNameError(text: { message: string; hint: string }, details: Record<string, unknown>): ApiError {
  return new ApiError('INVALID_GROUP_NAME', text.message, { hint: text.hint, details });
}
