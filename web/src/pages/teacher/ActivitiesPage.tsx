import { type ActivitySummary, formatTaipeiMinute } from '@buzzer/shared';
import { Link } from 'react-router';
import { listActivities } from '../../api/client';
import { useLoad } from '../../api/use-load';
import { ErrorMessage } from '../../components/ErrorMessage';
import { PhaseBadge } from '../../components/PhaseBadge';
import { primaryButton, secondaryButton } from '../../components/styles';

const createLinkClass = `${primaryButton} inline-block no-underline hover:text-white`;

/** 活動清單（FR-011）：名稱、代碼、階段、建立時間，最新的在前；點名稱進入控制畫面。 */
export function ActivitiesPage() {
  const { state, reload } = useLoad(listActivities);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">活動</h1>
        <Link to="/teacher/activities/new" className={createLinkClass}>
          建立活動
        </Link>
      </div>

      {state.status === 'loading' ? <p role="status">正在載入活動…</p> : null}
      {state.status === 'error' ? (
        <div className="space-y-4">
          <ErrorMessage error={state.error} />
          <button type="button" onClick={reload} className={secondaryButton}>
            重新載入
          </button>
        </div>
      ) : null}
      {state.status === 'ready' ? <ActivityTable items={state.data} /> : null}
    </section>
  );
}

function ActivityTable({ items }: { items: ActivitySummary[] }) {
  if (items.length === 0) {
    return <p>還沒有活動。按「建立活動」，選擇題目集並設定組別，就會產生給學生輸入的活動代碼。</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">活動清單，依建立時間由新到舊</caption>
        <thead>
          <tr className="border-b-2 border-slate-900">
            {['名稱', '代碼', '階段', '組數', '題數', '建立時間'].map((heading) => (
              <th key={heading} scope="col" className="px-3 py-2">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-b border-slate-300 align-middle">
              <th scope="row" className="px-3 py-2 font-bold">
                <Link to={`/teacher/activities/${item.id}`}>{item.name}</Link>
              </th>
              <td className="px-3 py-2 font-mono text-xl tracking-widest">{item.code}</td>
              <td className="px-3 py-2">
                <PhaseBadge phase={item.phase} />
              </td>
              <td className="px-3 py-2">{item.groupCount}</td>
              <td className="px-3 py-2">{item.questionCount}</td>
              <td className="px-3 py-2 whitespace-nowrap">{formatTaipeiMinute(new Date(item.createdAt))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
