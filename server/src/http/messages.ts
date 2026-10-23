/** HTTP 共通錯誤的訊息（plan「全專案共用約定」第 6 點）。`message` 說明發生什麼事，`hint` 說明下一步。 */
export const HTTP_MESSAGES = {
  notFound: {
    message: '找不到這個 API。',
    hint: '請確認網址是否正確。',
  },
  validation: {
    message: '請求內容的格式不正確。',
    hint: '請重新整理頁面後再試一次；如果一直發生，請把畫面截圖給開發組員。',
  },
  invalidJson: {
    message: '請求內容不是有效的 JSON。',
    hint: '請重新整理頁面後再試一次。',
  },
  tooLarge: {
    message: '上傳的內容太大。',
    hint: '學習單檔案最大 5 MB；請刪掉不需要的工作表或圖片後再上傳。',
  },
  internal: {
    message: '系統發生錯誤，請重新整理後再試。',
  },
} as const;
