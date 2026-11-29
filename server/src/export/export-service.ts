import {
  type Activity,
  type CellValue,
  type ExportHistoryEntry,
  type ExportPreview,
  type ExportStatus,
  type ExportUnavailableReason,
  type RestorePreview,
  type WriteResult,
  parseA1,
} from '@buzzer/shared';
import type { ActivityState } from '../activities/activity-service';
import { KeyedSerialQueue } from '../activities/keyed-serial-queue';
import { ACTIVITY_MESSAGES } from '../activities/messages';
import { type ParseOptions, resolveParseOptions } from '../guided-notes/parser/options';
import { SourceError, type SheetSnapshot } from '../guided-notes/source';
import { ApiError } from '../http/api-error';
import { IMPORT_MESSAGES } from '../import/messages';
import type { Logger } from '../logger';
import { questionResults } from '../results/activity-results';
import type { ExportRecord, ExportStore } from './export-store';
import { EXPORT_MESSAGES } from './messages';
import type { PlanStore, RestorePlanCell } from './plan-store';
import { relocate } from './relocate';
import { type GoogleExport, WriteError } from './sheets-writer';
import { buildWritePlan, cellText } from './write-plan';

export interface ExportServiceDeps {
  /** 只需要讀取活動狀態；匯出不修改活動與事件紀錄。 */
  activities: { getState(id: string): ActivityState | null };
  google: GoogleExport;
  store: ExportStore;
  plans: PlanStore;
  parseOptions: Partial<ParseOptions>;
  clock: () => Date;
  logger: Logger;
}

type GoogleSource = Extract<Activity['questionSet']['source'], { kind: 'google' }>;

/**
 * 匯出到 Google 試算表與還原（spec US2、research R-04～R-09）。每個動作都是「預覽 → 確認」兩段：
 * 預覽時重新讀取並做定位比對（Q11），把要寫入的內容放進計畫；確認時只帶計畫編號，先保存備份再一次寫入。
 * 同一個活動的確認依序處理，避免兩次確認同時寫入。log 不記錄答案內容（憲章原則五）。
 */
export class ExportService {
  readonly #deps: ExportServiceDeps;
  readonly #queue = new KeyedSerialQueue();

  constructor(deps: ExportServiceDeps) {
    this.#deps = deps;
  }

  /** 匯出區的狀態（contracts/http-api.md「GET /activities/:id/export」）。 */
  async status(activityId: string): Promise<ExportStatus> {
    const state = this.#state(activityId);
    const { activity } = state;
    const { google } = this.#deps;
    const reason = this.#unavailableReason(activity);
    const source = activity.questionSet.source;
    const record = source.kind === 'google' ? await this.#record(activityId, source) : null;
    return {
      available: reason === null,
      reason,
      message: reason === null ? null : this.#reasonMessage(reason),
      serviceAccountEmail: google.status.enabled ? google.status.serviceAccountEmail : null,
      spreadsheetTitle: source.kind === 'google' ? source.spreadsheetTitle : null,
      sheetName: source.kind === 'google' ? source.sheetName : null,
      canRestore: reason === null && record !== null && record.written !== null,
      history: record?.history ?? [],
      ...(judgedSinceExport(state, record?.history ?? []) ? { resultsChangedSinceExport: true as const } : {}),
    };
  }

