import { MyAnswerSchema, TeacherQuestionAnswersSchema } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { acceptedSubmission, myAnswers, questionTexts, teacherAnswers, toMyAnswer } from '../../../src/buzzing/answer-views';
import { rankingRuleFor } from '../../../src/buzzing/ranking';
import { activityInPhase, stateOf } from '../../helpers/activity-sample';
import { submissionEvent } from '../../helpers/event-sample';
import { t2QuestionSet } from '../../helpers/fake-question-set-repository';

const running = activityInPhase('running');
const rejected = { kind: 'rejected', reason: 'ANSWER_TOO_LONG' } as const;

describe('作答狀態的檢視（003 research R-08）', () => {
  const events = [
    submissionEvent({ seq: 1, questionNumber: 4, answers: [' IP '] }),
    submissionEvent({ seq: 2, groupId: 'g2', questionNumber: 3, answers: ['0'] }),
    submissionEvent({ seq: 3, questionNumber: 1, answers: ['CPU', ''], outcome: { kind: 'rejected', reason: 'GROUP_INCOMPLETE' } }),
    submissionEvent({ seq: 4, questionNumber: 1, answers: ['CPU', '作業系統'] }),
    submissionEvent({ seq: 5, questionNumber: 3, answers: ['x'.repeat(201)], outcome: rejected }),
  ];

  it('myAnswers 只含本組被接受的提交，依回合題目順序；答案是正規化後的值，submittedAt 是收到時間', () => {
    const answers = myAnswers(stateOf(running, events), 'g1');
    expect(answers).toEqual([
      { questionNumber: 1, answers: ['CPU', '作業系統'], submittedAt: events[3]!.receivedAt },
      { questionNumber: 4, answers: ['IP'], submittedAt: events[0]!.receivedAt },
    ]);
    for (const answer of answers) expect(MyAnswerSchema.parse(answer)).toEqual(answer);
  });

  it('其他組的提交與本組被拒收的提交都不出現', () => {
    expect(myAnswers(stateOf(running, events), 'g2')).toEqual([{ questionNumber: 3, answers: ['0'], submittedAt: events[1]!.receivedAt }]);
    expect(myAnswers(stateOf(running, events), 'g3')).toEqual([]);
  });

  it('toMyAnswer 不帶序號、提交編號、分頁代碼與原文', () => {
    const answer = toMyAnswer(events[0]!);
    expect(Object.keys(answer).sort()).toEqual(['answers', 'questionNumber', 'submittedAt']);
    expect(JSON.stringify(answer)).not.toContain(events[0]!.submissionId);
  });

  it('acceptedSubmission 找到本組該題被接受的那一筆；沒有時為 null', () => {
    expect(acceptedSubmission(events, 'g1', 1)?.seq).toBe(4);
    expect(acceptedSubmission(events, 'g1', 3)).toBeNull();
    expect(acceptedSubmission(events, 'g2', 3)?.seq).toBe(2);
  });

  it('questionTexts 依回合題目順序回傳 T2 每題的題目敘述與各小題的敘述', () => {
    const texts = questionTexts(running);
    expect(texts).toEqual(
      t2QuestionSet().questions.map((question) => ({
        number: question.number,
        description: question.description,
        subQuestions: question.subQuestions.map((sub) => sub.description),
      })),
    );
    expect(texts[0]?.subQuestions[1]).toContain('Windows');
  });

  it('題目敘述是空字串時為 null', () => {
    const activity = {
      ...running,
      questionSet: {
        ...running.questionSet,
        questions: running.questionSet.questions.map((question) => ({
          ...question,
          description: '',
          subQuestions: question.subQuestions.map((sub) => ({ ...sub, description: null })),
        })),
      },
    };
    expect(questionTexts(activity).map((text) => text.description)).toEqual([null, null, null, null]);
    expect(questionTexts(activity)[0]?.subQuestions).toEqual([null, null]);
  });

  describe('老師的「題 × 組」矩陣（FR-019）', () => {
    const matrixEvents = [
      ...events,
      submissionEvent({ seq: 6, groupId: 'g3', questionNumber: 1, answers: [' GPU ', '系統'] }),
      submissionEvent({ seq: 7, groupId: 'g2', questionNumber: 1, answers: ['CPU', 'OS'], outcome: { kind: 'rejected', reason: 'ANSWER_COUNT_MISMATCH' } }),
    ];

    it('依回合題目順序每題一筆；entries 依順位排序，有組別、順位、序號、正規化後的答案與送出時間', () => {
      const matrix = teacherAnswers(stateOf(running, matrixEvents));
      expect(matrix.map((row) => row.questionNumber)).toEqual([1, 2, 3, 4]);
      expect(matrix[0]).toEqual({
        questionNumber: 1,
        winnerGroupId: 'g1',
        noWinnerNote: null,
        entries: [
          { groupId: 'g1', position: 1, finalPosition: 1, skipped: false, note: null, seq: 4, answers: ['CPU', '作業系統'], submittedAt: matrixEvents[3]!.receivedAt },
          { groupId: 'g3', position: 2, finalPosition: 2, skipped: false, note: null, seq: 6, answers: ['GPU', '系統'], submittedAt: matrixEvents[5]!.receivedAt },
        ],
      });
      for (const row of matrix) expect(TeacherQuestionAnswersSchema.parse(row)).toEqual(row);
    });

    it('還沒送出的組別不在 entries 中；被拒收的提交不出現；沒有人送出的題目沒有成功組', () => {
      const matrix = teacherAnswers(stateOf(running, matrixEvents));
      expect(matrix[1]).toEqual({ questionNumber: 2, winnerGroupId: null, noWinnerNote: null, entries: [] });
      expect(matrix[2]?.entries.map((entry) => entry.groupId)).toEqual(['g2']);
      expect(matrix.flatMap((row) => row.entries).map((entry) => entry.seq)).not.toContain(7);
    });

    it('成功組與 rankingRuleFor(activity).rank 的結果相同', () => {
      const matrix = teacherAnswers(stateOf(running, matrixEvents));
      const ranking = rankingRuleFor(running).rank({ events: matrixEvents, questionNumbers: [1, 2, 3, 4], groups: running.groups });
      expect(matrix.map((row) => row.winnerGroupId)).toEqual(ranking.map((row) => row.winner?.groupId ?? null));
    });

    it('純速度：每一格的最終順位等於原始順位、沒有跳過與說明，每題沒有原因（005 tasks T010）', () => {
      for (const row of teacherAnswers(stateOf(running, matrixEvents))) {
        expect(row.noWinnerNote).toBeNull();
        for (const entry of row.entries) expect(entry).toMatchObject({ finalPosition: entry.position, skipped: false, note: null });
      }
    });
  });
});
