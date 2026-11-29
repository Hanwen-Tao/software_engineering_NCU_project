import type { ExportPreview, ExportStatus, RestorePreview } from '@buzzer/shared';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExportPanel } from '../src/pages/teacher/ExportPanel';
import { ACTIVITY_ID } from './helpers/activity-sample';
import { type StubRequest, type StubResponse, apiError } from './helpers/fetch-stub';
import { TEST_TEACHER_TOKEN, stubTeacherFetch } from './helpers/teacher';

const BASE = `/api/teacher/activities/${ACTIVITY_ID}`;

function status(overrides: Partial<ExportStatus> = {}): ExportStatus {
  return {
    available: true,
    reason: null,
    message: null,
    serviceAccountEmail: 'quiz@example.iam.gserviceaccount.com',
    spreadsheetTitle: '計算機概論基礎 學習單',
    sheetName: '學習單',
    canRestore: false,
    history: [],
    ...overrides,
  };
}

const preview: ExportPreview = {
  planId: 'plan-1',
  expiresAt: '2026-11-29T06:10:00.000Z',
  spreadsheetTitle: '計算機概論基礎 學習單',
  sheetName: '學習單',
  cells: [
    { a1: 'H5', questionNumber: 1, subQuestionOrder: 1, label: '（1）', current: null, next: 'CPU', overwrites: false },
    { a1: 'H6', questionNumber: 1, subQuestionOrder: 2, label: '（2）', current: '老師的筆記', next: '作業系統', overwrites: true },
  ],
  skipped: [{ questionNumber: 4, reason: '沒有組別送出' }],
};

const restorePreview: RestorePreview = {
  planId: 'restore-1',
  expiresAt: '2026-11-29T06:10:00.000Z',
  spreadsheetTitle: '計算機概論基礎 學習單',
  sheetName: '學習單',
  cells: [
    { a1: 'H5', current: 'CPU（改過）', written: 'CPU', original: null, modified: true },
    { a1: 'H6', current: '作業系統', written: '作業系統', original: '老師的筆記', modified: false },
  ],
  modifiedCount: 1,
};

