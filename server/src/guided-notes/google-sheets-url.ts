export interface SpreadsheetUrl {
  spreadsheetId: string;
  /** 網址指定的工作表代碼（gid），用來預選工作表（FR-001）；沒有時為 `null`。 */
  gid: number | null;
}

/** `/spreadsheets/d/<ID>`，以及切換帳號時出現的 `/spreadsheets/u/<n>/d/<ID>`；ID 只允許英數、`-`、`_`。 */
const PATH_PATTERN = /^\/spreadsheets\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)(?:\/|$)/;

/**
 * 解析 Google 試算表網址（contracts/guided-notes-source.md「Google 網址解析」）。純函式；
 * 不是 Google 試算表網址時回傳 `null`，由匯入服務轉成 `INVALID_URL`。
 */
export function parseSpreadsheetUrl(input: string): SpreadsheetUrl | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com') {
    return null;
  }
  const match = PATH_PATTERN.exec(url.pathname);
  const spreadsheetId = match?.[1];
  if (spreadsheetId === undefined) {
    return null;
  }
  return { spreadsheetId, gid: readGid(url) };
}

/** `#gid=123` 優先，其次 `?gid=123`；不是非負整數時視為沒有指定。 */
function readGid(url: URL): number | null {
  const fromHash = new URLSearchParams(url.hash.replace(/^#/, '')).get('gid');
  const raw = fromHash ?? url.searchParams.get('gid');
  return raw !== null && /^\d+$/.test(raw) ? Number(raw) : null;
}
