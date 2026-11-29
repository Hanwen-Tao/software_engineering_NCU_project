import type { WritePlan } from './write-plan';

/** 預覽保留 10 分鐘（research R-09）。 */
export const EXPORT_PLAN_TTL_MS = 10 * 60_000;

/** 還原計畫的一格（data-model「RestorePlan」）。 */
export interface RestorePlanCell {
  a1: string;
  current: string | null;
  written: string | null;
  /** 第一次匯出前的值，還原時寫回。 */
  original: string | number | boolean | null;
  modified: boolean;
}

export type StoredPlan =
  | { kind: 'export'; activityId: string; spreadsheetId: string; plan: WritePlan }
  | { kind: 'restore'; activityId: string; spreadsheetId: string; sheetName: string; cells: RestorePlanCell[] };

interface Entry {
  plan: StoredPlan;
  expiresAt: number;
}

/**
 * 記憶體中的寫回與還原計畫（research R-09）：預覽的內容就是確認時要寫入的內容，確認時不重新計算。
 * 10 分鐘後失效、取出即刪除，避免重複送出；伺服器重新啟動後全部消失，重新預覽即可。
 */
export class PlanStore {
  readonly #plans = new Map<string, Entry>();
  readonly #clock: () => Date;
  readonly #newId: () => string;
  readonly #ttlMs: number;

  constructor(clock: () => Date, newId: () => string, ttlMs = EXPORT_PLAN_TTL_MS) {
    this.#clock = clock;
    this.#newId = newId;
    this.#ttlMs = ttlMs;
  }

  add(plan: StoredPlan): { id: string; expiresAt: Date } {
    this.#removeExpired();
    const id = this.#newId();
    const expiresAt = this.#clock().getTime() + this.#ttlMs;
    this.#plans.set(id, { plan, expiresAt });
    return { id, expiresAt: new Date(expiresAt) };
  }

  /** 取出並刪除；找不到、過期、屬於別的活動或種類不符時為 `null`（不符時計畫保留）。 */
  take<K extends StoredPlan['kind']>(id: string, activityId: string, kind: K): Extract<StoredPlan, { kind: K }> | null {
    this.#removeExpired();
    const entry = this.#plans.get(id);
    if (entry === undefined || entry.plan.activityId !== activityId || entry.plan.kind !== kind) return null;
    this.#plans.delete(id);
    return entry.plan as Extract<StoredPlan, { kind: K }>;
  }

  get size(): number {
    this.#removeExpired();
    return this.#plans.size;
  }

  #removeExpired(): void {
    const now = this.#clock().getTime();
    for (const [id, entry] of this.#plans) if (entry.expiresAt <= now) this.#plans.delete(id);
  }
}
