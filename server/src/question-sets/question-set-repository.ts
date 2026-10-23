import type { QuestionSet, QuestionSetSummary } from '@buzzer/shared';

/**
 * 題目集的保存方式（data-model.md 的 QuestionSet）。002 選用題目集、004 匯出時透過這個介面讀取。
 * 題目集建立後內容不再改變（FR-020）。
 */
export interface QuestionSetRepository {
  /** 保存題目集；.xlsx 來源同時保存原始檔（`source.storedFile`，FR-022）。 */
  save(set: QuestionSet, sourceFile?: Buffer): Promise<void>;
  /** 依匯入時間由新到舊（FR-023）。 */
  list(): Promise<QuestionSetSummary[]>;
  get(id: string): Promise<QuestionSet | null>;
  getSourceFile(id: string): Promise<Buffer | null>;
}

export function toQuestionSetSummary(set: QuestionSet): QuestionSetSummary {
  return {
    id: set.id,
    name: set.name,
    importedAt: set.importedAt,
    sourceKind: set.source.kind,
    sourceTitle: set.source.kind === 'google' ? set.source.spreadsheetTitle : set.source.fileName,
    sheetName: set.source.sheetName,
    questionCount: set.stats.questionCount,
    groupCount: set.stats.groupCount,
  };
}
