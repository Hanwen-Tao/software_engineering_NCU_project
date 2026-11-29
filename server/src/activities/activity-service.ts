import {
  ACTIVITY_SCHEMA_VERSION,
  type Activity,
  type ActivityEvent,
  ActivityEventSchema,
  ActivityNameSchema,
  ActivitySchema,
  type ActivitySummary,
  type CreateActivityRequest,
  type Phase,
} from '@buzzer/shared';
import type { z } from 'zod';
import { ApiError } from '../http/api-error';
import { IMPORT_MESSAGES } from '../import/messages';
import type { Logger } from '../logger';
import type { QuestionSetRepository } from '../question-sets/question-set-repository';
import type { RandomInt } from '../random';
import type { ActivityBroadcast, BroadcastAudience, BroadcastResult } from '../realtime/broadcaster';
import type { TeacherSession } from '../teacher-auth/teacher-auth';
import { generateActivityCode, normalizeActivityCode } from './activity-code';
import type { ActivityRepository } from './activity-repository';
import { checkGroups } from './group-rules';
import { KeyedSerialQueue } from './keyed-serial-queue';
import { ACTIVITY_MESSAGES } from './messages';
import { checkTransition } from './phase-rules';
import { TIMER_MESSAGES } from '../timer/messages';
import { checkTimeLimit, isDue, startTimer } from '../timer/timer-rules';

export interface ActivityServiceDeps {
  repository: ActivityRepository;
  questionSets: QuestionSetRepository;
  clock: () => Date;
  newId: () => string;
  randomInt: RandomInt;
  logger: Logger;
  broadcaster: ActivityBroadcast;
}

/** 啟動時讀回活動的結果；`index.ts` 在終端機顯示數量與略過的檔名（002 T076）。 */
export interface ActivityLoadReport {
  loaded: number;
  /** 格式錯誤、檔名不一致或代碼重複而略過的檔名（不含內容）。 */
  skippedFiles: string[];
}

/** 記憶體中一個活動的狀態：活動與它的事件紀錄（003 data-model「記憶體中的活動狀態」）。 */
export interface ActivityState {
  readonly activity: Activity;
  /** 依序號排列，只會在最後附加。 */
  readonly events: readonly ActivityEvent[];
}

/**
 * `transact` 的 `decide` 要做的改變（003 research R-01）。一次只會有 `activity` 或 `event` 其中一個：
 * 每個操作只寫一個檔案（research R-04）。
 */
export interface ActivityChange {
  /** 新版本的活動，以 `ActivitySchema` 驗證後保存活動檔。 */
  activity?: Activity;
  /** 要附加的一筆事件，驗證後附加到事件紀錄。 */
  event?: ActivityEvent;
  /** 保存後的廣播對象；`null` 時不廣播。 */
  broadcast: BroadcastAudience | null;
}

export interface Decision<R> {
  /** `null`：什麼都不寫、不廣播。 */
  change: ActivityChange | null;
  result: R;
}

export interface TransactOutcome<R> {
  result: R;
  /** 處理完之後的狀態。 */
  state: ActivityState;
  /** 廣播器回傳的老師版快照；沒有廣播時為 `null`。 */
  broadcast: BroadcastResult | null;
}

/** 本次只有一個回合（D1、D11）。 */
const FIRST_ROUND_ID = 'r1';

/**
 * 活動的建立、查詢與狀態（002 plan）。啟動時讀回全部活動與事件紀錄放在記憶體（R-08），之後的查詢都不讀檔；
 * 修改一律「先保存再更新記憶體」，保存失敗時記憶體不變。003～006 透過 `transact()` 修改活動。
 */
export class ActivityService {
  readonly #deps: ActivityServiceDeps;
  readonly #states = new Map<string, ActivityState>();
  readonly #idByCode = new Map<string, string>();
  /** 已產生、還在保存中的代碼，避免兩個同時建立的活動拿到同一個代碼。 */
  readonly #reservedCodes = new Set<string>();
  /** 同一個活動的修改依序執行（R-06）。 */
  readonly #queue = new KeyedSerialQueue();

