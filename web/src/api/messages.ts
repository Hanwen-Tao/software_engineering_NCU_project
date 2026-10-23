/** 前端自己產生的錯誤訊息（連不到伺服器、回應格式不對）。伺服器回傳的錯誤直接顯示伺服器的訊息。 */
export const CLIENT_MESSAGES = {
  network: {
    message: '無法連線到系統，請確認系統仍在執行。',
    hint: '請確認執行系統的電腦沒有關機、終端機裡的 npm start 沒有被關掉，然後重新整理頁面。',
  },
  badStatus: (status: number) => ({
    message: `系統沒有正常回應（HTTP ${status}）。`,
    hint: '請確認系統仍在執行，然後重新整理頁面再試一次。',
  }),
  badResponse: {
    message: '系統回傳的資料格式不正確。',
    hint: '請重新整理頁面；如果一直發生，請把這個畫面截圖給開發組員。',
  },
};
