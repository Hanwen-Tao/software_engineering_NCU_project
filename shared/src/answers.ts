/**
 * 答案正規化、字數與檢查（003 research R-07、D3、D11 的「答案正規化」擴充點）。
 * 畫面的即時提示與伺服器的判斷使用同一份規則；方案三的相似答案歸類只要替換或延伸這個模組。
 */

/** 每個答案（題組為每個小題）的字數上限（D3）。 */
export const ANSWER_MAX_LENGTH = 200;

/**
 * 只去掉前後的空白字元（含全形空白、換行、Tab、不換行空白與 BOM），中間的內容與全形半形都不變（FR-023）。
 * 零寬空白不是空白字元，不會被去掉。
 */
export function normalizeAnswer(raw: string): string {
  return raw.trim();
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** 字數：一個看得到的字（字素）算 1 個字，全形與半形都算 1（D3）。 */
export function countAnswerCharacters(text: string): number {
  let count = 0;
  for (const _ of graphemes.segment(text)) count += 1;
  return count;
}

/** 小題在畫面與訊息中的名稱：有標籤時用標籤（例如「（1）」），沒有時用「第 n 小題」（research R-10）。 */
export function subQuestionDisplayLabel(label: string | null, index: number): string {
  return label ?? `第 ${index + 1} 小題`;
}

export type AnswerProblem =
  | { kind: 'count-mismatch'; expected: number; actual: number }
  | { kind: 'empty'; index: number; label: string | null }
  | { kind: 'too-long'; index: number; label: string | null; length: number };

export interface AnswerCheck {
  /** 每個答案正規化後的值，依送出的順序。 */
  normalized: string[];
  /** 數量不符時只有這一項；否則依小題順序先列出全部空白、再列出全部超過字數的小題。 */
  problems: AnswerProblem[];
}

/** 依小題標籤（單題為 `[null]`）檢查送出的原始答案；字數以正規化後的答案計算。 */
export function checkAnswers(subQuestionLabels: readonly (string | null)[], rawAnswers: readonly string[]): AnswerCheck {
  const normalized = rawAnswers.map(normalizeAnswer);
  if (rawAnswers.length !== subQuestionLabels.length) {
    return { normalized, problems: [{ kind: 'count-mismatch', expected: subQuestionLabels.length, actual: rawAnswers.length }] };
  }
  const empty: AnswerProblem[] = [];
  const tooLong: AnswerProblem[] = [];
  normalized.forEach((answer, index) => {
    const label = subQuestionLabels[index] ?? null;
    if (answer === '') {
      empty.push({ kind: 'empty', index, label });
      return;
    }
    const length = countAnswerCharacters(answer);
    if (length > ANSWER_MAX_LENGTH) tooLong.push({ kind: 'too-long', index, label, length });
  });
  return { normalized, problems: [...empty, ...tooLong] };
}
