import { describe, expect, it } from 'vitest';
import { KeyedSerialQueue } from '../../../src/activities/keyed-serial-queue';

/** 可以由測試決定何時完成的工作。 */
function deferred() {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('KeyedSerialQueue（002 research R-06）', () => {
  it('同一個鍵的工作依送入順序一個一個執行', async () => {
    const queue = new KeyedSerialQueue();
    const log: string[] = [];
    const first = deferred();
    const a = queue.run('k', async () => {
      log.push('a 開始');
      await first.promise;
      log.push('a 結束');
      return 'a';
    });
    const b = queue.run('k', () => {
      log.push('b');
      return 'b';
    });
    await tick();
    expect(log).toEqual(['a 開始']);
    first.resolve();
    expect(await Promise.all([a, b])).toEqual(['a', 'b']);
    expect(log).toEqual(['a 開始', 'a 結束', 'b']);
  });

  it('前一個失敗不影響下一個，失敗只交給它自己的呼叫端', async () => {
    const queue = new KeyedSerialQueue();
    const failed = queue.run('k', () => {
      throw new Error('第一個失敗');
    });
    const next = queue.run('k', () => '第二個成功');
    await expect(failed).rejects.toThrow('第一個失敗');
    await expect(next).resolves.toBe('第二個成功');
  });

  it('不同鍵可以同時執行', async () => {
    const queue = new KeyedSerialQueue();
    const blocker = deferred();
    const log: string[] = [];
    const slow = queue.run('a', async () => {
      await blocker.promise;
      log.push('a');
    });
    await queue.run('b', () => {
      log.push('b');
    });
    expect(log).toEqual(['b']);
    blocker.resolve();
    await slow;
    expect(log).toEqual(['b', 'a']);
  });

  it('完成後不留下空的佇列', async () => {
    const queue = new KeyedSerialQueue();
    await Promise.all([queue.run('a', () => 1), queue.run('a', () => 2), queue.run('b', () => 3)]);
    await tick();
    expect(queue.pendingKeys).toBe(0);
  });
});
