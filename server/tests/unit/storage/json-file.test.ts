import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { JsonFileError, readJsonFile, writeFileAtomic, writeJsonAtomic } from '../../../src/storage/json-file';

const Schema = z.object({ name: z.string(), count: z.number() });

describe('JSON 檔案保存工具（002 research R-08）', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'buzzer-json-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('寫入後讀回相同內容，格式為 2 格縮排並以換行結尾，沒有留下暫存檔', async () => {
    const path = join(dir, 'a.json');
    await writeJsonAtomic(path, { name: '第 1 組', count: 2 });
    expect(await readFile(path, 'utf8')).toBe('{\n  "name": "第 1 組",\n  "count": 2\n}\n');
    expect(await readJsonFile(path, Schema)).toEqual({ name: '第 1 組', count: 2 });
    expect(await readdir(dir)).toEqual(['a.json']);
  });

  it('覆蓋既有檔案', async () => {
    const path = join(dir, 'a.json');
    await writeJsonAtomic(path, { name: 'x', count: 1 });
    await writeJsonAtomic(path, { name: 'y', count: 2 });
    expect(await readJsonFile(path, Schema)).toEqual({ name: 'y', count: 2 });
  });

  it('二進位內容也能寫入', async () => {
    const path = join(dir, 'a.bin');
    await writeFileAtomic(path, Buffer.from([0x50, 0x4b, 0x03, 0x04]));
    expect([...(await readFile(path))]).toEqual([0x50, 0x4b, 0x03, 0x04]);
  });

  it('改名失敗時原本的內容不變，也不留下暫存檔', async () => {
    // 目標是有內容的資料夾，改名一定失敗。
    const target = join(dir, 'occupied');
    await mkdir(target);
    await writeFile(join(target, 'keep.txt'), 'keep');
    await expect(writeJsonAtomic(target, { name: 'x', count: 1 })).rejects.toThrow();
    expect(await readFile(join(target, 'keep.txt'), 'utf8')).toBe('keep');
    expect(await readdir(dir)).toEqual(['occupied']);
  });

  it('檔案不存在時回傳 null', async () => {
    expect(await readJsonFile(join(dir, 'missing.json'), Schema)).toBeNull();
  });

  it('不是 JSON 或不符合 schema 時丟出含檔名的錯誤', async () => {
    const broken = join(dir, 'broken.json');
    await writeFile(broken, '{ not json');
    await expect(readJsonFile(broken, Schema)).rejects.toThrow(JsonFileError);
    await expect(readJsonFile(broken, Schema)).rejects.toThrow(/broken\.json/);

    const wrong = join(dir, 'wrong.json');
    await writeFile(wrong, JSON.stringify({ name: 1 }));
    await expect(readJsonFile(wrong, Schema)).rejects.toThrow(JsonFileError);
  });
});
