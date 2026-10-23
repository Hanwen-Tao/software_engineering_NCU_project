import { ApiRequestError } from '../api/client';

/** 畫面上顯示的錯誤：發生什麼事與下一步（憲章原則八）。 */
export interface DisplayError {
  message: string;
  hint: string | null;
}

/** 把任何例外轉成可以顯示的錯誤；不是 API 錯誤的例外只顯示通用訊息，細節留在瀏覽器主控台。 */
export function toDisplayError(error: unknown): DisplayError {
  if (error instanceof ApiRequestError) {
    return { message: error.message, hint: error.hint };
  }
  console.error(error);
  return { message: '畫面發生未預期的錯誤。', hint: '請重新整理頁面再試一次；如果一直發生，請把這個畫面截圖給開發組員。' };
}

/** 紅色高對比的錯誤框，投影時也看得清楚。`role="alert"` 讓螢幕閱讀器立即唸出。 */
export function ErrorMessage({ error, title }: { error: DisplayError; title?: string }) {
  return (
    <div role="alert" className="rounded-md border-2 border-red-800 bg-red-50 p-4 text-red-950">
      {title === undefined ? null : <p className="mb-1 text-lg font-bold">{title}</p>}
      <p className="font-bold">{error.message}</p>
      {error.hint === null ? null : <p className="mt-2">{error.hint}</p>}
    </div>
  );
}
