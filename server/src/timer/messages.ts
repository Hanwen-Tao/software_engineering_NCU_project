import { TIME_LIMIT_MAX_SECONDS, TIME_LIMIT_MIN_SECONDS, TIME_LIMIT_STEP_SECONDS, formatDuration } from '@buzzer/shared';

/**
 * 倒數計時的訊息（006 contracts/realtime.md、憲章原則八）：`message` 說明發生什麼事，`hint` 說明下一步。
 */
export const TIMER_MESSAGES = {
  timeLimitInvalid: {
    message: `時限要在 ${formatDuration(TIME_LIMIT_MIN_SECONDS)}～${formatDuration(TIME_LIMIT_MAX_SECONDS)}之間，而且是 ${TIME_LIMIT_STEP_SECONDS} 秒的倍數。`,
    hint: '請從選單選擇時限，或選「不限時」。',
  },
  timeLimitOnEnd: {
    message: '只有開始搶答時可以設定時限。',
    hint: '結束搶答不需要時限，請重新整理頁面後再按「結束」。',
  },
  notRunning: {
    message: '只有搶答中可以延長時限。',
    hint: '活動還沒開始或已經結束，畫面會自動更新成目前的階段。',
  },
  notSet: {
    message: '這次搶答沒有設定時限，不能延長。',
    hint: '不限時的搶答由老師按「結束」。',
  },
  timeUp: {
    message: '時間已經到了，不能延長。',
    hint: '搶答會自動結束，結果出來後可以判錯。',
  },
  extensionInvalid: {
    message: `延長的時間要是 ${TIME_LIMIT_STEP_SECONDS} 秒的倍數，至少 ${TIME_LIMIT_STEP_SECONDS} 秒。`,
    hint: '請從選單選擇要延長的時間。',
  },
  extendTooLong: (remainingSeconds: number) => ({
    message:
      remainingSeconds >= TIME_LIMIT_STEP_SECONDS
        ? `總時限最多 ${formatDuration(TIME_LIMIT_MAX_SECONDS)}，最多還能延長 ${formatDuration(remainingSeconds)}。`
        : `總時限已經是 ${formatDuration(TIME_LIMIT_MAX_SECONDS)}，不能再延長。`,
    hint: '請選較短的延長時間，或等時間到自動結束。',
  }),
} as const;
