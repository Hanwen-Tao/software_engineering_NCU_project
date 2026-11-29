/** 解析設定（data-model.md 的 ParseOptions）。關鍵字由 `config.ts` 的 `GN_*_KEYWORDS` 覆寫（FR-007）。 */
export interface ParseOptions {
  numberKeywords: readonly string[];
  questionKeywords: readonly string[];
  answerKeywords: readonly string[];
  /** 找表頭的列數，Q1 固定為 20，只在測試中調整。 */
  headerScanRows: number;
  /** 顯式作答標記（Q8）。 */
  marker: string;
}

export const DEFAULT_PARSE_OPTIONS: Readonly<ParseOptions> = Object.freeze({
  numberKeywords: ['題號'],
  questionKeywords: ['題目'],
  answerKeywords: ['作答'],
  headerScanRows: 20,
  marker: '{{答}}',
});

/** 以預設值補齊部分設定；關鍵字清單是空的時候也使用預設值，避免任何格子都符合。 */
export function resolveParseOptions(options: Partial<ParseOptions> = {}): ParseOptions {
  const keywords = (value: readonly string[] | undefined, fallback: readonly string[]) =>
    value !== undefined && value.some((keyword) => keyword.trim() !== '') ? value : fallback;
  return {
    numberKeywords: keywords(options.numberKeywords, DEFAULT_PARSE_OPTIONS.numberKeywords),
    questionKeywords: keywords(options.questionKeywords, DEFAULT_PARSE_OPTIONS.questionKeywords),
    answerKeywords: keywords(options.answerKeywords, DEFAULT_PARSE_OPTIONS.answerKeywords),
    headerScanRows: options.headerScanRows ?? DEFAULT_PARSE_OPTIONS.headerScanRows,
    marker: options.marker ?? DEFAULT_PARSE_OPTIONS.marker,
  };
}
