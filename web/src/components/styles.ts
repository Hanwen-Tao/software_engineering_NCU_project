/** 共用的按鈕與輸入框樣式：字級大、對比高、停用時明顯（憲章原則八）。 */
export const primaryButton =
  'rounded-md border-2 border-blue-900 bg-blue-800 px-5 py-2 font-bold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:border-slate-400 disabled:bg-slate-300 disabled:text-slate-600';

export const secondaryButton =
  'rounded-md border-2 border-slate-900 bg-white px-5 py-2 font-bold text-slate-900 hover:bg-slate-100 disabled:cursor-not-allowed disabled:border-slate-400 disabled:text-slate-500';

/** 不能復原的操作（例如結束搶答）。 */
export const dangerButton =
  'rounded-md border-2 border-red-950 bg-red-800 px-5 py-2 font-bold text-white hover:bg-red-900 disabled:cursor-not-allowed disabled:border-slate-400 disabled:bg-slate-300 disabled:text-slate-600';

export const textInput = 'w-full rounded-md border-2 border-slate-700 px-3 py-2 aria-[invalid=true]:border-red-800';
