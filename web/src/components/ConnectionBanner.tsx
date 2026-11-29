import type { ConnectionStatus } from '../realtime/useActivityChannel';

/**
 * 連線中斷時顯示在頁面最上方（FR-026）：說明正在自動重新連線，恢復後畫面會自動回到目前的階段。
 * 第一次連線與已連線時不顯示。
 */
export function ConnectionBanner({ status }: { status: ConnectionStatus }) {
  if (status !== 'reconnecting') return null;
  return (
    <div role="status" className="sticky top-0 z-10 rounded-md border-2 border-amber-800 bg-amber-100 px-4 py-3 text-amber-950">
      <p className="text-lg font-bold">連線中斷，正在重新連線…</p>
      <p>恢復後畫面會自動更新到目前的階段，不需要重新整理。</p>
    </div>
  );
}
