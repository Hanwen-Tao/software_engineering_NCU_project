import { describe, expect, it } from 'vitest';
import { ACTIVITY_CODE_ALPHABET, ActivitySchema, ActivitySummarySchema, PHASE_LABELS, PhaseTransitionSchema, type RankingRuleChange, currentShowQuestionText } from '../../src';
import { TEACHER_SESSION_ID, sampleActivity } from '../helpers/activity-sample';

const started = { from: 'preparing', to: 'running', at: '2026-11-03T06:05:00.000Z', by: { kind: 'teacher', teacherSessionId: TEACHER_SESSION_ID } } as const;
const ended = { from: 'running', to: 'ended', at: '2026-11-03T06:20:00.000Z', by: { kind: 'teacher', teacherSessionId: TEACHER_SESSION_ID } } as const;

describe('Activity schema（002 data-model）', () => {
  it('完整的活動通過驗證', () => {
    expect(ActivitySchema.safeParse(sampleActivity()).success).toBe(true);
    expect(ActivitySchema.safeParse(sampleActivity({ phase: 'running', revision: 2, transitions: [started] })).success).toBe(true);
    expect(ActivitySchema.safeParse(sampleActivity({ phase: 'ended', revision: 3, transitions: [started, ended] })).success).toBe(true);
  });

  it('活動代碼只能用 31 個不易混淆的字元，長度 6（FR-009、R-07）', () => {
    expect(ACTIVITY_CODE_ALPHABET).toHaveLength(31);
    for (const confusing of ['0', 'O', '1', 'I', 'L']) {
      expect(ACTIVITY_CODE_ALPHABET).not.toContain(confusing);
      expect(ActivitySchema.safeParse(sampleActivity({ code: `K7M2Q${confusing}` })).success).toBe(false);
    }
    expect(ActivitySchema.safeParse(sampleActivity({ code: 'k7m2qx' })).success).toBe(false);
    expect(ActivitySchema.safeParse(sampleActivity({ code: 'K7M2Q' })).success).toBe(false);
  });

  it('組數必須是 2～10 組（FR-006）', () => {
    const groups = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `g${index + 1}`, order: index + 1, name: `第 ${index + 1} 組` }));
    expect(ActivitySchema.safeParse(sampleActivity({ groups: groups(1) })).success).toBe(false);
    expect(ActivitySchema.safeParse(sampleActivity({ groups: groups(10) })).success).toBe(true);
    expect(ActivitySchema.safeParse(sampleActivity({ groups: groups(11) })).success).toBe(false);
  });

  it('組名去除前後空白後 1～20 字且不重複，組別依順序排列（FR-007）', () => {
    const base = sampleActivity();
    const withNames = (first: string, second: string) => sampleActivity({ groups: [{ ...base.groups[0]!, name: first }, { ...base.groups[1]!, name: second }] });
    expect(ActivitySchema.parse(withNames('  A 組 ', 'B 組')).groups[0]!.name).toBe('A 組');
    expect(ActivitySchema.safeParse(withNames('　', 'B 組')).success).toBe(false);
    expect(ActivitySchema.safeParse(withNames('一'.repeat(20), 'B 組')).success).toBe(true);
    expect(ActivitySchema.safeParse(withNames('一'.repeat(21), 'B 組')).success).toBe(false);
    expect(ActivitySchema.safeParse(withNames('A 組', ' A 組')).success).toBe(false);
    expect(ActivitySchema.safeParse(sampleActivity({ groups: [base.groups[1]!, base.groups[0]!] })).success).toBe(false);
  });

  it('目前階段必須等於最後一筆切換紀錄的目標階段', () => {
    expect(ActivitySchema.safeParse(sampleActivity({ phase: 'running' })).success).toBe(false);
    expect(ActivitySchema.safeParse(sampleActivity({ phase: 'preparing', transitions: [started] })).success).toBe(false);
  });

  it('切換紀錄必須接續、依時間排序', () => {
    expect(ActivitySchema.safeParse(sampleActivity({ phase: 'ended', transitions: [ended] })).success).toBe(false);
    const early = { ...ended, at: '2026-11-03T06:00:00.000Z' };
    expect(ActivitySchema.safeParse(sampleActivity({ phase: 'ended', transitions: [started, early] })).success).toBe(false);
  });

  it('回合的題號都必須在題目集中', () => {
    expect(ActivitySchema.safeParse(sampleActivity({ rounds: [{ id: 'r1', order: 1, questionNumbers: [1, 3] }] })).success).toBe(false);
  });

  it('切換紀錄的發出者是老師頁面，或 006 的時間到', () => {
    expect(PhaseTransitionSchema.safeParse(started).success).toBe(true);
    expect(PhaseTransitionSchema.safeParse({ ...started, by: { kind: 'system', reason: 'timer' } }).success).toBe(true);
    expect(PhaseTransitionSchema.safeParse({ ...started, by: { kind: 'system', reason: 'other' } }).success).toBe(false);
  });

  it('活動摘要與階段名稱', () => {
    expect(ActivitySummarySchema.safeParse({ id: sampleActivity().id, name: 'x', code: 'K7M2QX', phase: 'preparing', createdAt: '2026-11-03T06:00:00.000Z', groupCount: 4, questionCount: 4 }).success).toBe(true);
    expect(PHASE_LABELS).toEqual({ preparing: '準備中', running: '搶答中', ended: '已結束' });
  });
});

