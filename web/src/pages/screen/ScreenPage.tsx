import { type ScreenSnapshot, describeRankingRule } from '@buzzer/shared';
import { useNavigate, useParams } from 'react-router';
import { ConnectionBanner } from '../../components/ConnectionBanner';
import { Countdown } from '../../components/Countdown';
import { PhaseBadge } from '../../components/PhaseBadge';
import { PublicResultList } from '../../components/PublicResultList';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { useActivityChannel } from '../../realtime/useActivityChannel';
import { SCREEN_ERROR_STATE_KEY } from './ScreenEntryPage';
import { studentJoinAddress } from './join-address';
import { SCREEN_MESSAGES } from './messages';

/**
 * 大螢幕頁（`/screen/:code`，FR-028、FR-029）：唯讀、深色背景、高對比，階段與代碼至少 64px（憲章原則八）。
 * 以 `screen:watch` 加入，只收到公開資訊；沒有任何按鈕。代碼不存在時回到輸入畫面並說明。
 * 004：搶答中每題顯示已送出的組數（不含組名與答案，FR-021）；已結束顯示與學生頁相同的結果（FR-022）。
 * 006：有時限時以大字倒數，最後 10 秒改成紅色。
 */
export function ScreenPage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const channel = useActivityChannel({
    key: code === '' ? null : code,
    snapshotEvent: 'screen:snapshot',
    join: (socket: ClientSocket) => socket.timeout(ACK_TIMEOUT_MS).emitWithAck('screen:watch', { code }),
    onJoinError: (error) => {
      if (error.code === 'ACTIVITY_CODE_NOT_FOUND' || error.code === 'VALIDATION_ERROR') {
        void navigate('/screen', { replace: true, state: { [SCREEN_ERROR_STATE_KEY]: { message: error.message, hint: error.hint ?? null } } });
      }
    },
  });

  return (
    <div className="min-h-screen bg-slate-950 px-8 py-8 text-white">
      <div className="mx-auto max-w-7xl space-y-8">
        <ConnectionBanner status={channel.status} />
        {channel.snapshot === null ? (
          <p role="status" className="text-3xl">
            {SCREEN_MESSAGES.connecting}
          </p>
        ) : (
          <ScreenView snapshot={channel.snapshot} />
        )}
      </div>
    </div>
  );
}

/** 準備中：告訴學生怎麼加入。大螢幕以區網位址開啟時，一併顯示學生要開的網址。 */
function JoinHint() {
  const address = studentJoinAddress(window.location);
  if (address === null) return <p>{SCREEN_MESSAGES.joinHintWithoutAddress}</p>;
  return (
    <>
      <p>{SCREEN_MESSAGES.joinHint}</p>
      <p className="font-mono text-4xl font-bold break-all text-sky-300">{address}</p>
    </>
  );
}

function ScreenView({ snapshot }: { snapshot: ScreenSnapshot }) {
  return (
    <section className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-2">
          <h1 className="text-5xl leading-tight font-bold">{snapshot.name}</h1>
          <p className="text-3xl text-slate-200">{SCREEN_MESSAGES.rankingRule(describeRankingRule(snapshot.rankingRule))}</p>
        </div>
        <PhaseBadge phase={snapshot.phase} size="screen" />
      </div>

      <div className="grid gap-8 lg:grid-cols-[auto_1fr] lg:items-center">
        <div className="rounded-xl border-4 border-white px-8 py-6">
          <p className="text-2xl font-bold">活動代碼</p>
          <p className="font-mono text-[96px] leading-tight font-bold tracking-[0.2em]" aria-label={`活動代碼 ${snapshot.code.split('').join(' ')}`}>
            {snapshot.code}
          </p>
        </div>
        <div className="space-y-3 text-3xl">
          <p className="font-bold">{SCREEN_MESSAGES.phaseText[snapshot.phase]}</p>
          {snapshot.phase === 'running' ? <p>{SCREEN_MESSAGES.questionCount(snapshot.round.questions.length)}</p> : null}
          {snapshot.phase === 'preparing' ? <JoinHint /> : null}
          <Countdown timer={snapshot.timer} serverTime={snapshot.serverTime} phase={snapshot.phase} variant="screen" />
        </div>
      </div>

      {snapshot.phase === 'running' ? <SubmittedCounts snapshot={snapshot} /> : null}
      {snapshot.phase === 'ended' && snapshot.results !== null ? (
        <div>
          <h2 className="mb-4 text-4xl font-bold">{SCREEN_MESSAGES.resultsTitle}</h2>
          <PublicResultList results={snapshot.results} questions={snapshot.round.questions} groups={snapshot.groups} variant="screen" />
        </div>
      ) : null}

      <div>
        <h2 className="mb-4 text-3xl font-bold">組別（{snapshot.groups.length} 組）</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" aria-label="組別">
          {snapshot.groups.map((group) => (
            <li key={group.id} className="rounded-lg border-2 border-slate-400 px-5 py-4 text-3xl font-bold">
              {group.name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** 搶答中：每題已送出的組數（E4-3），任何提交被接受後由伺服器更新。 */
function SubmittedCounts({ snapshot }: { snapshot: ScreenSnapshot }) {
  return (
    <div>
      <h2 className="mb-4 text-3xl font-bold">{SCREEN_MESSAGES.submittedTitle}</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label={SCREEN_MESSAGES.submittedTitle}>
        {snapshot.submittedCounts.map((item) => (
          <li key={item.questionNumber} className="rounded-lg border-2 border-slate-400 px-5 py-4 text-3xl" aria-label={`第 ${item.questionNumber} 題`}>
            <span className="font-bold">第 {item.questionNumber} 題</span>
            <span className="mt-2 block text-4xl font-bold text-sky-300">{SCREEN_MESSAGES.submitted(item.count)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
