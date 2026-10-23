import type { StudentSnapshot } from '@buzzer/shared';
import { PhaseBadge } from '../../components/PhaseBadge';
import { secondaryButton } from '../../components/styles';
import { STUDENT_MESSAGES } from './messages';

const PHASE_TEXT = {
  preparing: { title: STUDENT_MESSAGES.waiting, hint: STUDENT_MESSAGES.waitingHint },
  running: { title: STUDENT_MESSAGES.running, hint: STUDENT_MESSAGES.runningHint },
  ended: { title: STUDENT_MESSAGES.ended, hint: STUDENT_MESSAGES.endedHint },
} as const;

/**
 * 學生加入後的畫面（FR-017～FR-019）：上方是自己的組別與「離開活動」，下方依階段顯示。
 * 沒有任何老師控制項；003 在搶答中加入作答畫面，004 在已結束加入結果。
 */
export function StudentPhaseView({ snapshot, onLeave }: { snapshot: StudentSnapshot; onLeave: () => void }) {
  const text = PHASE_TEXT[snapshot.phase];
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
    </section>
  );
}