describe('題目敘述的切換紀錄與 1 版升級（003 data-model）', () => {
  const by = { kind: 'teacher', teacherSessionId: TEACHER_SESSION_ID } as const;
  const show = (on: boolean, minute: number) => ({ show: on, at: `2026-11-03T06:${String(minute).padStart(2, '0')}:00.000Z`, by });

  it('1 版的活動（沒有切換紀錄）解析為 3 版、切換紀錄為空', () => {
    const { questionTextToggles: _, rankingRule: _rule, rankingRuleChanges: _changes, ...rest } = sampleActivity();
    const parsed = ActivitySchema.parse({ ...rest, schemaVersion: 1 });
    expect(parsed.schemaVersion).toBe(3);
    expect(parsed.questionTextToggles).toEqual([]);
  });

  it('2 版必須有切換紀錄；1 版卻帶切換紀錄時失敗', () => {
    const { questionTextToggles: _, rankingRule: _rule, rankingRuleChanges: _changes, ...rest } = sampleActivity();
    expect(ActivitySchema.safeParse({ ...rest, schemaVersion: 2 }).success).toBe(false);
    expect(ActivitySchema.safeParse({ ...rest, schemaVersion: 1, questionTextToggles: [] }).success).toBe(false);
  });

  it('切換紀錄從「顯示」開始交替、依時間排序', () => {
    expect(ActivitySchema.safeParse(sampleActivity({ revision: 3, questionTextToggles: [show(true, 1), show(false, 2)] })).success).toBe(true);
    expect(ActivitySchema.safeParse(sampleActivity({ questionTextToggles: [show(false, 1)] })).success).toBe(false);
    expect(ActivitySchema.safeParse(sampleActivity({ questionTextToggles: [show(true, 1), show(true, 2)] })).success).toBe(false);
    expect(ActivitySchema.safeParse(sampleActivity({ questionTextToggles: [show(true, 3), show(false, 2)] })).success).toBe(false);
  });

  it('目前的設定是最後一筆，沒有紀錄時為關閉', () => {
    expect(currentShowQuestionText(sampleActivity())).toBe(false);
    expect(currentShowQuestionText(sampleActivity({ questionTextToggles: [show(true, 1)] }))).toBe(true);
    expect(currentShowQuestionText(sampleActivity({ questionTextToggles: [show(true, 1), show(false, 2)] }))).toBe(false);
  });
});

