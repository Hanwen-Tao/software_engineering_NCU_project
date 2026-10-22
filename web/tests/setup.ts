import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// 沒有開啟 Vitest 的 globals，Testing Library 不會自動清除畫面，要在每個測試後手動清除。
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});
