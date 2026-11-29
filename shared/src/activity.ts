import { z } from 'zod';
import { RANKING_RULE_LABELS, RankingRuleIdSchema } from './fairness';
import { HeaderLayoutSchema, QuestionSchema } from './guided-notes';
import { QuestionSetNameSchema, SourceInfoSchema } from './question-set';

/**
 * 活動（002 data-model.md）：保存成 `<DATA_DIR>/activities/<id>.json`，讀檔時以這裡的 schema 驗證。
 * 003～006 在活動上加入的資料，由各自的 data-model 擴充這份定義，並視需要遞增 `schemaVersion`。
 */

/** 活動代碼使用的 31 個字元：去掉容易混淆的 0、O、1、I、L（002 research R-07）。 */
export const ACTIVITY_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ACTIVITY_CODE_LENGTH = 6;
export const ActivityCodeSchema = z.string().regex(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/, '活動代碼格式不正確');

/** 組數 2～10 組（FR-006、D6）；組名去除前後空白後 1～20 字（FR-007）。 */
export const GROUP_COUNT_MIN = 2;
export const GROUP_COUNT_MAX = 10;
export const GROUP_NAME_MAX_LENGTH = 20;

/** 階段：準備中 → 搶答中 → 已結束（D2）。 */
export const PhaseSchema = z.enum(['preparing', 'running', 'ended']);
export type Phase = z.infer<typeof PhaseSchema>;

/** 畫面上的階段名稱。 */
export const PHASE_LABELS: Readonly<Record<Phase, string>> = Object.freeze({
  preparing: '準備中',
  running: '搶答中',
  ended: '已結束',
});

export const GroupNameSchema = z
  .string()
  .trim()
  .refine((name) => name.length > 0, { message: '組名不可空白' })
  .refine((name) => [...name].length <= GROUP_NAME_MAX_LENGTH, { message: `組名最多 ${GROUP_NAME_MAX_LENGTH} 字` });

export const GroupIdSchema = z.string().regex(/^g([1-9]|10)$/, '組別編號格式不正確');

export const GroupSchema = z.object({
  /** `g1`～`g10`，依順序產生，建立後不變。 */
  id: GroupIdSchema,
  order: z.number().int().min(1).max(GROUP_COUNT_MAX),
  name: GroupNameSchema,
});
export type Group = z.infer<typeof GroupSchema>;

/** 回合（D11 擴充點）：本次只有一個回合，依題目集順序包含全部題號（FR-008）。 */
export const RoundSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().positive(),
  questionNumbers: z.array(z.number().int().positive()).min(1),
});
export type Round = z.infer<typeof RoundSchema>;

/** 老師頁面發出的操作。 */
export const TeacherBySchema = z.object({ kind: z.literal('teacher'), teacherSessionId: z.uuid() });
export type TeacherBy = z.infer<typeof TeacherBySchema>;

/** 由誰發出階段切換：老師頁面，或 006 的時間到由伺服器自動結束。 */
export const TransitionBySchema = z.discriminatedUnion('kind', [TeacherBySchema, z.object({ kind: z.literal('system'), reason: z.literal('timer') })]);
export type TransitionBy = z.infer<typeof TransitionBySchema>;

/** 006 的時限（E4-2、FR-012）：以 30 秒為單位，30 秒～60 分鐘；延長後的總時限也不超過 60 分鐘（FR-019）。 */
export const TIME_LIMIT_STEP_SECONDS = 30;
export const TIME_LIMIT_MIN_SECONDS = 30;
export const TIME_LIMIT_MAX_SECONDS = 3600;

/** 一次延長（006 data-model「Timer」）。 */
export const TimerExtensionSchema = z.object({
  /** 伺服器時間。 */
  at: z.iso.datetime(),
  addSeconds: z.number().int().positive().multipleOf(TIME_LIMIT_STEP_SECONDS),
  by: TeacherBySchema,
});
export type TimerExtension = z.infer<typeof TimerExtensionSchema>;

/**
 * 活動的時限（006 data-model「Timer」、research R-04）：在「開始」那一次保存時寫入；不限時的活動沒有這個欄位。
 * `endsAt` = `startedAt` + `limitSeconds` + 所有延長，以伺服器時間記錄。
 */
export const TimerSchema = z
  .object({
    limitSeconds: z.number().int().min(TIME_LIMIT_MIN_SECONDS).max(TIME_LIMIT_MAX_SECONDS).multipleOf(TIME_LIMIT_STEP_SECONDS),
    startedAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    extensions: z.array(TimerExtensionSchema),
  })
  .superRefine((timer, ctx) => {
    const total = timer.limitSeconds + timer.extensions.reduce((sum, extension) => sum + extension.addSeconds, 0);
    if (Date.parse(timer.endsAt) - Date.parse(timer.startedAt) !== total * 1000) {
      ctx.addIssue({ code: 'custom', message: '結束時間點必須等於開始時間加上時限與延長', path: ['endsAt'] });
    }
    if (total > TIME_LIMIT_MAX_SECONDS) {
      ctx.addIssue({ code: 'custom', message: '總時限不能超過 60 分鐘', path: ['extensions'] });
    }
    let previous = timer.startedAt;
    timer.extensions.forEach((extension, index) => {
      if (extension.at < previous) ctx.addIssue({ code: 'custom', message: '延長紀錄必須依時間排序', path: ['extensions', index, 'at'] });
      previous = extension.at;
    });
  });
