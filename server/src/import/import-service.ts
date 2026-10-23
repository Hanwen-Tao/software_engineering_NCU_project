import {
  type ImportCapabilities,
  type ImportPreview,
  type QuestionSet,
  QuestionSetSchema,
  type QuestionSetSummary,
  type SourceInfo,
  XLSX_MAX_BYTES,
  formatTaipeiMinute,
} from '@buzzer/shared';
import type { GoogleImport } from '../guided-notes/google-auth';
import { parseSpreadsheetUrl } from '../guided-notes/google-sheets-url';
import { type ParseOptions, detectHeader, parseGuidedNotes } from '../guided-notes/parser';
import { SourceError, type WorkbookSnapshot } from '../guided-notes/source';
import { XlsxSource } from '../guided-notes/xlsx-source';
import { ApiError } from '../http/api-error';
import type { Logger } from '../logger';
import { type QuestionSetRepository, toQuestionSetSummary } from '../question-sets/question-set-repository';
import { IMPORT_MESSAGES } from './messages';
import type { PendingPreview, PreviewSource, PreviewStore } from './preview-store';

export interface ImportServiceDeps {
  previews: PreviewStore;
  questionSets: QuestionSetRepository;
  google: GoogleImport;
  parseOptions: Partial<ParseOptions>;
  clock: () => Date;
  newId: () => string;
  logger: Logger;
}

/** 題目集名稱上限（QuestionSetNameSchema）。 */
const NAME_MAX_LENGTH = 100;

/**
 * 匯入流程（FR-001、FR-002、FR-016、FR-021～FR-023）：讀取來源 → 每個工作表找表頭 → 選預設工作表 → 解析 →
 * 存入預覽；老師確認後建立題目集。讀取來源只發生一次，切換工作表時以快照重新解析。
 */
export class ImportService {
  private readonly deps: ImportServiceDeps;

  constructor(deps: ImportServiceDeps) {
    this.deps = deps;
  }

  capabilities(): ImportCapabilities {
    const { status } = this.deps.google;
    return {
      google: status.enabled
        ? { enabled: true, serviceAccountEmail: status.serviceAccountEmail }
        : { enabled: false, reason: status.reason, ...IMPORT_MESSAGES.googleDisabled[status.reason] },
      xlsx: { maxBytes: XLSX_MAX_BYTES },
    };
  }

  async previewGoogle(url: string): Promise<ImportPreview> {
    const { status } = this.deps.google;
    if (!status.enabled) {
      const { message, hint } = IMPORT_MESSAGES.googleDisabled[status.reason];
      throw new ApiError('GOOGLE_DISABLED', message, { hint });
    }
    const parsed = parseSpreadsheetUrl(url);
    if (parsed === null) {
      throw new ApiError('INVALID_URL', IMPORT_MESSAGES.invalidUrl.message, { hint: IMPORT_MESSAGES.invalidUrl.hint });
    }

    let workbook: WorkbookSnapshot;
    try {
      workbook = await this.deps.google.source(parsed.spreadsheetId).readWorkbook();
    } catch (error) {
      throw this.googleError(error, status.serviceAccountEmail);
    }
    return this.createPreview({ kind: 'google', spreadsheetId: parsed.spreadsheetId, title: workbook.title, gid: parsed.gid }, workbook);
  }

  /** 上傳的 .xlsx（User Story 3）：與 Google 共用同一段流程；預覽保留原始檔案，建立題目集時一併保存（FR-022）。 */
  async previewXlsx(fileName: string, data: Buffer): Promise<ImportPreview> {
    let workbook: WorkbookSnapshot;
    try {
      workbook = await new XlsxSource(fileName, data, { onWarning: (message) => this.deps.logger.warn({ fileName }, message) }).readWorkbook();
    } catch (error) {
      throw this.xlsxError(error);
    }
    return this.createPreview({ kind: 'xlsx', fileName, title: workbook.title, data }, workbook);
  }

  async selectSheet(previewId: string, sheetName: string): Promise<ImportPreview> {
    const preview = this.requirePreview(previewId);
    const sheet = preview.workbook.sheets.find((candidate) => candidate.name === sheetName);
    if (sheet === undefined) {
      const { message, hint } = IMPORT_MESSAGES.sheetNotFound(sheetName);
      throw new ApiError('SHEET_NOT_FOUND', message, { hint });
    }
    const updated = this.deps.previews.update(previewId, { selectedSheet: sheetName, result: parseGuidedNotes(sheet.grid, this.deps.parseOptions) });
    return this.toResponse(updated ?? this.requirePreview(previewId));
  }

  async createQuestionSet(previewId: string, name?: string): Promise<QuestionSetSummary> {
    const preview = this.requirePreview(previewId);
    if (!preview.result.ok) {
      throw new ApiError('PREVIEW_HAS_ERRORS', IMPORT_MESSAGES.previewHasErrors.message, { hint: IMPORT_MESSAGES.previewHasErrors.hint });
    }
    const { result } = preview;
    // 先取出預覽再保存，同一個預覽同時按兩次也只會建立一份。
    this.deps.previews.take(previewId);

    const now = this.deps.clock();
    const id = this.deps.newId();
    const sheet = preview.workbook.sheets.find((candidate) => candidate.name === preview.selectedSheet);
    const source: SourceInfo =
      preview.source.kind === 'google'
        ? { kind: 'google', spreadsheetId: preview.source.spreadsheetId, spreadsheetTitle: preview.source.title, sheetName: preview.selectedSheet, sheetId: sheet?.sheetId ?? 0 }
        : { kind: 'xlsx', fileName: preview.source.fileName, sheetName: preview.selectedSheet, storedFile: `${id}.source.xlsx` };

    const set: QuestionSet = QuestionSetSchema.parse({
      schemaVersion: 1,
      id,
      name: name ?? (await this.defaultName(preview, now)),
      importedAt: now.toISOString(),
      source,
      layout: result.layout,
      questions: result.questions,
      stats: result.stats,
      warnings: result.warnings,
    });

    try {
      await this.deps.questionSets.save(set, preview.source.kind === 'xlsx' ? preview.source.data : undefined);
    } catch (error) {
      this.deps.previews.add(preview);
      throw error;
    }
    this.deps.logger.info({ questionSetId: id, questionCount: set.stats.questionCount, sourceKind: source.kind }, '題目集已建立');
    return toQuestionSetSummary(set);
  }