describe('排名規則與 1、2 版升級（005 data-model「Activity」「RankingRuleChange」）', () => {
  const by = { kind: 'teacher', teacherSessionId: TEACHER_SESSION_ID } as const;
  const change = (from: 'speed' | 'cap', to: 'speed' | 'cap', minute: number): RankingRuleChange => ({
    from,
    to,
    at: `2026-11-03T06:${String(minute).padStart(2, '0')}:00.000Z`,
    by,
  });

  it('1 版與 2 版的活動解析為 3 版純速度，更改紀錄為空', () => {
    const { questionTextToggles: _, rankingRule: _rule, rankingRuleChanges: _changes, ...rest } = sampleActivity();
    for (const old of [{ ...rest, schemaVersion: 1 }, { ...rest, schemaVersion: 2, questionTextToggles: [] }]) {
      const parsed = ActivitySchema.parse(old);
      expect(parsed.schemaVersion).toBe(3);
      expect(parsed.rankingRule).toBe('speed');
      expect(parsed.rankingRuleChanges).toEqual([]);
    }
  });

  it('3 版必須有規則欄位；2 版卻帶規則欄位時失敗', () => {
    const { rankingRule: _rule, rankingRuleChanges: _changes, ...rest } = sampleActivity();
    expect(ActivitySchema.safeParse(rest).success).toBe(false);
    expect(ActivitySchema.safeParse({ ...sampleActivity(), schemaVersion: 2 }).success).toBe(false);
    expect(ActivitySchema.safeParse(sampleActivity({ rankingRule: 'fastest' as 'speed' })).success).toBe(false);
  });

  it('建立時選的規則不寫紀錄；更改紀錄前後相接、最後一筆等於目前的規則', () => {
    expect(ActivitySchema.safeParse(sampleActivity({ rankingRule: 'cap' })).success).toBe(true);
    expect(ActivitySchema.safeParse(sampleActivity({ rankingRule: 'cap', revision: 2, rankingRuleChanges: [change('speed', 'cap', 1)] })).success).toBe(true);
    expect(
      ActivitySchema.safeParse(sampleActivity({ rankingRule: 'speed', revision: 3, rankingRuleChanges: [change('speed', 'cap', 1), change('cap', 'speed', 2)] })).success,
    ).toBe(true);
    // 不相接
    expect(ActivitySchema.safeParse(sampleActivity({ rankingRule: 'cap', rankingRuleChanges: [change('speed', 'cap', 1), change('speed', 'cap', 2)] })).success).toBe(false);
    // 最後一筆和目前的規則不同
    expect(ActivitySchema.safeParse(sampleActivity({ rankingRule: 'speed', rankingRuleChanges: [change('speed', 'cap', 1)] })).success).toBe(false);
    // 前後是同一個規則
    expect(ActivitySchema.safeParse(sampleActivity({ rankingRule: 'cap', rankingRuleChanges: [change('cap', 'cap', 1)] })).success).toBe(false);
    // 時間倒序
    expect(ActivitySchema.safeParse(sampleActivity({ rankingRule: 'speed', rankingRuleChanges: [change('speed', 'cap', 3), change('cap', 'speed', 2)] })).success).toBe(false);
  });

  it('更改紀錄不能晚於「開始」（只有準備中能改）', () => {
    const running = { phase: 'running' as const, revision: 3, transitions: [started] };
    expect(ActivitySchema.safeParse(sampleActivity({ ...running, rankingRule: 'cap', rankingRuleChanges: [change('speed', 'cap', 4)] })).success).toBe(true);
    expect(ActivitySchema.safeParse(sampleActivity({ ...running, rankingRule: 'cap', rankingRuleChanges: [change('speed', 'cap', 5)] })).success).toBe(true);
    expect(ActivitySchema.safeParse(sampleActivity({ ...running, rankingRule: 'cap', rankingRuleChanges: [change('speed', 'cap', 6)] })).success).toBe(false);
  });
});
