/** 以 MB 顯示；不是整數時無條件進位到小數一位，避免 5 MB 多一點的檔案顯示成「5.0 MB」。 */
const toMb = (bytes: number) => {
  const mb = bytes / 1024 / 1024;
  return Number.isInteger(mb) ? `${mb} MB` : `${(Math.ceil(mb * 10) / 10).toFixed(1)} MB`;
};

/** 匯入頁自己顯示的訊息；伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const IMPORT_PAGE_MESSAGES = {
  fileTooLarge: (fileName: string, size: number, maxBytes: number) => ({
    message: `檔案太大：「${fileName}」有 ${toMb(size)}，上限是 ${toMb(maxBytes)}。`,
    hint: '請刪掉不需要的工作表或圖片後另存新檔，再重新上傳。',
  }),
  previewExpired: '預覽已過期，請重新讀取。',
  cancelled: '已取消匯入，沒有建立題目集。',
};

/** 老師 PIN 畫面自己顯示的訊息（002 FR-001、FR-002）；PIN 錯誤時直接顯示伺服器的訊息。 */
export const TEACHER_GATE_MESSAGES = {
  intro: '老師頁面需要老師 PIN。PIN 是 .env 裡 TEACHER_PIN 的值；沒有設定時，請看啟動系統的終端機視窗。',
  expired: '老師身分已失效（例如系統重新啟動），請重新輸入老師 PIN。',
  checking: '正在確認老師身分…',
};

/** 活動頁面自己顯示的訊息；伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const ACTIVITY_PAGE_MESSAGES = {
  noQuestionSets: '還沒有題目集。請先匯入學習單，建立題目集。',
  created: (code: string) => `已建立活動，活動代碼是 ${code}。請把代碼告訴學生。`,
  connecting: '正在取得活動狀態…',
  codeHint: '學生在首頁選「學生」，輸入這個代碼並選擇組別。',
  presenceNote: '線上人數是開著學生頁面的分頁數；同一位學生開多個分頁會分別計算。',
  /** 切換階段前的確認（FR-021）：說明切換到哪個階段、會發生什麼事與不能復原。 */
  phaseConfirm: {
    running: { title: '要切換到「搶答中」嗎？', body: '開始搶答後，學生就可以作答，不能回到準備中。' },
    ended: { title: '要切換到「已結束」嗎？', body: '結束後所有作答都不再接受，不能重新開始。' },
  },
  irreversible: '切換後不能復原。',
  phaseOffline: '連線恢復後才能切換階段。',
  phaseNoResponse: {
    message: '沒有收到伺服器的回應，不確定階段是否已經切換。',
    hint: '請確認網路連線；連線恢復後畫面會自動顯示目前的階段，再決定要不要重按。',
  },
};

/** 學生頁的「顯示題目敘述」開關（003 FR-002）。 */
export const QUESTION_TEXT_MESSAGES = {
  label: '在學生頁顯示題目敘述',
  on: '學生頁目前會顯示每題的題目敘述。',
  off: '學生頁目前只顯示題號與小題，不顯示題目敘述。',
  noResponse: {
    message: '沒有收到伺服器的回應，不確定開關是否已經切換。',
    hint: '請確認網路連線；連線恢復後畫面會顯示目前的設定。',
  },
};

/** 老師的「題 × 組」矩陣（003 FR-019）。 */
export const ANSWER_MATRIX_MESSAGES = {
  title: '作答狀況（題 × 組）',
  note: '每格是該組被接受的答案與順位；順位與成功組依伺服器收到的先後，「—」表示還沒送出。時間是台北時間。',
  question: '題目',
  winner: '成功組',
  position: (position: number) => `第 ${position} 位`,
  success: '成功',
  notSubmitted: '還沒送出',
  /** 005：均分上限下被跳過的提交（文字加邊框，不只靠顏色）。 */
  skipped: '已達上限（跳過）',
  /** 005：最終順位與原始順位不同時顯示。 */
  finalPosition: (position: number) => `最終第 ${position} 位`,
  /** 005：只在均分上限的活動顯示，說明跳過、遞補與最終順位。 */
  capNote: (cap: number) => `均分上限：每組最多成功 ${cap} 題。已達上限的組標示「已達上限（跳過）」，由後面的組遞補；「最終第 m 位」不計被跳過的組。`,
};

/** 排名規則的選擇（005 FR-001～FR-003、research R-10）；規則名稱來自 shared 的 `RANKING_RULE_LABELS`。 */
export const RANKING_RULE_MESSAGES = {
  legend: '排名規則',
  speed: '每題最先送出的組成功（預設）。',
  cap: (cap: number) => `每組最多成功 ${cap} 題，已達上限的組由後面的組遞補。`,
  /** 準備中才能更改。 */
  changeNote: '規則只能在「準備中」更改，按「開始」後就固定。',
  /** 開始後只顯示目前的規則。 */
  current: (text: string) => `排名規則：${text}`,
  noResponse: {
    message: '沒有收到伺服器的回應，不確定規則是否已經更改。',
    hint: '請確認網路連線；連線恢復後畫面會顯示目前的規則。',
  },
};
