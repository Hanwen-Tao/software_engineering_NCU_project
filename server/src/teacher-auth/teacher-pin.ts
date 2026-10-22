/** 產生 `[min, max)` 之間的整數；正式執行時傳入 `crypto.randomInt`，測試傳入固定值。 */
export type RandomInt = (min: number, max: number) => number;

export interface ResolvedTeacherPin {
  pin: string;
  /** `true` 表示 `.env` 沒有設定 `TEACHER_PIN`，這次啟動自動產生，要在啟動訊息中顯示給老師。 */
  generated: boolean;
}

const GENERATED_PIN_LENGTH = 6;

/**
 * 決定這次啟動使用的老師 PIN（002 research R-01）：有設定 `TEACHER_PIN` 就直接使用，
 * 否則產生 6 位數字（可能以 0 開頭）。格式檢查在 `config.ts` 已經完成。
 */
export function resolveTeacherPin(configured: string | null, randomInt: RandomInt): ResolvedTeacherPin {
  if (configured !== null) {
    return { pin: configured, generated: false };
  }
  const pin = String(randomInt(0, 10 ** GENERATED_PIN_LENGTH)).padStart(GENERATED_PIN_LENGTH, '0');
  return { pin, generated: true };
}
