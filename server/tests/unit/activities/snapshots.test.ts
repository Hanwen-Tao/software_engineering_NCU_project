import { ScreenSnapshotSchema, StudentSnapshotSchema, TeacherSnapshotSchema } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import {
  emptyPresence,
  screenRevision,
  studentRevision,
  teacherRevision,
  toScreenSnapshot,
  toStudentSnapshot,
  toTeacherSnapshot,
} from '../../../src/activities/snapshots';
import { SAMPLE_TEACHER_BY, activityInPhase, sampleActivity, stateOf } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';
import { t2QuestionSet } from '../../helpers/fake-question-set-repository';

const SERVER_TIME = new Date('2026-11-03T06:10:00.000Z');

describe('狀態快照（002 data-model「狀態快照」）', () => {
  describe('老師版', () => {
    it('公開資訊加上題目敘述、建立時間、切換紀錄、題目集名稱與線上人數', () => {
      const activity = sampleActivity({ revision: 3 });
      const presence = { activityId: activity.id, online: { g1: 2, g2: 0, g3: 1, g4: 0 } };
      const snapshot = toTeacherSnapshot(stateOf(activity), presence, SERVER_TIME);
      expect(TeacherSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(snapshot).toMatchObject({
        activityId: activity.id,
        code: 'K7M2QX',
        name: '計算機概論學習單',
        phase: 'preparing',
        revision: 3,
        serverTime: '2026-11-03T06:10:00.000Z',
        createdAt: activity.createdAt,
        transitions: [],
        questionSetName: 'T2-group - 學習單',
        presence,
      });
      expect(snapshot.groups).toEqual(activity.groups);
    });

    it('回合題目依題號順序，含類型、小題數與題目敘述；不含作答格', () => {
      const snapshot = toTeacherSnapshot(stateOf(sampleActivity()), emptyPresence(sampleActivity()), SERVER_TIME);
      const expected = t2QuestionSet().questions.map((question) => ({
        number: question.number,
        type: question.type,
        subQuestionCount: question.subQuestions.length,
        subQuestionLabels: question.subQuestions.map((sub) => sub.label),
        description: question.description,
      }));
      expect(snapshot.round).toEqual({ id: 'r1', questions: expected });
      expect(JSON.stringify(snapshot)).not.toContain('answerCell');
    });

    it('回合只包含部分題號時，只列出那些題目', () => {
      const activity = sampleActivity({ rounds: [{ id: 'r1', order: 1, questionNumbers: [3, 1] }] });
      const snapshot = toTeacherSnapshot(stateOf(activity), emptyPresence(activity), SERVER_TIME);
      expect(snapshot.round.questions.map((question) => question.number)).toEqual([3, 1]);
    });

    it('沒有學生時每組 0 人', () => {
      expect(emptyPresence(sampleActivity())).toEqual({ activityId: sampleActivity().id, online: { g1: 0, g2: 0, g3: 0, g4: 0 } });
    });
  });

  describe('學生版', () => {
    it('只含公開資訊與自己的組別；以 strict schema 解析通過', () => {
      const activity = activityInPhase('running');
      const snapshot = toStudentSnapshot(stateOf(activity), 'g3', SERVER_TIME);
      expect(StudentSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(Object.keys(snapshot).sort()).toEqual([
        'activityId', 'code', 'groups', 'myAnswers', 'myGroup', 'name', 'phase', 'questionTexts', 'rankingRule', 'results', 'revision', 'round', 'serverTime', 'showQuestionText',
      ]);
      expect(snapshot.myGroup).toEqual({ id: 'g3', name: '第 3 組' });
      expect(snapshot.revision).toBe(2);
      // 004：結束前沒有結果（R9）。
      expect(snapshot.results).toBeNull();
    });

    it('不含題目敘述、線上人數、切換紀錄與題目集名稱', () => {
      const snapshot = toStudentSnapshot(stateOf(sampleActivity()), 'g1', SERVER_TIME);
      const text = JSON.stringify(snapshot);
      for (const question of t2QuestionSet().questions) {
        expect(text).not.toContain(question.description);
      }
      expect(text).not.toContain('presence');
      expect(text).not.toContain('transitions');
      expect(text).not.toContain('T2-group - 學習單');
      expect(snapshot.round.questions.every((question) => !('description' in question))).toBe(true);
    });

    it('組別不存在時丟出錯誤', () => {
      expect(() => toStudentSnapshot(stateOf(sampleActivity()), 'g9', SERVER_TIME)).toThrow('沒有組別 g9');
    });
  });

  describe('大螢幕版（FR-028、FR-029）', () => {
    it('只有公開資訊、已送出組數與結束後的結果；以 strict schema 解析通過', () => {
      const activity = activityInPhase('ended');
      const snapshot = toScreenSnapshot(stateOf(activity), SERVER_TIME);
      expect(ScreenSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(Object.keys(snapshot).sort()).toEqual([
        'activityId', 'code', 'groups', 'name', 'phase', 'rankingRule', 'results', 'revision', 'round', 'serverTime', 'submittedCounts',
      ]);
      expect(snapshot.submittedCounts.map((count) => count.count)).toEqual([0, 0, 0, 0]);
      expect(snapshot.results?.map((result) => result.ranking)).toEqual([[], [], [], []]);
      expect(snapshot).toMatchObject({ code: activity.code, name: activity.name, phase: 'ended', revision: 3, serverTime: SERVER_TIME.toISOString() });
      expect(snapshot.groups.map((group) => group.name)).toEqual(['第 1 組', '第 2 組', '第 3 組', '第 4 組']);
    });

    it('不含題目敘述、作答格、myGroup、線上人數、切換紀錄與題目集名稱', () => {
      const snapshot = toScreenSnapshot(stateOf(sampleActivity()), SERVER_TIME);
      const text = JSON.stringify(snapshot);
      for (const question of t2QuestionSet().questions) {
        expect(text).not.toContain(question.description);
      }
      for (const key of ['myGroup', 'presence', 'transitions', 'description', 'cells', 'answer']) {
        expect(text).not.toContain(key);
      }
      expect(text).not.toContain('T2-group - 學習單');
    });
  });

  describe('依角色的版本號（003 data-model「版本號」）', () => {
    const running = activityInPhase('running');
    const toggled = (show: boolean[]) =>
      show.map((value, index) => ({ show: value, at: new Date(Date.parse('2026-11-03T06:06:00.000Z') + index * 1000).toISOString(), by: SAMPLE_TEACHER_BY }));
    const rejected = { kind: 'rejected', reason: 'ALREADY_SUBMITTED' } as const;

    it('沒有事件與題目敘述切換時，三種角色都等於 activity.revision（002 相容）', () => {
      for (const activity of [sampleActivity(), activityInPhase('running'), activityInPhase('ended')]) {
        const state = stateOf(activity);
        expect(teacherRevision(state)).toBe(activity.revision);
        expect(studentRevision(state, 'g1')).toBe(activity.revision);
        expect(screenRevision(state)).toBe(activity.revision);
        expect(toTeacherSnapshot(state, emptyPresence(activity), SERVER_TIME).revision).toBe(activity.revision);
        expect(toStudentSnapshot(state, 'g2', SERVER_TIME).revision).toBe(activity.revision);
        expect(toScreenSnapshot(state, SERVER_TIME).revision).toBe(activity.revision);
      }
    });

    it('老師版每多一筆事件（含被拒收的）加 1', () => {
      const events = [submissionEvent({ seq: 1 }), submissionEvent({ seq: 2, outcome: rejected }), submissionEvent({ seq: 3, groupId: 'g2' })];
      expect(teacherRevision(stateOf(running, events.slice(0, 1)))).toBe(3);
      expect(teacherRevision(stateOf(running, events.slice(0, 2)))).toBe(4);
      expect(teacherRevision(stateOf(running, events))).toBe(5);
    });

    it('第 1 組的學生版：別組被接受、任何提交被拒收時不變；本組被接受、階段切換、題目敘述切換時加 1', () => {
      const base = studentRevision(stateOf(running), 'g1');
      expect(base).toBe(2);
      expect(studentRevision(stateOf(running, [submissionEvent({ seq: 1, groupId: 'g2' })]), 'g1')).toBe(base);
      expect(studentRevision(stateOf(running, [submissionEvent({ seq: 1, outcome: rejected })]), 'g1')).toBe(base);
      expect(studentRevision(stateOf(running, [submissionEvent({ seq: 1, groupId: 'g2', outcome: rejected })]), 'g1')).toBe(base);
      expect(studentRevision(stateOf(running, [submissionEvent({ seq: 1 })]), 'g1')).toBe(base + 1);
      expect(studentRevision(stateOf(activityInPhase('ended')), 'g1')).toBe(base + 1);
      const withToggles = { ...running, revision: running.revision + 2, questionTextToggles: toggled([true, false]) };
      expect(studentRevision(stateOf(withToggles), 'g1')).toBe(base + 2);
      expect(teacherRevision(stateOf(withToggles))).toBe(base + 2);
    });

    it('大螢幕版隨階段切換與被接受的提交遞增，被拒收的提交與題目敘述切換不計（004 research R-03）', () => {
      const events = [submissionEvent({ seq: 1 }), submissionEvent({ seq: 2, groupId: 'g2', outcome: rejected })];
      const withToggles = { ...running, revision: running.revision + 1, questionTextToggles: toggled([true]) };
      expect(screenRevision(stateOf(withToggles))).toBe(2);
      expect(screenRevision(stateOf(withToggles, events))).toBe(3);
      expect(screenRevision(stateOf(activityInPhase('ended'), events))).toBe(4);
      expect(screenRevision(stateOf(running, [...events, submissionEvent({ seq: 3, groupId: 'g3' })]))).toBe(4);
    });
  });

  describe('排名規則與版本號（005 data-model「快照的修改」）', () => {
    const changed = (rules: ('speed' | 'cap')[]) =>
      rules.slice(1).map((to, index) => ({ from: rules[index]!, to, at: new Date(Date.parse('2026-11-03T06:01:00.000Z') + index * 1000).toISOString(), by: SAMPLE_TEACHER_BY }));
    const groups = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `g${index + 1}`, order: index + 1, name: `第 ${index + 1} 組` }));
    const all = (state: ReturnType<typeof stateOf>) => [
      toTeacherSnapshot(state, emptyPresence(state.activity), SERVER_TIME),
      toStudentSnapshot(state, 'g1', SERVER_TIME),
      toScreenSnapshot(state, SERVER_TIME),
    ];

    it('純速度：三種快照的規則都是 { speed, null }', () => {
      for (const snapshot of all(stateOf(sampleActivity()))) expect(snapshot.rankingRule).toEqual({ id: 'speed', cap: null });
    });

    it('均分上限：上限 = ⌈本回合題數 ÷ 組數⌉（T2 配 2 組為 2、4 組為 1）', () => {
      for (const snapshot of all(stateOf(sampleActivity({ rankingRule: 'cap', groups: groups(2) })))) expect(snapshot.rankingRule).toEqual({ id: 'cap', cap: 2 });
      for (const snapshot of all(stateOf(sampleActivity({ rankingRule: 'cap' })))) expect(snapshot.rankingRule).toEqual({ id: 'cap', cap: 1 });
      const fewer = sampleActivity({ rankingRule: 'cap', groups: groups(2), rounds: [{ id: 'r1', order: 1, questionNumbers: [1, 2, 3] }] });
      expect(toScreenSnapshot(stateOf(fewer), SERVER_TIME).rankingRule).toEqual({ id: 'cap', cap: 2 });
    });

    it('規則每更改一次，三種角色的版本號都加 1；沒有提交時仍等於 activity.revision', () => {
      const activity = sampleActivity({ rankingRule: 'speed', revision: 3, rankingRuleChanges: changed(['speed', 'cap', 'speed']) });
      const state = stateOf(activity);
      expect(teacherRevision(state)).toBe(3);
      expect(studentRevision(state, 'g1')).toBe(3);
      expect(screenRevision(state)).toBe(3);
    });

    it('學生版與大螢幕版以 strict schema 解析通過，沒有最終順位、跳過與說明', () => {
      const running = activityInPhase('running', { rankingRule: 'cap', groups: groups(2) });
      const events = [1, 2, 3].map((questionNumber, index) => submissionEvent({ seq: index + 1, groupId: 'g1', questionNumber, answers: questionNumber <= 2 ? ['A', 'B'] : ['C'] }));
      const state = stateOf(running, events);
      const student = toStudentSnapshot(state, 'g1', SERVER_TIME);
      const screen = toScreenSnapshot(state, SERVER_TIME);
      expect(StudentSnapshotSchema.parse(student)).toEqual(student);
      expect(ScreenSnapshotSchema.parse(screen)).toEqual(screen);
      for (const text of [JSON.stringify(student), JSON.stringify(screen)]) {
        for (const key of ['finalPosition', 'skipped', '"note"', 'noWinnerNote', '已達上限', '遞補']) expect(text).not.toContain(key);
      }
      const teacher = toTeacherSnapshot(state, emptyPresence(running), SERVER_TIME);
      expect(TeacherSnapshotSchema.parse(teacher)).toEqual(teacher);
    });
  });

  it('T2 的 round.questions[].subQuestionLabels：第 1、2 題為（1）（2），第 3、4 題為 [null]', () => {
    const state = stateOf(sampleActivity());
    const labels = (questions: readonly { subQuestionLabels: (string | null)[] }[]) => questions.map((question) => question.subQuestionLabels);
    const expected = [['（1）', '（2）'], ['（1）', '（2）'], [null], [null]];
    expect(labels(toTeacherSnapshot(state, emptyPresence(state.activity), SERVER_TIME).round.questions)).toEqual(expected);
    expect(labels(toStudentSnapshot(state, 'g1', SERVER_TIME).round.questions)).toEqual(expected);
    expect(labels(toScreenSnapshot(state, SERVER_TIME).round.questions)).toEqual(expected);
  });

  describe('時限與判錯（006 data-model「快照的修改」）', () => {
    const timer = {
      limitSeconds: 60,
      startedAt: '2026-11-03T06:05:00.000Z',
      endsAt: '2026-11-03T06:06:30.000Z',
      extensions: [{ at: '2026-11-03T06:05:40.000Z', addSeconds: 30, by: SAMPLE_TEACHER_BY }],
    };
    const judgment = { kind: 'judgment', seq: 2, at: '2026-11-03T06:20:00.000Z', questionNumber: 3, groupId: 'g1', action: 'mark-wrong', by: SAMPLE_TEACHER_BY } as const;

    it('不限時時沒有 timer；有時限時三種快照都帶結束時間點與總時限（時限 + 延長）', () => {
      const plain = stateOf(activityInPhase('running'));
      expect(toTeacherSnapshot(plain, emptyPresence(plain.activity), SERVER_TIME)).not.toHaveProperty('timer');
      const timed = stateOf(activityInPhase('running', { timer }));
      const expected = { endsAt: '2026-11-03T06:06:30.000Z', totalSeconds: 90 };
      expect(TeacherSnapshotSchema.parse(toTeacherSnapshot(timed, emptyPresence(timed.activity), SERVER_TIME)).timer).toEqual(expected);
      expect(StudentSnapshotSchema.parse(toStudentSnapshot(timed, 'g1', SERVER_TIME)).timer).toEqual(expected);
      expect(ScreenSnapshotSchema.parse(toScreenSnapshot(timed, SERVER_TIME)).timer).toEqual(expected);
    });

    it('學生與大螢幕的版本號隨延長與判錯遞增（結果公開，所以不透露別組的作答）', () => {
      const ended = activityInPhase('ended');
      const base = stateOf(ended, [submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 3 })]);
      const judged = stateOf(ended, [...base.events, judgment]);
      expect(studentRevision(judged, 'g2')).toBe(studentRevision(base, 'g2') + 1);
      expect(screenRevision(judged)).toBe(screenRevision(base) + 1);
      expect(teacherRevision(judged)).toBe(teacherRevision(base) + 1);
      const running = activityInPhase('running');
      const extended = stateOf({ ...running, revision: running.revision + 1, timer });
      const unextended = stateOf({ ...running, timer: { ...timer, endsAt: '2026-11-03T06:06:00.000Z', extensions: [] } });
      expect(studentRevision(extended, 'g2')).toBe(studentRevision(unextended, 'g2') + 1);
      expect(screenRevision(extended)).toBe(screenRevision(unextended) + 1);
      expect(teacherRevision(extended)).toBe(teacherRevision(unextended) + 1);
    });
  });

  describe('學生版的作答欄位（003 data-model「快照的修改」）', () => {
    const running = activityInPhase('running');
    const events = [
      submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 3, answers: [' 0 '] }),
      submissionEvent({ seq: 2, groupId: 'g2', questionNumber: 4, answers: ['IP'] }),
      submissionEvent({ seq: 3, groupId: 'g1', questionNumber: 4, answers: [''], outcome: { kind: 'rejected', reason: 'ANSWER_EMPTY' } }),
    ];
    const shown = { ...running, revision: 3, questionTextToggles: [{ show: true, at: '2026-11-03T06:06:00.000Z', by: SAMPLE_TEACHER_BY }] };

    it('myAnswers 只有本組被接受的提交；以 strict schema 解析通過', () => {
      const snapshot = toStudentSnapshot(stateOf(running, events), 'g1', SERVER_TIME);
      expect(StudentSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(snapshot.myAnswers).toEqual([{ questionNumber: 3, answers: ['0'], submittedAt: events[0]!.receivedAt }]);
      expect(JSON.stringify(snapshot)).not.toContain('IP');
      expect(toStudentSnapshot(stateOf(running, events), 'g3', SERVER_TIME).myAnswers).toEqual([]);
    });

    it('開關關閉時 questionTexts 為 null；打開時有每題的敘述', () => {
      expect(toStudentSnapshot(stateOf(running), 'g1', SERVER_TIME)).toMatchObject({ showQuestionText: false, questionTexts: null });
      const snapshot = toStudentSnapshot(stateOf(shown), 'g1', SERVER_TIME);
      expect(StudentSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(snapshot.showQuestionText).toBe(true);
      expect(snapshot.questionTexts?.map((text) => text.number)).toEqual([1, 2, 3, 4]);
      expect(snapshot.questionTexts?.[2]?.description).toBe(t2QuestionSet().questions[2]?.description);
    });

    it('老師版有「題 × 組」矩陣，以 TeacherSnapshotSchema 解析通過', () => {
      const snapshot = toTeacherSnapshot(stateOf(running, events), emptyPresence(running), SERVER_TIME);
      expect(TeacherSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(snapshot.answers.map((row) => [row.questionNumber, row.winnerGroupId, row.entries.map((entry) => entry.groupId)])).toEqual([
        [1, null, []],
        [2, null, []],
        [3, 'g1', ['g1']],
        [4, 'g2', ['g2']],
      ]);
    });

    it('老師版有 showQuestionText', () => {
      expect(toTeacherSnapshot(stateOf(running), emptyPresence(running), SERVER_TIME).showQuestionText).toBe(false);
      expect(toTeacherSnapshot(stateOf(shown), emptyPresence(shown), SERVER_TIME).showQuestionText).toBe(true);
    });

    it('大螢幕版不受開關與作答影響', () => {
      const snapshot = toScreenSnapshot(stateOf(shown, events), SERVER_TIME);
      expect(ScreenSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(JSON.stringify(snapshot)).not.toContain('description');
    });
  });

  describe('別組與被拒收的提交不改變第 1 組的快照；大螢幕只多了已送出組數（003 FR-020、FR-021、tasks T055；004 FR-021）', () => {
    it('加入其他組被接受的提交與任何被拒收的提交後，第 1 組的學生版（不含 serverTime）完全相同；大螢幕只有組數與版本號改變', () => {
      const running = activityInPhase('running');
      const base = [submissionEvent({ seq: 1, groupId: 'g1', questionNumber: 3 })];
      const more = [
        ...base,
        submissionEvent({ seq: 2, groupId: 'g2', questionNumber: 3, answers: ['G2-SECRET'] }),
        submissionEvent({ seq: 3, groupId: 'g1', questionNumber: 3, answers: ['G1-REJECTED'], outcome: { kind: 'rejected', reason: 'ALREADY_SUBMITTED' } }),
        submissionEvent({ seq: 4, groupId: 'g3', questionNumber: 1, answers: ['', 'x'], outcome: { kind: 'rejected', reason: 'GROUP_INCOMPLETE' } }),
      ];
      const later = new Date(SERVER_TIME.getTime() + 60_000);
      const { serverTime: _a, ...before } = toStudentSnapshot(stateOf(running, base), 'g1', SERVER_TIME);
      const { serverTime: _b, ...after } = toStudentSnapshot(stateOf(running, more), 'g1', later);
      expect(after).toEqual(before);
      const { serverTime: _c, ...screenBefore } = toScreenSnapshot(stateOf(running, base), SERVER_TIME);
      const { serverTime: _d, ...screenAfter } = toScreenSnapshot(stateOf(running, more), later);
      expect(screenAfter).toEqual({
        ...screenBefore,
        revision: screenBefore.revision + 1,
        submittedCounts: screenBefore.submittedCounts.map((count) => (count.questionNumber === 3 ? { ...count, count: 2 } : count)),
      });
      const screenText = JSON.stringify(screenAfter);
      for (const secret of ['G2-SECRET', 'G1-REJECTED', '"groupId"']) expect(screenText).not.toContain(secret);
    });
  });
});
