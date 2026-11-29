import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type ExportRecord, ExportStore } from '../../../src/export/export-store';
import { PlanStore } from '../../../src/export/plan-store';
import { createLogger } from '../../../src/logger';

const record: ExportRecord = {
  schemaVersion: 1,
  activityId: '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d',
  spreadsheetId: 'sheet-1',
  sheetId: 0,
  sheetName: '學習單',
  originals: { H5: null, H6: '原本', G11: 3 },
  written: { H5: 'CPU', H6: '作業系統', G11: '0' },
  history: [{ kind: 'export', at: '2026-11-29T06:00:00.000Z', cellCount: 3 }],
};

describe('匯出備份（research R-07、D12）', () => {
  let dataDir: string;

  beforeEach(async () => {
    dataDir = await mkdtemp(join(tmpdir(), 'buzzer-export-'));
  });

  afterEach(async () => {
    await rm(dataDir, { recursive: true, force: true });
  });

  it('寫入後由新的實例讀回相同內容（重新啟動後仍在）', async () => {
    await new ExportStore(dataDir, createLogger('silent')).save(record);
    expect(await new ExportStore(dataDir, createLogger('silent')).get(record.activityId)).toEqual(record);
    const text = await readFile(join(dataDir, 'exports', `${record.activityId}.json`), 'utf8');
    expect(text.endsWith('\n')).toBe(true);
  });

  it('沒有備份時為 null；格式不正確時視為沒有備份、檔案保留', async () => {
    const store = new ExportStore(dataDir, createLogger('silent'));
    expect(await store.get(record.activityId)).toBeNull();
    await mkdir(join(dataDir, 'exports'), { recursive: true });
    const path = join(dataDir, 'exports', `${record.activityId}.json`);
    await writeFile(path, '{"schemaVersion":2}');
    expect(await store.get(record.activityId)).toBeNull();
    expect(await readFile(path, 'utf8')).toBe('{"schemaVersion":2}');
  });

  it('活動編號不是安全的檔名時拒絕', async () => {
    await expect(new ExportStore(dataDir, createLogger('silent')).get('../x')).rejects.toThrow('不能當作檔名');
  });
});

describe('預覽計畫（research R-09）', () => {
  const plan = { kind: 'export' as const, activityId: 'a1', spreadsheetId: 's', plan: { sheetName: '學習單', cells: [], skipped: [] } };

  it('取出即刪除；別的活動或種類不符時取不到', () => {
    let now = 0;
    let id = 0;
    const store = new PlanStore(() => new Date(now), () => `plan-${++id}`);
    const { id: planId, expiresAt } = store.add(plan);
    expect(expiresAt.getTime()).toBe(10 * 60_000);
    expect(store.take(planId, 'other', 'export')).toBeNull();
    expect(store.take(planId, 'a1', 'restore')).toBeNull();
    expect(store.take(planId, 'a1', 'export')).toEqual(plan);
    expect(store.take(planId, 'a1', 'export')).toBeNull();
    now = 0;
  });

  it('10 分鐘後失效', () => {
    let now = 0;
    const store = new PlanStore(() => new Date(now), () => 'p');
    store.add(plan);
    now = 10 * 60_000 - 1;
    expect(store.size).toBe(1);
    now = 10 * 60_000;
    expect(store.take('p', 'a1', 'export')).toBeNull();
  });
});
