import { type ReactNode, useId, useLayoutEffect, useRef } from 'react';
import { primaryButton, secondaryButton } from './styles';

export interface ConfirmDialogProps {
  title: string;
  /** 說明確定之後會發生什麼事；不能復原的操作要寫清楚。 */
  children: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  /** 按「取消」或 Esc 時呼叫。 */
  onCancel: () => void;
}

/**
 * 確認對話方塊（002 FR-021；001 刪除題目集也使用）。顯示在畫面上時就是開啟狀態，由呼叫端決定要不要顯示。
 * 以 `<dialog>` 的 `showModal()` 開啟：背景不能操作，焦點先放在「取消」，避免不小心按 Enter 就確定；
 * 按 Esc 時瀏覽器送出 `cancel` 事件，這裡改成呼叫 `onCancel`，由呼叫端關閉。
 */
export function ConfirmDialog({ title, children, confirmLabel = '確定', cancelLabel = '取消', onConfirm, onCancel }: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return undefined;
    if (!dialog.open) dialog.showModal();
    cancelRef.current?.focus();
    // 移除前先關閉，瀏覽器會把焦點還給開啟前的按鈕。
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-lg border-2 border-slate-900 bg-white p-6 text-slate-900 backdrop:bg-slate-900/60"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id={titleId} className="text-2xl font-bold">
        {title}
      </h2>
      <div id={descriptionId} className="mt-3 space-y-2 text-lg">
        {children}
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button ref={cancelRef} type="button" className={secondaryButton} onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="button" className={primaryButton} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
