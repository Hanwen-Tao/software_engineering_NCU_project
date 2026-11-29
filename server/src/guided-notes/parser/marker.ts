import { type CellRef, type CellValue, type HeaderLayout, type ParseWarning, type SubQuestion, cellRef } from '@buzzer/shared';
import type { CellGrid } from '../cell-grid';
import { parseWarning } from './issues';
import { PARSER_MESSAGES } from './messages';
import { normalizeQuestionNumber } from './question-number';
import type { ScanResult, ScannedQuestion } from './scan';
import { containsMarker, extractLabel } from './text';

export interface MarkerScanResult extends ScanResult {
  /** 有題號但沒有任何標記、因此沒有匯入的題號；題號不連續的檢查仍要把它們算進去。 */
  numbersWithoutMarker: number[];
}

interface Position {
  row: number;
  column: number;
}

interface SkipState {
  numberCell: CellRef;
  raw: CellValue;
  skipped: CellRef[];
}

/** 表頭以下（不含表頭列）是否有任何格子含作答標記（Q8、FR-014）。 */
export function hasMarker(grid: CellGrid, headerRow: number, marker: string): boolean {
  for (let row = headerRow + 1; row <= grid.lastRow; row++) {
    if (markerCells(grid, row, marker).length > 0) return true;
  }
  return false;
}

/** 這一列含標記的格子，依欄排序。合併範圍內非左上角的格子在 CellGrid 中是 null，所以每個合併範圍只會出現一次（左上角）。 */
function markerCells(grid: CellGrid, row: number, marker: string): Position[] {
  const cells: Position[] = [];
  for (let column = 1; column <= grid.lastColumn; column++) {
    const value = grid.value(row, column);
    if (typeof value === 'string' && containsMarker(value, marker)) cells.push({ row, column });
  }
  return cells;
}

/**
 * 標記模式的逐列掃描（Q8、FR-014、research R-12）。題目仍依表頭的題號欄決定（與表頭模式相同，含 FR-019 的略過），
 * 只有作答格改成含標記的格子：每個標記屬於所在列或上方最近一個有題號的列那一題，同一題內依列、再依欄排序成小題。
 *
 * - 標籤：標記格本身以「（n）」開頭時取自標記格；否則取自同一列作答欄的標籤格（FR-013）；都沒有時沒有標籤。
 * - 第一題之前的標記記為 `ORPHAN_MARKER`，其他有內容的列記為 `ORPHAN_ROW`。
 * - 沒有任何標記的題目不匯入，記為 `QUESTION_WITHOUT_MARKER`。
 */
export function scanMarkerQuestions(grid: CellGrid, layout: HeaderLayout, marker: string): MarkerScanResult {
  const sheet = grid.sheetName;
  const { numberColumn, questionColumn, answerColumn } = layout;
  const questions: ScannedQuestion[] = [];
  const warnings: ParseWarning[] = [];
  const orphanRows: { row: number; cell: CellRef }[] = [];
  const numbersWithoutMarker: number[] = [];
  let current: ScannedQuestion | null = null;
  let skipping: SkipState | null = null;

  const ref = (position: Position) => cellRef(sheet, position.row, position.column);
  const valueAt = (position: Position) => grid.value(position.row, position.column);
  const questionText = (row: number): string | null => {
    if (questionColumn === null) return null;
    const value = grid.value(row, questionColumn);
    const text = value === null ? '' : String(value).trim();
    return text === '' ? null : text;
  };

  const closeQuestion = () => {
    if (current !== null && current.subQuestions.length === 0) {
      numbersWithoutMarker.push(current.number);
      warnings.push(parseWarning('QUESTION_WITHOUT_MARKER', PARSER_MESSAGES.questionWithoutMarker(current.number, current.numberCell), [current.numberCell]));
    }
    current = null;
  };

  const closeSkipping = () => {
    if (skipping === null) return;
    warnings.push(
      parseWarning('UNRECOGNIZED_NUMBER', PARSER_MESSAGES.unrecognizedNumber(skipping.numberCell, skipping.raw, skipping.skipped), [
        skipping.numberCell,
        ...skipping.skipped,
      ]),
    );
    skipping = null;
  };

  const toSubQuestion = (question: ScannedQuestion, cell: Position): SubQuestion => {
    const value = valueAt(cell);
    const ownLabel = typeof value === 'string' ? extractLabel(value) : null;
    let label = ownLabel;
    let labelCell: Position | null = ownLabel === null ? null : cell;
    if (label === null) {
      // 同一列作答欄的標籤格：只看左上角在這一列、而且不是標記格本身的格子。
      const candidate = grid.topLeft(cell.row, answerColumn);
      const candidateValue = valueAt(candidate);
      const sameCell = candidate.row === cell.row && candidate.column === cell.column;
      if (candidate.row === cell.row && !sameCell && typeof candidateValue === 'string') {
        label = extractLabel(candidateValue);
        labelCell = label === null ? null : candidate;
      }
    }
    return {
      order: question.subQuestions.length + 1,
      label: label?.label ?? null,
      labelNumber: label?.number ?? null,
      labelCell: labelCell === null ? null : ref(labelCell),
      answerCell: ref(cell),
      originalValue: value,
      description: questionText(cell.row),
    };
  };

  for (let row = layout.headerRow + 1; row <= grid.lastRow; row++) {
    const numberTopLeft = grid.topLeft(row, numberColumn);
    const numberValue = numberTopLeft.row === row ? valueAt(numberTopLeft) : null;

    if (numberValue !== null) {
      closeQuestion();
      closeSkipping();
      const number = normalizeQuestionNumber(numberValue);
      if (number === null) {
        skipping = { numberCell: ref(numberTopLeft), raw: numberValue, skipped: [] };
      } else {
        current = { number, rawNumber: numberValue, numberCell: ref(numberTopLeft), description: questionText(row) ?? '', subQuestions: [] };
        questions.push(current);
      }
    }

    const markers = markerCells(grid, row, marker);
    if (current !== null) {
      const question: ScannedQuestion = current;
      for (const cell of markers) question.subQuestions.push(toSubQuestion(question, cell));
    } else if (skipping !== null) {
      skipping.skipped.push(...markers.map(ref));
    } else if (markers.length > 0) {
      for (const cell of markers) warnings.push(parseWarning('ORPHAN_MARKER', PARSER_MESSAGES.orphanMarker(ref(cell)), [ref(cell)]));
    } else {
      const cell = firstCellWithContent(grid, row);
      if (cell !== null) orphanRows.push({ row, cell: ref(cell) });
    }
  }
  closeQuestion();
  closeSkipping();

  if (orphanRows.length > 0) {
    warnings.unshift(
      parseWarning(
        'ORPHAN_ROW',
        PARSER_MESSAGES.orphanRows(orphanRows.map((orphan) => orphan.row)),
        orphanRows.map((orphan) => orphan.cell),
      ),
    );
  }

  return { questions: questions.filter((question) => question.subQuestions.length > 0), warnings, numbersWithoutMarker };
}

function firstCellWithContent(grid: CellGrid, row: number): Position | null {
  for (let column = 1; column <= grid.lastColumn; column++) {
    if (grid.value(row, column) !== null) return { row, column };
  }
  return null;
}
