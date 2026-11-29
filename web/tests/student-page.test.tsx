import type { StudentSnapshot } from '@buzzer/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { readStudentIdentity, writeStudentIdentity } from '../src/session/tab-storage';
import { ACTIVITY_ID } from './helpers/activity-sample';
import { type FakeSocket, fakeSocketFactory } from './helpers/fake-socket';
import { apiError, stubFetch } from './helpers/fetch-stub';

const factory = fakeSocketFactory();
vi.mock('../src/realtime/socket', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/realtime/socket')>()),
  createSocket: (auth?: { teacherToken: string }) => factory.createSocket(auth),
}));

beforeEach(() => {
  factory.sockets.length = 0;
});

const GROUPS = [1, 2, 3, 4].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` }));
const ACTIVITY = { activityId: ACTIVITY_ID, code: 'K7M2QX', name: '計算機概論學習單', phase: 'preparing', groups: GROUPS };

function studentSnapshot(groupId: string, overrides: Partial<StudentSnapshot> = {}): StudentSnapshot {
  const group = GROUPS.find((item) => item.id === groupId) ?? GROUPS[0]!;
  return {
    activityId: ACTIVITY_ID,
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'preparing',
    groups: GROUPS,
    round: { id: 'r1', questions: [{ number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] }] },
    rankingRule: { id: 'speed', cap: null },
    revision: 1,
    serverTime: '2026-11-03T06:00:00.000Z',
    myGroup: { id: group.id, name: group.name },
    myAnswers: [],
    showQuestionText: false,
    questionTexts: null,
    results: null,
    ...overrides,
  };
}

/** 假的伺服器回覆：student:join 依組別回覆學生版快照；student:leave 回覆成功。 */
const joinOk = async (event: string, payload: unknown) => {
  if (event === 'student:leave') return { ok: true };
  const { groupId } = payload as { groupId: string };
  return { ok: true, activityId: ACTIVITY_ID, group: { id: groupId, name: `第 ${groupId.slice(1)} 組` }, snapshot: studentSnapshot(groupId) };
};

function renderStudent() {
  return render(
    <MemoryRouter initialEntries={['/student']}>
      <App />
    </MemoryRouter>,
  );
}

async function connect(respond: FakeSocket['respond']): Promise<FakeSocket> {
  const socket = factory.sockets.at(-1);
  if (socket === undefined) throw new Error('應該建立連線');
  socket.respond = respond;
  await act(async () => {
    socket.fire('connect');
  });
  return socket;
}

describe('學生頁面（User Story 2）', () => {
  it('輸入代碼 → 組別按鈕 → 選組後保存身分並顯示等待畫面，沒有老師控制項', async () => {
    const { requests } = stubFetch(() => ({ status: 200, body: ACTIVITY }));
    renderStudent();
    const input = screen.getByLabelText('活動代碼');
    expect(input.getAttribute('autocapitalize')).toBe('characters');
    fireEvent.change(input, { target: { value: ' k7m2qx ' } });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));

    fireEvent.click(await screen.findByRole('button', { name: '第 2 組' }));
    expect(requests[0]?.path).toBe('/api/student/activities/k7m2qx');
    const identity = readStudentIdentity();
    expect(identity).toMatchObject({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g2' });
    expect(identity?.participantId).toMatch(/^[0-9a-f]{32}$/u);

    const socket = await connect(joinOk);
    expect(socket.auth).toBeUndefined();
    expect(socket.emitted).toEqual([{ event: 'student:join', payload: { code: 'K7M2QX', groupId: 'g2', participantId: identity?.participantId } }]);
    expect(await screen.findByRole('heading', { name: '等待老師開始' })).toBeTruthy();
    expect(screen.getByText('第 2 組')).toBeTruthy();
    expect(screen.getByText('計算機概論學習單')).toBeTruthy();
    for (const teacherControl of ['開始', '結束', '建立活動']) {
      expect(screen.queryByRole('button', { name: teacherControl })).toBeNull();
    }
    expect(screen.queryByRole('navigation', { name: '老師功能' })).toBeNull();
  });

  it('代碼不存在時顯示「找不到這個活動代碼」並可以重新輸入', async () => {
    let exists = false;
    stubFetch(() => (exists ? { status: 200, body: ACTIVITY } : apiError(404, 'ACTIVITY_CODE_NOT_FOUND', '找不到這個活動代碼。', '請向老師確認代碼後重新輸入。')));
    renderStudent();
    fireEvent.change(screen.getByLabelText('活動代碼'), { target: { value: 'ZZZZZZ' } });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect((await screen.findByRole('alert')).textContent).toContain('找不到這個活動代碼。');
    expect(screen.getByLabelText('活動代碼').getAttribute('aria-invalid')).toBe('true');

    exists = true;
    fireEvent.change(screen.getByLabelText('活動代碼'), { target: { value: 'K7M2QX' } });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(await screen.findByRole('button', { name: '第 1 組' })).toBeTruthy();
  });

  it('分頁已有身分時直接以該身分加入（重新整理後仍是原本的組別）', async () => {
    const identity = { code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g3', participantId: 'ab'.repeat(16) };
    writeStudentIdentity(identity);
    stubFetch(() => 'network-error');
    renderStudent();
    expect(screen.getByRole('status').textContent).toContain('正在加入活動');
    const socket = await connect(joinOk);
    expect(socket.emitted[0]).toEqual({ event: 'student:join', payload: { code: 'K7M2QX', groupId: 'g3', participantId: identity.participantId } });
    expect(await screen.findByText('第 3 組')).toBeTruthy();
  });

  it.each(['GROUP_NOT_FOUND', 'ACTIVITY_CODE_NOT_FOUND'])('加入回覆 %s 時清掉身分、回到輸入代碼畫面', async (code) => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g3', participantId: 'cd'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    await connect(async () => ({ ok: false, error: { code, message: '找不到這個活動代碼。', hint: '請向老師確認代碼後重新輸入。' } }));
    expect(await screen.findByLabelText('活動代碼')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('這個活動已經不存在。請向老師確認活動代碼後重新輸入。');
    expect(readStudentIdentity()).toBeNull();
  });

  it('連線中斷時顯示「連線中斷，正在重新連線」並保留畫面；恢復後以原本的組別重新加入，提示消失', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g2', participantId: 'ef'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const socket = await connect(joinOk);
    await screen.findByRole('heading', { name: '等待老師開始' });
    expect(screen.queryByText('連線中斷，正在重新連線…')).toBeNull();

    act(() => socket.fire('disconnect', 'transport close'));
    expect(screen.getByRole('status').textContent).toContain('連線中斷，正在重新連線');
    expect(screen.getByText('第 2 組')).toBeTruthy();

    socket.respond = async () => ({ ok: true, activityId: ACTIVITY_ID, group: { id: 'g2', name: '第 2 組' }, snapshot: studentSnapshot('g2', { phase: 'ended', revision: 3 }) });
    await act(async () => {
      socket.fire('connect');
    });
    expect(socket.emitted.map((item) => item.payload)).toEqual([
      { code: 'K7M2QX', groupId: 'g2', participantId: 'ef'.repeat(16) },
      { code: 'K7M2QX', groupId: 'g2', participantId: 'ef'.repeat(16) },
    ]);
    expect(screen.getByRole('heading', { name: '搶答已結束' })).toBeTruthy();
    expect(screen.queryByText('連線中斷，正在重新連線…')).toBeNull();
  });

  it('按「離開活動」送出 student:leave、清掉身分並回到輸入代碼畫面', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: 'ef'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const socket = await connect(joinOk);
    fireEvent.click(await screen.findByRole('button', { name: '離開活動' }));
    expect(await screen.findByLabelText('活動代碼')).toBeTruthy();
    expect(readStudentIdentity()).toBeNull();
    expect(socket.emitted.map((item) => item.event)).toEqual(['student:join', 'student:leave']);
    expect(socket.closed).toBe(true);
  });

  it('階段改變時畫面跟著更新', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '01'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const socket = await connect(joinOk);
    await screen.findByRole('heading', { name: '等待老師開始' });
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'running', revision: 2 }));
    });
    expect(screen.getByRole('heading', { name: '搶答進行中' })).toBeTruthy();
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'ended', revision: 3 }));
    });
    expect(screen.getByRole('heading', { name: '搶答已結束' })).toBeTruthy();
    expect(screen.queryByRole('list', { name: '本回合的題目' })).toBeNull();
  });

  it('準備中與搶答中顯示本次活動的排名規則，快照的規則改變時跟著改變（005 FR-003）', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '01'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const socket = await connect(joinOk);
    expect(await screen.findByText('排名規則：純速度')).toBeTruthy();
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { revision: 2, rankingRule: { id: 'cap', cap: 2 } }));
    });
    expect(screen.getByText('排名規則：均分上限（每組最多成功 2 題）')).toBeTruthy();
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'running', revision: 3, rankingRule: { id: 'cap', cap: 2 } }));
    });
    expect(screen.getByText('排名規則：均分上限（每組最多成功 2 題）')).toBeTruthy();
  });

  it('搶答中顯示本回合的全部題目，每題一張作答卡片，題組標示小題數（FR-018、003 US1）', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '01'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const socket = await connect(joinOk);
    await screen.findByRole('heading', { name: '等待老師開始' });
    expect(screen.queryByRole('list', { name: '本回合的題目' })).toBeNull();

    const questions: StudentSnapshot['round']['questions'] = [
      { number: 1, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] },
      { number: 2, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] },
      { number: 3, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] },
      { number: 4, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] },
    ];
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'running', revision: 2, round: { id: 'r1', questions } }));
    });
    expect(screen.getByText(/^本回合共 4 題。/u)).toBeTruthy();
    const list = screen.getByRole('list', { name: '本回合的題目' });
    const headings = within(list).getAllByRole('heading', { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual(['第 1 題題組（2 小題）', '第 2 題題組（2 小題）', '第 3 題', '第 4 題']);
    expect(within(list).getAllByRole('button', { name: '送出' })).toHaveLength(4);
    expect(within(list).getAllByRole('textbox')).toHaveLength(6);
  });

  it('搶答中送出答案：送出 student:submit，成功後該題顯示已送出與答案', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '01'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const running = studentSnapshot('g1', { phase: 'running', revision: 2 });
    const socket = await connect(async (event) => {
      if (event === 'student:join') return { ok: true, activityId: ACTIVITY_ID, group: { id: 'g1', name: '第 1 組' }, snapshot: running };
      return { ok: true, answer: { questionNumber: 1, answers: ['CPU'], submittedAt: '2026-11-03T06:07:01.120Z' } };
    });
    fireEvent.change(await screen.findByLabelText('第 1 題 答案'), { target: { value: ' CPU ' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '送出' }));
    });
    const submit = socket.emitted.find((item) => item.event === 'student:submit');
    expect(submit?.payload).toMatchObject({ questionNumber: 1, answers: [' CPU '], submissionId: expect.stringMatching(/^[0-9a-f]{32}$/u) });
    expect(screen.getByText('送出時間 14:07:01')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('已送出的題目只顯示「已送出」、送出時間與本組答案，沒有「第 n 位」「成功」等字樣（003 US4 情境 2）', async () => {
    writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '01'.repeat(16) });
    stubFetch(() => 'network-error');
    renderStudent();
    const socket = await connect(joinOk);
    await screen.findByRole('heading', { name: '等待老師開始' });
    const myAnswers = [{ questionNumber: 1, answers: ['CPU'], submittedAt: '2026-11-03T06:07:01.120Z' }];
    act(() => {
      socket.fire('student:snapshot', studentSnapshot('g1', { phase: 'running', revision: 3, myAnswers }));
    });
    const list = screen.getByRole('list', { name: '本回合的題目' });
    expect(list.textContent).toContain('已送出');
    expect(list.textContent).toContain('送出時間 14:07:01');
    expect(list.textContent).toContain('CPU');
    expect(document.body.textContent).not.toMatch(/第 \d+ 位|成功|順位|名次/u);
  });

  describe('重新整理與連線中斷（003 US6、tasks T065）', () => {
    const questions: StudentSnapshot['round']['questions'] = [
      { number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] },
      { number: 2, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] },
    ];
    const running = (overrides: Partial<StudentSnapshot> = {}) => studentSnapshot('g1', { phase: 'running', revision: 2, round: { id: 'r1', questions }, ...overrides });
    const joinWith = (snapshot: StudentSnapshot) => async (event: string) =>
      event === 'student:join' ? { ok: true, activityId: ACTIVITY_ID, group: { id: 'g1', name: '第 1 組' }, snapshot } : { ok: true };

    beforeEach(() => {
      writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '23'.repeat(16) });
      stubFetch(() => 'network-error');
    });

    it('重新整理（以含 myAnswers 的快照重新掛載）後已送出的題目仍顯示「已送出」與答案、不能再送；沒送出的題目照常作答', async () => {
      const page = renderStudent();
      await connect(joinWith(running()));
      expect(await screen.findByLabelText('第 1 題 答案')).toBeTruthy();
      page.unmount();

      // 同一個分頁的身分還在：新的連線以原本的組別加入，伺服器回覆的快照含本組已送出的第 1 題。
      renderStudent();
      const myAnswers = [{ questionNumber: 1, answers: ['CPU'], submittedAt: '2026-11-03T06:07:01.120Z' }];
      const socket = await connect(joinWith(running({ revision: 3, myAnswers })));
      expect(socket.emitted[0]).toEqual({ event: 'student:join', payload: { code: 'K7M2QX', groupId: 'g1', participantId: '23'.repeat(16) } });
      const list = await screen.findByRole('list', { name: '本回合的題目' });
      expect(list.textContent).toContain('已送出');
      expect(list.textContent).toContain('送出時間 14:07:01');
      expect(list.textContent).toContain('CPU');
      expect(screen.queryByLabelText('第 1 題 答案')).toBeNull();
      expect(within(list).getAllByRole('button', { name: '送出' })).toHaveLength(1);
      expect(screen.getByLabelText('第 2 題 （1）')).toBeTruthy();
    });

    it('連線中斷時顯示 002 的「連線中斷，正在重新連線」，「送出」停用並說明恢復後再送出，已輸入的內容保留；恢復後可以送出', async () => {
      renderStudent();
      const socket = await connect(joinWith(running()));
      fireEvent.change(await screen.findByLabelText('第 1 題 答案'), { target: { value: 'CPU' } });
      fireEvent.change(screen.getByLabelText('第 2 題 （1）'), { target: { value: '演算法' } });

      act(() => socket.fire('disconnect', 'transport close'));
      expect(screen.getByText('連線中斷，正在重新連線…')).toBeTruthy();
      for (const button of screen.getAllByRole<HTMLButtonElement>('button', { name: '送出' })) expect(button.disabled).toBe(true);
      expect(screen.getAllByText('連線中斷，恢復後再送出')).toHaveLength(2);
      fireEvent.click(screen.getAllByRole('button', { name: '送出' })[0]!);
      expect(socket.emitted.filter((item) => item.event === 'student:submit')).toEqual([]);
      // 斷線期間仍可以繼續輸入。
      fireEvent.change(screen.getByLabelText('第 2 題 （2）'), { target: { value: '堆疊' } });

      // 恢復連線：以原本的組別重新加入，輸入的內容都還在，「送出」恢復可用。
      await act(async () => {
        socket.fire('connect');
      });
      expect(screen.queryByText('連線中斷，正在重新連線…')).toBeNull();
      expect(screen.queryByText('連線中斷，恢復後再送出')).toBeNull();
      expect(screen.getByLabelText<HTMLInputElement>('第 1 題 答案').value).toBe('CPU');
      expect(screen.getByLabelText<HTMLInputElement>('第 2 題 （1）').value).toBe('演算法');
      expect(screen.getByLabelText<HTMLInputElement>('第 2 題 （2）').value).toBe('堆疊');
      for (const button of screen.getAllByRole<HTMLButtonElement>('button', { name: '送出' })) expect(button.disabled).toBe(false);
    });
  });

  describe('依階段（003 US5、tasks T061）', () => {
    async function joined(snapshot: StudentSnapshot, respond?: FakeSocket['respond']) {
      writeStudentIdentity({ code: 'K7M2QX', activityId: ACTIVITY_ID, groupId: 'g1', participantId: '01'.repeat(16) });
      stubFetch(() => 'network-error');
      renderStudent();
      return connect(
        respond ??
          (async (event) => (event === 'student:join' ? { ok: true, activityId: ACTIVITY_ID, group: { id: 'g1', name: '第 1 組' }, snapshot } : { ok: true })),
      );
    }

    it('準備中只有等待畫面，沒有作答區', async () => {
      await joined(studentSnapshot('g1'));
      await screen.findByRole('heading', { name: '等待老師開始' });
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(screen.queryByRole('button', { name: '送出' })).toBeNull();
    });

    it('已結束時作答區鎖住，顯示「搶答已結束」與本組已送出的題目和答案', async () => {
      const myAnswers = [
        { questionNumber: 1, answers: ['CPU'], submittedAt: '2026-11-03T06:07:01.120Z' },
      ];
      await joined(studentSnapshot('g1', { phase: 'ended', revision: 4, myAnswers }));
      await screen.findByRole('heading', { name: '搶答已結束' });
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(screen.queryByRole('button', { name: '送出' })).toBeNull();
      const list = screen.getByRole('list', { name: '本組送出的答案' });
      expect(list.textContent).toContain('第 1 題');
      expect(list.textContent).toContain('送出時間 14:07:01');
      expect(list.textContent).toContain('CPU');
    });

    it('已結束且本組沒有送出時說明沒有送出任何題目', async () => {
      await joined(studentSnapshot('g1', { phase: 'ended', revision: 3 }));
      expect(await screen.findByText('本組這次沒有送出任何題目。')).toBeTruthy();
    });

    it('送出途中活動結束、伺服器回覆 SUBMISSION_CLOSED 時顯示伺服器的訊息，輸入保留', async () => {
      const running = studentSnapshot('g1', { phase: 'running', revision: 2 });
      await joined(running, async (event) => {
        if (event === 'student:join') return { ok: true, activityId: ACTIVITY_ID, group: { id: 'g1', name: '第 1 組' }, snapshot: running };
        return { ok: false, error: { code: 'SUBMISSION_CLOSED', message: '搶答已結束，不能再送出。', hint: '結果會由老師公布。' } };
      });
      fireEvent.change(await screen.findByLabelText('第 1 題 答案'), { target: { value: 'CPU' } });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '送出' }));
      });
      expect(screen.getByText('搶答已結束，不能再送出。')).toBeTruthy();
      expect(screen.getByText('結果會由老師公布。')).toBeTruthy();
      expect(screen.getByLabelText<HTMLInputElement>('第 1 題 答案').value).toBe('CPU');
    });
  });
});
