import { type Activity, type Presence, type ScreenSnapshot, type StudentSnapshot, type TeacherSnapshot, currentShowQuestionText } from '@buzzer/shared';
import { myAnswers, questionDescription, questionTexts, teacherAnswers } from '../buzzing/answer-views';
import type { ActivityState } from './activity-service';
import { currentRound, roundQuestions, subQuestionLabels } from './rounds';

/**
 * 狀態快照（002 data-model「狀態快照」）：純函式，依角色只放該角色可以看到的資料。
 * 003 起輸入是活動加上事件紀錄（`ActivityState`），版本號依角色計算（003 research R-08）；
 * 004～006 在這裡加入各自的欄位。
 */

/**
 * 依角色的版本號（003 data-model「版本號」）。三個公式都只會遞增，重新啟動後由保存的資料重算出相同的值；
 * 沒有提交與題目敘述切換時都等於 002 的 `activity.revision`。
 */

/** 老師版：任何改變（含被拒收的提交）都遞增。 */
export function teacherRevision(state: ActivityState): number {
  return state.activity.revision + state.events.length;
}

/**
 * 學生版：只隨這一組看得到的變化遞增（階段切換、題目敘述切換、本組被接受的提交）。
 * 不能用老師版的版本號：版本號跳了多少就等於全班送出了幾次，會透露別組的作答狀況（R9）。
 */
export function studentRevision(state: ActivityState, groupId: string): number {
  const { activity, events } = state;
  const accepted = events.filter((event) => event.kind === 'submission' && event.groupId === groupId && event.outcome.kind === 'accepted').length;
  return 1 + activity.transitions.length + activity.questionTextToggles.length + accepted;
}

/** 大螢幕版：只隨階段切換遞增（004 加入已送出組數時調整）。 */
export function screenRevision(state: ActivityState): number {
  return 1 + state.activity.transitions.length;
}

/** 三種角色都看得到的公開資訊（不含題目敘述）；版本號由呼叫端依角色決定。 */
export function publicView(activity: Activity, revision: number, serverTime: Date) {
  return {
    activityId: activity.id,
    code: activity.code,
    name: activity.name,
    phase: activity.phase,
    groups: activity.groups.map((group) => ({ id: group.id, order: group.order, name: group.name })),
    round: {
      id: currentRound(activity).id,
      questions: roundQuestions(activity).map((question) => ({
        number: question.number,
        type: question.type,
        subQuestionCount: question.subQuestions.length,
        subQuestionLabels: subQuestionLabels(question),
      })),
    },
    revision,
    serverTime: serverTime.toISOString(),
  };
}

/** 沒有任何學生在線上時的人數（每組 0）。 */
export function emptyPresence(activity: Activity): Presence {
  return { activityId: activity.id, online: Object.fromEntries(activity.groups.map((group) => [group.id, 0])) };
}

/** 老師版：公開資訊加上題目敘述、建立時間、切換紀錄、題目集名稱、各組線上人數與「題 × 組」矩陣。 */
export function toTeacherSnapshot(state: ActivityState, presence: Presence, serverTime: Date): TeacherSnapshot {
  const { activity } = state;
  const view = publicView(activity, teacherRevision(state), serverTime);
  const questions = new Map(activity.questionSet.questions.map((question) => [question.number, question]));
  return {
    ...view,
    round: {
      id: view.round.id,
      questions: view.round.questions.map((question) => {
        const source = questions.get(question.number);
        return { ...question, description: source === undefined ? null : questionDescription(source) };
      }),
    },
    createdAt: activity.createdAt,
    transitions: activity.transitions,
    questionSetName: activity.questionSet.name,
    presence,
    showQuestionText: currentShowQuestionText(activity),
    answers: teacherAnswers(state),
  };
}

/**
 * 學生版：公開資訊、自己的組別與本組的作答狀態，不含其他組別的任何資料（FR-027、R9）。
 * 作答資料只經過 `myAnswers` 產生，沒有序號與順位（003 FR-020）；題目敘述只在開關打開時才有（003 FR-002）。
 */
export function toStudentSnapshot(state: ActivityState, groupId: string, serverTime: Date): StudentSnapshot {
  const { activity } = state;
  const group = activity.groups.find((candidate) => candidate.id === groupId);
  if (group === undefined) throw new Error(`活動 ${activity.id} 沒有組別 ${groupId}`);
  const showQuestionText = currentShowQuestionText(activity);
  return {
    ...publicView(activity, studentRevision(state, groupId), serverTime),
    myGroup: { id: group.id, name: group.name },
    myAnswers: myAnswers(state, groupId),
    showQuestionText,
    questionTexts: showQuestionText ? questionTexts(activity) : null,
  };
}

/** 大螢幕版：只有公開資訊，結束前不含任何答案（FR-028）；004 在結束後加入結果。 */
export function toScreenSnapshot(state: ActivityState, serverTime: Date): ScreenSnapshot {
  return publicView(state.activity, screenRevision(state), serverTime);
}
