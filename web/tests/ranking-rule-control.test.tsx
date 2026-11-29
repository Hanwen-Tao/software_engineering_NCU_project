import type { TeacherSnapshot } from '@buzzer/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RankingRuleControl } from '../src/pages/teacher/RankingRuleControl';
import type { ClientSocket } from '../src/realtime/socket';
import { ACTIVITY_ID, teacherSnapshot } from './helpers/activity-sample';
import { FakeSocket } from './helpers/fake-socket';

function setup(snapshot: TeacherSnapshot, respond: FakeSocket['respond'] = async () => ({ ok: true, snapshot })) {
  const socket = new FakeSocket();
  socket.connected = true;
  socket.respond = respond;
  const view = render(<RankingRuleControl snapshot={snapshot} socket={socket as unknown as ClientSocket} connected />);
  const rerender = (next: TeacherSnapshot, connected = true) => view.rerender(<RankingRuleControl snapshot={next} socket={socket as unknown as ClientSocket} connected={connected} />);
  return { socket, rerender };
}

const radio = (name: RegExp) => within(screen.getByRole('group', { name: '排名規則' })).getByRole<HTMLInputElement>('radio', { name });
const radios = () => screen.queryAllByRole<HTMLInputElement>('radio');
const TWO_GROUPS = teacherSnapshot().groups.slice(0, 2);

describe('RankingRuleControl（005 FR-002、FR-003、tasks T018）', () => {
  it('準備中顯示兩個單選，目前的規則被選取；均分上限的說明附上 ⌈題數 ÷ 組數⌉', () => {
    setup(teacherSnapshot({ groups: TWO_GROUPS, rankingRule: { id: 'cap', cap: 1 } }));
    expect(radio(/^純速度/u).checked).toBe(false);
    expect(radio(/^均分上限/u).checked).toBe(true);
    // 範例有 2 題、2 組：⌈2 ÷ 2⌉ = 1。
    expect(screen.getByRole('group', { name: '排名規則' }).textContent).toContain('每組最多成功 1 題');
  });

  it('選另一個時立即送出 teacher:set-ranking-rule，不需要確認；等待回覆時兩個單選停用', async () => {
    let finish: (value: unknown) => void = () => undefined;
    const { socket } = setup(teacherSnapshot(), () => new Promise((resolve) => (finish = resolve)));
    await act(async () => {
      fireEvent.click(radio(/^均分上限/u));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(socket.emitted).toEqual([{ event: 'teacher:set-ranking-rule', payload: { activityId: ACTIVITY_ID, rule: 'cap' } }]);
    expect(radios().every((input) => input.disabled)).toBe(true);
    expect(radio(/^均分上限/u).checked).toBe(true);
    await act(async () => {
      finish({ ok: true, snapshot: teacherSnapshot({ rankingRule: { id: 'cap', cap: 1 } }) });
    });
    expect(radios().every((input) => !input.disabled)).toBe(true);
  });

  it('點選目前的規則不送出', async () => {
    const { socket } = setup(teacherSnapshot());
    await act(async () => {
      fireEvent.click(radio(/^純速度/u));
    });
    expect(socket.emitted).toEqual([]);
  });

  it('錯誤回覆顯示訊息與下一步，選取回到快照中的規則', async () => {
    setup(teacherSnapshot(), async () => ({
      ok: false,
      error: { code: 'RANKING_RULE_LOCKED', message: '搶答開始後不能更改規則。', hint: '規則只能在「準備中」更改，這次活動會繼續使用目前的規則。' },
    }));
    await act(async () => {
      fireEvent.click(radio(/^均分上限/u));
    });
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('搶答開始後不能更改規則。');
    expect(alert.textContent).toContain('規則只能在「準備中」更改');
    expect(radio(/^純速度/u).checked).toBe(true);
  });

  it('沒有回應時說明不確定是否已經更改；連線中斷時停用', async () => {
    const { rerender } = setup(teacherSnapshot(), () => Promise.reject(new Error('operation has timed out')));
    await act(async () => {
      fireEvent.click(radio(/^均分上限/u));
    });
    expect(screen.getByRole('alert').textContent).toContain('沒有收到伺服器的回應，不確定規則是否已經更改。');
    rerender(teacherSnapshot(), false);
    expect(radios().every((input) => input.disabled)).toBe(true);
  });

  it('快照的規則改變時選取跟著改變', () => {
    const { rerender } = setup(teacherSnapshot());
    rerender(teacherSnapshot({ revision: 2, rankingRule: { id: 'cap', cap: 1 } }));
    expect(radio(/^均分上限/u).checked).toBe(true);
  });

  it('搶答中與已結束只顯示唯讀文字，沒有單選', () => {
    const { rerender } = setup(teacherSnapshot({ phase: 'running', revision: 2, groups: TWO_GROUPS, rankingRule: { id: 'cap', cap: 1 } }));
    expect(radios()).toHaveLength(0);
    expect(screen.getByText('排名規則：均分上限（每組最多成功 1 題）')).toBeTruthy();
    rerender(teacherSnapshot({ phase: 'ended', revision: 3 }));
    expect(radios()).toHaveLength(0);
    expect(screen.getByText('排名規則：純速度')).toBeTruthy();
  });
});
