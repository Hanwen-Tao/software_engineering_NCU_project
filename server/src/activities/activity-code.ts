import { ACTIVITY_CODE_ALPHABET, ACTIVITY_CODE_LENGTH } from '@buzzer/shared';
import type { RandomInt } from '../random';

/** 產生的代碼和既有活動重複時重試的上限（002 research R-07）；31^6 種組合，實際上不會用完。 */
export const MAX_CODE_ATTEMPTS = 20;

/** 從 31 個不易混淆的字元逐字選取 6 個；和既有代碼重複就重新產生。 */
export function generateActivityCode(exists: (code: string) => boolean, randomInt: RandomInt): string {
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
    let code = '';
    for (let index = 0; index < ACTIVITY_CODE_LENGTH; index += 1) {
      code += ACTIVITY_CODE_ALPHABET[randomInt(0, ACTIVITY_CODE_ALPHABET.length)];
    }
    if (!exists(code)) return code;
  }
  throw new Error(`連續 ${MAX_CODE_ATTEMPTS} 次產生的活動代碼都已存在`);
}

/** 使用者輸入的代碼：NFKC（全形轉半形）、去除前後空白、轉大寫後再比對（spec 邊界情況）。 */
export function normalizeActivityCode(input: string): string {
  return input.normalize('NFKC').trim().toUpperCase();
}
