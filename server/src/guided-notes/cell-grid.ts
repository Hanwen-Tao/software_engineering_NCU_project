import { type CellValue, parseA1, toA1 } from '@buzzer/shared';

/** 合併範圍：左上角與右下角都包含在範圍內，從 1 起算。 */
export interface MergedRange {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

/** 解析 `B5:B6` 這類 A1 範圍；單一格子（`C3`）也可以，反向寫法會轉成左上到右下。 */
export function parseRange(range: string): MergedRange {
  const [start = '', end = start, ...rest] = range.split(':');
  if (rest.length > 0) {
    throw new RangeError(`不是有效的儲存格範圍：${range}`);
  }
  const a = parseA1(start);
  const b = parseA1(end);
  return {
    top: Math.min(a.row, b.row),
    left: Math.min(a.column, b.column),
    bottom: Math.max(a.row, b.row),
    right: Math.max(a.column, b.column),
  };
}

export function formatRange(range: MergedRange): string {
  return `${toA1(range.top, range.left)}:${toA1(range.bottom, range.right)}`;
}

export interface CellGridInit {
  sheetName: string;
  /** 每列一個陣列：`rows[0][0]` 是 A1。缺少的格子與 `undefined` 都視為 `null`。 */
  rows: readonly (readonly (CellValue | undefined)[] | undefined)[];
  merges: readonly MergedRange[];
  /** 合併範圍重疊時呼叫，由來源記錄 log；以先出現的範圍為準。 */
  onOverlap?: (kept: MergedRange, dropped: MergedRange) => void;
}

/**
 * 儲存格網格：兩種來源輸出的共同格式，交給同一個解析器（contracts/guided-notes-source.md）。
 * 建立時統一套用來源規則 2、3、6：合併範圍內非左上角的格子為 `null`、空字串為 `null`、
 * `lastRow` 與 `lastColumn` 只計算有值的格子。座標從 1 起算，超出範圍回傳 `null`。
 */
export class CellGrid {
  readonly sheetName: string;
  readonly lastRow: number;
  readonly lastColumn: number;
  readonly merges: readonly MergedRange[];
  private readonly rows: CellValue[][];

  constructor(init: CellGridInit) {
    this.sheetName = init.sheetName;
    this.merges = Object.freeze(keepFirstOfOverlaps(init.merges, init.onOverlap));

    const rows: CellValue[][] = init.rows.map((row) => Array.from(row ?? [], (value) => (value === undefined || value === '' ? null : value)));
    for (const merge of this.merges) {
      for (let row = merge.top; row <= merge.bottom; row++) {
        const cells = rows[row - 1];
        if (cells === undefined) continue;
        for (let column = merge.left; column <= merge.right; column++) {
          if ((row !== merge.top || column !== merge.left) && column <= cells.length) {
            cells[column - 1] = null;
          }
        }
      }
    }

    let lastRow = 0;
    let lastColumn = 0;
    rows.forEach((cells, index) => {
      const lastInRow = cells.findLastIndex((value) => value !== null) + 1;
      if (lastInRow > 0) {
        lastRow = index + 1;
        lastColumn = Math.max(lastColumn, lastInRow);
      }
    });
    this.lastRow = lastRow;
    this.lastColumn = lastColumn;
    this.rows = rows.slice(0, lastRow).map((cells) => cells.slice(0, lastColumn));
  }

  value(row: number, column: number): CellValue {
    if (!Number.isInteger(row) || !Number.isInteger(column) || row < 1 || column < 1) {
      return null;
    }
    return this.rows[row - 1]?.[column - 1] ?? null;
  }

  /** 所屬合併範圍的左上角；不在合併範圍內就是自己。 */
  topLeft(row: number, column: number): { row: number; column: number } {
    const merge = this.mergeAt(row, column);
    return merge === null ? { row, column } : { row: merge.top, column: merge.left };
  }

  mergeAt(row: number, column: number): MergedRange | null {
    return this.merges.find((merge) => row >= merge.top && row <= merge.bottom && column >= merge.left && column <= merge.right) ?? null;
  }
}

function keepFirstOfOverlaps(merges: readonly MergedRange[], onOverlap: CellGridInit['onOverlap']): MergedRange[] {
  const kept: MergedRange[] = [];
  for (const merge of merges) {
    const conflict = kept.find((other) => overlaps(other, merge));
    if (conflict === undefined) {
      kept.push({ ...merge });
    } else {
      onOverlap?.(conflict, merge);
    }
  }
  return kept;
}

function overlaps(a: MergedRange, b: MergedRange): boolean {
  return a.top <= b.bottom && b.top <= a.bottom && a.left <= b.right && b.left <= a.right;
}
