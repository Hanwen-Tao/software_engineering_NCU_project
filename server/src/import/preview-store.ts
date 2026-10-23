import { PREVIEW_TTL_MS, type ParseResult } from '@buzzer/shared';
import type { WorkbookSnapshot } from '../guided-notes/source';

export type PreviewSource =
  | { kind: 'google'; spreadsheetId: string; title: string; gid: number | null }
  /** `data` 是上傳的原始檔案，建立題目集時另存成 `<id>.source.xlsx`（FR-022）。 */
  | { kind: 'xlsx'; fileName: string; title: string; data: Buffer };

/** 伺服器內部的匯入預覽（data-model.md 的 PendingPreview），只存在記憶體。 */
export interface PendingPreview {
  id: string;
  source: PreviewSource;
  /** 讀取來源當下的快照；切換工作表時以快照重新解析，不再連線。 */
  workbook: WorkbookSnapshot;
  sheets: { name: string; hidden: boolean; hasHeader: boolean }[];
  selectedSheet: string;
  result: ParseResult;
  readAt: Date;
  expiresAt: Date;
}

export type NewPreview = Omit<PendingPreview, 'expiresAt'>;

export interface PreviewStoreOptions {
  ttlMs?: number;
  maxEntries?: number;
}

/**
 * 未確認的匯入預覽（research R-13、FR-016）：保留 30 分鐘、同時最多 20 份，超過時最久沒有使用的先失效。
 * 時間一律透過注入的 clock 取得（plan「全專案共用約定」第 3 點）。伺服器重新啟動後全部消失。
 */
export class PreviewStore {
  private readonly clock: () => Date;
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  /** Map 保持插入順序：最前面的是最久沒有使用的。 */
  private readonly previews = new Map<string, PendingPreview>();

  constructor(clock: () => Date, options: PreviewStoreOptions = {}) {
    this.clock = clock;
    this.ttlMs = options.ttlMs ?? PREVIEW_TTL_MS;
    this.maxEntries = options.maxEntries ?? 20;
  }

  get size(): number {
    this.removeExpired();
    return this.previews.size;
  }

  add(preview: NewPreview): PendingPreview {
    this.removeExpired();
    const stored = { ...preview, expiresAt: this.expiry() };
    this.previews.delete(preview.id);
    this.previews.set(preview.id, stored);
    while (this.previews.size > this.maxEntries) {
      const oldest = this.previews.keys().next().value;
      if (oldest === undefined) break;
      this.previews.delete(oldest);
    }
    return stored;
  }

  get(id: string): PendingPreview | null {
    this.removeExpired();
    return this.previews.get(id) ?? null;
  }

  /** 更新預覽（例如切換工作表），並重新計算到期時間。 */
  update(id: string, changes: Partial<Pick<PendingPreview, 'selectedSheet' | 'result'>>): PendingPreview | null {
    const current = this.get(id);
    if (current === null) return null;
    const updated = { ...current, ...changes, expiresAt: this.expiry() };
    this.previews.delete(id);
    this.previews.set(id, updated);
    return updated;
  }

  /** 取出並移除；用在建立題目集，同一個預覽不能建立兩次。 */
  take(id: string): PendingPreview | null {
    const current = this.get(id);
    if (current !== null) this.previews.delete(id);
    return current;
  }

  remove(id: string): boolean {
    return this.previews.delete(id);
  }

  private expiry(): Date {
    return new Date(this.clock().getTime() + this.ttlMs);
  }

  private removeExpired(): void {
    const now = this.clock().getTime();
    for (const [id, preview] of this.previews) {
      if (preview.expiresAt.getTime() <= now) this.previews.delete(id);
    }
  }
}
