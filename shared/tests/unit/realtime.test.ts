import { describe, expect, it } from 'vitest';
import {
  API_ERROR_STATUS,
  AckFailureSchema,
  ChangePhaseRequestSchema,
  MyAnswerSchema,
  CreateActivityRequestSchema,
  RoundQuestionViewSchema,
  ScreenSnapshotSchema,
  StudentActivityResponseSchema,
  StudentIdentitySchema,
  StudentJoinRequestSchema,
  StudentSnapshotSchema,
  TeacherSessionRequestSchema,
  RankingRuleViewSchema,
  TeacherSnapshotSchema,
} from '../../src';

const publicInfo = {
  activityId: '7d1f3c2a-5b6e-4a8f-9c0d-1e2f3a4b5c6d',
  code: 'K7M2QX',
  name: '計算機概論學習單',
  phase: 'preparing',
  groups: [
    { id: 'g1', order: 1, name: '第 1 組' },
    { id: 'g2', order: 2, name: '第 2 組' },
  ],
  round: { id: 'r1', questions: [{ number: 1, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'] }] },
  rankingRule: { id: 'speed', cap: null },
  revision: 1,
  serverTime: '2026-11-03T06:00:00.000Z',
} as const;

/** 大螢幕版的公開資訊加上 004 的已送出組數與結果。 */
const screenInfo = { ...publicInfo, submittedCounts: [{ questionNumber: 1, count: 0 }], results: null };

describe('即時事件 schema（002 contracts/realtime.md）', () => {
  it('學生版快照只允許公開資訊與自己的組別（strict，R-05）', () => {
    const snapshot = { ...publicInfo, myGroup: { id: 'g1', name: '第 1 組' }, myAnswers: [], showQuestionText: false, questionTexts: null, results: null };
    expect(StudentSnapshotSchema.safeParse(snapshot).success).toBe(true);
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, presence: { activityId: 'a', online: {} } }).success).toBe(false);
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, otherGroups: [] }).success).toBe(false);
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, myGroup: { id: 'g1', name: '第 1 組', answers: [] } }).success).toBe(false);
    const withDescription = { ...snapshot, round: { id: 'r1', questions: [{ number: 1, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'], description: '題組' }] } };
    expect(StudentSnapshotSchema.safeParse(withDescription).success).toBe(false);
  });

  it('大螢幕版只允許公開資訊（strict，FR-028）', () => {
    expect(ScreenSnapshotSchema.safeParse(screenInfo).success).toBe(true);
    expect(ScreenSnapshotSchema.safeParse({ ...screenInfo, myGroup: { id: 'g1', name: '第 1 組' } }).success).toBe(false);
    expect(ScreenSnapshotSchema.safeParse({ ...screenInfo, presence: { activityId: 'a', online: {} } }).success).toBe(false);
  });

  it('老師版另外有題目敘述、切換紀錄與線上人數', () => {
    const snapshot = {
      ...publicInfo,
      round: { id: 'r1', questions: [{ number: 1, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）', '（2）'], description: '題組' }] },
      createdAt: '2026-11-03T06:00:00.000Z',
      transitions: [],
      questionSetName: 'T2-group - 學習單',
      presence: { activityId: publicInfo.activityId, online: { g1: 2, g2: 0 } },
      showQuestionText: false,
      answers: [
        {
          questionNumber: 1,
          winnerGroupId: 'g2',
          noWinnerNote: null,
          entries: [{ groupId: 'g2', position: 1, finalPosition: 1, skipped: false, note: null, seq: 41, answers: ['CPU', '作業系統'], submittedAt: '2026-11-03T06:07:01.120Z' }],
        },
      ],
    };
    expect(TeacherSnapshotSchema.safeParse(snapshot).success).toBe(true);
    expect(TeacherSnapshotSchema.safeParse({ ...snapshot, answers: undefined }).success).toBe(false);
  });

  it('切換階段只接受前進到搶答中或已結束', () => {
    expect(ChangePhaseRequestSchema.safeParse({ activityId: 'a', to: 'running' }).success).toBe(true);
    expect(ChangePhaseRequestSchema.safeParse({ activityId: 'a', to: 'preparing' }).success).toBe(false);
  });

  it('分頁代碼必須是 32 個小寫十六進位字元', () => {
    const join = { code: ' k7m2qx ', groupId: 'g1', participantId: 'a'.repeat(32) };
    expect(StudentJoinRequestSchema.safeParse(join).success).toBe(true);
    expect(StudentJoinRequestSchema.safeParse({ ...join, participantId: 'a'.repeat(31) }).success).toBe(false);
    expect(StudentJoinRequestSchema.safeParse({ ...join, participantId: 'G'.repeat(32) }).success).toBe(false);
    expect(StudentIdentitySchema.safeParse({ code: 'K7M2QX', activityId: 'a', groupId: 'g1', participantId: '0'.repeat(32) }).success).toBe(true);
    expect(StudentIdentitySchema.safeParse({ code: 'k7m2qx', activityId: 'a', groupId: 'g1', participantId: '0'.repeat(32) }).success).toBe(false);
  });

  it('失敗的回覆和 HTTP 錯誤格式相同', () => {
    expect(AckFailureSchema.safeParse({ ok: false, error: { code: 'NOT_TEACHER', message: '只有老師可以切換階段。', hint: '請在老師頁面操作。' } }).success).toBe(true);
    expect(AckFailureSchema.safeParse({ ok: false, error: { code: 'OOPS', message: 'x' } }).success).toBe(false);
  });
});

describe('002 的 HTTP API schema（contracts/http-api.md）', () => {
  it('新增的錯誤代碼與 HTTP 狀態', () => {
    expect(API_ERROR_STATUS).toMatchObject({
      TEACHER_AUTH_REQUIRED: 401,
      PIN_INCORRECT: 401,
      ACTIVITY_NOT_FOUND: 404,
      ACTIVITY_CODE_NOT_FOUND: 404,
      GROUP_NOT_FOUND: 404,
      INVALID_GROUP_COUNT: 422,
      INVALID_GROUP_NAME: 422,
      INVALID_ACTIVITY_NAME: 422,
      PHASE_ALREADY_CURRENT: 409,
      PHASE_SKIPPED: 409,
      PHASE_BACKWARD: 409,
    });
  });

  it('PIN 去除前後空白後 1～64 字', () => {
    expect(TeacherSessionRequestSchema.parse({ pin: ' 2468 ' })).toEqual({ pin: '2468' });
    expect(TeacherSessionRequestSchema.safeParse({ pin: '   ' }).success).toBe(false);
    expect(TeacherSessionRequestSchema.safeParse({ pin: '9'.repeat(65) }).success).toBe(false);
  });

  it('建立活動：groups 最多 50 個，名稱可省略', () => {
    expect(CreateActivityRequestSchema.safeParse({ questionSetId: 'q', groups: ['A', 'B'] }).success).toBe(true);
    expect(CreateActivityRequestSchema.safeParse({ questionSetId: 'q', groups: Array.from({ length: 51 }, () => 'A') }).success).toBe(false);
  });

  it('學生查詢活動的回應只有公開資訊（strict）', () => {
    const body = { activityId: 'a', code: 'K7M2QX', name: 'x', phase: 'preparing', groups: [{ id: 'g1', order: 1, name: '第 1 組' }] };
    expect(StudentActivityResponseSchema.safeParse(body).success).toBe(true);
    expect(StudentActivityResponseSchema.safeParse({ ...body, questionSetId: 'q' }).success).toBe(false);
  });
});

describe('003 的快照擴充與錯誤代碼（003 data-model、contracts/realtime.md）', () => {
  it('回合題目的小題標籤數量必須等於小題數', () => {
    expect(RoundQuestionViewSchema.safeParse({ number: 3, type: 'single', subQuestionCount: 1, subQuestionLabels: [null] }).success).toBe(true);
    expect(RoundQuestionViewSchema.safeParse({ number: 1, type: 'group', subQuestionCount: 2, subQuestionLabels: ['（1）'] }).success).toBe(false);
    const teacher = TeacherSnapshotSchema.shape.round.shape.questions.element;
    expect(teacher.safeParse({ number: 1, type: 'group', subQuestionCount: 2, subQuestionLabels: [null], description: null }).success).toBe(false);
  });

  it('本組的作答狀態沒有序號、順位與成功與否（FR-020）', () => {
    const answer = { questionNumber: 3, answers: ['0'], submittedAt: '2026-11-03T06:07:01.120Z' };
    expect(MyAnswerSchema.safeParse(answer).success).toBe(true);
    expect(MyAnswerSchema.safeParse({ ...answer, seq: 41 }).success).toBe(false);
    expect(MyAnswerSchema.safeParse({ ...answer, position: 1 }).success).toBe(false);
    expect(MyAnswerSchema.safeParse({ ...answer, winner: true }).success).toBe(false);
  });

  it('學生版有本組的作答狀態與題目敘述；多出答案、序號、順位、成功組或矩陣時失敗（FR-020、R9）', () => {
    const answer = { questionNumber: 1, answers: ['CPU', '作業系統'], submittedAt: '2026-11-03T06:07:01.120Z' };
    const texts = [{ number: 1, description: '題組', subQuestions: ['第一小題', null] }];
    const snapshot = { ...publicInfo, myGroup: { id: 'g1', name: '第 1 組' }, myAnswers: [answer], showQuestionText: true, questionTexts: texts, results: null };
    expect(StudentSnapshotSchema.safeParse(snapshot).success).toBe(true);
    for (const key of ['answers', 'seq', 'position', 'winnerGroupId', 'entries']) {
      expect(StudentSnapshotSchema.safeParse({ ...snapshot, [key]: [] }).success).toBe(false);
    }
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, myAnswers: [{ ...answer, seq: 1 }] }).success).toBe(false);
    expect(StudentSnapshotSchema.safeParse({ ...snapshot, questionTexts: [{ ...texts[0], answer: 'CPU' }] }).success).toBe(false);
    const { myAnswers: _omitted, ...withoutAnswers } = snapshot;
    expect(StudentSnapshotSchema.safeParse(withoutAnswers).success).toBe(false);
  });

  it('新增的 10 個錯誤代碼與 HTTP 狀態', () => {
    expect(API_ERROR_STATUS).toMatchObject({
      NOT_STUDENT: 403,
      SUBMISSION_NOT_OPEN: 409,
      SUBMISSION_CLOSED: 409,
      QUESTION_NOT_IN_ROUND: 404,
      ALREADY_SUBMITTED: 409,
      ANSWER_COUNT_MISMATCH: 422,
      ANSWER_EMPTY: 422,
      GROUP_INCOMPLETE: 422,
      ANSWER_TOO_LONG: 422,
      ACTIVITY_ENDED: 409,
    });
  });
});

