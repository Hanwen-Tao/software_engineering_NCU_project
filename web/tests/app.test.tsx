import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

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
    expect(screen.getByRole('link', { name: '匯入學習單' }).getAttribute('href')).toBe('/teacher/import');
    expect(screen.getByRole('link', { name: '題目集' }).getAttribute('href')).toBe('/teacher/question-sets');
  });

  it('/teacher/import 顯示匯入頁', () => {
    renderAt('/teacher/import');
    expect(screen.getByRole('heading', { level: 1, name: '匯入學習單' })).toBeTruthy();
  });

  it('不存在的路徑顯示找不到頁面', () => {
    renderAt('/no-such-page');
    expect(screen.getByRole('heading', { level: 1, name: '找不到這個頁面' })).toBeTruthy();
  });
});
