import type { RoundQuestionView, StudentSnapshot } from '@buzzer/shared';
import { PhaseBadge } from '../../components/PhaseBadge';
import { secondaryButton } from '../../components/styles';
import { STUDENT_MESSAGES } from './messages';

/**
 * 學生加入後的畫面（FR-017～FR-019）：上方是自己的組別與「離開活動」，下方依階段顯示。
 * 沒有任何老師控制項；003 在每題的作答區加入作答，004 在已結束加入結果。
 */
export function StudentPhaseView({ snapshot, onLeave }: { snapshot: StudentSnapshot; onLeave: () => void }) {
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
        </div>
        <button type="button" className={secondaryButton} onClick={onLeave}>
          離開活動
        </button>
      </div>
      <div className="space-y-4 text-center">
        <PhaseBadge phase={snapshot.phase} size="large" />
        <h1 className="text-4xl font-bold">{text.title}</h1>
        <p className="text-lg">{text.hint}</p>
      </div>
      {snapshot.phase === 'running' ? <RoundQuestions questions={questions} /> : null}
    </section>
  );
}

/** 搶答中：本回合的全部題號，題組標示小題數（FR-018）。每題的作答區先保留位置，003 補上作答。 */
function RoundQuestions({ questions }: { questions: RoundQuestionView[] }) {
  return (
    <ol className="space-y-3" aria-label="本回合的題目">
      {questions.map((question) => (
        <li key={question.number} className="rounded-lg border-2 border-slate-300 px-4 py-3">
          <p className="text-xl">
            <span className="font-bold">第 {question.number} 題</span>
            {question.type === 'group' ? <span className="ml-2">題組（{question.subQuestionCount} 小題）</span> : null}
          </p>
          <p className="mt-2 rounded border-2 border-dashed border-slate-400 px-3 py-2 text-slate-700">{STUDENT_MESSAGES.answerComingSoon}</p>
        </li>
      ))}
    </ol>
  );
}
