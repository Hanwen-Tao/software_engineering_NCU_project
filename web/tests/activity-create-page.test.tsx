import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { activitySummary } from './helpers/activity-sample';
import { fakeSocketFactory } from './helpers/fake-socket';
import { apiError } from './helpers/fetch-stub';
import { summarySample } from './helpers/preview-sample';
import { stubTeacherFetch } from './helpers/teacher';

const factory = fakeSocketFactory();
vi.mock('../src/realtime/socket', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/realtime/socket')>()),
  createSocket: (auth?: { teacherToken: string }) => factory.createSocket(auth),
}));

const SET_A = summarySample({ id: '00000000-0000-4000-8000-00000000000a', name: 'T2-group - 學習單', questionCount: 4 });
const SET_B = summarySample({ id: '00000000-0000-4000-8000-00000000000b', name: '第三週學習單', questionCount: 6 });

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/teacher/activities/new']}>
      <App />
    </MemoryRouter>,
  );
}

const groupInputs = () => screen.getAllByLabelText(/^第 \d+ 組的名稱$/u) as HTMLInputElement[];

describe('ActivityCreatePage（FR-005～FR-008）', () => {
  it('題目集選單列出題目集；活動名稱預設為選擇的題目集名稱，換題目集時跟著換', async () => {
    stubTeacherFetch(() => ({ status: 200, body: { items: [SET_A, SET_B] } }));
    renderPage();
    const select = (await screen.findByLabelText('題目集')) as HTMLSelectElement;
    expect(Array.from(select.options, (option) => option.textContent)).toEqual(['T2-group - 學習單（4 題）', '第三週學習單（6 題）']);
    const name = screen.getByLabelText('活動名稱') as HTMLInputElement;
    expect(name.value).toBe('T2-group - 學習單');
    fireEvent.change(select, { target: { value: SET_B.id } });
    expect(name.value).toBe('第三週學習單');
  });

  it('老師改過活動名稱後，換題目集不覆蓋', async () => {
    stubTeacherFetch(() => ({ status: 200, body: { items: [SET_A, SET_B] } }));
    renderPage();
    const name = (await screen.findByLabelText('活動名稱')) as HTMLInputElement;
    fireEvent.change(name, { target: { value: '自己取的名稱' } });
    fireEvent.change(screen.getByLabelText('題目集'), { target: { value: SET_B.id } });
    expect(name.value).toBe('自己取的名稱');
  });

  it('預設 4 組「第 1 組」～「第 4 組」；可以新增與刪除，少於 2 組不能刪、10 組不能加', async () => {
    stubTeacherFetch(() => ({ status: 200, body: { items: [SET_A] } }));
    renderPage();
    await screen.findByLabelText('題目集');
    expect(groupInputs().map((input) => input.value)).toEqual(['第 1 組', '第 2 組', '第 3 組', '第 4 組']);

    fireEvent.click(screen.getByRole('button', { name: '刪除第 2 組' }));
    expect(groupInputs().map((input) => input.value)).toEqual(['第 1 組', '第 3 組', '第 4 組']);
    fireEvent.click(screen.getByRole('button', { name: '新增一組' }));
    expect(groupInputs().map((input) => input.value)).toEqual(['第 1 組', '第 3 組', '第 4 組', '第 2 組']);

    const add = screen.getByRole('button', { name: '新增一組' }) as HTMLButtonElement;
    while (!add.disabled) fireEvent.click(add);
    expect(groupInputs()).toHaveLength(10);

    for (let count = 10; count > 2; count -= 1) fireEvent.click(screen.getByRole('button', { name: `刪除第 ${count} 組` }));
    expect(groupInputs()).toHaveLength(2);
    expect((screen.getByRole('button', { name: '刪除第 1 組' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/目前 2 組/)).toBeTruthy();
  });

  it('伺服器回傳 INVALID_GROUP_NAME 時顯示訊息，並標示對應的組別', async () => {
    stubTeacherFetch((request) =>
      request.method === 'POST'
        ? apiError(422, 'INVALID_GROUP_NAME', '第 3 組的名稱和第 1 組重複。', '請把每一組的名稱改成不同的文字。', { groupIndex: 2, reason: 'duplicate', duplicateOfIndex: 0 })
        : { status: 200, body: { items: [SET_A] } },
    );
    renderPage();
    await screen.findByLabelText('題目集');
    fireEvent.change(groupInputs()[2]!, { target: { value: '第 1 組' } });
    fireEvent.click(screen.getByRole('button', { name: '建立活動' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('第 3 組的名稱和第 1 組重複。');
    expect(alert.textContent).toContain('請把每一組的名稱改成不同的文字。');
    expect(groupInputs().map((input) => input.getAttribute('aria-invalid'))).toEqual(['false', 'false', 'true', 'false']);
  });

  it('沒有任何題目集時提示先匯入，並提供前往匯入頁的連結', async () => {
    stubTeacherFetch(() => ({ status: 200, body: { items: [] } }));
    renderPage();
    expect(await screen.findByText(/請先匯入學習單，建立題目集/)).toBeTruthy();
    expect(screen.getByRole('link', { name: '前往匯入學習單' }).getAttribute('href')).toBe('/teacher/import');
    expect(screen.queryByRole('button', { name: '建立活動' })).toBeNull();
  });

  it('建立成功後送出選擇的內容，並前往控制頁', async () => {
    const created = activitySummary();
    const { requests } = stubTeacherFetch((request) => (request.method === 'POST' ? { status: 201, body: { activity: created } } : { status: 200, body: { items: [SET_A] } }));
    renderPage();
    await screen.findByLabelText('題目集');
    fireEvent.change(screen.getByLabelText('活動名稱'), { target: { value: '第三週搶答' } });
    fireEvent.click(screen.getByRole('button', { name: '建立活動' }));
    expect(await screen.findByText('正在取得活動狀態…')).toBeTruthy();
    expect(requests.find((request) => request.method === 'POST')?.body).toEqual({
      questionSetId: SET_A.id,
      name: '第三週搶答',
      groups: ['第 1 組', '第 2 組', '第 3 組', '第 4 組'],
      rankingRule: 'speed',
    });
    expect(within(screen.getByRole('main')).queryByRole('button', { name: '建立活動' })).toBeNull();
  });
});

describe('ActivityCreatePage 的排名規則（005 FR-001、FR-005）', () => {
  const ruleGroup = () => screen.getByRole('group', { name: '排名規則' });
  const radio = (name: RegExp) => within(ruleGroup()).getByRole('radio', { name }) as HTMLInputElement;

  it('預設選「純速度」；說明均分上限每組最多成功幾題，隨題目集題數與組數即時改變', async () => {
    stubTeacherFetch(() => ({ status: 200, body: { items: [SET_A, SET_B] } }));
    renderPage();
    await screen.findByLabelText('題目集');
    expect(radio(/^純速度/u).checked).toBe(true);
    expect(radio(/^均分上限/u).checked).toBe(false);
    // T2（4 題）4 組：⌈4 ÷ 4⌉ = 1。
    expect(ruleGroup().textContent).toContain('每組最多成功 1 題');

    fireEvent.click(radio(/^均分上限/u));
    expect(radio(/^均分上限/u).checked).toBe(true);
    // 2 組：⌈4 ÷ 2⌉ = 2；3 組：⌈4 ÷ 3⌉ = 2；5 組：⌈4 ÷ 5⌉ = 1。
    fireEvent.click(screen.getByRole('button', { name: '刪除第 4 組' }));
    expect(ruleGroup().textContent).toContain('每組最多成功 2 題');
    fireEvent.click(screen.getByRole('button', { name: '刪除第 3 組' }));
    expect(ruleGroup().textContent).toContain('每組最多成功 2 題');
    for (let count = 0; count < 3; count += 1) fireEvent.click(screen.getByRole('button', { name: '新增一組' }));
    expect(ruleGroup().textContent).toContain('每組最多成功 1 題');
    // 換成 6 題的題目集、5 組：⌈6 ÷ 5⌉ = 2。
    fireEvent.change(screen.getByLabelText('題目集'), { target: { value: SET_B.id } });
    expect(ruleGroup().textContent).toContain('每組最多成功 2 題');
  });

  it('選「均分上限」後建立：請求帶 rankingRule: cap', async () => {
    const { requests } = stubTeacherFetch((request) =>
      request.method === 'POST' ? { status: 201, body: { activity: activitySummary() } } : { status: 200, body: { items: [SET_A] } },
    );
    renderPage();
    await screen.findByLabelText('題目集');
    fireEvent.click(radio(/^均分上限/u));
    fireEvent.click(screen.getByRole('button', { name: '建立活動' }));
    expect(await screen.findByText('正在取得活動狀態…')).toBeTruthy();
    expect(requests.find((request) => request.method === 'POST')?.body).toMatchObject({ rankingRule: 'cap' });
  });
});
