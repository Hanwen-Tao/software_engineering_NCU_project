/** 大螢幕頁面自己顯示的訊息；伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const SCREEN_MESSAGES = {
  enterCode: '輸入活動代碼後，這個分頁會以大字顯示活動代碼、目前階段與組別，適合投影在教室前方。',
  connecting: '正在取得活動狀態…',
  joinHint: '學生：開啟這個網址，選「學生」，輸入活動代碼並選擇組別。',
  joinHintWithoutAddress: '學生：開啟老師提供的網址，選「學生」，輸入活動代碼並選擇組別。',
  phaseText: {
    preparing: '等待老師開始',
    running: '搶答進行中',
    ended: '搶答已結束',
  },
  questionCount: (count: number) => `本回合共 ${count} 題`,
  /** 004：搶答中每題已送出的組數（E4-3）。 */
  submittedTitle: '已送出組數',
  submitted: (count: number) => `已送出 ${count} 組`,
  resultsTitle: '結果',
  /** 005：本次活動的排名規則。 */
  rankingRule: (text: string) => `排名規則：${text}`,
};
