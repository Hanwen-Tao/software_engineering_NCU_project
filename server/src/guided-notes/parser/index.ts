import type { HeaderLayout, ParseResult, ParseWarning, Question } from '@buzzer/shared';
import type { CellGrid } from '../cell-grid';
import { checkQuestions } from './checks';
import { detectHeader } from './header';
import { parseError, parseWarning } from './issues';
import { hasMarker, scanMarkerQuestions } from './marker';
import { PARSER_MESSAGES } from './messages';
import { type ParseOptions, resolveParseOptions } from './options';
import { scanQuestions } from './scan';

export { detectHeader } from './header';
export { normalizeQuestionNumber } from './question-number';
export type { ParseOptions } from './options';

/**
 * Guided Notes 解析器（contracts/parser.md）：純函式，不讀檔、不連網、不讀取時間。
 * 依序執行：找表頭 → 偵測標記 → 逐列掃描 → 檢查；題型由小題數決定。
 * 表頭以下有任何 `{{答}}` 時改用標記模式（research R-12）：題號仍依表頭，只有作答格改由標記決定。
 */
export function parseGuidedNotes(grid: CellGrid, options: Partial<ParseOptions> = {}): ParseResult {
  const resolved = resolveParseOptions(options);
  const header = detectHeader(grid, resolved);
  if (header === null) {
    const message = PARSER_MESSAGES.headerNotFound(resolved.headerScanRows, resolved.numberKeywords, resolved.answerKeywords);
    return { ok: false, layout: null, errors: [parseError('HEADER_NOT_FOUND', message)], warnings: [] };
  }

  const markerMode = hasMarker(grid, header.headerRow, resolved.marker);
  const layout: HeaderLayout = markerMode ? { ...header, mode: 'marker' } : header;
  const scan = markerMode ? scanMarkerQuestions(grid, layout, resolved.marker) : { ...scanQuestions(grid, layout), numbersWithoutMarker: [] };
  const questions: Question[] = scan.questions.map((question) => ({
    number: question.number,
    rawNumber: question.rawNumber,
    numberCell: question.numberCell,
    type: question.subQuestions.length === 1 ? 'single' : 'group',
    description: question.description,
    subQuestions: question.subQuestions,
  }));
  const checks = checkQuestions(questions, layout, grid.sheetName, {
    marker: markerMode ? resolved.marker : null,
    numbersWithoutMarker: scan.numbersWithoutMarker,
  });

  const headerWarnings: ParseWarning[] =
    layout.questionColumn === null ? [parseWarning('NO_QUESTION_COLUMN', PARSER_MESSAGES.noQuestionColumn(resolved.questionKeywords))] : [];
  const warnings = [...headerWarnings, ...scan.warnings, ...checks.warnings];

  if (checks.errors.length > 0) {
    return { ok: false, layout, errors: checks.errors, warnings };
  }
  return { ok: true, layout, questions, warnings, stats: checks.stats };
}