  /** 匯出預覽（FR-005、FR-006）：不一致時拋出 `EXPORT_MISMATCH`，沒有寫入任何格子。 */
  async previewExport(activityId: string): Promise<ExportPreview> {
    const { state, source } = this.#exportable(activityId);
    const record = await this.#record(activityId, source);
    const sheet = await this.#relocated(state, source, record?.originals ?? {});
    const plan = buildWritePlan({
      results: questionResults(state),
      grid: sheet.grid,
      originals: record?.originals ?? {},
      marker: resolveParseOptions(this.#deps.parseOptions).marker,
    });
    const stored = plan.cells.length === 0 ? null : this.#deps.plans.add({ kind: 'export', activityId, spreadsheetId: source.spreadsheetId, plan });
    return {
      planId: stored?.id ?? null,
      expiresAt: stored?.expiresAt.toISOString() ?? null,
      spreadsheetTitle: source.spreadsheetTitle,
      sheetName: plan.sheetName,
      cells: plan.cells.map((cell) => ({
        a1: cell.a1,
        questionNumber: cell.questionNumber,
        subQuestionOrder: cell.subQuestionOrder,
        label: cell.label,
        current: cellText(cell.current),
        next: cell.next,
        overwrites: cell.overwrites,
      })),
      skipped: plan.skipped,
    };
  }

  /** 確認匯出（FR-009～FR-011）：先保存第一次匯出前的原值，再一次寫入。 */
  confirmExport(activityId: string, planId: string): Promise<WriteResult> {
    return this.#queue.run(activityId, async () => {
      const { state, source } = this.#exportable(activityId);
      const stored = this.#deps.plans.take(planId, activityId, 'export');
      if (stored === null) throw planNotFound();
      const { plan } = stored;
      const record = (await this.#record(activityId, source)) ?? newRecord(activityId, source);
      // 確認時重新讀取：預覽之後版面被改動就停止（Q11）；備份的是寫入前「現在」的內容，
      // 預覽後才被人工修改的格子，還原時也會回到修改後的內容。
      const sheet = await this.#relocated(state, source, record.originals);
      for (const cell of plan.cells) {
        if (Object.hasOwn(record.originals, cell.a1)) continue;
        const { row, column } = parseA1(cell.a1);
        record.originals[cell.a1] = sheet.grid.value(row, column);
      }
      // 先備份、記下要寫入的內容再寫入：寫入途中失敗（可能只寫了一部分）也能按「還原」（spec 邊界情況）。
      const previous = record.written;
      record.written = { ...(previous ?? {}), ...Object.fromEntries(plan.cells.map((cell) => [cell.a1, cell.next])) };
      await this.#deps.store.save(record);
      try {
        await this.#write(source, plan.sheetName, plan.cells.map((cell) => ({ a1: cell.a1, value: cell.next })));
      } catch (error) {
        // 沒有編輯權限時一格都沒有寫入：還原狀態回到寫入前。
        if (error instanceof ApiError && error.code === 'EXPORT_PERMISSION_DENIED') {
          record.written = previous;
          await this.#deps.store.save(record);
        }
        throw error;
      }
      const at = this.#deps.clock().toISOString();
      record.history.push({ kind: 'export', at, cellCount: plan.cells.length });
      await this.#deps.store.save(record);
      this.#deps.logger.info({ activityId, cellCount: plan.cells.length }, '已匯出到 Google 試算表');
      return { cellCount: plan.cells.length, at };
    });
  }

  /** 還原預覽（FR-012、Q12）：與匯出相同的定位比對，標出匯出後被人工修改的格子。 */
  async previewRestore(activityId: string): Promise<RestorePreview> {
    const { state, source } = this.#exportable(activityId);
    const record = await this.#record(activityId, source);
    if (record === null || record.written === null) throw nothingToRestore();
    const written = record.written;
    const sheet = await this.#relocated(state, source, record.originals);
    const cells: RestorePlanCell[] = sortedCells(Object.keys(record.originals)).map((a1) => {
      const { row, column } = parseA1(a1);
      const current = cellText(sheet.grid.value(row, column));
      const last = Object.hasOwn(written, a1) ? (written[a1] ?? null) : null;
      return { a1, current, written: last, original: record.originals[a1] ?? null, modified: last !== null && current !== last };
    });
    const stored = this.#deps.plans.add({ kind: 'restore', activityId, spreadsheetId: source.spreadsheetId, sheetName: sheet.name, cells });
    return {
      planId: stored.id,
      expiresAt: stored.expiresAt.toISOString(),
      spreadsheetTitle: source.spreadsheetTitle,
      sheetName: sheet.name,
      cells: cells.map((cell) => ({ ...cell, original: cellText(cell.original) })),
      modifiedCount: cells.filter((cell) => cell.modified).length,
    };
  }

