import { z } from 'zod';

/**
 * 儲存格位置（data-model.md 的 CellRef）。列與欄從 1 起算；`a1` 只供顯示與閱讀，
 * 程式比對位置時一律用 `row`、`column`。建立時請透過 `cellRef()`，確保 `a1` 與數字一致。
 */

/** 欄號轉成欄字母：1→A、26→Z、27→AA、702→ZZ、703→AAA。 */
export function columnToLetters(column: number): string {
  if (!Number.isInteger(column) || column < 1) {
    throw new RangeError(`欄號必須是正整數：${column}`);
  }
  let rest = column;
  let letters = '';
  while (rest > 0) {
    const remainder = (rest - 1) % 26;
    letters = String.fromCharCode(65 + remainder) + letters;
    rest = Math.floor((rest - 1) / 26);
  }
  return letters;
}

/** 欄字母轉成欄號，不分大小寫：A→1、AA→27。 */
export function lettersToColumn(letters: string): number {
  const upper = letters.toUpperCase();
  if (!/^[A-Z]+$/.test(upper)) {
    throw new RangeError(`欄字母只能包含英文字母：${letters}`);
  }
  let column = 0;
  for (const char of upper) {
    column = column * 26 + (char.charCodeAt(0) - 64);
  }
  return column;
}

/** 解析 A1 表示法（例如 `G5`、`h11`），回傳列與欄。 */
export function parseA1(a1: string): { row: number; column: number } {
  const match = /^([A-Za-z]+)([1-9][0-9]*)$/.exec(a1);
  if (match === null) {
    throw new RangeError(`不是有效的儲存格位置：${a1}`);
  }
  const [, letters = '', digits = ''] = match;
  return { row: Number(digits), column: lettersToColumn(letters) };
}

/** 由列、欄產生 A1 表示法，例如 (5, 7) → `G5`。 */
export function toA1(row: number, column: number): string {
  if (!Number.isInteger(row) || row < 1) {
    throw new RangeError(`列號必須是正整數：${row}`);
  }
  return `${columnToLetters(column)}${row}`;
}

export const CellRefSchema = z
  .object({
    sheet: z.string().min(1),
    row: z.number().int().positive(),
    column: z.number().int().positive(),
    a1: z.string(),
  })
  // zod 4 在欄位檢查失敗後仍會執行 refine，所以列欄無效時直接略過，交給欄位本身的錯誤。
  .refine((ref) => !isPositiveInt(ref.row) || !isPositiveInt(ref.column) || ref.a1 === toA1(ref.row, ref.column), {
    message: 'a1 必須和 row、column 一致',
    path: ['a1'],
  });

export type CellRef = z.infer<typeof CellRefSchema>;

function isPositiveInt(value: number): boolean {
  return Number.isInteger(value) && value >= 1;
}

export function cellRef(sheet: string, row: number, column: number): CellRef {
  if (sheet === '') {
    throw new RangeError('工作表名稱不可為空');
  }
  return { sheet, row, column, a1: toA1(row, column) };
}