describe('005 的快照擴充（005 data-model「快照的修改」）', () => {
  const student = { ...publicInfo, myGroup: { id: 'g1', name: '第 1 組' }, myAnswers: [], showQuestionText: false, questionTexts: null, results: null };

  it('規則與上限：只有均分上限有上限', () => {
    expect(RankingRuleViewSchema.safeParse({ id: 'speed', cap: null }).success).toBe(true);
    expect(RankingRuleViewSchema.safeParse({ id: 'cap', cap: 2 }).success).toBe(true);
    expect(RankingRuleViewSchema.safeParse({ id: 'cap', cap: null }).success).toBe(false);
    expect(RankingRuleViewSchema.safeParse({ id: 'speed', cap: 2 }).success).toBe(false);
    expect(RankingRuleViewSchema.safeParse({ id: 'cap', cap: 2, skipped: [] }).success).toBe(false);
  });

  it('三種快照都要有規則', () => {
    const { rankingRule: _omitted, ...withoutRule } = screenInfo;
    expect(ScreenSnapshotSchema.safeParse(withoutRule).success).toBe(false);
    expect(StudentSnapshotSchema.safeParse({ ...student, rankingRule: undefined }).success).toBe(false);
    expect(ScreenSnapshotSchema.safeParse({ ...screenInfo, rankingRule: { id: 'cap', cap: 2 } }).success).toBe(true);
  });

  it('學生版與大螢幕版多出最終順位、跳過或說明時失敗（FR-013、R9）', () => {
    for (const extra of [{ finalPosition: 1 }, { skipped: true }, { note: '第 1 組已達上限 2 題' }, { noWinnerNote: null }]) {
      expect(StudentSnapshotSchema.safeParse({ ...student, ...extra }).success).toBe(false);
      expect(ScreenSnapshotSchema.safeParse({ ...screenInfo, ...extra }).success).toBe(false);
    }
    const answer = { questionNumber: 1, answers: ['CPU', '作業系統'], submittedAt: '2026-11-03T06:07:01.120Z' };
    expect(StudentSnapshotSchema.safeParse({ ...student, myAnswers: [{ ...answer, skipped: true }] }).success).toBe(false);
    expect(StudentSnapshotSchema.safeParse({ ...student, myAnswers: [{ ...answer, finalPosition: null }] }).success).toBe(false);
  });
});
