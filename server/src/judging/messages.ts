/**
 * 判錯的訊息（006 contracts/realtime.md `teacher:judge`、憲章原則八）：`message` 說明發生什麼事，`hint` 說明下一步。
 */
export const JUDGING_MESSAGES = {
  notEnded: {
    message: '搶答還沒結束，不能判錯。',
    hint: '請先按「結束」，結果出來後再判錯。',
  },
  questionNotInRound: {
    message: '這一題不在本次搶答中。',
    hint: '請重新整理頁面，從結果列出的題目中選擇。',
  },
  notWinner: (questionNumber: number, groupName: string) => ({
    message: `${groupName}目前不是第 ${questionNumber} 題的成功組，不能判錯。`,
    hint: '只能把目前的成功組判錯；畫面可能不是最新的，請看更新後的結果。',
  }),
  notJudged: (questionNumber: number, groupName: string) => ({
    message: `${groupName}在第 ${questionNumber} 題沒有被判錯，不能取消。`,
    hint: '畫面可能不是最新的，請看更新後的結果。',
  }),
} as const;