export type Timer = z.infer<typeof TimerSchema>;

export const PhaseTransitionSchema = z.object({
  from: PhaseSchema,
  to: PhaseSchema,
  /** 伺服器時間（FR-023）。 */
  at: z.iso.datetime(),
  by: TransitionBySchema,
});
export type PhaseTransition = z.infer<typeof PhaseTransitionSchema>;

/** 「顯示題目敘述」的一次切換（003 data-model「QuestionTextToggle」、FR-002、D8）。 */
export const QuestionTextToggleSchema = z.object({
  /** 切換後是否顯示。 */
  show: z.boolean(),
  /** 伺服器時間。 */
  at: z.iso.datetime(),
  by: TransitionBySchema,
});
export type QuestionTextToggle = z.infer<typeof QuestionTextToggleSchema>;

/** 排名規則的一次更改（005 data-model「RankingRuleChange」）：只能在「準備中」，建立活動時的選擇不寫紀錄。 */
export const RankingRuleChangeSchema = z.object({
  from: RankingRuleIdSchema,
  to: RankingRuleIdSchema,
  /** 伺服器時間。 */
  at: z.iso.datetime(),
  by: TransitionBySchema,
});
export type RankingRuleChange = z.infer<typeof RankingRuleChangeSchema>;

/** 建立活動時複製的題目集內容；之後題目集被修改或刪除都不影響活動（spec 假設）。 */
export const ActivityQuestionSetSchema = z.object({
  /** 原題目集編號，只供查閱。 */
  id: z.uuid(),
  name: QuestionSetNameSchema,
  importedAt: z.iso.datetime(),
  source: SourceInfoSchema,
  layout: HeaderLayoutSchema,
  questions: z.array(QuestionSchema).min(1),
});
export type ActivityQuestionSet = z.infer<typeof ActivityQuestionSetSchema>;

/** 活動名稱：去除前後空白後 1～100 字（FR-005），規則與題目集名稱相同。 */
export const ActivityNameSchema = QuestionSetNameSchema;

/**
 * 活動檔的版本：002 為 1；003 加入 `questionTextToggles` 後為 2；005 加入 `rankingRule`、`rankingRuleChanges` 後為 3。
 * 讀到舊版的檔案時依序補上欄位（1 版補上空的切換紀錄、1 與 2 版補上純速度與空的更改紀錄），下一次保存時寫成 3 版
 * （003 research R-14、005 research R-01）。
 */
export const ACTIVITY_SCHEMA_VERSION = 3;

function upgradeActivity(input: unknown): unknown {
  if (typeof input !== 'object' || input === null) return input;
  let record = input as Record<string, unknown>;
  if (record.schemaVersion === 1 && !('questionTextToggles' in record)) {
    record = { ...record, schemaVersion: 2, questionTextToggles: [] };
  }
  if (record.schemaVersion === 2 && !('rankingRule' in record) && !('rankingRuleChanges' in record)) {
    record = { ...record, schemaVersion: 3, rankingRule: 'speed', rankingRuleChanges: [] };
  }
  return record;
}