  constructor(deps: ActivityServiceDeps) {
    this.#deps = deps;
  }

  /** 讀回保存的全部活動與事件紀錄；開始接受連線前呼叫（R-08、003 research R-11）。 */
  async load(): Promise<ActivityLoadReport> {
    const { activities, skippedFiles } = await this.#deps.repository.loadAll();
    const skipped = [...skippedFiles];
    this.#states.clear();
    this.#idByCode.clear();
    for (const { activity, events } of activities) {
      if (this.#idByCode.has(activity.code)) {
        this.#deps.logger.warn({ id: activity.id, code: activity.code }, '活動代碼和其他活動重複，已略過');
        skipped.push(`${activity.id}.json`);
        continue;
      }
      this.#remember({ activity, events });
    }
    this.#deps.logger.info({ count: this.#states.size, skipped: skipped.length }, '已讀回活動');
    return { loaded: this.#states.size, skippedFiles: skipped };
  }

  /** 建立活動（FR-005～FR-010）：檢查組別與名稱 → 複製題目集 → 產生代碼 → 保存。 */
  async create(request: CreateActivityRequest): Promise<ActivitySummary> {
    const groupNames = checkGroups(request.groups);
    const name = request.name === undefined ? undefined : checkActivityName(request.name);
    const questionSet = await this.#deps.questionSets.get(request.questionSetId);
    if (questionSet === null) {
      throw new ApiError('QUESTION_SET_NOT_FOUND', IMPORT_MESSAGES.questionSetNotFound.message, { hint: IMPORT_MESSAGES.questionSetNotFound.hint });
    }

    const id = this.#deps.newId();
    const code = generateActivityCode((candidate) => this.#idByCode.has(candidate) || this.#reservedCodes.has(candidate), this.#deps.randomInt);
    this.#reservedCodes.add(code);
    try {
      const activity = ActivitySchema.parse({
        schemaVersion: ACTIVITY_SCHEMA_VERSION,
        id,
        code,
        name: name ?? questionSet.name,
        createdAt: this.#deps.clock().toISOString(),
        revision: 1,
        phase: 'preparing',
        transitions: [],
        groups: groupNames.map((groupName, index) => ({ id: `g${index + 1}`, order: index + 1, name: groupName })),
        rounds: [{ id: FIRST_ROUND_ID, order: 1, questionNumbers: questionSet.questions.map((question) => question.number) }],
        questionSet: {
          id: questionSet.id,
          name: questionSet.name,
          importedAt: questionSet.importedAt,
          source: questionSet.source,
          layout: questionSet.layout,
          questions: questionSet.questions,
        },
        // E4-4 `.xlsx` 備援依共同需求基準 v0.7 延期：不保存原始檔副本，欄位保留給舊資料相容。
        sourceFile: null,
        questionTextToggles: [],
        // 建立時選的規則直接是初始值，不寫更改紀錄（005 data-model「RankingRuleChange」）。
        rankingRule: request.rankingRule ?? 'speed',
        rankingRuleChanges: [],
      } satisfies Activity);
      await this.#deps.repository.save(activity);
      this.#remember({ activity, events: [] });
      this.#deps.logger.info({ id, code, groupCount: activity.groups.length, rankingRule: activity.rankingRule }, '已建立活動');
      return toActivitySummary(activity);
    } finally {
      this.#reservedCodes.delete(code);
    }
  }

  /**
   * 在該活動的依序佇列內修改活動（003 research R-01、R-03）：讀出目前狀態 → `decide` 決定要做的改變 →
   * 驗證後保存活動檔或附加事件 → 更新記憶體 → 依指定對象廣播 → 回傳 `decide` 的結果。
   * 保存失敗時記憶體不變，錯誤交給呼叫端（即時通道回覆 `INTERNAL_ERROR`）。
   * 必須同步呼叫 `queue.run()`：呼叫端收到事件後不經過 `await` 就進入佇列，處理順序才等於伺服器收到的順序。
   */
  transact<R>(activityId: string, decide: (state: ActivityState) => Decision<R>): Promise<TransactOutcome<R>> {
    return this.#queue.run(activityId, async () => {
      const state = this.getState(activityId);
      if (state === null) {
        throw new ApiError('ACTIVITY_NOT_FOUND', ACTIVITY_MESSAGES.activityNotFound.message, { hint: ACTIVITY_MESSAGES.activityNotFound.hint });
      }
      const { change, result } = decide(state);
      if (change === null) return { result, state, broadcast: null };
      const next = await this.#apply(state, change);
      this.#remember(next);
      const broadcast = change.broadcast === null ? null : this.#deps.broadcaster.broadcast(next, change.broadcast);
      return { result, state: next, broadcast };
    });
  }

