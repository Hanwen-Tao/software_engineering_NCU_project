import { type CellRef, type CellValue, type HeaderLayout, type ParseWarning, type SubQuestion, cellRef } from '@buzzer/shared';
import type { CellGrid } from '../cell-grid';
import { parseWarning } from './issues';
import { PARSER_MESSAGES } from './messages';
import { normalizeQuestionNumber } from './question-number';
import { extractLabel } from './text';

/** 掃描得到的題目；題型由 `index.ts` 依小題數決定。 */
export interface ScannedQuestion {
  number: number;
  rawNumber: CellValue;
  numberCell: CellRef;
  description: string;
  subQuestions: SubQuestion[];
}

export interface ScanResult {
  questions: ScannedQuestion[];
  /** `ORPHAN_ROW`、`UNRECOGNIZED_NUMBER`，依出現順序。 */
  warnings: ParseWarning[];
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

/**
 * 表頭模式的逐列掃描（Q3、Q5、Q7、FR-009、FR-011、FR-013、FR-019、research R-10 第 3 步）。
 * 從表頭下一列掃到最後一列有內容的列；每列先找出題號格、作答欄格子所屬合併範圍的左上角：
 *
 * - 題號格的左上角在這一列且有值：可辨識就開始新的一題（這一列的作答格是第一個小題），
 *   不能辨識就進入「略過」狀態，直到下一個可辨識的題號。
 * - 否則，「題號格屬於上面開始的合併範圍」「題目格有內容」「作答欄有內容」任一成立，而且作答欄格子的
 *   左上角在這一列、還沒用過，就是上一題的下一個小題。作答格屬於上面開始的合併範圍時是同一個作答格（兩列高的單題）。
 * - 其餘列略過；第一題之前有內容的列記為 `ORPHAN_ROW`。
 */
export function scanQuestions(grid: CellGrid, layout: HeaderLayout): ScanResult {
  const sheet = grid.sheetName;
  const { numberColumn, questionColumn, answerColumn, answerColumnEnd } = layout;
  const used = new Set<string>();
  const questions: ScannedQuestion[] = [];
  const warnings: ParseWarning[] = [];
  const orphanRows: { row: number; cell: CellRef }[] = [];
  let current: ScannedQuestion | null = null;
  let skipping: SkipState | null = null;

  const key = (position: Position) => `${position.row}:${position.column}`;
  const ref = (position: Position) => cellRef(sheet, position.row, position.column);
  const valueAt = (position: Position) => grid.value(position.row, position.column);
  const questionText = (row: number): string | null => {
    if (questionColumn === null) return null;
    const value = grid.value(row, questionColumn);
    const text = value === null ? '' : String(value).trim();
    return text === '' ? null : text;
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

  /** 依 Q7 找這一列的作答格：作答欄格子是「（n）」標籤時，改取標籤格右邊、作答範圍內的格子。 */
  const addSubQuestion = (question: ScannedQuestion, row: number) => {
    const answerTopLeft = grid.topLeft(row, answerColumn);
    if (used.has(key(answerTopLeft))) return;
    used.add(key(answerTopLeft));

    const topLeftValue = valueAt(answerTopLeft);
    const label = typeof topLeftValue === 'string' ? extractLabel(topLeftValue) : null;
    let answerCell: Position = answerTopLeft;
    if (label !== null) {
      const labelMerge = grid.mergeAt(answerTopLeft.row, answerTopLeft.column);
      const candidates: Position[] = [];
      for (let column = (labelMerge?.right ?? answerTopLeft.column) + 1; column <= answerColumnEnd; column++) {
        const topLeft = grid.topLeft(row, column);
        // 只取左上角在這一列的格子，每個合併範圍只算一次；用過的作答格不再使用。
        if (topLeft.row !== row || topLeft.column !== column || used.has(key(topLeft))) continue;
        candidates.push(topLeft);
      }
      // 第一個空白格；都有內容時取第一個（由檢查產生 ANSWER_HAS_CONTENT）；沒有格子時作答格就是標籤格。
      const chosen = candidates.find((candidate) => valueAt(candidate) === null) ?? candidates[0];
      if (chosen !== undefined) {
        answerCell = chosen;
        used.add(key(chosen));
      }
    }

    question.subQuestions.push({
      order: question.subQuestions.length + 1,
      label: label?.label ?? null,
      labelNumber: label?.number ?? null,
      labelCell: label === null ? null : ref(answerTopLeft),
      answerCell: ref(answerCell),
      originalValue: valueAt(answerCell),
      description: questionText(row),
    });
  };

  for (let row = layout.headerRow + 1; row <= grid.lastRow; row++) {
    const numberTopLeft = grid.topLeft(row, numberColumn);
    const numberValue = numberTopLeft.row === row ? valueAt(numberTopLeft) : null;

    if (numberValue !== null) {
      closeSkipping();
      const number = normalizeQuestionNumber(numberValue);
      if (number === null) {
        current = null;
        skipping = { numberCell: ref(numberTopLeft), raw: numberValue, skipped: [] };
        continue;
      }
      current = { number, rawNumber: numberValue, numberCell: ref(numberTopLeft), description: questionText(row) ?? '', subQuestions: [] };
      questions.push(current);
      addSubQuestion(current, row);
      continue;
    }

    const answerTopLeft = grid.topLeft(row, answerColumn);
    const continuesQuestion =
      (numberTopLeft.row < row || questionText(row) !== null || grid.value(row, answerColumn) !== null) &&
      answerTopLeft.row === row &&
      !used.has(key(answerTopLeft));

    if (current !== null) {
      if (continuesQuestion) addSubQuestion(current, row);
    } else if (skipping !== null) {
      if (continuesQuestion) skipping.skipped.push(questionText(row) !== null && questionColumn !== null ? ref({ row, column: questionColumn }) : ref(answerTopLeft));
    } else {
      const cell = firstCellWithContent(grid, row);
      if (cell !== null) orphanRows.push({ row, cell: ref(cell) });
    }
  }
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

  // 新題目那一列的作答格已被上一題使用時（兩題共用一個合併的作答格），這一題沒有小題，不列入題目。
  return { questions: questions.filter((question) => question.subQuestions.length > 0), warnings };
}

function firstCellWithContent(grid: CellGrid, row: number): Position | null {
  for (let column = 1; column <= grid.lastColumn; column++) {
    if (grid.value(row, column) !== null) return { row, column };
  }
  return null;
}
