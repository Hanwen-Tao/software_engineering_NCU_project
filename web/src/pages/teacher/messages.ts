/** 匯入頁自己顯示的訊息；伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const IMPORT_PAGE_MESSAGES = {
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
  /** 006：開始對話框的時限（FR-011、FR-012）。 */
  timeLimit: '時限',
  noTimeLimit: '不限時',
  timeLimitNote: '時間到時自動結束搶答；不限時就由老師按「結束」。',
  timeLimitChosen: (duration: string) => `時間到（${duration}）時會自動結束。`,
  /** 006：延長（FR-019）。 */
  extendLabel: '延長時限',
  extendButton: '延長',
  extendMax: '總時限已經是 60 分鐘，不能再延長。',
  extendNoResponse: {
    message: '沒有收到伺服器的回應，不確定是否已經延長。',
    hint: '請看畫面上的剩餘時間；連線恢復後會自動更新，再決定要不要重按。',
  },
  byTimer: '（時間到）',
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
  changeNote: '按「開始」後規則就固定，不能再更改。',
  /** 開始後只顯示目前的規則。 */
  current: (text: string) => `排名規則：${text}`,
  noResponse: {
    message: '沒有收到伺服器的回應，不確定規則是否已經更改。',
    hint: '請確認網路連線；連線恢復後畫面會顯示目前的規則。',
  },
};

/** 004：結束後的結果區（FR-001）。 */
export const RESULTS_PANEL_MESSAGES = {
  title: '結果',
  /** 006：判錯與取消判錯（FR-001、FR-007）。 */
  judge: '判錯',
  undoJudge: '取消判錯',
  judgedWrong: '已判錯',
  judgeConfirm: (groupName: string, questionNumber: number) => ({
    title: `要把${groupName}在第 ${questionNumber} 題判錯嗎？`,
    body: '判錯後由下一順位的組遞補；均分上限下會跳過已達上限的組。學生頁與大螢幕會立即更新。',
    after: '需要時可以按「取消判錯」回到原本的結果。',
  }),
  undoConfirm: (groupName: string, questionNumber: number) => ({
    title: `要取消${groupName}在第 ${questionNumber} 題的判錯嗎？`,
    body: '取消後重新計算這一題的成功組，學生頁與大螢幕會立即更新。',
    after: '需要時可以再判錯一次。',
  }),
  judgeNoResponse: {
    message: '沒有收到伺服器的回應，不確定是否已經判錯。',
    hint: '請看結果是否已經更新；連線恢復後會自動顯示最新的結果，再決定要不要重按。',
  },
  judgeOffline: '連線恢復後才能判錯。',
  note: '每題的成功組與所有送出組別的順位；學生頁與大螢幕只顯示成功組的答案，其他組只顯示順位。',
  winner: '成功組',
  ranking: '順位',
  position: (position: number) => `第 ${position} 位`,
  finalPosition: (position: number) => `最終第 ${position} 位`,
  success: '成功',
};

/** 004：匯出區（FR-004～FR-014）。 */
export const EXPORT_PANEL_MESSAGES = {
  title: '匯出',
  downloadCsv: '下載 CSV',
  downloading: '正在下載…',
  csvNote: '結果 CSV 可以用 Excel 直接開啟（UTF-8），每個被接受的答案一列。',
  exportToSheet: '匯出到試算表',
  target: (title: string, sheet: string) => `目標：「${title}」的工作表「${sheet}」。只會寫入作答格，其他格子不變；寫入前會先備份原值。`,
  loadingStatus: '正在確認匯出狀態…',
  retryStatus: '重新讀取匯出狀態',
  previewing: '正在重新讀取試算表並比對…',
  previewTitle: '寫入預覽',
  previewNote: '請確認每個作答格要寫入的內容。按「確認寫入」後一次寫入全部格子。',
  noCells: '沒有要寫入的格子：所有題目都沒有成功組。',
  cell: '作答格',
  question: '題目',
  current: '目前內容',
  next: '即將寫入',
  empty: '（空白）',
  overwrites: '會覆蓋原本的內容',
  skippedTitle: '不會寫入的題目',
  skipped: (questionNumber: number, reason: string) => `第 ${questionNumber} 題：${reason}`,
  confirmWrite: '確認寫入',
  cancel: '取消',
  writing: '正在寫入…',
  written: (count: number) => `已寫入 ${count} 格。需要時可以按「還原」回到第一次匯出前的內容。`,
  mismatchTitle: '試算表的版面和匯入時不同',
  restore: '還原',
  restoreTitle: '還原預覽',
  restoreNote: '確認後，所有寫過的作答格都會回到第一次匯出前的內容。',
  restoreModified: (count: number) => `有 ${count} 格在匯出後被修改過，還原後這些修改也會消失。`,
  written_: '匯出時寫入',
  original: '還原成',
  modified: '匯出後被修改',
  confirmRestore: '確認還原',
  restoring: '正在還原…',
  restored: (count: number) => `已還原 ${count} 格。`,
  cellLabel: (questionNumber: number, label: string | null) => (label === null ? `第 ${questionNumber} 題` : `第 ${questionNumber} 題 ${label}`),
  /** 006 FR-010：匯出後有判錯或取消判錯。 */
  resultsChanged: '匯出之後結果有變更（判錯或取消判錯），試算表裡還是舊的結果。請重新匯出。',
};
