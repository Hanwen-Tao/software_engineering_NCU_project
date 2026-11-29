/** 只有這台電腦連得到的位址（localhost、127.x.x.x、::1、0.0.0.0）。 */
function isLoopback(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '[::1]' || hostname === '0.0.0.0' || /^127\./u.test(hostname);
}

/**
 * 大螢幕在「準備中」顯示給學生的網址（plan.md「實作補充」）。
 * 以本機位址開啟時回傳 null：學生連不到這個網址，畫面改成請學生開啟老師提供的網址。
 */
export function studentJoinAddress(location: Pick<Location, 'hostname' | 'origin'>): string | null {
  return isLoopback(location.hostname) ? null : location.origin;
}
