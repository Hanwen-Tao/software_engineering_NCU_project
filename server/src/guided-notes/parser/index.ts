import type { ParseResult, ParseWarning, Question } from '@buzzer/shared';
import type { CellGrid } from '../cell-grid';
import { checkQuestions } from './checks';
import { detectHeader } from './header';
import { parseError, parseWarning } from './issues';
import { PARSER_MESSAGES } from './messages';
import { type ParseOptions, resolveParseOptions } from './options';
import { scanQuestions } from './scan';

export { detectHeader } from './header';
export { normalizeQuestionNumber } from './question-number';
export type { ParseOptions } from './options';

/**
 * Guided Notes 解析器（contracts/parser.md）：純函式，不讀檔、不連網、不讀取時間。
 * 依序執行：找表頭 → 偵測標記（Phase 6 加入）→ 逐列掃描 → 檢查；題型由小題數決定。
 */
export function parseGuidedNotes(grid: CellGrid, options: Partial<ParseOptions> = {}): ParseResult {
  const resolved = resolveParseOptions(options);
  const layout = detectHeader(grid, resolved);
  if (layout === null) {
    const message = PARSER_MESSAGES.headerNotFound(resolved.headerScanRows, resolved.numberKeywords, resolved.answerKeywords);
    return { ok: false, layout: null, errors: [parseError('HEADER_NOT_FOUND', message)], warnings: [] };
  }

  const scan = scanQuestions(grid, layout);
  const questions: Question[] = scan.questions.map((question) => ({
    number: question.number,
    rawNumber: question.rawNumber,
    numberCell: question.numberCell,
    type: question.subQuestions.length === 1 ? 'single' : 'group',
    description: question.description,
    subQuestions: question.subQuestions,
  }));
  const checks = checkQuestions(questions, layout, grid.sheetName);

  const headerWarnings: ParseWarning[] =
    layout.questionColumn === null ? [parseWarning('NO_QUESTION_COLUMN', PARSER_MESSAGES.noQuestionColumn(resolved.questionKeywords))] : [];
  const warnings = [...headerWarnings, ...scan.warnings, ...checks.warnings];

  if (checks.errors.length > 0) {
    return { ok: false, layout, errors: checks.errors, warnings };
  }
  return { ok: true, layout, questions, warnings, stats: checks.stats };
}
