import { GROUP_COUNT_MAX, GROUP_COUNT_MIN, type QuestionSetSummary, type RankingRuleId, capFor } from '@buzzer/shared';
import { type FormEvent, useId, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiRequestError, createActivity, listQuestionSets } from '../../api/client';
import { useLoad } from '../../api/use-load';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';
import { primaryButton, secondaryButton, textInput } from '../../components/styles';
import { ACTIVITY_PAGE_MESSAGES } from './messages';
import { RankingRuleOptions } from './RankingRuleOptions';

/** 建立成功後帶到控制頁的導覽狀態（ActivityControlPage 讀取並顯示提示）。 */
export const CREATED_ACTIVITY_STATE_KEY = 'createdActivity';

const DEFAULT_GROUP_COUNT = 4;
const defaultGroupName = (number: number) => `第 ${number} 組`;

/** 新增一組時的預設名稱：還沒有用過的最小「第 n 組」。 */
function nextGroupName(groups: readonly string[]): string {
  const used = new Set(groups.map((name) => name.trim()));
  let number = groups.length + 1;
  for (let candidate = 1; candidate <= GROUP_COUNT_MAX + 1; candidate += 1) {
    if (!used.has(defaultGroupName(candidate))) {
      number = candidate;
      break;
    }
  }
  return defaultGroupName(number);
}

/** 建立活動（FR-005～FR-008）：選擇題目集、修改活動名稱、設定組數與組名；005 加入排名規則（預設純速度）。 */
export function ActivityCreatePage() {
  const { state, reload } = useLoad(listQuestionSets);

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold">建立活動</h1>
      {state.status === 'loading' ? <p role="status">正在載入題目集…</p> : null}
      {state.status === 'error' ? (
        <div className="space-y-4">
          <ErrorMessage error={state.error} />
          <button type="button" onClick={reload} className={secondaryButton}>
            重新載入
          </button>
        </div>
      ) : null}
      {state.status === 'ready' && state.data.length === 0 ? (
        <p>
          {ACTIVITY_PAGE_MESSAGES.noQuestionSets}
          <Link to="/teacher/import" className="ml-2 font-bold">
            前往匯入學習單
          </Link>
        </p>
      ) : null}
      {state.status === 'ready' && state.data.length > 0 ? <CreateForm questionSets={state.data} /> : null}
    </section>
  );
}

type FieldError = { field: 'name' } | { field: 'group'; index: number };

function CreateForm({ questionSets }: { questionSets: QuestionSetSummary[] }) {
  const navigate = useNavigate();
  const ids = { set: useId(), name: useId(), error: useId() };
  const first = questionSets[0];
  const [questionSetId, setQuestionSetId] = useState(first?.id ?? '');
  const [name, setName] = useState(first?.name ?? '');
  const [nameEdited, setNameEdited] = useState(false);
  const [groups, setGroups] = useState(() => Array.from({ length: DEFAULT_GROUP_COUNT }, (_, index) => defaultGroupName(index + 1)));
  const [rankingRule, setRankingRule] = useState<RankingRuleId>('speed');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ display: DisplayError; field: FieldError | null } | null>(null);

  /** 換題目集時，老師沒有改過活動名稱就跟著換成新題目集的名稱。 */
  function chooseQuestionSet(id: string) {
    setQuestionSetId(id);
    const chosen = questionSets.find((set) => set.id === id);
    if (chosen !== undefined && !nameEdited) setName(chosen.name);
  }

  function updateGroup(index: number, value: string) {
    setGroups((current) => current.map((groupName, position) => (position === index ? value : groupName)));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const activity = await createActivity({ questionSetId, name, groups, rankingRule });
      await navigate(`/teacher/activities/${activity.id}`, { state: { [CREATED_ACTIVITY_STATE_KEY]: activity } });
    } catch (caught) {
      setError({ display: toDisplayError(caught), field: fieldOf(caught) });
      setSubmitting(false);
    }
  }

  const fieldError = (field: FieldError) =>
    error !== null && error.field !== null && error.field.field === field.field && (field.field === 'name' || (error.field.field === 'group' && error.field.index === field.index));

  return (
    <form onSubmit={(event) => void submit(event)} className="max-w-2xl space-y-6">
      <div>
        <label htmlFor={ids.set} className="mb-1 block font-bold">
          題目集
        </label>
        <select id={ids.set} value={questionSetId} onChange={(event) => chooseQuestionSet(event.target.value)} className={textInput}>
          {questionSets.map((set) => (
            <option key={set.id} value={set.id}>
              {set.name}（{set.questionCount} 題）
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={ids.name} className="mb-1 block font-bold">
          活動名稱
        </label>
        <input
          id={ids.name}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setNameEdited(true);
          }}
          aria-invalid={fieldError({ field: 'name' })}
          aria-describedby={fieldError({ field: 'name' }) ? ids.error : undefined}
          className={textInput}
        />
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-1 font-bold">
          組別（{GROUP_COUNT_MIN}～{GROUP_COUNT_MAX} 組，目前 {groups.length} 組）
        </legend>
        <ol className="space-y-2">
          {groups.map((groupName, index) => (
            <GroupRow
              key={index}
              index={index}
              value={groupName}
              invalid={fieldError({ field: 'group', index })}
              errorId={ids.error}
              canRemove={groups.length > GROUP_COUNT_MIN}
              onChange={(value) => updateGroup(index, value)}
              onRemove={() => setGroups((current) => current.filter((_, position) => position !== index))}
            />
          ))}
        </ol>
        <button type="button" className={secondaryButton} disabled={groups.length >= GROUP_COUNT_MAX} onClick={() => setGroups((current) => [...current, nextGroupName(current)])}>
          新增一組
        </button>
      </fieldset>

      {/* 上限隨選擇的題目集題數與組數即時改變（005 FR-005）。 */}
      <RankingRuleOptions
        value={rankingRule}
        cap={capFor(questionSets.find((set) => set.id === questionSetId)?.questionCount ?? 0, groups.length)}
        disabled={submitting}
        onChange={setRankingRule}
      />

      {error === null ? null : (
        <div id={ids.error}>
          <ErrorMessage error={error.display} title="無法建立活動" />
        </div>
      )}

      <button type="submit" className={primaryButton} disabled={submitting || questionSetId === ''}>
        {submitting ? '建立中…' : '建立活動'}
      </button>
    </form>
  );
}

interface GroupRowProps {
  index: number;
  value: string;
  invalid: boolean;
  errorId: string;
  canRemove: boolean;
  onChange: (value: string) => void;
  onRemove: () => void;
}

function GroupRow({ index, value, invalid, errorId, canRemove, onChange, onRemove }: GroupRowProps) {
  const inputId = useId();
  const label = `第 ${index + 1} 組的名稱`;
  return (
    <li className="flex items-end gap-3">
      <div className="grow">
        <label htmlFor={inputId} className="mb-1 block">
          {label}
        </label>
        <input
          id={inputId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          className={textInput}
        />
      </div>
      <button type="button" className={secondaryButton} disabled={!canRemove} onClick={onRemove} aria-label={`刪除第 ${index + 1} 組`}>
        刪除
      </button>
    </li>
  );
}

/** 伺服器指出的欄位：組名錯誤標在那一組，活動名稱錯誤標在名稱欄。 */
function fieldOf(error: unknown): FieldError | null {
  if (!(error instanceof ApiRequestError)) return null;
  if (error.code === 'INVALID_ACTIVITY_NAME') return { field: 'name' };
  if (error.code === 'INVALID_GROUP_NAME' && typeof error.details.groupIndex === 'number') return { field: 'group', index: error.details.groupIndex };
  return null;
}
