import { MyAnswerSchema } from '@buzzer/shared';
import { describe, expect, it } from 'vitest';
import { acceptedSubmission, myAnswers, questionTexts, toMyAnswer } from '../../../src/buzzing/answer-views';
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
});
