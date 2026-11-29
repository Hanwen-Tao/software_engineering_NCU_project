import type { CellRef, CellValue } from '@buzzer/shared';

/**
 * 解析訊息給老師看的文字（plan「全專案共用約定」第 6 點、憲章原則八）：
 * 每則都說明發生什麼事，以及下一步可以怎麼做。文字集中在這個檔案。
 */

const list = (items: readonly string[]) => items.join('、');
const cells = (refs: readonly CellRef[]) => list(refs.map((ref) => ref.a1));
const quote = (value: CellValue) => `「${String(value)}」`;
const keywordList = (keywords: readonly string[]) => list(keywords.map((keyword) => `「${keyword}」`));

/** 1、2、3、5、7、8、9 → 「1～3、5、7～9」；連續三個以上才寫成範圍。 */
export function formatNumberList(numbers: readonly number[]): string {
  const parts: string[] = [];
  let start = 0;
  while (start < numbers.length) {
    let end = start;
    while (end + 1 < numbers.length && numbers[end + 1] === (numbers[end] ?? 0) + 1) end++;
    const first = numbers[start];
    const last = numbers[end];
    if (end - start >= 2) {
      parts.push(`${first}～${last}`);
    } else {
      parts.push(...numbers.slice(start, end + 1).map(String));
    }
    start = end + 1;
  }
  return list(parts);
}

export const PARSER_MESSAGES = {
  headerNotFound: (scanRows: number, numberKeywords: readonly string[], answerKeywords: readonly string[]) =>
    `在前 ${scanRows} 列找不到表頭（需要同一列中有包含${keywordList(numberKeywords)}的格子，以及另一個包含${keywordList(answerKeywords)}的格子）。請在學習單加上表頭列，或改選其他工作表。`,

  noQuestions: (headerRow: number, numberColumn: string) =>
    `找到表頭（第 ${headerRow} 列），但下面沒有任何可辨識的題號。請在題號欄（${numberColumn} 欄）填上題號，例如 1、2、3，再重新讀取。`,

  noMarkedQuestions: (headerRow: number, numberColumn: string) =>
    `找到表頭（第 ${headerRow} 列）與 {{答}} 標記，但沒有任何題目有標記。標記要放在題號（${numberColumn} 欄）所在的列或它下面的列；也可以刪除所有標記，改用表頭的作答欄。`,

  duplicateNumber: (number: number, refs: readonly CellRef[]) =>
    `題號重複：第 ${number} 題出現在 ${cells(refs)}。請修改學習單的題號後重新讀取。`,

  numberGap: (missing: readonly number[]) =>
    `題號不連續，缺少第 ${formatNumberList(missing)} 題。如果是刻意跳號可以直接建立；否則請檢查學習單的題號。`,

  answerHasContent: (number: number, order: number | null, ref: CellRef, content: string) =>
    `第 ${number} 題${order === null ? '' : `第 ${order} 小題`}的作答格 ${ref.a1} 已經有內容「${content}」。之後匯出答案會寫入這一格；如果這格不是作答格，請修改學習單或改用 {{答}} 標記。`,

  emptyDescription: (number: number, ref: CellRef) =>
    `第 ${number} 題沒有題目敘述（${ref.a1} 是空的），學生畫面只會顯示題號。需要時請在學習單補上題目。`,

  noQuestionColumn: (questionKeywords: readonly string[]) =>
    `表頭沒有包含${keywordList(questionKeywords)}的題目欄，所有題目敘述都會是空的。仍可建立題目集；需要顯示題目時，請在表頭加上題目欄。`,

  unrecognizedNumber: (ref: CellRef, raw: CellValue, skipped: readonly CellRef[]) =>
    `題號欄的 ${ref.a1}${quote(raw)}不是可辨識的題號，這一列${skipped.length > 0 ? `與下面屬於它的 ${cells(skipped)}` : ''}已略過，其他題目照常匯入。題號請寫成 1、1.、Q1 或「第1題」。`,

  orphanRows: (rows: readonly number[]) =>
    `表頭和第一題之間的第 ${formatNumberList(rows)} 列不屬於任何題目，已略過。如果其中有題目，請在題號欄補上題號。`,

  orphanMarker: (ref: CellRef) =>
    `${ref.a1} 的作答標記在第一題之前，不屬於任何題目，已略過。請把標記移到題目所在的列。`,

  questionWithoutMarker: (number: number, ref: CellRef) =>
    `第 ${number} 題（${ref.a1}）沒有任何作答標記，這一題不會匯入。請在這一題的作答格加上 {{答}}。`,
};
