import { type StudentSnapshot, describeRankingRule, formatTaipeiSeconds, subQuestionDisplayLabel } from '@buzzer/shared';
import { Countdown } from '../../components/Countdown';
import { PhaseBadge } from '../../components/PhaseBadge';
import { secondaryButton } from '../../components/styles';
import type { ClientSocket } from '../../realtime/socket';
import { AnswerSheet } from './AnswerSheet';
import { ANSWER_MESSAGES, STUDENT_MESSAGES } from './messages';
import { StudentResults } from './StudentResults';

export interface StudentPhaseViewProps {
  snapshot: StudentSnapshot;
  onLeave: () => void;
  /** 送出答案使用的連線與連線狀態（003）。 */
  socket: ClientSocket | null;
  connected: boolean;
}

/**
 * 學生加入後的畫面（FR-017～FR-019）：上方是自己的組別與「離開活動」，下方依階段顯示。
 * 沒有任何老師控制項；搶答中每題一張作答卡片（003），已結束時顯示結果（004 FR-002）與本組送出的答案。
 * 006：有時限時在階段下方倒數。
 */
export function StudentPhaseView({ snapshot, onLeave, socket, connected }: StudentPhaseViewProps) {
  const questions = snapshot.round.questions;
  const text = {
    preparing: { title: STUDENT_MESSAGES.waiting, hint: STUDENT_MESSAGES.waitingHint },
    running: { title: STUDENT_MESSAGES.running, hint: STUDENT_MESSAGES.runningHint(questions.length) },
    ended: { title: STUDENT_MESSAGES.ended, hint: STUDENT_MESSAGES.endedHint },
  }[snapshot.phase];

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border-2 border-slate-900 bg-slate-50 px-4 py-3">
        <div>
          <p className="text-sm text-slate-700">{snapshot.name}</p>
          <p className="text-2xl font-bold">{snapshot.myGroup.name}</p>
          <p className="text-sm text-slate-700">{STUDENT_MESSAGES.rankingRule(describeRankingRule(snapshot.rankingRule))}</p>
        </div>
        <button type="button" className={secondaryButton} onClick={onLeave}>
          離開活動
        </button>
      </div>
      <div className="space-y-4 text-center">
        <PhaseBadge phase={snapshot.phase} size="large" />
        <h1 className="text-4xl font-bold">{text.title}</h1>
        <p className="text-lg">{text.hint}</p>
        <Countdown timer={snapshot.timer} serverTime={snapshot.serverTime} phase={snapshot.phase} variant="page" />
      </div>
      {snapshot.phase === 'running' ? <AnswerSheet snapshot={snapshot} socket={socket} connected={connected} /> : null}
      {snapshot.phase === 'ended' ? <StudentResults snapshot={snapshot} /> : null}
      {snapshot.phase === 'ended' ? <EndedAnswers snapshot={snapshot} /> : null}
    </section>
  );
}

/** 已結束：作答區鎖住，列出本組送出的題目與答案（唯讀，FR-019）；每題的結果在上面的結果區。 */
function EndedAnswers({ snapshot }: { snapshot: StudentSnapshot }) {
  const questions = new Map(snapshot.round.questions.map((question) => [question.number, question]));
  if (snapshot.myAnswers.length === 0) return <p className="text-center text-lg">{STUDENT_MESSAGES.endedNoAnswers}</p>;
  return (
    <div className="space-y-3">
      <h2 className="text-xl font-bold">{STUDENT_MESSAGES.endedAnswers}</h2>
      <ul className="space-y-3" aria-label={STUDENT_MESSAGES.endedAnswers}>
        {snapshot.myAnswers.map((answer) => {
          const labels = questions.get(answer.questionNumber)?.subQuestionLabels ?? [];
          const group = labels.length > 1;
          return (
            <li key={answer.questionNumber} className="rounded-lg border-2 border-slate-300 px-4 py-3 text-lg">
              <p>
                <span className="font-bold">第 {answer.questionNumber} 題</span>
                <span className="ml-3 text-slate-700">{ANSWER_MESSAGES.submittedAt(formatTaipeiSeconds(new Date(answer.submittedAt)))}</span>
              </p>
              {answer.answers.map((value, index) => (
                <p key={`${answer.questionNumber}-${index}`} className="break-words">
                  {group ? <span className="mr-2 font-bold">{subQuestionDisplayLabel(labels[index] ?? null, index)}</span> : null}
                  {value}
                </p>
              ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
