import type { Activity, Presence, Round, ScreenSnapshot, StudentSnapshot, TeacherSnapshot } from '@buzzer/shared';

/**
 * 狀態快照（002 data-model「狀態快照」）：純函式，依角色只放該角色可以看到的資料。
 * 學生版與大螢幕版由 US2、US5 加入；003～006 在這裡加入各自的欄位。
 */

/** 目前的回合；本次只有一個（D1）。 */
export function currentRound(activity: Activity): Round {
  const round = activity.rounds[0];
  if (round === undefined) throw new Error(`活動 ${activity.id} 沒有回合`);
  return round;
}

/** 三種角色都看得到的公開資訊（不含題目敘述）。 */
export function publicView(activity: Activity, serverTime: Date) {
  const round = currentRound(activity);
  const questions = new Map(activity.questionSet.questions.map((question) => [question.number, question]));
  return {
    activityId: activity.id,
    code: activity.code,
    name: activity.name,
    phase: activity.phase,
    groups: activity.groups.map((group) => ({ id: group.id, order: group.order, name: group.name })),
    round: {
      id: round.id,
      questions: round.questionNumbers.map((number) => {
        const question = questions.get(number);
        if (question === undefined) throw new Error(`活動 ${activity.id} 的回合包含不存在的第 ${number} 題`);
        return { number, type: question.type, subQuestionCount: question.subQuestions.length };
      }),
    },
    revision: activity.revision,
    serverTime: serverTime.toISOString(),
  };
}

/** 沒有任何學生在線上時的人數（每組 0）。 */
export function emptyPresence(activity: Activity): Presence {
  return { activityId: activity.id, online: Object.fromEntries(activity.groups.map((group) => [group.id, 0])) };
}

/** 老師版：公開資訊加上題目敘述、建立時間、切換紀錄、題目集名稱與各組線上人數。 */
export function toTeacherSnapshot(activity: Activity, presence: Presence, serverTime: Date): TeacherSnapshot {
  const view = publicView(activity, serverTime);
  const descriptions = new Map(activity.questionSet.questions.map((question) => [question.number, question.description]));
  return {
    ...view,
    round: {
      id: view.round.id,
      questions: view.round.questions.map((question) => {
        const description = descriptions.get(question.number) ?? '';
        return { ...question, description: description === '' ? null : description };
      }),
    },
    createdAt: activity.createdAt,
    transitions: activity.transitions,
    questionSetName: activity.questionSet.name,
    presence,
  };
}

/** 學生版：公開資訊與自己的組別，不含其他組別的任何資料與題目敘述（FR-027、R9）。 */
export function toStudentSnapshot(activity: Activity, groupId: string, serverTime: Date): StudentSnapshot {
  const group = activity.groups.find((candidate) => candidate.id === groupId);
  if (group === undefined) throw new Error(`活動 ${activity.id} 沒有組別 ${groupId}`);
  return { ...publicView(activity, serverTime), myGroup: { id: group.id, name: group.name } };
}

/** 大螢幕版：只有公開資訊，結束前不含任何答案（FR-028）；004 在結束後加入結果。 */
export function toScreenSnapshot(activity: Activity, serverTime: Date): ScreenSnapshot {
  return publicView(activity, serverTime);
}
