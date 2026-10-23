/** 產生 `[min, max)` 之間的整數；正式執行時傳入 `crypto.randomInt`，測試傳入可以重現的函式。 */
export type RandomInt = (min: number, max: number) => number;