  /** 老師按「取消」：移除預覽與暫存的上傳檔案。預覽不存在也不算錯誤。 */
  cancel(previewId: string): void {
    this.deps.previews.remove(previewId);
  }

  private async createPreview(source: PreviewSource, workbook: WorkbookSnapshot): Promise<ImportPreview> {
    const sheets = workbook.sheets.map((sheet) => ({ name: sheet.name, hidden: sheet.hidden, hasHeader: detectHeader(sheet.grid, this.deps.parseOptions) !== null }));
    // 預設工作表（FR-001、FR-002）：網址的 gid 優先，否則第一個找得到表頭的，都沒有就選第一個。
    const fromGid = source.kind === 'google' && source.gid !== null ? workbook.sheets.find((sheet) => sheet.sheetId === source.gid) : undefined;
    const firstWithHeader = workbook.sheets.find((_sheet, index) => sheets[index]?.hasHeader === true);
    const selected = fromGid ?? firstWithHeader ?? workbook.sheets[0];
    if (selected === undefined) {
      throw new Error('活頁簿沒有任何工作表');
    }

    const stored = this.deps.previews.add({
      id: this.deps.newId(),
      source,
      workbook,
      sheets,
      selectedSheet: selected.name,
      result: parseGuidedNotes(selected.grid, this.deps.parseOptions),
      readAt: this.deps.clock(),
    });
    return this.toResponse(stored);
  }

  private async toResponse(preview: PendingPreview): Promise<ImportPreview> {
    return {
      previewId: preview.id,
      expiresAt: preview.expiresAt.toISOString(),
      source:
        preview.source.kind === 'google'
          ? { kind: 'google', spreadsheetId: preview.source.spreadsheetId, title: preview.source.title }
          : { kind: 'xlsx', fileName: preview.source.fileName, title: preview.source.title },
      sheets: preview.sheets,
      selectedSheet: preview.selectedSheet,
      defaultName: await this.defaultName(preview, this.deps.clock()),
      result: preview.result,
    };
  }

  /** 「來源名稱 - 工作表名稱」；與既有題目集同名時附上台北時間「（YYYY-MM-DD HH:mm）」（R-22）。 */
  private async defaultName(preview: PendingPreview, at: Date): Promise<string> {
    const title = preview.source.title.trim();
    const base = fitName(title === '' ? preview.selectedSheet : `${title} - ${preview.selectedSheet}`, '');
    const existing = new Set((await this.deps.questionSets.list()).map((item) => item.name));
    return existing.has(base) ? fitName(base, `（${formatTaipeiMinute(at)}）`) : base;
  }

  private requirePreview(previewId: string): PendingPreview {
    const preview = this.deps.previews.get(previewId);
    if (preview === null) {
      throw new ApiError('PREVIEW_NOT_FOUND', IMPORT_MESSAGES.previewNotFound.message, { hint: IMPORT_MESSAGES.previewNotFound.hint });
    }
    return preview;
  }

  private xlsxError(error: unknown): Error {
    if (!(error instanceof SourceError)) {
      return error instanceof Error ? error : new Error(String(error));
    }
    this.deps.logger.warn({ kind: error.kind, reason: error.message }, '讀取上傳的 .xlsx 失敗');
    if (error.kind === 'not-xlsx') {
      const { message, hint } = error.legacyFormat ? IMPORT_MESSAGES.legacyXls : IMPORT_MESSAGES.fileNotXlsx;
      return new ApiError('FILE_NOT_XLSX', message, { hint, cause: error });
    }
    return new ApiError('FILE_UNREADABLE', IMPORT_MESSAGES.fileUnreadable.message, { hint: IMPORT_MESSAGES.fileUnreadable.hint, cause: error });
  }

  private googleError(error: unknown, serviceAccountEmail: string): Error {
    if (!(error instanceof SourceError)) {
      return error instanceof Error ? error : new Error(String(error));
    }
    this.deps.logger.warn({ kind: error.kind, reason: error.message }, '讀取 Google 試算表失敗');
    if (error.kind === 'not-accessible') {
      const { message, hint } = IMPORT_MESSAGES.notAccessible(serviceAccountEmail);
      return new ApiError('SPREADSHEET_NOT_ACCESSIBLE', message, { hint, details: { serviceAccountEmail }, cause: error });
    }
    if (error.kind === 'timeout') {
      return new ApiError('GOOGLE_TIMEOUT', IMPORT_MESSAGES.googleTimeout.message, { hint: IMPORT_MESSAGES.googleTimeout.hint, cause: error });
    }
    return new ApiError('GOOGLE_UNAVAILABLE', IMPORT_MESSAGES.googleUnavailable.message, { hint: IMPORT_MESSAGES.googleUnavailable.hint, cause: error });
  }
}

/** 名稱超過 100 字時截短前段，保留後綴（例如匯入時間）。 */
function fitName(base: string, suffix: string): string {
  const chars = Array.from(base);
  const room = NAME_MAX_LENGTH - Array.from(suffix).length;
  return chars.length > room ? `${chars.slice(0, room - 1).join('')}…${suffix}` : `${base}${suffix}`;
}
