import { type CellRef, type HeaderLayout, type ParseError, type ParseStats, type ParseWarning, type Question, cellRef, columnToLetters } from '@buzzer/shared';
import { parseError, parseWarning } from './issues';
import { PARSER_MESSAGES } from './messages';
import { extractLabel, normalizeForMatch } from './text';

export interface CheckResult {
  errors: ParseError[];
  warnings: ParseWarning[];
  stats: ParseStats;
}

/** 警告中顯示的作答格內容最多幾個字。 */
const CONTENT_PREVIEW_LENGTH = 20;

/**
 * 掃描後的檢查（Q9、Q10、FR-017、FR-018、research R-10 第 4 步）：
 * 0 題與題號重複是錯誤；題號不連續、題目敘述為空、作答格已有內容是警告。
 */
export function checkQuestions(questions: readonly Question[], layout: HeaderLayout, sheetName: string): CheckResult {
  const errors: ParseError[] = [];
  const warnings: ParseWarning[] = [];

  if (questions.length === 0) {
    errors.push(parseError('NO_QUESTIONS', PARSER_MESSAGES.noQuestions(layout.headerRow, columnToLetters(layout.numberColumn))));
  }

  // 題號重複：每個重複的題號一則錯誤，依第一次出現的順序，列出所有題號格。
  const cellsByNumber = new Map<number, CellRef[]>();
  for (const question of questions) {
    cellsByNumber.set(question.number, [...(cellsByNumber.get(question.number) ?? []), question.numberCell]);
  }
  for (const [number, cells] of cellsByNumber) {
    if (cells.length > 1) {
      errors.push(parseError('DUPLICATE_NUMBER', PARSER_MESSAGES.duplicateNumber(number, cells), cells));
    }
  }

  // 題號不連續：只看最小到最大題號之間缺少的號碼，不看排列順序。
  const numbers = [...cellsByNumber.keys()].sort((a, b) => a - b);
  const missing: number[] = [];
  for (let index = 1; index < numbers.length; index++) {
    for (let number = (numbers[index - 1] ?? 0) + 1; number < (numbers[index] ?? 0); number++) missing.push(number);
  }
  if (missing.length > 0) {
    warnings.push(parseWarning('NUMBER_GAP', PARSER_MESSAGES.numberGap(missing)));
  }

  for (const question of questions) {
    if (layout.questionColumn !== null && question.description === '') {
      const cell = cellRef(sheetName, question.numberCell.row, layout.questionColumn);
      warnings.push(parseWarning('EMPTY_DESCRIPTION', PARSER_MESSAGES.emptyDescription(question.number, cell), [cell]));
    }
    for (const sub of question.subQuestions) {
      const content = existingContent(sub.originalValue, sub.labelCell !== null && sameCell(sub.labelCell, sub.answerCell));
      if (content !== null) {
        const order = question.subQuestions.length > 1 ? sub.order : null;
        warnings.push(parseWarning('ANSWER_HAS_CONTENT', PARSER_MESSAGES.answerHasContent(question.number, order, sub.answerCell, content), [sub.answerCell]));
      }
    }
  }

  const singleCount = questions.filter((question) => question.type === 'single').length;
  const stats: ParseStats = {
    questionCount: questions.length,
    singleCount,
    groupCount: questions.length - singleCount,
    answerCellCount: questions.reduce((sum, question) => sum + question.subQuestions.length, 0),
  };
  return { errors, warnings, stats };
}

/** 作答格原本的內容；作答格就是標籤格時只看標籤以外的內容（FR-018）。沒有內容時回傳 `null`。 */
function existingContent(value: Question['subQuestions'][number]['originalValue'], answerIsLabel: boolean): string | null {
  if (value === null) return null;
  let text = String(value);
  if (answerIsLabel && typeof value === 'string') {
    text = extractLabel(value)?.rest ?? value;
  }
  if (normalizeForMatch(text) === '') return null;
  const trimmed = text.trim();
  const chars = Array.from(trimmed);
  return chars.length > CONTENT_PREVIEW_LENGTH ? `${chars.slice(0, CONTENT_PREVIEW_LENGTH).join('')}…` : trimmed;
}

function sameCell(a: CellRef, b: CellRef): boolean {
  return a.sheet === b.sheet && a.row === b.row && a.column === b.column;
}
