/**
 * 以鍵（活動編號）區分的 Promise 佇列（002 research R-06）：同一個鍵的工作依送入順序一個一個執行，
 * 前一個失敗不影響下一個；不同鍵互不等待。003 的作答也使用同一個佇列，讓序號與保存順序一致。
 */
export class KeyedSerialQueue {
  readonly #tails = new Map<string, Promise<void>>();

  run<T>(key: string, task: () => Promise<T> | T): Promise<T> {
    const previous = this.#tails.get(key) ?? Promise.resolve();
    const result = previous.then(task);
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    this.#tails.set(key, tail);
    void tail.then(() => {
      // 最後一個工作完成後移除，避免留下空的佇列。
      if (this.#tails.get(key) === tail) this.#tails.delete(key);
    });
    return result;
  }

  /** 目前有工作在執行或等待的鍵的數目（測試用）。 */
  get pendingKeys(): number {
    return this.#tails.size;
  }
}
