import { z } from 'zod';
import { ActivityCodeSchema, GroupIdSchema, PhaseSchema, PhaseTransitionSchema } from './activity';
import { ApiErrorCodeSchema } from './api/errors';
import { QuestionTypeSchema } from './guided-notes';

/**
 * Socket.IO 事件型別，伺服器與各種畫面共用（001 research R-05、002 contracts/realtime.md）。
 * 用戶端送來的內容一律以這裡的 schema 驗證；學生版與大螢幕版快照用 strict schema，多出欄位就失敗（002 research R-05）。
 * 003～006 在快照加入作答、結果、倒數時，修改這裡的 schema。
 */

// ── 用戶端 → 伺服器的事件內容 ───────────────────────────────────────────

export const TeacherWatchRequestSchema = z.object({ activityId: z.string().min(1).max(64) });
export type TeacherWatchRequest = z.infer<typeof TeacherWatchRequestSchema>;

/** 老師只能要求前進到搶答中或已結束；`'preparing'` 不是合法的目標（FR-020）。 */
export const ChangePhaseRequestSchema = z.object({ activityId: z.string().min(1).max(64), to: z.enum(['running', 'ended']) });
export type ChangePhaseRequest = z.infer<typeof ChangePhaseRequestSchema>;

/** 分頁代碼：16 個隨機位元組的十六進位字串（002 research R-02）。 */
export const ParticipantIdSchema = z.string().regex(/^[0-9a-f]{32}$/, '分頁代碼格式不正確');

/** 代碼由伺服器正規化後再比對，所以這裡只限制長度（002 research R-07）。 */
const CodeInputSchema = z.string().min(1).max(32);

export const StudentJoinRequestSchema = z.object({ code: CodeInputSchema, groupId: z.string().min(1).max(16), participantId: ParticipantIdSchema });
export type StudentJoinRequest = z.infer<typeof StudentJoinRequestSchema>;

export const StudentLeaveRequestSchema = z.object({});
export type StudentLeaveRequest = z.infer<typeof StudentLeaveRequestSchema>;

export const ScreenWatchRequestSchema = z.object({ code: CodeInputSchema });
export type ScreenWatchRequest = z.infer<typeof ScreenWatchRequestSchema>;

// ── 回覆（ack）────────────────────────────────────────────────────────

/** 失敗的回覆，格式和 HTTP 的錯誤相同（約定 1）。 */
export const AckFailureSchema = z.object({
  ok: z.literal(false),
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string().min(1),
    hint: z.string().optional(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});
export type AckFailure = z.infer<typeof AckFailureSchema>;

export type Ack<T extends object> = ({ ok: true } & T) | AckFailure;
export type AckCallback<T extends object> = (response: Ack<T>) => void;

// ── 狀態快照（002 data-model「狀態快照」）──────────────────────────────

export const GroupViewSchema = z.strictObject({ id: GroupIdSchema, order: z.number().int().positive(), name: z.string() });
export type GroupView = z.infer<typeof GroupViewSchema>;

/** 回合中的一題：只有題號、類型與小題數，作答格資訊留在伺服器（004 使用）。 */
export const RoundQuestionViewSchema = z.strictObject({
  number: z.number().int().positive(),
  type: QuestionTypeSchema,
  subQuestionCount: z.number().int().positive(),
});
export type RoundQuestionView = z.infer<typeof RoundQuestionViewSchema>;

/** 三種角色都看得到的公開資訊。 */
const publicShape = {
  activityId: z.string().min(1),
  code: ActivityCodeSchema,
  name: z.string(),
  phase: PhaseSchema,
  groups: z.array(GroupViewSchema),
  round: z.strictObject({ id: z.string().min(1), questions: z.array(RoundQuestionViewSchema) }),
  /** 活動的版本號；用戶端收到比目前小的就忽略（002 research R-04）。 */
  revision: z.number().int().positive(),
  /** 產生快照時的伺服器時間（006 用來計算時間差）。 */
  serverTime: z.iso.datetime(),
};

export const PresenceSchema = z.object({
  activityId: z.string().min(1),
  /** 每一組目前線上的學生頁面數（FR-016）。 */
  online: z.record(z.string(), z.number().int().nonnegative()),
});
export type Presence = z.infer<typeof PresenceSchema>;

export const TeacherSnapshotSchema = z.object({
  ...publicShape,
  round: z.object({
    id: z.string().min(1),
    questions: z.array(RoundQuestionViewSchema.extend({ description: z.string().nullable() })),
  }),
  createdAt: z.iso.datetime(),
  transitions: z.array(PhaseTransitionSchema),
  questionSetName: z.string(),
  presence: PresenceSchema,
});
export type TeacherSnapshot = z.infer<typeof TeacherSnapshotSchema>;

/** 學生版：公開資訊與自己的組別，不含其他組別的任何資料與題目敘述（FR-027、R9）。 */
export const StudentSnapshotSchema = z.strictObject({
  ...publicShape,
  myGroup: z.strictObject({ id: GroupIdSchema, name: z.string() }),
});
export type StudentSnapshot = z.infer<typeof StudentSnapshotSchema>;

/** 大螢幕版：只有公開資訊，結束前不含任何答案（FR-028）。 */
export const ScreenSnapshotSchema = z.strictObject(publicShape);
export type ScreenSnapshot = z.infer<typeof ScreenSnapshotSchema>;

/** 學生身分，保存在分頁的 sessionStorage（FR-013、002 research R-02）。 */
export const StudentIdentitySchema = z.object({
  code: ActivityCodeSchema,
  activityId: z.string().min(1),
  groupId: GroupIdSchema,
  participantId: ParticipantIdSchema,
});
export type StudentIdentity = z.infer<typeof StudentIdentitySchema>;

// ── 事件介面 ──────────────────────────────────────────────────────────

export interface StudentJoinResult {
  activityId: string;
  group: { id: string; name: string };
  snapshot: StudentSnapshot;
}

/** 畫面送給伺服器的事件；每個事件都要附回覆函式，沒有回覆函式的事件會被忽略。 */
export interface ClientToServerEvents {
  'teacher:watch': (request: TeacherWatchRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
  'teacher:change-phase': (request: ChangePhaseRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
  'student:join': (request: StudentJoinRequest, ack: AckCallback<StudentJoinResult>) => void;
  'student:leave': (request: StudentLeaveRequest, ack: AckCallback<Record<never, never>>) => void;
  'screen:watch': (request: ScreenWatchRequest, ack: AckCallback<{ snapshot: ScreenSnapshot }>) => void;
}

/** 伺服器送給畫面的事件，依角色分成不同名稱，只送到各自的房間（002 research R-03）。 */
export interface ServerToClientEvents {
  'teacher:snapshot': (snapshot: TeacherSnapshot) => void;
  'student:snapshot': (snapshot: StudentSnapshot) => void;
  'screen:snapshot': (snapshot: ScreenSnapshot) => void;
  'teacher:presence': (presence: Presence) => void;
}
