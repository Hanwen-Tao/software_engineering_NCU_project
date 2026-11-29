import { type QuestionSetSummary, QuestionSetSummarySchema, formatTaipeiMinute } from '@buzzer/shared';
import { Link, useLocation } from 'react-router';
import { listQuestionSets } from '../../api/client';
import { useLoad } from '../../api/use-load';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { secondaryButton } from '../../components/styles';
import { CREATED_STATE_KEY } from './ImportPage';

/** 從匯入頁帶過來的「剛建立的題目集」；網址直接開啟或狀態格式不對時為 null。 */
function readCreated(state: unknown): QuestionSetSummary | null {
  if (typeof state !== 'object' || state === null || !(CREATED_STATE_KEY in state)) return null;
  const parsed = QuestionSetSummarySchema.safeParse((state as Record<string, unknown>)[CREATED_STATE_KEY]);
  return parsed.success ? parsed.data : null;
}

/** 題目集清單（FR-023）：依匯入時間由新到舊，002 建立活動時從這裡選用。 */
export function QuestionSetsPage() {
  const created = readCreated(useLocation().state);
  const { state, reload } = useLoad(listQuestionSets);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">題目集</h1>
        <Link to="/teacher/import" className="font-bold">
          匯入學習單
        </Link>
      </div>

      {created === null ? null : (
        <Notice tone="success">
          已建立題目集「{created.name}」，共 {created.questionCount} 題。
        </Notice>
      )}

      {state.status === 'loading' ? <p role="status">正在載入題目集…</p> : null}
      {state.status === 'error' ? (
        <div className="space-y-4">
          <ErrorMessage error={state.error} />
          <button type="button" onClick={reload} className={secondaryButton}>
            重新載入
          </button>
        </div>
      ) : null}
      {state.status === 'ready' ? <QuestionSetTable items={state.data} /> : null}
    </section>
  );
}

function QuestionSetTable({ items }: { items: QuestionSetSummary[] }) {
  if (items.length === 0) {
    return (
      <p>
        還沒有題目集。<Link to="/teacher/import">前往匯入學習單</Link>
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">題目集清單，依匯入時間由新到舊</caption>
        <thead>
          <tr className="border-b-2 border-slate-900">
            {['名稱', '題數', '題組數', '來源', '工作表', '匯入時間'].map((heading) => (
              <th key={heading} scope="col" className="px-3 py-2">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-b border-slate-300 align-top">
              <th scope="row" className="px-3 py-2 font-bold">
                {item.name}
              </th>
              <td className="px-3 py-2">{item.questionCount}</td>
              <td className="px-3 py-2">{item.groupCount}</td>
              <td className="px-3 py-2">{item.sourceKind === 'google' ? `Google 試算表「${item.sourceTitle}」` : `.xlsx「${item.sourceTitle}」（舊資料）`}</td>
              <td className="px-3 py-2">{item.sheetName}</td>
              <td className="px-3 py-2 whitespace-nowrap">{formatTaipeiMinute(new Date(item.importedAt))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
