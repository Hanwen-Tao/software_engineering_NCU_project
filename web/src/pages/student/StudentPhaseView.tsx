import type { StudentSnapshot } from '@buzzer/shared';
import { PhaseBadge } from '../../components/PhaseBadge';
import { secondaryButton } from '../../components/styles';
import type { ClientSocket } from '../../realtime/socket';
import { AnswerSheet } from './AnswerSheet';
import { STUDENT_MESSAGES } from './messages';

export interface StudentPhaseViewProps {
  snapshot: StudentSnapshot;
  onLeave: () => void;
  /** 送出答案使用的連線與連線狀態（003）。 */
  socket: ClientSocket | null;
  connected: boolean;
}

/**
 * 學生加入後的畫面（FR-017～FR-019）：上方是自己的組別與「離開活動」，下方依階段顯示。
 * 沒有任何老師控制項；搶答中每題一張作答卡片（003），004 在已結束加入結果。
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
      {snapshot.phase === 'running' ? <AnswerSheet snapshot={snapshot} socket={socket} connected={connected} /> : null}
    </section>
  );
}
