/**
 * 比對用的文字處理（research R-11）。只用來判斷，保存時一律保留原本的寫法。
 */

/** NFKC 正規化（全形轉半形，例如 `１` → `1`、`（` → `(`），再去除所有空白（含全形空白）。 */
export function normalizeForMatch(text: string): string {
  return text.normalize('NFKC').replace(/\s+/gu, '');
}

export interface ExtractedLabel {
  /** 原本的寫法，例如 `（1）`、`( 2 )`。 */
  label: string;
  number: number;
  /** 標籤後面的原文（未修剪），用來判斷作答格是否已有內容。 */
  rest: string;
}

/**
 * 文字以「（n）」開頭時取出標籤（Q7、FR-013）：全形或半形括號、括號內可有空白、n 可為全形數字。
 * 判斷依正規化後的文字，回傳原文中對應的那一段。
 */
export function extractLabel(text: string): ExtractedLabel | null {
  const chars = Array.from(text);
  let prefix = '';
  for (let index = 0; index < chars.length; index++) {
    prefix += chars[index];
    const normalized = normalizeForMatch(prefix);
    const match = /^\((\d+)\)$/.exec(normalized);
    if (match !== null) {
      return { label: prefix.trim(), number: Number(match[1]), rest: chars.slice(index + 1).join('') };
    }
    // 還可能成為標籤的開頭：空字串、「(」或「(」加數字。其他情況提早結束。
    if (!/^(\(\d*)?$/.test(normalized)) {
      return null;
    }
  }
  return null;
}

/** 文字是否含作答標記（Q8），比對前同樣正規化。 */
export function containsMarker(text: string, marker: string): boolean {
  const target = normalizeForMatch(marker);
  return target !== '' && normalizeForMatch(text).includes(target);
}
