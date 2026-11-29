import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { type StubResponse, stubFetch } from './helpers/fetch-stub';
import { stubTeacherFetch } from './helpers/teacher';

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

function signedIn(other: () => StubResponse = () => 'network-error') {
  stubTeacherFetch(other);
}

describe('App 路由（002 research R-10）', () => {
  it('首頁選擇身分：老師、學生、大螢幕', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1, name: '選擇身分' })).toBeTruthy();
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('link', { name: /^老師/ }).getAttribute('href')).toBe('/teacher');
    expect(main.getByRole('link', { name: /^學生/ }).getAttribute('href')).toBe('/student');
    expect(main.getByRole('link', { name: /^大螢幕/ }).getAttribute('href')).toBe('/screen');
    expect(screen.queryByRole('navigation', { name: '老師功能' })).toBeNull();
  });

  it.each(['/teacher', '/teacher/import', '/teacher/question-sets', '/teacher/no-such-page'])('%s 沒有老師憑證時只顯示 PIN 畫面', (path) => {
    stubFetch(() => 'network-error');
    renderAt(path);
    expect(screen.getByRole('heading', { level: 1, name: '輸入老師 PIN' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: '老師功能' })).toBeNull();
  });

  it('老師首頁有活動、匯入學習單與題目集的連結', async () => {
    signedIn();
    renderAt('/teacher');
    expect(await screen.findByRole('heading', { level: 1, name: '老師功能' })).toBeTruthy();
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('link', { name: '活動' }).getAttribute('href')).toBe('/teacher/activities');
    expect(main.getByRole('link', { name: '匯入學習單' }).getAttribute('href')).toBe('/teacher/import');
    expect(main.getByRole('link', { name: '題目集' }).getAttribute('href')).toBe('/teacher/question-sets');
  });

  it('老師頁面都有老師功能導覽，目前頁面標示為 current', async () => {
    signedIn(() => ({ status: 200, body: { items: [] } }));
    renderAt('/teacher/question-sets');
    const nav = within(await screen.findByRole('navigation', { name: '老師功能' }));
    expect(nav.getByRole('link', { name: '題目集' }).getAttribute('aria-current')).toBe('page');
    expect(nav.getByRole('link', { name: '匯入學習單' }).getAttribute('aria-current')).toBeNull();
    expect(nav.getByRole('link', { name: '活動' }).getAttribute('href')).toBe('/teacher/activities');
  });

  it('/teacher/import 通過 PIN 後顯示匯入頁', async () => {
    signedIn();
    renderAt('/teacher/import');
    expect(await screen.findByRole('heading', { level: 1, name: '匯入學習單' })).toBeTruthy();
  });

  it('不存在的路徑顯示找不到頁面', () => {
    renderAt('/no-such-page');
    expect(screen.getByRole('heading', { level: 1, name: '找不到這個頁面' })).toBeTruthy();
  });
});
