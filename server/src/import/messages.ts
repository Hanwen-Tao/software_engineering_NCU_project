import type { GoogleDisabledReason } from '@buzzer/shared';

/**
 * 匯入相關錯誤的訊息（plan「全專案共用約定」第 6 點、憲章原則八）：
 * `message` 說明發生什麼事，`hint` 說明下一步。
 */
export const IMPORT_MESSAGES = {
  googleDisabled: {
    NO_CREDENTIALS: {
      message: '尚未設定 Google 服務帳號，目前無法從 Google 試算表匯入。',
      hint: '請依 README 的步驟設定 GOOGLE_APPLICATION_CREDENTIALS，或改用下方的 .xlsx 上傳。',
    },
    CREDENTIALS_FILE_MISSING: {
      message: '找不到 Google 服務帳號的金鑰檔，目前無法從 Google 試算表匯入。',
      hint: '請確認 .env 的 GOOGLE_APPLICATION_CREDENTIALS 是金鑰檔的完整路徑（金鑰檔要放在 repo 以外），重新啟動系統；或改用下方的 .xlsx 上傳。',
    },
    CREDENTIALS_INVALID: {
      message: '設定的檔案不是 Google 服務帳號金鑰，目前無法從 Google 試算表匯入。',
      hint: '請在 Google Cloud 主控台為服務帳號重新建立 JSON 金鑰，更新 GOOGLE_APPLICATION_CREDENTIALS 後重新啟動系統；或改用下方的 .xlsx 上傳。',
    },
  } satisfies Record<GoogleDisabledReason, { message: string; hint: string }>,

  invalidUrl: {
    message: '這不是 Google 試算表的網址。',
    hint: '請在 Google 試算表的網址列複製完整網址，格式像 https://docs.google.com/spreadsheets/d/試算表代碼/edit#gid=0。',
  },
  notAccessible: (serviceAccountEmail: string) => ({
    message: '無法存取這份試算表（沒有權限或試算表不存在）。',
    hint: `請在 Google 試算表按「共用」，把試算表共用給 ${serviceAccountEmail}（權限設為編輯者，之後匯出答案時需要寫入），再重新讀取。`,
  }),
  googleTimeout: {
    message: 'Google 試算表超過 15 秒沒有回應。',
    hint: '請稍後再試；如果一直逾時，請在 Google 試算表選「檔案 → 下載 → Microsoft Excel (.xlsx)」，改用 .xlsx 上傳。',
  },
  googleUnavailable: {
    message: 'Google 試算表服務暫時無法使用。',
    hint: '請確認網路連線後再試；也可以把試算表下載成 .xlsx 後上傳。',
  },
  fileNotXlsx: {
    message: '這不是 .xlsx 檔。',
    hint: '請上傳 Excel 活頁簿（.xlsx）；Google 試算表可以選「檔案 → 下載 → Microsoft Excel (.xlsx)」取得。',
  },
  legacyXls: {
    message: '這是舊版 Excel 檔（.xls）或加了密碼的檔案，系統無法讀取。',
    hint: '請用 Excel 開啟後選「另存新檔」，存成「Excel 活頁簿 (.xlsx)」並移除密碼，再重新上傳。',
  },
  fileUnreadable: {
    message: '無法讀取這個 .xlsx 檔，檔案可能已損毀。',
    hint: '請用 Excel 或 Google 試算表開啟，確認內容正常後重新存檔，再上傳一次。',
  },
  previewNotFound: {
    message: '預覽已過期或不存在。',
    hint: '預覽只保留 30 分鐘，系統重新啟動後也會清除；請重新讀取學習單。',
  },
  previewHasErrors: {
    message: '這份預覽有錯誤，不能建立題目集。',
    hint: '請依預覽中的錯誤說明修改學習單後重新讀取，或改選其他工作表。',
  },
  sheetNotFound: (sheetName: string) => ({
    message: `找不到工作表「${sheetName}」。`,
    hint: '請從清單選擇工作表；如果剛改過工作表名稱，請重新讀取。',
  }),
  questionSetNotFound: {
    message: '找不到這個題目集。',
    hint: '它可能已被刪除，請回到題目集清單重新選擇。',
  },
};
