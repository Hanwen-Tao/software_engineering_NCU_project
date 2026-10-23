import type { Activity, Question, Round } from '@buzzer/shared';

/** 目前的回合；本次只有一個（D1）。 */
export function currentRound(activity: Activity): Round {
  const round = activity.rounds[0];
  if (round === undefined) throw new Error(`活動 ${activity.id} 沒有回合`);
  return round;
}

/** 目前回合的題目，依回合的題號順序。 */
export function roundQuestions(activity: Activity): Question[] {
  const byNumber = new Map(activity.questionSet.questions.map((question) => [question.number, question]));
  return currentRound(activity).questionNumbers.map((number) => {
    const question = byNumber.get(number);
    if (question === undefined) throw new Error(`活動 ${activity.id} 的回合包含不存在的第 ${number} 題`);
    return question;
  });
}

/** 本回合的某一題；題號不在本回合時為 `null`（003 FR-011）。 */
export function roundQuestion(activity: Activity, questionNumber: number): Question | null {
  if (!currentRound(activity).questionNumbers.includes(questionNumber)) return null;
  return activity.questionSet.questions.find((question) => question.number === questionNumber) ?? null;
}

/** 小題標籤，依小題順序；沒有標籤時為 `null`（003 data-model「回合題目」）。 */
export function subQuestionLabels(question: Question): (string | null)[] {
  return question.subQuestions.map((sub) => sub.label);
}
