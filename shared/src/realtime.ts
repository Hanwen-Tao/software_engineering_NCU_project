import { z } from 'zod';
import { ActivityCodeSchema, GroupIdSchema, PhaseSchema, PhaseTransitionSchema } from './activity';
import { ApiErrorCodeSchema } from './api/errors';
import type { SetQuestionTextRequest, SubmitAnswerRequest } from './buzzing';
import { type ExtendTimerRequest, type JudgeRequest, TimerViewSchema } from './judging-timer';
import { RankingRuleIdSchema, type SetRankingRuleRequest } from './fairness';
import { QuestionTypeSchema } from './guided-notes';
import { PublicQuestionResultSchema, SubmittedCountSchema } from './results';

/**
 * Socket.IO 事件型別，伺服器與各種畫面共用（001 research R-05、002 contracts/realtime.md）。
 * 用戶端送來的內容一律以這裡的 schema 驗證；學生版與大螢幕版快照用 strict schema，多出欄位就失敗（002 research R-05）。
 * 003～006 在快照加入作答、規則、結果、倒數時，修改這裡的 schema。
 */

// ── 用戶端 → 伺服器的事件內容 ───────────────────────────────────────────

export const TeacherWatchRequestSchema = z.object({ activityId: z.string().min(1).max(64) });
export type TeacherWatchRequest = z.infer<typeof TeacherWatchRequestSchema>;

/** 老師只能要求前進到搶答中或已結束；`'preparing'` 不是合法的目標（FR-020）。 */
export const ChangePhaseRequestSchema = z.object({
  activityId: z.string().min(1).max(64),
  to: z.enum(['running', 'ended']),
  /** 006：只有「開始」可以帶；不帶就是不限時（contracts/realtime.md）。 */
  timeLimitSeconds: z.number().int().optional(),
});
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

const roundQuestionShape = {
  number: z.number().int().positive(),
  type: QuestionTypeSchema,
  subQuestionCount: z.number().int().positive(),
  /** 小題標籤（例如「（1）」），依小題順序，沒有標籤時為 `null`；學生頁的輸入框需要（003 data-model）。 */
  subQuestionLabels: z.array(z.string().nullable()),
};

const labelsMatchCount = (question: { subQuestionCount: number; subQuestionLabels: unknown[] }) =>
  question.subQuestionLabels.length === question.subQuestionCount;
const labelsMismatch = { message: '小題標籤的數量必須等於小題數', path: ['subQuestionLabels'] };

/** 回合中的一題：只有題號、類型、小題數與小題標籤，作答格資訊留在伺服器（004 使用）。 */
export const RoundQuestionViewSchema = z.strictObject(roundQuestionShape).refine(labelsMatchCount, labelsMismatch);
export type RoundQuestionView = z.infer<typeof RoundQuestionViewSchema>;

/**
 * 本次採用的排名規則與每組最多成功的題數（005 FR-003、data-model「快照的修改」）：純速度時 `cap` 為 `null`。
 * 這是開始前就公布的遊戲規則，三種角色都看得到；跳過、最終順位與說明只在老師版的矩陣中（FR-013、R9）。
 */
export const RankingRuleViewSchema = z
  .strictObject({ id: RankingRuleIdSchema, cap: z.number().int().positive().nullable() })
  .refine((rule) => (rule.id === 'cap') === (rule.cap !== null), { message: '只有均分上限有每組最多成功的題數', path: ['cap'] });
export type RankingRuleView = z.infer<typeof RankingRuleViewSchema>;

/** 三種角色都看得到的公開資訊。 */
const publicShape = {
  activityId: z.string().min(1),
  code: ActivityCodeSchema,
  name: z.string(),
  phase: PhaseSchema,
  groups: z.array(GroupViewSchema),
  round: z.strictObject({ id: z.string().min(1), questions: z.array(RoundQuestionViewSchema) }),
  /** 排名規則（005）。 */
  rankingRule: RankingRuleViewSchema,
  /** 活動的版本號；用戶端收到比目前小的就忽略（002 research R-04）。 */
  revision: z.number().int().positive(),
  /** 產生快照時的伺服器時間（006 用來計算時間差）。 */
  serverTime: z.iso.datetime(),
  /** 006：有時限時的結束時間點與總時限；不限時沒有這個欄位（research R-08）。 */
  timer: TimerViewSchema.optional(),
};

export const PresenceSchema = z.object({
  activityId: z.string().min(1),
  /** 每一組目前線上的學生頁面數（FR-016）。 */
  online: z.record(z.string(), z.number().int().nonnegative()),
});
export type Presence = z.infer<typeof PresenceSchema>;

// ── 作答狀態（003 data-model「快照的修改」）──────────────────────────────

/** 本組某題被接受的提交：只有題號、正規化後的答案與送出時間，沒有序號、順位與成功與否（FR-020）。 */
export const MyAnswerSchema = z.strictObject({
  questionNumber: z.number().int().positive(),
  answers: z.array(z.string()),
  /** 伺服器收到的時間。 */
  submittedAt: z.iso.datetime(),
});
export type MyAnswer = z.infer<typeof MyAnswerSchema>;

/**
 * 一題的題目敘述與各小題的敘述（「顯示題目敘述」開啟時才送給學生，FR-002）。
 * 001 沒有擷取到敘述時為 `null`。
 */
export const QuestionTextSchema = z.strictObject({
  number: z.number().int().positive(),
  description: z.string().nullable(),
  subQuestions: z.array(z.string().nullable()),
});
export type QuestionText = z.infer<typeof QuestionTextSchema>;