  /** 驗證並保存一個改變，回傳新的狀態；不更新記憶體。 */
  async #apply(state: ActivityState, change: ActivityChange): Promise<ActivityState> {
    if (change.activity !== undefined && change.event !== undefined) {
      throw new Error('一次只能保存活動或附加事件其中一個');
    }
    if (change.activity !== undefined) {
      // 和建立時一樣先以 schema 驗證，不保存重新啟動後讀不回來的內容。
      const activity = parseOrFail(ActivitySchema, change.activity, '活動');
      await this.#deps.repository.save(activity);
      return { activity, events: state.events };
    }
    if (change.event !== undefined) {
      const expectedSeq = (state.events.at(-1)?.seq ?? 0) + 1;
      if (change.event.seq !== expectedSeq) {
        throw new Error(`事件的序號應該是 ${expectedSeq}，卻是 ${change.event.seq}`);
      }
      const event = parseOrFail(ActivityEventSchema, change.event, '事件');
      await this.#deps.repository.appendEvent(state.activity.id, event);
      return { activity: state.activity, events: [...state.events, event] };
    }
    return state;
  }

  /**
   * 切換階段（FR-020、FR-023）：在該活動的佇列內「讀目前狀態 → 檢查規則 → 組成新版本 → 保存 → 更新記憶體 → 廣播」。
   * 保存失敗時記憶體不變、不廣播，錯誤交給呼叫端回覆 `INTERNAL_ERROR`（R-08）。
   * 006：「開始」可以帶時限，和切換紀錄在同一次保存寫入（research R-04）；不帶就是不限時。
   * 自動結束的排程由呼叫端交給 `TimerService`。
   */
  async changePhase(activityId: string, to: Phase, teacher: TeacherSession, timeLimitSeconds?: number): Promise<BroadcastResult> {
    if (timeLimitSeconds !== undefined) {
      if (to !== 'running') {
        const text = TIMER_MESSAGES.timeLimitOnEnd;
        throw new ApiError('VALIDATION_ERROR', text.message, { hint: text.hint });
      }
      checkTimeLimit(timeLimitSeconds);
    }
    const outcome = await this.transact(activityId, ({ activity: current }) => {
      checkTransition(current.phase, to);
      const now = this.#deps.clock();
      const next: Activity = {
        ...current,
        revision: current.revision + 1,
        phase: to,
        transitions: [...current.transitions, { from: current.phase, to, at: now.toISOString(), by: { kind: 'teacher', teacherSessionId: teacher.sessionId } }],
        ...(timeLimitSeconds === undefined ? {} : { timer: startTimer(timeLimitSeconds, now) }),
      };
      return { change: { activity: next, broadcast: 'everyone' }, result: { from: current.phase } };
    });
    this.#deps.logger.info(
      { id: activityId, from: outcome.result.from, to, revision: outcome.state.activity.revision, ...(timeLimitSeconds === undefined ? {} : { timeLimitSeconds }) },
      '活動階段已切換',
    );
    if (outcome.broadcast === null) throw new Error('階段切換必須廣播');
    return outcome.broadcast;
  }

  /**
   * 時間到時自動結束（006 research R-06、FR-013、FR-018）：在佇列內再檢查一次。已經不是「搶答中」或沒有時限時不動（`skipped`）；
   * 延長後還沒到結束時間點時不動（`not-due`，呼叫端重新排程）。切換紀錄的時間是結束時間點、發出者是時間到，
   * 所以重新啟動後才補上的結束與正常到點的紀錄相同。
   */
  async endByTimer(activityId: string): Promise<'ended' | 'not-due' | 'skipped'> {
    const outcome = await this.transact(activityId, ({ activity: current }): Decision<'ended' | 'not-due' | 'skipped'> => {
      if (current.phase !== 'running' || current.timer === undefined) return { change: null, result: 'skipped' };
      if (!isDue(current.timer, this.#deps.clock())) return { change: null, result: 'not-due' };
      const next: Activity = {
        ...current,
        revision: current.revision + 1,
        phase: 'ended',
        transitions: [...current.transitions, { from: 'running', to: 'ended', at: current.timer.endsAt, by: { kind: 'system', reason: 'timer' } }],
      };
      return { change: { activity: next, broadcast: 'everyone' }, result: 'ended' };
    });
    if (outcome.result === 'ended') {
      this.#deps.logger.info({ id: activityId, endsAt: outcome.state.activity.timer?.endsAt, revision: outcome.state.activity.revision }, '時間到，活動已自動結束');
    }
    return outcome.result;
  }

  /** 記憶體中的全部活動狀態（006 啟動時恢復倒數使用）。 */
  allStates(): ActivityState[] {
    return [...this.#states.values()];
  }

  /** 活動清單，依建立時間由新到舊（FR-011）。 */
  list(): ActivitySummary[] {
    return [...this.#states.values()]
      .map((state) => state.activity)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
      .map(toActivitySummary);
  }

  getById(id: string): Activity | null {
    return this.#states.get(id)?.activity ?? null;
  }

  /** 活動與事件紀錄（快照與 003～006 的規則使用）。 */
  getState(id: string): ActivityState | null {
    return this.#states.get(id) ?? null;
  }

  /** 以使用者輸入的代碼查詢；先正規化（R-07）。 */
  getByCode(input: string): Activity | null {
    return this.getStateByCode(input)?.activity ?? null;
  }

  /** 以使用者輸入的代碼查詢活動與事件紀錄。 */
  getStateByCode(input: string): ActivityState | null {
    const id = this.#idByCode.get(normalizeActivityCode(input));
    return id === undefined ? null : this.getState(id);
  }

  #remember(state: ActivityState): void {
    this.#states.set(state.activity.id, state);
    this.#idByCode.set(state.activity.code, state.activity.id);
  }

  /** .xlsx 來源複製原始檔；原始檔不存在時仍建立活動，記為 `null`（R-08）。 */
}

export function toActivitySummary(activity: Activity): ActivitySummary {
  return {
    id: activity.id,
    name: activity.name,
    code: activity.code,
    phase: activity.phase,
    createdAt: activity.createdAt,
    groupCount: activity.groups.length,
    questionCount: activity.questionSet.questions.length,
  };
}

/**
 * 伺服器自己組成的內容不符合 schema 是程式錯誤：丟出一般的 `Error`（回覆 `INTERNAL_ERROR`），
 * 不是 `ZodError`，否則會被當成使用者送來的內容格式錯誤（`VALIDATION_ERROR`）。
 */
function parseOrFail<T>(schema: z.ZodType<T>, value: unknown, what: string): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new Error(`要保存的${what}不符合格式：${parsed.error.message}`);
  return parsed.data;
}

/** 活動名稱去除前後空白後 1～100 字（FR-005）。 */
function checkActivityName(input: string): string {
  const parsed = ActivityNameSchema.safeParse(input);
  if (parsed.success) return parsed.data;
  const text = input.trim().length === 0 ? ACTIVITY_MESSAGES.activityNameEmpty : ACTIVITY_MESSAGES.activityNameTooLong;
  throw new ApiError('INVALID_ACTIVITY_NAME', text.message, { hint: text.hint });
}
