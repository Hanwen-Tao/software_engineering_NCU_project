import type { ActivitySummary, TeacherSnapshot } from '@buzzer/shared';

export const ACTIVITY_ID = '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d';

export function activitySummary(overrides: Partial<ActivitySummary> = {}): ActivitySummary {
  return {
    id: ACTIVITY_ID,
    name: '計算機概論學習單',
    code: 'K7M2QX',
    phase: 'preparing',
    createdAt: '2026-11-03T06:00:00.000Z',
    groupCount: 4,
    questionCount: 4,
    ...overrides,
  };
}

export function teacherSnapshot(overrides: Partial<TeacherSnapshot> = {}): TeacherSnapshot {
  return {
    activityId: ACTIVITY_ID,
    code: 'K7M2QX',
    name: '計算機概論學習單',
    phase: 'preparing',
    groups: [1, 2, 3, 4].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` })),
    round: {
      id: 'r1',
      questions: [
        { number: 1, type: 'single', subQuestionCount: 1, subQuestionLabels: [null], description: '電腦的中央處理器英文縮寫是什麼？' },
        { number: 2, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'], description: null },
      ],
    },
    rankingRule: { id: 'speed', cap: null },
    revision: 1,
    serverTime: '2026-11-03T06:00:00.000Z',
    createdAt: '2026-11-03T06:00:00.000Z',
    transitions: [],
    questionSetName: 'T2-group - 學習單',
    presence: { activityId: ACTIVITY_ID, online: { g1: 0, g2: 0, g3: 0, g4: 0 } },
    showQuestionText: false,
    answers: [
      { questionNumber: 1, winnerGroupId: null, noWinnerNote: null, entries: [] },
      { questionNumber: 2, winnerGroupId: null, noWinnerNote: null, entries: [] },
    ],
    ...overrides,
  };
}