  /** 確認還原（FR-012、FR-013）：所有寫過的格子寫回第一次匯出前的原值（空白寫成空字串）。 */
  confirmRestore(activityId: string, planId: string): Promise<WriteResult> {
    return this.#queue.run(activityId, async () => {
      const { source } = this.#exportable(activityId);
      const stored = this.#deps.plans.take(planId, activityId, 'restore');
      if (stored === null) throw planNotFound();
      const record = await this.#record(activityId, source);
      if (record === null || record.written === null) throw nothingToRestore();
      await this.#write(source, stored.sheetName, stored.cells.map((cell) => ({ a1: cell.a1, value: cell.original ?? '' })));
      const at = this.#deps.clock().toISOString();
      record.written = null;
      record.history.push({ kind: 'restore', at, cellCount: stored.cells.length });
      await this.#deps.store.save(record);
      this.#deps.logger.info({ activityId, cellCount: stored.cells.length }, '已還原 Google 試算表');
      return { cellCount: stored.cells.length, at };
    });
  }

  // ── 內部 ────────────────────────────────────────────────────────────

  #state(activityId: string): ActivityState {
    const state = this.#deps.activities.getState(activityId);
    if (state === null) throw new ApiError('ACTIVITY_NOT_FOUND', ACTIVITY_MESSAGES.activityNotFound.message, { hint: ACTIVITY_MESSAGES.activityNotFound.hint });
    return state;
  }

  #unavailableReason(activity: Activity): ExportUnavailableReason | null {
    if (activity.phase !== 'ended') return 'NOT_ENDED';
    if (activity.questionSet.source.kind !== 'google') return 'NOT_GOOGLE';
    if (!this.#deps.google.status.enabled) return 'GOOGLE_DISABLED';
    return null;
  }

  #reasonMessage(reason: ExportUnavailableReason): string {
    switch (reason) {
      case 'NOT_ENDED':
        return EXPORT_MESSAGES.notEnded.message;
      case 'NOT_GOOGLE':
        return `${EXPORT_MESSAGES.notGoogle.message}${EXPORT_MESSAGES.notGoogle.hint}`;
      case 'GOOGLE_DISABLED':
        return EXPORT_MESSAGES.googleDisabled;
    }
  }

  /** 檢查可以匯出或還原：活動已結束、題目集來自 Google 試算表、伺服器有服務帳號。 */
  #exportable(activityId: string): { state: ActivityState; source: GoogleSource } {
    const state = this.#state(activityId);
    const reason = this.#unavailableReason(state.activity);
    const source = state.activity.questionSet.source;
    if (reason === 'NOT_ENDED') throw new ApiError('ACTIVITY_NOT_ENDED', EXPORT_MESSAGES.notEnded.message, { hint: EXPORT_MESSAGES.notEnded.hint });
    if (reason === 'NOT_GOOGLE' || source.kind !== 'google') throw new ApiError('EXPORT_NOT_GOOGLE', EXPORT_MESSAGES.notGoogle.message, { hint: EXPORT_MESSAGES.notGoogle.hint });
    const { status } = this.#deps.google;
    if (!status.enabled) {
      throw new ApiError('GOOGLE_DISABLED', EXPORT_MESSAGES.googleDisabled, { hint: IMPORT_MESSAGES.googleDisabled[status.reason].hint });
    }
    return { state, source };
  }

  /** 讀取備份；試算表或工作表與目前的題目集不同時不使用（正常不會發生）。 */
  async #record(activityId: string, source: GoogleSource): Promise<ExportRecord | null> {
    const record = await this.#deps.store.get(activityId);
    if (record === null) return null;
    if (record.spreadsheetId !== source.spreadsheetId || record.sheetId !== source.sheetId) {
      this.#deps.logger.warn({ activityId }, '匯出備份的試算表與題目集不同，不使用');
      return null;
    }
    return record;
  }

  /** 重新讀取試算表並做定位比對；不一致時拋出 `EXPORT_MISMATCH`（Q11）。 */
  async #relocated(state: ActivityState, source: GoogleSource, originals: Readonly<Record<string, CellValue>>): Promise<SheetSnapshot> {
    const { google, parseOptions } = this.#deps;
    let workbook;
    try {
      workbook = await google.source(source.spreadsheetId).readWorkbook();
    } catch (error) {
      throw this.#readError(error);
    }
    const result = relocate({ sheetName: source.sheetName, sheetId: source.sheetId, questions: state.activity.questionSet.questions }, workbook, originals, parseOptions);
    if (!result.ok) {
      const { message, hint } = EXPORT_MESSAGES.mismatch(result.differences.length);
      this.#deps.logger.warn({ activityId: state.activity.id, differences: result.differences.length }, '匯出前的定位比對不一致');
      throw new ApiError('EXPORT_MISMATCH', message, { hint, details: { differences: result.differences } });
    }
    return result.sheet;
  }

  async #write(source: GoogleSource, sheetName: string, cells: { a1: string; value: string | number | boolean }[]): Promise<void> {
    const { google } = this.#deps;
    try {
      await google.writer(source.spreadsheetId).writeCells(sheetName, cells);
    } catch (error) {
      const email = google.status.enabled ? google.status.serviceAccountEmail : '';
      if (error instanceof WriteError && error.kind === 'permission') {
        const { message, hint } = EXPORT_MESSAGES.permissionDenied(email);
        throw new ApiError('EXPORT_PERMISSION_DENIED', message, { hint, details: { serviceAccountEmail: email }, cause: error });
      }
      this.#deps.logger.warn({ reason: error instanceof Error ? error.message : String(error) }, '寫入 Google 試算表失敗');
      throw new ApiError('EXPORT_WRITE_FAILED', EXPORT_MESSAGES.writeFailed.message, { hint: EXPORT_MESSAGES.writeFailed.hint, cause: error });
    }
  }

  /** 讀取失敗的錯誤代碼與 001 匯入相同。 */
  #readError(error: unknown): Error {
    if (!(error instanceof SourceError)) return error instanceof Error ? error : new Error(String(error));
    const { status } = this.#deps.google;
    const email = status.enabled ? status.serviceAccountEmail : '';
    this.#deps.logger.warn({ kind: error.kind, reason: error.message }, '重新讀取 Google 試算表失敗');
    if (error.kind === 'not-accessible') {
      const { message, hint } = IMPORT_MESSAGES.notAccessible(email);
      return new ApiError('SPREADSHEET_NOT_ACCESSIBLE', message, { hint, details: { serviceAccountEmail: email }, cause: error });
    }
    if (error.kind === 'timeout') return new ApiError('GOOGLE_TIMEOUT', IMPORT_MESSAGES.googleTimeout.message, { hint: IMPORT_MESSAGES.googleTimeout.hint, cause: error });
    return new ApiError('GOOGLE_UNAVAILABLE', IMPORT_MESSAGES.googleUnavailable.message, { hint: IMPORT_MESSAGES.googleUnavailable.hint, cause: error });
  }
}

