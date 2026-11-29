import { type ActivitySummary, ActivitySummarySchema, type Presence, type TeacherSnapshot } from '@buzzer/shared';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { reportTeacherAuthRequired } from '../../api/client';
import { ConnectionBanner } from '../../components/ConnectionBanner';
import { ErrorMessage } from '../../components/ErrorMessage';
import { Notice } from '../../components/Notice';
import { summarize } from '../../format';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { useActivityChannel } from '../../realtime/useActivityChannel';
import { readTeacherToken } from '../../session/tab-storage';
import { CREATED_ACTIVITY_STATE_KEY } from './ActivityCreatePage';
import { ACTIVITY_PAGE_MESSAGES } from './messages';
import { AnswerMatrix } from './AnswerMatrix';
import { ExportPanel } from './ExportPanel';
import { PhaseControls } from './PhaseControls';
import { QuestionTextToggle } from './QuestionTextToggle';
import { RankingRuleControl } from './RankingRuleControl';
import { ResultsPanel } from './ResultsPanel';

/** 從建立頁帶過來的「剛建立的活動」；網址直接開啟或狀態格式不對時為 null。 */
function readCreated(state: unknown): ActivitySummary | null {
  if (typeof state !== 'object' || state === null || !(CREATED_ACTIVITY_STATE_KEY in state)) return null;
  const parsed = ActivitySummarySchema.safeParse((state as Record<string, unknown>)[CREATED_ACTIVITY_STATE_KEY]);
  return parsed.success ? parsed.data : null;
}

/**
 * 活動控制頁（FR-009～FR-011、FR-016、FR-020、FR-021）：以即時通道取得老師版快照，顯示活動代碼（至少 72px）、
 * 階段與切換按鈕、各組線上人數與題號。004：已結束時顯示結果區與匯出區（research R-11）。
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

  const presence = usePresence(channel.socket, channel.snapshot);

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
    <div className="space-y-6">
      <ConnectionBanner status={channel.status} />
      <ControlView
        snapshot={channel.snapshot}
        socket={channel.socket}
        connected={channel.status === 'connected'}
        presence={presence ?? channel.snapshot.presence}
        notice={created !== null && created.id === activityId ? ACTIVITY_PAGE_MESSAGES.created(created.code) : null}
        controls={
          <>
            <PhaseControls snapshot={channel.snapshot} socket={channel.socket} connected={channel.status === 'connected'} />
            <QuestionTextToggle snapshot={channel.snapshot} socket={channel.socket} connected={channel.status === 'connected'} />
            <RankingRuleControl snapshot={channel.snapshot} socket={channel.socket} connected={channel.status === 'connected'} />
          </>
        }
      />
    </div>
  );
}

/**
 * 各組線上人數（FR-016）：快照裡的人數與之後的 `teacher:presence` 事件，以最後收到的為準
 * （兩者都從同一條連線依序送來）。
 */
function usePresence(socket: ClientSocket | null, snapshot: TeacherSnapshot | null): Presence | null {
  const [presence, setPresence] = useState<Presence | null>(null);
  useEffect(() => {
    setPresence(snapshot?.presence ?? null);
  }, [snapshot]);
  useEffect(() => {
    if (socket === null) return undefined;
    const onPresence = (next: Presence) => setPresence(next);
    socket.on('teacher:presence', onPresence);
    return () => {
      socket.off('teacher:presence', onPresence);
    };
  }, [socket]);
  return presence !== null && presence.activityId === snapshot?.activityId ? presence : null;
}

interface ControlViewProps {
  snapshot: TeacherSnapshot;
  socket: ClientSocket | null;
  connected: boolean;
  presence: Presence;
  notice: string | null;
  controls: ReactNode;
}

function ControlView({ snapshot, socket, connected, presence, notice, controls }: ControlViewProps) {
  return (
    <section className="space-y-8">
      {notice === null ? null : <Notice tone="success">{notice}</Notice>}
      <h1 className="text-3xl font-bold">{snapshot.name}</h1>
      {controls}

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
          <ul className="space-y-2" aria-label="各組線上人數">
            {snapshot.groups.map((group) => (
              <li key={group.id} className="flex items-center justify-between rounded border-2 border-slate-300 px-4 py-2 text-lg">
                <span className="font-bold">{group.name}</span>
                <span>線上 {presence.online[group.id] ?? 0} 個頁面</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-slate-700">{ACTIVITY_PAGE_MESSAGES.presenceNote}</p>
        </div>
        {snapshot.phase === 'preparing' ? <QuestionList snapshot={snapshot} /> : null}
      </div>
      {snapshot.phase === 'ended' ? <ResultsPanel snapshot={snapshot} socket={socket} connected={connected} /> : null}
      {snapshot.phase === 'ended' ? <ExportPanel activityId={snapshot.activityId} revision={snapshot.revision} /> : null}
      {snapshot.phase === 'preparing' ? null : <AnswerMatrix snapshot={snapshot} />}
    </section>
  );
}

/** 準備中：題目清單與題目敘述（002）；開始後改看「題 × 組」矩陣。 */
function QuestionList({ snapshot }: { snapshot: TeacherSnapshot }) {
  return (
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
  );
}
