import { type CellValue, type Question, type RelocationDifference, parseA1 } from '@buzzer/shared';
import { CellGrid } from '../guided-notes/cell-grid';
import { type ParseOptions, parseGuidedNotes } from '../guided-notes/parser';
import type { SheetSnapshot, WorkbookSnapshot } from '../guided-notes/source';
import { EXPORT_MESSAGES } from './messages';

/** 定位比對需要的題目集資訊：活動保存的題目集副本。 */
export interface RelocationTarget {
  sheetName: string;
  sheetId: number;
  questions: readonly Question[];
}

export type RelocationResult = { ok: true; sheet: SheetSnapshot } | { ok: false; differences: RelocationDifference[] };

/** 複製網格並把指定的格子換成給定的值（覆蓋層，research R-04 第 2 步）；合併範圍不變。 */
export function overlayGrid(grid: CellGrid, values: Readonly<Record<string, CellValue>>): CellGrid {
  const rows: CellValue[][] = [];
  for (let row = 1; row <= grid.lastRow; row++) {
    const cells: CellValue[] = [];
    for (let column = 1; column <= grid.lastColumn; column++) cells.push(grid.value(row, column));
    rows.push(cells);
  }
  for (const [a1, value] of Object.entries(values)) {
    const { row, column } = parseA1(a1);
    while (rows.length < row) rows.push([]);
    const cells = rows[row - 1]!;
    while (cells.length < column) cells.push(null);
    cells[column - 1] = value;
  }
  return new CellGrid({ sheetName: grid.sheetName, rows, merges: grid.merges });
}

/**
 * 匯出與還原前的定位比對（Q11、FR-005、research R-04，純函式）：
 *
 * 1. 以 gid 找到匯入時的工作表；找不到或名稱改了都算不一致。
 * 2. 覆蓋層：系統寫過的格子換回第一次匯出前的原值，所以已寫入的答案、已取代的 `{{答}}` 不會讓解析結果改變（FR-013）。
 * 3. 用 001 的解析器與同一組設定重新解析，逐題比對題號清單、題號格、題型、小題數、每個小題的標籤、標籤格與作答格。
 *
 * 只比對位置，不比對作答格的內容。一致時回傳實際的工作表（不是覆蓋層），寫回計畫以它的內容當作「目前內容」。
 */
export function relocate(target: RelocationTarget, workbook: WorkbookSnapshot, originals: Readonly<Record<string, CellValue>>, parseOptions: Partial<ParseOptions>): RelocationResult {
  const sheet = workbook.sheets.find((candidate) => candidate.sheetId === target.sheetId);
  if (sheet === undefined) return mismatch([{ questionNumber: null, cell: null, message: EXPORT_MESSAGES.sheetMissing(target.sheetName) }]);
  if (sheet.name !== target.sheetName) return mismatch([{ questionNumber: null, cell: null, message: EXPORT_MESSAGES.sheetRenamed(target.sheetName, sheet.name) }]);

  const parsed = parseGuidedNotes(overlayGrid(sheet.grid, originals), parseOptions);
  if (!parsed.ok) {
    return mismatch(parsed.errors.map((error) => ({ questionNumber: null, cell: error.cells[0]?.a1 ?? null, message: EXPORT_MESSAGES.parseFailed(error.message) })));
  }

  const differences: RelocationDifference[] = [];
  const now = new Map(parsed.questions.map((question) => [question.number, question]));
  const imported = new Set(target.questions.map((question) => question.number));
  for (const before of target.questions) {
    const after = now.get(before.number);
    const n = before.number;
    if (after === undefined) {
      differences.push({ questionNumber: n, cell: before.numberCell.a1, message: EXPORT_MESSAGES.questionMissing(n, before.numberCell.a1) });
      continue;
    }
    if (after.numberCell.a1 !== before.numberCell.a1) {
      differences.push({ questionNumber: n, cell: before.numberCell.a1, message: EXPORT_MESSAGES.numberCellMoved(n, before.numberCell.a1, after.numberCell.a1) });
    }
    if (after.type !== before.type || after.subQuestions.length !== before.subQuestions.length) {
      differences.push({ questionNumber: n, cell: before.numberCell.a1, message: EXPORT_MESSAGES.shapeChanged(n, before.subQuestions.length, after.subQuestions.length) });
      continue;
    }
    before.subQuestions.forEach((sub, index) => {
      const other = after.subQuestions[index]!;
      const name = EXPORT_MESSAGES.subQuestionName(n, sub.label, sub.order, before.subQuestions.length);
      if (other.label !== sub.label) {
        differences.push({ questionNumber: n, cell: sub.labelCell?.a1 ?? sub.answerCell.a1, message: EXPORT_MESSAGES.labelChanged(name, sub.label, other.label) });
      }
      if ((other.labelCell?.a1 ?? null) !== (sub.labelCell?.a1 ?? null)) {
        differences.push({ questionNumber: n, cell: sub.labelCell?.a1 ?? null, message: EXPORT_MESSAGES.labelCellMoved(name, sub.labelCell?.a1 ?? null, other.labelCell?.a1 ?? null) });
      }
      if (other.answerCell.a1 !== sub.answerCell.a1) {
        differences.push({ questionNumber: n, cell: sub.answerCell.a1, message: EXPORT_MESSAGES.answerCellMoved(name, sub.answerCell.a1, other.answerCell.a1) });
      }
    });
  }
  for (const after of parsed.questions) {
    if (!imported.has(after.number)) differences.push({ questionNumber: after.number, cell: after.numberCell.a1, message: EXPORT_MESSAGES.questionAdded(after.number, after.numberCell.a1) });
  }
  return differences.length === 0 ? { ok: true, sheet } : mismatch(differences);
}

function mismatch(differences: RelocationDifference[]): RelocationResult {
  return { ok: false, differences };
}
