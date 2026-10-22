import {
  type Activity,
  ActivityNameSchema,
  ActivitySchema,
  type ActivitySummary,
  type CreateActivityRequest,
} from '@buzzer/shared';
import { ApiError } from '../http/api-error';
import { IMPORT_MESSAGES } from '../import/messages';
import type { Logger } from '../logger';
import type { QuestionSetRepository } from '../question-sets/question-set-repository';
import type { RandomInt } from '../random';
import { generateActivityCode, normalizeActivityCode } from './activity-code';
import type { ActivityRepository } from './activity-repository';
import { checkGroups } from './group-rules';
import { ACTIVITY_MESSAGES } from './messages';

export interface ActivityServiceDeps {
  repository: ActivityRepository;
  questionSets: QuestionSetRepository;
  clock: () => Date;
  newId: () => string;
  randomInt: RandomInt;
  logger: Logger;
}

/** 本次只有一個回合（D1、D11）。 */
const FIRST_ROUND_ID = 'r1';

/**
 * 活動的建立、查詢與狀態（002 plan）。啟動時讀回全部活動放在記憶體（R-08），之後的查詢都不讀檔；
 * 修改一律「先保存再更新記憶體」，保存失敗時記憶體不變。003～006 透過這個服務修改活動。
 */
export class ActivityService {
  readonly #deps: ActivityServiceDeps;
  readonly #byId = new Map<string, Activity>();
  readonly #idByCode = new Map<string, string>();
  /** 已產生、還在保存中的代碼，避免兩個同時建立的活動拿到同一個代碼。 */
  readonly #reservedCodes = new Set<string>();

  constructor(deps: ActivityServiceDeps) {
    this.#deps = deps;
  }

  /** 讀回保存的全部活動；開始接受連線前呼叫（R-08）。 */
  async load(): Promise<void> {
    const activities = await this.#deps.repository.loadAll();
    this.#byId.clear();
    this.#idByCode.clear();
    for (const activity of activities) {
      if (this.#idByCode.has(activity.code)) {
        this.#deps.logger.warn({ id: activity.id, code: activity.code }, '活動代碼和其他活動重複，已略過');
        continue;
      }
      this.#remember(activity);
    }
    this.#deps.logger.info({ count: this.#byId.size }, '已讀回活動');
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
      const sourceFile = await this.#copySourceFile(id, questionSet.id, questionSet.source.kind);
      const activity = ActivitySchema.parse({
        schemaVersion: 1,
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
        sourceFile,
      } satisfies Activity);
      await this.#deps.repository.save(activity);
      this.#remember(activity);
      this.#deps.logger.info({ id, code, groupCount: activity.groups.length }, '已建立活動');
      return toActivitySummary(activity);
    } finally {
      this.#reservedCodes.delete(code);
    }
  }

  /** 活動清單，依建立時間由新到舊（FR-011）。 */
  list(): ActivitySummary[] {
    return [...this.#byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)).map(toActivitySummary);
  }

  getById(id: string): Activity | null {
    return this.#byId.get(id) ?? null;
  }

  /** 以使用者輸入的代碼查詢；先正規化（R-07）。 */
  getByCode(input: string): Activity | null {
    const id = this.#idByCode.get(normalizeActivityCode(input));
    return id === undefined ? null : this.getById(id);
  }

  #remember(activity: Activity): void {
    this.#byId.set(activity.id, activity);
    this.#idByCode.set(activity.code, activity.id);
  }

  /** .xlsx 來源複製原始檔；原始檔不存在時仍建立活動，記為 `null`（R-08）。 */
  async #copySourceFile(activityId: string, questionSetId: string, kind: 'google' | 'xlsx'): Promise<string | null> {
    if (kind !== 'xlsx') return null;
    const data = await this.#deps.questionSets.getSourceFile(questionSetId);
    if (data === null) {
      this.#deps.logger.warn({ activityId, questionSetId }, '題目集的原始 .xlsx 不存在，活動不保存原始檔副本');
      return null;
    }
    return this.#deps.repository.saveSourceFile(activityId, data);
  }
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

/** 活動名稱去除前後空白後 1～100 字（FR-005）。 */
function checkActivityName(input: string): string {
  const parsed = ActivityNameSchema.safeParse(input);
  if (parsed.success) return parsed.data;
  const text = input.trim().length === 0 ? ACTIVITY_MESSAGES.activityNameEmpty : ACTIVITY_MESSAGES.activityNameTooLong;
  throw new ApiError('INVALID_ACTIVITY_NAME', text.message, { hint: text.hint });
}
