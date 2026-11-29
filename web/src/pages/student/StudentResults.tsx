import type { StudentSnapshot } from '@buzzer/shared';
import { PublicResultList } from '../../components/PublicResultList';
import { STUDENT_MESSAGES } from './messages';

/** 學生結果畫面（004 FR-002）：活動「已結束」後自動顯示；內容與大螢幕相同，自己的組別加上「（本組）」。 */
export function StudentResults({ snapshot }: { snapshot: StudentSnapshot }) {
  if (snapshot.results === null) return null;
  return (
    <section className="space-y-3" aria-labelledby="student-results-title">
      <h2 id="student-results-title" className="text-2xl font-bold">
        {STUDENT_MESSAGES.resultsTitle}
      </h2>
      <p className="text-slate-700">{STUDENT_MESSAGES.resultsNote}</p>
      <PublicResultList results={snapshot.results} questions={snapshot.round.questions} groups={snapshot.groups} variant="page" myGroupId={snapshot.myGroup.id} />
    </section>
  );
}
