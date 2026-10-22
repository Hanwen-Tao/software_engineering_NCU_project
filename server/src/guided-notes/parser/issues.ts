import type { CellRef, IssueCode, ParseError, ParseWarning } from '@buzzer/shared';

/** 建立解析錯誤：會讓解析失敗、不能建立題目集（FR-017）。 */
export function parseError(code: IssueCode, message: string, cells: CellRef[] = []): ParseError {
  return { code, severity: 'error', message, cells };
}

/** 建立解析警告：只提示，仍可建立題目集（FR-018）。 */
export function parseWarning(code: IssueCode, message: string, cells: CellRef[] = []): ParseWarning {
  return { code, severity: 'warning', message, cells };
}
