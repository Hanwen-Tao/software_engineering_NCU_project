import { type RankingRuleId, type TeacherSnapshot, capFor, describeRankingRule } from '@buzzer/shared';
import { useState } from 'react';
import { reportTeacherAuthRequired } from '../../api/client';
import { type DisplayError, ErrorMessage } from '../../components/ErrorMessage';
import { ACK_TIMEOUT_MS, type ClientSocket } from '../../realtime/socket';
import { RANKING_RULE_MESSAGES } from './messages';
import { RankingRuleOptions } from './RankingRuleOptions';

/**
 * 控制頁的排名規則（005 FR-002、FR-003、research R-10）：準備中選了就送出 `teacher:set-ranking-rule`，
 * 不需要確認（開始前可以再改回來）；新的規則由廣播的快照送來。開始後只顯示目前的規則。
 */
export function RankingRuleControl({ snapshot, socket, connected }: { snapshot: TeacherSnapshot; socket: ClientSocket | null; connected: boolean }) {
  const [pending, setPending] = useState<RankingRuleId | null>(null);
  const [error, setError] = useState<DisplayError | null>(null);

  if (snapshot.phase !== 'preparing') {
    return (
      <div className="rounded-lg border-2 border-slate-900 p-4">
        <p className="text-lg font-bold">{RANKING_RULE_MESSAGES.current(describeRankingRule(snapshot.rankingRule))}</p>
      </div>
    );
  }

  async function choose(rule: RankingRuleId) {
    if (socket === null || rule === snapshot.rankingRule.id) return;
    setPending(rule);
    setError(null);
    try {
      const ack = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('teacher:set-ranking-rule', { activityId: snapshot.activityId, rule });
      if (!ack.ok) {
        if (ack.error.code === 'TEACHER_AUTH_REQUIRED') reportTeacherAuthRequired();
        setError({ message: ack.error.message, hint: ack.error.hint ?? null });
      }
    } catch {
      setError(RANKING_RULE_MESSAGES.noResponse);
    } finally {
      // 成功時廣播的快照已經帶來新的規則；失敗時回到快照中的規則。
      setPending(null);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border-2 border-slate-900 p-4">
      <RankingRuleOptions
        value={pending ?? snapshot.rankingRule.id}
        cap={capFor(snapshot.round.questions.length, snapshot.groups.length)}
        disabled={!connected || socket === null || pending !== null}
        onChange={(rule) => void choose(rule)}
      />
      <p className="text-slate-700">{RANKING_RULE_MESSAGES.changeNote}</p>
      {error === null ? null : <ErrorMessage error={error} />}
    </div>
  );
}
