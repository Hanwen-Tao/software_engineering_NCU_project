import { appendFile, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { appendJsonLine, readJsonLines, truncateFile } from '../../../src/storage/jsonl-file';

const Schema = z.object({ seq: z.number().int().positive(), text: z.string() });

describe('逐行附加的事件紀錄檔（003 research R-04、R-11）', () => {
  let dir: string;
  let path: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'buzzer-jsonl-'));
    path = join(dir, 'nested', 'a.events.jsonl');
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('附加 3 筆後讀回相同內容，每行以換行結尾；目錄不存在時建立', async () => {
    for (const seq of [1, 2, 3]) await appendJsonLine(path, { seq, text: `第 ${seq} 筆` });
    const text = await readFile(path, 'utf8');
    expect(text.split('\n')).toHaveLength(4);
    expect(text.endsWith('\n')).toBe(true);
    const result = await readJsonLines(path, Schema);
    expect(result).toEqual({
      kind: 'ok',
      values: [1, 2, 3].map((seq) => ({ seq, text: `第 ${seq} 筆` })),
      validBytes: Buffer.byteLength(text),
      tail: 'complete',
    });
  });

  it('附加第 4 筆後前 3 行的位元組完全相同（只增不改，FR-016）', async () => {
    for (const seq of [1, 2, 3]) await appendJsonLine(path, { seq, text: 'x' });
    const before = await readFile(path);
    await appendJsonLine(path, { seq: 4, text: '新的一筆' });
    const after = await readFile(path);
    expect(after.subarray(0, before.length).equals(before)).toBe(true);
    expect(after.length).toBeGreaterThan(before.length);
  });

  it('檔案不存在時是空的紀錄', async () => {
    expect(await readJsonLines(path, Schema)).toEqual({ kind: 'ok', values: [], validBytes: 0, tail: 'complete' });
  });

  it('最後一行寫到一半（沒有換行結尾）時回傳完整部分的長度；截掉後再附加只剩完整的行', async () => {
    await appendJsonLine(path, { seq: 1, text: '完整' });
    const complete = (await stat(path)).size;
    await appendFile(path, '{"seq":2,"te');
    const result = await readJsonLines(path, Schema);
    expect(result).toEqual({ kind: 'ok', values: [{ seq: 1, text: '完整' }], validBytes: complete, tail: 'incomplete' });

    await truncateFile(path, complete);
    await appendJsonLine(path, { seq: 2, text: '重新寫入' });
    expect(await readFile(path, 'utf8')).toBe('{"seq":1,"text":"完整"}\n{"seq":2,"text":"重新寫入"}\n');
  });

  it('最後一行有換行結尾但不是有效的 JSON 時也視為不完整', async () => {
    await appendJsonLine(path, { seq: 1, text: 'a' });
    const complete = (await stat(path)).size;
    await appendFile(path, '{"seq":2\n');
    expect(await readJsonLines(path, Schema)).toMatchObject({ kind: 'ok', validBytes: complete, tail: 'incomplete' });
  });

  it('中間有無效 JSON 或不符合 schema 的行時回傳行號（從 1 起）', async () => {
    const flat = join(dir, 'b.events.jsonl');
    await writeFile(flat, '{"seq":1,"text":"a"}\nnot json\n{"seq":3,"text":"c"}\n');
    expect(await readJsonLines(flat, Schema)).toEqual({ kind: 'invalid', line: 2 });
    await writeFile(flat, '{"seq":1,"text":"a"}\n{"seq":0,"text":"b"}\n{"seq":3,"text":"c"}\n');
    expect(await readJsonLines(flat, Schema)).toEqual({ kind: 'invalid', line: 2 });
    await writeFile(flat, '{"seq":1,"text":"a"}\n\n{"seq":3,"text":"c"}\n');
    expect(await readJsonLines(flat, Schema)).toEqual({ kind: 'invalid', line: 2 });
  });

  it('最後一行是有效 JSON 但不符合 schema 時是損壞，不是寫到一半', async () => {
    const flat = join(dir, 'c.events.jsonl');
    await writeFile(flat, '{"seq":1,"text":"a"}\n{"seq":2}\n');
    expect(await readJsonLines(flat, Schema)).toEqual({ kind: 'invalid', line: 2 });
  });
});
