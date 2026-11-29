import { describe, expect, it } from 'vitest';
import {
  RANKING_RULE_LABELS,
  RankingRuleIdSchema,
  SetRankingRuleRequestSchema,
  capFor,
  describeNoWinnerReason,
  describeRankingNote,
  describeRankingRule,
} from '../../src';

const ACTIVITY_ID = '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d';
const numbered = (groupId: string) => `第 ${groupId.slice(1)} 組`;
const teams: Record<string, string> = { g1: '紅隊', g2: '藍隊' };
const teamName = (groupId: string) => teams[groupId];

describe('上限（005 FR-005、data-model「上限」）', () => {
  it('⌈題數 ÷ 組數⌉', () => {
    expect(capFor(4, 2)).toBe(2);
    expect(capFor(5, 2)).toBe(3);
    expect(capFor(3, 3)).toBe(1);
    expect(capFor(3, 4)).toBe(1);
    expect(capFor(1, 10)).toBe(1);
    expect(capFor(20, 3)).toBe(7);
  });
});

describe('規則代碼與名稱（005 data-model「RankingRuleId」）', () => {
  it('只有純速度與均分上限', () => {
    expect(RankingRuleIdSchema.options).toEqual(['speed', 'cap']);
    expect(RankingRuleIdSchema.safeParse('fastest').success).toBe(false);
    expect(RANKING_RULE_LABELS).toEqual({ speed: '純速度', cap: '均分上限' });
  });

  it('規則的顯示文字：均分上限附上每組最多成功的題數（FR-003）', () => {
    expect(describeRankingRule({ id: 'speed', cap: null })).toBe('純速度');
    expect(describeRankingRule({ id: 'cap', cap: 2 })).toBe('均分上限（每組最多成功 2 題）');
  });

  it('更改規則的請求', () => {
    expect(SetRankingRuleRequestSchema.safeParse({ activityId: ACTIVITY_ID, rule: 'cap' }).success).toBe(true);
    expect(SetRankingRuleRequestSchema.safeParse({ activityId: ACTIVITY_ID, rule: 'fastest' }).success).toBe(false);
    expect(SetRankingRuleRequestSchema.safeParse({ rule: 'cap' }).success).toBe(false);
    expect(SetRankingRuleRequestSchema.safeParse({ activityId: '', rule: 'cap' }).success).toBe(false);
  });
});

describe('說明句子（005 FR-008、FR-011、research R-05）', () => {
  it('跳過原因', () => {
    expect(describeRankingNote({ kind: 'skipped', groupId: 'g1', cap: 2 }, numbered)).toBe('第 1 組已達上限 2 題');
  });

  it('遞補原因：一組或多組依序號列出', () => {
    expect(describeRankingNote({ kind: 'substitute', skippedGroupIds: ['g1'] }, numbered)).toBe('遞補：第 1 組已達上限');
    expect(describeRankingNote({ kind: 'substitute', skippedGroupIds: ['g1', 'g3'] }, numbered)).toBe('遞補：第 1 組、第 3 組已達上限');
  });

  it('整題沒有成功組的原因', () => {
    expect(describeNoWinnerReason({ kind: 'all-skipped', groupIds: ['g1'], cap: 1 }, numbered)).toBe('唯一送出的第 1 組已達上限 1 題');
    expect(describeNoWinnerReason({ kind: 'all-skipped', groupIds: ['g1', 'g2'], cap: 1 }, numbered)).toBe('送出的第 1 組、第 2 組都已達上限 1 題');
  });

  it('使用老師設定的組名', () => {
    expect(describeRankingNote({ kind: 'skipped', groupId: 'g1', cap: 2 }, teamName)).toBe('紅隊已達上限 2 題');
    expect(describeRankingNote({ kind: 'substitute', skippedGroupIds: ['g1', 'g2'] }, teamName)).toBe('遞補：紅隊、藍隊已達上限');
  });

  it('找不到組別時使用編號本身，不丟出例外', () => {
    expect(describeRankingNote({ kind: 'skipped', groupId: 'g9', cap: 2 }, teamName)).toBe('g9已達上限 2 題');
    expect(describeNoWinnerReason({ kind: 'all-skipped', groupIds: ['g1', 'g9'], cap: 1 }, teamName)).toBe('送出的紅隊、g9都已達上限 1 題');
  });
});
