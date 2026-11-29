import { PHASE_LABELS, type Phase } from '@buzzer/shared';

const STYLES: Record<Phase, string> = {
  preparing: 'border-amber-700 bg-amber-50 text-amber-950',
  running: 'border-green-900 bg-green-700 text-white',
  ended: 'border-slate-700 bg-slate-200 text-slate-900',
};

const SIZES = {
  normal: 'px-3 py-0.5 text-base',
  large: 'px-5 py-1 text-2xl',
  screen: 'px-8 py-2 text-[64px] leading-tight',
} as const;

/** 階段標籤：準備中、搶答中、已結束三種顏色，文字一定同時顯示（不只靠顏色區分）。 */
export function PhaseBadge({ phase, size = 'normal' }: { phase: Phase; size?: keyof typeof SIZES }) {
  return <span className={`inline-block rounded-full border-2 font-bold whitespace-nowrap ${STYLES[phase]} ${SIZES[size]}`}>{PHASE_LABELS[phase]}</span>;
}