/** 老師矩陣的一格：某組某題被接受的提交（003 data-model「老師版」、005 data-model）。 */
export const TeacherAnswerEntrySchema = z.object({
  groupId: GroupIdSchema,
  /** 原始順位，從 1 起；該題被接受的提交依序號的順位，不保存。 */
  position: z.number().int().positive(),
  /** 最終順位：沒有被跳過的提交依序號的順位；被跳過時為 `null`（005 FR-010）。 */
  finalPosition: z.number().int().positive().nullable(),
  /** 是否因已達上限被跳過（005 FR-015）。 */
  skipped: z.boolean(),
  /** 說明句子（跳過或遞補的原因）；沒有時為 `null`（005 FR-011）。 */
  note: z.string().nullable(),
  seq: z.number().int().positive(),
  /** 正規化後的答案，依小題順序。 */
  answers: z.array(z.string()),
  submittedAt: z.iso.datetime(),
  /** 006：老師判錯時才有。 */
  judgedWrong: z.literal(true).optional(),
});
export type TeacherAnswerEntry = z.infer<typeof TeacherAnswerEntrySchema>;

/** 老師矩陣的一列：一題的成功組與各組的作答；沒有出現在 `entries` 的組別就是還沒送出（FR-019）。 */
export const TeacherQuestionAnswersSchema = z.object({
  questionNumber: z.number().int().positive(),
  winnerGroupId: GroupIdSchema.nullable(),
  /** 有提交但送出的組都已達上限、所以沒有成功組時的原因；其他情況為 `null`（005 FR-008）。 */
  noWinnerNote: z.string().nullable(),
  /** 依 `position` 排序。 */
  entries: z.array(TeacherAnswerEntrySchema),
});
export type TeacherQuestionAnswers = z.infer<typeof TeacherQuestionAnswersSchema>;

export const TeacherSnapshotSchema = z.object({
  ...publicShape,
  round: z.object({
    id: z.string().min(1),
    questions: z.array(z.object({ ...roundQuestionShape, description: z.string().nullable() }).refine(labelsMatchCount, labelsMismatch)),
  }),
  createdAt: z.iso.datetime(),
  transitions: z.array(PhaseTransitionSchema),
  questionSetName: z.string(),
  presence: PresenceSchema,
  /** 學生頁目前是否顯示題目敘述（老師頁一律顯示，003 FR-002）。 */
  showQuestionText: z.boolean(),
  /** 「題 × 組」矩陣，依回合題目順序每題一筆（003 FR-019）。 */
  answers: z.array(TeacherQuestionAnswersSchema),
});
export type TeacherSnapshot = z.infer<typeof TeacherSnapshotSchema>;

/**
 * 學生版：公開資訊、自己的組別與本組的作答狀態，不含其他組別的任何資料（FR-027、R9）。
 * 題目敘述只在老師打開開關時才有（003 FR-002）；本組的作答沒有序號、順位與成功與否（003 FR-020）。
 */
export const StudentSnapshotSchema = z.strictObject({
  ...publicShape,
  myGroup: z.strictObject({ id: GroupIdSchema, name: z.string() }),
  /** 只有本組被接受的提交，依回合題目順序。 */
  myAnswers: z.array(MyAnswerSchema),
  showQuestionText: z.boolean(),
  /** 開關關閉時為 `null`；開啟時依回合題目順序每題一筆。 */
  questionTexts: z.array(QuestionTextSchema).nullable(),
  /** 004：只有「已結束」時是陣列，依回合題目順序每題一筆；只有成功組的答案（FR-002、R8、R9）。 */
  results: z.array(PublicQuestionResultSchema).nullable(),
});
export type StudentSnapshot = z.infer<typeof StudentSnapshotSchema>;

/**
 * 大螢幕版：公開資訊、每題已送出的組數，以及結束後的結果（FR-028；004 FR-021、FR-022）。
 * 結束前不含任何答案與組別的作答狀態，只有組數。
 */
export const ScreenSnapshotSchema = z.strictObject({
  ...publicShape,
  /** 004：每題被接受的提交數，依回合題目順序（E4-3）。 */
  submittedCounts: z.array(SubmittedCountSchema),
  /** 004：只有「已結束」時是陣列；內容與學生版相同。 */
  results: z.array(PublicQuestionResultSchema).nullable(),
});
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
  /** 003：學生送出答案；組別與活動取自連線（contracts/realtime.md）。 */
  'student:submit': (request: SubmitAnswerRequest, ack: AckCallback<{ answer: MyAnswer }>) => void;
  /** 003：老師的「顯示題目敘述」開關。 */
  'teacher:set-question-text': (request: SetQuestionTextRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
  /** 005：老師在「準備中」更改排名規則（contracts/realtime.md）。 */
  'teacher:set-ranking-rule': (request: SetRankingRuleRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
  /** 006：已結束後判錯或取消判錯（contracts/realtime.md）。 */
  'teacher:judge': (request: JudgeRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
  /** 006：倒數中延長時限。 */
  'teacher:extend-timer': (request: ExtendTimerRequest, ack: AckCallback<{ snapshot: TeacherSnapshot }>) => void;
}

/** 伺服器送給畫面的事件，依角色分成不同名稱，只送到各自的房間（002 research R-03）。 */
export interface ServerToClientEvents {
  'teacher:snapshot': (snapshot: TeacherSnapshot) => void;
  'student:snapshot': (snapshot: StudentSnapshot) => void;
  'screen:snapshot': (snapshot: ScreenSnapshot) => void;
  'teacher:presence': (presence: Presence) => void;
}
