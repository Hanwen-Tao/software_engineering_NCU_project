import { type HeaderLayout, columnToLetters } from '@buzzer/shared';

/** 題目摘要：連續空白（含換行）合併成一個空格，超過 `maxChars` 字時截斷並加上「…」。以字元計算，不會切壞中文或表情符號。 */
export function summarize(text: string, maxChars = 50): string {
  const chars = Array.from(text.replace(/\s+/gu, ' ').trim());
  return chars.length > maxChars ? `${chars.slice(0, maxChars).join('')}…` : chars.join('');
}

/** 欄範圍，例如 `G`、`G～H`。 */
export function formatColumns(start: number, end: number): string {
  return start === end ? columnToLetters(start) : `${columnToLetters(start)}～${columnToLetters(end)}`;
}

/** 表頭位置：「第 4 列：題號 B 欄、題目 C 欄、作答 G～H 欄」；標記模式的作答格由標記決定，作答欄只用來找標籤。 */
export function describeLayout(layout: HeaderLayout): string {
  const question = layout.questionColumn === null ? '題目欄沒有找到' : `題目 ${columnToLetters(layout.questionColumn)} 欄`;
  const answer = formatColumns(layout.answerColumn, layout.answerColumnEnd);
  const tail = layout.mode === 'marker' ? `作答 ${answer} 欄（作答格改由 {{答}} 標記決定）` : `作答 ${answer} 欄`;
  return `第 ${layout.headerRow} 列：題號 ${columnToLetters(layout.numberColumn)} 欄、${question}、${tail}`;
}
