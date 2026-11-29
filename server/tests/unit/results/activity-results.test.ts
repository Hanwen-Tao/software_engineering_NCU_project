import { PublicQuestionResultSchema } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { publicResults, questionResults, submittedCounts } from '../../../src/results/activity-results';
import { activityInPhase, stateOf } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';

/** T2：第 1、2 題是有兩個小題的題組，第 3、4 題是單題；範例活動有 4 組。 */
const events = [
  submissionEvent({ seq: 1, groupId: 'g2', questionNumber: 1, answers: ['CPU', '作業系統'] }),
  submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 1, answers: ['GPU', '韌體'] }),
  submissionEvent({ seq: 3, groupId: 'g3', questionNumber: 1, answers: ['', ''], outcome: { kind: 'rejected', reason: 'ANSWER_EMPTY' } }),
  submissionEvent({ seq: 4, groupId: 'g1', questionNumber: 3, answers: ['0'] }),
];

describe('活動結果（research R-01、R-02）', () => {
  it('老師版：依原始順位、附上答案、組名與送出時間；成功組由排名規則決定', () => {
    const [first, , third, fourth] = questionResults(stateOf(activityInPhase('ended'), events));
    expect(first?.winner?.groupId).toBe('g2');
    expect(first?.entries.map((entry) => [entry.groupName, entry.position, entry.answers])).toEqual([
      ['第 2 組', 1, ['CPU', '作業系統']],
      ['第 1 組', 2, ['GPU', '韌體']],
    ]);
    expect(third?.winner?.groupName).toBe('第 1 組');
    expect(fourth?.entries).toEqual([]);
    expect(fourth?.winner).toBeNull();
    expect(fourth?.noWinnerNote).toBeNull();
  });

  it('學生與大螢幕版：結束前為 null（R9）', () => {
    expect(publicResults(stateOf(activityInPhase('running'), events))).toBeNull();
    expect(publicResults(stateOf(activityInPhase('preparing')))).toBeNull();
  });

  it('學生與大螢幕版：只有成功組有答案，其他組只有代碼與原始順位（R8、SC-007）', () => {
    const results = publicResults(stateOf(activityInPhase('ended'), events));
    expect(results).toEqual([
      { questionNumber: 1, winner: { groupId: 'g2', answers: ['CPU', '作業系統'] }, ranking: [{ groupId: 'g2', position: 1 }, { groupId: 'g1', position: 2 }], noWinnerNote: null },
      { questionNumber: 2, winner: null, ranking: [], noWinnerNote: null },
      { questionNumber: 3, winner: { groupId: 'g1', answers: ['0'] }, ranking: [{ groupId: 'g1', position: 1 }], noWinnerNote: null },
      { questionNumber: 4, winner: null, ranking: [], noWinnerNote: null },
    ]);
    for (const result of results ?? []) expect(PublicQuestionResultSchema.parse(result)).toEqual(result);
    expect(JSON.stringify(results)).not.toContain('GPU');
    expect(JSON.stringify(results)).not.toContain('韌體');
  });

  it('均分上限：送出的組都已達上限時，沒有成功組並附上 005 的原因', () => {
    // 4 題 4 組時上限是 1：第 1 組成功第 3 題之後，再送第 4 題就被跳過。
    const capEvents = [submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 3 }), submissionEvent({ seq: 2, groupId: 'g1', questionNumber: 4 })];
    const activity = activityInPhase('ended', { rankingRule: 'cap' });
    const results = publicResults(stateOf(activity, capEvents));
    expect(results?.[3]).toEqual({ questionNumber: 4, winner: null, ranking: [{ groupId: 'g1', position: 1 }], noWinnerNote: '唯一送出的第 1 組已達上限 1 題' });
    const detail = questionResults(stateOf(activity, capEvents))[3];
    expect(detail?.entries[0]).toMatchObject({ finalPosition: null, success: false, note: '第 1 組已達上限 1 題' });
  });

  it('已送出組數：每題一筆，只計被接受的提交（E4-3、FR-021）', () => {
    expect(submittedCounts(stateOf(activityInPhase('running'), events))).toEqual([
      { questionNumber: 1, count: 2 },
      { questionNumber: 2, count: 0 },
      { questionNumber: 3, count: 1 },
      { questionNumber: 4, count: 0 },
    ]);
  });
});