function newRecord(activityId: string, source: GoogleSource): ExportRecord {
  return { schemaVersion: 1, activityId, spreadsheetId: source.spreadsheetId, sheetId: source.sheetId, sheetName: source.sheetName, originals: {}, written: null, history: [] };
}

/** 依列、再依欄排序（還原預覽的顯示順序）。 */
function sortedCells(cells: string[]): string[] {
  return cells.toSorted((a, b) => {
    const left = parseA1(a);
    const right = parseA1(b);
    return left.row - right.row || left.column - right.column;
  });
}

function planNotFound(): ApiError {
  return new ApiError('EXPORT_PLAN_NOT_FOUND', EXPORT_MESSAGES.planNotFound.message, { hint: EXPORT_MESSAGES.planNotFound.hint });
}

function nothingToRestore(): ApiError {
  return new ApiError('NOTHING_TO_RESTORE', EXPORT_MESSAGES.nothingToRestore.message, { hint: EXPORT_MESSAGES.nothingToRestore.hint });
}

/**
 * 006 FR-010（research R-09）：最後一個動作是匯出，而且之後有判錯或取消判錯。
 * 還原之後試算表已經沒有結果，所以不提醒；只是提醒，不自動匯出。
 */
function judgedSinceExport(state: ActivityState, history: readonly ExportHistoryEntry[]): boolean {
  const last = history.at(-1);
  if (last?.kind !== 'export') return false;
  const exportedAt = Date.parse(last.at);
  return state.events.some((event) => event.kind === 'judgment' && Date.parse(event.at) > exportedAt);
}
