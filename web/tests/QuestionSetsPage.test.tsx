import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { summarySample } from './helpers/preview-sample';
import { stubTeacherFetch } from './helpers/teacher';

function renderList(state?: unknown) {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/teacher/question-sets', state }]}>
      <App />
    </MemoryRouter>,
  );
}

describe('QuestionSetsPage', () => {
  it('列出名稱、題數、題組數、來源、工作表與台北時間的匯入時間', async () => {
    stubTeacherFetch(() => ({
      status: 200,
      body: {
        items: [
          summarySample(),
          summarySample({ id: '00000000-0000-4000-8000-000000000003', name: 'T3 學習單', sourceKind: 'xlsx', sourceTitle: 'T3-layout.xlsx', questionCount: 4, groupCount: 2, importedAt: '2026-10-21T16:05:00.000Z' }),
        ],
      },
    }));
    renderList();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows.map((row) => Array.from(row.children, (cell) => cell.textContent))).toEqual([
      ['名稱', '題數', '題組數', '來源', '工作表', '匯入時間'],
      ['計算機概論基礎 學習單 - 學習單', '4', '2', 'Google 試算表「計算機概論基礎 學習單」', '學習單', '2026-10-22 14:00'],
      ['T3 學習單', '4', '2', '.xlsx「T3-layout.xlsx」（舊資料）', '學習單', '2026-10-22 00:05'],
    ]);
  });

  it('沒有題目集時提供前往匯入的連結', async () => {
    stubTeacherFetch(() => ({ status: 200, body: { items: [] } }));
    renderList();
    expect(await screen.findByText(/還沒有題目集/)).toBeTruthy();
    expect(screen.getByRole('link', { name: '前往匯入學習單' }).getAttribute('href')).toBe('/teacher/import');
  });

  it('從匯入頁建立後顯示成功訊息；狀態格式不對時不顯示', async () => {
    stubTeacherFetch(() => ({ status: 200, body: { items: [summarySample()] } }));
    renderList({ createdQuestionSet: summarySample() });
    expect(await screen.findByText('已建立題目集「計算機概論基礎 學習單 - 學習單」，共 4 題。')).toBeTruthy();
  });

  it('導覽狀態不是題目集摘要時不顯示成功訊息', async () => {
    stubTeacherFetch(() => ({ status: 200, body: { items: [] } }));
    renderList({ createdQuestionSet: { name: 'x' } });
    await screen.findByText(/還沒有題目集/);
    expect(screen.queryByText(/已建立題目集/)).toBeNull();
  });

  it('載入失敗時顯示錯誤與下一步', async () => {
    stubTeacherFetch(() => ({ status: 500, body: { error: { code: 'INTERNAL_ERROR', message: '系統發生錯誤，請重新整理後再試。' } } }));
    renderList();
    expect((await screen.findByRole('alert')).textContent).toContain('系統發生錯誤，請重新整理後再試。');
    expect(screen.getByRole('button', { name: '重新載入' })).toBeTruthy();
  });
});
