import type { CellValue } from '@buzzer/shared';
import { normalizeForMatch } from './text';

/** 文字題號可接受的寫法（正規化後）：`1`、`1.`、`1、`、`Q1`、`第1題`（Q4）。 */
const NUMBER_PATTERNS = [/^(\d+)[.、]?$/, /^[Qq](\d+)$/, /^第(\d+)題$/];

/**
 * 把題號格的值正規化成正整數（Q4、FR-010）；無法辨識時回傳 `null`，由掃描依 FR-019 略過。
 * 數值必須是正整數（`1.0` 可以，`1.5` 不行）。
 */
export function normalizeQuestionNumber(raw: CellValue): number | null {
  if (typeof raw === 'number') {
    return Number.isSafeInteger(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw !== 'string') {
    return null;
  }
  const text = normalizeForMatch(raw);
  for (const pattern of NUMBER_PATTERNS) {
    const match = pattern.exec(text);
    if (match !== null) {
      const number = Number(match[1]);
      return Number.isSafeInteger(number) && number > 0 ? number : null;
    }
  }
  return null;
}