const ActivityObjectSchema = z
  .object({
    schemaVersion: z.literal(ACTIVITY_SCHEMA_VERSION),
    id: z.uuid(),
    code: ActivityCodeSchema,
    name: ActivityNameSchema,
    createdAt: z.iso.datetime(),
    /** 每次保存遞增，重新啟動後延續（002 research R-04）。 */
    revision: z.number().int().positive(),
    phase: PhaseSchema,
    transitions: z.array(PhaseTransitionSchema),
    groups: z.array(GroupSchema).min(GROUP_COUNT_MIN).max(GROUP_COUNT_MAX),
    rounds: z.array(RoundSchema).min(1),
    questionSet: ActivityQuestionSetSchema,
    /** 原始 .xlsx 副本的檔名；來源是 Google 試算表或原始檔已不存在時為 `null`。 */
    sourceFile: z.string().min(1).nullable(),
    /** 「顯示題目敘述」的切換紀錄，依時間排序；目前的設定是最後一筆（003）。 */
    questionTextToggles: z.array(QuestionTextToggleSchema),
    /** 目前採用的排名規則（005 FR-001、FR-004）。 */
    rankingRule: RankingRuleIdSchema,
    /** 「準備中」更改規則的紀錄，依時間排序（005）。 */
    rankingRuleChanges: z.array(RankingRuleChangeSchema),
    /** 006：開始時設定的時限；不限時（含 002～005 的活動）沒有這個欄位，所以不升版（research R-04）。 */
    timer: TimerSchema.optional(),
  })
  .superRefine((activity, ctx) => {
    let expected: Phase = 'preparing';
    let previousAt = '';
    activity.transitions.forEach((transition, index) => {
      if (transition.from !== expected) {
        ctx.addIssue({ code: 'custom', message: `第 ${index + 1} 筆切換紀錄應該從「${PHASE_LABELS[expected]}」開始`, path: ['transitions', index, 'from'] });
      }
      if (transition.at < previousAt) {
        ctx.addIssue({ code: 'custom', message: '切換紀錄必須依時間排序', path: ['transitions', index, 'at'] });
      }
      expected = transition.to;
      previousAt = transition.at;
    });
    if (activity.phase !== expected) {
      ctx.addIssue({ code: 'custom', message: '目前階段和最後一筆切換紀錄不一致', path: ['phase'] });
    }

    const ids = new Set<string>();
    const names = new Set<string>();
    activity.groups.forEach((group, index) => {
      if (group.order !== index + 1) {
        ctx.addIssue({ code: 'custom', message: '組別必須依順序排列', path: ['groups', index, 'order'] });
      }
      if (ids.has(group.id)) {
        ctx.addIssue({ code: 'custom', message: `組別編號 ${group.id} 重複`, path: ['groups', index, 'id'] });
      }
      if (names.has(group.name)) {
        ctx.addIssue({ code: 'custom', message: `組名「${group.name}」重複`, path: ['groups', index, 'name'] });
      }
      ids.add(group.id);
      names.add(group.name);
    });

    const numbers = new Set(activity.questionSet.questions.map((question) => question.number));
    activity.rounds.forEach((round, roundIndex) => {
      round.questionNumbers.forEach((number, index) => {
        if (!numbers.has(number)) {
          ctx.addIssue({ code: 'custom', message: `第 ${number} 題不在題目集中`, path: ['rounds', roundIndex, 'questionNumbers', index] });
        }
      });
    });

    // 與目前相同的切換不寫紀錄，所以 show 依序是 true、false、true…（003 data-model）。
    let previousToggleAt = '';
    activity.questionTextToggles.forEach((toggle, index) => {
      if (toggle.show !== (index % 2 === 0)) {
        ctx.addIssue({ code: 'custom', message: '題目敘述的切換紀錄必須從「顯示」開始交替', path: ['questionTextToggles', index, 'show'] });
      }
      if (toggle.at < previousToggleAt) {
        ctx.addIssue({ code: 'custom', message: '題目敘述的切換紀錄必須依時間排序', path: ['questionTextToggles', index, 'at'] });
      }
      previousToggleAt = toggle.at;
    });

    // 排名規則的更改紀錄前後相接、最後一筆等於目前的規則，而且都在「開始」之前（005 data-model）。
    const startedAt = activity.transitions[0]?.at;
    let previousChangeAt = '';
    activity.rankingRuleChanges.forEach((change, index) => {
      const previous = activity.rankingRuleChanges[index - 1];
      if (change.from === change.to) {
        ctx.addIssue({ code: 'custom', message: '規則的更改紀錄前後不能是同一個規則', path: ['rankingRuleChanges', index, 'to'] });
      }
      if (previous !== undefined && change.from !== previous.to) {
        ctx.addIssue({ code: 'custom', message: `第 ${index + 1} 筆規則更改應該從「${RANKING_RULE_LABELS[previous.to]}」開始`, path: ['rankingRuleChanges', index, 'from'] });
      }
      if (change.at < previousChangeAt) {
        ctx.addIssue({ code: 'custom', message: '規則的更改紀錄必須依時間排序', path: ['rankingRuleChanges', index, 'at'] });
      }
      if (startedAt !== undefined && change.at > startedAt) {
        ctx.addIssue({ code: 'custom', message: '規則只能在「準備中」更改', path: ['rankingRuleChanges', index, 'at'] });
      }
      previousChangeAt = change.at;
    });
    // 時限在「開始」時寫入，開始時間等於第一筆切換紀錄（006 data-model）。
    if (activity.timer !== undefined && activity.timer.startedAt !== startedAt) {
      ctx.addIssue({ code: 'custom', message: '時限的開始時間必須等於「開始」的時間', path: ['timer', 'startedAt'] });
    }
    const lastChange = activity.rankingRuleChanges.at(-1);
    if (lastChange !== undefined && lastChange.to !== activity.rankingRule) {
      ctx.addIssue({ code: 'custom', message: '目前的規則和最後一筆更改紀錄不一致', path: ['rankingRule'] });
    }
  });

export const ActivitySchema = z.preprocess(upgradeActivity, ActivityObjectSchema);
export type Activity = z.infer<typeof ActivitySchema>;

/** 目前是否顯示題目敘述：最後一筆切換紀錄的 `show`，沒有紀錄時為關閉（FR-002）。 */
export function currentShowQuestionText(activity: Pick<Activity, 'questionTextToggles'>): boolean {
  return activity.questionTextToggles.at(-1)?.show ?? false;
}

/** 活動清單的一列（FR-011）。 */
export const ActivitySummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  code: ActivityCodeSchema,
  phase: PhaseSchema,
  createdAt: z.iso.datetime(),
  groupCount: z.number().int().positive(),
  questionCount: z.number().int().positive(),
});
export type ActivitySummary = z.infer<typeof ActivitySummarySchema>;
