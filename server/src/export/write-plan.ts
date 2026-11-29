import type { CellValue } from '@buzzer/shared';
import { NO_SUBMISSION_TEXT } from '@buzzer/shared';
import type { CellGrid } from '../guided-notes/cell-grid';
import type { QuestionResult } from '../results/activity-results';

/** 寫回計畫的一格（data-model「WritePlan」）。 */
export interface WritePlanCell {
  a1: string;
  row: number;
  column: number;
  questionNumber: number;
  subQuestionOrder: number;
  label: string | null;
  /** 重新讀取時的內容。 */
  current: CellValue;
  /** 即將寫入的文字。 */
  next: string;
  /** 目前不是空白且與即將寫入的內容不同（FR-006）。 */
  overwrites: boolean;
}

export interface WritePlan {
  sheetName: string;
  cells: WritePlanCell[];
  /** 沒有成功組、不寫入的題目與原因（Q13）。 */
  skipped: { questionNumber: number; reason: string }[];
}

export interface WritePlanInput {
  results: readonly QuestionResult[];
  /** 重新讀取的工作表（實際內容，不是覆蓋層）。 */
  grid: CellGrid;
  /** 匯出備份中第一次匯出前的原值；沒有備份時為空物件。 */
  originals: Readonly<Record<string, CellValue>>;
  /** 作答標記（Q8），與匯入時的解析設定相同。 */
  marker: string;
}

/** 儲存格內容的顯示文字：空白為 `null`，數字與布林轉成文字。 */
export function cellText(value: CellValue): string | null {
  return value === null ? null : String(value);
}

/**
 * 產生寫回計畫（research R-05，純函式）。寫入位置只來自活動保存的題目集作答格（憲章原則四）；
 * 有成功組的題目，第 i 個小題寫入成功組的第 i 個答案，寫入的文字依序判斷：
 *
 * 1. 基準值（備份中有原值時用原值，否則用目前內容）是含有標記的文字 → 以答案取代第一個標記、保留前後文字（Q8）；
 * 2. 標籤格與作答格是同一格 → 「（n）答案」，「（n）」是 001 保存的標籤原文（Q7）；
 * 3. 其他 → 答案本身。
 *
 * 沒有成功組的題目列在 `skipped`（Q13）：沒有任何被接受的提交時為「沒有組別送出」，否則為 005 的原因句子。
 */
export function buildWritePlan(input: WritePlanInput): WritePlan {
  const { results, grid, originals, marker } = input;
  const cells: WritePlanCell[] = [];
  const skipped: WritePlan['skipped'] = [];
  for (const result of results) {
    const { question, winner } = result;
    if (winner === null) {
      skipped.push({ questionNumber: question.number, reason: result.entries.length === 0 ? NO_SUBMISSION_TEXT : (result.noWinnerNote ?? NO_SUBMISSION_TEXT) });
      continue;
    }
    question.subQuestions.forEach((sub, index) => {
      const answer = winner.answers[index] ?? '';
      const { a1, row, column } = sub.answerCell;
      const current = grid.value(row, column);
      const base = Object.hasOwn(originals, a1) ? (originals[a1] ?? null) : current;
      let next: string;
      if (typeof base === 'string' && base.includes(marker)) {
        // 以函式取代，答案中的「$&」等字元不會被當成取代樣式。
        next = base.replace(marker, () => answer);
      } else if (sub.labelCell !== null && sub.labelCell.a1 === a1) {
        next = `${sub.label ?? ''}${answer}`;
      } else {
        next = answer;
      }
      const currentText = cellText(current);
      cells.push({
        a1,
        row,
        column,
        questionNumber: question.number,
        subQuestionOrder: sub.order,
        label: sub.label,
        current,
        next,
        overwrites: currentText !== null && currentText !== next,
      });
    });
  }
  return { sheetName: grid.sheetName, cells, skipped };
}
