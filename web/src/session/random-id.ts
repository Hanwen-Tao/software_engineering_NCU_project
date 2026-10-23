/**
 * 16 個隨機位元組的十六進位字串：分頁代碼（002 research R-02）與提交編號（003 research R-05）共用。
 * 用 `crypto.getRandomValues` 而不是 `crypto.randomUUID`，因為後者只能在 HTTPS 或 localhost 使用，
 * 學生用手機以區網 IP 連線時也要能產生。
 */
export function newRandomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
