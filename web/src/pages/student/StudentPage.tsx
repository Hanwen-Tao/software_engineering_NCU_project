import type { StudentActivityResponse, StudentIdentity } from '@buzzer/shared';
import { useState } from 'react';
import { getStudentActivity } from '../../api/client';
import { ConnectionBanner } from '../../components/ConnectionBanner';
import { type DisplayError, ErrorMessage, toDisplayError } from '../../components/ErrorMessage';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { type ChannelError, useActivityChannel } from '../../realtime/useActivityChannel';
import { newRandomId } from '../../session/random-id';
import { clearStudentIdentity, readStudentIdentity, writeStudentIdentity } from '../../session/tab-storage';
import { GroupPicker } from './GroupPicker';
import { JoinForm } from './JoinForm';
import { StudentPhaseView } from './StudentPhaseView';
import { STUDENT_MESSAGES } from './messages';

type Step = { kind: 'enter-code'; error: DisplayError | null } | { kind: 'pick-group'; activity: StudentActivityResponse } | { kind: 'joined'; identity: StudentIdentity };

/**
 * 學生頁面（User Story 2）：輸入代碼 → 選組 → 依階段顯示。身分保存在這個分頁（R-02），
 * 重新整理或重新連線後直接以原本的組別重新加入（FR-025、FR-026）；活動或組別已不存在時清掉身分、回到輸入代碼。
 */
export function StudentPage() {
  const [step, setStep] = useState<Step>(() => {
    const identity = readStudentIdentity();
    return identity === null ? { kind: 'enter-code', error: null } : { kind: 'joined', identity };
  });
  const [busy, setBusy] = useState(false);

  async function lookUp(code: string) {
    setBusy(true);
    try {
      setStep({ kind: 'pick-group', activity: await getStudentActivity(code) });
    } catch (error) {
      setStep({ kind: 'enter-code', error: toDisplayError(error) });
    } finally {
      setBusy(false);
    }
  }

  function pick(activity: StudentActivityResponse, groupId: string) {
    const identity: StudentIdentity = { code: activity.code, activityId: activity.activityId, groupId, participantId: newRandomId() };
    writeStudentIdentity(identity);
    setStep({ kind: 'joined', identity });
  }

  /** 離開或無法重新加入：清掉分頁中的身分，回到輸入代碼。 */
  function reset(error: DisplayError | null) {
    clearStudentIdentity();
    setStep({ kind: 'enter-code', error });
  }

  if (step.kind === 'pick-group') {
    return <GroupPicker activity={step.activity} onPick={(groupId) => pick(step.activity, groupId)} onBack={() => setStep({ kind: 'enter-code', error: null })} />;
  }
  if (step.kind === 'joined') {
    return <JoinedView identity={step.identity} onReset={reset} />;
  }
  return <JoinForm error={step.error} busy={busy} onSubmit={(code) => void lookUp(code)} />;
}

function JoinedView({ identity, onReset }: { identity: StudentIdentity; onReset: (error: DisplayError | null) => void }) {
  const channel = useActivityChannel({
    // key 含組別：各組的版本號各自計算（003 research R-08），換組時要先清掉目前的快照與版本號。
    key: `${identity.activityId}:${identity.groupId}:${identity.participantId}`,
    snapshotEvent: 'student:snapshot',
    join: (socket: ClientSocket) =>
      socket.timeout(ACK_TIMEOUT_MS).emitWithAck('student:join', { code: identity.code, groupId: identity.groupId, participantId: identity.participantId }),
    onJoined: (result) => {
      // 同一個代碼已經是另一個活動（例如資料被清掉後重新建立）：當成原本的活動已不存在。
      if (result.activityId !== identity.activityId) onReset(STUDENT_MESSAGES.rejoinFailed);
    },
    onJoinError: (error: ChannelError) => {
      if (error.code === 'ACTIVITY_CODE_NOT_FOUND' || error.code === 'GROUP_NOT_FOUND') onReset(STUDENT_MESSAGES.rejoinFailed);
    },
  });

  function leave() {
    // 通知伺服器更新線上人數；連線中斷時送不出去也沒關係，斷線本來就會更新人數。
    channel.socket?.timeout(ACK_TIMEOUT_MS).emitWithAck('student:leave', {}).catch(() => undefined);
    onReset(null);
  }

  if (channel.snapshot === null) {
    return (
      <section className="space-y-4">
        {channel.error === null ? <p role="status">{STUDENT_MESSAGES.joining}</p> : <ErrorMessage error={{ message: channel.error.message, hint: channel.error.hint ?? null }} />}
      </section>
    );
  }
  return (
    <div className="space-y-6">
      <ConnectionBanner status={channel.status} />
      <StudentPhaseView snapshot={channel.snapshot} onLeave={leave} socket={channel.socket} connected={channel.status === 'connected'} />
    </div>
  );
}
