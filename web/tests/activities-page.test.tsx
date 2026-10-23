import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { activitySummary } from './helpers/activity-sample';
import { stubTeacherFetch } from './helpers/teacher';

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/teacher/activities']}>
      <App />
    </MemoryRouter>,
  );
}

describe('ActivitiesPage（FR-011）', () => {
  it('清單顯示名稱、代碼、階段、組數、題數與台北時間的建立時間，依伺服器的順序（最新的在前）', async () => {
    stubTeacherFetch(() => ({
      status: 200,
      body: {
        activities: [
          activitySummary({ id: '8e2a4d3b-6c7f-4b9a-8d1e-2f3a4b5c6d7e', name: '第二週', code: 'P3R8ST', phase: 'running', createdAt: '2026-11-03T16:05:00.000Z', groupCount: 6 }),
          activitySummary(),
        ],
      },
    }));
    renderPage();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows.map((row) => Array.from(row.children, (cell) => cell.textContent))).toEqual([
      ['名稱', '代碼', '階段', '組數', '題數', '建立時間'],
      ['第二週', 'P3R8ST', '搶答中', '6', '4', '2026-11-04 00:05'],
      ['計算機概論學習單', 'K7M2QX', '準備中', '4', '4', '2026-11-03 14:00'],
    ]);
    expect(within(table).getByRole('link', { name: '第二週' }).getAttribute('href')).toBe('/teacher/activities/8e2a4d3b-6c7f-4b9a-8d1e-2f3a4b5c6d7e');
  });

  it('沒有活動時顯示說明與建立活動按鈕', async () => {
    stubTeacherFetch(() => ({ status: 200, body: { activities: [] } }));
    renderPage();
    expect(await screen.findByText(/還沒有活動/)).toBeTruthy();
    expect(screen.getByRole('link', { name: '建立活動' }).getAttribute('href')).toBe('/teacher/activities/new');
  });

  it('載入失敗時顯示錯誤與重新載入', async () => {
    stubTeacherFetch(() => ({ status: 500, body: { error: { code: 'INTERNAL_ERROR', message: '系統發生錯誤，請重新整理後再試。' } } }));
    renderPage();
    expect((await screen.findByRole('alert')).textContent).toContain('系統發生錯誤');
    expect(screen.getByRole('button', { name: '重新載入' })).toBeTruthy();
  });
});
