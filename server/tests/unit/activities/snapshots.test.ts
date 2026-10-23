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
      expect(Object.keys(snapshot).sort()).toEqual(['activityId', 'code', 'groups', 'myGroup', 'name', 'phase', 'revision', 'round', 'serverTime']);
      expect(snapshot.myGroup).toEqual({ id: 'g3', name: '第 3 組' });
      expect(snapshot.revision).toBe(2);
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
    it('只有公開資訊：名稱、代碼、階段、組別、題號與版本號；以 strict schema 解析通過', () => {
      const activity = activityInPhase('ended');
      const snapshot = toScreenSnapshot(stateOf(activity), SERVER_TIME);
      expect(ScreenSnapshotSchema.parse(snapshot)).toEqual(snapshot);
      expect(Object.keys(snapshot).sort()).toEqual(['activityId', 'code', 'groups', 'name', 'phase', 'revision', 'round', 'serverTime']);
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

    it('大螢幕版只隨階段切換遞增', () => {
      const events = [submissionEvent({ seq: 1 }), submissionEvent({ seq: 2, groupId: 'g2', outcome: rejected })];
      const withToggles = { ...running, revision: running.revision + 1, questionTextToggles: toggled([true]) };
      expect(screenRevision(stateOf(withToggles, events))).toBe(2);
      expect(screenRevision(stateOf(activityInPhase('ended'), events))).toBe(3);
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
});
