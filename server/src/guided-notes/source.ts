import type { CellGrid } from './cell-grid';

/**
 * 學習單來源（contracts/guided-notes-source.md）。Google 試算表與 .xlsx 都實作這個介面，
 * 輸出相同格式的儲存格網格，再交給同一個解析器（FR-004、E4-4）。004 匯出前重新讀表時也使用。
 */
export interface GuidedNotesSource {
  /** 唯讀地讀出整份活頁簿：所有工作表的值與合併範圍。讀不到時拋出 `SourceError`。 */
  readWorkbook(): Promise<WorkbookSnapshot>;
}

export interface WorkbookSnapshot {
  /** 試算表名稱，或上傳檔案的檔名（不含副檔名）。 */
  title: string;
  /** 依原本的順序；隱藏的工作表也列出。 */
  sheets: SheetSnapshot[];
}

export interface SheetSnapshot {
  name: string;
  /** Google 的工作表代碼（gid）；.xlsx 為 `null`。 */
  sheetId: number | null;
  hidden: boolean;
  grid: CellGrid;
}

/** 由匯入服務轉成 API 錯誤代碼（`not-accessible` → `SPREADSHEET_NOT_ACCESSIBLE`，依此類推）。 */
export type SourceErrorKind = 'not-accessible' | 'timeout' | 'unavailable' | 'not-xlsx' | 'unreadable';

export interface SourceErrorOptions {
  cause?: unknown;
  /** `not-xlsx` 且檔頭是舊版 Office 格式（.xls，或加密的活頁簿），畫面提示另存為 .xlsx。 */
  legacyFormat?: boolean;
}

export class SourceError extends Error {
  readonly kind: SourceErrorKind;
  readonly legacyFormat: boolean;

  constructor(kind: SourceErrorKind, message: string, options: SourceErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = 'SourceError';
    this.kind = kind;
    this.legacyFormat = options.legacyFormat ?? false;
  }
}
