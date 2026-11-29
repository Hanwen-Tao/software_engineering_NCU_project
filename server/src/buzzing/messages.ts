import { ANSWER_MAX_LENGTH } from '@buzzer/shared';

/**
 * 作答與題目敘述開關的訊息（003 contracts/realtime.md「新增的錯誤代碼」、憲章原則八）：
 * `message` 說明發生什麼事，`hint` 說明下一步。
 */
export const BUZZING_MESSAGES = {
  notStudent: {
    message: '只有學生頁面可以送出答案。',
    hint: '請從首頁選「學生」，輸入活動代碼並選擇組別。',
  },
  submissionNotOpen: {
    message: '搶答還沒開始。',
    hint: '請等老師按「開始」後再送出。',
  },
  submissionClosed: {
    message: '搶答已結束，不能再送出。',
    hint: '結果會由老師公布。',
  },
  /** 006：收到時間晚於或等於結束時間點（FR-014）。 */
  timeUp: {
    message: '時間到，搶答已結束。',
    hint: '結果會由老師公布。',
  },
  questionNotInRound: {
    message: '這一題不在本次搶答中。',
    hint: '請重新整理頁面，從列出的題目中作答。',
  },
  alreadySubmitted: {
    message: '本組已送出，答案如下。',
    hint: '送出後不能修改，可以繼續作答其他題目。',
  },
  answerCountMismatch: {
    message: '答案的數量和小題數不一致。',
    hint: '請重新整理頁面後再送出。',
  },
  answerEmpty: {
    message: '答案不能空白。',
    hint: '請輸入答案後再送出。',
  },
  /** 列出全部沒填的小題，例如「（2）還沒填。」「（1）、（2）還沒填。」 */
  groupIncomplete: (missing: readonly string[]) => ({
    message: `${missing.join('、')}還沒填。`,
    hint: '全部小題都填好才能一起送出。',
  }),
  /** 每個超過的小題一句；單題（`label` 為 `null`）為「答案目前 230 字，最多 200 字。」 */
  answerTooLong: (tooLong: readonly { label: string | null; length: number }[]) => ({
    message: tooLong.map(({ label, length }) => `${label ?? '答案'}目前 ${length} 字，最多 ${ANSWER_MAX_LENGTH} 字。`).join(''),
    hint: '請縮短答案後再送出。',
  }),
  activityEnded: {
    message: '活動已結束，不能再切換。',
  },
  /** 提交編號已被其他組使用（正常情況不會發生：編號是 16 個隨機位元組）。 */
  submissionIdConflict: {
    message: '這次送出的編號重複。',
    hint: '請重新整理頁面後再送出。',
  },
} as const;
