import {
  type Activity,
  type Presence,
  type RankingRuleView,
  type ScreenSnapshot,
  type StudentSnapshot,
  type TeacherSnapshot,
  type TimerView,
  capFor,
  currentShowQuestionText,
  totalTimerSeconds,
} from '@buzzer/shared';
import { myAnswers, questionDescription, questionTexts, teacherAnswers } from '../buzzing/answer-views';
import { acceptedSubmissionCount, publicResults, submittedCounts } from '../results/activity-results';
import type { ActivityState } from './activity-service';
import { currentRound, roundQuestions, subQuestionLabels } from './rounds';

/**
 * 狀態快照（002 data-model「狀態快照」）：純函式，依角色只放該角色可以看到的資料。
 * 003 起輸入是活動加上事件紀錄（`ActivityState`），版本號依角色計算（003 research R-08）；
 * 004～006 在這裡加入各自的欄位。
 */

/**
 * 依角色的版本號（003 data-model「版本號」、005 data-model）。三個公式都只會遞增，重新啟動後由保存的資料重算出相同的值；
 * 沒有提交時都等於 002 的 `activity.revision`（活動檔每保存一次加 1：階段切換、題目敘述切換、規則更改、006 的延長時限）。
 */

/** 006：延長時限的次數與判錯事件數（結果對所有人公開，所以學生與大螢幕的版本號都計入）。 */
function judgingTimerChanges(state: ActivityState): number {
  return (state.activity.timer?.extensions.length ?? 0) + state.events.filter((event) => event.kind === 'judgment').length;
}

/** 老師版：任何改變（含被拒收的提交）都遞增。 */
export function teacherRevision(state: ActivityState): number {
  return state.activity.revision + state.events.length;
}

/**
 * 學生版：只隨這一組看得到的變化遞增（階段切換、題目敘述切換、規則更改、本組被接受的提交）。
 * 不能用老師版的版本號：版本號跳了多少就等於全班送出了幾次，會透露別組的作答狀況（R9）。
 */
export function studentRevision(state: ActivityState, groupId: string): number {
  const { activity, events } = state;
  const accepted = events.filter((event) => event.kind === 'submission' && event.groupId === groupId && event.outcome.kind === 'accepted').length;
  return 1 + activity.transitions.length + activity.questionTextToggles.length + activity.rankingRuleChanges.length + accepted + judgingTimerChanges(state);
}

/**
 * 大螢幕版：隨階段切換、規則更改與被接受的提交遞增（004 research R-03）。大螢幕顯示每題已送出的組數，
 * 組數本來就公開，所以版本號可以隨全班的提交數遞增；被拒收的提交不改變大螢幕的內容，不計入。
 */
export function screenRevision(state: ActivityState): number {
  return 1 + state.activity.transitions.length + state.activity.rankingRuleChanges.length + acceptedSubmissionCount(state) + judgingTimerChanges(state);
}

/** 006：有設定時限的活動才有（research R-08）；頁面以快照的 `serverTime` 計算時間差。 */
export function timerView(activity: Activity): TimerView | undefined {
  if (activity.timer === undefined) return undefined;
  return { endsAt: activity.timer.endsAt, totalSeconds: totalTimerSeconds(activity.timer) };
}

/** 本次採用的規則與每組最多成功的題數（005 FR-003）：上限依本回合的題數與組數計算，與均分上限規則用同一個函式。 */
export function rankingRuleView(activity: Activity): RankingRuleView {
  if (activity.rankingRule === 'speed') return { id: 'speed', cap: null };
  return { id: 'cap', cap: capFor(currentRound(activity).questionNumbers.length, activity.groups.length) };
}

/** 三種角色都看得到的公開資訊（不含題目敘述）；版本號由呼叫端依角色決定。 */
export function publicView(activity: Activity, revision: number, serverTime: Date) {
  const timer = timerView(activity);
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
    rankingRule: rankingRuleView(activity),
    revision,
    serverTime: serverTime.toISOString(),
    ...(timer === undefined ? {} : { timer }),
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
    results: publicResults(state),
  };
}

/** 大螢幕版：公開資訊、每題已送出的組數，結束後加上結果（FR-028；004 FR-021、FR-022）。 */
export function toScreenSnapshot(state: ActivityState, serverTime: Date): ScreenSnapshot {
  return { ...publicView(state.activity, screenRevision(state), serverTime), submittedCounts: submittedCounts(state), results: publicResults(state) };
}
