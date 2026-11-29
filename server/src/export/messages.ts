/**
 * 匯出到試算表與還原的訊息（約定 6、憲章原則八）：`message` 說明發生什麼事，`hint` 說明下一步。
 * 定位比對的差異句子也在這裡，讓畫面直接顯示（FR-005）。
 */

const TYPE_NAME = (count: number) => (count === 1 ? '單題' : `題組（${count} 個小題）`);
const cellName = (a1: string | null) => (a1 === null ? '沒有' : a1);

export const EXPORT_MESSAGES = {
  notEnded: {
    message: '活動結束後才能匯出到試算表或還原。',
    hint: '請先在控制頁按「結束」。',
  },
  notGoogle: {
    message: '這個活動的題目集不是從 Google 試算表匯入的，不能匯出到試算表。',
    hint: '.xlsx 備援依共同需求基準 v0.7 延期；請改用「下載 CSV」保存結果。',
  },
  mismatch: (count: number) => ({
    message: `試算表的版面和匯入時不同（${count} 處），已停止匯出，試算表沒有任何改變。`,
    hint: '請把試算表改回匯入時的版面（例如刪除插入的列），或重新匯入題目集後再建立活動。',
  }),
  permissionDenied: (serviceAccountEmail: string) => ({
    message: '服務帳號沒有這份試算表的編輯權限，沒有寫入任何格子。',
    hint: `請在 Google 試算表按「共用」，把試算表共用給 ${serviceAccountEmail} 並設為「編輯者」，再重新產生預覽。`,
  }),
  writeFailed: {
    message: '寫入 Google 試算表失敗，寫入可能沒有完成。',
    hint: '原值的備份已經保存。請確認網路連線後重新產生預覽再寫入一次，或按「還原」回到匯出前的內容。',
  },
  planNotFound: {
    message: '預覽已過期或已經使用過。',
    hint: '請重新按「匯出到試算表」或「還原」產生新的預覽（預覽保留 10 分鐘）。',
  },
  nothingToRestore: {
    message: '這個活動沒有可以還原的匯出（沒有匯出過，或已經還原）。',
    hint: '匯出到試算表之後才能還原。',
  },
  googleDisabled: '伺服器沒有設定 Google 服務帳號，不能匯出到試算表；仍可以下載 CSV。',

  // ── 定位比對的差異（FR-005）─────────────────────────────────────────
  sheetMissing: (sheetName: string) => `找不到匯入時的工作表「${sheetName}」，可能已被刪除。`,
  sheetRenamed: (before: string, after: string) => `工作表名稱從「${before}」改成「${after}」。`,
  parseFailed: (message: string) => `重新解析失敗：${message}`,
  questionMissing: (n: number, a1: string) => `第 ${n} 題：匯入時題號在 ${a1}，現在找不到這一題。`,
  questionAdded: (n: number, a1: string) => `多出第 ${n} 題（題號在 ${a1}），匯入時沒有這一題。`,
  numberCellMoved: (n: number, before: string, after: string) => `第 ${n} 題的題號格：匯入時是 ${before}，現在是 ${after}。`,
  shapeChanged: (n: number, before: number, after: number) => `第 ${n} 題：匯入時是${TYPE_NAME(before)}，現在是${TYPE_NAME(after)}。`,
  subQuestionName: (n: number, label: string | null, order: number, count: number) =>
    count === 1 ? `第 ${n} 題` : `第 ${n} 題${label ?? `第 ${order} 個小題`}`,
  labelChanged: (name: string, before: string | null, after: string | null) => `${name}的標籤：匯入時是「${before ?? '沒有'}」，現在是「${after ?? '沒有'}」。`,
  labelCellMoved: (name: string, before: string | null, after: string | null) => `${name}的標籤格：匯入時是 ${cellName(before)}，現在是 ${cellName(after)}。`,
  answerCellMoved: (name: string, before: string, after: string) => `${name}的作答格：匯入時是 ${before}，現在是 ${after}。`,
} as const;
