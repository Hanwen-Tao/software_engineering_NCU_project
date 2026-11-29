/**
 * 老師驗證的訊息（002 contracts/http-api.md、憲章原則八）。
 * 訊息與提示都不含 PIN 的任何部分（FR-002）。
 */
export const TEACHER_AUTH_MESSAGES = {
  pinIncorrect: {
    message: 'PIN 不正確。',
    hint: '老師 PIN 是 .env 裡 TEACHER_PIN 的值；沒有設定時，請看啟動系統的終端機視窗中「老師 PIN（本次啟動產生）」那一行。',
  },
  authRequired: {
    message: '需要老師 PIN。',
    hint: '請重新輸入老師 PIN。系統重新啟動後，老師頁面都要重新輸入一次。',
  },
  notTeacher: {
    message: '只有老師頁面可以進行這個操作。',
    hint: '請在老師的電腦開啟老師頁面並輸入 PIN。',
  },
} as const;
