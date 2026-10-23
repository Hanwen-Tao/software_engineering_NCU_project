import type { Phase } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { checkTransition } from '../../../src/activities/phase-rules';
import { ApiError } from '../../../src/http/api-error';

function outcome(from: Phase, to: Phase): string {
  try {
    checkTransition(from, to);
    return 'ok';
  } catch (error) {
    if (error instanceof ApiError) return error.code;
    throw error;
  }
}

function caught(from: Phase, to: Phase): ApiError {
  try {
    checkTransition(from, to);
  } catch (error) {
    if (error instanceof ApiError) return error;
  }
  throw new Error('預期要失敗');
}

describe('checkTransition（002 data-model「Phase」、R-06）', () => {
  it.each<[Phase, Phase, string]>([
    ['preparing', 'preparing', 'PHASE_ALREADY_CURRENT'],
    ['preparing', 'running', 'ok'],
    ['preparing', 'ended', 'PHASE_SKIPPED'],
    ['running', 'preparing', 'PHASE_BACKWARD'],
    ['running', 'running', 'PHASE_ALREADY_CURRENT'],
    ['running', 'ended', 'ok'],
    ['ended', 'preparing', 'PHASE_BACKWARD'],
    ['ended', 'running', 'PHASE_BACKWARD'],
    ['ended', 'ended', 'PHASE_ALREADY_CURRENT'],
  ])('%s → %s：%s', (from, to, expected) => {
    expect(outcome(from, to)).toBe(expected);
  });

  it('準備中直接結束：「要先開始搶答，才能結束」', () => {
    const error = caught('preparing', 'ended');
    expect(error).toMatchObject({ status: 409, message: '要先開始搶答，才能結束。' });
    expect(error.hint).toBeTruthy();
  });

  it('已結束 → 搶答中：「活動已結束，不能重新開始」', () => {
    expect(caught('ended', 'running').message).toBe('活動已結束，不能重新開始。');
    expect(caught('running', 'preparing').message).toBe('活動已經開始，不能回到準備中。');
  });

  it('已經是目標階段：說明畫面會自動更新', () => {
    expect(caught('running', 'running')).toMatchObject({ message: '活動已經在搶答中。', details: { from: 'running', to: 'running' } });
    expect(caught('ended', 'ended').message).toBe('活動已經結束。');
  });
});
