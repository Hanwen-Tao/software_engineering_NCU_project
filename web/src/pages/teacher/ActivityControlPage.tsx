import { type ActivitySummary, ActivitySummarySchema, type TeacherSnapshot } from '@buzzer/shared';
import { useMemo } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { reportTeacherAuthRequired } from '../../api/client';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { PhaseBadge } from '../../components/PhaseBadge';
import { summarize } from '../../format';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { useActivityChannel } from '../../realtime/useActivityChannel';
import { readTeacherToken } from '../../session/tab-storage';
import { CREATED_ACTIVITY_STATE_KEY } from './ActivityCreatePage';
import { ACTIVITY_PAGE_MESSAGES } from './messages';

/** 從建立頁帶過來的「剛建立的活動」；網址直接開啟或狀態格式不對時為 null。 */
function readCreated(state: unknown): ActivitySummary | null {
  if (typeof state !== 'object' || state === null || !(CREATED_ACTIVITY_STATE_KEY in state)) return null;
  const parsed = ActivitySummarySchema.safeParse((state as Record<string, unknown>)[CREATED_ACTIVITY_STATE_KEY]);
  return parsed.success ? parsed.data : null;
}

/**
 * 活動控制頁（FR-009～FR-011、FR-016～FR-021）：以即時通道取得老師版快照，顯示活動代碼（至少 72px）、
 * 階段、組別與題號。開始與結束由 US3 加入，各組線上人數由 US2 加入。
 */
export function ActivityControlPage() {
  const { activityId = '' } = useParams();
  const created = readCreated(useLocation().state);
  const teacherToken = useMemo(() => readTeacherToken(), []);
  const channel = useActivityChannel({
    key: activityId === '' ? null : activityId,
    snapshotEvent: 'teacher:snapshot',
    ...(teacherToken === null ? {} : { auth: { teacherToken } }),
    join: (socket: ClientSocket) => socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:watch', { activityId }),
    onJoinError: (error) => {
      if (error.code === 'TEACHER_AUTH_REQUIRED') reportTeacherAuthRequired();
    },
  });

  if (channel.error !== null && channel.snapshot === null) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-bold">活動</h1>
        <ErrorMessage error={{ message: channel.error.message, hint: channel.error.hint ?? null }} />
        <Link to="/teacher/activities" className="font-bold">
          回到活動清單
        </Link>
      </section>
    );
  }
  if (channel.snapshot === null) {
    return <p role="status">{ACTIVITY_PAGE_MESSAGES.connecting}</p>;
  }
  return (
    <ControlView snapshot={channel.snapshot} notice={created !== null && created.id === activityId ? ACTIVITY_PAGE_MESSAGES.created(created.code) : null} />
  );
}

function ControlView({ snapshot, notice }: { snapshot: TeacherSnapshot; notice: string | null }) {
  return (
    <section className="space-y-8">
      {notice === null ? null : <Notice tone="success">{notice}</Notice>}
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-3xl font-bold">{snapshot.name}</h1>
        <PhaseBadge phase={snapshot.phase} size="large" />
      </div>

      <div className="rounded-lg border-2 border-slate-900 p-6">
        <h2 className="text-xl font-bold">活動代碼</h2>
        <p className="font-mono text-[72px] leading-tight font-bold tracking-[0.2em]" aria-label={`活動代碼 ${snapshot.code.split('').join(' ')}`}>
          {snapshot.code}
        </p>
        <p className="text-lg">{ACTIVITY_PAGE_MESSAGES.codeHint}</p>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="mb-3 text-xl font-bold">組別（{snapshot.groups.length} 組）</h2>
          <ul className="space-y-2">
            {snapshot.groups.map((group) => (
              <li key={group.id} className="flex items-center justify-between rounded border-2 border-slate-300 px-4 py-2 text-lg">
                <span className="font-bold">{group.name}</span>
                <span>線上 {snapshot.presence.online[group.id] ?? 0} 人</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-xl font-bold">題目（{snapshot.round.questions.length} 題）</h2>
          <p className="mb-2 text-slate-700">題目集：{snapshot.questionSetName}</p>
          <ol className="space-y-2">
            {snapshot.round.questions.map((question) => (
              <li key={question.number} className="rounded border-2 border-slate-300 px-4 py-2">
                <span className="font-bold">第 {question.number} 題</span>
                <span className="ml-2">{question.type === 'single' ? '單題' : `題組（${question.subQuestionCount} 小題）`}</span>
                {question.description === null ? null : <p className="mt-1 text-slate-700">{summarize(question.description)}</p>}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
