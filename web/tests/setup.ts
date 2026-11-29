import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// 沒有開啟 Vitest 的 globals，Testing Library 不會自動清除畫面，要在每個測試後手動清除。
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

// jsdom 還沒有實作 <dialog> 的 showModal() 與 close()；測試中以開關 open 屬性模擬（Esc 以送出 cancel 事件模擬）。
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.open) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}
