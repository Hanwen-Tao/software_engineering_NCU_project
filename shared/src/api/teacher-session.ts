import { z } from 'zod';

/** 老師 PIN 驗證（002 contracts/http-api.md、research R-01）。 */

/** PIN 去除前後空白後 1～64 字；超過視為格式錯誤，不比對。 */
export const TeacherSessionRequestSchema = z.object({
  pin: z
    .string()
    .trim()
    .refine((pin) => pin.length > 0, { message: '請輸入老師 PIN' })
    .refine((pin) => [...pin].length <= 64, { message: 'PIN 最多 64 個字元' }),
});
export type TeacherSessionRequest = z.infer<typeof TeacherSessionRequestSchema>;

/** 老師憑證：32 個隨機位元組的 base64url（43 個字元），只屬於這個分頁。 */
export const TeacherTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const TeacherSessionResponseSchema = z.object({ token: TeacherTokenSchema });
export type TeacherSessionResponse = z.infer<typeof TeacherSessionResponseSchema>;
