import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { stubFetch } from './helpers/fetch-stub';

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App 路由骨架', () => {
  it('首頁有匯入學習單與題目集的連結', () => {
    renderAt('/');
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('link', { name: '匯入學習單' }).getAttribute('href')).toBe('/teacher/import');
    expect(main.getByRole('link', { name: '題目集' }).getAttribute('href')).toBe('/teacher/question-sets');
  });

  it('每一頁都有老師功能導覽，目前頁面標示為 current', () => {
    stubFetch(() => ({ status: 200, body: { items: [] } }));
    renderAt('/teacher/question-sets');
    const nav = within(screen.getByRole('navigation', { name: '老師功能' }));
    expect(nav.getByRole('link', { name: '題目集' }).getAttribute('aria-current')).toBe('page');
    expect(nav.getByRole('link', { name: '匯入學習單' }).getAttribute('aria-current')).toBeNull();
  });

  it('/teacher/import 顯示匯入頁', () => {
    stubFetch(() => 'network-error');
    renderAt('/teacher/import');
    expect(screen.getByRole('heading', { level: 1, name: '匯入學習單' })).toBeTruthy();
  });

  it('不存在的路徑顯示找不到頁面', () => {
    renderAt('/no-such-page');
    expect(screen.getByRole('heading', { level: 1, name: '找不到這個頁面' })).toBeTruthy();
  });
});
