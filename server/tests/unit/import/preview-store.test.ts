import { describe, expect, it } from 'vitest';
import { PreviewStore, type NewPreview } from '../../../src/import/preview-store';
import { CellGrid } from '../../../src/guided-notes/cell-grid';

function preview(id: string): NewPreview {
  const grid = new CellGrid({ sheetName: '學習單', rows: [], merges: [] });
  return {
    id,
    source: { kind: 'google', spreadsheetId: 'abc', title: '學習單', gid: null },
    workbook: { title: '學習單', sheets: [{ name: '學習單', sheetId: 0, hidden: false, grid }] },
    sheets: [{ name: '學習單', hidden: false, hasHeader: false }],
    selectedSheet: '學習單',
    result: { ok: false, layout: null, errors: [{ code: 'HEADER_NOT_FOUND', severity: 'error', message: '找不到表頭', cells: [] }], warnings: [] },
    readAt: new Date('2026-10-22T06:00:00Z'),
  };
}

function clockAt(start: string) {
  let now = new Date(start).getTime();
  return {
    clock: () => new Date(now),
    advance: (ms: number) => {
      now += ms;
    },
  };
}

const MINUTE = 60 * 1000;

describe('PreviewStore（research R-13、FR-016）', () => {
  it('30 分鐘內取得得到，到期後取不到', () => {
    const time = clockAt('2026-10-22T06:00:00Z');
    const store = new PreviewStore(time.clock);
    const added = store.add(preview('a'));
    expect(added.expiresAt.toISOString()).toBe('2026-10-22T06:30:00.000Z');

    time.advance(30 * MINUTE - 1);
    expect(store.get('a')?.id).toBe('a');
    time.advance(1);
    expect(store.get('a')).toBeNull();
  });

  it('更新（例如切換工作表）會重新計算到期時間', () => {
    const time = clockAt('2026-10-22T06:00:00Z');
    const store = new PreviewStore(time.clock);
    store.add(preview('a'));
    time.advance(20 * MINUTE);
    const updated = store.update('a', { selectedSheet: '第二單元' });
    expect(updated?.selectedSheet).toBe('第二單元');
    expect(updated?.expiresAt.toISOString()).toBe('2026-10-22T06:50:00.000Z');
    time.advance(20 * MINUTE);
    expect(store.get('a')).not.toBeNull();
  });

  it('最多保留 20 份，超過時最舊的先失效', () => {
    const time = clockAt('2026-10-22T06:00:00Z');
    const store = new PreviewStore(time.clock);
    for (let index = 1; index <= 21; index++) {
      store.add(preview(`p${index}`));
      time.advance(1000);
    }
    expect(store.get('p1')).toBeNull();
    expect(store.get('p2')?.id).toBe('p2');
    expect(store.get('p21')?.id).toBe('p21');
    expect(store.size).toBe(20);
  });

  it('最近更新過的預覽不算最舊', () => {
    const time = clockAt('2026-10-22T06:00:00Z');
    const store = new PreviewStore(time.clock, { maxEntries: 2 });
    store.add(preview('a'));
    store.add(preview('b'));
    store.update('a', { selectedSheet: '學習單' });
    store.add(preview('c'));
    expect(store.get('a')?.id).toBe('a');
    expect(store.get('b')).toBeNull();
  });

  it('移除後取不到；take 取出並移除；移除不存在的預覽不算錯誤', () => {
    const time = clockAt('2026-10-22T06:00:00Z');
    const store = new PreviewStore(time.clock);
    store.add(preview('a'));
    store.add(preview('b'));
    expect(store.remove('a')).toBe(true);
    expect(store.get('a')).toBeNull();
    expect(store.remove('a')).toBe(false);
    expect(store.take('b')?.id).toBe('b');
    expect(store.get('b')).toBeNull();
    expect(store.take('b')).toBeNull();
  });

  it('到期的預覽 update 與 take 也取不到', () => {
    const time = clockAt('2026-10-22T06:00:00Z');
    const store = new PreviewStore(time.clock);
    store.add(preview('a'));
    time.advance(31 * MINUTE);
    expect(store.update('a', { selectedSheet: 'x' })).toBeNull();
    expect(store.take('a')).toBeNull();
  });
});
