import { type Phase, type TimerView, formatDuration, formatRemaining } from '@buzzer/shared';
import { useEffect, useMemo, useState } from 'react';

/** 剩餘時間在這個毫秒數以內時改成警示樣式（006 FR-016）。 */
export const COUNTDOWN_WARNING_MS = 10_000;
/** 重新計算剩餘時間的間隔；秒數無條件進位，所以 250 毫秒內一定會換到下一秒。 */
const TICK_MS = 250;

export const COUNTDOWN_MESSAGES = {
  label: '剩餘時間',
  timeUp: '時間到',
  total: (seconds: number) => `時限 ${formatDuration(seconds)}`,
};

export interface CountdownProps {
  timer: TimerView | undefined;
  /** 快照的伺服器時間：與本機時間的差用來校正本機時鐘（006 research R-08）。 */
  serverTime: string;
  phase: Phase;
  variant: 'page' | 'screen';
}

/**
 * 倒數計時（006 US3、US4）：只在「搶答中」而且有時限時顯示。剩餘時間以「本機時間 + 時間差」計算，
 * 時間差在每次收到快照時以快照的 `serverTime` 重新計算，所以本機時鐘快或慢都不影響（FR-017）。
 * 最後 10 秒改成紅色；歸零時顯示「時間到」，等伺服器送來「已結束」的快照。
 */
export function Countdown({ timer, serverTime, phase, variant }: CountdownProps) {
  // 每份快照的伺服器時間都不同，收到新快照時重新計算時間差。
  const offset = useMemo(() => Date.parse(serverTime) - Date.now(), [serverTime]);
  const endsAt = timer === undefined ? null : Date.parse(timer.endsAt);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt === null || phase !== 'running') return undefined;
    setNow(Date.now());
    const handle = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(handle);
  }, [endsAt, phase]);

  if (timer === undefined || endsAt === null || phase !== 'running') return null;
  const remaining = endsAt - (now + offset);
  const timeUp = remaining <= 0;
  const warning = remaining <= COUNTDOWN_WARNING_MS;
  const screen = variant === 'screen';
  const box = screen
    ? `rounded-xl border-4 px-8 py-4 ${warning ? 'border-red-400 bg-red-950 text-red-100' : 'border-white'}`
    : `rounded-lg border-2 px-6 py-3 ${warning ? 'border-red-800 bg-red-50 text-red-900' : 'border-slate-900 bg-white'}`;
  const digits = screen ? 'font-mono text-[96px] leading-tight font-bold' : 'font-mono text-5xl font-bold';

  return (
    <div className={`inline-block text-center ${box}`} role="timer" aria-label={COUNTDOWN_MESSAGES.label} data-warning={warning ? 'true' : 'false'}>
      <p className={screen ? 'text-3xl font-bold' : 'text-lg font-bold'}>{COUNTDOWN_MESSAGES.label}</p>
      <p className={digits}>{timeUp ? COUNTDOWN_MESSAGES.timeUp : formatRemaining(remaining)}</p>
      <p className={screen ? 'text-2xl' : 'text-base'}>{COUNTDOWN_MESSAGES.total(timer.totalSeconds)}</p>
    </div>
  );
}
