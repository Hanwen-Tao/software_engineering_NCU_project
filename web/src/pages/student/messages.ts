/** 學生頁面自己顯示的訊息；伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const STUDENT_MESSAGES = {
  enterCode: '請輸入老師給的活動代碼（6 個字元，不分大小寫）。',
  pickGroup: '請選擇你的組別。',
  joining: '正在加入活動…',
  waiting: '等待老師開始',
  waitingHint: '老師開始搶答後，這個畫面會自動更新。',
  running: '搶答進行中',
  runningHint: (count: number) => `本回合共 ${count} 題。`,
  answerComingSoon: '作答功能即將開放',
  ended: '搶答已結束',
  endedHint: '謝謝參與！結果會由老師公布。',
  /** 以分頁中保存的身分重新加入，但活動或組別已經不存在（例如資料被清除）。 */
  rejoinFailed: { message: '這個活動已經不存在。', hint: '請向老師確認活動代碼後重新輸入。' },
};
