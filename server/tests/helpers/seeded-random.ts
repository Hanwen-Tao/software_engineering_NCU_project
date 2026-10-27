/**
 * 固定種子的線性同餘亂數（005 research R-12、R-13）：性質測試用，同一個種子永遠產生相同的序列，
 * 失敗時印出種子就能重現。不使用 `Math.random`，也不新增套件。
 */
export interface SeededRandom {
  /** 0（含）到 1（不含）之間的數。 */
  next(): number;
  /** `min`～`max`（都含）之間的整數。 */
  int(min: number, max: number): number;
  /** 從陣列中選一個元素；陣列不可為空。 */
  pick<T>(items: readonly T[]): T;
  /** 打亂後的新陣列（Fisher–Yates），不修改輸入。 */
  shuffle<T>(items: readonly T[]): T[];
}

// Numerical Recipes 的參數，週期 2^32。
const MULTIPLIER = 1_664_525;
const INCREMENT = 1_013_904_223;
const MODULUS = 2 ** 32;

export function seededRandom(seed: number): SeededRandom {
  let state = seed >>> 0;
  const next = () => {
    state = (Math.imul(state, MULTIPLIER) + INCREMENT) >>> 0;
    return state / MODULUS;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return {
    next,
    int,
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) throw new Error('不能從空陣列中選擇');
      return items[int(0, items.length - 1)]!;
    },
    shuffle<T>(items: readonly T[]): T[] {
      const result = [...items];
      for (let index = result.length - 1; index > 0; index -= 1) {
        const other = int(0, index);
        [result[index], result[other]] = [result[other]!, result[index]!];
      }
      return result;
    },
  };
}
