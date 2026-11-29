import { type Activity, NO_SUBMISSION_TEXT, formatTaipeiIsoSeconds } from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { questionResults } from './activity-results';
import { RESULTS_MESSAGES } from './messages';

/**
 * 結果 CSV（spec US3、FR-014～FR-017、research R-10，純函式）：UTF-8 BOM、CRLF、RFC 4180 引號。
 * 每個被接受的提交依小題各一列；沒有任何提交的題目一列，說明為「沒有組別送出」。
 * 列的順序依題號（回合順序）、小題，再依原始順位（FR-015）。
 */
export function buildResultsCsv(state: ActivityState): string {
  const rows: string[][] = [[...RESULTS_MESSAGES.csvHeader]];
  for (const result of questionResults(state)) {
    const { question } = result;
    if (result.entries.length === 0) {
      rows.push([String(question.number), '', '', '', '', '', '', '', NO_SUBMISSION_TEXT]);
      continue;
    }
    question.subQuestions.forEach((sub, index) => {
      const label = question.subQuestions.length === 1 ? '' : (sub.label ?? `（${sub.order}）`);
      for (const entry of result.entries) {
        rows.push([
          String(question.number),
          guardFormula(label),
          guardFormula(entry.groupName),
          guardFormula(entry.answers[index] ?? ''),
          String(entry.position),
          entry.finalPosition === null ? '' : String(entry.finalPosition),
          entry.success ? RESULTS_MESSAGES.yes : RESULTS_MESSAGES.no,
          formatTaipeiIsoSeconds(new Date(entry.submittedAt)),
          guardFormula(entry.note ?? (result.winner === null ? (result.noWinnerNote ?? '') : '')),
        ]);
      }
    });
  }
  return `﻿${rows.map((row) => row.map(quote).join(',')).join('\r\n')}\r\n`;
}

/** 以「=」「+」「-」「@」開頭的文字前加單引號，Excel 不會當成公式（FR-017，與 OpenSpec 組相同）。 */
export function guardFormula(text: string): string {
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

/** RFC 4180：含逗號、雙引號或換行時加雙引號，內容中的雙引號重複一次。 */
function quote(field: string): string {
  return /[",\r\n]/.test(field) ? `"${field.replaceAll('"', '""')}"` : field;
}

/** 「活動名稱-結果.csv」；Windows 檔名不能用的字元改成「_」。 */
export function resultsCsvFileName(activity: Activity): string {
  const name = activity.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || '活動';
  return `${name}${RESULTS_MESSAGES.fileSuffix}`;
}

/** `Content-Disposition`：ASCII 備用檔名加上 RFC 5987 的 UTF-8 檔名。 */
export function contentDisposition(fileName: string): string {
  return `attachment; filename="results.csv"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}
