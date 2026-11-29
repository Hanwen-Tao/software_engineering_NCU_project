import { ANSWER_MAX_LENGTH } from '@buzzer/shared';

/** 學生頁面自己顯示的訊息；伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const STUDENT_MESSAGES = {
  enterCode: '請輸入老師給的活動代碼（6 個字元，不分大小寫）。',
  pickGroup: '請選擇你的組別。',
  joining: '正在加入活動…',
  waiting: '等待老師開始',
  waitingHint: '老師開始搶答後，這個畫面會自動更新。',
  running: '搶答進行中',
  runningHint: (count: number) => `本回合共 ${count} 題。每題填好後按「送出」，同組的其他頁面也會看到。`,
  ended: '搶答已結束',
  endedHint: '謝謝參與！下面是每題的結果。',
  /** 004：結果畫面（FR-002）。 */
  resultsTitle: '結果',
  resultsNote: '每題顯示成功組與它的答案；其他組只顯示順位。',
  endedAnswers: '本組送出的答案',
  endedNoAnswers: '本組這次沒有送出任何題目。',
  /** 005：本次活動的排名規則，例如「排名規則：均分上限（每組最多成功 2 題）」。 */
  rankingRule: (text: string) => `排名規則：${text}`,
  /** 以分頁中保存的身分重新加入，但活動或組別已經不存在（例如資料被清除）。 */
  rejoinFailed: { message: '這個活動已經不存在。', hint: '請向老師確認活動代碼後重新輸入。' },
};

/** 作答卡片的文字（003 FR-003～FR-011；畫面的檢查只是提示，伺服器的判斷是最後一道）。 */
export const ANSWER_MESSAGES = {
  submit: '送出',
  sending: '送出中…',
  noEdit: '送出後不能修改',
  singleLabel: '答案',
  charCount: (count: number) => `已輸入 ${count} / ${ANSWER_MAX_LENGTH} 字`,
  /** 題組有小題還沒填，例如「（2）還沒填」。 */
  missing: (labels: readonly string[]) => `${labels.join('、')}還沒填`,
  /** 超過字數；單題沒有小題標籤，寫「答案目前 201 字」。 */
  tooLong: (label: string | null, count: number) => `${label ?? '答案'}目前 ${count} 字，最多 ${ANSWER_MAX_LENGTH} 字`,
  offline: '連線中斷，恢復後再送出',
  noResponse: '沒有收到回應，請再按一次送出',
  submitted: '已送出',
  /** 送出成功時告知螢幕閱讀器；畫面上同時改成顯示答案。 */
  accepted: '已送出，同組的其他頁面也會看到這個答案。',
  submittedAt: (time: string) => `送出時間 ${time}`,
  questionText: '題目敘述',
};
