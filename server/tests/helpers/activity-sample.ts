import type { Activity, ActivityEvent, Phase } from '@buzzer/shared';
import type { ActivityState } from '../../src/activities/activity-service';
import { t2QuestionSet } from './fake-question-set-repository';

export const SAMPLE_ACTIVITY_ID = '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d';

/** 以 T2 題目集建立的「準備中」活動：4 組、一個回合包含 4 題。 */
export function sampleActivity(overrides: Partial<Activity> = {}): Activity {
  const set = t2QuestionSet();
  return {
    schemaVersion: 3,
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
    questionTextToggles: [],
    rankingRule: 'speed',
    rankingRuleChanges: [],
    ...overrides,
  };
}

/** 範例的老師登入編號（切換紀錄的 `by`）。 */
export const SAMPLE_TEACHER_BY = { kind: 'teacher', teacherSessionId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' } as const;

const PHASE_STEPS: Record<Phase, [Phase, Phase][]> = {
  preparing: [],
  running: [['preparing', 'running']],
  ended: [
    ['preparing', 'running'],
    ['running', 'ended'],
  ],
};

/** 依序切換到指定階段的範例活動；`revision` 與切換紀錄一致（1 + 切換次數），開始在 06:05、結束在 06:15。 */
export function activityInPhase(phase: Phase, overrides: Partial<Activity> = {}): Activity {
  const transitions = PHASE_STEPS[phase].map(([from, to], index) => ({
    from,
    to,
    at: new Date(Date.parse('2026-11-03T06:05:00.000Z') + index * 600_000).toISOString(),
    by: SAMPLE_TEACHER_BY,
  }));
  return sampleActivity({ phase, revision: 1 + transitions.length, transitions, ...overrides });
}

/** 活動加上事件紀錄（快照與判定的單元測試使用）。 */
export function stateOf(activity: Activity, events: readonly ActivityEvent[] = []): ActivityState {
  return { activity, events };
}
