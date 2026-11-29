import { z } from 'zod';

/**
 * 004 匯出到 Google 試算表與還原的 HTTP API（contracts/http-api.md）。
 * 試算表的目前內容以文字顯示（數字、布林轉成文字），空白為 `null`。
 */

export const ExportUnavailableReasonSchema = z.enum(['NOT_ENDED', 'NOT_GOOGLE', 'GOOGLE_DISABLED']);
export type ExportUnavailableReason = z.infer<typeof ExportUnavailableReasonSchema>;

export const ExportHistoryEntrySchema = z.object({
  kind: z.enum(['export', 'restore']),
  at: z.iso.datetime(),
  cellCount: z.number().int().nonnegative(),
});
export type ExportHistoryEntry = z.infer<typeof ExportHistoryEntrySchema>;

/** 匯出區的狀態（`GET /activities/:id/export`）。 */
export const ExportStatusSchema = z.object({
  available: z.boolean(),
  reason: ExportUnavailableReasonSchema.nullable(),
  /** 不能匯出時的原因與下一步；可以匯出時為 `null`。 */
  message: z.string().nullable(),
  serviceAccountEmail: z.string().nullable(),
  spreadsheetTitle: z.string().nullable(),
  sheetName: z.string().nullable(),
  canRestore: z.boolean(),
  history: z.array(ExportHistoryEntrySchema),
  /** 006：最後一次匯出之後有判錯或取消判錯時才有（FR-010）。 */
  resultsChangedSinceExport: z.literal(true).optional(),
});
export type ExportStatus = z.infer<typeof ExportStatusSchema>;
export const ExportStatusResponseSchema = z.object({ status: ExportStatusSchema });
export type ExportStatusResponse = z.infer<typeof ExportStatusResponseSchema>;

/** 定位比對的一項差異（Q11、data-model「RelocationDifference」）；放在 `EXPORT_MISMATCH` 的 `details.differences`。 */
export const RelocationDifferenceSchema = z.object({
  questionNumber: z.number().int().positive().nullable(),
  cell: z.string().nullable(),
  message: z.string().min(1),
});
export type RelocationDifference = z.infer<typeof RelocationDifferenceSchema>;

export const ExportPreviewCellSchema = z.object({
  a1: z.string().min(1),
  questionNumber: z.number().int().positive(),
  subQuestionOrder: z.number().int().positive(),
  label: z.string().nullable(),
  current: z.string().nullable(),
  next: z.string(),
  /** 目前不是空白且與即將寫入的內容不同（FR-006）。 */
  overwrites: z.boolean(),
});
export type ExportPreviewCell = z.infer<typeof ExportPreviewCellSchema>;

export const SkippedQuestionSchema = z.object({ questionNumber: z.number().int().positive(), reason: z.string().min(1) });
export type SkippedQuestion = z.infer<typeof SkippedQuestionSchema>;

export const ExportPreviewSchema = z.object({
  /** 沒有任何要寫入的格子時為 `null`（spec 邊界情況）。 */
  planId: z.string().nullable(),
  expiresAt: z.iso.datetime().nullable(),
  spreadsheetTitle: z.string(),
  sheetName: z.string(),
  cells: z.array(ExportPreviewCellSchema),
  skipped: z.array(SkippedQuestionSchema),
});
export type ExportPreview = z.infer<typeof ExportPreviewSchema>;
export const ExportPreviewResponseSchema = z.object({ preview: ExportPreviewSchema });
export type ExportPreviewResponse = z.infer<typeof ExportPreviewResponseSchema>;

export const RestorePreviewCellSchema = z.object({
  a1: z.string().min(1),
  current: z.string().nullable(),
  written: z.string().nullable(),
  original: z.string().nullable(),
  /** 目前內容與最後一次寫入的內容不同（匯出後被人工修改，Q12）。 */
  modified: z.boolean(),
});
export type RestorePreviewCell = z.infer<typeof RestorePreviewCellSchema>;

export const RestorePreviewSchema = z.object({
  planId: z.string(),
  expiresAt: z.iso.datetime(),
  spreadsheetTitle: z.string(),
  sheetName: z.string(),
  cells: z.array(RestorePreviewCellSchema),
  modifiedCount: z.number().int().nonnegative(),
});
export type RestorePreview = z.infer<typeof RestorePreviewSchema>;
export const RestorePreviewResponseSchema = z.object({ preview: RestorePreviewSchema });
export type RestorePreviewResponse = z.infer<typeof RestorePreviewResponseSchema>;

/** 確認匯出或還原。 */
export const ConfirmPlanRequestSchema = z.object({ planId: z.string().min(1).max(64) });
export type ConfirmPlanRequest = z.infer<typeof ConfirmPlanRequestSchema>;

export const WriteResultSchema = z.object({ cellCount: z.number().int().nonnegative(), at: z.iso.datetime() });
export type WriteResult = z.infer<typeof WriteResultSchema>;
export const WriteResultResponseSchema = z.object({ result: WriteResultSchema });
export type WriteResultResponse = z.infer<typeof WriteResultResponseSchema>;
