import type { HeaderLayout } from '@buzzer/shared';
import type { CellGrid } from '../cell-grid';
import { type ParseOptions, resolveParseOptions } from './options';
import { normalizeForMatch } from './text';

interface HeaderCell {
  column: number;
  text: string;
}

/**
 * 找表頭（Q1、Q2、FR-007、FR-008、research R-10 第 1 步）：在第 1 列到 `min(headerScanRows, lastRow)` 列中，
 * 找第一個同時有題號與作答關鍵字的列。依題號、作答、題目的順序比對，已被認定為某一欄的格子不再比對
 * 其他關鍵字，所以「請依題號作答」這種單一格不會被當成表頭。合併的表頭格取左上角的欄；
 * 「作答」表頭格的合併範圍就是作答範圍。找不到時回傳 `null`。
 */
export function detectHeader(grid: CellGrid, options: Partial<ParseOptions> = {}): HeaderLayout | null {
  const resolved = resolveParseOptions(options);
  const numberKeywords = normalizeKeywords(resolved.numberKeywords);
  const answerKeywords = normalizeKeywords(resolved.answerKeywords);
  const questionKeywords = normalizeKeywords(resolved.questionKeywords);
  const lastScanRow = Math.min(resolved.headerScanRows, grid.lastRow);

  for (let row = 1; row <= lastScanRow; row++) {
    const cells = headerCells(grid, row);
    const numberCell = findCell(cells, numberKeywords, []);
    if (numberCell === undefined) continue;
    const answerCell = findCell(cells, answerKeywords, [numberCell]);
    if (answerCell === undefined) continue;
    const questionCell = findCell(cells, questionKeywords, [numberCell, answerCell]);

    const answerMerge = grid.mergeAt(row, answerCell.column);
    return {
      mode: 'header',
      headerRow: row,
      numberColumn: numberCell.column,
      questionColumn: questionCell?.column ?? null,
      answerColumn: answerCell.column,
      answerColumnEnd: answerMerge?.right ?? answerCell.column,
    };
  }
  return null;
}

/** 這一列中左上角在這一列、內容是文字的格子（合併範圍只算左上角一次）。 */
function headerCells(grid: CellGrid, row: number): HeaderCell[] {
  const cells: HeaderCell[] = [];
  for (let column = 1; column <= grid.lastColumn; column++) {
    const topLeft = grid.topLeft(row, column);
    if (topLeft.row !== row || topLeft.column !== column) continue;
    const value = grid.value(row, column);
    if (typeof value === 'string') {
      cells.push({ column, text: normalizeForMatch(value) });
    }
  }
  return cells;
}

function findCell(cells: readonly HeaderCell[], keywords: readonly string[], taken: readonly HeaderCell[]): HeaderCell | undefined {
  return cells.find((cell) => !taken.includes(cell) && keywords.some((keyword) => cell.text.includes(keyword)));
}

function normalizeKeywords(keywords: readonly string[]): string[] {
  return keywords.map(normalizeForMatch).filter((keyword) => keyword !== '');
}
