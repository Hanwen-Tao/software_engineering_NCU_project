import type { ReactNode } from 'react';

const TONES = {
  success: 'border-green-800 bg-green-50 text-green-950',
  info: 'border-blue-800 bg-blue-50 text-blue-950',
  warning: 'border-amber-700 bg-amber-50 text-amber-950',
} as const;

/** 成功、提示與注意訊息（錯誤請用 ErrorMessage）。 */
export function Notice({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <div role="status" className={`rounded-md border-2 p-4 ${TONES[tone]}`}>
      {children}
    </div>
  );
}