function setup(handler: (request: StubRequest) => StubResponse | undefined) {
  return stubTeacherFetch((request) => handler(request) ?? { status: 404, body: { error: { code: 'NOT_FOUND', message: request.path } } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('老師的匯出區（004 US2、US3）', () => {
  it('匯出預覽列出作答格、目前內容、即將寫入與「會覆蓋」，以及不寫入的題目；確認後顯示寫入的格數', async () => {
    let restorable = false;
    const { requests } = setup((request) => {
      if (request.path === `${BASE}/export`) return { status: 200, body: { status: status({ canRestore: restorable }) } };
      if (request.path === `${BASE}/export/preview`) return { status: 200, body: { preview } };
      if (request.path === `${BASE}/export/confirm`) {
        restorable = true;
        return { status: 200, body: { result: { cellCount: 2, at: '2026-11-29T06:01:00.000Z' } } };
      }
      return undefined;
    });
    render(<ExportPanel activityId={ACTIVITY_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: '匯出到試算表' }));
    const region = await screen.findByRole('region', { name: '寫入預覽' });
    const rows = within(region).getAllByRole('row').map((row) => row.textContent);
    expect(rows[1]).toContain('H5');
    expect(rows[1]).toContain('（空白）');
    expect(rows[1]).toContain('CPU');
    expect(rows[2]).toContain('老師的筆記');
    expect(rows[2]).toContain('會覆蓋原本的內容');
    expect(within(region).getByRole('list', { name: '不會寫入的題目' }).textContent).toContain('第 4 題：沒有組別送出');

    fireEvent.click(within(region).getByRole('button', { name: '確認寫入' }));
    expect(await screen.findByText(/已寫入 2 格/)).toBeTruthy();
    expect(requests.find((request) => request.path === `${BASE}/export/confirm`)?.body).toEqual({ planId: 'plan-1' });
    expect(requests.every((request) => request.authorization === `Bearer ${TEST_TEACHER_TOKEN}`)).toBe(true);
    expect(await screen.findByRole('button', { name: '還原' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: '寫入預覽' })).toBeNull();
  });

  it('寫入失敗：顯示原因，重新讀取狀態後出現「還原」', async () => {
    let restorable = false;
    setup((request) => {
      if (request.path === `${BASE}/export`) return { status: 200, body: { status: status({ canRestore: restorable }) } };
      if (request.path === `${BASE}/export/preview`) return { status: 200, body: { preview } };
      if (request.path === `${BASE}/export/confirm`) {
        restorable = true;
        return apiError(502, 'EXPORT_WRITE_FAILED', '寫入 Google 試算表失敗，寫入可能沒有完成。', '或按「還原」回到匯出前的內容。');
      }
      return undefined;
    });
    render(<ExportPanel activityId={ACTIVITY_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: '匯出到試算表' }));
    fireEvent.click(within(await screen.findByRole('region', { name: '寫入預覽' })).getByRole('button', { name: '確認寫入' }));
    expect((await screen.findByRole('alert')).textContent).toContain('寫入 Google 試算表失敗');
    expect(await screen.findByRole('button', { name: '還原' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: '寫入預覽' })).toBeNull();
  });

  it('第一次讀取匯出狀態失敗：可以按「重新讀取匯出狀態」', async () => {
    let calls = 0;
    setup((request) => {
      if (request.path !== `${BASE}/export`) return undefined;
      calls += 1;
      return calls === 1 ? apiError(503, 'GOOGLE_UNAVAILABLE', '暫時無法連線。', '請稍後再試。') : { status: 200, body: { status: status() } };
    });
    render(<ExportPanel activityId={ACTIVITY_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: '重新讀取匯出狀態' }));
    expect(await screen.findByRole('button', { name: '匯出到試算表' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('版面和匯入時不同：列出每一處差異，沒有確認按鈕', async () => {
    setup((request) => {
      if (request.path === `${BASE}/export`) return { status: 200, body: { status: status() } };
      if (request.path === `${BASE}/export/preview`) {
        return apiError(409, 'EXPORT_MISMATCH', '試算表的版面和匯入時不同（1 處），已停止匯出，試算表沒有任何改變。', '請把試算表改回匯入時的版面。', {
          differences: [{ questionNumber: 1, cell: 'B5', message: '第 1 題的題號格：匯入時是 B5，現在是 B6。' }],
        });
      }
      return undefined;
    });
    render(<ExportPanel activityId={ACTIVITY_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: '匯出到試算表' }));
    expect((await screen.findByRole('list', { name: '試算表的版面和匯入時不同' })).textContent).toContain('第 1 題的題號格：匯入時是 B5，現在是 B6。');
    expect(screen.getByRole('alert').textContent).toContain('已停止匯出');
    expect(screen.queryByRole('button', { name: '確認寫入' })).toBeNull();
  });

  it('還原預覽標出匯出後被修改的格子；確認後顯示還原的格數', async () => {
    setup((request) => {
      if (request.path === `${BASE}/export`) return { status: 200, body: { status: status({ canRestore: true }) } };
      if (request.path === `${BASE}/restore/preview`) return { status: 200, body: { preview: restorePreview } };
      if (request.path === `${BASE}/restore/confirm`) return { status: 200, body: { result: { cellCount: 2, at: '2026-11-29T06:02:00.000Z' } } };
      return undefined;
    });
    render(<ExportPanel activityId={ACTIVITY_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: '還原' }));
    const region = await screen.findByRole('region', { name: '還原預覽' });
    expect(region.textContent).toContain('有 1 格在匯出後被修改過');
    const rows = within(region).getAllByRole('row').map((row) => row.textContent);
    expect(rows[1]).toContain('匯出後被修改');
    expect(rows[2]).not.toContain('匯出後被修改');
    fireEvent.click(within(region).getByRole('button', { name: '確認還原' }));
    expect(await screen.findByText('已還原 2 格。')).toBeTruthy();
  });

  it('題目集來自 .xlsx：說明原因，只保留「下載 CSV」', async () => {
    setup((request) =>
      request.path === `${BASE}/export`
        ? { status: 200, body: { status: status({ available: false, reason: 'NOT_GOOGLE', message: '這個活動的題目集不是從 Google 試算表匯入的。.xlsx 備援依共同需求基準 v0.7 延期', spreadsheetTitle: null, sheetName: null }) } }
        : undefined,
    );
    render(<ExportPanel activityId={ACTIVITY_ID} />);
    expect(await screen.findByText(/延期/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: '匯出到試算表' })).toBeNull();
    expect(screen.getByRole('button', { name: '下載 CSV' })).toBeTruthy();
  });

  it('伺服器沒有設定 Google 服務帳號：說明原因，沒有匯出與還原，仍可下載 CSV', async () => {
    setup((request) =>
      request.path === `${BASE}/export`
        ? { status: 200, body: { status: status({ available: false, reason: 'GOOGLE_DISABLED', message: '伺服器沒有設定 Google 服務帳號，不能匯出到試算表；仍可以下載 CSV。', canRestore: false }) } }
        : undefined,
    );
    render(<ExportPanel activityId={ACTIVITY_ID} />);
    expect(await screen.findByText(/沒有設定 Google 服務帳號/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: '匯出到試算表' })).toBeNull();
    expect(screen.queryByRole('button', { name: '還原' })).toBeNull();
    expect(screen.getByRole('button', { name: '下載 CSV' })).toBeTruthy();
  });

  it('006：快照的版本號改變時重新讀取狀態，匯出後結果有變更時提醒重新匯出（006 FR-010）', async () => {
    let changed = false;
    const requests: string[] = [];
    setup((request) => {
      if (request.path !== `${BASE}/export`) return undefined;
      requests.push(request.path);
      return { status: 200, body: { status: status({ canRestore: true, ...(changed ? { resultsChangedSinceExport: true as const } : {}) }) } };
    });
    const view = render(<ExportPanel activityId={ACTIVITY_ID} revision={10} />);
    expect(await screen.findByRole('button', { name: '匯出到試算表' })).toBeTruthy();
    expect(screen.queryByText(/請重新匯出/)).toBeNull();
    changed = true;
    view.rerender(<ExportPanel activityId={ACTIVITY_ID} revision={11} />);
    expect(await screen.findByText('匯出之後結果有變更（判錯或取消判錯），試算表裡還是舊的結果。請重新匯出。')).toBeTruthy();
    expect(requests).toHaveLength(2);
  });

  it('下載 CSV：帶老師憑證取得檔案，以伺服器的檔名另存', async () => {
    const saved: string[] = [];
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:csv', revokeObjectURL: () => undefined }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      saved.push(this.download);
    });
    const fetchStub = setup((request) => (request.path === `${BASE}/export` ? { status: 200, body: { status: status() } } : undefined));
    // CSV 不是 JSON，另外以原生 Response 回覆。
    const original = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/results.csv')) {
        fetchStub.requests.push({ method: 'GET', path: String(input), body: null, authorization: new Headers(init?.headers).get('Authorization') });
        return new Response('﻿題號\r\n', { status: 200, headers: { 'Content-Disposition': `attachment; filename="results.csv"; filename*=UTF-8''${encodeURIComponent('計概-結果.csv')}` } });
      }
      return original(input, init);
    });
    render(<ExportPanel activityId={ACTIVITY_ID} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '下載 CSV' }));
    });
    await waitFor(() => expect(saved).toEqual(['計概-結果.csv']));
    expect(fetchStub.requests.find((request) => request.path.endsWith('/results.csv'))?.authorization).toBe(`Bearer ${TEST_TEACHER_TOKEN}`);
    click.mockRestore();
  });
});
