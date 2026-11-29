/**
 * 台北時間的顯示格式（R-22）。課堂在台灣，伺服器與瀏覽器的時區設定可能不同，
 * 所以畫面與預設名稱一律指定 Asia/Taipei，不依賴執行環境的時區。
 */

const TAIPEI_MINUTE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function taipeiParts(date: Date): Record<string, string> {
  return Object.fromEntries(TAIPEI_MINUTE.formatToParts(date).map((part) => [part.type, part.value]));
}

/** `YYYY-MM-DD HH:mm`，例如 2026-10-22 14:00。 */
export function formatTaipeiMinute(date: Date): string {
  const parts = taipeiParts(date);
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

/** `HH:mm`，例如 14:30。 */
export function formatTaipeiTime(date: Date): string {
  const parts = taipeiParts(date);
  return `${parts.hour}:${parts.minute}`;
}

/** `HH:mm:ss`，例如 14:07:01（003 學生頁的送出時間）。 */
export function formatTaipeiSeconds(date: Date): string {
  const parts = taipeiParts(date);
  return `${parts.hour}:${parts.minute}:${parts.second}`;
}

/** `YYYY-MM-DDTHH:mm:ss+08:00`，不含毫秒（004 CSV 的送出時間，共同需求基準 v0.7 E2）。 */
export function formatTaipeiIsoSeconds(date: Date): string {
  const parts = taipeiParts(date);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}+08:00`;
}
