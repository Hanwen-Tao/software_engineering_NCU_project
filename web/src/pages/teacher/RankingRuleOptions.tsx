import { RANKING_RULE_LABELS, RankingRuleIdSchema, type RankingRuleId } from '@buzzer/shared';
import { useId } from 'react';
import { RANKING_RULE_MESSAGES } from './messages';

export interface RankingRuleOptionsProps {
  value: RankingRuleId;
  /** 均分上限的上限（⌈題數 ÷ 組數⌉），選項說明使用；不論目前選哪一個都要提供。 */
  cap: number;
  disabled: boolean;
  onChange: (rule: RankingRuleId) => void;
}

/**
 * 排名規則的兩個單選（005 FR-001、FR-003）：建立活動頁與控制頁（準備中）共用。
 * 名稱來自 `RANKING_RULE_LABELS`，與學生頁、大螢幕、結果頁的文字一致。
 */
export function RankingRuleOptions({ value, cap, disabled, onChange }: RankingRuleOptionsProps) {
  const name = useId();
  const descriptions: Record<RankingRuleId, string> = { speed: RANKING_RULE_MESSAGES.speed, cap: RANKING_RULE_MESSAGES.cap(cap) };
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 font-bold">{RANKING_RULE_MESSAGES.legend}</legend>
      {RankingRuleIdSchema.options.map((rule) => (
        <label key={rule} className="flex min-h-11 cursor-pointer items-start gap-3">
          <input
            type="radio"
            name={name}
            value={rule}
            className="mt-1 h-5 w-5"
            checked={value === rule}
            disabled={disabled}
            onChange={() => onChange(rule)}
          />
          <span>
            <span className="font-bold">{RANKING_RULE_LABELS[rule]}</span>
            <span className="ml-2 text-slate-700">{descriptions[rule]}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
