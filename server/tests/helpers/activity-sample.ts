import type { Activity } from '@buzzer/shared';
import { t2QuestionSet } from './fake-question-set-repository';

export const SAMPLE_ACTIVITY_ID = '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d';

/** 以 T2 題目集建立的「準備中」活動：4 組、一個回合包含 4 題。 */
export function sampleActivity(overrides: Partial<Activity> = {}): Activity {
  const set = t2QuestionSet();
  return {
    schemaVersion: 1,
    id: SAMPLE_ACTIVITY_ID,
    code: 'K7M2QX',
    name: '計算機概論學習單',
    createdAt: '2026-11-03T06:00:00.000Z',
    revision: 1,
    phase: 'preparing',
    transitions: [],
    groups: [1, 2, 3, 4].map((order) => ({ id: `g${order}`, order, name: `第 ${order} 組` })),
    rounds: [{ id: 'r1', order: 1, questionNumbers: set.questions.map((question) => question.number) }],
    questionSet: { id: set.id, name: set.name, importedAt: set.importedAt, source: set.source, layout: set.layout, questions: set.questions },
    sourceFile: `${SAMPLE_ACTIVITY_ID}.source.xlsx`,
    ...overrides,
  };
}
