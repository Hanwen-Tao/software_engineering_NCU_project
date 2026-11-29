/**
 * 公平機制的訊息（005 contracts/realtime.md「新增的錯誤代碼」、憲章原則八）：
 * `message` 說明發生什麼事，`hint` 說明下一步。
 */
export const FAIRNESS_MESSAGES = {
  rankingRuleLocked: {
    message: '搶答開始後不能更改規則。',
    hint: '規則只能在「準備中」更改，這次活動會繼續使用目前的規則。',
  },
} as const;
