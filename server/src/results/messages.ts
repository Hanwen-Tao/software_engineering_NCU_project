/** 結果與 CSV 的訊息（約定 6、憲章原則八）。 */
export const RESULTS_MESSAGES = {
  notEnded: {
    message: '活動結束後才能下載結果。',
    hint: '請先在控制頁按「結束」。',
  },
  csvHeader: ['題號', '小題', '組別', '答案', '原始順位', '最終順位', '是否成功', '送出時間', '說明'],
  yes: '是',
  no: '否',
  fileSuffix: '-結果.csv',
} as const;
