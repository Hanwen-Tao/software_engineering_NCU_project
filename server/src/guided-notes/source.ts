import type { CellGrid } from './cell-grid';

/**
 * 學習單來源（contracts/guided-notes-source.md）。產品匯入使用 Google 試算表；XlsxSource 僅供本機 parser fixtures，
 * 兩者提供相同格式的網格給解析器。004 匯出前重新讀表使用 Google 來源。
 */
export interface GuidedNotesSource {
  /** 唯讀地讀出整份活頁簿：所有工作表的值與合併範圍。讀不到時拋出 `SourceError`。 */
  readWorkbook(): Promise<WorkbookSnapshot>;
}

export interface WorkbookSnapshot {
  /** Google 試算表名稱；測試 fixture 讀取時可用檔名。 */
  title: string;
  /** 依原本的順序；隱藏的工作表也列出。 */
  sheets: SheetSnapshot[];
}

export interface SheetSnapshot {
  name: string;
  /** Google 的工作表代碼（gid）；fixture 讀取時為 `null`。 */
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
