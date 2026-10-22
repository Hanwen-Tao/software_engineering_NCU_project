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
