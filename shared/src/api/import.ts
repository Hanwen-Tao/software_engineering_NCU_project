import { z } from 'zod';
import { ParseResultSchema } from '../guided-notes';
import { QuestionSetNameSchema } from '../question-set';

/** 匯入 API 的請求與回應（contracts/teacher-api.md）。 */

/** 上傳 .xlsx 的大小上限：5 MB（FR-003）。 */
export const XLSX_MAX_BYTES = 5 * 1024 * 1024;

/** 上傳 .xlsx 時的 Content-Type。伺服器不依賴它判斷類型，而是看檔頭（research R-15）。 */
export const XLSX_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** 匯入預覽保留的時間：30 分鐘（research R-13）。 */
export const PREVIEW_TTL_MS = 30 * 60 * 1000;

export const GoogleDisabledReasonSchema = z.enum(['NO_CREDENTIALS', 'CREDENTIALS_FILE_MISSING', 'CREDENTIALS_INVALID']);
export type GoogleDisabledReason = z.infer<typeof GoogleDisabledReasonSchema>;

/** GET /api/teacher/imports/capabilities */
export const ImportCapabilitiesSchema = z.object({
  google: z.discriminatedUnion('enabled', [
    z.object({ enabled: z.literal(true), serviceAccountEmail: z.string().min(1) }),
    z.object({
      enabled: z.literal(false),
      reason: GoogleDisabledReasonSchema,
      message: z.string().min(1),
      hint: z.string().min(1),
    }),
  ]),
  xlsx: z.object({ maxBytes: z.number().int().positive() }),
});
export type ImportCapabilities = z.infer<typeof ImportCapabilitiesSchema>;

/** POST /api/teacher/imports/google。網址格式由伺服器檢查（INVALID_URL），這裡只要求是文字。 */
export const GooglePreviewRequestSchema = z.object({ url: z.string() });
export type GooglePreviewRequest = z.infer<typeof GooglePreviewRequestSchema>;

/** POST /api/teacher/imports/xlsx?fileName= 的查詢參數。檔名只用於顯示與預設名稱，保存的檔名由伺服器決定。 */
export const XlsxUploadQuerySchema = z.object({ fileName: z.string().trim().min(1).max(255) });
export type XlsxUploadQuery = z.infer<typeof XlsxUploadQuerySchema>;

/** PUT /api/teacher/imports/{previewId}/selected-sheet */
export const SelectSheetRequestSchema = z.object({ sheetName: z.string().min(1) });
export type SelectSheetRequest = z.infer<typeof SelectSheetRequestSchema>;

/** POST /api/teacher/question-sets。`name` 省略時使用預覽的 `defaultName`。 */
export const CreateQuestionSetRequestSchema = z.object({
  previewId: z.string().min(1),
  name: QuestionSetNameSchema.optional(),
});
export type CreateQuestionSetRequest = z.infer<typeof CreateQuestionSetRequestSchema>;

export const ImportPreviewSchema = z.object({
  previewId: z.uuid(),
  expiresAt: z.iso.datetime(),
  source: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('google'), spreadsheetId: z.string().min(1), title: z.string() }),
    z.object({ kind: z.literal('xlsx'), fileName: z.string().min(1), title: z.string() }),
  ]),
  /** 所有工作表；`hasHeader` 表示前 20 列找得到表頭。 */
  sheets: z.array(z.object({ name: z.string(), hidden: z.boolean(), hasHeader: z.boolean() })).min(1),
  selectedSheet: z.string(),
  defaultName: z.string(),
  result: ParseResultSchema,
});
export type ImportPreview = z.infer<typeof ImportPreviewSchema>;
